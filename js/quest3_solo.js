import { advance, chapterReceiptScene, eligible, validateQuest, REWARD_ENTITLEMENTS } from './shared/quest3.js';
import { STARTER_ITEMS } from './shared/quest3_catalog.js';
import { jobLevel } from './shared/jobs3.js';
import { createTutorialSolo } from './quest3_solo_tutorial.js';
import { storyIntent, pinStoryDialogues } from './shared/story3.js';
import { story2Flags } from './shared/story2.js';
import { hasStoryDeskNotes } from './shared/content4.js';
export { SOLO_SAVE_KEY, SOLO_ONBOARDING_KEY, SOLO_JOBS_KEY } from './quest3_solo_tutorial.js';
const questCycle = (q, time) => {
  const day = new Date(time + 7 * 3600000);
  if (q.repeat.mode === 'daily') return day.toISOString().slice(0, 10);
  if (q.repeat.mode === 'weekly') { day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7); return `week:${day.toISOString().slice(0, 10)}`; }
  if (q.repeat.mode === 'cooldown') return `cooldown:${Math.floor(time / ((q.repeat.cooldownS ?? 86400) * 1000))}`;
  return 'once';
};
// Recognise the additive G18a keys without importing its opt-in module graph.
const v2Condition = value => value && typeof value === 'object' && (Object.hasOwn(value, 'v2Gate') || Object.hasOwn(value, 'v2Origin') || Object.values(value).some(v2Condition));
const v2Quest = q => !!q?.v2 || v2Condition(q?.requires) || q?.steps?.some(s => Object.hasOwn(s, 'fact') || v2Condition(s.when) || s.anyOf?.some(b => Object.hasOwn(b, 'fact') || v2Condition(b.when)));
const needsChapterOwner = q => q?.v2?.source === 'G13b' && (chapterReceiptScene(q.id) || q.steps.some(s => s.fact?.chapterShift));
export function createQuestMethods({ getState, save, now, getV2 = () => null }) {
  const positionCheckpoint = ctx => Number.isFinite(ctx.position?.x) && Number.isFinite(ctx.position?.z)
    ? { storyPosition: { x: ctx.position.x, z: ctx.position.z } } : {};
  const keyOf = q => `${q.id}:${questCycle(q, now())}`;
  const keyFor = (q, status) => Object.entries(getState().quests).find(([, p]) => p.questId === q.id && p.version === q.version && p.status === status)?.[0];
  const doneQuests = () => [...new Set(Object.values(getState().quests).filter(p =>
    ['done', 'claimed'].includes(p.status) && !providerFor(p.choices?.definition ?? {})?.pendingChapterClaim?.(p)).map(p => p.questId))];
  const providerFor = q => v2Quest(q) ? getV2() : null;
  const pinnedDefinition = (p, q) => providerFor(q)?.chapterDefinition?.(p.choices?.definition ?? q) ?? p.choices?.definition ?? q;
  const withV2 = (q, state) => {
    const extra = providerFor(q)?.v2State();
    return extra ? { ...state, ...extra, flags: { ...state.flags, ...extra.flags } } : state;
  };
  return {
    startQuest(q, ctx = {}) {
      if (!validateQuest(q).ok || !eligible(q, withV2(q, { doneQuests: doneQuests(), jobLevels: Object.fromEntries(Object.entries(getState().jobs).map(([id, j]) => [id, j.level])), age: ctx.age ?? 18, features: ctx.features ?? {} }), { gameHour: ctx.gameHour ?? 10, utcMs: now() })) return { ok: false, reason: 'not_eligible', state: getState() };
      if (providerFor(q) && q.v2?.task && Object.values(getState().quests).filter(p => p.status === 'active' && p.choices?.definition?.kind === 'daily').length >= 3) return { ok: false, reason: 'daily_limit', state: getState() };
      const key = keyOf(q);
      const pinned=q.steps.some(s=>s.dialogueId||s.anyOf?.some(b=>b.dialogueId))?{dialogueDefinitions:pinStoryDialogues(q,ctx.dialogues)}:{};
      if (getState().quests[key] || keyFor(q, 'active')) return { ok: false, reason: 'already_started', state: getState() };
      const progress = { questId: q.id, version: q.version, cycle: questCycle(q, now()), status: 'active', stepId: q.steps[0].id,
        counters: {}, choices: { definition: structuredClone(q), startedAt: now(), stepStartedAt: now(), ...pinned, ...(ctx.dialogues?.find(d => d.id === q.dialogueId) ? { dialogueDefinition: structuredClone(ctx.dialogues.find(d => d.id === q.dialogueId)) } : {}) }, eventIds: [], updatedAt: now(), claimedAt: null };
      return save({ ...getState(), ...positionCheckpoint(ctx), quests: { ...getState().quests, [key]: progress } });
    },
    performStory(q, intent, ctx = {}) {
      const key = keyFor(q, 'active'), progress = key && getState().quests[key];
      if (!progress) return { ok: false, reason: 'not_started', state: getState() };
      const definition = pinnedDefinition(progress, q), step = definition.steps.find(s => s.id === progress.stepId);
      const provider = providerFor(definition);
      if ((needsChapterOwner(definition) && !provider?.chapterStep) || provider?.chapterStep?.(definition, step?.id)) {
        return { ok: false, reason: 'unverified', state: getState() };
      }
      const context = { state: withV2(definition, { age: ctx.age ?? 18, doneQuests: doneQuests(), flags: story2Flags(Object.values(getState().quests)), features: ctx.features ?? {} }), now: { gameHour: ctx.gameHour ?? 10, utcMs: now() }, serverAt: now() };
      const action = storyIntent(definition, providerFor(definition)?.storyProgress(progress, intent) ?? progress, intent, ctx.dialogues, context);
      if (!action || !ctx.presence?.verify(ctx.position, action.target, !action.dialogueOnly && ['collect', 'deliver', 'photo', 'wait', 'goto'].includes(action.kind))) return { ok: false, reason: 'location_or_dwell', state: getState() };
      if (action.target?.npcId && (action.dialogueOnly || ['talk', 'choice'].includes(action.kind)) && ctx.npcOpen?.(action.target.npcId) !== true && !hasStoryDeskNotes(definition)) return { ok: false, reason: 'npc_closed', state: getState() };
      if (action.kind === 'deliver') {
        const carried = progress.choices?.carried, from = ctx.resolveTarget?.(carried?.from), to = ctx.resolveTarget?.(action.target);
        if (!from || !to || now() - carried.at < Math.hypot(from.x - to.x, from.z - to.z) / 17.6 * 1000) return { ok: false, reason: 'not_carried', state: getState() };
      }
      let next = { ...progress, choices: action.choices, updatedAt: now() };
      if (!action.dialogueOnly) {
        const effectiveStep = { ...step, kind: action.kind };
        delete effectiveStep.anyOf;
        if (action.branch.target) effectiveStep.target = action.branch.target; else delete effectiveStep.target;
        if (step.kind === 'wait' && (action.skipWait && step.skippable === true || action.boundedWait && action.branch === step)) delete effectiveStep.when;
        const effective = { ...definition, steps: definition.steps.map(s => s === step ? effectiveStep : s) };
        const event = { kind: action.kind, target: action.target, serverAt: now(), eventId: `story:${definition.id}:${step.id}:${progress.eventIds.length}` };
        const result = advance(effective, next, event, context);
        if (result.progress === next) return { ok: false, reason: 'wait_until_hour', state: getState() };
        next = result.progress;
        if (result.events.length && step.nextStepId) next = { ...next, status: 'active', stepId: step.nextStepId };
        next.choices = { ...next.choices, stepStartedAt: now(), lastAction: { kind: action.kind, photoFallback: action.photoFallback === true, skippedWait: action.skipWait === true } };
      }
      return save({ ...getState(), ...positionCheckpoint(ctx), quests: { ...getState().quests, [key]: next } });
    },
    observeQuest(q, event, ctx = {}) {
      if (event?.verified !== true || !validateQuest(q).ok) return { ok: false, reason: 'unverified', state: getState() };
      const key = keyFor(q, 'active'), progress = key && getState().quests[key];
      if (!progress) return { ok: false, reason: 'not_started', state: getState() };
      const definition = pinnedDefinition(progress, q);
      const step = definition.steps.find(s => s.id === progress.stepId);
      const provider = providerFor(definition);
      if (needsChapterOwner(definition) && !provider?.chapterStep) return {ok: false, reason: 'unverified', state: getState()};
      const protectedStep = provider?.chapterStep?.(definition, step?.id);
      if (protectedStep) {
        const proof = provider.chapterEvent?.(progress, step);
        if (!proof || proof.eventId !== event.eventId) return {ok: false, reason: 'unverified', state: getState()};
        event = proof;
      }
      const result = advance(definition, progress, event, { state: withV2(definition, { age: ctx.age ?? 18, doneQuests: doneQuests(), features: ctx.features ?? {} }), now: { gameHour: ctx.gameHour ?? 10, utcMs: now() } });
      if (result.progress === progress) return { ok: true, state: getState(), events: [] };
      const next = protectedStep ? provider.withChapterReceipt?.(result.progress, event) ?? result.progress : result.progress;
      const saved = save({ ...getState(), quests: { ...getState().quests, [key]: next } });
      return { ...saved, events: saved.ok ? result.events : [] };
    },
    claimQuest(q) {
      if (!validateQuest(q).ok) return { ok: false, reason: 'bad_quest', state: getState() };
      const key = keyFor(q, 'done'), progress = key && getState().quests[key];
      if (!progress || progress.version !== q.version || progress.status !== 'done' || providerFor(q)?.pendingChapterClaim?.(progress)) return { ok: false, reason: 'not_eligible', state: getState() };
      const definition = pinnedDefinition(progress, q);
      const provider = providerFor(definition);
      if (needsChapterOwner(definition) && !provider?.pendingChapterClaim) return {ok: false, reason: 'not_eligible', state: getState()};
      const rewards = progress.choices?.definition?.rewards ?? q.rewards;
      if (rewards.items?.length || rewards.stamps?.length) return { ok: false, reason: 'service_unavailable', state: getState() };
      const money = provider ? provider.claimMoney(definition) : rewards.money ?? 0;
      if (!Number.isSafeInteger(money) || getState().wallet + money > 2_000_000_000) return { ok: false, reason: 'wallet_limit', state: getState() };
      const jobs = { ...getState().jobs };
      for (const [id, xp] of Object.entries(rewards.xp ?? {})) if (id !== 'citizen' && Number.isSafeInteger(xp)) {
        const total = Math.min(1_000_000_000, (jobs[id]?.xp ?? 0) + xp);
        jobs[id] = { xp: total, level: jobLevel(total) };
      }
      return save({ ...getState(), ...(provider?.claimChanges(definition, progress, money) ?? {}), wallet: getState().wallet + money, jobs, citizenXp: (getState().citizenXp ?? 0) + (rewards.xp?.citizen ?? 0),
        entitlements: [...new Set([...getState().entitlements, ...(q.id === 'story.1.3' && q.version >= 30 ? STARTER_ITEMS : []), ...(rewards.entitlements ?? []).filter(id => REWARD_ENTITLEMENTS.includes(id))])],
        onboarding: q.id === 'story.1.3' && q.version >= 30 ? { ...getState().onboarding, step: null, finished: true, starterGranted: true } : getState().onboarding,
        passport: getState().passport,
        quests: { ...getState().quests, [key]: { ...progress, status: 'claimed', claimedAt: now() } } });
    },
  };
}
export function createQuest3Solo(options = {}) { return Object.freeze(createTutorialSolo({ ...options, questFactory: createQuestMethods })); }
