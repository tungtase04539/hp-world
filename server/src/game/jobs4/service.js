import fs from 'node:fs';
import {parseBool} from '../v2/registry.js';
import {v2bus} from '../v2/bus.js';
import {httpError} from '../../http/router.js';
import {createKeyedLimiter} from '../ratelimit.js';
import {isUuid} from '../../chat/util.js';
import {isMinor} from '../../../../js/shared/safety.js';
import {vnDay} from '../../../../js/shared/v2/clock.js';
import {validateBusEvent} from '../../../../js/shared/v2/bus_events.js';
import {freezeData} from '../../../../js/shared/v2/econ.js';
import {NEAR_LANDMARKS} from '../../../../js/shared/v2/story/places.js';
import {SERVICE_DESIGN, TOUR_ENTRIES} from '../../../../js/shared/v2/jobs/service/design.js';
import {isFishingTask} from '../../../../js/shared/v2/jobs/service/fishing.js';
import {rollCatches} from '../../../../js/shared/v2/jobs/service/fish_catch.js';

const readTable = file => JSON.parse(fs.readFileSync(new URL('../../../../content/v2/' + file, import.meta.url), 'utf8'));
const fail = (code, status = 400) => { throw Object.assign(new Error(code), {status}); };
const account = id => { if (!isUuid(id)) fail('bad_request'); return id; };
const cardIds = new Set(TOUR_ENTRIES.map(r => r.id));
const empty = () => ({inserted: 0, catches: []});
const pendingWhere = `t.account_id=$1 AND t.job_id='ngu_dan_song' AND t.status='done' AND t.valid=true
  AND t.finished_at IS NOT NULL AND t.active_seconds>0
  AND NOT EXISTS (SELECT 1 FROM v2_fish_catch c WHERE c.account_id=t.account_id AND c.task_id=t.task_id)`;

function eligible(row) {
  if (!row || row.job_id !== 'ngu_dan_song' || row.status !== 'done' || row.valid !== true || !isFishingTask(row.task)) return false;
  // Migration221 rounds its numeric(4,3) column; JSON retains the final score.
  const result = row.result, quality = result?.quality, storedQuality = Number(row.quality), seconds = Number(row.active_seconds);
  const from = new Date(row.accepted_at).getTime(), to = new Date(row.finished_at).getTime();
  return result?.finished === true && result.valid === true && result.taskId === row.task_id && result.jobId === row.job_id &&
    Number.isFinite(quality) && Number.isFinite(storedQuality) && Math.abs(quality - storedQuality) <= .0005 + Number.EPSILON &&
    quality >= SERVICE_DESIGN.scoring.grades.miss && quality <= SERVICE_DESIGN.scoring.grades.perfect &&
    Array.isArray(row.flags) && Array.isArray(result.flags) && ![...row.flags, ...result.flags].some(f => ['afk','group_timeout'].includes(f)) &&
    Number.isFinite(from) && Number.isFinite(to) && to >= from && Number.isFinite(seconds) && seconds > 0 &&
    seconds >= Number(row.min_duration_s) && seconds >= row.task.durationMs / 1000 &&
    seconds * 1000 <= to - from + 1 && Math.abs(seconds - result.verifiedMinutes * 60) < 1e-6;
}

export function createServiceJobs4({db, soProvider, onCatches = async () => {}, now = Date.now, repairBatchSize = 25, log = console} = {}) {
  if (!db?.tx || typeof now !== 'function' || typeof onCatches !== 'function' ||
      !Number.isSafeInteger(repairBatchSize) || repairBatchSize < 1 || repairBatchSize > 500 ||
      soProvider !== undefined && typeof soProvider !== 'function') throw TypeError('service_dependencies');
  // Only server-origin data enters this port. No fallback grants story cards.
  let places;
  const provider = soProvider ?? (async (q, id) => {
    if (!places) {
      const source = readTable('so/cong_trinh.json'), index = readTable('so_index.json');
      places = source.entries.filter(r => r.unlock?.how === 'place').map(r => ({
        landmark: NEAR_LANDMARKS[r.near ?? r.unlock.near],
        id: index.rows.find(i => i.interimFile === 'content/v2/so/cong_trinh.json' && i.interimId === r.id)?.id,
      })).filter(r => r.landmark && cardIds.has(r.id));
    }
    const stamps = new Set((await q.query('SELECT landmark_id FROM passport_stamps WHERE account_id=$1', [id])).rows.map(r => r.landmark_id));
    return places.filter(r => stamps.has(r.landmark)).map(r => r.id);
  });
  const warn = (code, error) => { try { log?.warn?.('jobs4 service', {code, error: error?.message ?? String(error)}); } catch {} };
  async function serviceCtx(q, accountId) {
    account(accountId);
    const ids = await provider(q, accountId);
    if (!Array.isArray(ids) || ids.some(id => !cardIds.has(id))) throw TypeError('service_so_unlocked');
    return freezeData({soUnlocked: [...new Set(ids)].sort()});
  }
  async function lockAccount(q, id) {
    return !!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [id]);
  }
  async function insert(q, row) {
    if (!eligible(row)) return {...empty(), skipped: true};
    const catches = rollCatches({task: row.task, quality: row.result.quality});
    if (!Array.isArray(catches)) return {...empty(), skipped: true};
    const added = [];
    for (const c of catches) {
      const result = await q.one(`INSERT INTO v2_fish_catch(account_id,task_id,idx,species_id,weight_g,rare,caught_at)
        VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(task_id,idx) DO NOTHING RETURNING idx`,
      [row.account_id, row.task_id, c.idx, c.speciesId, c.weightG, c.rare, row.finished_at]);
      if (result) added.push(c);
    }
    // Only rows inserted by this transaction may confirm a catch. A rejected
    // confirmation rolls back every insert and remains repairable after restart.
    let afterCommit;
    if (added.length) {
      const notification = await onCatches(q, row.account_id, added.map(({speciesId, soId, weightG}) => ({speciesId, soId, weightG})));
      if (notification !== undefined && typeof notification !== 'function') throw TypeError('service_after_commit');
      afterCommit = notification;
    }
    return {inserted: added.length, catches: added, afterCommit};
  }
  async function notify(fn) {
    if (fn) try { await fn(); } catch (error) { warn('after_commit_failed', error); }
  }
  async function recordCatches(event) {
    if (validateBusEvent('v2.shift.done', event) !== true || event.valid !== true || event.jobId !== 'ngu_dan_song' ||
        !isUuid(event.accountId) || !/^j4:[0-9a-f-]{36}$/.test(event.shiftId)) return empty();
    const result = await db.tx(async q => {
      if (!await lockAccount(q, event.accountId)) return empty();
      // Public j4:<uuid> identity, scoped by owner; never use the internal id.
      const row = await q.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2 FOR UPDATE', [event.accountId, event.shiftId]);
      return insert(q, row);
    });
    await notify(result.afterCommit);
    const {afterCommit, ...view} = result;
    return view;
  }

  // The cursor only bounds scanning of malformed stored rows. Durable catch
  // identities are the repair checkpoint; a restart safely starts from the first
  // missing finish. Wrap on the next read also picks up late/older completions.
  const cursors = new Map();
  async function syncCatches(accountId) {
    account(accountId);
    const result = await db.tx(async q => {
      if (!await lockAccount(q, accountId)) return {processed: 0, inserted: 0, remaining: 0, skipped: 0, notifications: []};
      const cursor = cursors.get(accountId);
      let rows = (await q.query(`SELECT t.* FROM v2_jobs4_task t WHERE ${pendingWhere}
        ${cursor ? 'AND (t.finished_at,t.task_id)>($2::timestamptz,$3::text)' : ''}
        ORDER BY t.finished_at,t.task_id LIMIT $${cursor ? 4 : 2} FOR UPDATE OF t`,
      cursor ? [accountId, cursor.at, cursor.id, repairBatchSize] : [accountId, repairBatchSize])).rows;
      if (!rows.length && cursor) rows = (await q.query(`SELECT t.* FROM v2_jobs4_task t WHERE ${pendingWhere}
        ORDER BY t.finished_at,t.task_id LIMIT $2 FOR UPDATE OF t`, [accountId, repairBatchSize])).rows;
      let inserted = 0, skipped = 0;
      const notifications = [];
      for (const row of rows) {
        const result = await insert(q, row);
        inserted += result.inserted;
        if (result.skipped) skipped++;
        if (result.afterCommit) notifications.push(result.afterCommit);
      }
      const remaining = Number((await q.one(`SELECT count(*)::int n FROM
        (SELECT 1 FROM v2_jobs4_task t WHERE ${pendingWhere} LIMIT $2) pending`, [accountId, repairBatchSize + 1])).n);
      const last = rows.at(-1);
      return {processed: rows.length, inserted, skipped, remaining, remainingAtLeast: remaining === repairBatchSize + 1, notifications,
        cursor: last && remaining ? {at: last.finished_at, id: last.task_id} : null};
    });
    // Advance only after commit. A callback failure must retry the same batch.
    if (result.cursor) {
      cursors.delete(accountId);
      cursors.set(accountId, result.cursor);
      if (cursors.size > 1000) cursors.delete(cursors.keys().next().value);
    } else cursors.delete(accountId);
    for (const fn of result.notifications) await notify(fn);
    const {notifications, cursor, ...view} = result;
    return view;
  }
  async function fishRecords(q, accountId) {
    account(accountId);
    const rows = (await q.query(`SELECT species_id,max(weight_g)::int AS grams FROM v2_fish_catch
      WHERE account_id=$1 GROUP BY species_id ORDER BY species_id`, [accountId])).rows;
    return Object.fromEntries(rows.map(r => [r.species_id, Number(r.grams)]));
  }
  // Server-only port: its caller authorizes the supplied accountIds (G17b).
  // No HTTP route accepts these IDs or any client catch/weight/quality upload.
  async function fishCatches(q, {accountIds, fromMs, toMs} = {}) {
    if (!Array.isArray(accountIds) || accountIds.length > 1000 || accountIds.some(id => !isUuid(id)) ||
        ![fromMs, toMs].every(n => Number.isSafeInteger(n) && Math.abs(n) < 8e15) || fromMs > toMs) fail('bad_request');
    if (!accountIds.length || fromMs === toMs) return [];
    return (await q.query(`SELECT account_id AS "accountId",weight_g AS "weightG",
      (extract(epoch FROM caught_at)*1000)::bigint AS "atMs" FROM v2_fish_catch
      WHERE account_id=ANY($1::uuid[]) AND caught_at>=$2 AND caught_at<$3
      ORDER BY caught_at,account_id,task_id,idx`, [[...new Set(accountIds)], new Date(fromMs), new Date(toMs)])).rows
      .map(r => ({accountId: r.accountId, weightG: Number(r.weightG), atMs: Number(r.atMs)}));
  }
  return Object.freeze({serviceCtx, recordCatches, syncCatches, fishRecords, fishCatches});
}

export async function register(app, opts = {}) {
  const enabled = opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED);
  if (enabled !== true) return;
  const serviceReadLimiter = createKeyedLimiter({ rate: 8, burst: 40 }); // LIMITS.platformRead
  const get = name => app.has(name) ? app.get(name) : null;
  const now = opts.now ?? (() => app.nowMs?.() ?? Date.now());
  const economy = readTable('economy.json');
  const log = opts.log ?? app.log ?? console;
  const service = createServiceJobs4({db: app.db, now, soProvider: opts.soProvider, onCatches: opts.onCatches,
    repairBatchSize: opts.repairBatchSize, log});
  app.provide('jobs4Service', service);
  const pending = new Set();
  let stopped = false;
  const off = v2bus.on('v2.shift.done', event => {
    if (stopped || event.jobId !== 'ngu_dan_song' || event.valid !== true) return;
    const work = service.recordCatches(event).catch(error => {
      try { log?.warn?.('jobs4 service catch recording failed', {error: error.message}); } catch {}
    });
    pending.add(work);
    void work.finally(() => pending.delete(work));
  });
  app.onStop(async () => { stopped = true; off(); await Promise.allSettled([...pending]); });
  async function identity(req) {
    const header = req.headers?.authorization ?? '', token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const auth = get('auth');
    if (!token || token.length > 4096 || !auth) throw httpError(401, 'unauthorized');
    const claims = await Promise.resolve().then(() => auth.verifyAccess(token)).catch(() => null);
    if (!isUuid(claims?.sub)) throw httpError(401, 'unauthorized');
    const row = await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1', [claims.sub]);
    if (row?.status !== 'active') throw httpError(401, 'unauthorized');
    if (row.age_band === 'u12') throw httpError(403, 'not_eligible');
    const ctx = await get('quest3Authority')?.context(claims.sub);
    if (!ctx) throw httpError(503, 'service_unavailable');
    if (ctx.canPlay !== true || ctx.dailyLimitReached === true) throw httpError(403, 'not_eligible');
    const seconds = await get('playtime')?.usedTodayS(claims.sub);
    if (isMinor(row.age_band) && (!Number.isFinite(seconds) || seconds < 0 || seconds / 60 >= economy.u18.dailyLimitMinutes)) throw httpError(403, 'not_eligible');
    return claims.sub;
  }
  async function safe(fn) {
    try { return await fn(); }
    catch (error) { throw httpError(error.status ?? 503, error.status ? error.message : 'service_unavailable'); }
  }
  app.http.get('/v1/jobs4/service/state', req => safe(async () => {
    const id = await identity(req);
    if (!serviceReadLimiter.take(id)) throw httpError(429, 'rate_limited');
    const repair = await service.syncCatches(id), at = Math.floor(now()), day = vnDay(at);
    const start = Date.parse(day + 'T00:00:00+07:00');
    return app.db.tx(async q => {
      const records = await service.fishRecords(q, id);
      const todayCatches = await service.fishCatches(q, {accountIds: [id], fromMs: start, toMs: start + 86400000});
      const {soUnlocked} = await service.serviceCtx(q, id);
      return {records, todayCatches, unlockedCardCount: soUnlocked.length, repair};
    });
  }));
}
