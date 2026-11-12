import {freezeData} from '../../shared/v2/econ.js';
import {GOALS_VERSION, GOAL_NGUOI_HAI_PHONG, evaluateNguoiHaiPhong} from '../../shared/v2/goals.js';
import {createSoloTitles} from './titles.js';

/** jobs is the existing content/v2/jobs.json rows array. Read live facts and
 * the confirmed Sổ state on each call; never create another story or Sổ store.
 */
export function createSoloGoals({store, readFacts, soState, jobs, current = () => true}) {
  if (!store?.tx || typeof readFacts !== 'function') throw new TypeError('solo_goals_dependencies');
  const titles = createSoloTitles({store}), transaction = store.tx.bind(store);
  return Object.freeze({read() {
    if (!current()) throw Error('unavailable');
    return transaction(() => {
      const story = readFacts(), so = typeof soState === 'function' ? soState() : soState;
      if (!current()) throw Error('unavailable');
      const result = evaluateNguoiHaiPhong({...story, soPct: so?.progress?.overall?.pct,
        jobGroups: jobs ? Object.fromEntries(jobs.map(row => [row.id, row.group])) : story?.jobGroups});
      const goal = GOAL_NGUOI_HAI_PHONG;
      if (result.met) titles.grant(goal.title);
      return freezeData({schema: GOALS_VERSION, goals: [{id: goal.id, title: goal.title, ...result}], titles: titles.list()});
    });
  }});
}
