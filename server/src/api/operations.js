import crypto from 'node:crypto';
import { registerImage } from './feedback_image.js';
import https from 'node:https';
import fs from 'node:fs';
import { httpError } from '../http/router.js';
import { createKeyedLimiter, ipKey } from '../game/ratelimit.js';

export function ageFromYear(year, now = new Date()) {
  // A year alone cannot prove that this year's birthday has occurred.
  const age = now.getUTCFullYear() - year - 1;
  if (!Number.isInteger(year) || age < 16 || age > 110) throw httpError(403, 'age_blocked');
  return age < 18 ? '16-17' : '18+';
}
export function turnstileFileKeys(t) {
  const secret = t?.secret || t?.secretKey || t?.secret_key;
  const siteKey = t?.siteKey || t?.site_key || t?.sitekey;
  if (typeof secret !== 'string' || !secret || typeof siteKey !== 'string' || !siteKey) throw new Error('Invalid Turnstile file configuration');
  return { secret, siteKey };
}
export function parseTurnstileFile(text) {
  try { return turnstileFileKeys(JSON.parse(text)); }
  catch { throw new Error('Invalid Turnstile file configuration (contents suppressed)'); }
}
export function makeProof({ now = Date.now, bits = 17, max = 10000 } = {}) {
  const challenges = new Map();
  return {
    issue(ip) {
      for (const [k, v] of challenges) if (v.until <= now()) challenges.delete(k);
      if (challenges.size >= max) throw httpError(429, 'rate_limited');
      const nonce = crypto.randomBytes(24).toString('hex');
      challenges.set(nonce, { ip, until: now() + 120000 });
      return { nonce, bits, expiresIn: 120 };
    },
    consume(ip, nonce, answer) {
      const c = challenges.get(nonce);
      if (!c || c.ip !== ip || c.until <= now() || typeof answer !== 'string' || !/^\d{1,12}$/.test(answer)) return false;
      const h = crypto.createHash('sha256').update(nonce + ':' + answer).digest();
      if (h.readUInt32BE(0) >>> (32 - bits)) return false;
      challenges.delete(nonce); return true;
    },
  };
}
// Fixed-destination TLS through portal; the game retains no route to the home network.
export async function verifyTurnstile({ secret, token, ip, via, hostname, fetchFn = fetch }) {
  if (typeof token !== 'string' || token.length > 2048 || !token) return false;
  const body = new URLSearchParams({ secret, response: token, remoteip: ip }).toString();
  let data;
  if (!via) {
    const r = await fetchFn('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body, signal: AbortSignal.timeout(5000) });
    if (!r.ok) return false; data = await r.json();
  } else data = await new Promise((resolve, reject) => {
    const [host, port] = via.split(':');
    const req = https.request({ host, port: +port, servername: 'challenges.cloudflare.com', path: '/turnstile/v0/siteverify', method: 'POST', headers: { host: 'challenges.cloudflare.com', 'content-type': 'application/x-www-form-urlencoded', 'content-length': Buffer.byteLength(body) }, timeout: 5000 }, res => {
      let text = ''; res.on('data', b => { text += b; if (text.length > 16384) req.destroy(); });
      res.on('end', () => { try { resolve(JSON.parse(text)); } catch { reject(new Error('Invalid verification')); } });
    });
    req.on('timeout', () => req.destroy(new Error('Verification timeout'))); req.on('error', reject); req.end(body);
  });
  return data.success === true && (!hostname || data.hostname === hostname);
}

export async function register(app) {
  const cfg = app.config.demo || {};
  registerImage(app);
  let settings = { registrationOpen: true, message: '', maintenanceStart: null, maintenanceEnd: null };
  const saved = await app.db.one('SELECT value FROM ops_settings WHERE id=1');
  if (saved) settings = { ...settings, ...JSON.parse(saved.value) };
  const proof = makeProof(), limiter = createKeyedLimiter({ rate: 1 / 10, burst: 3, max: 20000 });
  const active = () => {
    const now = Date.now(); return settings.maintenanceStart !== null && now >= Date.parse(settings.maintenanceStart) && now < Date.parse(settings.maintenanceEnd);
  };
  const publicStatus = () => ({ state: active() ? 'maintenance' : 'running', onlineApprox: Math.round(app.get('sessions').load() / 10) * 10, message: settings.message, maintenanceStart: settings.maintenanceStart, maintenanceEnd: settings.maintenanceEnd, registrationOpen: settings.registrationOpen });
  let turnstile = { secret: app.config.secrets.turnstileSecret || '', siteKey: cfg.siteKey || '' };
  // Explicitly permitted file; never print it or copy it into an image. Docker uses operator-provided env instead.
  if (app.config.env !== 'test' && !app.config.inDocker && cfg.public && fs.existsSync('C:/Users/Admin/.cloudflare/turnstile.json')) {
    turnstile = parseTurnstileFile(fs.readFileSync('C:/Users/Admin/.cloudflare/turnstile.json', 'utf8'));
  }
  app.provide('operations', {
    active, publicStatus, settings: () => ({ ...settings }),
    async update(b) {
      if (typeof b.registrationOpen !== 'boolean' || typeof b.message !== 'string' || b.message.length > 300) throw httpError(400, 'bad_request');
      if (b.maintenanceStart != null && (!Number.isFinite(Date.parse(b.maintenanceStart)) || !Number.isFinite(Date.parse(b.maintenanceEnd)) || Date.parse(b.maintenanceEnd) <= Date.parse(b.maintenanceStart))) throw httpError(400, 'bad_schedule');
      const next = { registrationOpen: b.registrationOpen, message: b.message, maintenanceStart: b.maintenanceStart || null, maintenanceEnd: b.maintenanceStart ? b.maintenanceEnd : null };
      await app.db.query('UPDATE ops_settings SET value=$1 WHERE id=1', [JSON.stringify(next)]);
      settings = next;
      app.get('sessions').broadcastChat(settings.message || 'Lịch vận hành máy chủ đã thay đổi.');
      return publicStatus();
    },
    async registration(req, b) {
      if (!settings.registrationOpen || active()) throw httpError(503, 'registration_closed');
      if (!cfg.public) return;
      b.ageBand = ageFromYear(b.birthYear); // raw year never enters storage or logs
      const ip = ipKey(req.ip);
      if (!limiter.take(ip)) throw httpError(429, 'rate_limited');
      if (turnstile.secret) {
        let valid = false;
        try { valid = await verifyTurnstile({ secret: turnstile.secret, token: b.turnstileToken, ip: req.ip, via: cfg.via, hostname: cfg.hostname }); } catch { /* fail closed, never silently bypass Turnstile */ }
        if (!valid) throw httpError(403, 'bot_check_failed');
      } else if (!proof.consume(ip, b.proofNonce, b.proofAnswer)) throw httpError(403, 'proof_required');
    },
    async quota(q, ip) {
      if (!cfg.public) return;
      const day = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
      await q.query('DELETE FROM registration_daily WHERE day < $1', [day]);
      const hash = crypto.createHmac('sha256', app.config.secrets.recoveryPepper).update(day + ':' + ipKey(ip)).digest('hex');
      const row = await q.one(`INSERT INTO registration_daily (day, ip_hash, n) VALUES ($1,$2,1)
        ON CONFLICT(day,ip_hash) DO UPDATE SET n=registration_daily.n+1 WHERE registration_daily.n < $3 RETURNING n`, [day, hash, cfg.perIpDay || 10]);
      if (!row) throw httpError(429, 'registration_daily_limit');
    },
  });
  app.http.get('/v1/registration', req => {
    if (!limiter.take('challenge:' + ipKey(req.ip))) throw httpError(429, 'rate_limited');
    return { enabled: !!cfg.public, open: settings.registrationOpen && !active(), siteKey: turnstile.secret ? turnstile.siteKey : '', proof: cfg.public && !turnstile.secret ? proof.issue(ipKey(req.ip)) : null };
  });
  app.http.get('/v1/status', publicStatus);
  // status.phocang.app lands here; only the public status page is reachable through this hostname.
  app.http.get('/', (req, res) => res.text('', 302, 'text/plain', { Location: '/status' }));
  app.http.get('/status', (req, res) => res.text(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Phố Cảng — trạng thái</title><h1>Phố Cảng</h1><p id="state">Đang kiểm tra…</p><script>async function refresh(){try{const s=await(await fetch('/v1/status')).json();document.getElementById('state').textContent=(s.state==='maintenance'?'Bảo trì':'Đang chạy')+' · khoảng '+s.onlineApprox+' người · '+s.message+(s.maintenanceStart?' · Lịch: '+s.maintenanceStart+' → '+s.maintenanceEnd:'')}catch{document.getElementById('state').textContent='Không kết nối được máy chủ'}}refresh();setInterval(refresh,30000)</script></html>`, 200, 'text/html; charset=utf-8'));
  app.http.get('/robots.txt', (req, res) => res.text('User-agent: *\nDisallow: /\n'));
  let wasActive = active();
  app.bus.on('start', () => app.timers.every(10000, 'ops_maintenance', () => {
    const current = active();
    if (current !== wasActive) { app.get('sessions').broadcastChat(current ? 'Máy chủ đang bảo trì. ' + settings.message : 'Máy chủ đã hết bảo trì.'); wasActive = current; }
  }));
}
