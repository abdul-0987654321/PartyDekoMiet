'use strict';
/**
 * Zero-downtime deploy handover for WhatsApp sessions.
 *
 * When a new cloud container starts while the previous container is still
 * shutting down, connecting WhatsApp immediately creates a race: the new socket
 * replaces the old one before the old container flushes its final Signal keys
 * to persistent storage. Waiting briefly when a stored session exists, then
 * reloading the `session` table right before connecting, prevents key desync
 * and multi-instance reconnect loops.
 */

const defaultLog = require('../log');

const DEFAULT_HANDOVER_DELAY_MS = 25000;

function resolveHandoverDelayMs(env = process.env) {
  const raw = env.WHATSAPP_START_DELAY_MS;
  if (raw !== undefined && raw !== '') {
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }
  return env.RENDER ? DEFAULT_HANDOVER_DELAY_MS : 0;
}

async function waitForDeployHandover({
  delayMs = resolveHandoverDelayMs(),
  hasStoredSession,
  reloadSession,
  isShuttingDown = () => false,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  log = defaultLog,
} = {}) {
  const ms = Number(delayMs) || 0;
  if (ms <= 0) return { waited: false, reloaded: false, aborted: false };
  if (typeof hasStoredSession === 'function' && !hasStoredSession()) {
    return { waited: false, reloaded: false, aborted: false };
  }

  log.info(
    `Deploy handover: waiting ${Math.round(ms / 1000)}s before connecting WhatsApp ` +
      'so the previous instance finishes flushing Signal keys.'
  );
  await sleep(ms);

  if (isShuttingDown()) {
    return { waited: true, reloaded: false, aborted: true };
  }

  if (typeof reloadSession === 'function') {
    await reloadSession();
    return { waited: true, reloaded: true, aborted: false };
  }
  return { waited: true, reloaded: false, aborted: false };
}

module.exports = {
  DEFAULT_HANDOVER_DELAY_MS,
  resolveHandoverDelayMs,
  waitForDeployHandover,
};
