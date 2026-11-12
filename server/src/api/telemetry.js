// api/telemetry.js — OWNER: D2-14 (DOT2_SPEC §0.1 "Telemetry vào game", §2.7, §2.8, §2.10).
//   POST /v1/telemetry/boot  {tier, gpuClass, firstVisit, readyMs, fromLink}  → 204
//        · 400 bad_request (a field is outside its domain) · 404 not_found when TELEMETRY_BOOT=false
//        · 429 rate_limited (LIMITS.telemetryBootIp: 6 per 10 min per IP) · no auth (anonymous, decorative)
// The body is NEVER stored: one UPSERT adds 1 to boot_stats(day, tier, gpu_class, first_visit, from_link, bucket) —
// day = Vietnam calendar day, bucket = floor(log2(readyMs / 250)) clamped 0..15. No account, IP, user-agent or exact
// timestamp is written or logged (§0 luật 4). Rows older than 180 days are deleted on the same 6 h cadence as the
// netprobe cleanup job (api/netprobe.js owns that timer; this module only mirrors its schedule — see specGaps).
import { API_ERR } from '../../../js/shared/protocol.js';
import { httpError } from '../http/router.js';
import { vnDay, VN_OFFSET_MS } from '../game/persist.js';

export const BOOT_TELEMETRY = Object.freeze({
  GPU_CLASSES: Object.freeze(['igpu', 'dgpu', 'mobile', 'unknown']),
  FROM_LINKS: Object.freeze(['none', 'khu', 'meet']),
  MIN_MS: 500,
  MAX_MS: 600_000,
  MAX_BUCKET: 15,
  RETENTION_DAYS: 180,
});

// §2.10: bucket b covers [250·2^b, 250·2^(b+1)) ms, clamped to 0..15.
export function bootBucket(readyMs) {
  const b = Math.floor(Math.log2(readyMs / 250));
  return Math.max(0, Math.min(BOOT_TELEMETRY.MAX_BUCKET, b));
}

// Strict §2.8 domain check → clean record, or null (the route answers 400). Extra keys are ignored (forward compat).
export function validateBoot(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
  if (!Number.isInteger(b.tier) || b.tier < 0 || b.tier > 3) return null;
  if (typeof b.gpuClass !== 'string' || !BOOT_TELEMETRY.GPU_CLASSES.includes(b.gpuClass)) return null;
  if (typeof b.firstVisit !== 'boolean') return null;
  if (typeof b.readyMs !== 'number' || !Number.isFinite(b.readyMs)
      || b.readyMs < BOOT_TELEMETRY.MIN_MS || b.readyMs > BOOT_TELEMETRY.MAX_MS) return null;
  if (typeof b.fromLink !== 'string' || !BOOT_TELEMETRY.FROM_LINKS.includes(b.fromLink)) return null;
  return { tier: b.tier, gpuClass: b.gpuClass, firstVisit: b.firstVisit, readyMs: b.readyMs, fromLink: b.fromLink,
    bucket: bootBucket(b.readyMs) };
}

export function register(app) {
  const log = app.log.child ? app.log.child({ mod: 'telemetry' }) : app.log;
  const { db } = app;
  const m = app.metrics.counter('boot_telemetry_total', 'POST /v1/telemetry/boot results');
  const now = () => (typeof app.nowMs === 'function' ? app.nowMs() : Date.now());

  // 6 per 10 min per IP (IPv6 grouped by /48). Loopback/private addresses are exempt, like every other per-IP limit.
  const rateLimit = (req) => {
    const rl = app.has('ratelimit') ? app.get('ratelimit') : null;
    return rl && typeof rl.checkHttp === 'function' ? rl.checkHttp('telemetryBootIp', req.ip || '?', { ip: true }) : null;
  };

  app.http.post('/v1/telemetry/boot', async (req) => {
    // The route STAYS registered when the owner turns telemetry off — it answers 404 exactly like a missing route.
    if (app.config.telemetryBoot !== true) { m.inc(1, { r: 'off' }); throw httpError(404, API_ERR.NOT_FOUND); }
    const r = validateBoot(req.json);
    if (!r) { m.inc(1, { r: 'bad' }); throw httpError(400, API_ERR.BAD_REQUEST); }
    // day is the VIETNAM calendar day (the DB's current_date is not VN time); ONE upsert, nothing else is written.
    await db.query(
      `INSERT INTO boot_stats (day, tier, gpu_class, first_visit, from_link, bucket, n)
       VALUES ($1, $2, $3, $4, $5, $6, 1)
       ON CONFLICT (day, tier, gpu_class, first_visit, from_link, bucket)
       DO UPDATE SET n = boot_stats.n + 1`,
      [vnDay(now()), r.tier, r.gpuClass, r.firstVisit, r.fromLink, r.bucket]);
    m.inc(1, { r: 'ok' });
    // no return value → the router answers 204; never log the body or the IP (§0 luật 4).
  }, { rateLimit });

  // Keep 180 days. Same cadence as api/netprobe.js's 6 h cleanup job (that timer belongs to another WP's file).
  async function purge(days = BOOT_TELEMETRY.RETENTION_DAYS) {
    if (!Number.isSafeInteger(days) || days <= 0) throw httpError(400, API_ERR.BAD_REQUEST);
    const current = now();
    if (!Number.isFinite(current) || !Number.isFinite(new Date(current).getTime())) {
      throw httpError(400, API_ERR.BAD_REQUEST);
    }
    const cutoffMs = current - days * 86_400_000;
    const cutoffDate = new Date(cutoffMs + VN_OFFSET_MS);
    if (!Number.isFinite(new Date(cutoffMs).getTime()) || !Number.isFinite(cutoffDate.getTime())
        // PostgreSQL DATE starts at Julian day zero (4714-11-24 BC).
        || cutoffDate.getTime() < Date.parse('-004713-11-24T00:00:00.000Z')) {
      throw httpError(400, API_ERR.BAD_REQUEST);
    }
    let cutoff = vnDay(cutoffMs);
    const year = cutoffDate.getUTCFullYear();
    // vnDay's ten-character form covers ordinary years. Keep longer valid overrides too:
    // SQL DATE uses an unsigned AD year or a BC suffix, rather than ISO's signed year.
    if (year > 9999) cutoff = cutoffDate.toISOString().split('T')[0].slice(1);
    else if (year <= 0) {
      cutoff = `${String(1 - year).padStart(4, '0')}${cutoffDate.toISOString().split('T')[0].slice(-6)} BC`;
    }
    const r = await db.query('DELETE FROM boot_stats WHERE day < $1::date', [cutoff]);
    return r.rowCount;
  }

  app.provide('telemetry', { purge, bootBucket, validateBoot });

  if (app.bus && typeof app.bus.on === 'function') {
    app.bus.on('start', () => {
      if (!app.timers || typeof app.timers.every !== 'function') return;
      app.timers.every(6 * 3600_000, 'boot_stats_purge', async () => {
        try { const n = await purge(); if (n) log.info('boot_stats purge', { deleted: n }); } catch (e) { log.warn('boot_stats purge failed', { err: e }); }
      });
    });
  }
}
