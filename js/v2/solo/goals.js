import {freezeData} from '../../shared/v2/econ.js';
import {GOALS_VERSION, GOAL_NGUOI_HAI_PHONG, evaluateNguoiHaiPhong, GOAL_GOC_PHO, evaluateGocPho} from '../../shared/v2/goals.js';
import {createSoloTitles} from './titles.js';
import {createSoloPlayerRep} from './player_rep.js';

// Twin of the server resolver: current home data contains no zone.
export function resolveTownhouseZone(_store) { return null; }

/** jobs is the existing content/v2/jobs.json rows array. Read live facts and
 * the confirmed Sổ state on each call; never create another story or Sổ store.
 */
export function createSoloGoals({store, readFacts, soState, jobs, current = () => true, resolveHomeZone = resolveTownhouseZone}) {
  if (!store?.tx || typeof readFacts !== 'function') throw new TypeError('solo_goals_dependencies');
  const titles = createSoloTitles({store}), playerRep = createSoloPlayerRep({store}), transaction = store.tx.bind(store);
  return Object.freeze({read() {
    if (!current()) throw Error('unavailable');
    return transaction(() => {
      const story = readFacts(), so = typeof soState === 'function' ? soState() : soState;
      if (!current()) throw Error('unavailable');
      const result = evaluateNguoiHaiPhong({...story, soPct: so?.progress?.overall?.pct,
        jobGroups: jobs ? Object.fromEntries(jobs.map(row => [row.id, row.group])) : story?.jobGroups});
      const goal = GOAL_NGUOI_HAI_PHONG;
      if (result.met) titles.grant(goal.title);
      const ownership = store.get('shop4.state'), homeZone = resolveHomeZone(store);
      if (homeZone?.then) throw TypeError('synchronous_home_zone_required');
      const corner = evaluateGocPho({homes: store.get('v2home:solo:state')?.homes,
        homeZone, playerRep: playerRep.read(),
        lots: Object.values(ownership?.lots ?? {}).filter(lot => lot.holder === 'solo')
          .map(lot => ({...lot, level: ownership?.accounts?.solo?.shopLevel ?? 1}))});
      if (corner.met) titles.grant(GOAL_GOC_PHO.title);
      return freezeData({schema: GOALS_VERSION, goals: [{id: goal.id, title: goal.title, ...result},
        {id: GOAL_GOC_PHO.id, title: GOAL_GOC_PHO.title, ...corner}], titles: titles.list()});
    });
  }});
}
