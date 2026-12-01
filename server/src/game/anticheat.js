// Server-side anti-cheat evidence. The hot path only copies a bounded sample into RAM and
// schedules background work; database and Storage work never runs in the tick.
import crypto from 'node:crypto';
import { gzip, gunzip } from 'node:zlib';
import { promisify } from 'node:util';
import { privateStorage } from '../api/private_storage.js';

export const ANTICHEAT_ALERT_KINDS = Object.freeze({
  anticheat_db_quota: ['warning', 'DB chống gian lận gần ngưỡng dung lượng đã cấu hình.', 'Xem dung lượng toàn DB, hạn giữ 30/180 ngày và hàng đợi Storage; kiểm tra trước khi tăng hạn mức.'],
  anticheat_storage_quota: ['warning', 'Storage chống gian lận gần ngưỡng dung lượng đã cấu hình.', 'Kiểm tra tệp hết hạn và hàng đợi xoá; đối chiếu tổng dung lượng dự án trong Supabase.'],
  anticheat_backlog: ['warning', 'Hàng đợi chống gian lận bị đầy hoặc chưa ghi đủ dữ liệu.', 'Kiểm tra DB/Storage và metric anticheat_queue_dropped_total; không dùng dữ liệu thiếu để kết luận gian lận.'],
});

const MAX_EVENTS = 10000;
const MAX_SAMPLES = 250000;
const HOUR = 3600000;
const finite = (n, d = 0) => Number.isFinite(Number(n)) ? Number(n) : d;
const iso = t => new Date(t).toISOString();
const uuid = () => crypto.randomUUID();
const shortId = id => crypto.createHash('sha256').update(String(id)).digest('hex').slice(0, 16);
const zip = promisify(gzip), unzip = promisify(gunzip);

export function scoreSession({ positions = [], actions = [], violations = [], startedAt = 0, endedAt = Date.now(), earnings = 0, incomeBaseline = 250000 } = {}) {
  const gaps = [], speeds = positions.map(p => finite(p.speed)).filter(Number.isFinite);
  for (let i = 1; i < positions.length; i++) gaps.push(Math.max(0, finite(positions[i].at) - finite(positions[i - 1].at)));
  const actionGaps = [];
  for (let i = 1; i < actions.length; i++) actionGaps.push(Math.max(0, finite(actions[i].at) - finite(actions[i - 1].at)));
  const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
  const sorted = [...speeds].sort((a, b) => a - b);
  const percentile = (xs, p) => xs.length ? xs[Math.min(xs.length - 1, Math.floor((xs.length - 1) * p))] : 0;
  const cadenceGaps = actionGaps.length >= 3 ? actionGaps : gaps;
  const gapMean = mean(cadenceGaps), gapSd = Math.sqrt(mean(cadenceGaps.map(x => (x - gapMean) ** 2)));
  let jumps = 0, straight = 0, movingTurns = 0, repeats = 0;
  const visited = new Map();
  for (let i = 1; i < positions.length; i++) {
    const a = positions[i - 1], b = positions[i];
    const d = Math.hypot(finite(b.x) - finite(a.x), finite(b.z) - finite(a.z));
    const dt = Math.max(1, finite(b.at) - finite(a.at));
    if (d > 80 && dt < 3000 && a.zone === b.zone && a.epoch === b.epoch) jumps++;
    if (i > 1) {
      const c = positions[i - 2];
      const ab = Math.atan2(finite(b.z) - finite(a.z), finite(b.x) - finite(a.x));
      const ca = Math.atan2(finite(a.z) - finite(c.z), finite(a.x) - finite(c.x));
      if (d > .5 && Math.hypot(a.x - c.x, a.z - c.z) > .5) {
        movingTurns++;
        if (Math.abs(Math.atan2(Math.sin(ab - ca), Math.cos(ab - ca))) < 0.06) straight++;
      }
    }
    if (d > .5) {
      const cell = `${Math.round(b.x / 2)}:${Math.round(b.z / 2)}`;
      if (visited.has(cell) && b.at - visited.get(cell) > 30000) repeats++;
      visited.set(cell, b.at);
    }
  }
  const straightRatio = movingTurns > 8 ? straight / movingTurns : 0;
  const cadenceCv = cadenceGaps.length ? (gapMean ? gapSd / gapMean : 0) : 1;
  const durationH = Math.max(1 / 3600, (endedAt - startedAt) / HOUR);
  const byKind = {};
  for (const v of violations) byKind[v.kind] = (byKind[v.kind] || 0) + 1;
  const reasons = [];
  // F2: 40 samples at HOME 1000ms / Interior 1500ms, jitter 0/5/30ms
  // (including 80 +/- 30ms delivery), must add zero cadence points. Active
  // 1370/2000ms commands with 0..10ms jitter retain 40 points. Period alone
  // cannot distinguish a timer from a player; other evidence still contributes.
  const clientPollCadence = [1000, 1500].some(period => Math.abs(gapMean - period) <= period * .02);
  const regularActions = actions.length >= 20 && gapMean > 0 && cadenceCv < .02 && !clientPollCadence;
  let hack = Math.min(70, jumps * 18 + (byKind.speed || 0) * 5 + (byKind.teleport || 0) * 18 + ((byKind.payload || 0) + (byKind.payload_invalid || 0)) * 8 + ((byKind.impossible || 0) + (byKind.action_invalid || 0)) * 8);
  let bot = Math.min(70, (regularActions ? 40 : 0) + (straightRatio > 0.95 ? 10 : 0) + (repeats > 8 ? 15 : 0) + (durationH > 8 && actions.length > 100 ? 15 : 0));
  if (hack >= 25 || violations.length >= 10) reasons.push('vi phạm máy chủ: ' + Object.entries(byKind).map(([kind,n]) => `${kind}=${n}`).join(', '));
  if (jumps) reasons.push(`${jumps} lần nhảy vị trí bất thường`);
  if (regularActions) reasons.push('nhịp thao tác đều bất thường; cần đối chiếu hoạt động thực tế');
  if (straightRatio > 0.85 && positions.length > 8) reasons.push('quỹ đạo quá thẳng/lặp');
  if (repeats > 8) reasons.push(`${repeats} ô đường đi được lặp lại sau hơn 30 giây`);
  if (durationH > 8) reasons.push('chơi liên tục trên 8 giờ');
  if (durationH >= .25 && earnings / durationH > incomeBaseline * 3) { bot += 20; reasons.push(`thu nhập/giờ vượt 3 lần chuẩn cấu hình ${incomeBaseline}`); }
  const score = Math.round(Math.min(100, Math.max(hack, bot) + Math.min(20, violations.length * 0.5)) * 100) / 100;
  const category = score >= 35 && hack >= bot ? 'hack' : score >= 35 ? 'bot' : score >= 20 ? 'review' : 'normal';
  return {
    score, category, reasons,
    feature: { modelVersion: 1, speedMean: Math.round(mean(speeds) * 100) / 100, speedP95: Math.round(percentile(sorted, .95) * 100) / 100,
      positionCount: positions.length, actionCount: actions.length, durationH: Math.round(durationH * 100) / 100,
      cadenceCv: Math.round(cadenceCv * 1000) / 1000, jumps, straightRatio: Math.round(straightRatio * 1000) / 1000,
      repeats, violationCounts: byKind, incomePerHour: Math.round(earnings / durationH), incomeBaselinePerHour: incomeBaseline,
      speedBins: [0, 2, 8, 20, Infinity].map((max, i, bins) => speeds.filter(v => v <= max && (i === 0 || v > bins[i - 1])).length),
      reactionMsMean: mean(actions.map(a => a.reactionMs).filter(Number.isFinite)) || null },
  };
}

export async function encodeTrace(accountId, hour, samples) {
  let px = 0, pz = 0, pt = hour;
  const rows = samples.sort((a, b) => a.at - b.at).map(s => {
    const x = Math.round(s.x * 100), z = Math.round(s.z * 100), at = Math.round(s.at);
    const row = [Math.max(0, at - pt), x - px, z - pz,
      s.zone || null, s.mode || 0, Math.round(finite(s.speed) * 100) / 100, s.epoch || 0];
    px = x; pz = z; pt = at; return row;
  });
  return zip(Buffer.from(JSON.stringify({ v: 1, account: shortId(accountId), hour: iso(hour), samples: rows })));
}

export async function decodeTrace(payload) {
  const data = JSON.parse((await unzip(payload, { maxOutputLength: 16 * 1024 * 1024 })).toString('utf8'));
  if (data.v !== 1 || !Array.isArray(data.samples) || data.samples.length > 10000) throw new Error('invalid_trace');
  let x = 0, z = 0, at = Date.parse(data.hour);
  return data.samples.map(row => { at += row[0]; x += row[1]; z += row[2]; return { at, x: x / 100, z: z / 100, zone: row[3], mode: row[4], speed: row[5], epoch: row[6] }; });
}

export function register(app, options = {}) {
  const log = app.log.child({ mod: 'anticheat' });
  const cfg = app.config.anticheat || {};
  const enabled = cfg.enabled === true;
  let storage = options.storage || null;
  if (!storage && (app.config.storage?.configFile || app.config.storage?.s3File)) {
    try { storage = privateStorage({ ...app.config.storage, bucket: cfg.bucket, verifyBucket: true, allowedMimeTypes: ['application/gzip'], fileSizeLimit: 32 * 1024 * 1024 }); } catch (e) { log.warn('anti-cheat Storage unavailable', { err: e.message }); }
  }
  const events = [], samples = new Map(), states = new Map(), traceJobs = [], httpSessions = new Map();
  const bootId = uuid(), erased = new Set(), sessionKeys = new WeakMap();
  let draining = null, scheduled = false, stopped = false, sampleCount = 0;
  let storageReady = false, lastBacklogAlert = 0;
  if (enabled && !storage && app.config.env === 'production') throw new Error('Anti-cheat requires private Supabase Storage configuration');
  const backlog = () => {
    metrics.dropped.inc();
    if (Date.now() - lastBacklogAlert >= 60000) { lastBacklogAlert = Date.now(); app.bus.emit('alert', { kind: 'anticheat_backlog' }); }
  };
  const sessionKey = session => {
    if (!sessionKeys.has(session)) sessionKeys.set(session, String(session.sessionKey || uuid()));
    return sessionKeys.get(session);
  };
  const metrics = {
    events: app.metrics.counter('anticheat_events_queued_total', 'anti-cheat events queued'),
    samples: app.metrics.counter('anticheat_position_samples_total', 'anti-cheat position samples'),
    dropped: app.metrics.counter('anticheat_queue_dropped_total', 'anti-cheat queue drops'),
    bytes: app.metrics.counter('anticheat_trace_bytes_total', 'anti-cheat compressed trace bytes'),
  };
  const stateFor = (accountId, sessionKey, startedAt = Date.now()) => {
    const key = `${accountId}:${sessionKey}`;
    let s = states.get(key);
    if (!s) { s = { key, accountId, sessionKey, startedAt, positions: [], actions: [], violations: [], earnings: 0, lastSample: 0 }; states.set(key, s); }
    return s;
  };
  const enqueue = row => {
    if (!enabled || stopped || erased.has(row.accountId)) return;
    if (events.length >= MAX_EVENTS) { events.shift(); backlog(); }
    events.push(row); metrics.events.inc(); schedule();
  };
  function schedule() {
    if (scheduled || stopped) return;
    scheduled = true;
    setImmediate(() => { scheduled = false; drain().catch(e => log.warn('anti-cheat drain failed', { code: e.code || 'unavailable' })); });
  }
  function queueTrace(accountId, hour, list) {
    if (!list?.length) return;
    const pending = traceJobs.find(job => job.accountId === accountId && job.hour === hour);
    if (pending) { pending.samples = list.slice(); return; }
    if (traceJobs.length >= 2000) { traceJobs.shift(); backlog(); }
    traceJobs.push({ accountId, hour, samples: list.slice() });
    schedule();
  }
  function drain() {
    if (!enabled) return Promise.resolve();
    if (draining) return draining;
    draining = drainOnce().finally(() => { draining = null; });
    return draining;
  }
  async function drainOnce() {
    try {
      // One batched lookup off the tick also detects direct SQL/Auth cascades,
      // which do not emit the application's account:deleted bus event.
      await reconcileAccounts();
      if (events.length) {
        // Match multi-account gameplay lock order (GROUP/economy authority).
        const batch = events.splice(0, 100).sort((a,b) => a.accountId.localeCompare(b.accountId));
        try { await app.db.tx(async q => { for (const e of batch) {
          const a = await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [e.accountId]);
          if (!a) forget(e.accountId);
          if (!a || erased.has(e.accountId)) continue;
          await q.query(`INSERT INTO anticheat_events(event_id,account_id,session_key,event_type,kind,occurred_at,zone,object_id,result,detail) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT(event_id) DO NOTHING`, [e.eventId, e.accountId, e.sessionKey, e.eventType, e.kind, new Date(e.at), e.zone, e.objectId, e.result, JSON.stringify(e.detail || {})]);
        } }); }
        catch (e) { events.unshift(...batch); log.warn('anti-cheat event drain failed', { err: e.message }); }
      }
      for (let i = 0; i < 4 && traceJobs.length; i++) {
        const job = traceJobs[0];
        const snapshot = job.samples;
        try {
          const payload = await encodeTrace(job.accountId, job.hour, snapshot);
          // One object/account/hour/process generation. New generations never
          // overwrite a previous process's partial hour after a restart.
          const key = `anticheat/${shortId(job.accountId)}/${new Date(job.hour).toISOString().slice(0, 13).replace('T', '-')}/${bootId}.json.gz`;
          await app.db.tx(async q => {
            // All producers share this quota lock; an outage cannot fill the DB
            // with compressed retry payloads beyond the configured budget.
            await q.query('SELECT pg_advisory_xact_lock($1)', [72420210]);
            const queued = await q.one('SELECT COALESCE(sum(octet_length(payload)),0) AS bytes FROM anticheat_trace_queue');
            const previous = await q.one('SELECT octet_length(payload) AS bytes FROM anticheat_trace_queue WHERE storage_key=$1', [key]);
            if (Number(queued.bytes) - Number(previous?.bytes || 0) + payload.length > (cfg.queueMaxBytes || 256 * 1024 ** 2)) { backlog(); throw new Error('anticheat_queue_full'); }
            const a = await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [job.accountId]);
            if (!a) forget(job.accountId);
            if (!a || erased.has(job.accountId)) return;
            await q.query(`INSERT INTO anticheat_traces(storage_key,account_id,hour,bytes) VALUES($1,$2,$3,$4) ON CONFLICT(storage_key) DO UPDATE SET bytes=EXCLUDED.bytes`, [key, job.accountId, new Date(job.hour), payload.length]);
            await q.query(`INSERT INTO anticheat_trace_queue(storage_key,account_id,payload) VALUES($1,$2,$3) ON CONFLICT(storage_key) DO UPDATE SET payload=EXCLUDED.payload, next_attempt=now()`, [key, job.accountId, payload]);
          });
          const index = traceJobs.indexOf(job);
          if (index >= 0 && job.samples === snapshot) traceJobs.splice(index, 1);
          metrics.bytes.inc(payload.length);
        } catch (e) { log.warn('anti-cheat trace queue failed', { code: e.code || 'unavailable' }); break; }
      }
      if (storage && !storageReady) {
        try { await storage.ensureBucket(); storageReady = true; }
        catch { app.bus.emit('alert', { kind: 'anticheat_backlog' }); }
      }
      if (storageReady) await uploadDue();
    } finally { /* retry only on the bounded timer, never spin on a failed DB */ }
  }
  async function uploadDue(uploads = true) {
    const rows = uploads ? (await app.db.query(`SELECT storage_key,payload FROM anticheat_trace_queue WHERE next_attempt<=now() ORDER BY created_at LIMIT 4`)).rows : [];
    for (const row of rows) {
      try {
        // Serialize remote writes with trace deletion. If erasure wins, no PUT;
        // if PUT wins, erasure queues the DELETE after the upload commits.
        await app.db.tx(async q => {
          const current = await q.one('SELECT storage_key FROM anticheat_traces WHERE storage_key=$1 FOR UPDATE', [row.storage_key]);
          if (!current) return;
          const latest = await q.one('SELECT payload FROM anticheat_trace_queue WHERE storage_key=$1', [row.storage_key]);
          if (!latest) return;
          await storage.putNamed(row.storage_key, latest.payload, 'application/gzip');
          await q.query('DELETE FROM anticheat_trace_queue WHERE storage_key=$1', [row.storage_key]);
        });
      }
      catch (e) { await app.db.query(`UPDATE anticheat_trace_queue SET attempts=attempts+1,next_attempt=now()+LEAST(interval '1 hour', interval '5 seconds' * power(2, LEAST(attempts,10))) WHERE storage_key=$1`, [row.storage_key]).catch(() => {}); log.warn('anti-cheat Storage upload failed', { code: e.code || 'unavailable' }); }
    }
    const dels = (await app.db.query(`SELECT storage_key FROM anticheat_storage_deletions WHERE next_attempt<=now() ORDER BY next_attempt LIMIT 20`)).rows;
    for (const row of dels) {
      try { await storage.removeNamed(row.storage_key); await app.db.query('DELETE FROM anticheat_storage_deletions WHERE storage_key=$1', [row.storage_key]); }
      catch { await app.db.query(`UPDATE anticheat_storage_deletions SET attempts=attempts+1,next_attempt=now()+LEAST(interval '1 hour', interval '1 minute' * power(2, LEAST(attempts,10))) WHERE storage_key=$1`, [row.storage_key]).catch(() => {}); }
    }
  }
  async function finalize(s, endedAt = Date.now(), remove = true) {
    if (!enabled || !s || !s.positions.length && !s.actions.length && !s.violations.length) return null;
    const earned = await app.db.one(`SELECT COALESCE(sum(amount),0) AS n FROM wallet_ledger WHERE account_id=$1 AND amount>0 AND created_at >= $2 AND created_at <= $3 AND source NOT LIKE '%refund%'`, [s.accountId, new Date(s.startedAt), new Date(endedAt)]);
    const out = scoreSession({ positions: s.positions, actions: s.actions, violations: s.violations, startedAt: s.startedAt, endedAt, earnings: Number(earned?.n || 0), incomeBaseline: cfg.incomeBaselinePerHour || 250000 });
    await app.db.tx(async q => {
      const a = await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [s.accountId]);
      if (!a) forget(s.accountId);
      if (!a || erased.has(s.accountId)) return;
      await q.query(`INSERT INTO anticheat_features(account_id,session_key,started_at,ended_at,feature,score,category,reasons) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(account_id,session_key) DO UPDATE SET ended_at=EXCLUDED.ended_at,feature=EXCLUDED.feature,score=EXCLUDED.score,category=EXCLUDED.category,reasons=EXCLUDED.reasons`, [s.accountId, s.sessionKey, new Date(s.startedAt), new Date(endedAt), JSON.stringify(out.feature), out.score, out.category, JSON.stringify(out.reasons)]);
    });
    if (remove) states.delete(s.key); return out;
  }
  function rotate() {
    for (const [key, list] of samples) {
      const sep = key.lastIndexOf(':'), hour = Number(key.slice(sep + 1));
      if (list.queuedCount !== list.length) { queueTrace(key.slice(0, sep), hour, list); list.queuedCount = list.length; }
      if (stopped || hour < Math.floor(Date.now() / HOUR) * HOUR) { sampleCount -= list.length; samples.delete(key); }
    }
  }
  function forget(accountId) {
    erased.add(accountId);
    httpSessions.delete(accountId);
    for (let i = events.length - 1; i >= 0; i--) if (events[i].accountId === accountId) events.splice(i, 1);
    for (let i = traceJobs.length - 1; i >= 0; i--) if (traceJobs[i].accountId === accountId) traceJobs.splice(i, 1);
    for (const key of [...states.keys()]) if (key.startsWith(`${accountId}:`)) states.delete(key);
    for (const [key, list] of samples) if (key.startsWith(`${accountId}:`)) { sampleCount -= list.length; samples.delete(key); }
  }
  async function activeAccount(accountId) {
    if (erased.has(accountId)) return false;
    const row = await app.db.one("SELECT id FROM accounts WHERE id=$1 AND status='active'", [accountId]);
    if (!row) forget(accountId);
    return !!row && !erased.has(accountId);
  }
  async function reconcileAccounts() {
    const ids = [...new Set([...states.values()].map(s => s.accountId).concat(events.map(e => e.accountId), traceJobs.map(j => j.accountId),
      [...samples.keys()].map(key => key.slice(0, key.lastIndexOf(':'))), [...httpSessions.keys()]))];
    if (!ids.length) return;
    const rows = await app.db.query("SELECT id FROM accounts WHERE id=ANY($1::uuid[]) AND status='active'", [ids]);
    const active = new Set(rows.rows.map(row => row.id));
    for (const id of ids) if (!active.has(id)) forget(id);
  }
  const service = {
    enabled, storage: () => storage,
    async maintainDeletions() {
      if (!storage) return;
      const pending = await app.db.one('SELECT 1 FROM anticheat_storage_deletions WHERE next_attempt<=now() LIMIT 1');
      if (!pending) return;
      if (!storageReady) { await storage.ensureBucket(); storageReady = true; }
      await uploadDue(false);
    },
    async flush({ traces = false, scores = false } = {}) {
      if (!enabled) return;
      if (traces) rotate();
      await drain();
      if (scores) for (const s of [...states.values()]) await finalize(s, s.endedAt || Date.now(), s.ended === true);
    },
    recordPosition(session, p = {}) {
      if (!enabled || stopped || !session?.accountId || erased.has(session.accountId)) return;
      const at = finite(p.at, Date.now()), state = stateFor(session.accountId, sessionKey(session), session.joinedAt || at);
      if (at - state.lastSample < (cfg.sampleMs || 2000)) return;
      state.lastSample = at;
      const x = Number(p.x ?? session.x), z = Number(p.z ?? session.z);
      if (!Number.isFinite(x) || !Number.isFinite(z)) return;
      const point = { at, x, z, zone: String(p.zone || p.cell || '').slice(0, 64) || null, mode: finite(p.mode, session.mode), speed: finite(p.speed) };
      point.epoch = session.corrEpoch || 0;
      const previous = state.positions.at(-1);
      if (previous && at > previous.at) point.speed = Math.round(Math.hypot(x - previous.x, z - previous.z) / ((at - previous.at) / 1000) * 100) / 100;
      state.positions.push(point); if (state.positions.length > 4000) state.positions.splice(0, 1000);
      metrics.samples.inc();
      const h = Math.floor(at / HOUR) * HOUR;
      for (const [key, old] of samples) {
        const sep = key.lastIndexOf(':');
        if (sep > 0 && key.slice(0, sep) === String(session.accountId) && Number(key.slice(sep + 1)) < h) {
          queueTrace(session.accountId, Number(key.slice(sep + 1)), old); samples.delete(key); sampleCount -= old.length;
        }
      }
      if (sampleCount >= MAX_SAMPLES) { backlog(); return; }
      const list = samples.get(`${session.accountId}:${h}`) || []; list.push(point); sampleCount++; samples.set(`${session.accountId}:${h}`, list);
    },
    recordAction(session, type, result = 'ok', meta = {}) {
      if (!enabled || stopped || !session?.accountId || erased.has(session.accountId)) return;
      const kind = String(type || 'unknown').slice(0, 48), s = stateFor(session.accountId, sessionKey(session), session.joinedAt || Date.now());
      s.actions.push({ at: Date.now(), kind, result });
      if (s.actions.length > 4000) s.actions.splice(0, 1000);
      enqueue({ eventId: uuid(), accountId: session.accountId, sessionKey: s.sessionKey, eventType: 'action', kind, at: Date.now(), zone: meta.zone || null, objectId: meta.objectId || null, result: String(result), detail: meta.requestId == null ? {} : { requestId: String(meta.requestId).slice(0, 80) } });
    },
    recordViolation(session, kind, detail = {}) {
      if (!enabled || stopped || !session?.accountId || erased.has(session.accountId)) return;
      const s = stateFor(session.accountId, sessionKey(session), session.joinedAt || Date.now()); s.violations.push({ kind: String(kind || 'unknown').slice(0, 48), at: Date.now() });
      if (s.violations.length > 4000) s.violations.splice(0, 1000);
      const evidence = { reason: String(detail.reason || '').slice(0, 120) };
      for (const field of ['fromX','fromZ','toX','toZ','claimedSpeed','limit','distance','dtS','points','epoch','mode','hard','sequence']) if (typeof detail[field] === 'boolean' || Number.isFinite(detail[field])) evidence[field] = detail[field];
      enqueue({ eventId: uuid(), accountId: session.accountId, sessionKey: s.sessionKey, eventType: 'violation', kind: String(kind || 'unknown').slice(0, 48), at: Date.now(), zone: String(session.entity?.cell ?? ''), objectId: null, result: 'rejected', detail: evidence });
    },
    async endSession(session, at = Date.now()) {
      if (!enabled || !session?.accountId) return null;
      const s = states.get(`${session.accountId}:${sessionKey(session)}`);
      if (s) { s.ended = true; s.endedAt = at; }
      return finalize(s, at);
    },
    async erase(q, accountId) {
      forget(accountId);
      await q.query('DELETE FROM anticheat_events WHERE account_id=$1', [accountId]);
      await q.query('DELETE FROM anticheat_features WHERE account_id=$1', [accountId]);
      await q.query('DELETE FROM anticheat_trace_queue WHERE account_id=$1', [accountId]);
      await q.query('DELETE FROM anticheat_traces WHERE account_id=$1', [accountId]);
    },
    async purge() {
      const raw = new Date(Date.now() - (cfg.rawDays || 30) * 86400000), score = new Date(Date.now() - (cfg.scoreDays || 180) * 86400000);
      return app.db.one('SELECT * FROM anticheat_purge($1,$2)', [raw, score]);
    },
    async suspects(limit = 100) { return (await app.db.query(`SELECT f.*,c.display_name FROM (SELECT DISTINCT ON (account_id) * FROM anticheat_features WHERE score>=20 AND ended_at>=now()-interval '180 days' ORDER BY account_id,score DESC,ended_at DESC) f LEFT JOIN characters c ON c.account_id=f.account_id ORDER BY f.score DESC,f.ended_at DESC LIMIT $1`, [Math.max(1, Math.min(500, limit))])).rows.map(row => ({ ...row, analysisId: shortId(row.account_id) })); },
    async account(accountId, { from, to, limit = 200 } = {}) {
      const empty = () => ({ analysisId: shortId(accountId), features: [], events: [], traces: [], positions: [], baseline: null });
      if (!await activeAccount(accountId)) return empty();
      const args = [accountId], where = ['account_id=$1']; if (from) { args.push(new Date(from)); where.push(`occurred_at >= $${args.length}`); } if (to) { args.push(new Date(to)); where.push(`occurred_at <= $${args.length}`); } args.push(Math.min(500, Math.max(1, limit)));
      const [features, events, traces] = await Promise.all([app.db.query('SELECT * FROM anticheat_features WHERE account_id=$1 ORDER BY ended_at DESC LIMIT $2', [accountId, args.at(-1)]), app.db.query(`SELECT * FROM anticheat_events WHERE ${where.join(' AND ')} ORDER BY occurred_at DESC LIMIT $${args.length}`, args), app.db.query('SELECT storage_key,hour,bytes,created_at FROM anticheat_traces WHERE account_id=$1 ORDER BY hour DESC LIMIT $2', [accountId, args.at(-1)])]);
      const live = [...states.values()].filter(s => s.accountId === accountId).flatMap(s => s.positions.slice(-200));
      const baseline = await app.db.one(`SELECT count(*) AS sessions,avg((feature->>'speedMean')::numeric) AS speed_mean,avg((feature->>'cadenceCv')::numeric) AS cadence_cv,avg((feature->>'incomePerHour')::numeric) AS income_per_hour FROM anticheat_features WHERE category='normal' AND ended_at>now()-interval '30 days' AND account_id<>$1`, [accountId]);
      if (!await activeAccount(accountId)) return empty();
      return { analysisId: shortId(accountId), features: features.rows, events: events.rows, traces: traces.rows, positions: live, baseline };
    },
    async trail(accountId, from, to) {
      const start = new Date(from || Date.now() - HOUR), end = new Date(to || Date.now());
      if (!Number.isFinite(+start) || !Number.isFinite(+end) || +end < +start || +end - +start > 24 * HOUR) throw new Error('invalid_range');
      const empty = () => ({ positions: [], truncated: false, unavailable: 0 });
      if (!await activeAccount(accountId)) return empty();
      const rows = (await app.db.query(`SELECT t.storage_key,t.bytes,q.payload FROM anticheat_traces t LEFT JOIN anticheat_trace_queue q USING(storage_key) WHERE t.account_id=$1 AND t.hour >= $2 AND t.hour <= $3 ORDER BY t.hour,t.storage_key LIMIT 49`, [accountId, new Date(Math.floor(+start / HOUR) * HOUR), end])).rows;
      if (rows.length > 48) throw new Error('range_too_large');
      let points = [], unavailable = 0;
      // Bounded signed reads, with no arbitrary client URL or browser CSP escape.
      for (const row of rows) {
        try {
          let bytes = row.payload;
          if (!bytes) {
            if (!storage || row.bytes > 4 * 1024 ** 2) { unavailable++; continue; }
            // Historical review remains available with collection OFF.
            if (!storageReady) { await storage.ensureBucket(); storageReady = true; }
            const url = await storage.signedNamed(row.storage_key);
            const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
            if (!response.ok) throw new Error('trace_unavailable');
            bytes = new Uint8Array(await response.arrayBuffer());
            if (bytes.length > 4 * 1024 ** 2) throw new Error('trace_too_large');
          }
          points.push(...await decodeTrace(bytes));
        } catch { unavailable++; }
      }
      if (!await activeAccount(accountId)) return empty();
      points.push(...[...states.values()].filter(s => s.accountId === accountId).flatMap(s => s.positions));
      const unique = new Map();
      for (const point of points) if (point.at >= +start && point.at <= +end) unique.set(`${Math.round(point.at)}:${point.x.toFixed(2)}:${point.z.toFixed(2)}`, point);
      points = [...unique.values()].sort((a,b) => a.at - b.at);
      return { positions: points.slice(0, 50000), truncated: points.length > 50000, unavailable };
    },
  };
  app.provide('anticheat', service);
  // HTTP gameplay commands cover jobs, purchases, quest claims, interiors,
  // talents/groups, clubs and party changes. Never retain bodies or auth tokens
  // in evidence. The existing verifier authenticates attribution asynchronously.
  let pendingHttp = 0;
  if (enabled && app.http?.observe) app.http.observe((req, response) => {
    if (!['POST','PUT','PATCH','DELETE'].includes(req.method) ||
        !/^\/v1\/(quest3|jobs3|economy|interiors|homes|life2?|quan|talents|clubs|resident|tour\/stamps|platform)(\/|$)/.test(req.path) ||
        /chat|message|voice|photo|feedback|push|profile/.test(req.path)) return;
    const token = /^Bearer (.{1,2048})$/.exec(req.headers.authorization || '')?.[1];
    if (!token || pendingHttp >= 100 || !app.has('auth')) return;
    const safeLabel = x => /^[A-Za-z0-9_.:-]{1,64}$/.test(String(x ?? '')) ? String(x) : null;
    const type = safeLabel(req.json?.action || req.json?.kind || req.json?.type);
    const objectId = safeLabel(req.anticheat?.objectId || req.json?.item || req.json?.offerId || req.json?.target || req.json?.instanceId || req.json?.roomId || req.json?.nodeId);
    // Only trusted handler metadata may exempt a validated passive command.
    // The exact life2 route validates action=kite before a successful response:
    // it renews the client's 3500ms lease. Rejections still record violations;
    // a client label on any other route cannot suppress observation.
    const passive = req.anticheat?.passive === true ||
      (req.path === '/v1/life2' && response.status < 300 && !response.code && req.json?.action === 'kite');
    const requestId = safeLabel(req.json?.requestId || req.json?.reqId);
    const kind = req.path.replace(/^\/v1\//, '').replace(/\/[0-9a-f-]{36}/gi, '/:id').slice(0, 48);
    pendingHttp++;
    setImmediate(async () => {
      try {
        const claims = await app.get('auth').verifyAccess(token);
        if (!claims?.sub || erased.has(claims.sub) || stopped) return;
        let session = app.has('sessions') ? app.get('sessions').get(claims.sub) : null;
        if (!session) {
          if (httpSessions.size >= 2000) return;
          session = httpSessions.get(claims.sub) || { accountId: claims.sub, joinedAt: Date.now() };
          httpSessions.set(claims.sub, session);
        }
        if (response.status < 300 && !response.code && !passive) service.recordAction(session, type ? `${kind}:${type}` : kind, 'ok', { objectId, requestId, zone: String(session.entity?.cell ?? '') });
        else if ([400,403,409,413,429].includes(response.status)) {
          const violation = response.status === 429 ? 'rate_limit' : /idempot|reus/.test(response.code || '') ? 'idempotency_reuse' : [400,413].includes(response.status) ? 'payload_invalid' : 'impossible';
          service.recordViolation(session, violation, { reason: safeLabel(response.code) || String(response.status) });
        }
      } catch { metrics.dropped.inc(); }
      finally { pendingHttp--; }
    });
  });
  app.bus.on('player:join', ({ session }) => {
    if (!enabled || !session?.accountId) return;
    enqueue({ eventId: uuid(), accountId: session.accountId, sessionKey: sessionKey(session), eventType: 'session', kind: 'join', at: Date.now(), zone: null, objectId: null, result: 'ok', detail: {} });
  });
  app.bus.on('player:leave', ({ session }) => { service.endSession(session).catch(e => log.warn('anti-cheat finalize failed', { err: e.message })); });
  app.bus.on('account:deleted', ({ accountId }) => forget(accountId));
  if (enabled) app.timers.every(1000, 'anticheat_drain', () => drain());
  if (enabled) app.timers.every(30000, 'anticheat_checkpoint', () => service.flush({ traces: true, scores: true }));
  // Switching collection OFF never suspends retention or account erasure.
  app.timers.every(3600000, 'anticheat_purge', () => service.purge().catch(e => log.warn('anti-cheat purge failed', { code: e.code || 'unavailable' })));
  if (!enabled) app.timers.every(60000, 'anticheat_deletions', () => service.maintainDeletions().catch(e => log.warn('anti-cheat deletion failed', { code: e.code || 'unavailable' })));
  app.timers.every(60000, 'anticheat_quota', async () => {
    if (!enabled) return;
    try {
      const d = await app.db.one('SELECT pg_database_size(current_database()) AS bytes');
      const s = await app.db.one('SELECT anticheat_storage_bytes() AS bytes');
      if (Number(d?.bytes) >= (cfg.dbWarnBytes || 6 * 1024 ** 3)) app.bus.emit('alert', { kind: 'anticheat_db_quota', text: 'Anti-cheat DB đã gần ngưỡng gói Pro (6 GB)' });
      if (Number(s?.bytes) >= (cfg.storageWarnBytes || 80 * 1024 ** 3)) app.bus.emit('alert', { kind: 'anticheat_storage_quota', text: 'Anti-cheat Storage đã gần ngưỡng gói Pro (80 GB)' });
    } catch (e) { log.warn('anti-cheat quota check failed', { err: e.message }); }
  });
  app.onStop(async () => {
    if (!enabled) return;
    stopped = true;
    await draining;
    rotate();
    for (const s of [...states.values()]) await finalize(s, s.endedAt || Date.now()).catch(() => {});
    // Bounded RAM queues become durable before the DB closes. A failed DB leaves
    // a visible metric/alert; no local behavior spool is written.
    for (let i = 0; i < 100 && (events.length || traceJobs.length); i++) {
      const before = events.length + traceJobs.length; await drain();
      if (events.length + traceJobs.length >= before) break;
    }
    if (events.length || traceJobs.length) app.bus.emit('alert', { kind: 'db', text: 'Anti-cheat shutdown queue not persisted' });
  });
}
