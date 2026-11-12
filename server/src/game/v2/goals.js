import {GOALS_VERSION, GOAL_NGUOI_HAI_PHONG, evaluateNguoiHaiPhong} from '../../../../js/shared/v2/goals.js';
import {readStoryFacts, loadOriginTables} from '../origin.js';
import {httpError} from '../../http/router.js';
import {grantTitle, listTitles} from './titles.js';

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
  return {schema: GOALS_VERSION, goals: [{id: goal.id, title: goal.title, ...result}], titles: await listTitles(q, accountId)};
}
