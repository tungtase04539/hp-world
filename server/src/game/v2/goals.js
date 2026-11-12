import {GOALS_VERSION, GOAL_NGUOI_HAI_PHONG, evaluateNguoiHaiPhong, GOAL_GOC_PHO, evaluateGocPho} from '../../../../js/shared/v2/goals.js';
import {analyzeChat} from '../../../../js/shared/textfilter.js';
import {readStoryFacts, loadOriginTables} from '../origin.js';
import {httpError} from '../../http/router.js';
import {grantTitle, listTitles} from './titles.js';
import {createPlayerRep} from './player_rep.js';

/** Homes have no zone in the current schema/content. Owner decision required;
 * do not infer placement from a front, active home or purchase order.
 */
export function resolveTownhouseZone(_q, _accountId) { return null; }

async function cornerProgress(q, accountId, deps, lotId) {
  const homes = (await q.query('SELECT house_id AS "houseId",hold FROM game.v2_home_owned WHERE account_id=$1', [accountId])).rows;
  const lots = (await q.query(`SELECT l.lot_id AS id,l.kind,l.zone,h.hold,COALESCE(a.level,1) AS level
    FROM v2_shop4_holders h JOIN v2_shop4_lots l USING(lot_id)
    LEFT JOIN v2_shop4_accounts a ON a.account_id=h.account_id
    WHERE h.account_id=$1 AND l.kind='front' ORDER BY l.lot_id`, [accountId])).rows;
  const homeZone = await (deps.resolveHomeZone ?? resolveTownhouseZone)(q, accountId);
  const playerRep = await createPlayerRep({db: q}).read(q, accountId);
  return evaluateGocPho({homes, homeZone, playerRep, lots: lotId ? lots.filter(lot => lot.id === lotId) : lots});
}

/** soState is the existing Sổ service snapshot, sampled before opening q:
 * so.state() owns a transaction and must never be nested inside PGlite's q.
 * Story facts, lazy grant and title list all use this caller-owned transaction.
 */
export async function readGoals(q, accountId, deps = {}) {
  if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [accountId])) throw httpError(403, 'not_eligible');
  const tables = deps.tables ?? await loadOriginTables();
  const story = await readStoryFacts(q, accountId, {tables, ...(deps.chapters ? {chapters: deps.chapters} : {})});
  const result = evaluateNguoiHaiPhong({...story, soPct: deps.soState?.progress?.overall?.pct,
    jobGroups: Object.fromEntries(tables.jobs.rows.map(row => [row.id, row.group]))});
  const goal = GOAL_NGUOI_HAI_PHONG;
  if (result.met) await grantTitle(q, accountId, goal.title);
  const corner = await cornerProgress(q, accountId, deps);
  if (corner.met) await grantTitle(q, accountId, GOAL_GOC_PHO.title); // title_goc_pho, account scoped and never revoked here.
  return {schema: GOALS_VERSION, goals: [{id: goal.id, title: goal.title, ...result},
    {id: GOAL_GOC_PHO.id, title: GOAL_GOC_PHO.title, ...corner}], titles: await listTitles(q, accountId)};
}

/** Public projection only. The account title never binds a board to another
 * lot; re-evaluate this current bought front without granting from public GETs.
 */
export async function readCornerOwner(q, lotId, deps = {}) {
  const find = () => q.one(`SELECT l.lot_id,l.zone,l.kind,h.account_id,h.hold
    FROM v2_shop4_lots l LEFT JOIN v2_shop4_holders h USING(lot_id) WHERE l.lot_id=$1`, [lotId]);
  let lot = await find();
  if (!lot) throw httpError(404, 'not_found');
  const output = {lotId: lot.lot_id, zone: lot.zone, owner: null};
  if (lot.kind !== 'front' || lot.hold !== 'buy' || !lot.account_id) return output;
  const accountId = lot.account_id;
  if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [accountId])) return output;
  // Same account-first, then ownership lock order as Shop4 commands/reclaim.
  await q.query('SELECT pg_advisory_xact_lock(223001)');
  lot = await find();
  if (lot.account_id !== accountId || lot.hold !== 'buy') return output;
  if (!(await listTitles(q, accountId)).some(row => row.item_id === GOAL_GOC_PHO.title && Number(row.quantity) > 0)) return output;
  if (!(await cornerProgress(q, accountId, deps, lotId)).met) return output;
  const character = await q.one('SELECT display_name FROM characters WHERE account_id=$1', [accountId]);
  const filtered = analyzeChat(character?.display_name ?? '');
  output.owner = {displayName: filtered.ok && filtered.action === 'pass' ? filtered.text : null};
  return output;
}
