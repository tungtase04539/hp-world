// Server boundary for Đợt 3. Only observe() accepts facts, from the validated game pipeline.
// HTTP and WS both call command(); neither can submit a completion, wage or position.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { advance, eligible, validateQuest, chooseDialogue, tutorialTransition, TUTORIAL_STEPS } from '../../../js/shared/quest3.js';
import { PASSPORT_IDS, stampFromEvidence } from '../../../js/passport3.js';
import { createQuest3Store } from './quest3_store.js';

const FILES = ['main', 'side', 'daily', 'weekly', 'jobs', 'season', 'collections', 'tutorial', 'dialogues', 'npcs', 'passport', 'balance'];
const ID = /^[a-z0-9_.]{1,96}$/;
const KEY = /^[a-zA-Z0-9_.:-]{1,160}$/;
const own = (v, keys) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every(k => keys.includes(k));
const int = (v, hi = 1e9) => Number.isSafeInteger(v) && v >= 0 && v <= hi;
const fail = (code, status = 400, extra) => { const e = new Error(code); Object.assign(e, { code, status, extra }); throw e; };
const copy = v => structuredClone(v);
const frozen = v => { if (v && typeof v === 'object') { Object.values(v).forEach(frozen); Object.freeze(v); } return v; };
const distance = (a, b) => a && b && Number.isFinite(a.x) && Number.isFinite(a.z) && Number.isFinite(b.x) && Number.isFinite(b.z) ? Math.hypot(a.x - b.x, a.z - b.z) : Infinity;
const TARGETS = ['landmarkId', 'npcId', 'zoneId', 'serviceId'];
const KINDS = Object.freeze({ enter_zone: 'goto', talk_npc: 'talk', deliver: 'deliver', collect: 'collect', ride_checkpoint: 'ride', photo_pose: 'photo', time_of_day: 'wait', interact_service: 'interact', consume: 'consume', emote: 'emote', sit: 'sit', job_done: 'job', choice: 'choice', quiz: 'quiz' });

export async function loadQuest3Content(dir = new URL('../../../content/dot3q/', import.meta.url)) {
  return Object.fromEntries(await Promise.all(FILES.map(async name => [name, JSON.parse(await readFile(new URL(`${name}.json`, dir), 'utf8'))])));
}

// Calendar cycles use server UTC milliseconds, shifted to Vietnam. Weekly reset is Monday 00:00.
export function questCycle(q, now) {
  const day = new Date(now + 7 * 3600000);
  if (q.repeat.mode === 'daily') return day.toISOString().slice(0, 10);
  if (q.repeat.mode === 'weekly') { day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7); return `week:${day.toISOString().slice(0, 10)}`; }
  if (q.repeat.mode === 'cooldown') return `cooldown:${Math.floor(now / Math.max(1000, (q.repeat.cooldownS ?? 86400) * 1000))}`;
  return 'once';
}

export function validateQuestIntent(b) {
  if (!own(b, ['reqId', 'kind', 'targetId', 'optionId', 'sessionRevision']) || !int(b.reqId, 65535) || !int(b.sessionRevision) || typeof b.targetId !== 'string' || !KEY.test(b.targetId)) return false;
  return ['start', 'claim', 'skip', 'skipAll', 'talk', 'photo', 'read', 'choice', 'tutorial'].includes(b.kind) && (b.optionId === undefined || typeof b.optionId === 'string' && ID.test(b.optionId));
}

function onboardingState(row) {
  return row ? { step: row.finished ? null : `T${row.step}`, skipped: TUTORIAL_STEPS.filter((_, i) => row.skipped & (1 << i)).map(t => t.id), finished: row.finished, starterGranted: !!row.starter_granted_at, appearancePending: row.appearance_pending } : { step: 'T0', skipped: [], finished: false, starterGranted: false, appearancePending: true };
}

export function createQuest3Engine({ store, db, content, config = {}, now = Date.now, resolveTarget = () => null, staging = false } = {}) {
  if (!store || !content) throw new TypeError('quest3_dependencies');
  let current;
  const archive = new Map(), queues = new Map(), rates = new Map(), replies = new Map();
  const enabled = () => config.enabled === true;
  function reload(next) {
    const data = copy(next), quests = [];
    for (const name of FILES) for (const q of data[name]?.quests ?? []) {
      if (!validateQuest(q).ok) throw new TypeError(`invalid_quest:${q.id}`);
      if (q.steps.reduce((n, s) => n + (s.count ?? 1), 0) > 512) throw new TypeError(`event_budget:${q.id}`);
      if (q.status === 'live' || staging && q.status === 'reviewed') quests.push(frozen({ ...q, status: 'live' }));
    }
    const ids = new Set();
    for (const q of quests) {
      if (ids.has(q.id)) throw new TypeError(`duplicate_quest:${q.id}`);
      ids.add(q.id);
      const key = `${q.id}:${q.version}`, previous = archive.get(key);
      if (previous && JSON.stringify(previous) !== JSON.stringify(q)) throw new TypeError(`version_reused:${key}`);
    }
    for (const q of quests) archive.set(`${q.id}:${q.version}`, q);
    current = frozen({ data, quests, version: createHash('sha256').update(JSON.stringify(data)).digest('hex') });
    return current.version;
  }
  reload(content);
  function guard(ctx) {
    if (!enabled()) fail('unsupported', 404);
    if (!ctx || ctx.canPlay !== true || ctx.age === 'u12' || typeof ctx.age === 'number' && ctx.age < 12 || ctx.dailyLimitReached === true) fail('not_eligible', 403);
    if (!Number.isFinite(ctx.gameHour) || ctx.gameHour < 0 || ctx.gameHour >= 24) fail('service_unavailable', 503);
  }
  function serial(account, fn) {
    const prev = queues.get(account) ?? Promise.resolve();
    const work = prev.catch(() => {}).then(fn);
    queues.set(account, work);
    return work.finally(() => { if (queues.get(account) === work) queues.delete(account); });
  }
  function rate(account) {
    const t = now();
    let r = rates.get(account);
    if (!r || t - r.at >= 1000) { r = { at: t, n: 0 }; rates.set(account, r); }
    if (++r.n > (config.intentRate ?? 10)) fail('rate_limited', 429);
    if (rates.size > 10000) for (const [k, v] of rates) if (t - v.at > 1000) rates.delete(k);
  }
  async function snapshot(account) {
    if (!db) {
      const s = await store.getState(account);
      return { ...s, revision: s.progress.reduce((n, p) => n + Number(p.revision), 0) + Number(s.onboarding?.revision ?? 0) + s.stamps.length + Number(s.wallet?.balance_version ?? 0), catalogVersion: current.version };
    }
    // All D3 stores lock the account before mutating. Read under that same lock so
    // a snapshot can never pair old rows with a newer revision, even across workers.
    return db.tx(async tx => {
      await tx.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [account]);
      const s = await createQuest3Store({ ...tx, tx: fn => fn(tx) }).getState(account);
      s.progress = (await tx.query(`SELECT quest_id AS "questId",cycle,quest_version AS version,status,step_id AS "stepId",counters,choices,event_ids AS "eventIds",revision,updated_at AS "updatedAt",claimed_at AS "claimedAt"
        FROM quest_progress WHERE account_id=$1 ORDER BY (status='active') DESC,updated_at DESC LIMIT 100`, [account])).rows;
      const history = (await tx.query(`SELECT quest_id,status,updated_at,choices->'definition'->'rewards'->'xp'->>'citizen' AS xp FROM quest_progress WHERE account_id=$1 AND status IN ('done','claimed')`, [account])).rows;
      s.completedQuests = [...new Set(history.map(p => p.quest_id))];
      s.citizenXp = history.filter(p => p.status === 'claimed').reduce((n, p) => n + (Number(p.xp) || 0), 0);
      s.cooldowns = Object.fromEntries(history.map(p => [p.quest_id, new Date(p.updated_at).getTime()]).sort((a, b) => a[1] - b[1]));
      const row = await tx.one(`SELECT (COALESCE((SELECT SUM(revision) FROM quest_progress WHERE account_id=$1),0)
        + COALESCE((SELECT revision FROM onboarding WHERE account_id=$1),0)
        + (SELECT COUNT(*) FROM passport_stamps WHERE account_id=$1)
        + COALESCE((SELECT MAX(balance_version) FROM wallet_ledger WHERE account_id=$1),0)) AS revision`, [account]);
      return { ...s, revision: Number(row.revision), catalogVersion: current.version };
    });
  }
  const find = p => p.choices?.definition ?? archive.get(`${p.questId}:${p.version}`);
  const stateOf = (s, ctx) => ({ doneQuests: s.completedQuests ?? s.progress.filter(p => ['done', 'claimed'].includes(p.status)).map(p => p.questId), jobLevels: Object.fromEntries(s.jobs.map(j => [j.job_id, j.level])), age: ctx.age, features: ctx.features ?? {} });
  function cycleProgress(s, q) { return s.progress.find(p => p.questId === q.id && p.cycle === questCycle(q, now())); }
  function targetPoint(target, ctx) { return resolveTarget(target, ctx); }
  function near(target, ctx, radius) {
    const point = targetPoint(target, ctx);
    if (!point || point.reachable !== true || distance(ctx.position, point) > radius) fail('not_eligible', 403);
    return point;
  }
  function npcOpen(target, ctx) {
    if (!target?.npcId) return;
    const npc = current.data.npcs?.npcs.find(n => n.id === target.npcId);
    if (!npc) fail('not_eligible', 403);
    const h = ctx.gameHour, ranges = npc.hourRanges ?? [npc.hours];
    if (ranges.some(([a, b]) => a < b ? h >= a && h < b : h >= a || h < b)) return;
    const starts = ranges.map(([a]) => a).sort((a, b) => a - b);
    fail('npc_closed', 403, { nextOpen: starts.find(a => a > h) ?? starts[0] + 24, fallback: npc.afterHours });
  }
  function normalized(event, ctx) {
    if (!event || typeof event.eventId !== 'string' || !KEY.test(event.eventId) || !KINDS[event.kind] || !int(event.serverAt, Number.MAX_SAFE_INTEGER) || event.serverAt > now() || event.serverAt < now() - 30000 || event.teleport || event.corrected) fail('bad_request');
    const kind = KINDS[event.kind], target = event.target;
    if (target) {
      if (!own(target, [...TARGETS, 'radiusM']) || TARGETS.filter(k => target[k]).length !== 1) fail('bad_request');
      near(target, ctx, kind === 'talk' ? 4 : kind === 'photo' ? 30 : 50);
      npcOpen(target, ctx);
    } else if (!['emote', 'wait', 'job', 'quiz'].includes(kind)) fail('not_eligible', 403);
    if (kind === 'goto' && (!Number.isFinite(event.dwellMs) || event.dwellMs < 1000)) fail('not_eligible', 403);
    if (kind === 'photo' && (!Number.isFinite(ctx.cameraYaw) || !target)) fail('not_eligible', 403);
    if (kind === 'photo') {
      const p = near(target, ctx, 30), yaw = Math.atan2(p.x - ctx.position.x, p.z - ctx.position.z);
      if (Math.abs(Math.atan2(Math.sin(ctx.cameraYaw - yaw), Math.cos(ctx.cameraYaw - yaw))) > 35 * Math.PI / 180) fail('not_eligible', 403);
    }
    if (kind === 'deliver') {
      const order = ctx.orders?.find(o => o.id === event.orderId && o.accountId === event.accountId && o.status === 'carried');
      if (!order || !Number.isFinite(order.routeDistance) || order.routeDistance < 0 || !Number.isFinite(order.acceptedAt) || event.serverAt - order.acceptedAt < order.routeDistance / 17.6 * 1000 || TARGETS.some(k => target?.[k] !== order.target?.[k])) fail('not_eligible', 403);
    }
    if (kind === 'ride' && (ctx.vehicle !== event.vehicle || !int(event.checkpointIndex, 32) || event.checkpointIndex !== ctx.nextCheckpoint)) fail('not_eligible', 403);
    if (kind === 'collect' && (!KEY.test(event.pickupId ?? '') || ctx.pickups?.[event.pickupId] !== true)) fail('not_eligible', 403);
    if (['consume', 'job', 'sit', 'quiz'].includes(kind) && event.verified !== true) fail('not_eligible', 403);
    return { eventId: event.eventId, serverAt: event.serverAt, kind, target };
  }
  async function apply(account, event, ctx, s) {
    if (event.accountId !== account) fail('not_eligible', 403);
    const e = normalized(event, ctx);
    if (e.target?.landmarkId && (event.kind === 'photo_pose' || event.kind === 'interact_service' && event.readBoard === true)) {
      const playLandmarks = PASSPORT_IDS.map(id => { const point = resolveTarget({ landmarkId: id }, ctx); return { id, ...point, reachable: point?.reachable === true && point?.playable !== false }; });
      const stamps = s.stamps.map(r => r.landmark_id);
      const next = stampFromEvidence(stamps, { landmarkId: e.target.landmarkId, kind: event.kind === 'photo_pose' ? 'photo_pose' : 'board_read', yaw: ctx.cameraYaw },
        { playLandmarks, position: ctx.position, now: event.serverAt, enteredAt: event.enteredAt, corrected: event.corrected, teleported: event.teleport });
      if (next.length > stamps.length) await store.addStamp(account, e.target.landmarkId);
    }
    for (const p of s.progress.filter(p => p.status === 'active' && !event.tutorialStep)) {
      const q = find(p);
      if (!q) fail('service_unavailable', 503); // Missing historical content must never silently upgrade an active quest.
      const step = q.steps.find(t => t.id === p.stepId);
      if (event.serverAt < (p.choices?.startedAt ?? 0)) continue;
      const matches = step.anyOf ?? [step];
      const branch = matches.find(t => t.kind === e.kind && (!t.target || TARGETS.every(k => !t.target[k] || t.target[k] === e.target?.[k])));
      if (!branch) continue;
      if (branch.when && !eligible({ ...q, requires: branch.when }, stateOf(s, ctx), { gameHour: Math.floor(ctx.gameHour) })) continue;
      if (db && await db.one('SELECT 1 FROM quest_progress WHERE account_id=$1 AND quest_id=$2 AND cycle<>$3 AND event_ids ? $4 LIMIT 1', [account, p.questId, p.cycle, e.eventId])) continue;
      if (branch.target) near(branch.target, ctx, Math.min(e.kind === 'talk' ? 4 : e.kind === 'photo' ? 30 : 50, branch.target.radiusM));
      if (e.kind === 'collect' && (p.choices?.pickups ?? []).includes(event.pickupId)) continue;
      const result = advance(q, p, e, { state: stateOf(s, ctx), now: { gameHour: Math.floor(ctx.gameHour) } });
      if (result.progress === p) continue;
      if (result.progress.eventIds.length > 512) fail('not_eligible', 403);
      if (e.kind === 'collect') result.progress.choices = { ...result.progress.choices, pickups: [...(p.choices?.pickups ?? []), event.pickupId] };
      if (result.events.length && step.nextStepId) result.progress = { ...result.progress, status: 'active', stepId: step.nextStepId };
      await store.saveProgress(account, result.progress, { cycle: p.cycle, expectedRevision: Number(p.revision) });
    }
    // Tutorial completion facts come only from a server adapter that verified all signals for this step.
    const tutorial = onboardingState(s.onboarding);
    if (event.tutorialStep === tutorial.step && event.tutorialVerified === true) {
      const transition = tutorialTransition(tutorial, { type: 'complete', stepId: tutorial.step, eventId: e.eventId });
      await store.saveOnboarding(account, transition.state, { expectedRevision: Number(s.onboarding?.revision ?? 0) });
    }
    return snapshot(account);
  }
  async function command(account, intent, ctx) {
    guard(ctx);
    if (!validateQuestIntent(intent)) fail('bad_request');
    rate(account);
    return serial(account, async () => {
      const receipt = `${account}:${ctx.sessionId ?? 'http'}:${intent.sessionRevision}:${intent.reqId}`, fingerprint = JSON.stringify(intent);
      const previous = replies.get(receipt);
      if (previous) { if (previous.fingerprint !== fingerprint) fail('bad_request'); return copy(previous.value); }
      const finish = async () => {
        const value = await snapshot(account);
        replies.set(receipt, { fingerprint, value: copy(value) });
        if (replies.size > 1000) replies.delete(replies.keys().next().value);
        return value;
      };
      const s = await snapshot(account);
      if (intent.sessionRevision !== s.revision) fail('stale_revision', 409, { revision: s.revision });
      if (intent.kind === 'skip' && !/^T\d+$/.test(intent.targetId)) {
        const p = s.progress.find(p => p.questId === intent.targetId && p.status === 'active');
        if (!p || !['daily', 'weekly'].includes(find(p)?.kind)) fail('not_eligible', 403);
        await store.saveProgress(account, { ...p, status: 'skipped' }, { cycle: p.cycle, expectedRevision: Number(p.revision) });
        return finish();
      }
      if (intent.kind === 'skipAll' || intent.kind === 'skip') {
        const t = onboardingState(s.onboarding);
        if (intent.kind === 'skip' && intent.targetId !== t.step || intent.kind === 'skipAll' && intent.targetId !== 'tutorial') fail('bad_request');
        const result = tutorialTransition(t, { type: intent.kind, stepId: intent.targetId });
        if (result.state !== t) await store.saveOnboarding(account, result.state, { expectedRevision: Number(s.onboarding?.revision ?? 0) });
        return finish();
      }
      if (intent.kind === 'start') {
        const q = current.quests.find(q => q.id === intent.targetId);
        if (!q || !eligible(q, stateOf(s, ctx), { gameHour: Math.floor(ctx.gameHour) })) fail('not_eligible', 403);
        if (cycleProgress(s, q)) fail('not_eligible', 403);
        if (s.progress.some(p => p.questId === q.id && p.status === 'active')) fail('not_eligible', 403);
        if (q.repeat.mode === 'cooldown' && now() - (s.cooldowns?.[q.id] ?? -Infinity) < q.repeat.cooldownS * 1000) fail('not_eligible', 403);
        if (s.progress.filter(p => p.status === 'active').length >= 100) fail('not_eligible', 403);
        const cap = q.kind === 'daily' ? config.dailyCount ?? 3 : q.kind === 'weekly' ? config.weeklyCount ?? 2 : 100;
        if (s.progress.filter(p => p.status === 'active' && find(p)?.kind === q.kind).length >= cap) fail('not_eligible', 403);
        if (q.giver) { near(q.giver, ctx, 4); npcOpen(q.giver, ctx); }
        await store.saveProgress(account, { questId: q.id, version: q.version, status: 'active', stepId: q.steps[0].id, counters: {}, choices: { definition: q, startedAt: now() }, eventIds: [] }, { cycle: questCycle(q, now()) });
        return finish();
      }
      if (intent.kind === 'claim') {
        const p = s.progress.find(p => p.questId === intent.targetId && p.status === 'done');
        const q = p && find(p);
        if (!q) fail('not_eligible', 403);
        // Rewards are read from the pinned server definition, never from intent fields.
        if (q.rewards.items?.length || Object.keys(q.rewards.xp ?? {}).some(k => k !== 'citizen')) fail('service_unavailable', 503);
        const rewards = Object.fromEntries(Object.entries(q.rewards).filter(([k]) => ['money', 'entitlements', 'stamps'].includes(k)));
        await store.claimQuest(account, q.id, { cycle: p.cycle, expectedRevision: Number(p.revision), rewards });
        return finish();
      }
      // Action intents must be resolved by the trusted game service, which owns objects/camera/dialogue state.
      // It returns an actual server event; a missing adapter leaves play available but refuses progression.
      if (typeof ctx.perform !== 'function') fail('service_unavailable', 503);
      if (intent.kind === 'choice') {
        const p = s.progress.find(p => p.questId === intent.targetId && p.status === 'active'), q = p && find(p);
        const d = current.data.dialogues?.dialogues.find(d => d.id === q?.dialogueId);
        if (!d || !chooseDialogue(d, ctx.dialogueNode, intent.optionId, { state: stateOf(s, ctx), now: { gameHour: Math.floor(ctx.gameHour) } })) fail('not_eligible', 403);
      }
      const event = await ctx.perform(intent, onboardingState(s.onboarding));
      if (!event) fail('not_eligible', 403);
      if (event.tutorialPending === true) return finish();
      await apply(account, event, ctx, s);
      return finish();
    });
  }
  return Object.freeze({
    command, reload,
    async state(account, ctx) { guard(ctx); await store.enterOnboarding?.(account); return snapshot(account); },
    observe(account, event, ctx) { guard(ctx); return serial(account, async () => apply(account, event, ctx, await snapshot(account))); },
    async catalog(account, ctx, version) {
      guard(ctx);
      if (version && version !== current.version) fail('not_eligible', 403);
      const s = await snapshot(account), active = new Set(s.progress.filter(p => p.status === 'active').map(p => `${p.questId}:${p.version}`));
      const definitions = new Map([...archive.values(), ...s.progress.filter(p => p.status === 'active').map(find)].filter(Boolean).map(q => [`${q.id}:${q.version}`, q]));
      const quests = [...definitions.values()].filter(q => active.has(`${q.id}:${q.version}`) || current.quests.some(c => c.id === q.id && c.version === q.version) && eligible(q, stateOf(s, ctx), { gameHour: Math.floor(ctx.gameHour) }) && distance(ctx.position, targetPoint(q.giver, ctx)) <= 50);
      const result = { version: current.version, quests: copy(quests), tutorial: copy(current.data.tutorial?.steps ?? []) };
      return { ...result, etag: `"${createHash('sha256').update(JSON.stringify(result)).digest('hex')}"` };
    },
  });
}
