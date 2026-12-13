'use strict';
/**
 * Baileys auth state stored in the `session` table of the Google Sheet instead of
 * local files (same layout as Baileys' useMultiFileAuthState: "creds" plus
 * "<type>-<id>" keys).
 *
 * Render's free instances have no persistent disk, so file-based auth would mean
 * a new QR scan after every deploy. Credential changes are flushed immediately
 * rather than batched, because losing them costs the owner a QR scan.
 */

const { initAuthCreds, BufferJSON, proto, makeCacheableSignalKeyStore } = require('@itsliaaa/baileys');
const pino = require('pino');
const db = require('../store/db');
const log = require('../log');

const silentLogger = pino({ level: 'silent' });

/**
 * Every WhatsApp number shares this one `session` table, so each number's rows
 * need their own key namespace - otherwise one login overwrites another, or
 * clearing one session wipes them all. The rules live in session-keys.js,
 * which has no dependencies and can be tested without Baileys installed.
 */
const { keyPrefix, ownedBy } = require('./session-keys');

const read = (key, business) => {
  const row = db.get('session', keyPrefix(business) + key);
  if (!row?.value) return null;
  try {
    return JSON.parse(row.value, BufferJSON.reviver);
  } catch (err) {
    log.warn(`Corrupt session row "${keyPrefix(business) + key}", ignoring: ${err.message}`);
    return null;
  }
};
const write = (key, value, business) =>
  db.put('session', { key: keyPrefix(business) + key, value: JSON.stringify(value, BufferJSON.replacer) });

/**
 * @param {string} [business] defaults to 'party' - existing callers are unaffected.
 * @param {object} [opts]
 * @param {object} [opts.logger] pino logger passed to makeCacheableSignalKeyStore
 * @param {boolean} [opts.cacheKeys] wraps keys in makeCacheableSignalKeyStore (default true)
 */
function useSheetAuthState(business = 'party', { logger = silentLogger, cacheKeys = true } = {}) {
  const creds = read('creds', business) || initAuthCreds();
  const rawKeys = {
    get: async (type, ids) => {
      const data = {};
      for (const id of ids) {
        let value = read(`${type}-${id}`, business);
        if (type === 'app-state-sync-key' && value) {
          value = proto.Message.AppStateSyncKeyData.fromObject(value);
        }
        data[id] = value;
      }
      return data;
    },
    set: async (data) => {
      for (const type in data) {
        for (const id in data[type]) {
          const value = data[type][id];
          if (value) write(`${type}-${id}`, value, business);
          else db.remove('session', keyPrefix(business) + `${type}-${id}`);
        }
      }
    },
  };

  return {
    state: {
      creds,
      keys: cacheKeys ? makeCacheableSignalKeyStore(rawKeys, logger) : rawKeys,
    },
    saveCreds: async () => {
      write('creds', creds, business);
      await db.flush(); // creds changes (e.g. after QR scan) are critical — persist immediately
    },
  };
}

/** Wipes the stored WhatsApp session for one number (after logout), so the next start shows a fresh QR. */
async function clearSession(business = 'party') {
  for (const row of db.all('session')) {
    if (ownedBy(row.key, business)) db.remove('session', row.key);
  }
  await db.flush();
}

/** True ONLY when a completed QR/pairing login is stored (`me` and `account` both present). */
function hasSession(business = 'party') {
  const creds = read('creds', business);
  return Boolean(creds?.me && creds?.account);
}

/** True when a pairing attempt aborted before completion (`me` set without `account`). */
function hasUnfinishedPairing(business = 'party') {
  const creds = read('creds', business);
  return Boolean(creds?.me && !creds?.account);
}

module.exports = {
  useSheetAuthState,
  clearSession,
  hasSession,
  hasUnfinishedPairing,
  keyPrefix,
  ownedBy,
};
