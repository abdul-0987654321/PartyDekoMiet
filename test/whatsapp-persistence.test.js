'use strict';
/**
 * Tests for persistent WhatsApp auth state, BufferJSON round-trips,
 * unfinished-pairing detection, Signal key reload, disconnect handling,
 * deploy handover delay, and keep-alive self-ping.
 */

const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert');
const EventEmitter = require('node:events');
const { BufferJSON, DisconnectReason, initAuthCreds, proto } = require('@itsliaaa/baileys');

const db = require('../src/store/db');
const { createMemoryBackend } = require('../src/store/backend-memory');
const {
  useSheetAuthState,
  clearSession,
  hasSession,
  hasUnfinishedPairing,
} = require('../src/whatsapp/auth-state');
const { createWhatsAppClient } = require('../src/whatsapp/client');
const { waitForDeployHandover, resolveHandoverDelayMs } = require('../src/whatsapp/handover');
const { startKeepAlive } = require('../src/http/keepalive');

function makeFakeSocket() {
  const ev = new EventEmitter();
  const originalRemoveAll = ev.removeAllListeners.bind(ev);
  let removedAll = false;
  ev.removeAllListeners = (...args) => {
    removedAll = true;
    return originalRemoveAll(...args);
  };
  const sock = {
    ev,
    user: { id: '41791234567:1@s.whatsapp.net', lid: '12345@lid', name: 'Bot' },
    ended: false,
    loggedOut: false,
    end() {
      sock.ended = true;
    },
    async logout() {
      sock.loggedOut = true;
    },
    wasListenersRemoved() {
      return removedAll;
    },
  };
  return sock;
}

describe('BufferJSON persistence and session helpers', () => {
  let backend;

  beforeEach(async () => {
    backend = createMemoryBackend();
    await db.init(backend);
  });

  test('creds with binary Buffers survive JSON round-trip across storage reload', async () => {
    const { state, saveCreds } = useSheetAuthState('party');
    state.creds.me = { id: '41791234567:1@s.whatsapp.net', name: 'Tester' };
    state.creds.account = {
      details: Buffer.from('account-secret-bytes'),
      accountSignatureKey: Buffer.from([1, 2, 3, 4, 5]),
    };
    const originalNoisePriv = Buffer.from(state.creds.noiseKey.private);

    await saveCreds();

    // Simulate a fresh server boot loading from the same persistent backend.
    await db.init(backend);

    const reloaded = useSheetAuthState('party').state.creds;
    assert.ok(Buffer.isBuffer(reloaded.noiseKey.private), 'noiseKey.private must revive as a Buffer');
    assert.deepStrictEqual(reloaded.noiseKey.private, originalNoisePriv);
    assert.ok(Buffer.isBuffer(reloaded.account.details), 'nested Buffer must revive intact');
    assert.deepStrictEqual(reloaded.account.details, Buffer.from('account-secret-bytes'));
    assert.deepStrictEqual(reloaded.account.accountSignatureKey, Buffer.from([1, 2, 3, 4, 5]));
  });

  test('Signal keys and app-state-sync-key survive persistence and deletion', async () => {
    const auth = useSheetAuthState('party');
    const syncKeyBytes = Buffer.from([9, 8, 7, 6]);
    await auth.state.keys.set({
      'pre-key': {
        '42': { private: Buffer.from([10, 20, 30]), public: Buffer.from([40, 50, 60]) },
      },
      'app-state-sync-key': {
        'key-1': { keyData: syncKeyBytes },
      },
    });
    await db.flush();

    // Fresh process boot from persistent backend
    await db.init(backend);
    const reloadedAuth = useSheetAuthState('party');

    const preKeys = await reloadedAuth.state.keys.get('pre-key', ['42']);
    assert.ok(Buffer.isBuffer(preKeys['42'].private));
    assert.deepStrictEqual(preKeys['42'].private, Buffer.from([10, 20, 30]));

    const syncKeys = await reloadedAuth.state.keys.get('app-state-sync-key', ['key-1']);
    assert.ok(syncKeys['key-1'] instanceof proto.Message.AppStateSyncKeyData);
    assert.deepStrictEqual(Buffer.from(syncKeys['key-1'].keyData), syncKeyBytes);

    // Deleting a key removes it from persistent storage
    await reloadedAuth.state.keys.set({ 'pre-key': { '42': null } });
    await db.flush();
    assert.strictEqual(db.get('session', 'pre-key-42'), null);
  });

  test('hasSession requires both me and account; hasUnfinishedPairing detects me without account', async () => {
    assert.strictEqual(hasSession('party'), false);
    assert.strictEqual(hasUnfinishedPairing('party'), false);

    // Aborted pairing: me present, account absent
    const abortedCreds = initAuthCreds();
    abortedCreds.me = { id: '41791234567:1@s.whatsapp.net' };
    db.put('session', { key: 'creds', value: JSON.stringify(abortedCreds, BufferJSON.replacer) });
    assert.strictEqual(hasSession('party'), false);
    assert.strictEqual(hasUnfinishedPairing('party'), true);

    // Completed login: both me and account present
    const fullCreds = { ...abortedCreds, account: { details: Buffer.from([1]) } };
    db.put('session', { key: 'creds', value: JSON.stringify(fullCreds, BufferJSON.replacer) });
    assert.strictEqual(hasSession('party'), true);
    assert.strictEqual(hasUnfinishedPairing('party'), false);
  });

  test('db.reload(["session"]) picks up final Signal keys flushed by another instance', async () => {
    // New instance boots and sees key v1
    db.put('session', { key: 'session-123', value: JSON.stringify({ step: 1 }, BufferJSON.replacer) });
    await db.flush();
    await db.init(backend);
    assert.deepStrictEqual(JSON.parse(db.get('session', 'session-123').value), { step: 1 });

    // Previous instance flushes key v2 to backend before exiting
    await backend.write([
      {
        table: 'session',
        key: 'key',
        upsert: [{ key: 'session-123', value: JSON.stringify({ step: 2 }, BufferJSON.replacer) }],
        remove: [],
      },
    ]);

    // Reload pulls key v2 right before connecting
    await db.reload(['session']);
    assert.deepStrictEqual(JSON.parse(db.get('session', 'session-123').value), { step: 2 });
  });

  test('db.flush retries transient backend failures during shutdown', async () => {
    let calls = 0;
    const flakyBackend = {
      name: 'flaky',
      async load(tables) {
        return Object.fromEntries(tables.map((t) => [t, []]));
      },
      async write() {
        calls += 1;
        if (calls < 3) throw new Error('temporary 503');
      },
    };
    await db.init(flakyBackend);
    db.put('session', { key: 'creds', value: '{}' });

    await db.flush({ retries: 3, retryDelayMs: 1, throwOnError: true });
    assert.strictEqual(calls, 3);
    assert.strictEqual(db.status().pending, 0);
  });
});

describe('WhatsApp client socket lifecycle & disconnect handling', () => {
  beforeEach(async () => {
    await db.init(createMemoryBackend());
  });

  test('configures makeWASocket for low memory and clears aborted pairing before connecting', async () => {
    const sockets = [];
    const socketOpts = [];
    let cleared = 0;
    let pairingAborted = true;

    const client = createWhatsAppClient('party', {
      makeWASocket: (opts) => {
        socketOpts.push(opts);
        const s = makeFakeSocket();
        sockets.push(s);
        return s;
      },
      useSheetAuthState: () => ({
        state: { creds: initAuthCreds(), keys: { get: async () => ({}), set: async () => {} } },
        saveCreds: async () => {},
      }),
      hasSession: () => false,
      hasUnfinishedPairing: () => pairingAborted,
      clearSession: async () => {
        cleared += 1;
        pairingAborted = false;
      },
      resolveVersion: async () => [2, 3000, 1],
    });

    await client.start();
    assert.strictEqual(cleared, 1, 'unfinished pairing must be cleared before makeWASocket');
    assert.strictEqual(sockets.length, 1);
    assert.strictEqual(socketOpts[0].markOnlineOnConnect, false);
    assert.strictEqual(socketOpts[0].syncFullHistory, false);
    assert.strictEqual(socketOpts[0].shouldSyncHistoryMessage(), false);

    await client.stop();
    assert.strictEqual(sockets[0].ended, true, 'stop() must end socket cleanly');
    assert.strictEqual(sockets[0].loggedOut, false, 'stop() must never call logout()');
  });

  test('connectionReplaced sets status to replaced without reconnecting or clearing session', async () => {
    const sockets = [];
    let cleared = 0;
    const client = createWhatsAppClient('party', {
      makeWASocket: () => {
        const s = makeFakeSocket();
        sockets.push(s);
        return s;
      },
      useSheetAuthState: () => ({
        state: { creds: initAuthCreds(), keys: { get: async () => ({}), set: async () => {} } },
        saveCreds: async () => {},
      }),
      hasSession: () => true,
      hasUnfinishedPairing: () => false,
      clearSession: async () => { cleared += 1; },
      resolveVersion: async () => [2, 3000, 1],
      reconnectBaseMs: 10,
    });

    await client.start();
    const first = sockets[0];
    first.ev.emit('connection.update', { connection: 'open' });
    assert.strictEqual(client.getStatus().status, 'connected');

    first.ev.emit('connection.update', {
      connection: 'close',
      lastDisconnect: { error: { output: { statusCode: DisconnectReason.connectionReplaced }, message: 'replaced' } },
    });
    await new Promise((r) => setTimeout(r, 30));

    assert.strictEqual(client.getStatus().status, 'replaced');
    assert.strictEqual(sockets.length, 1, 'must not spawn a reconnect socket after connectionReplaced');
    assert.strictEqual(cleared, 0, 'must not clear stored session on connectionReplaced');
    assert.strictEqual(first.wasListenersRemoved(), true);
  });

  test('loggedOut clears session and starts fresh to emit a new QR', async () => {
    const sockets = [];
    let cleared = 0;
    const client = createWhatsAppClient('party', {
      makeWASocket: () => {
        const s = makeFakeSocket();
        sockets.push(s);
        return s;
      },
      useSheetAuthState: () => ({
        state: { creds: initAuthCreds(), keys: { get: async () => ({}), set: async () => {} } },
        saveCreds: async () => {},
      }),
      hasSession: () => true,
      hasUnfinishedPairing: () => false,
      clearSession: async () => { cleared += 1; },
      resolveVersion: async () => [2, 3000, 1],
      loggedOutDelayMs: 15,
    });

    await client.start();
    sockets[0].ev.emit('connection.update', {
      connection: 'close',
      lastDisconnect: { error: { output: { statusCode: DisconnectReason.loggedOut }, message: 'logged out' } },
    });

    await new Promise((r) => setTimeout(r, 50));
    assert.strictEqual(cleared, 1);
    assert.strictEqual(sockets.length, 2, 'must start a fresh socket after loggedOut');
    await client.stop();
  });

  test('restartRequired reconnects promptly and stale socket events are ignored', async () => {
    const sockets = [];
    const client = createWhatsAppClient('party', {
      makeWASocket: () => {
        const s = makeFakeSocket();
        sockets.push(s);
        return s;
      },
      useSheetAuthState: () => ({
        state: { creds: initAuthCreds(), keys: { get: async () => ({}), set: async () => {} } },
        saveCreds: async () => {},
      }),
      hasSession: () => true,
      hasUnfinishedPairing: () => false,
      clearSession: async () => {},
      resolveVersion: async () => [2, 3000, 1],
      restartDelayMs: 15,
    });

    await client.start();
    const stale = sockets[0];
    stale.ev.emit('connection.update', {
      connection: 'close',
      lastDisconnect: { error: { output: { statusCode: DisconnectReason.restartRequired }, message: 'restart' } },
    });

    await new Promise((r) => setTimeout(r, 50));
    assert.strictEqual(sockets.length, 2);
    const active = sockets[1];
    active.ev.emit('connection.update', { connection: 'open' });
    assert.strictEqual(client.getStatus().status, 'connected');

    // Emit close on stale socket — must be completely ignored
    stale.ev.emit('connection.update', {
      connection: 'close',
      lastDisconnect: { error: { output: { statusCode: DisconnectReason.loggedOut }, message: 'stale' } },
    });
    assert.strictEqual(client.getStatus().status, 'connected');
    await client.stop();
  });

  test('network disconnects reconnect with capped backoff and watchdog rescues hanging handshake', async () => {
    const sockets = [];
    const client = createWhatsAppClient('party', {
      makeWASocket: () => {
        const s = makeFakeSocket();
        sockets.push(s);
        return s;
      },
      useSheetAuthState: () => ({
        state: { creds: initAuthCreds(), keys: { get: async () => ({}), set: async () => {} } },
        saveCreds: async () => {},
      }),
      hasSession: () => true,
      hasUnfinishedPairing: () => false,
      clearSession: async () => {},
      resolveVersion: async () => [2, 3000, 1],
      connectWatchdogMs: 25,
      reconnectBaseMs: 15,
      reconnectCapMs: 30,
    });

    await client.start();
    // Socket 0 hangs in 'starting' -> watchdog fires -> reconnects
    await new Promise((r) => setTimeout(r, 80));
    assert.ok(sockets.length >= 2, 'watchdog must tear down hanging socket and reconnect');

    // Simulate network disconnect on active socket -> reconnects with backoff
    const current = sockets[sockets.length - 1];
    const countBefore = sockets.length;
    current.ev.emit('connection.update', {
      connection: 'close',
      lastDisconnect: { error: { output: { statusCode: 428 }, message: 'connection closed' } },
    });
    assert.strictEqual(client.getStatus().status, 'reconnecting');
    await new Promise((r) => setTimeout(r, 60));
    assert.ok(sockets.length > countBefore, 'must reconnect after network disconnect');
    await client.stop();
  });
});

describe('deploy handover and self-ping keep-alive', () => {
  test('resolveHandoverDelayMs defaults to 25s on Render and 0 locally unless overridden', () => {
    assert.strictEqual(resolveHandoverDelayMs({}), 0);
    assert.strictEqual(resolveHandoverDelayMs({ RENDER: 'true' }), 25000);
    assert.strictEqual(resolveHandoverDelayMs({ RENDER: 'true', WHATSAPP_START_DELAY_MS: '12000' }), 12000);
    assert.strictEqual(resolveHandoverDelayMs({ WHATSAPP_START_DELAY_MS: '5000' }), 5000);
  });

  test('waitForDeployHandover waits and reloads session only when stored session exists', async () => {
    let slept = 0;
    let reloaded = 0;

    const noSession = await waitForDeployHandover({
      delayMs: 25000,
      hasStoredSession: () => false,
      reloadSession: async () => { reloaded += 1; },
      sleep: async (ms) => { slept += ms; },
    });
    assert.deepStrictEqual(noSession, { waited: false, reloaded: false, aborted: false });
    assert.strictEqual(slept, 0);
    assert.strictEqual(reloaded, 0);

    const withSession = await waitForDeployHandover({
      delayMs: 25000,
      hasStoredSession: () => true,
      reloadSession: async () => { reloaded += 1; },
      sleep: async (ms) => { slept += ms; },
    });
    assert.deepStrictEqual(withSession, { waited: true, reloaded: true, aborted: false });
    assert.strictEqual(slept, 25000);
    assert.strictEqual(reloaded, 1);
  });

  test('startKeepAlive pings /health on schedule and stops cleanly', async () => {
    const pinged = [];
    const ka = startKeepAlive({
      url: 'https://example.onrender.com/',
      intervalMs: 20,
      enabled: true,
      fetchImpl: async (url) => {
        pinged.push(url);
        return { ok: true, status: 200 };
      },
    });
    assert.strictEqual(ka.active, true);
    assert.strictEqual(ka.url, 'https://example.onrender.com/health');

    await new Promise((r) => setTimeout(r, 55));
    ka.stop();
    const countAfterStop = pinged.length;
    assert.ok(countAfterStop >= 1, 'must ping /health automatically');
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(pinged.length, countAfterStop, 'stop() must cancel future pings');

    const disabled = startKeepAlive({ url: '', enabled: true });
    assert.strictEqual(disabled.active, false);
  });
});
