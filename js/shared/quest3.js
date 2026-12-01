import { PASSPORT_IDS, NPC_IDS, JOB_IDS, STARTER_ITEMS, TUTORIAL_IDS, QUEST_KINDS, STEP_KINDS, QUEST_STATUSES, PROGRESS_STATUSES, REPEAT_MODES, PHASES, FEATURE_FLAGS, TARGET_KEYS } from './quest3_catalog.js';
import { CONTENT4_COSMETICS, calendarEligible } from './content4.js';
import { story2Flag } from './story2.js';
import { validTourStep } from './tour_steps.js';
export const REWARD_ENTITLEMENTS = Object.freeze([...STARTER_ITEMS, ...CONTENT4_COSMETICS]);

export { TUTORIAL_STEPS, tutorialTransition } from '../onboarding3.js';
const ID = /^[a-z0-9_.]+$/;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const integer = (x, lo = 0, hi = 1_000_000_000) => Number.isSafeInteger(x) && x >= lo && x <= hi;
const text = x => typeof x === 'string' && x.trim().length > 0 && x.length <= 280;
const localized = x => obj(x) && Object.keys(x).every(k => ['vi', 'en'].includes(k)) && text(x.vi) && text(x.en);
const allowed = (x, keys) => obj(x) && Object.keys(x).every(k => keys.includes(k));
const validId = x => typeof x === 'string' && ID.test(x) && x.length <= 96;

// Additive fact shapes. Table membership and trusted evidence belong to the
// opt-in story adapters; this module has no dependency on the v2 module graph.
const factRanks = Object.freeze(['hoc_viec', 'tho', 'tho_ca', 'chu']);
const factLevels = Object.freeze(['la', 'biet_mat', 'quen', 'than', 'tri_ky']);
const factGroups = Object.freeze(['port', 'food', 'transport', 'service']);
const idList = value => Array.isArray(value) && value.length > 0 && value.every(validId) && new Set(value).size === value.length;
export const chapterReceiptScene = Object.freeze(id => /^v2story\.ch0_[a-z_]+\.s03$/.test(id) ||
  ['v2story.ch1.s02', 'v2story.ch2.s02', 'v2story.ch5.s03', 'v2story.ch6.s05'].includes(id));
export const validFact = Object.freeze((kind, fact) => {
  if (!obj(fact)) return false;
  if (kind === 'job' || kind === 'job_rank') {
    if (!allowed(fact, kind === 'job' ? ['jobIds', 'anyJob', 'rank', 'players', 'chapterShift'] : ['jobIds', 'anyJob', 'rank', 'groups'])) return false;
    if (own(fact, 'chapterShift') && !['paid_shift', 'different_group', 'owned_vehicle'].includes(fact.chapterShift)) return false;
    if (['jobIds', 'anyJob', 'groups'].filter(key => own(fact, key)).length !== 1) return false;
    if (own(fact, 'jobIds') && !idList(fact.jobIds) || own(fact, 'anyJob') && fact.anyJob !== true) return false;
    if (own(fact, 'groups') && (!idList(fact.groups) || !fact.groups.every(id => factGroups.includes(id)))) return false;
    return (!(kind === 'job_rank' || own(fact, 'rank')) || factRanks.includes(fact.rank)) &&
      (!own(fact, 'players') || integer(fact.players, 1, 1000));
  }
  if (kind === 'own' || kind === 'buy') return allowed(fact, ['what']) && validId(fact.what) &&
    (kind === 'buy' || ['room', 'cart', 'stall', 'front', 'vehicle', 'rented_room', 'shop_helper'].includes(fact.what));
  if (kind === 'npc_level') return allowed(fact, ['npcId', 'level', 'count']) && factLevels.includes(fact.level) &&
    (own(fact, 'npcId') ? !own(fact, 'count') && validId(fact.npcId) : integer(fact.count, 1, 1000));
  if (kind === 'quality_streak') return allowed(fact, ['min', 'count']) && Number.isFinite(fact.min) && fact.min >= 0 && integer(fact.count, 1, 1000);
  if (kind === 'v2_bus' && fact.bus === 'v2.street_help.succeeded') return allowed(fact, ['bus', 'event']) && fact.event === 'dem_nhac';
  if (kind === 'v2_bus') return fact.bus === 'none'
    ? allowed(fact, ['bus', 'from']) && ['fish', 'ride', 'gift', 'event'].includes(fact.from)
    : allowed(fact, ['bus', 'category']) && fact.bus === 'v2.so.confirmed' && validId(fact.category);
  return false;
});
const equalFact = (a, b) => a === b || obj(a) && obj(b) && Object.keys(a).length === Object.keys(b).length &&
  Object.keys(a).every(key => own(b, key) && equalFact(a[key], b[key])) ||
  Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, i) => equalFact(value, b[i]));
export const factMatchesEvent = Object.freeze((stepFact, event) => {
  if (!validFact(event?.kind, stepFact) || !obj(event.fact) || stepFact.bus === 'none') return false;
  const observed = event.fact;
  if (['job_rank', 'own', 'npc_level', 'quality_streak'].includes(event.kind)) return equalFact(stepFact, observed);
  if (event.kind === 'job') return ['v2.legacy.jobs3.shift_paid', 'v2.shift.done'].includes(observed.bus) &&
    !(observed.bus === 'v2.shift.done' && observed.valid === false) && validId(observed.jobId) && (stepFact.anyJob === true || stepFact.jobIds.includes(observed.jobId)) &&
    (!stepFact.rank || factRanks.indexOf(observed.rank) >= factRanks.indexOf(stepFact.rank)) &&
    (!stepFact.chapterShift || observed.chapterShift === stepFact.chapterShift) &&
    (!stepFact.players || integer(observed.players, stepFact.players, 1000));
  if (event.kind === 'buy') return observed.bus === 'v2.legacy.economy.purchase' && observed.what === stepFact.what;
  if (event.kind === 'v2_bus' && stepFact.bus === 'v2.street_help.succeeded') return equalFact(stepFact, observed);
  return event.kind === 'v2_bus' && observed.bus === stepFact.bus && observed.category === stepFact.category && validId(observed.entryId);
});
function validV2(v) {
  if (!allowed(v, ['source', 'chapter', 'side', 'task', 'effects', 'pay']) || !['G13b', 'G13c'].includes(v.source)) return false;
  const scopes = ['chapter', 'side', 'task'].filter(key => own(v, key));
  if (scopes.length !== 1 || !validId(v[scopes[0]]) || (v.source === 'G13b') !== (scopes[0] === 'chapter')) return false;
  if (own(v, 'effects') && (!obj(v.effects) || Object.entries(v.effects).some(([id, effects]) => !validId(id) || !Array.isArray(effects) || effects.some(effect => {
    if (['flag', 'unlock_side', 'item'].includes(effect?.kind)) return !allowed(effect, ['kind', 'id']) || !validId(effect.id);
    if (['regular', 'helper'].includes(effect?.kind)) return !allowed(effect, ['kind', 'npc']) || !validId(effect.npc);
    return effect?.kind !== 'rel' || !allowed(effect, ['kind', 'npc', 'delta']) || !validId(effect.npc) || !integer(effect.delta);
  })))) return false;
  if (own(v, 'pay')) {
    const p = v.pay;
    if (scopes[0] !== 'task' || !allowed(p, ['payMinutes', 'rel', 'giver', 'jobId']) || !Number.isFinite(p.payMinutes) || p.payMinutes <= 0 ||
        p.payMinutes > Number.MAX_SAFE_INTEGER / 60 || !integer(p.rel) || !validId(p.giver) || own(p, 'jobId') && !validId(p.jobId)) return false;
  }
  return true;
}

function checkWhen(w, depth = 0) {
  if (!allowed(w, ['all', 'any', 'not', 'questDone', 'jobLevel', 'hourRange', 'feature', 'ageGate', 'localFlag', 'v2Gate', 'v2Origin']) || depth > 4) return false;
  const keys = Object.keys(w);
  if (keys.length !== 1) return false;
  const [key] = keys;
  const v = w[key];
  if (key === 'localFlag' || key === 'v2Gate' || key === 'v2Origin') return validId(v);
  if (key === 'all' || key === 'any') return Array.isArray(v) && v.length >= 1 && v.length <= 4 && v.every(c => checkWhen(c, depth + 1));
  if (key === 'not') return checkWhen(v, depth + 1);
  if (key === 'questDone') return validId(v);
  if (key === 'jobLevel') return obj(v) && JOB_IDS.includes(v.id) && integer(v.level, 1, 10);
  if (key === 'hourRange') return Array.isArray(v) && v.length === 2 && v.every(h => integer(h, 0, 23));
  if (key === 'feature') return FEATURE_FLAGS.includes(v);
  return integer(v, 12, 18);
}

function checkTarget(t, refs) {
  if (!allowed(t, [...TARGET_KEYS, 'radiusM'])) return false;
  const keys = TARGET_KEYS.filter(k => own(t, k));
  if (keys.length !== 1 || !Number.isFinite(t.radiusM) || t.radiusM < 2 || t.radiusM > 50) return false;
  const key = keys[0];
  const list = refs?.[`${key.slice(0, -2)}Ids`] ?? refs?.[`${key.slice(0, -2)}s`];
  return validId(t[key]) && (!Array.isArray(list) || list.includes(t[key]));
}

function checkStep(s, refs, depth = 0) {
  if (depth > 4 || !allowed(s, ['id', 'kind', 'text', 'target', 'count', 'anyOf', 'when', 'marker', 'hint', 'skippable', 'nextStepId', 'maxWaitS', 'eventId', 'event', 'waitFor', 'match', 'force', 'shot', 'dialogueId', 'fact']) || !validTourStep(s)) return false;
  if (own(s, 'fact') && !validFact(s.kind, s.fact)) return false;
  if(s.dialogueId!==undefined&&(!['talk','choice'].includes(s.kind)||!validId(s.dialogueId)))return false;
  if (own(s, 'maxWaitS') && (s.kind !== 'wait' || !integer(s.maxWaitS, 1, 180))) return false;
  if (!validId(s.id) || !STEP_KINDS.includes(s.kind) || !localized(s.text)) return false;
  if (own(s, 'target') && !checkTarget(s.target, refs)) return false;
  if (own(s, 'count') && !integer(s.count, 1, 1000)) return false;
  if (own(s, 'when') && !checkWhen(s.when)) return false;
  if (own(s, 'marker') && !validId(s.marker)) return false;
  if (own(s, 'hint') && !localized(s.hint)) return false;
  if (own(s, 'skippable') && typeof s.skippable !== 'boolean') return false;
  if (own(s, 'nextStepId') && !validId(s.nextStepId)) return false;
  if (own(s, 'anyOf') && (!Array.isArray(s.anyOf) || s.anyOf.length < 2 || s.anyOf.length > 4 || !s.anyOf.every(b => checkStep(b, refs, depth + 1)))) return false;
  return true;
}

export function validateQuest(q, refs = {}) {
  const errors = [];
  if (!allowed(q, ['id', 'version', 'kind', 'status', 'phase', 'title', 'summary', 'giver', 'requires', 'repeat', 'steps', 'rewards', 'dialogueId', 'party', 'deskFallback', 'neighborhood', 'pacing', 'calendar', 'v2'])) errors.push('unknown quest field');
  if (own(q ?? {}, 'v2') && !validV2(q.v2)) errors.push('v2');
  if (own(q ?? {}, 'deskFallback') && typeof q.deskFallback !== 'boolean') errors.push('deskFallback');
  if (own(q ?? {}, 'neighborhood') && !text(q.neighborhood)) errors.push('neighborhood');
  if (own(q ?? {}, 'pacing') && (!allowed(q.pacing, ['minMinutes', 'maxMinutes']) || !integer(q.pacing.minMinutes, 1, 60) || !integer(q.pacing.maxMinutes, q.pacing.minMinutes, 60))) errors.push('pacing');
  if (own(q ?? {}, 'calendar') && (!allowed(q.calendar, ['startAt', 'durationDays', 'dayIndex']) || !integer(q.calendar.startAt, 0, Number.MAX_SAFE_INTEGER) || own(q.calendar, 'durationDays') && !integer(q.calendar.durationDays, 1, 366) || own(q.calendar, 'dayIndex') && !integer(q.calendar.dayIndex, 0, 6))) errors.push('calendar');
  if (!validId(q?.id) || !integer(q?.version, 1, 1_000_000) || !QUEST_KINDS.includes(q?.kind) || !QUEST_STATUSES.includes(q?.status) || !PHASES.includes(q?.phase)) errors.push('identity');
  if (!localized(q?.title) || !localized(q?.summary)) errors.push('translation');
  if (!allowed(q?.giver, ['npcId', 'serviceId']) || Object.keys(q.giver).length !== 1 || !validId(Object.values(q.giver)[0]) || (q.giver.npcId && Array.isArray(refs.npcIds) && !refs.npcIds.includes(q.giver.npcId)) || (q.giver.serviceId && Array.isArray(refs.serviceIds) && !refs.serviceIds.includes(q.giver.serviceId))) errors.push('giver');
  if (!allowed(q?.requires, ['all', 'any', 'not', 'questDone', 'jobLevel', 'hourRange', 'feature', 'ageGate', 'v2Gate', 'v2Origin']) || (Object.keys(q.requires).length && !checkWhen(q.requires))) errors.push('requires');
  if (!allowed(q?.repeat, ['mode', 'cooldownS']) || !REPEAT_MODES.includes(q.repeat?.mode) || (q.repeat.mode === 'cooldown' && !integer(q.repeat.cooldownS, 1, 604800))) errors.push('repeat');
  if (!Array.isArray(q?.steps) || !q.steps.length || q.steps.length > 100 || !q.steps.every(s => checkStep(s, refs))) errors.push('steps');
  else {
    const ids = q.steps.map(s => s.id);
    if (new Set(ids).size !== ids.length || q.steps.some((s, i) => s.nextStepId && (!ids.includes(s.nextStepId) || ids.indexOf(s.nextStepId) <= i))) errors.push('step graph');
  }
  if (!allowed(q?.rewards, ['money', 'xp', 'items', 'entitlements', 'stamps']) || (own(q.rewards ?? {}, 'money') && !integer(q.rewards.money, 0, 1_500_000)) || (q.rewards?.xp && (!obj(q.rewards.xp) || Object.entries(q.rewards.xp).some(([k, x]) => !['citizen', ...JOB_IDS].includes(k) || !integer(x, 0, 10500)))) || (q.rewards?.items && (!Array.isArray(q.rewards.items) || q.rewards.items.some(x => !validId(x) || (Array.isArray(refs.itemIds) && !refs.itemIds.includes(x))))) || (q.rewards?.entitlements && (!Array.isArray(q.rewards.entitlements) || q.rewards.entitlements.some(x => !REWARD_ENTITLEMENTS.includes(x)))) || (q.rewards?.stamps && (!Array.isArray(q.rewards.stamps) || q.rewards.stamps.some(x => !PASSPORT_IDS.includes(x))))) errors.push('rewards');
  if (own(q ?? {}, 'dialogueId') && !validId(q.dialogueId)) errors.push('dialogueId');
  return { ok: errors.length === 0, errors };
}

function condition(w, state, now, depth = 0) {
  if (!checkWhen(w, depth)) return false;
  const [key] = Object.keys(w); const v = w[key];
  if (key === 'localFlag') return story2Flag(state.flags, v);
  if (key === 'v2Gate') return state.v2Gates?.[v] === true;
  if (key === 'v2Origin') return state.v2Origin === v;
  if (key === 'all') return v.every(c => condition(c, state, now, depth + 1));
  if (key === 'any') return v.some(c => condition(c, state, now, depth + 1));
  if (key === 'not') return !condition(v, state, now, depth + 1);
  if (key === 'questDone') return (state.doneQuests ?? []).includes(v);
  if (key === 'jobLevel') return (state.jobLevels?.[v.id] ?? 0) >= v.level;
  if (key === 'hourRange') { const h = now?.gameHour; return integer(h, 0, 23) && (v[0] <= v[1] ? h >= v[0] && h < v[1] : h >= v[0] || h < v[1]); }
  if (key === 'feature') return state.features?.[v] === true;
  return integer(state.age, v, 120);
}

export function eligible(q, state = {}, now = {}) {
  return validateQuest(q).ok && q.status === 'live' && calendarEligible(q.calendar, now.utcMs) && (!Object.keys(q.requires).length || condition(q.requires, state, now)) && !(q.repeat.mode === 'once' && (state.doneQuests ?? []).includes(q.id));
}

export function advance(q, progress, event, ctx = {}) {
  if (!validateQuest(q).ok || q.status !== 'live' || !calendarEligible(q.calendar, ctx.now?.utcMs) || (Object.keys(q.requires).length && !condition(q.requires, ctx.state ?? {}, ctx.now ?? {})) || !obj(progress) || progress.questId !== q.id || progress.version !== q.version || progress.status !== 'active' || !text(event?.eventId) || !integer(event?.serverAt, 0, Number.MAX_SAFE_INTEGER)) return { progress, events: [] };
  const seen = Array.isArray(progress.eventIds) ? progress.eventIds : [];
  if (seen.includes(event.eventId)) return { progress, events: [] };
  const i = q.steps.findIndex(s => s.id === progress.stepId);
  if (i < 0) return { progress, events: [] };
  const step = q.steps[i];
  if (step.when && !condition(step.when, ctx.state ?? {}, ctx.now ?? {})) return { progress, events: [] };
  const matches = s => event.kind === s.kind && (!s.target || Object.entries(s.target).every(([k, v]) => k === 'radiusM' || event.target?.[k] === v)) &&
    (!own(step, 'fact') || factMatchesEvent(step.fact, event)) && (!own(s, 'fact') || factMatchesEvent(s.fact, event));
  if (!(step.anyOf ? step.anyOf.some(matches) : matches(step))) return { progress, events: [] };
  const key = step.id;
  const n = Math.min((progress.counters?.[key] ?? 0) + 1, 1000);
  const done = n >= (step.count ?? 1);
  const next = done ? q.steps[i + 1]?.id ?? null : step.id;
  const updated = { ...progress, ...(done ? { choices: { ...progress.choices, stepStartedAt: event.serverAt } } : {}), counters: { ...progress.counters, [key]: n }, eventIds: [...seen, event.eventId], stepId: next, status: next ? 'active' : 'done', updatedAt: event.serverAt };
  return { progress: updated, events: done ? [{ type: next ? 'stepDone' : 'questDone', stepId: key }] : [] };
}

export function chooseDialogue(dialogue, nodeId, optionId, ctx = {}) {
  if (!obj(dialogue) || !Array.isArray(dialogue.nodes) || !validId(nodeId) || !validId(optionId)) return null;
  const node = dialogue.nodes.find(n => n.id === nodeId);
  const option = node?.options?.find(o => o.id === optionId);
  if (!option || (option.condition && !condition(option.condition, ctx.state ?? {}, ctx.now ?? {}))) return null;
  const effect = option.effect;
  if (effect && (!allowed(effect, ['type', 'value']) || !['advanceStep', 'setLocalFlag', 'openCodex'].includes(effect.type) || (effect.value && !validId(effect.value)))) return null;
  const next = option.next ?? null;
  if (next !== null && !dialogue.nodes.some(n => n.id === next)) return null;
  return { next, effect: effect ?? null, optionId };
}

export function dialogueNodeAllowed(node, state = {}, now = {}) {
  return !node?.when || condition(node.when, state, now);
}


export { PASSPORT_IDS, NPC_IDS, JOB_IDS, STARTER_ITEMS };
