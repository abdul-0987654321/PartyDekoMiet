'use strict';
/**
 * Entry point. Wires the parts together and keeps the process alive.
 *
 * Boot order matters on Render: HTTP comes up first and answers /health
 * immediately, so the health check passes and the deploy goes live while the
 * slower parts (Google Sheet, catalog, WhatsApp) are still starting. Each of
 * those can fail without taking the service down - the dashboard shows what is
 * broken instead.
 */

const { config } = require('./config');
const log = require('./log');
const db = require('./store/db');
const { createSheetsBackend } = require('./store/backend-sheets');
const { createMemoryBackend } = require('./store/backend-memory');
const settings = require('./settings');
const knowledgeLoader = require('./knowledge');
const { createGuards } = require('./agent/guards');
const { createStudioGuards } = require('./agent/guards-studio');
const { createAgent } = require('./agent/agent');
const studioTools = require('./agent/tools/studio');
const catalog = require('./catalog');
const { createCalendarService } = require('./calendar');
const { createStudioCalendarService } = require('./calendar/studio-service');
const { createLocalCalendarClient } = require('./calendar/local-client');
const { createBookings } = require('./bookings');
const { createAppointments } = require('./appointments');
const directory = require('./studio/directory');
const lines = require('./lines');
const { scopeToProfessional } = require('./studio/scope');
const faqStore = require('./faq-store');
const { createPhotos } = require('./studio/photos');
const { createNotifier } = require('./notify/owner');
const { createMessenger } = require('./whatsapp/messenger');
const { createRouter } = require('./whatsapp/router');
const { createVoice } = require('./voice');
const whatsapp = require('./whatsapp/client');
const { createWhatsAppClient } = require('./whatsapp/client');
const { hasSession } = require('./whatsapp/auth-state');
const { waitForDeployHandover } = require('./whatsapp/handover');
const { createServer } = require('./http/server');
const { startKeepAlive } = require('./http/keepalive');

const state = {
  startedAt: new Date().toISOString(),
  ready: false,
  storageReady: false,
  storageError: null,
  storageWarning: null,
  knowledge: null,
  calendarError: null,
  bootError: null,
};

let shuttingDown = false;
let keepAlive = null;
let handoverPromise = null;

/**
 * Ensures the deploy handover delay and `session` table reload run at most
 * once per startup whenever any active line already has a stored session.
 */
function ensureDeployHandover(businesses) {
  if (handoverPromise) return handoverPromise;
  const hasStored = () => businesses.some((id) => hasSession(id));
  if (!hasStored()) {
    return Promise.resolve({ waited: false, reloaded: false, aborted: false });
  }
  handoverPromise = waitForDeployHandover({
    delayMs: config.whatsapp.startDelayMs,
    hasStoredSession: hasStored,
    reloadSession: () => db.reload(['session']),
    isShuttingDown: () => shuttingDown,
    log,
  });
  return handoverPromise;
}

const runtime = { agent: null, voice: null, calendar: null, bookings: null, router: null, notify: null, services: {} };

/**
 * The Studio's own WhatsApp number needs its own Baileys socket (whatsapp/client.js
 * is a factory for exactly this reason), state and runtime - everything below
 * mirrors `state`/`runtime` above but must never block or break Party's boot, since
 * the client has not finished configuring it yet (hours, prices, roster, and even
 * the calendar ID are filled in later from the dashboard).
 */
const studioWhatsapp = createWhatsAppClient('studio');
const studioState = {
  startedAt: new Date().toISOString(),
  ready: false,
  knowledge: null,
  calendarError: null,
  bootError: null,
};
const studioRuntime = { agent: null, calendar: null, appointments: null, router: null, notify: null, services: {} };

async function connectStorage() {
  let backend;
  if (config.storage.webhookUrl && config.storage.secret) {
    backend = createSheetsBackend({ url: config.storage.webhookUrl, secret: config.storage.secret });
  } else {
    state.storageWarning =
      'SHEET_WEBHOOK_URL / SHEET_SECRET are not set - data is kept in memory only and is lost on restart.';
    log.warn(state.storageWarning);
    backend = createMemoryBackend();
  }

  for (let attempt = 1; ; attempt++) {
    try {
      await db.init(backend);
      state.storageError = null;
      state.storageReady = true;
      return;
    } catch (err) {
      state.storageError = `Google Sheet storage failed: ${err.message}`;
      log.error(`${state.storageError} (attempt ${attempt}, retrying in 15s)`);
      await new Promise((r) => setTimeout(r, 15000));
    }
  }
}

async function boot() {
  // 1. Storage first: settings, the WhatsApp session and the catalog cache live there.
  await connectStorage();
  settings.load();

  // 2. Knowledge and the agent.
  const knowledge = await knowledgeLoader.load({ source: config.knowledge.source });
  state.knowledge = { source: knowledge.source, faqEntries: knowledge.faq.length };

  // The pack from knowledge/ plus whatever the owner has written in the
  // dashboard, re-read on every reply. buildSystemPrompt destructures `faq`,
  // so the getter runs per reply and an answer saved in the dashboard is live
  // without a restart. Dashboard entries come last, so they win on a conflict.
  const liveKnowledge = {
    ...knowledge,
    get faq() {
      return [...knowledge.faq, ...faqStore.forPrompt('party')];
    },
    // Also a getter: the owner rewrites his description in the dashboard and
    // the next reply must use it, without a restart.
    get about() {
      return settings.get('aboutText');
    },
  };

  const guards = createGuards({
    faqAnswers: () => liveKnowledge.faq.flatMap((e) => [e.a_de, e.a_en]),
    depositChf: settings.get('depositChf'),
    lateFeeChf: settings.get('lateFeeChf'),
    damagePrices: knowledge.damagePrices || '',
  });

  if (config.openai.apiKey) {
    const OpenAI = require('openai');
    const openai = new OpenAI({ apiKey: config.openai.apiKey });
    runtime.agent = createAgent({
      openai,
      knowledge: liveKnowledge,
      guards,
      config: config.openai,
    });
    // Voice notes: customers' are transcribed, the owner's become dictated replies.
    runtime.voice = createVoice({
      openai,
      model: config.openai.model,
      transcribeModel: config.openai.transcribeModel,
    });
    log.info(`Agent ready (${config.openai.model}), voice notes via ${config.openai.transcribeModel}`);
  } else {
    log.warn('OPENAI_API_KEY is not set - the bot cannot answer customers.');
  }

  // 3. Catalog: serves the cached copy at once, refreshes in the background.
  try {
    await catalog.init();
  } catch (err) {
    log.error(`Catalog could not be initialised: ${err.message}`);
  }

  // 4. Calendar. Ours by default, kept in the dashboard and needing no setup at
  //    all. A Google calendar is used instead only where one is actually named,
  //    so an installation already running on Google keeps its entries until
  //    GOOGLE_CALENDAR_ID is cleared.
  {
    const useGoogle = Boolean(config.calendar.serviceAccountJsonB64 && settings.get('calendarId'));
    try {
      runtime.calendar = createCalendarService({
        serviceAccountJsonB64: config.calendar.serviceAccountJsonB64,
        timeZone: config.tz,
        getStock: () => settings.get('defaultStock'),
        client: useGoogle ? null : createLocalCalendarClient({ business: 'party', timeZone: config.tz }),
      });
      if (useGoogle) {
        const info = await runtime.calendar.check();
        log.info(`Calendar connected: "${info.calendar}" (${info.timeZone})`);
      } else {
        log.info('Calendar: using the built-in calendar (no Google calendar configured).');
      }
      state.calendarError = null;
    } catch (err) {
      state.calendarError = err.message;
      log.error(`Calendar not usable: ${err.message}`);
    }
  }

  // 5. WhatsApp side.
  // Alerts go to the phone this number is connected on, so there is nothing to
  // check here and nothing that can be set wrongly. At boot the socket is not
  // open yet, so asking who gets alerts now would always answer "nobody".
  runtime.notify = createNotifier({ client: whatsapp });
  const messenger = createMessenger({ client: whatsapp });
  runtime.bookings = createBookings({ catalog, calendar: runtime.calendar, notify: runtime.notify });

  runtime.services = {
    catalog,
    calendar: runtime.calendar,
    bookings: runtime.bookings,
    messenger,
    notify: runtime.notify,
  };

  runtime.router = createRouter({
    client: whatsapp,
    agent: runtime.agent,
    services: runtime.services,
    notify: runtime.notify,
    voice: runtime.voice,
  });
  runtime.router.init();
  whatsapp.onMessage((msg) => runtime.router.handle(msg));

  state.ready = true;
  log.info('Boot complete.');

  // 6. Connect WhatsApp last: everything it needs is now in place.
  const allLineIds = ['party', 'studio', ...lines.active().filter((l) => !l.builtIn).map((l) => l.id)];
  if (hasSession('party')) {
    const handover = await ensureDeployHandover(allLineIds);
    if (handover.aborted) return;
  }
  if (!shuttingDown) await whatsapp.start();
}

/**
 * Boots the Studio side: its own knowledge pack, agent/tools, timed-slot
 * calendar, appointments, notifier, router and WhatsApp number. Deliberately
 * additive and best-effort - unlike Party's boot(), a missing or not-yet-filled
 * setting (no calendar ID, no owner number) must never throw here, because the
 * client fills those in later from the dashboard, not before the first deploy.
 * Storage, settings and the OpenAI key are shared with Party and are already in
 * place by the time this runs (boot() calls this after its own step 2).
 */
async function bootStudio() {
  try {
    const knowledge = await knowledgeLoader.load({ source: config.knowledge.source, dir: 'knowledge-studio' });
    studioState.knowledge = { source: knowledge.source, faqEntries: knowledge.faq.length };

    if (config.openai.apiKey) {
      // A function, not a list: the owner adds and edits services in the
      // dashboard while the bot runs, and a list read once at boot makes every
      // later service an "invented price".
      const activePrices = () =>
        directory
          .listServices({ activeOnly: true })
          .map((s) => Number(s.priceChf))
          .filter((n) => Number.isFinite(n) && n > 0);
      // The price list the "nothing beyond the list" rule is measured against:
      // every active service's name and description, exactly as the owner
      // typed them. A function for the same reason the prices are - he edits
      // services while the bot is running.
      const activeServiceTexts = () =>
        directory
          .listServices({ activeOnly: true })
          .flatMap((s) => [s.name, s.notes])
          .filter(Boolean);
      const liveKnowledge = {
        ...knowledge,
        get faq() {
          return [...knowledge.faq, ...faqStore.forPrompt('studio')];
        },
        // The Studio's own description - never Party's, same separation the
        // faq getter above keeps.
        get about() {
          return settings.get('studioAboutText');
        },
      };
      const guards = createStudioGuards({
        faqAnswers: () => liveKnowledge.faq.flatMap((e) => [e.a_de, e.a_en]),
        allowedPrices: activePrices,
        serviceTexts: activeServiceTexts,
        priceMode: () => settings.get('studioPriceGuard'),
      });
      // Kept, so each professional's own number can build its agent from the
      // same pack instead of loading the knowledge folder five more times.
      studioRuntime.liveKnowledge = liveKnowledge;

      const OpenAI = require('openai');
      const openai = new OpenAI({ apiKey: config.openai.apiKey });
      studioRuntime.agent = createAgent({
        openai,
        knowledge: liveKnowledge,
        guards,
        tools: studioTools,
        config: config.openai,
      });
      log.info(
        `[studio] Agent ready (${activePrices().length} active service price(s) right now, ` +
          're-read from the dashboard on every reply)'
      );
    } else {
      log.warn('[studio] OPENAI_API_KEY is not set - the Studio bot cannot answer customers.');
    }

    // Calendar: the Studio's own, kept in the dashboard. A Google calendar is
    // used instead only where STUDIO_CALENDAR_ID actually names one.
    {
      const useGoogle = Boolean(config.calendar.serviceAccountJsonB64 && settings.get('studioCalendarId'));
      try {
        studioRuntime.calendar = createStudioCalendarService({
          serviceAccountJsonB64: config.calendar.serviceAccountJsonB64,
          timeZone: config.tz,
          client: useGoogle ? null : createLocalCalendarClient({ business: 'studio', timeZone: config.tz }),
        });
        if (useGoogle) {
          const info = await studioRuntime.calendar.check();
          log.info(`[studio] Calendar connected: "${info.calendar}" (${info.timeZone})`);
        } else {
          log.info('[studio] Calendar: using the built-in calendar.');
        }
        studioState.calendarError = null;
      } catch (err) {
        studioState.calendarError = err.message;
        log.error(`[studio] Calendar not usable: ${err.message}`);
      }
    }

    studioRuntime.notify = createNotifier({ client: studioWhatsapp, business: 'studio' });
    studioRuntime.appointments = createAppointments({
      calendar: studioRuntime.calendar,
      notify: studioRuntime.notify,
      business: 'studio',
    });

    studioRuntime.photos = createPhotos({ client: studioWhatsapp, business: 'studio' });

    studioRuntime.services = {
      directory,
      calendar: studioRuntime.calendar,
      appointments: studioRuntime.appointments,
      notify: studioRuntime.notify,
      photos: studioRuntime.photos,
    };

    studioRuntime.router = createRouter({
      client: studioWhatsapp,
      agent: studioRuntime.agent,
      services: studioRuntime.services,
      notify: studioRuntime.notify,
      voice: runtime.voice, // shares Party's OpenAI-backed transcriber/composer; no separate key needed
      business: 'studio',
    });
    studioRuntime.router.init();
    studioWhatsapp.onMessage((msg) => studioRuntime.router.handle(msg));

    studioState.ready = true;
    log.info('[studio] Boot complete.');

    // Connect the Studio's own WhatsApp number last, same as Party.
    const studioLineIds = ['studio', ...lines.active().filter((l) => !l.builtIn).map((l) => l.id)];
    const handover = await ensureDeployHandover(studioLineIds);
    if (!handover.aborted && !shuttingDown) {
      await studioWhatsapp.start();
    }
  } catch (err) {
    // Never let a Studio boot problem take Party down with it.
    studioState.bootError = err.message;
    log.error(`[studio] Boot failed: ${err.stack || err.message}`);
  }
}

/**
 * The professionals' own numbers.
 *
 * Each one is a full bot on its own WhatsApp socket, but it is the Studio's
 * bot: same knowledge, same calendar, same service table, same appointment
 * flow. What differs is who it is allowed to talk about (scopeToProfessional)
 * and who its alerts go to. Everything else - chats, customers, session - is
 * already separated by the line id, the same way Party and Studio are.
 *
 * Deliberately best-effort and sequential: one woman's number failing to link
 * must not stop the next one, and must never touch Party or the Studio.
 */
const proLines = new Map(); // line id -> { line, whatsapp, state, runtime }

async function bootLine(line) {
  const entry =
    proLines.get(line.id) ||
    {
      line,
      whatsapp: createWhatsAppClient(line.id),
      state: { startedAt: new Date().toISOString(), ready: false, bootError: null },
      runtime: {},
    };
  entry.line = line;
  proLines.set(line.id, entry);
  const tag = `[${line.id}]`;

  try {
    if (!studioRuntime.liveKnowledge) {
      throw new Error('the Studio side is not ready, so this number has nothing to answer with');
    }
    // Her view of the directory. Everything the agent can see goes through it.
    const scoped = scopeToProfessional(directory, line.professionalId);
    const activePrices = () =>
      scoped
        .listServices({ activeOnly: true })
        .map((s) => Number(s.priceChf))
        .filter((n) => Number.isFinite(n) && n > 0);
    // Scoped the same way: her number may describe what she offers, which is
    // her own services plus the studio's shared ones, and nothing else.
    const activeServiceTexts = () =>
      scoped
        .listServices({ activeOnly: true })
        .flatMap((s) => [s.name, s.notes])
        .filter(Boolean);

    const knowledge = studioRuntime.liveKnowledge;
    const guards = createStudioGuards({
      faqAnswers: () => knowledge.faq.flatMap((e) => [e.a_de, e.a_en]),
      allowedPrices: activePrices,
      serviceTexts: activeServiceTexts,
      priceMode: () => settings.get('studioPriceGuard'),
    });

    const OpenAI = require('openai');
    const openai = new OpenAI({ apiKey: config.openai.apiKey });
    entry.runtime.agent = createAgent({
      openai, knowledge, guards, tools: studioTools, config: config.openai,
    });

    // Her alerts go to the phone her own number is connected on, which is
    // hers. Nothing to fill in, and nothing that can be filled in wrongly.
    entry.runtime.notify = createNotifier({ client: entry.whatsapp, business: line.id });
    entry.runtime.appointments = createAppointments({
      calendar: studioRuntime.calendar,
      notify: entry.runtime.notify,
      business: line.id,
      // So the Studio hears about a request taken on her number. Without it
      // the person running the studio only found out by opening the dashboard.
      studioNotify: studioRuntime.notify,
    });
    entry.runtime.photos = createPhotos({ client: entry.whatsapp, business: line.id });

    entry.runtime.services = {
      directory: scoped,
      calendar: studioRuntime.calendar,
      appointments: entry.runtime.appointments,
      notify: entry.runtime.notify,
      photos: entry.runtime.photos,
    };

    entry.runtime.router = createRouter({
      client: entry.whatsapp,
      agent: entry.runtime.agent,
      services: entry.runtime.services,
      notify: entry.runtime.notify,
      voice: runtime.voice,
      business: line.id,
    });
    entry.runtime.router.init();
    entry.whatsapp.onMessage((msg) => entry.runtime.router.handle(msg));

    if (!line.professionalId) {
      log.warn(`${tag} No professional linked to this number yet - it answers for the whole Studio until one is chosen.`);
    }

    entry.state.ready = true;
    entry.state.bootError = null;
    log.info(`${tag} Boot complete ("${line.name}").`);

    await entry.whatsapp.start();
  } catch (err) {
    entry.state.bootError = err.message;
    log.error(`${tag} Boot failed: ${err.stack || err.message}`);
  }
}

/**
 * Six numbers linking from one IP in the same second looks like a scripted
 * login burst, which is how a number gets flagged. They go up one at a time
 * with a gap, which costs nothing - nobody is waiting on the sixth number to
 * be live half a minute earlier - and keeps the pattern looking like six
 * ordinary phones.
 */
const LINE_START_GAP_MS = 4000;

async function bootLines() {
  const extra = lines.active().filter((l) => !l.builtIn);
  if (!extra.length) return;
  log.info(`Starting ${extra.length} more WhatsApp number(s) for the professionals.`);
  for (const [i, line] of extra.entries()) {
    if (shuttingDown) break;
    if (i) await new Promise((r) => setTimeout(r, LINE_START_GAP_MS));
    if (shuttingDown) break;
    await bootLine(line);
  }
}

const app = createServer({
  config, state, whatsapp, settings, runtime, catalog,
  studio: { state: studioState, runtime: studioRuntime, whatsapp: studioWhatsapp, directory },
  lines: { registry: lines, running: proLines, boot: bootLine },
});
const server = app.listen(config.web.port, () => {
  log.info(`HTTP listening on port ${config.web.port} (env ${config.env}, tz ${config.tz})`);
  if (!config.web.dashboardPassword) log.warn('DASHBOARD_PASSWORD is not set - the dashboard cannot be opened.');
  keepAlive = startKeepAlive({
    url: config.web.publicUrl,
    intervalMs: config.web.selfPingIntervalMs,
    enabled: config.web.selfPingEnabled,
    log,
  });
  boot()
    .catch((err) => {
      state.bootError = err.message;
      log.error(`Boot failed: ${err.stack || err.message}`);
    })
    .finally(() => {
      if (!state.storageReady || shuttingDown) return;
      // Studio boots after Party is fully up, and never on Party's own promise
      // chain, so nothing it does can delay or fail Party's boot. The
      // professionals' numbers come after the Studio, because they build their
      // agents from its knowledge pack.
      void bootStudio().then(() => {
        if (!shuttingDown) return bootLines();
      });
    });
});

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  log.info(`${signal} received - stopping HTTP, detaching WhatsApp, and flushing storage.`);
  keepAlive?.stop();
  server.close();
  server.closeIdleConnections?.();
  try {
    await whatsapp.stop();
  } catch (err) {
    log.warn(`WhatsApp stop failed: ${err.message}`);
  }
  try {
    await studioWhatsapp.stop();
  } catch (err) {
    log.warn(`[studio] WhatsApp stop failed: ${err.message}`);
  }
  for (const [id, entry] of proLines) {
    try {
      await entry.whatsapp.stop();
    } catch (err) {
      log.warn(`[${id}] WhatsApp stop failed: ${err.message}`);
    }
  }
  try {
    await db.flush({ retries: 3, retryDelayMs: 1000, throwOnError: true });
    log.info('All data and Signal keys saved.');
  } catch (err) {
    log.error(`Final save failed: ${err.message}`);
  }
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('unhandledRejection', (err) => log.error(`Unhandled rejection: ${err?.stack || err}`));
process.on('uncaughtException', (err) => log.error(`Uncaught exception: ${err?.stack || err}`));

module.exports = { app, state, runtime, studioState, studioRuntime, studioWhatsapp };
