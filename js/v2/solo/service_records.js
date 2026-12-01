import {rollCatches} from '../../shared/v2/jobs/service/fish_catch.js';
import {isFishingTask} from '../../shared/v2/jobs/service/fishing.js';
import {RIVER_FISH, SERVICE_DESIGN, TOUR_ENTRIES} from '../../shared/v2/jobs/service/design.js';
import {freezeData} from '../../shared/v2/econ.js';
import {vnDay} from '../../shared/v2/clock.js';

export const SERVICE_RECORDS_VERSION = 1;
const KEY = 'v2.service.fishRecords';
const fishById = new Map(RIVER_FISH.map(row => [row.id, row]));
const cardIds = new Set(TOUR_ENTRIES.map(row => row.id));
const own = (obj, key) => Object.hasOwn(obj, key);
const plain = obj => obj !== null && typeof obj === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(obj));
const time = value => Number.isSafeInteger(value) && value >= 0 && value < 8e15;
const put = (obj, key, value) => Object.defineProperty(obj, key, {value, enumerable: true, configurable: true, writable: true});
const error = code => { throw Error(code); };
const synchronous = value => {
  if (typeof value?.then === 'function') {
    Promise.resolve(value).catch(() => {});
    throw TypeError('service_records_sync');
  }
  return value;
};
const available = store => {
  if (typeof store.status !== 'function') return true;
  try {
    const status = synchronous(store.status());
    return status?.persistent === true && status.lastError !== 'corrupt_doc';
  } catch { return false; }
};
const accountKey = account => {
  if (typeof account !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$/.test(account)) throw TypeError('service_records_account');
  return account;
};
const sameCatch = (a, b) => ['idx', 'speciesId', 'soId', 'weightG', 'rare', 'taskId', 'atMs'].every(key => a[key] === b[key]);
const compareCatch = (a, b) => a.atMs - b.atMs || a.taskId.localeCompare(b.taskId) || a.idx - b.idx;
const matches = (a, b) => a.length === b.length && a.every((value, idx) => sameCatch(value, b[idx]));

function validateSaved(saved) {
  if (!plain(saved) || !plain(saved.records) || !plain(saved.tasks) || saved.soAcks !== undefined && !plain(saved.soAcks)) error('service_records_store');
  for (const [id, weight] of Object.entries(saved.records)) {
    const fish = fishById.get(id);
    if (!fish || !Number.isSafeInteger(weight) || weight < fish.weightG[0] || weight > fish.weightG[1]) error('service_records_store');
  }
  for (const [taskId, catches] of Object.entries(saved.tasks)) {
    if (!taskId || !Array.isArray(catches) || !catches.length || catches.length > RIVER_FISH.length * 2 ||
        catches.filter(caught => caught?.rare === true).length > SERVICE_DESIGN.catchModel.maxRare) error('service_records_store');
    for (const [idx, caught] of catches.entries()) {
      const fish = fishById.get(caught?.speciesId);
      if (!plain(caught) || !fish || caught.taskId !== taskId || caught.idx !== idx || caught.soId !== fish.soId || caught.rare !== fish.rare ||
          !time(caught.atMs) || caught.atMs !== catches[0].atMs || !Number.isSafeInteger(caught.weightG) || caught.weightG < fish.weightG[0] || caught.weightG > fish.weightG[1] ||
          !own(saved.records, caught.speciesId) || saved.records[caught.speciesId] < caught.weightG) error('service_records_store');
    }
  }
  for (const [taskId, acks] of Object.entries(saved.soAcks ?? {})) {
    if (!own(saved.tasks, taskId) || !plain(acks)) error('service_records_store');
    for (const [idx, value] of Object.entries(acks)) {
      if (!/^(0|[1-9][0-9]*)$/.test(idx) || !own(saved.tasks[taskId], idx) || value !== true) error('service_records_store');
    }
  }
  return saved;
}
function read(q, account) {
  const stored = synchronous(q.get(KEY));
  const data = stored === undefined ? {version: SERVICE_RECORDS_VERSION, accounts: {}} : structuredClone(stored);
  if (!plain(data) || data.version !== SERVICE_RECORDS_VERSION || !plain(data.accounts)) error('service_records_store');
  const saved = own(data.accounts, account) ? validateSaved(data.accounts[account]) : {records: {}, tasks: {}};
  return {data, saved};
}
function canonicalCatches(row) {
  if (!plain(row) || row.jobId !== 'ngu_dan_song' || row.status !== 'done' || typeof row.taskId !== 'string' || !row.taskId ||
      row.result?.valid !== true || row.result.finished !== true || row.result.taskId !== row.taskId || row.result.jobId !== row.jobId ||
      !Array.isArray(row.result.flags) || row.result.flags.some(flag => typeof flag !== 'string' || ['afk', 'too_short'].includes(flag)) ||
      !time(row.finishedAt) || !time(row.acceptedAt) || !Number.isFinite(row.activeSeconds) || !Number.isFinite(row.minDurationS) || row.minDurationS <= 0 ||
      !Number.isFinite(row.result.verifiedMinutes) || row.activeSeconds < row.minDurationS ||
      Math.abs(row.activeSeconds - row.result.verifiedMinutes * 60) > 1e-6 ||
      row.activeSeconds * 1000 > row.finishedAt - row.acceptedAt + 1e-6 || !isFishingTask(row.task) ||
      row.activeSeconds * 1000 < row.task.durationMs || row.activeSeconds * 1000 > row.task.maxDurationMs + 1e-6 ||
      row.minDurationS * 1000 < row.task.durationMs) return null;
  const catches = rollCatches({task: row.task, quality: row.result.quality});
  return Array.isArray(catches) && catches.length ? catches.map(caught => ({...caught, taskId: row.taskId, atMs: row.finishedAt})) : null;
}

/** Original G6 presentation projection. The stored task and G2 score stay intact. */
export function serviceTaskView(offer) {
  if (!offer.task) return offer;
  const role = offer.task.role ?? offer.roles[0];
  const roles = offer.task.mode === 'night_net' ? offer.task.slots.map(slot => slot.id) : offer.roles;
  return {...offer, npcRoles: roles.filter(id => id !== role).map(id => ({role: id, npc: true}))};
}

/** Producer over one existing G2 engine and its synchronous store. See
 * docs/v2/NX02_SERVICE_RECORDS.md for results, failures and recovery boundaries.
 * so is an account-bound G16 backend, or a synchronous account => backend port.
 * It may use a separate store. No timer, listener, payment or engine is created. */
export function createSoloServiceRecorder({jobs, store, now, so, soUnlocked = []} = {}) {
  if (!jobs || jobs.store !== store || !['offers', 'accept', 'finish', 'state'].every(key => typeof jobs[key] === 'function') || !store ||
      !['get', 'set', 'tx'].every(key => typeof store[key] === 'function') || typeof now !== 'function' ||
      !Array.isArray(soUnlocked) && typeof soUnlocked !== 'function' ||
      so != null && typeof so !== 'function' && typeof so.confirm !== 'function') throw TypeError('service_records_dependencies');
  if ([store.get, store.set, store.tx, jobs.state, now].some(fn => fn.constructor?.name === 'AsyncFunction')) throw TypeError('service_records_sync');
  const clock = () => {
    const at = synchronous(now());
    if (!Number.isFinite(at) || at < 0 || at >= 8e15) throw TypeError('service_records_clock');
    return at;
  };
  clock();
  // A read-only probe verifies both callback execution and the tx return boundary.
  const probe = {};
  if (synchronous(store.tx(q => {
    if (!q || !['get', 'set'].every(key => typeof q[key] === 'function')) throw TypeError('service_records_sync');
    synchronous(q.get(KEY));
    return probe;
  })) !== probe) throw TypeError('service_records_sync');
  let disposed = false;
  const syncing = new Map(), backendOwners = new WeakMap();
  const live = () => { if (disposed) error('service_records_disposed'); };
  const durable = () => { if (!available(store)) error('service_records_unavailable'); };
  const unlocked = account => {
    const ids = synchronous(typeof soUnlocked === 'function' ? soUnlocked(account) : soUnlocked);
    if (!Array.isArray(ids) || ids.some(id => !cardIds.has(id))) throw TypeError('service_so_unlocked');
    return new Set(ids).size;
  };
  const atomic = fn => {
    live(); durable();
    const result = synchronous(store.tx(q => { live(); durable(); return fn(q); }));
    // G20 may retain a failed disk write in memory; never treat it as saved.
    durable();
    return result;
  };
  function reconcile(account, ctx) {
    live(); accountKey(account); clock(); durable();
    const base = synchronous(jobs.state(account, ctx));
    if (!plain(base) || !Array.isArray(base.tasks)) throw TypeError('service_records_jobs_state');
    const verified = new Set();
    const saved = atomic(q => {
      const {data, saved} = read(q, account);
      for (const row of base.tasks) {
        const catches = canonicalCatches(row);
        if (row && own(saved.tasks, row.taskId)) {
          if (!catches || !matches(saved.tasks[row.taskId], catches)) error('service_records_conflict');
          verified.add(row.taskId);
          continue;
        }
        if (!catches) continue;
        verified.add(row.taskId);
        put(saved.tasks, row.taskId, catches);
        for (const caught of catches) put(saved.records, caught.speciesId, Math.max(own(saved.records, caught.speciesId) ? saved.records[caught.speciesId] : 0, caught.weightG));
      }
      put(data.accounts, account, saved);
      synchronous(q.set(KEY, data));
      return saved;
    });
    return {base, saved: freezeData(saved), verified};
  }
  function repair(account = 'solo', ctx = {}) { return reconcile(account, ctx).saved; }
  function state(account = 'solo', ctx = {}) {
    const {base, saved} = reconcile(account, ctx), day = vnDay(clock());
    return freezeData({...base, tasks: base.tasks.map(serviceTaskView), records: saved.records,
      todayCatches: Object.values(saved.tasks).flat().filter(caught => vnDay(caught.atMs) === day).sort(compareCatch),
      unlockedCardCount: unlocked(account)});
  }
  const pending = saved => Object.values(saved.tasks).flat().filter(caught => !own(saved.soAcks ?? {}, caught.taskId) || !own(saved.soAcks[caught.taskId], caught.idx)).sort(compareCatch);
  const remaining = account => {
    try { durable(); return pending(read(store, account).saved).length; } catch { return null; }
  };
  const stopped = ctx => disposed ? 'service_records_disposed' : ctx.signal?.aborted ? 'service_records_aborted' : null;
  function acknowledge(account, caught) {
    atomic(q => {
      const {data, saved} = read(q, account), current = own(saved.tasks, caught.taskId) && saved.tasks[caught.taskId][caught.idx];
      if (!current || !sameCatch(current, caught)) error('service_records_conflict');
      saved.soAcks ??= {};
      if (!own(saved.soAcks, caught.taskId)) put(saved.soAcks, caught.taskId, {});
      put(saved.soAcks[caught.taskId], caught.idx, true);
      put(data.accounts, account, saved);
      synchronous(q.set(KEY, data));
    });
  }
  // Return the exact in-flight promise, so callers share one sequence per account.
  function syncSo(account = 'solo', ctx = {}) {
    if (syncing.has(account)) return syncing.get(account);
    const work = Promise.resolve().then(async () => {
      let confirmed = 0;
      const fail = code => freezeData({ok: false, code, confirmed, pending: remaining(account)});
      try {
        accountKey(account);
        if (stopped(ctx)) return fail(stopped(ctx));
        const {saved, verified} = reconcile(account, ctx);
        const backend = synchronous(typeof so === 'function' ? so(account) : so);
        if (!backend || backend.available === false || typeof backend.confirm !== 'function') return fail('service_so_unavailable');
        if (backendOwners.has(backend) && backendOwners.get(backend) !== account) return fail('service_so_account');
        backendOwners.set(backend, account);
        let missingSource = false;
        for (const caught of pending(saved)) {
          // Keep historical v1 records visible, but never turn a stored DTO
          // without its authoritative G2 receipt into a trusted G16 proof.
          if (!verified.has(caught.taskId)) { missingSource = true; continue; }
          if (stopped(ctx)) return fail(stopped(ctx));
          durable();
          let result;
          try {
            result = await backend.confirm(caught.soId, {kind: 'catch', serverConfirmed: true, atMs: caught.atMs, weightG: caught.weightG});
          } catch { return fail('service_so_unavailable'); }
          if (stopped(ctx)) return fail(stopped(ctx));
          if (result?.ok !== true || backend.store && !available(backend.store)) return fail('service_so_unavailable');
          acknowledge(account, caught);
          confirmed++;
        }
        if (missingSource) return fail('service_records_source_unavailable');
        return freezeData({ok: true, confirmed, pending: remaining(account)});
      } catch (caught) {
        const code = typeof caught?.message === 'string' && /^service_(records|so)_/.test(caught.message) ? caught.message : 'service_records_unavailable';
        return fail(code);
      }
    });
    syncing.set(account, work);
    const clear = () => { if (syncing.get(account) === work) syncing.delete(account); };
    work.then(clear, clear);
    return work;
  }
  return Object.freeze({repair, state, taskView: serviceTaskView, syncSo, dispose() { disposed = true; }});
}
