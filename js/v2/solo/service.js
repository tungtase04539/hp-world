import {createSoloJobs4} from './jobs4.js';
import {servicePlugins} from '../../shared/v2/jobs/service/index.js';
import {rollCatches} from '../../shared/v2/jobs/service/fish_catch.js';
import {isFishingTask} from '../../shared/v2/jobs/service/fishing.js';
import {TOUR_ENTRIES} from '../../shared/v2/jobs/service/design.js';
import {freezeData} from '../../shared/v2/econ.js';
import {vnDay} from '../../shared/v2/clock.js';

const recordKey = 'v2.service.fishRecords';
const cardIds = new Set(TOUR_ENTRIES.map(r => r.id));

export function createSoloServiceJobs4({store, tables, now, rng, soUnlocked = []} = {}) {
  const unlocked = account => {
    const ids = typeof soUnlocked === 'function' ? soUnlocked(account) : soUnlocked;
    if (!Array.isArray(ids) || ids.some(id => !cardIds.has(id))) throw TypeError('service_so_unlocked');
    return [...new Set(ids)].sort();
  };
  const policies = Object.fromEntries(servicePlugins.map(p => [p.id, {
    offerContext: (_q, offer) => ({now: offer.at, soUnlocked: unlocked(offer.account)}),
  }]));
  const jobs = createSoloJobs4({store, tables, now, rng, plugins: servicePlugins, policies});

  // G2 owns task state, XP and v2.jobs4.pendingWallet. Catch repair is separate
  // and replayable, so a missed local event cannot duplicate any payment.
  function repair(account, state) {
    return store.tx(q => {
      const data = q.get(recordKey) ?? {version: 1, accounts: {}};
      const saved = Object.hasOwn(data.accounts, account) ? data.accounts[account] : {records: {}, tasks: {}};
      for (const row of state.tasks) {
        if (row.jobId !== 'ngu_dan_song' || row.status !== 'done' || row.result?.valid !== true ||
            row.result.flags?.includes('afk') || !isFishingTask(row.task) || !Number.isFinite(row.finishedAt) ||
            !Number.isFinite(row.activeSeconds) || row.activeSeconds < row.minDurationS || saved.tasks[row.taskId]) continue;
        const catches = rollCatches({task: row.task, quality: row.result.quality});
        if (!Array.isArray(catches)) continue;
        saved.tasks[row.taskId] = catches.map(c => ({...c, taskId: row.taskId, atMs: row.finishedAt}));
        for (const c of catches) saved.records[c.speciesId] = Math.max(saved.records[c.speciesId] ?? 0, c.weightG);
      }
      Object.defineProperty(data.accounts, account, {value: saved, enumerable: true, configurable: true, writable: true});
      q.set(recordKey, data);
      return saved;
    });
  }
  function taskView(offer) {
      if (!offer.task) return offer;
      const own = offer.task.role ?? offer.roles[0];
      const roles = offer.task.mode === 'night_net' ? offer.task.slots.map(s => s.id) : offer.roles;
      return {...offer, npcRoles: roles.filter(role => role !== own).map(role => ({role, npc: true}))};
  }
  function offers(account = 'solo', ctx = {}) {
    return freezeData(jobs.offers(account, ctx).map(taskView));
  }
  function finish(account, body, ctx = {}) {
    const result = jobs.finish(account, body, ctx);
    repair(account, jobs.state(account, ctx));
    return result;
  }
  function state(account = 'solo', ctx = {}) {
    const base = jobs.state(account, ctx), saved = repair(account, base), day = vnDay(now());
    return freezeData({...base, tasks: base.tasks.map(taskView), records: saved.records,
      todayCatches: Object.values(saved.tasks).flat().filter(c => vnDay(c.atMs) === day)
        .sort((a, b) => a.atMs - b.atMs || a.taskId.localeCompare(b.taskId) || a.idx - b.idx),
      unlockedCardCount: unlocked(account).length});
  }
  return Object.freeze({store, offers, accept: jobs.accept, finish, state});
}
