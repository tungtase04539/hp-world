import {createHash} from 'node:crypto';
import {RARE_ITEM_IDS, RARE_ITEM_SOURCES} from '../../../js/shared/v2/collectibles/ids.js';
import {rareItemsForEvidence, rareStorySources, rareLandmarkRows} from '../../../js/shared/v2/collectibles/rare_items.js';
import {collectibleProof} from '../../../js/shared/v2/collectibles/proof.js';
import {GAME_DAY_S, V2_CLOCK_EPOCH_MS} from '../../../js/shared/v2/clock.js';
import {isUuid} from '../chat/util.js';

const fail = (code, status = 503) => { throw Object.assign(Error(code), {code, status}); };
const ms = value => value == null ? null : new Date(value).getTime();
const dto = row => ({entryId: row.entry_id, receiptId: row.receipt_id, sourceKind: row.source_kind,
  sourceId: row.source_id, reference: row.source_ref, foundAt: ms(row.found_at), soPending: row.so_pending});
const receiptId = (account, entry) => 'kf1c.' + createHash('sha256').update(account + '\0' + entry).digest('hex');

/** Wake-ups are invalidations only. Source queries are bounded by the 30
 * canonical items and existing account/source indexes, with no saved cursor. */
export function createRareItems({db, bus, catalog, sides, tables, getSo = () => null,
  eligibility, now = Date.now, warn = () => {}}) {
  const plans = rareStorySources({sides, tables}), landmarkRows = rareLandmarkRows(catalog);
  if (plans.length !== 24) throw Error('rare_sources_unavailable');
  const eventJobs = tables.events.rows.find(r => r.id === 'cho_phien')?.jobModifiers.map(m => m.jobId);
  if (!eventJobs?.length) throw Error('rare_sources_unavailable');
  const pending = new Map(), offs = [];
  let stopped = false, started = false;
  const report = () => { try { warn('rare reconciliation failed', {code: 'unavailable'}); } catch {} };

  async function observations(q, accountId, outstanding) {
    const stories = [], shifts = [], occurrences = [];
    for (const plan of plans) {
      if (!outstanding.has(plan.entryId)) continue;
      const row = await q.one(`SELECT account_id AS "accountId",quest_id AS "questId",cycle,
        quest_version AS version,status,choices FROM quest_progress
        WHERE account_id=$1 AND quest_id=$2 AND cycle='once' AND status='claimed' LIMIT 1`, [accountId, plan.questId]);
      if (row) stories.push(row);
    }
    for (const entryId of outstanding) {
      const source = RARE_ITEM_SOURCES[entryId];
      if (source.how !== 'job') continue;
      const row = await q.one(`SELECT task_id,job_id,status,valid,finished_at FROM v2_jobs4_task
        WHERE account_id=$1 AND job_id=$2 AND status='done' AND valid=true AND finished_at IS NOT NULL
        ORDER BY finished_at,task_id LIMIT 1`, [accountId, source.job]);
      if (row) shifts.push({accountId, taskId: row.task_id, jobId: row.job_id, status: row.status, valid: row.valid, finishedAt: ms(row.finished_at)});
    }
    if ([...outstanding].some(id => RARE_ITEM_SOURCES[id].how === 'event')) {
      // Each branch probes one account/job index and one occurrence day index.
      // LIMIT is inside each branch as well as outside the union: no history DTO.
      const branches = eventJobs.map((_, index) => `(SELECT t.task_id,t.job_id,t.finished_at,
        e.occurrence_key,e.type,e.game_day,e.end_hour,e.started_at,e.ended_at
        FROM v2_jobs4_task t JOIN v2_street_events e ON
          e.game_day=floor((extract(epoch FROM t.finished_at)*1000-$2)/$3)::bigint
        WHERE t.account_id=$1 AND t.job_id=$${index + 4} AND t.status='done' AND t.valid=true
          AND t.finished_at IS NOT NULL AND e.type='cho_phien' AND e.started_at IS NOT NULL
          AND t.finished_at>=e.started_at AND t.finished_at<COALESCE(e.ended_at,
            to_timestamp(($2+(e.game_day*24+e.end_hour)*$3/24)/1000.0))
        ORDER BY t.finished_at,t.task_id,e.occurrence_key LIMIT 1)`);
      const row = await q.one(`SELECT * FROM (${branches.join(' UNION ALL ')}) candidates
        ORDER BY finished_at,task_id,occurrence_key LIMIT 1`, [accountId, V2_CLOCK_EPOCH_MS, GAME_DAY_S * 1000, ...eventJobs]);
      if (row) {
        shifts.push({accountId, taskId: row.task_id, jobId: row.job_id, status: 'done', valid: true, finishedAt: ms(row.finished_at)});
        occurrences.push({id: row.occurrence_key, type: row.type, gameDay: Number(row.game_day), endHour: row.end_hour,
          startedAt: ms(row.started_at), endedAt: ms(row.ended_at)});
      }
    }
    return {stories, shifts, occurrences};
  }

  async function run(accountId) {
    if (stopped) fail('unavailable');
    if (!isUuid(accountId)) fail('not_eligible', 403);
    // G16/authority readers may own their own transactions. Resolve them before
    // the producer's account lock (PGlite and PostgreSQL share this boundary).
    if (eligibility && await eligibility(accountId) !== true) fail('not_eligible', 403);
    const entries = Object.fromEntries((await db.query(`SELECT entry_id,entry FROM v2_so_entry
      WHERE account_id=$1 AND entry_id=ANY($2)`, [accountId, landmarkRows.map(r => r.id)])).rows.map(r => [r.entry_id, r.entry]));
    if (stopped) fail('unavailable');
    const so = getSo(), at = now();
    if (!Number.isSafeInteger(at) || at < 0) fail('unavailable');
    const committed = await db.tx(async q => {
      const account = await q.one('SELECT status,age_band FROM accounts WHERE id=$1 FOR UPDATE', [accountId]);
      if (account?.status !== 'active' || !['16-17', '18+'].includes(account.age_band)) fail('not_eligible', 403);
      const old = (await q.query('SELECT * FROM v2_kf1_rare_receipt WHERE account_id=$1 ORDER BY entry_id LIMIT 30', [accountId])).rows;
      const byId = new Map(old.map(r => [r.entry_id, r]));
      const outstanding = new Set(RARE_ITEM_IDS.filter(id => !byId.has(id)));
      const evidence = await observations(q, accountId, outstanding);
      const eligible = rareItemsForEvidence({accountId, sides, tables, catalog, ...evidence, landmarks: {accountId, entries}});
      const fresh = [], callbacks = [];
      for (const source of eligible.provenance) {
        const row = await q.one(`INSERT INTO v2_kf1_rare_receipt
          (account_id,entry_id,receipt_id,source_kind,source_id,source_ref,found_at,so_pending)
          VALUES($1,$2,$3,$4,$5,$6,$7,true) ON CONFLICT DO NOTHING RETURNING *`,
        [accountId, source.entryId, receiptId(accountId, source.entryId), source.sourceKind, source.sourceId, source.reference, new Date(at)]);
        if (row) { byId.set(row.entry_id, row); fresh.push(row); }
      }
      if (so?.confirm) for (const row of byId.values()) if (row.so_pending) {
        const result = await so.confirm(accountId, row.entry_id, collectibleProof(row.entry_id, {lane: 'server'}), q);
        if (result?.state?.entries?.[row.entry_id]?.state !== 'confirmed' || typeof result.afterCommit !== 'function') fail('unavailable');
        callbacks.push(result.afterCommit);
        await q.query('UPDATE v2_kf1_rare_receipt SET so_pending=false WHERE account_id=$1 AND entry_id=$2', [accountId, row.entry_id]);
        row.so_pending = false;
      }
      return {callbacks, fresh, receipts: [...byId.values()].map(dto)};
    });
    // All G16 transitions precede every informational KF1 fact. A crashed
    // delivery is best effort; reopening never re-emits an existing receipt.
    for (const callback of committed.callbacks) try { callback(); } catch { report(); }
    for (const row of committed.fresh) try {
      bus?.emit('v2.rare.found', {accountId, entryId: row.entry_id, sourceId: row.source_id, receiptId: row.receipt_id});
    } catch { report(); }
    return {ok: true, receipts: committed.receipts};
  }
  function reconcile(accountId) {
    if (stopped) return Promise.reject(Object.assign(Error('unavailable'), {code: 'unavailable', status: 503}));
    const existing = pending.get(accountId);
    if (existing) { existing.again = true; return existing.promise; }
    const item = {again: false};
    item.promise = (async () => {
      let result;
      do { item.again = false; result = await run(accountId); } while (item.again && !stopped);
      return result;
    })().finally(() => pending.delete(accountId));
    // Event listeners intentionally have no rejected/unhandled tail.
    item.promise.catch(() => {});
    pending.set(accountId, item);
    return item.promise;
  }
  const wake = fact => { if (!stopped) reconcile(fact?.accountId).catch(report); };
  const service = Object.freeze({reconcile,
    start() {
      if (started || stopped) return;
      started = true;
      offs.push(bus.on('v2.story.progress', wake), bus.on('v2.shift.done', wake), bus.on('v2.so.confirmed', fact => {
        if (catalog.byId[fact?.entryId]?.page === 'landmarks') wake(fact);
      }));
    },
    async whenIdle() { while (pending.size) await Promise.allSettled([...pending.values()].map(p => p.promise)); },
    async stop() { stopped = true; for (const off of offs.splice(0)) off(); await service.whenIdle(); },
  });
  return service;
}
