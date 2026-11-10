import { initialOnboarding, tutorialSignal, tutorialTransition } from './onboarding3.js';
import { STARTER_ITEMS } from './shared/quest3_catalog.js';
import { stampFromEvidence } from './passport3_core.js';
import { migrateStory30 } from './shared/story30.js';

export const SOLO_SAVE_KEY = 'hp3d.quest3.v1';
export const SOLO_ONBOARDING_KEY = 'hp3d.onboarding3.v1';
export const SOLO_JOBS_KEY = 'hp3d.jobs3.v1';
const VERSION = 1;
const fresh = options => ({ version: VERSION, onboarding: initialOnboarding(options), quests: {}, jobs: {}, wallet: 150000,
  entitlements: [], passport: [], voucher: true, updatedAt: 0 });
const checksum = text => { let n = 2166136261; for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619); return (n >>> 0).toString(16).padStart(8, '0'); };
const memoryStorage = () => { const data = new Map(); return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }; };
const freezeSnapshot = value => {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freezeSnapshot(child);
    Object.freeze(value);
  }
  return value;
};
const pack = data => { const payload = JSON.stringify(data); return JSON.stringify({ version: VERSION, payload, checksum: checksum(payload) }); };
const unpack = raw => {
  const box = JSON.parse(raw);
  if (box.version !== VERSION || typeof box.payload !== 'string' || checksum(box.payload) !== box.checksum) throw new Error('solo_save_corrupt');
  const data = JSON.parse(box.payload);
  if (data.version !== VERSION || !data.onboarding || !Number.isSafeInteger(data.wallet) || data.wallet < 0 || !Array.isArray(data.entitlements)) throw new Error('solo_save_corrupt');
  return data;
};
const upgradeStory = data => {
  const quests=migrateStory30(data.quests??{});
  if(!Object.values(quests).some(p=>p.questId==='story.1.3'&&p.status==='claimed'))return {...data,quests};
  return {...data,quests,onboarding:{...data.onboarding,step:null,finished:true,starterGranted:true},entitlements:[...new Set([...data.entitlements,...STARTER_ITEMS])]};
};

export function createTutorialSolo({ questFactory, storage, onStorageError, onQuota = () => {}, now = Date.now, returning = false, savedPosition = null } = {}) {
  let volatile = false;
  if (storage === undefined) {
    try {
      storage = globalThis.localStorage;
      if (storage == null) { storage = memoryStorage(); volatile = true; }
    }
    catch (error) {
      if (typeof onStorageError !== 'function') throw error;
      storage = onStorageError(error);
    }
  }
  let state, v2Provider, loaded = false, durable = null, durableSnapshot = null;
  try {
    const raw = storage.getItem(SOLO_SAVE_KEY);
    if (raw) { state = unpack(raw); loaded = true; }
    else state = fresh({ returning, savedPosition });
  }
  catch (e) { let backup = null; try { backup = storage.getItem(SOLO_SAVE_KEY); } catch (_) {} onQuota({ reason: 'corrupt', backup }); state = fresh({ returning, savedPosition }); }
  state = upgradeStory(state);
  const rememberDurable = () => {
    durable = state;
    durableSnapshot = freezeSnapshot(structuredClone(durable));
  };
  if (loaded && !volatile) rememberDurable();
  function save(next) {
    const value = pack({ ...next, updatedAt: now() });
    try { storage.setItem(SOLO_SAVE_KEY, value); state = unpack(value); if (!volatile) rememberDurable(); return { ok: true, state }; }
    catch (e) {
      onQuota({ reason: 'quota', backup: value });
      // Opt-in solo sessions remain playable when browser storage is blocked.
      // The old no-provider quota result remains exactly the same.
      if (v2Provider) { storage = memoryStorage(); volatile = true; storage.setItem(SOLO_SAVE_KEY, value); state = unpack(value); return { ok: true, state, memoryOnly: true }; }
      return { ok: false, reason: 'quota', backup: value, state };
    }
  }
  function finish(next, rewards) {
    const entitlements = [...new Set([...state.entitlements, ...rewards.filter(r => r.type === 'entitlement' && STARTER_ITEMS.includes(r.id)).map(r => r.id)])];
    return save({ ...state, onboarding: next, entitlements });
  }
  const options = { getState: () => state, save, now, getV2: () => v2Provider };
  let quests = questFactory?.(options);
  let loading;
  const api = {
    ...quests,
    useV2(provider) { v2Provider = provider; provider?.attach?.(api); return api; },
    async enableQuests() {
      if (!quests) await (loading ??= import('./quest3_solo.js').then(m => { quests = m.createQuestMethods(options); Object.assign(api, quests); }).catch(e => { loading = null; throw e; }));
    },
    get state() { return state; },
    getDurableState() { return durableSnapshot; },
    exportSave: () => pack(state),
    save,
    act(action) { const r = tutorialTransition(state.onboarding, action); return finish(r.state, r.rewards); },
    signal(fact) { const r = tutorialSignal(state.onboarding, fact); return finish(r.state, r.rewards); },
    recordStamp(evidence, context = {}) {
      const stamps = stampFromEvidence(state.passport, evidence, { ...context, online: false });
      if (stamps.length === state.passport.length) return { ok: true, state };
      return save({ ...state, passport: stamps });
    },
    consumeVoucher() { if (!state.voucher) return { ok: true, state }; return save({ ...state, voucher: false, fullness: 100 }); },
    importSave(raw) { try { return save(upgradeStory(unpack(raw))); } catch (e) { return { ok: false, reason: 'corrupt', state }; } },
  };
  return api;
}
