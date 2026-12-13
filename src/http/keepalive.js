'use strict';
/**
 * Optional self-ping keep-alive timer for PaaS hosts (such as Render's free
 * plan) that spin down after inactivity. Periodically requests `/health` at the
 * configured public URL so no external uptime monitor is required.
 */

const defaultLog = require('../log');

const DEFAULT_INTERVAL_MS = 4 * 60 * 1000;

function startKeepAlive({
  url = '',
  intervalMs = DEFAULT_INTERVAL_MS,
  enabled = true,
  fetchImpl = globalThis.fetch,
  log = defaultLog,
} = {}) {
  const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
  const ms = Number(intervalMs);
  if (!enabled || !cleanUrl || !Number.isFinite(ms) || ms <= 0 || typeof fetchImpl !== 'function') {
    return { active: false, url: null, intervalMs: null, pingNow: async () => false, stop: () => {} };
  }

  const target = `${cleanUrl}/health`;
  let stopped = false;

  async function pingNow() {
    if (stopped) return false;
    try {
      const res = await fetchImpl(target, {
        method: 'GET',
        headers: { 'User-Agent': 'partydekomiet-keepalive/1.0' },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        log.warn(`Keep-alive ping to ${target} returned HTTP ${res.status}`);
        return false;
      }
      return true;
    } catch (err) {
      log.warn(`Keep-alive ping to ${target} failed: ${err.message}`);
      return false;
    }
  }

  const timer = setInterval(() => {
    void pingNow();
  }, ms);
  timer.unref?.();

  log.info(`Keep-alive self-ping enabled every ${Math.round(ms / 1000)}s -> ${target}`);

  return {
    active: true,
    url: target,
    intervalMs: ms,
    pingNow,
    stop: () => {
      stopped = true;
      clearInterval(timer);
    },
  };
}

module.exports = { startKeepAlive, DEFAULT_INTERVAL_MS };
