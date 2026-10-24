import { initialOnboarding, tutorialSignal } from './onboarding3.js';
import { tutorialTransition, advance, eligible, validateQuest } from './shared/quest3.js';
import { STARTER_ITEMS } from './shared/quest3_catalog.js';
import { jobLevel } from './shared/jobs3.js';
import { stampFromEvidence } from './passport3.js';

export const SOLO_SAVE_KEY = 'hp3d.quest3.v1';
export const SOLO_ONBOARDING_KEY = 'hp3d.onboarding3.v1';
export const SOLO_JOBS_KEY = 'hp3d.jobs3.v1';
const VERSION = 1;
const fresh = options => ({ version: VERSION, onboarding: initialOnboarding(options), quests: {}, jobs: {}, wallet: 150000,
  entitlements: [], passport: [], voucher: true, updatedAt: 0 });
const checksum = text => { let n = 2166136261; for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619); return (n >>> 0).toString(16).padStart(8, '0'); };
const questCycle = (q, time) => {
  const day = new Date(time + 7 * 3600000);
  if (q.repeat.mode === 'daily') return day.toISOString().slice(0, 10);
  if (q.repeat.mode === 'weekly') { day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7); return `week:${day.toISOString().slice(0, 10)}`; }
  if (q.repeat.mode === 'cooldown') return `cooldown:${Math.floor(time / ((q.repeat.cooldownS ?? 86400) * 1000))}`;
  return 'once';
};
const memoryStorage = () => { const data = new Map(); return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }; };
const pack = data => { const payload = JSON.stringify(data); return JSON.stringify({ version: VERSION, payload, checksum: checksum(payload) }); };
const unpack = raw => {
  const box = JSON.parse(raw);
  if (box.version !== VERSION || typeof box.payload !== 'string' || checksum(box.payload) !== box.checksum) throw new Error('solo_save_corrupt');
  const data = JSON.parse(box.payload);
  if (data.version !== VERSION || !data.onboarding || !Number.isSafeInteger(data.wallet) || data.wallet < 0 || !Array.isArray(data.entitlements)) throw new Error('solo_save_corrupt');
  return data;
};

export function createQuest3Solo({ storage = globalThis.localStorage ?? memoryStorage(), onQuota = () => {}, now = Date.now, returning = false, savedPosition = null } = {}) {
  let state;
  try { state = storage.getItem(SOLO_SAVE_KEY) ? unpack(storage.getItem(SOLO_SAVE_KEY)) : fresh({ returning, savedPosition }); }
  catch (e) { let backup = null; try { backup = storage.getItem(SOLO_SAVE_KEY); } catch (_) {} onQuota({ reason: 'corrupt', backup }); state = fresh({ returning, savedPosition }); }
  function save(next) {
    const value = pack({ ...next, updatedAt: now() });
    try { storage.setItem(SOLO_SAVE_KEY, value); state = unpack(value); return { ok: true, state }; }
    catch (e) { onQuota({ reason: 'quota', backup: value }); return { ok: false, reason: 'quota', backup: value, state }; }
  }
  function finish(next, rewards) {
    const entitlements = [...new Set([...state.entitlements, ...rewards.filter(r => r.type === 'entitlement' && STARTER_ITEMS.includes(r.id)).map(r => r.id)])];
    return save({ ...state, onboarding: next, entitlements });
  }
  const keyOf = q => `${q.id}:${questCycle(q, now())}`;
  const keyFor = (q, status) => Object.entries(state.quests).find(([, p]) => p.questId === q.id && p.version === q.version && p.status === status)?.[0];
  const doneQuests = () => [...new Set(Object.values(state.quests).filter(p => ['done', 'claimed'].includes(p.status)).map(p => p.questId))];
  return Object.freeze({
    get state() { return state; },
    exportSave: () => pack(state),
    save,
    act(action) { const r = tutorialTransition(state.onboarding, action); return finish(r.state, r.rewards); },
    signal(fact) { const r = tutorialSignal(state.onboarding, fact); return finish(r.state, r.rewards); },
    startQuest(q, ctx = {}) {
      if (!validateQuest(q).ok || !eligible(q, { doneQuests: doneQuests(), jobLevels: Object.fromEntries(Object.entries(state.jobs).map(([id, j]) => [id, j.level])), age: ctx.age ?? 18, features: ctx.features ?? {} }, { gameHour: ctx.gameHour ?? 10 })) return { ok: false, reason: 'not_eligible', state };
      const key = keyOf(q);
      if (state.quests[key] || keyFor(q, 'active')) return { ok: false, reason: 'already_started', state };
      const progress = { questId: q.id, version: q.version, cycle: questCycle(q, now()), status: 'active', stepId: q.steps[0].id,
        counters: {}, choices: { definition: structuredClone(q) }, eventIds: [], updatedAt: now(), claimedAt: null };
      return save({ ...state, quests: { ...state.quests, [key]: progress } });
    },
    observeQuest(q, event, ctx = {}) {
      if (event?.verified !== true || !validateQuest(q).ok) return { ok: false, reason: 'unverified', state };
      const key = keyFor(q, 'active'), progress = key && state.quests[key];
      if (!progress) return { ok: false, reason: 'not_started', state };
      const definition = progress.choices?.definition ?? q;
      const result = advance(definition, progress, event, { state: { age: ctx.age ?? 18, doneQuests: doneQuests(), features: ctx.features ?? {} }, now: { gameHour: ctx.gameHour ?? 10 } });
      if (result.progress === progress) return { ok: true, state, events: [] };
      const saved = save({ ...state, quests: { ...state.quests, [key]: result.progress } });
      return { ...saved, events: saved.ok ? result.events : [] };
    },
    claimQuest(q) {
      if (!validateQuest(q).ok) return { ok: false, reason: 'bad_quest', state };
      const key = keyFor(q, 'done'), progress = key && state.quests[key];
      if (!progress || progress.version !== q.version || progress.status !== 'done') return { ok: false, reason: 'not_eligible', state };
      const rewards = progress.choices?.definition?.rewards ?? q.rewards;
      if (rewards.items?.length || rewards.stamps?.length) return { ok: false, reason: 'service_unavailable', state };
      const money = rewards.money ?? 0;
      if (!Number.isSafeInteger(money) || state.wallet + money > 2_000_000_000) return { ok: false, reason: 'wallet_limit', state };
      const jobs = { ...state.jobs };
      for (const [id, xp] of Object.entries(rewards.xp ?? {})) if (id !== 'citizen' && Number.isSafeInteger(xp)) {
        const total = Math.min(1_000_000_000, (jobs[id]?.xp ?? 0) + xp);
        jobs[id] = { xp: total, level: jobLevel(total) };
      }
      return save({ ...state, wallet: state.wallet + money, jobs, citizenXp: (state.citizenXp ?? 0) + (rewards.xp?.citizen ?? 0),
        entitlements: [...new Set([...state.entitlements, ...(rewards.entitlements ?? []).filter(id => STARTER_ITEMS.includes(id))])],
        passport: state.passport,
        quests: { ...state.quests, [key]: { ...progress, status: 'claimed', claimedAt: now() } } });
    },
    recordStamp(evidence, context = {}) {
      const stamps = stampFromEvidence(state.passport, evidence, { ...context, online: false });
      if (stamps.length === state.passport.length) return { ok: true, state };
      return save({ ...state, passport: stamps });
    },
    consumeVoucher() { if (!state.voucher) return { ok: true, state }; return save({ ...state, voucher: false, fullness: 100 }); },
    importSave(raw) { try { return save(unpack(raw)); } catch (e) { return { ok: false, reason: 'corrupt', state }; } },
  });
}
