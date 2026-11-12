import {createSoloJobs4} from './jobs4.js';
import {servicePlugins} from '../../shared/v2/jobs/service/index.js';
import {TOUR_ENTRIES} from '../../shared/v2/jobs/service/design.js';
import {freezeData} from '../../shared/v2/econ.js';
import {createSoloServiceRecorder, serviceTaskView} from './service_records.js';

export {createSoloServiceRecorder, serviceTaskView} from './service_records.js';

const cardIds = new Set(TOUR_ENTRIES.map(row => row.id));

export function createSoloServiceJobs4({store, tables, now, rng, so, soUnlocked = []} = {}) {
  const unlocked = account => {
    const ids = typeof soUnlocked === 'function' ? soUnlocked(account) : soUnlocked;
    if (!Array.isArray(ids) || ids.some(id => !cardIds.has(id))) throw TypeError('service_so_unlocked');
    return [...new Set(ids)].sort();
  };
  const policies = Object.fromEntries(servicePlugins.map(p => [p.id, {
    offerContext: (_q, offer) => ({now: offer.at, soUnlocked: unlocked(offer.account)}),
  }]));
  const jobs = createSoloJobs4({store, tables, now, rng, plugins: servicePlugins, policies});
  const recorder = createSoloServiceRecorder({jobs, store, now, so, soUnlocked: unlocked});
  function offers(account = 'solo', ctx = {}) {
    return freezeData(jobs.offers(account, ctx).map(serviceTaskView));
  }
  function finish(account, body, ctx = {}) {
    const result = jobs.finish(account, body, ctx);
    recorder.repair(account, ctx);
    return result;
  }
  function state(account = 'solo', ctx = {}) {
    try { return recorder.state(account, ctx); }
    catch (error) {
      // Keep the original wrapper's G2 account-validation exception.
      if (error instanceof TypeError && error.message === 'service_records_account') jobs.state(account, ctx);
      throw error;
    }
  }
  return Object.freeze({store, offers, accept: jobs.accept, finish, state,
    syncSo: recorder.syncSo, dispose: recorder.dispose});
}
