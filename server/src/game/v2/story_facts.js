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
