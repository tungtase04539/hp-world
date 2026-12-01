import {rareItemsForEvidence} from '../../shared/v2/collectibles/rare_items.js';
import {collectibleProof} from '../../shared/v2/collectibles/proof.js';
import {streetScheduleForDay} from '../../shared/v2/world/street.js';
import {gameTime, GAME_DAY_S, V2_CLOCK_EPOCH_MS} from '../../shared/v2/clock.js';
import {createQuest3Solo} from '../../quest3_solo.js';
import {SOLO_SAVE_KEY} from '../../quest3_solo_tutorial.js';

const STORY = 'v2.kf1c.storyStorage', RECEIPTS = 'v2.kf1c.rareItems', SO = 'hp3d.v2.so.v1';
const bindings = new WeakMap();
const persistent = store => { try { return store?.status?.().persistent === true; } catch { return false; } };
const unavailable = sources => ({ok: false, error: 'unavailable', ...(sources ? {sources} : {})});
const validAccount = id => typeof id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$/.test(id);
const boundary = (day, hour) => V2_CLOCK_EPOCH_MS + (day * 24 + hour) * GAME_DAY_S * 1000 / 24;
const own = (map, key) => map && Object.hasOwn(map, key) ? map[key] : undefined;
function abortable(value, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => { cleanup(); reject(Error('unavailable')); };
    const cleanup = () => signal.removeEventListener('abort', abort);
    signal.addEventListener('abort', abort, {once: true});
    if (signal.aborted) { abort(); return; }
    Promise.resolve(value).then(v => { cleanup(); resolve(v); }, e => { cleanup(); reject(e); });
  });
}

/** Inject this Storage into the REAL createQuest3Solo. G18 retains its own
 * pack/checksum/migration/claim logic; no foreign localStorage is imported. */
export function createRareStoryStorage({store, accountId = 'solo', isCurrent = () => true} = {}) {
  if (!validAccount(accountId)) throw TypeError('invalid_rare_account');
  const check = key => {
    if (key !== SOLO_SAVE_KEY || !isCurrent() || !persistent(store)) throw Error('story_storage_unavailable');
  };
  const storage = Object.freeze({
    getItem(key) { check(key); return own(store.get(STORY)?.accounts, accountId)?.[key] ?? null; },
    setItem(key, value) {
      check(key);
      if (typeof value !== 'string') throw TypeError('story_storage_string_required');
      store.tx(tx => {
        check(key);
        const root = tx.get(STORY) ?? {accounts: {}};
        root.accounts[accountId] = {...own(root.accounts, accountId), [key]: value};
        tx.set(STORY, root);
      });
      // G20 can switch to memory at the outer commit, without throwing.
      check(key);
    },
  });
  bindings.set(storage, {store, accountId});
  return storage;
}

/** Active ports: story={storage,reader:realQuestApi};
 * g16={store,accountId,backend,ready,state(),refresh()}. I1 constructs these
 * with the same store/account. Missing ports remain recoverable pending work. */
export function createSoloRareItems({store, accountId = 'solo', tables, sides = tables?.sides, catalog,
  story, g16, now = Date.now, signal, isCurrent = () => true} = {}) {
  if (!validAccount(accountId)) throw TypeError('invalid_rare_account');
  let disposed = false, inflight, again = false;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, {once: true});
  if (signal?.aborted) cancel();
  const alive = () => !disposed && !signal?.aborted && isCurrent();
  const port = value => typeof value === 'function' ? value() : value;
  function committedStories() {
    const active = port(story), bound = active && bindings.get(active.storage);
    if (bound?.store !== store || bound.accountId !== accountId || !active.reader?.exportSave) return null;
    // Decode again through G18, and compare with the ACTIVE reader. A G18
    // memoryOnly continuation is never mistaken for its earlier durable save.
    const raw = active.storage.getItem(SOLO_SAVE_KEY);
    if (raw == null) return [];
    let corrupt = false;
    const restored = createQuest3Solo({storage: {getItem: key => key === SOLO_SAVE_KEY ? raw : null,
      setItem() { throw Error('read_only_story'); }}, onQuota: () => { corrupt = true; }, now});
    if (corrupt || restored.exportSave() !== raw || active.reader.exportSave() !== raw) return null;
    return Object.values(restored.state.quests ?? {}).map(row => ({...row, accountId}));
  }
  async function run() {
    // Reconciliation is a post-source-commit operation. Yield before opening
    // G20's synchronous transaction, including when called from a source hook.
    await Promise.resolve();
    if (!alive() || !persistent(store)) return unavailable();
    const active = port(g16);
    // Readiness is a notification, not a wait loop. If initialization is still
    // pending, commit producer evidence now and let the next explicit sync
    // confirm it. Already-settled promises become ready in this microtask.
    let ready = active?.ready === true;
    if (active?.ready && typeof active.ready.then === 'function') {
      Promise.resolve(active.ready).then(() => { ready = true; }, () => {});
      await Promise.resolve();
    }
    if (!alive() || !persistent(store)) return unavailable();
    const bound = active?.store === store && active.accountId === accountId;
    const backend = bound && ready ? active.backend : null;
    if (backend && backend.store !== store) return unavailable();
    let landmarks;
    if (backend && typeof active.state === 'function') {
      const result = await abortable(active.state(), controller.signal);
      if (!alive()) return unavailable();
      if (result?.ok) landmarks = {accountId, entries: result.data?.entries};
    }
    const promises = [], sources = {story: 'unavailable', jobs: 'available', landmarks: landmarks ? 'available' : 'unavailable',
      so: backend ? 'available' : 'unavailable'};
    let result;
    try {
      result = store.tx(tx => {
        if (!alive() || !persistent(store)) throw Error('unavailable');
        const currentPort = port(g16);
        if (backend && (currentPort?.store !== store || currentPort.accountId !== accountId || currentPort.backend !== backend)) throw Error('so_port_changed');
        const stories = committedStories();
        if (stories) sources.story = 'available';
        const tasks = tx.get('v2.jobs4.account.' + accountId)?.tasks ?? [];
        const shifts = tasks.map(t => ({accountId, taskId: t.taskId, jobId: t.jobId, status: t.status,
          valid: t.result?.valid, finishedAt: t.finishedAt}));
        const days = new Set(shifts.filter(t => t.status === 'done' && t.valid === true && Number.isSafeInteger(t.finishedAt)).map(t => gameTime(t.finishedAt).day));
        const occurrences = [];
        for (const day of days) for (let zone = 1; zone <= 8; zone++) {
          const schedule = streetScheduleForDay(tables, 'K' + zone, day);
          if (!Array.isArray(schedule)) throw Error('street_unavailable');
          occurrences.push(...schedule.map(e => ({...e, startedAt: Math.ceil(boundary(e.gameDay, e.startHour)), endedAt: boundary(e.gameDay, e.endHour)})));
        }
        const eligible = rareItemsForEvidence({accountId, sides, tables, catalog, stories: stories ?? [], shifts, occurrences, landmarks});
        const root = tx.get(RECEIPTS) ?? {accounts: {}};
        const receipts = own(root.accounts, accountId) ?? {};
        const at = now();
        if (!Number.isSafeInteger(at) || at < 0) throw Error('unavailable');
        const fresh = new Set();
        for (const source of eligible.provenance) if (!Object.hasOwn(receipts, source.entryId)) {
          receipts[source.entryId] = {...source, foundAt: at, soPending: true};
          fresh.add(source.entryId);
        }
        for (const receipt of Object.values(receipts)) if (receipt.soPending && backend?.confirm) {
          // G16 writes synchronously inside its async function. Never await or
          // return this promise from a G20 tx, and never write G16 state here.
          const beforeAccounts = tx.get(SO)?.accounts ?? {};
          const confirmation = backend.confirm(receipt.entryId, collectibleProof(receipt.entryId, {lane: 'solo', atMs: receipt.foundAt}));
          promises.push(Promise.resolve(confirmation).catch(() => unavailable()));
          const afterAccounts = tx.get(SO)?.accounts ?? {};
          const otherAccounts = accounts => Object.fromEntries(Object.entries(accounts).filter(([id]) => id !== accountId));
          if (JSON.stringify(otherAccounts(beforeAccounts)) !== JSON.stringify(otherAccounts(afterAccounts))) throw Error('so_account_mismatch');
          const staged = own(afterAccounts, accountId)?.entries?.[receipt.entryId];
          if (staged?.state !== 'confirmed') throw Error('so_confirmation_not_staged');
          receipt.soPending = false;
        }
        if (!alive()) throw Error('unavailable');
        root.accounts[accountId] = receipts;
        tx.set(RECEIPTS, root);
        return {ok: true, receipts: Object.values(receipts), added: [...fresh], sources};
      });
    } catch { await Promise.allSettled(promises); return unavailable(sources); }
    const confirmations = await Promise.all(promises);
    if (!alive() || !persistent(store) || confirmations.some(c => !c?.ok)) return unavailable(sources);
    return result;
  }
  const service = Object.freeze({store, accountId,
    reconcile() {
      if (inflight) { again = true; return inflight; }
      inflight = (async () => {
        let result;
        do { again = false; result = await run(); } while (again && alive());
        return result;
      })().catch(() => unavailable()).finally(() => { inflight = null; });
      return inflight;
    },
    async whenIdle() { await inflight; },
    dispose() { disposed = true; controller.abort(); signal?.removeEventListener('abort', cancel); },
  });
  return service;
}
