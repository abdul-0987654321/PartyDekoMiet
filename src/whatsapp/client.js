'use strict';
/**
 * WhatsApp connection (Baileys). Reuses the connection lifecycle of the original demo
 * (QR as image, reconnect with backoff), with the session stored in Google Sheets.
 *
 * Ban-risk rules enforced here:
 *  - only private chats are handled (groups, status, broadcasts, newsletters ignored)
 *  - the bot never starts a conversation; send() is only called in reply to a customer
 *    or after an admin decision on that customer's own payment
 *  - plain text only, with a random 2–5 s "typing…" delay before every message
 *
 * This is a factory (createWhatsAppClient(business)) because the Studio gets its own
 * WhatsApp number, which means its own Baileys socket, QR code and connection state -
 * two businesses cannot share one `runtime`. The module's default export is still a
 * ready-made Party instance (business='party'), so every existing
 * `require('./whatsapp/client')` call site is completely unaffected; Studio is wired
 * up by calling `createWhatsAppClient('studio')` for a second, independent instance.
 */

const baileys = require('@itsliaaa/baileys');

const {
  default: baileysMakeWASocket,
  DisconnectReason,
  fetchLatestBaileysVersion,
  downloadMediaMessage,
} = baileys;

const QRCode = require('qrcode');
const pino = require('pino');
const log = require('../log');
const settings = require('../settings');
const {
  useSheetAuthState: defaultUseSheetAuthState,
  clearSession: defaultClearSession,
  hasSession: defaultHasSession,
  hasUnfinishedPairing: defaultHasUnfinishedPairing,
} = require('./auth-state');
const { resolveWaVersion, isOlderThan } = require('./wa-version');
const db = require('../store/db');
const { browserTriple, deviceLabel } = require('./device');

// Reads the build web.whatsapp.com is actually serving, instead of the Baileys
// repo's hardcoded list - see wa-version.js for why that matters. Resolved
// defensively so an older fork without the export still loads; resolveWaVersion()
// simply skips a missing fetcher.
const fetchLatestWaWebVersion =
  baileys.fetchLatestWaWebVersion || baileys.default?.fetchLatestWaWebVersion || null;

const baileysLogger = pino({ level: 'silent' });

/**
 * @param {string} [business] line id: 'party', 'studio', or 'pro-<name>' for a
 *   professional's own number. Defaults to 'party' - existing callers are
 *   unaffected. See src/lines.js.
 * @param {object} [deps] optional dependency overrides for unit testing
 */
function createWhatsAppClient(business = 'party', deps = {}) {
  const makeWASocket = deps.makeWASocket || baileysMakeWASocket;
  const useSheetAuthState = deps.useSheetAuthState || defaultUseSheetAuthState;
  const clearSession = deps.clearSession || defaultClearSession;
  const hasSession = deps.hasSession || defaultHasSession;
  const hasUnfinishedPairing = deps.hasUnfinishedPairing || defaultHasUnfinishedPairing;
  const connectWatchdogMs = deps.connectWatchdogMs ?? 60000;
  const restartDelayMs = deps.restartDelayMs ?? 500;
  const loggedOutDelayMs = deps.loggedOutDelayMs ?? 1000;
  const reconnectBaseMs = deps.reconnectBaseMs ?? 2000;
  const reconnectCapMs = deps.reconnectCapMs ?? 60000;
  const logTag = business === 'party' ? '' : `[${business}] `;
  // Recomputed per connection attempt: a socket that is about to be linked by
  // pairing code has to present a browser name WhatsApp recognises, which is
  // not the business name. See device.js. The name is looked up per attempt
  // too, so renaming a professional's number in the dashboard reaches the next
  // link without a restart.
  const currentTriple = () =>
    browserTriple({
      business,
      mode: runtime.pairingRequest ? 'pairing' : 'qr',
      name: lineName(),
    });

  // Tolerant of a line that is not in the table (or a db that is not loaded
  // yet): the device name is cosmetic, and must never stop a connection.
  function lineName() {
    try {
      return require('../lines').get(business)?.name || '';
    } catch {
      return '';
    }
  }

  const runtime = {
    sock: null,
    status: 'stopped', // stopped | starting | qr | connected | reconnecting | replaced
    qrDataUrl: null,
    me: null,
    connectedAt: null,
    lastDisconnect: null,
    reconnectAttempts: 0,
    stopping: false,
    starting: false,
    // Pairing-code login: the owner types the bot's own phone number and gets an
    // 8-character code to enter on the phone, instead of scanning a QR image.
    pairingRequest: null, // phone number waiting for a code
    pairingCode: null,
    pairingError: null,
  };

  let messageHandler = async () => {};
  function onMessage(fn) {
    messageHandler = fn;
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let watchdogTimer = null;
  let reconnectTimer = null;
  let pendingCredsSave = null;

  function clearWatchdog() {
    if (watchdogTimer) {
      clearTimeout(watchdogTimer);
      watchdogTimer = null;
    }
  }

  function clearReconnect() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  }

  function scheduleTimer(fn, delayMs) {
    clearReconnect();
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      fn();
    }, delayMs);
    reconnectTimer.unref?.();
  }

  /**
   * Which protocol version to announce. The whole 405 story and the ordering
   * live in wa-version.js; this just adds the per-business log prefix.
   */
  // The newest version this number has actually connected with. Stored, so a
  // restart does not forget it - the night both bots died, the process had been
  // up for hours and the knowledge was only in memory anyway.
  const KNOWN_GOOD_KEY = `wa-version-ok:${business}`;

  function knownGoodVersion() {
    try {
      const raw = db.get('state', KNOWN_GOOD_KEY)?.value;
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  function rememberWorkingVersion(version) {
    if (!Array.isArray(version)) return;
    const previous = knownGoodVersion();
    if (previous && !isOlderThan(previous, version)) return; // already at least this new
    try {
      db.put('state', { key: KNOWN_GOOD_KEY, value: JSON.stringify(version) });
      log.info(`${logTag}Protocol ${version.join('.')} connected - remembered as the known-good version`);
    } catch (err) {
      log.warn(`${logTag}Could not store the known-good protocol version: ${err.message}`);
    }
  }

  async function resolveVersion() {
    if (deps.resolveVersion) return deps.resolveVersion();
    const { version } = await resolveWaVersion({
      fetchWaWeb: fetchLatestWaWebVersion,
      fetchBaileys: fetchLatestBaileysVersion,
      knownGood: knownGoodVersion(),
      log: {
        info: (msg) => log.info(`${logTag}${msg}`),
        warn: (msg) => log.warn(`${logTag}${msg}`),
      },
    });
    return version;
  }

  const typingDelay = () => {
    const min = Number(settings.get('typingMinMs')) || 0;
    const max = Math.max(min, Number(settings.get('typingMaxMs')) || min);
    return min + Math.floor(Math.random() * (max - min + 1));
  };

  function isConnected() {
    return runtime.status === 'connected' && Boolean(runtime.sock);
  }

  function getStatus() {
    return {
      status: runtime.status,
      connected: isConnected(),
      qrDataUrl: runtime.status === 'qr' || runtime.status === 'pairing' ? runtime.qrDataUrl : null,
      pairingCode: runtime.pairingCode,
      pairingNumber: runtime.pairingRequest,
      pairingError: runtime.pairingError,
      me: runtime.me,
      connectedAt: runtime.connectedAt,
      lastDisconnect: runtime.lastDisconnect,
      hasStoredSession: hasSession(business),
    };
  }

  /** Sends a plain text message after showing "typing…" for 2–5 seconds. */
  async function sendText(jid, text) {
    const sock = runtime.sock;
    if (!sock || !isConnected()) throw new Error('WhatsApp ist nicht verbunden');
    try {
      await sock.presenceSubscribe(jid).catch(() => {});
      await sock.sendPresenceUpdate('composing', jid);
      await sleep(typingDelay());
      await sock.sendPresenceUpdate('paused', jid);
    } catch (err) {
      log.warn(`${logTag}Typing indicator failed for ${jid}: ${err.message}`);
    }
    const sent = await sock.sendMessage(jid, { text });
    rememberOwnMessage(sent?.key?.id);
    return sent;
  }

  /** Sends an image with a caption (product pictures). */
  async function sendImage(jid, imageUrl, caption) {
    const sock = runtime.sock;
    if (!sock || !isConnected()) throw new Error('WhatsApp ist nicht verbunden');
    try {
      await sock.sendPresenceUpdate('composing', jid);
      await sleep(typingDelay());
      await sock.sendPresenceUpdate('paused', jid);
    } catch (err) {
      log.warn(`${logTag}Typing indicator failed for ${jid}: ${err.message}`);
    }
    const sent = await sock.sendMessage(jid, { image: { url: imageUrl }, caption: caption || undefined });
    rememberOwnMessage(sent?.key?.id);
    return sent;
  }

  /** Forwards an image buffer (e.g. a customer's reference photo) to someone. */
  async function forwardImage(jid, buffer, caption, mimetype = 'image/jpeg') {
    const sock = runtime.sock;
    if (!sock || !isConnected()) throw new Error('WhatsApp ist nicht verbunden');
    const sent = await sock.sendMessage(jid, { image: buffer, caption: caption || undefined, mimetype });
    rememberOwnMessage(sent?.key?.id);
    return sent;
  }

  /**
   * Ids of messages this process sent. When WhatsApp echoes them back as fromMe we
   * must not mistake them for the owner typing by hand - that would make the bot
   * pause itself after every reply.
   */
  const ownMessageIds = new Set();
  function rememberOwnMessage(id) {
    if (!id) return;
    ownMessageIds.add(id);
    if (ownMessageIds.size > 500) {
      for (const old of ownMessageIds) {
        ownMessageIds.delete(old);
        if (ownMessageIds.size <= 400) break;
      }
    }
  }
  function isOwnMessage(id) {
    return Boolean(id) && ownMessageIds.has(id);
  }

  /**
   * Marks a message as read after a short pause rather than instantly.
   *
   * The whole exchange then reads as a person: the tick appears after about a
   * second, "typing..." runs for a few seconds, and the reply lands around four
   * seconds in. An instant read receipt followed by an instant answer is one of
   * the patterns that makes an account look automated.
   */
  async function markRead(msg) {
    try {
      // Immediately, with no setting in front of it.
      //
      // There used to be a configurable pause here, to make the bot look less
      // mechanical. It cost more than it bought: until the tick appears the
      // customer's phone keeps the chat unread and re-plays the notification
      // tone, and the owner hears that on his own phone every time he tests.
      // The pause before the reply itself is what makes the rhythm human, and
      // that one is still there.
      await runtime.sock?.readMessages([msg.key]);
    } catch (err) {
      log.warn(`${logTag}Could not mark message as read: ${err.message}`);
    }
  }

  async function downloadImage(msg) {
    return downloadMediaMessage(msg, 'buffer', {}, { logger: baileysLogger, reuploadRequest: runtime.sock.updateMediaMessage });
  }

  /** Any media (image, voice note) as a Buffer. */
  const downloadMedia = downloadImage;

  function isPrivateChat(jid) {
    return typeof jid === 'string' && (jid.endsWith('@s.whatsapp.net') || jid.endsWith('@lid'));
  }

  function detachSocket(sockToDetach = null) {
    clearWatchdog();
    const sock = sockToDetach || runtime.sock;
    if (sock && runtime.sock === sock) runtime.sock = null;
    if (!sock) return;
    try { sock.ev.removeAllListeners(); } catch {}
    try { sock.end(undefined); } catch {}
  }

  function scheduleReconnect(reason) {
    runtime.reconnectAttempts += 1;
    runtime.status = 'reconnecting';
    const delay = Math.min(reconnectCapMs, reconnectBaseMs * runtime.reconnectAttempts);
    log.warn(`${logTag}WhatsApp disconnected (${reason}). Reconnecting in ${delay / 1000}s (attempt ${runtime.reconnectAttempts})`);
    scheduleTimer(() => {
      if (!runtime.stopping) void start(true);
    }, delay);
  }

  /**
   * @param {boolean} auto true only when called internally by the reconnect
   * scheduler's own setTimeout. Any other caller (dashboard "Connect"/"Re-link",
   * boot, a pairing retry, or the post-QR-scan restart WhatsApp itself asks for)
   * means real progress or a deliberate manual attempt, so the failure counter
   * resets.
   */
  async function start(auto = false) {
    if (runtime.starting) return { ok: false, message: 'Connection is already starting…' };
    if (isConnected()) return { ok: true, message: 'Already connected.' };
    if (!deps.useSheetAuthState && typeof db.isInitialized === 'function' && !db.isInitialized()) {
      const message = 'Persistent storage is not initialized yet; refusing to start WhatsApp.';
      log.warn(`${logTag}${message}`);
      return { ok: false, message };
    }
    if (!auto) runtime.reconnectAttempts = 0;
    clearReconnect();
    runtime.starting = true;
    runtime.stopping = false;
    runtime.status = 'starting';
    try {
      detachSocket();
      if (hasUnfinishedPairing(business)) {
        log.warn(`${logTag}Aborted pairing session detected (me without account); clearing session before connecting.`);
        await clearSession(business);
      }
      const { state, saveCreds } = useSheetAuthState(business, { logger: baileysLogger });
      const deviceTriple = currentTriple();
      const version = await resolveVersion();
      log.info(
        `${logTag}Starting WhatsApp connection (${hasSession(business) ? 'stored session' : 'new session, QR needed'}, ` +
          `protocol ${version ? version.join('.') : 'library default'}, as "${deviceLabel(deviceTriple)}")`
      );
      const sock = makeWASocket({
        ...(version ? { version } : {}),
        auth: { creds: state.creds, keys: state.keys },
        logger: baileysLogger,
        // See device.js: the first slot must be a real OS name or pairing by
        // phone number is rejected, however harmless a custom one looks.
        browser: deviceTriple,
        markOnlineOnConnect: false,
        syncFullHistory: false,
        shouldSyncHistoryMessage: () => false,
        generateHighQualityLinkPreview: false,
      });
      runtime.sock = sock;

      // Baileys can hang silently when the WebSocket never opens (no error, no close event).
      // If we have neither a QR code nor a connection after ~60s, tear down and retry.
      clearWatchdog();
      watchdogTimer = setTimeout(() => {
        watchdogTimer = null;
        if (runtime.sock === sock && runtime.status === 'starting') {
          runtime.lastDisconnect = { at: new Date().toISOString(), code: null, message: 'Connection handshake timed out' };
          detachSocket(sock);
          scheduleReconnect('connect timeout');
        }
      }, connectWatchdogMs);
      watchdogTimer.unref?.();

      sock.ev.on('creds.update', () => {
        if (runtime.sock !== sock) return;
        const savePromise = Promise.resolve()
          .then(() => saveCreds())
          .catch((err) => log.error(`${logTag}Saving credentials failed: ${err.message}`))
          .finally(() => {
            if (pendingCredsSave === savePromise) pendingCredsSave = null;
          });
        pendingCredsSave = savePromise;
      });

      sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
        if (runtime.sock !== sock) return; // event from an old socket
        if (qr) {
          clearWatchdog();
          // Real progress: the handshake got far enough for WhatsApp to hand us a
          // QR, so the consecutive-failure counter no longer applies.
          runtime.reconnectAttempts = 0;
          // The QR is always rendered, so the owner can choose either way to log in.
          try {
            runtime.qrDataUrl = await QRCode.toDataURL(qr, { margin: 1, width: 320 });
          } catch (err) {
            log.error(`${logTag}QR render failed: ${err.message}`);
          }

          // A pairing code was asked for: the socket is now open and unregistered,
          // which is the only moment WhatsApp accepts the request.
          if (runtime.pairingRequest && !runtime.pairingCode) {
            const number = runtime.pairingRequest;
            try {
              const code = await sock.requestPairingCode(number);
              runtime.pairingCode = String(code).toUpperCase();
              runtime.pairingError = null;
              runtime.status = 'pairing';
              log.info(`${logTag}Pairing code for ${number}: ${runtime.pairingCode}`);
            } catch (err) {
              runtime.pairingError = err.message;
              runtime.pairingRequest = null;
              runtime.status = 'qr';
              log.error(`${logTag}Pairing code request failed for ${number}: ${err.message}`);
            }
          } else if (runtime.status !== 'pairing') {
            runtime.status = 'qr';
            log.info(`${logTag}New QR code available on the dashboard.`);
          }
        }
        if (connection === 'open') {
          clearWatchdog();
          runtime.status = 'connected';
          runtime.qrDataUrl = null;
          runtime.pairingRequest = null;
          runtime.pairingCode = null;
          runtime.pairingError = null;
          runtime.reconnectAttempts = 0;
          runtime.connectedAt = new Date().toISOString();
          runtime.me = {
            id: sock.user?.id || null,
            lid: sock.user?.lid || null, // the self-chat can arrive under the LID
            name: sock.user?.name || sock.user?.verifiedName || null,
          };
          log.info(`${logTag}WhatsApp connected as ${runtime.me.name || ''} ${runtime.me.id || ''}`);
          // Proof that this version works, which is the only thing that makes
          // it safe to refuse an older one later.
          rememberWorkingVersion(version);
        }
        if (connection === 'close') {
          const code = lastDisconnect?.error?.output?.statusCode;
          const message = lastDisconnect?.error?.message || 'unknown';
          runtime.lastDisconnect = { at: new Date().toISOString(), code: code ?? null, message };
          runtime.qrDataUrl = null;
          runtime.connectedAt = null;
          // Detach and remove all listeners from the closed socket before handling the close reason.
          detachSocket(sock);
          if (runtime.stopping) {
            runtime.status = 'stopped';
            return;
          }
          if (code === DisconnectReason.connectionReplaced) {
            // Another instance (e.g. the new Render deploy) took over this session — don't fight it.
            runtime.status = 'replaced';
            log.warn(`${logTag}WhatsApp connection replaced by another instance; not reconnecting.`);
            return;
          }
          if (code === DisconnectReason.loggedOut) {
            log.warn(`${logTag}WhatsApp session logged out (device removed). Clearing stored session — scan a new QR on the dashboard.`);
            await clearSession(business);
            runtime.me = null;
            runtime.pairingRequest = null;
            runtime.pairingCode = null;
            runtime.reconnectAttempts = 0;
            scheduleTimer(() => {
              if (!runtime.stopping) void start();
            }, loggedOutDelayMs);
            return;
          }
          // A pairing code only lives as long as the socket that issued it. If
          // that socket dies before the owner finishes typing, the code on the
          // dashboard is already dead - and leaving it there is what made this
          // look like "the code is always wrong". Ask for a fresh one instead.
          if (runtime.pairingRequest && runtime.pairingCode) {
            log.warn(
              `${logTag}Pairing attempt ended before it completed (code ${code ?? '?'}: ${message}). ` +
                `The code ${runtime.pairingCode} is no longer valid - requesting a new one.`
            );
            runtime.pairingCode = null;
            runtime.pairingError = null;
            runtime.reconnectAttempts = 0;
            scheduleTimer(() => {
              if (!runtime.stopping) void start();
            }, loggedOutDelayMs);
            return;
          }
          if (code === DisconnectReason.restartRequired) {
            log.info(`${logTag}WhatsApp requested a restart (normal after QR scan). Reconnecting now.`);
            runtime.reconnectAttempts = 0;
            scheduleTimer(() => {
              if (!runtime.stopping) void start();
            }, restartDelayMs);
            return;
          }
          scheduleReconnect(`code ${code ?? '?'}: ${message}`);
        }
      });

      sock.ev.on('messages.upsert', ({ type, messages }) => {
        if (runtime.sock !== sock) return; // event from an old socket
        if (type !== 'notify') return;
        for (const msg of messages || []) {
          const jid = msg.key?.remoteJid;
          if (!msg.message || !isPrivateChat(jid)) continue;

          // An echo of something we sent ourselves: nothing to do.
          if (msg.key.fromMe && isOwnMessage(msg.key.id)) continue;

          void (async () => {
            // Not awaited: the tick is a courtesy, the reply is the work.
            // Waiting for it put the delay in front of everything that came
            // after, so a second of politeness became a second of silence.
            if (!msg.key.fromMe) markRead(msg);
            try {
              await messageHandler(msg);
            } catch (err) {
              log.error(`${logTag}Handling message from ${jid} failed: ${err.stack || err.message}`);
            }
          })();
        }
      });

      return { ok: true, message: 'Verbindung wird aufgebaut.' };
    } catch (err) {
      log.error(`${logTag}WhatsApp start failed: ${err.message}`);
      scheduleReconnect(err.message);
      return { ok: false, message: err.message };
    } finally {
      runtime.starting = false;
    }
  }

  /**
   * Logs in with a pairing code instead of a QR image.
   *
   * WhatsApp only hands out a code while the socket is open and not yet
   * registered, so the connection is restarted and the code is requested from the
   * connection handler at exactly that moment. The owner then enters it on the
   * phone under Linked devices > Link with phone number instead.
   *
   * @param {string} phoneNumber the BOT's own number, international, digits only
   */
  async function startPairing(phoneNumber) {
    const number = String(phoneNumber || '').replace(/[^0-9]/g, '');
    if (number.length < 8 || number.length > 15) {
      return { ok: false, message: 'Bitte die Nummer international und nur mit Ziffern angeben, z.B. 41791234567.' };
    }
    if (isConnected()) {
      return { ok: false, message: 'WhatsApp ist bereits verbunden. Zuerst "Neu verknuepfen" waehlen.' };
    }

    runtime.pairingRequest = number;
    runtime.pairingCode = null;
    runtime.pairingError = null;

    // A fresh socket is needed: a code can only be requested on an unregistered
    // one. Stored credentials make the new socket resume the OLD device instead,
    // which WhatsApp then drops as logged out - so the owner sees a code that
    // can never work. Asking for a code is always a deliberate re-link, so
    // dropping the stored session here is what they asked for.
    runtime.stopping = true;
    clearReconnect();
    detachSocket();
    await clearSession(business);
    runtime.me = null;
    runtime.stopping = false;
    runtime.reconnectAttempts = 0;

    const res = await start();
    return { ok: res.ok !== false, message: 'Code wird angefordert, bitte einen Moment...', number };
  }

  /** Goes back to QR login and drops a pending pairing request. */
  function cancelPairing() {
    runtime.pairingRequest = null;
    runtime.pairingCode = null;
    runtime.pairingError = null;
    if (runtime.status === 'pairing') runtime.status = 'qr';
    return { ok: true };
  }

  async function stop() {
    runtime.stopping = true;
    clearReconnect();
    detachSocket();
    if (pendingCredsSave) {
      try { await pendingCredsSave; } catch {}
    }
    runtime.status = 'stopped';
    runtime.qrDataUrl = null;
    runtime.connectedAt = null;
    runtime.pairingRequest = null;
    runtime.pairingCode = null;
  }

  /** Logs out (unlinks the device) and starts again with a fresh QR code. */
  async function logoutAndRelink() {
    try {
      await runtime.sock?.logout();
    } catch (err) {
      log.warn(`${logTag}Logout failed: ${err.message}`);
    }
    await stop();
    await clearSession(business);
    runtime.me = null;
    runtime.stopping = false;
    return start();
  }

  /**
   * Unlinks the device and stays down - for a number that is being removed
   * altogether. Without the logout the entry survives under "Linked devices"
   * on her phone, pointing at a bot that no longer exists, and she has to go
   * and find it herself. A failed logout is not fatal: the session is cleared
   * either way, so this process will never speak as that number again.
   */
  async function logoutAndStop() {
    try {
      await runtime.sock?.logout();
    } catch (err) {
      log.warn(`${logTag}Logout failed (removing anyway): ${err.message}`);
    }
    await stop();
    await clearSession(business);
    runtime.me = null;
  }

  return {
    business,
    start, stop, logoutAndRelink, logoutAndStop, getStatus, isConnected, onMessage,
    sendText, sendImage, forwardImage, downloadImage, downloadMedia, isPrivateChat, isOwnMessage,
    startPairing, cancelPairing,
  };
}

// Default export: a ready-made Party instance, so every existing
// `require('./whatsapp/client')` call site behaves exactly as before.
const partyClient = createWhatsAppClient('party');

module.exports = { ...partyClient, createWhatsAppClient };
