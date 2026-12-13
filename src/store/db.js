'use strict';
/**
 * Data layer: everything is held in memory for speed and written through to the
 * Google Sheet (apps-script/Code.gs), because Render's free instances have no
 * persistent disk - the container is wiped on every restart and deploy.
 *
 * Writes are batched: changes are queued and flushed every FLUSH_DELAY_MS in one
 * request, which keeps us inside the Apps Script quotas. On SIGTERM (Render deploy
 * or restart) index.js calls flush() before exiting. The WhatsApp session is the
 * one exception and is flushed immediately, because losing it costs a QR scan.
 *
 * Ported from the united / groupswatsapp bots, where this has been running in
 * production; only the table definitions below are specific to PartyDekoMiet.
 */

const log = require('../log');

const FLUSH_DELAY_MS = Number(process.env.STORAGE_FLUSH_MS || 1500);
const MAX_CELL = 45000; // Google Sheets allows 50,000 characters per cell
const CHUNK_SEP = '__';

/**
 * Table definitions. `key` is the unique column. `view` produces the human-readable
 * columns shown in the sheet; the full record is always stored as JSON in `_json`
 * (except for the session table, which stores Baileys data as-is in `value`).
 */
/**
 * Table definitions. `key` is the unique column. `view` produces the human-readable
 * columns the owner sees in the sheet; the full record is always stored as JSON in
 * `_json`. A `raw` table stores an opaque string in `value` instead (used for the
 * Baileys session and for internal bot state).
 */
/**
 * `business` tags which board a row belongs to: 'party' (PartyDekoMiet) or
 * 'studio' (the massage studio). Both bots write into the same Google Sheet,
 * so every row that can exist for either business carries this tag; the
 * dashboard filters by it, and a row with no tag is treated as 'party' for
 * backward compatibility with data written before this field existed.
 */
/**
 * A record's pictures, main one first, however they were saved.
 *
 * Three shapes exist in the sheet now: rows written before galleries, which
 * have a single `photoFileId`; rows written since, which have a comma-joined
 * `photoFileIds`; and whatever an HTTP caller hands us, which may be an array.
 * All three read back the same way, and a file id never contains a comma, so
 * joining and splitting is safe.
 */
function photoList(record) {
  const raw = record.photoFileIds ?? record.photoFileId ?? '';
  const list = Array.isArray(raw) ? raw : String(raw).split(',');
  const out = [];
  for (const id of list) {
    const clean = String(id).trim();
    // The same picture twice would be sent to a customer twice.
    if (clean && !out.includes(clean)) out.push(clean);
  }
  return out;
}

const TABLES = {
  session: { key: 'key', raw: true },
  state: { key: 'key', raw: true },
  customers: {
    // Keyed per business, not by jid alone. The two bots run on two numbers but
    // share this table, and the same person can write to both - as a party
    // customer and as a studio client. On a bare jid that is ONE row: whichever
    // bot wrote last owned the name, the occasion, the party date, and the
    // `business` tag flipped under the other one. Two businesses, two records.
    key: 'id',
    derive: (c) => c.id || `${c.business || 'party'}:${c.jid}`,
    view: (c) => ({
      id: c.id || `${c.business || 'party'}:${c.jid}`,
      jid: c.jid,
      business: c.business || 'party',
      phone: c.phone,
      name: c.name,
      pushName: c.pushName,
      lang: c.lang,
      occasion: c.occasion,
      theme: c.theme,
      childAge: c.childAge,
      partyDate: c.partyDate,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }),
  },
  bookings: {
    key: 'id',
    view: (b) => ({
      id: b.id,
      business: b.business || 'party',
      status: b.status, // PENDING | CONFIRMED | CANCELLED
      jid: b.jid,
      phone: b.phone,
      customerName: b.customerName,
      productId: b.productId,
      productTitle: b.productTitle,
      productUrl: b.productUrl,
      priceChf: b.priceChf,
      pickupDate: b.pickupDate,
      returnDate: b.returnDate,
      occasion: b.occasion,
      childAge: b.childAge,
      themeNotes: b.themeNotes,
      referencePhotoFileId: b.referencePhotoFileId,
      calendarEventId: b.calendarEventId,
      createdAt: b.createdAt,
      updatedAt: b.updatedAt,
    }),
  },
  chat: {
    key: 'id',
    view: (m) => ({
      id: m.id,
      business: m.business || 'party',
      at: m.at,
      jid: m.jid,
      direction: m.direction,
      text: m.text,
      image: m.image || '',
    }),
  },
  // ── Studio (massage studio): editable from the dashboard, no redeploy needed ──
  professionals: {
    key: 'id',
    view: (p) => ({
      id: p.id,
      active: p.active !== false,
      name: p.name,
      age: p.age || '',
      languages: Array.isArray(p.languages) ? p.languages.join(', ') : p.languages || '',
      locationId: p.locationId || '',
      // Her gallery, newest intent first: the owner asked for about five
      // pictures each, not one. Stored comma-joined the same way `languages`
      // is, because a sheet cell holds a string and nothing else.
      //
      // `photoFileId` stays as the FIRST of them. Every reader written before
      // galleries existed - the bot's tools, the status page, the dashboard -
      // asks for that one field and keeps working untouched, and a row saved
      // before today has its single photo read back as a gallery of one.
      photoFileIds: photoList(p).join(','),
      photoFileId: photoList(p)[0] || '',
      // Her own WhatsApp number, so an appointment for her reaches her even
      // when the customer wrote to the Studio's main number. Digits only.
      whatsapp: String(p.whatsapp || '').replace(/[^0-9]/g, ''),
      workingHours: p.workingHours || '', // free text per day, owner-edited
      // What she last said about herself, from her own phone. 'busy' holds
      // until she says otherwise - a client who stays an hour longer is exactly
      // the case where a timer would have expired and lied.
      availability: p.availability === 'busy' ? 'busy' : 'free',
      busySince: p.busySince || '',
      busyUntil: p.busyUntil || '', // only when she said how long
      busyNote: p.busyNote || '',
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }),
  },
  services: {
    key: 'id',
    view: (s) => ({
      id: s.id,
      professionalId: s.professionalId || '', // empty = offered by every professional
      active: s.active !== false,
      name: s.name,
      durationMin: s.durationMin || '',
      priceChf: s.priceChf || '',
      notes: s.notes || '', // e.g. what a package includes; never invented by the bot
      // A picture of the service itself - the room, the table, an example of
      // the work. Separate from a professional's photo: "show me the massage"
      // and "show me Sofia" are different questions and used to get the same
      // answer, which was her face.
      photoFileIds: photoList(s).join(','),
      photoFileId: photoList(s)[0] || '',
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }),
  },
  // Owner-written question/answer pairs, per business. The knowledge/ folder
  // holds the answers agreed at build time; this table is how the owner adds
  // and corrects answers afterwards without anyone touching the repo. Both
  // sources are merged into the prompt, these last so they win.
  faq: {
    key: 'id',
    view: (f) => ({
      id: f.id,
      business: f.business || 'party',
      active: f.active !== false,
      question: f.question,
      answerDe: f.answerDe || '',
      answerEn: f.answerEn || '',
      createdAt: f.createdAt,
      updatedAt: f.updatedAt,
    }),
  },
  locations: {
    key: 'id',
    view: (l) => ({
      id: l.id,
      active: l.active !== false,
      name: l.name,
      address: l.address || '',
      // A picture of the place itself - the entrance, the street door. A
      // customer who has been told an address still has to find the building,
      // and a photo of the door answers that better than a second line of
      // text. One is enough here; the gallery is for the professionals.
      photoFileId: l.photoFileId || '',
      createdAt: l.createdAt,
      updatedAt: l.updatedAt,
    }),
  },
  // Extra WhatsApp numbers, one per professional. PartyDekoMiet and the Studio
  // are not in here - those two are built in and cannot be deleted. Each row is
  // one more number the process connects, with its own session, its own chats
  // and its own customers; see src/lines.js.
  // The calendar itself, now that it is ours rather than Google's. Shaped like
  // a Google event on purpose: the availability maths in calendar/ reads these
  // unchanged, so nothing above it had to be rewritten. Tagged per business so
  // the two never see each other's days.
  calendarEvents: {
    key: 'id',
    view: (e) => ({
      id: e.id,
      business: e.business || 'party',
      allDay: e.allDay === true || e.allDay === 'true',
      startDate: e.startDate || '',
      endDate: e.endDate || '',
      startDateTime: e.startDateTime || '',
      endDateTime: e.endDateTime || '',
      timeZone: e.timeZone || '',
      summary: e.summary || '',
      description: e.description || '',
      transparency: e.transparency || 'opaque',
      privateJson: e.privateJson || '{}',
      source: e.source || 'bot', // bot | owner
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    }),
  },
  lines: {
    key: 'id',
    view: (l) => ({
      id: l.id,
      active: l.active !== false,
      name: l.name,
      professionalId: l.professionalId || '',
      // No alert column: her alerts go to the phone this number is connected
      // on. An old sheet keeps the column and it is simply blanked from now on.
      createdAt: l.createdAt,
      updatedAt: l.updatedAt,
    }),
  },
  appointments: {
    key: 'id',
    view: (a) => ({
      id: a.id,
      status: a.status, // PENDING | CONFIRMED | CANCELLED
      jid: a.jid,
      phone: a.phone,
      customerName: a.customerName,
      professionalId: a.professionalId,
      professionalName: a.professionalName,
      serviceId: a.serviceId,
      serviceName: a.serviceName,
      priceChf: a.priceChf,
      date: a.date, // YYYY-MM-DD
      startTime: a.startTime, // HH:MM, local (Europe/Zurich)
      endTime: a.endTime,
      calendarEventId: a.calendarEventId,
      sourcePortal: a.sourcePortal || '', // which ad/portal the lead came from, if known
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
    }),
  },
};

let backend = null;
const cache = {}; // table -> Map(key -> record)
const queue = {}; // table -> { upsert: Map(key -> record), remove: Set(key) }
const chunkedCols = {}; // table -> Set(column) that have ever been split
let timer = null;
let flushing = null;
let lastFlushError = null;
let lastFlushAt = null;

for (const t of Object.keys(TABLES)) {
  cache[t] = new Map();
  queue[t] = { upsert: new Map(), remove: new Set() };
  chunkedCols[t] = new Set();
}

// ---------- (de)serialization ----------

function toFlat(table, record) {
  const def = TABLES[table];
  const flat = def.raw ? { key: record.key, value: record.value } : { ...def.view(record), _json: JSON.stringify(record) };
  const out = {};
  for (const [col, val] of Object.entries(flat)) {
    const s = val == null ? '' : String(val);
    if (s.length <= MAX_CELL) {
      out[col] = s;
      if (chunkedCols[table].has(col)) out[col + CHUNK_SEP + 2] = ''; // terminate stale chunks
      continue;
    }
    chunkedCols[table].add(col);
    const parts = Math.ceil(s.length / MAX_CELL);
    for (let i = 0; i < parts; i++) {
      out[i === 0 ? col : col + CHUNK_SEP + (i + 1)] = s.slice(i * MAX_CELL, (i + 1) * MAX_CELL);
    }
    out[col + CHUNK_SEP + (parts + 1)] = '';
  }
  return out;
}

function joinChunks(table, row, col) {
  let s = row[col] || '';
  for (let i = 2; row[col + CHUNK_SEP + i]; i++) {
    chunkedCols[table].add(col);
    s += row[col + CHUNK_SEP + i];
  }
  return s;
}

function fromFlat(table, row) {
  const def = TABLES[table];
  if (def.raw) return { key: row.key, value: joinChunks(table, row, 'value') };
  const json = joinChunks(table, row, '_json');
  if (!json) return null;
  return JSON.parse(json);
}

// ---------- public API ----------

async function init(b) {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  while (flushing) await flushing;
  backend = b;
  const data = await backend.load(Object.keys(TABLES));
  for (const t of Object.keys(TABLES)) {
    queue[t].upsert.clear();
    queue[t].remove.clear();
  }
  for (const [table, rows] of Object.entries(data)) {
    if (!cache[table]) continue;
    cache[table].clear();
    for (const row of rows) {
      try {
        const rec = fromFlat(table, row);
        if (rec) cache[table].set(keyOf(table, rec), rec);
      } catch (err) {
        log.warn(`Skipping unreadable ${table} row: ${err.message}`);
      }
    }
  }
  log.info(
    `Loaded from ${backend.name}: ` + Object.keys(TABLES).map((t) => `${t}=${cache[t].size}`).join(', ')
  );
}

/**
 * Re-reads one or more tables from the backend (for example `['session']`
 * after the deploy handover delay so the new container sees final Signal keys
 * flushed by the previous instance), preserving any un-flushed local writes.
 */
async function reload(tables = Object.keys(TABLES)) {
  if (!backend) return;
  while (flushing) await flushing;
  const target = (Array.isArray(tables) ? tables : [tables]).filter((t) => TABLES[t]);
  if (!target.length) return;
  const data = await backend.load(target);
  for (const table of target) {
    const rows = data[table] || [];
    cache[table].clear();
    for (const row of rows) {
      try {
        const rec = fromFlat(table, row);
        if (rec) cache[table].set(keyOf(table, rec), rec);
      } catch (err) {
        log.warn(`Skipping unreadable ${table} row on reload: ${err.message}`);
      }
    }
    for (const [k, r] of queue[table].upsert) cache[table].set(k, r);
    for (const k of queue[table].remove) cache[table].delete(k);
  }
  log.info(`Reloaded from ${backend.name}: ` + target.map((t) => `${t}=${cache[t].size}`).join(', '));
}

function get(table, key) {
  return cache[table].get(String(key)) || null;
}

function all(table) {
  return Array.from(cache[table].values());
}

/**
 * The stored key for a record. `derive` lets a table build its key from other
 * fields, which is how customers get one row per business without every caller
 * having to compose the id itself - and how rows written before the key changed
 * still land in the right place on load.
 */
function keyOf(table, record) {
  const def = TABLES[table];
  return String(def.derive ? def.derive(record) : record[def.key]);
}

function put(table, record) {
  const def = TABLES[table];
  const key = keyOf(table, record);
  // Keep the derived key on the record, so what is written to the Sheet and
  // what is cached here agree.
  if (def.derive && record[def.key] !== key) record = { ...record, [def.key]: key };
  cache[table].set(key, record);
  queue[table].upsert.set(key, record);
  queue[table].remove.delete(key);
  schedule();
  return record;
}

function remove(table, key) {
  key = String(key);
  cache[table].delete(key);
  queue[table].upsert.delete(key);
  queue[table].remove.add(key);
  schedule();
}

function schedule() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    void flush();
  }, FLUSH_DELAY_MS);
  timer.unref?.();
}

function pendingCount() {
  return Object.values(queue).reduce((n, q) => n + q.upsert.size + q.remove.size, 0);
}

async function flushOnce() {
  const ops = [];
  const sent = {};
  for (const table of Object.keys(TABLES)) {
    const q = queue[table];
    if (!q.upsert.size && !q.remove.size) continue;
    sent[table] = { upsert: new Map(q.upsert), remove: new Set(q.remove) };
    q.upsert.clear();
    q.remove.clear();
    ops.push({
      table,
      key: TABLES[table].key,
      upsert: Array.from(sent[table].upsert.values()).map((r) => toFlat(table, r)),
      remove: Array.from(sent[table].remove),
    });
  }
  if (!ops.length) return null;

  flushing = (async () => {
    try {
      await backend.write(ops);
      lastFlushAt = new Date().toISOString();
      lastFlushError = null;
      return null;
    } catch (err) {
      lastFlushError = err.message;
      log.error(`Saving to ${backend.name} failed, will retry: ${err.message}`);
      // Put back whatever wasn't changed again in the meantime.
      for (const [table, s] of Object.entries(sent)) {
        const q = queue[table];
        for (const [k, r] of s.upsert) if (!q.upsert.has(k) && !q.remove.has(k)) q.upsert.set(k, r);
        for (const k of s.remove) if (!q.upsert.has(k) && !q.remove.has(k)) q.remove.add(k);
      }
      setTimeout(schedule, 5000).unref?.();
      return err;
    }
  })();
  try {
    return await flushing;
  } finally {
    flushing = null;
  }
}

/**
 * Sends all queued changes. Safe to call concurrently; resolves when everything
 * queued so far is written. Shutdown passes `{ retries: 3, throwOnError: true }`
 * so transient Sheets errors are retried before exiting.
 */
async function flush({ retries = 0, retryDelayMs = 1000, throwOnError = false } = {}) {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  while (flushing) await flushing; // one request at a time keeps writes in order
  if (!backend || pendingCount() === 0) return;

  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0 && retryDelayMs > 0) {
      await new Promise((r) => setTimeout(r, retryDelayMs * attempt));
    }
    lastErr = await flushOnce();
    if (!lastErr || pendingCount() === 0) return;
  }
  if (lastErr && throwOnError) throw lastErr;
}

function isInitialized() {
  return Boolean(backend);
}

function status() {
  return { backend: backend?.name || null, pending: pendingCount(), lastFlushAt, lastFlushError };
}

async function putFile(name, mimeType, buffer) {
  return backend.putFile(name, mimeType, buffer);
}

async function getFile(id) {
  return backend.getFile(id);
}

module.exports = {
  TABLES, init, reload, isInitialized, get, all, put, remove, flush, status, putFile, getFile, photoList,
  _toFlat: toFlat, _fromFlat: fromFlat,
};
