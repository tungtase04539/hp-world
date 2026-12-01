// Operational alerts persist to the admin journal; register() disables external delivery.
// Direct createAlerts() callers retain the legacy opt-in Telegram transport for compatibility.
// Durable catalog messages discard player/source text; recent() is a legacy RAM diagnostic.
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { createAlertJournal } from './alert-journal.js';
import { alertDefinition } from './alert-catalog.js';
import { createOperationalCollector } from './operational-alerts.js';

export const ALERT_POLICY = Object.freeze({
  KIND_GAP_MS: 60_000,
  KIND_GAP_OVERRIDE: Object.freeze({ selfharm: 0, start: 0, stop: 0, degrade: 300_000 }),
  MAX_PER_HOUR: 30,
  TIMEOUT_MS: 5000,
  MAX_TEXT: 1000,
});

export function createAlerts({ config, log, fetch: fetchFn = globalThis.fetch, now = () => Date.now(), policy = ALERT_POLICY, db, external = true } = {}) {
  const token = config?.secrets?.telegramBotToken || '';
  const chatId = config?.secrets?.telegramChatId || '';
  const enabled = external && !!(token && chatId);
  const lastByKind = new Map();
  const suppressed = new Map();
  const sentTimes = [];
  const history = [];
  const journal = createAlertJournal({ db, config, log });
  const prefix = config?.env === 'production' ? '' : `[${config?.env || 'dev'}] `;

  const remember = (e) => { history.push(e); if (history.length > 50) history.shift(); };
  // In Docker the game has no Internet route (SEC-3): TELEGRAM_VIA=host:port sends the HTTPS request through the portal
  // container's fixed TCP forward to api.telegram.org:443. TLS stays end-to-end (SNI + certificate of api.telegram.org).
  const via = String(config?.extra?.TELEGRAM_VIA ?? process.env.TELEGRAM_VIA ?? '').trim();
  function postVia(text) {
    const [host, port] = via.split(':');
    const body = JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true });
    return new Promise((resolve, reject) => {
      const req = https.request({
        host, port: Number(port) || 443, servername: 'api.telegram.org', method: 'POST', path: `/bot${token}/sendMessage`,
        headers: { host: 'api.telegram.org', 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) },
        timeout: policy.TIMEOUT_MS,
      }, (res) => { res.resume(); res.on('end', () => (res.statusCode >= 200 && res.statusCode < 300 ? resolve(true) : reject(new Error(`telegram http ${res.statusCode}`)))); });
      req.on('timeout', () => req.destroy(new Error('telegram timeout')));
      req.on('error', reject);
      req.end(body);
    });
  }
  async function post(text) {
    if (via && fetchFn === globalThis.fetch) return postVia(text);
    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(policy.TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`telegram http ${res.status}`);
    return true;
  }

  return {
    enabled,
    ready: () => journal.importEvents(),
    flush: () => journal.flush(),
    recent: () => history.slice().reverse(),
    list: options => journal.list(options),
    update: (id, status, note, actor) => journal.update(id, status, note, actor),
    async send(kind, text, { eventId } = {}) {
      const t = now();
      kind = String(kind || 'info').slice(0, 32);
      text = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, policy.MAX_TEXT);
      const severity = alertDefinition(kind)[0];
      const entry = { at: new Date(t).toISOString(), kind, severity, text, sent: false, reason: null, status: 'open', repeatCount: 1 };
      remember(entry);
      try {
        if (await journal.record(kind, t, eventId) === false) { entry.reason = 'duplicate'; return false; }
      }
      catch { entry.reason = 'journal_error'; log?.warn('Alert journal write failed'); return false; }
      if (!enabled) { entry.reason = 'disabled'; log?.info('alert saved to admin journal', { kind }); return false; }
      const gap = policy.KIND_GAP_OVERRIDE[kind] ?? policy.KIND_GAP_MS;
      const last = lastByKind.get(kind);
      while (sentTimes.length && t - sentTimes[0] > 3_600_000) sentTimes.shift();
      if ((last != null && t - last < gap) || sentTimes.length >= policy.MAX_PER_HOUR) {
        suppressed.set(kind, (suppressed.get(kind) || 0) + 1);
        entry.reason = 'rate_limited';
        return false;
      }
      lastByKind.set(kind, t);
      sentTimes.push(t);
      const n = suppressed.get(kind) || 0;
      suppressed.delete(kind);
      const body = `${prefix}Hải Phòng 3D — ${text}${n ? ` (+${n} cảnh báo cùng loại đã gộp)` : ''}`;
      try {
        await post(body);
        entry.sent = true;
        return true;
      } catch (e) {
        entry.reason = 'error';
        // never log the URL / token (an error message may quote the request URL)
        log?.warn('alert send failed', { kind, err: String(e?.message || e).split(token).join('[token]').split(chatId).join('[chat]') });
        return false;
      }
    },
  };
}

export function register(app) {
  const log = app.log.child({ mod: 'alerts' });
  const alerts = createAlerts({ config: app.config, log, db: app.db, external: false });
  app.provide('alerts', alerts);
  void alerts.ready().catch(() => log.warn('Alert journal import deferred'));
  app.onStop(() => alerts.flush());
  const send = (k, t) => alerts.send(k, t).catch(() => {});

  // crash detection: a marker file lives while the server runs; still there at the next start = unclean stop
  const marker = app.config.env === 'test' ? null : path.join(app.config.dataDir, 'run.marker');
  app.bus.on('start', ({ ports } = {}) => {
    let crashed = false;
    if (marker) {
      try { crashed = fs.existsSync(marker); fs.mkdirSync(path.dirname(marker), { recursive: true }); fs.writeFileSync(marker, String(Date.now())); } catch { /* read-only FS */ }
    }
    if (crashed) send('crash', 'Máy chủ vừa KHỞI ĐỘNG LẠI sau một lần dừng bất thường (sập hoặc mất điện). Kiểm tra nhật ký.');
    else send('start', `Máy chủ đã chạy (cổng game ${ports?.game ?? '?'}).`);
  });
  app.bus.on('stop', ({ reason } = {}) => { send('stop', `Máy chủ đang dừng (${reason || 'stop'}).`); });
  app.onStop(() => { if (marker) { try { fs.rmSync(marker, { force: true }); } catch { /* ignore */ } } });
  app.bus.on('degrade', ({ level, prev } = {}) => {
    if (level >= 2 && !(prev >= 2)) send('degrade', `Máy chủ quá tải: giảm chất lượng mức L${level}. Xem trang quản trị.`);
  });
  app.bus.on('alert', ({ kind, text } = {}) => send(kind || 'info', text || ''));
  // Other collectors can report a probe result without knowing the delivery or storage details.
  app.bus.on('ops-alert', ({ kind, text, severity } = {}) => send(kind || 'ops', text || severity || 'Operational check failed'));
  if (app.db && app.timers) {
    const collector = createOperationalCollector(app);
    app.provide('operationalAlerts', collector);
    app.bus.on('start', () => app.timers.every(60_000, 'operational_alerts', () => collector.sample()));
  }
}
