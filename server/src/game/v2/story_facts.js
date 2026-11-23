import {festivalEvent, chapterShiftEvent, landmarkEvents, shiftVehicleKind} from '../../../../js/shared/v2/story/chapter_facts.js';
import {LEGACY_MAPS} from '../../../../js/shared/v2/ids.js';
import { freezeData } from '../../../../js/shared/v2/econ.js';
import { jobRankState } from '../../../../js/shared/v2/jobs/rank.js';
import { npcId } from '../../../../js/shared/v2/npc.js';
import { relLevel } from '../../../../js/shared/v2/npc80/rel.js';
import { readVenues } from './venues.js';
import { createPlayerRep } from './player_rep.js';

// The caller owns the account transaction. Only durable rows are observations;
// reading facts must never seed XP, settle a business or create a holding.
export async function readV2StoryFacts(q, account, { tables, venues } = {}) {
  venues ??= await readVenues(q, account, tables);
  const ranks = {};
  for (const row of (await q.query('SELECT job_id,xp FROM v2_job_xp WHERE account_id=$1', [account])).rows) {
    if (!tables.jobs.rows.some(job => job.id === row.job_id)) continue;
    const state = jobRankState(tables, { jobId: row.job_id, xp: Number(row.xp), hasVenue: venues.includes(row.job_id) });
    // Null is an explicit override: an invalid v2 observation removes the
    // legacy rank, whereas an absent v2 job leaves its legacy rank intact.
    ranks[row.job_id] = state.ok === false || state.rank?.ok === false ? null : state.rank;
  }

  const relationships = (await q.query('SELECT npc_id,points FROM v2_npc_rel WHERE account_id=$1', [account])).rows;
  const relLevels = relationships.length ? {} : null;
  for (const row of relationships) {
    const id = row.npc_id;
    const canonical = typeof id === 'string' && id.startsWith('npc.') ? npcId(id.slice(4)) : npcId(id);
    if (canonical !== id) continue;
    const level = relLevel(row.points);
    if (level?.ok !== false) relLevels[id] = level;
  }

  const homes = (await q.query('SELECT house_id FROM game.v2_home_owned WHERE account_id=$1', [account])).rows;
  const shops = (await q.query('SELECT kind FROM v2_shop4_holders WHERE account_id=$1', [account])).rows;
  const fleet = await q.one('SELECT 1 FROM v2_fleet_vehicles WHERE account_id=$1 LIMIT 1', [account]);
  const owns = homes.length || shops.length || fleet ? {
    room: homes.some(row => ['room', 'apartment', 'townhouse'].includes(row.house_id)),
    cart: shops.some(row => row.kind === 'cart'),
    stall: shops.some(row => row.kind === 'stall'),
    front: shops.some(row => row.kind === 'front'),
    vehicle: fleet !== null,
  } : null;
  // Closed holders still count until the shop authority deletes them. A story
  // read does not run its lazy revocation simulation.

  const done = await q.one("SELECT 1 FROM v2_jobs4_task WHERE account_id=$1 AND status='done' LIMIT 1", [account]);
  const qualityShifts = done ? Number((await q.one("SELECT count(DISTINCT task_id) n FROM v2_jobs4_task WHERE account_id=$1 AND status='done' AND valid IS TRUE AND quality >= 1", [account])).n) : null;
  const shop = await q.one('SELECT level FROM v2_shop4_accounts WHERE account_id=$1', [account]);
  const { total: reputation } = await createPlayerRep({ db: q }).read(q, account);

  return freezeData({ ranks, relLevels, qualityShifts, owns, reputation, shopLevel: shop ? Number(shop.level) : null });
}

// Query only for the account whose active scene is being reconciled, while
// holding its quest transaction. Keep the shift history out of the wire state.
export async function readChapterEvents(q, account, progress, step, facts, tables, now) {
  const at = progress.status === 'done' ? progress.choices?.startedAt ?? 0 : progress.choices?.stepStartedAt ?? progress.choices?.startedAt;
  if (step.fact?.bus === 'v2.street_help.succeeded') {
    if (!Number.isFinite(at)) return [];
    const row = await q.one(`SELECT help_id AS "helpId", completed_at AS "completedAt" FROM v2_street_help
      WHERE account_id=$1 AND event_type=$2 AND area='K1' AND lead_npc_id='npc.n04_chi_mai'
        AND status='succeeded' AND started_at >= $3 AND completed_at <= $4
      ORDER BY completed_at,help_id LIMIT 1`, [account, step.fact.event, Math.ceil(at), Math.floor(now)]);
    return row ? [festivalEvent(step, row)] : [];
  }
  if (step.kind === 'v2_bus') {
    const entries = (await q.query(`SELECT entry FROM v2_so_entry WHERE account_id=$1 AND entry->>'page'='landmarks'
      AND entry->>'state'='confirmed' ORDER BY entry_id`, [account])).rows;
    return landmarkEvents(step, progress, entries.map(r => r.entry), now);
  }
  if (step.fact.what === 'rented_room') {
    const room = await q.one("SELECT 1 FROM game.v2_home_owned WHERE account_id=$1 AND house_id='room' AND hold='rent'", [account]);
    if (room) return [{kind: 'own', fact: step.fact, eventId: 'home:' + step.id, serverAt: Math.floor(now)}];
    if (progress.status !== 'done') return [];
    const lease = await q.one(`SELECT request_id FROM game.v2_home_receipts WHERE account_id=$1 AND intent->>'action'='rent'
      AND intent->>'houseId'='room' AND result->>'ok'='true'
      AND result->'homes' @> '[{"houseId":"room","hold":"rent"}]'::jsonb ORDER BY request_id LIMIT 1`, [account]);
    return lease ? [{kind: 'own', fact: step.fact, eventId: 'home:' + lease.request_id, serverAt: Math.floor(now)}] : [];
  }
  if (!step.fact.chapterShift || !Number.isFinite(at)) return [];
  // Only the first receipt overall and receipts since this step can affect it.
  const rows = (await q.query(`WITH paid AS (
    SELECT t.task_id AS id, t.job_id AS job, t.rank, t.finished_at AS at, 'v2.shift.done' AS bus, t.wage>0 AS paid,
      t.task->>'vehicleKind' AS kind, t.task->>'jobId' AS task_job, t.task->>'rank' AS task_rank,
      t.task->>'role' AS role, t.task->'rental' AS rental
    FROM v2_jobs4_task t LEFT JOIN wallet_ledger l ON l.account_id=t.account_id
      AND l.idempotency_key='job4:'||t.task_id AND l.source='job4_wage' AND l.amount=t.wage
    WHERE t.account_id=$1 AND t.status='done' AND t.valid IS TRUE AND
      (l.id IS NOT NULL OR (t.wage=0 AND t.result->>'taskId'=t.task_id AND t.result->>'finished'='true' AND t.result->>'valid'='true'))
    UNION ALL
    SELECT c.offer_id,c.job_id,NULL,c.finished_at,'v2.legacy.jobs3.shift_paid',l.amount>0,NULL,NULL,NULL,NULL,NULL
    FROM job_contracts c LEFT JOIN wallet_ledger l ON l.account_id=c.account_id AND l.idempotency_key='job:'||c.offer_id AND l.source='job_wage'
    WHERE c.account_id=$1 AND c.status='done'
    UNION ALL
    SELECT s.shift_id,s.job_id,NULL,l.created_at,'v2.shift.done',true,NULL,NULL,NULL,NULL,NULL
    FROM v2_shop4_shifts s JOIN wallet_ledger l ON l.account_id=s.account_id AND l.idempotency_key='shop4_counter:'||s.shift_id AND l.source='shop4_counter'
    WHERE s.account_id=$1 AND s.finished
  ) (SELECT * FROM paid WHERE at IS NOT NULL ORDER BY at FETCH FIRST 1 ROW WITH TIES)
    UNION ALL SELECT * FROM paid WHERE at >= $2`, [account, new Date(at)])).rows;
  const receipts = rows.map(r => {
    const job = r.bus === 'v2.legacy.jobs3.shift_paid' ? LEGACY_MAPS.jobs[r.job] : r.job;
    return {bus: r.bus, id: 'bus:' + r.bus + ':' + r.id, job, rank: r.rank ?? facts.ranks?.[job] ?? 'hoc_viec', paid: r.paid,
      at: new Date(r.at).getTime(), vehicleKind: shiftVehicleKind(job, r.rank,
        {jobId: r.task_job, rank: r.task_rank, role: r.role, rental: r.rental, vehicleKind: r.kind})};
  });
  const vehicles = step.fact.chapterShift === 'owned_vehicle'
    ? (await q.query('SELECT DISTINCT kind FROM v2_fleet_vehicles WHERE account_id=$1', [account])).rows.map(r => r.kind) : [];
  const shift = chapterShiftEvent(step, progress, receipts, tables, vehicles, now);
  return shift ? [shift] : [];
}
