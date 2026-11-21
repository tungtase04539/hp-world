// Server boundary for Đợt 3. Only observe() accepts facts, from the validated game pipeline.
// HTTP and WS both call command(); neither can submit a completion, wage or position.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { advance, chapterReceiptScene, eligible, validateQuest, chooseDialogue, tutorialTransition, TUTORIAL_STEPS } from '../../../js/shared/quest3.js';
import { PASSPORT_IDS, stampFromEvidence } from '../../../js/passport3.js';
import { createQuest3Store } from './quest3_store.js';
import { storyIntent, pinStoryDialogues } from '../../../js/shared/story3.js';
import { TOUR_STEP_KINDS, storyStartTarget } from '../../../js/shared/tour_steps.js';
import { story2Flags, story2ScenePoint } from '../../../js/shared/story2.js';
import { hasStoryDeskNotes } from '../../../js/shared/content4.js';
import { tourSceneAnchor } from '../../../js/shared/tour_anchors.js';
import { readStoryFacts, loadOriginTables } from './origin.js';
import { chapterGates, taskPay } from '../../../js/shared/v2/story/gates.js';
import {chapterDefinition, chapterStep, firstMeal, helperForOption, chapterZones, legacyReceiptStep, pendingChapterClaim, withChapterReceipt} from '../../../js/shared/v2/story/chapter_facts.js';
import {readChapterEvents} from './v2/story_facts.js';
import zonesExt from '../../../content/v2/zones_ext.json' with {type: 'json'};
import { vnDay } from '../../../js/shared/v2/clock.js';
import { setV2StoryFlag, v2StoryFlags } from '../../../js/shared/v2/story/flags.js';
import { validateBusEvent } from '../../../js/shared/v2/bus_events.js';
import { v2bus } from './v2/bus.js';
import { drainNpcCompletions } from './v2/npc_completions.js';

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
const KINDS = Object.freeze({ enter_zone: 'goto', talk_npc: 'talk', deliver: 'deliver', collect: 'collect', ride_checkpoint: 'ride', photo_pose: 'photo', time_of_day: 'wait', interact_service: 'interact', consume: 'consume', emote: 'emote', sit: 'sit', job_done: 'job', choice: 'choice', quiz: 'quiz', job_rank: 'job_rank', own: 'own', buy: 'buy', npc_level: 'npc_level', quality_streak: 'quality_streak', v2_bus: 'v2_bus' });
const V2_FACT_KINDS = Object.freeze(['job_rank', 'own', 'buy', 'npc_level', 'quality_streak', 'v2_bus']);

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
  if (b.kind === 'meal' || b.kind === 'hire') {
    const scene = b.kind === 'meal' ? /^v2story\.ch0_[a-z_]+\.s03$/.test(b.targetId) : b.targetId === 'v2story.ch5.s03';
    return scene && typeof b.optionId === 'string' && ID.test(b.optionId);
  }
  return ['start', 'claim', 'skip', 'skipAll', 'talk', 'photo', 'read', 'choice', 'collect', 'deliver', 'wait', 'goto', 'tutorial', ...TOUR_STEP_KINDS].includes(b.kind) && (b.optionId === undefined || typeof b.optionId === 'string' && ID.test(b.optionId));
}

function onboardingState(row) {
  return row ? { step: row.finished ? null : `T${row.step}`, skipped: TUTORIAL_STEPS.filter((_, i) => row.skipped & (1 << i)).map(t => t.id), finished: row.finished, starterGranted: !!row.starter_granted_at, appearancePending: row.appearance_pending } : { step: 'T0', skipped: [], finished: false, starterGranted: false, appearancePending: true };
}

export function createQuest3Engine({ store, db, content, config = {}, now = Date.now, resolveTarget = () => null, staging = false, readFacts = readStoryFacts, storyBus = v2bus } = {}) {
  let chapterPorts;
  function supported(q, ctx) {
    if (!ctx.questSupported) return true;
    if (!q.steps.some(s => firstMeal(q, s))) return ctx.questSupported(q);
    // The G10 meal port handles consumption. The world still has to support
    // this exact authored destination and every other step in the scene.
    return chapterPorts?.canServeMeal() === true && ctx.questSupported({...q,
      steps: q.steps.map(s => firstMeal(q, s) ? {...s, kind: 'goto'} : s)});
  }
  if (!store || !content) throw new TypeError('quest3_dependencies');
  let current, closing = false;
  const archive = new Map(), queues = new Map(), rates = new Map(), replies = new Map();
  // Session-local projections are never used without checking the durable version.
  // Only partial counters wait for a batch; steps/rewards are committed before ACK.
  const sessions = new Map();
  const v2Tables = () => loadOriginTables();
  const BATCH_MS = 250, MAX_DIRTY_MS = 1000;
  const GENERATION = Symbol('durable-generation');
  async function version(account) {
    return db.one('SELECT status,quest_cache_version FROM accounts WHERE id=$1', [account]);
  }
  function admit(account, entry) {
    if (!sessions.has(account) && sessions.size >= 10000) {
      // Never flush another account outside its queue. A clean idle projection is
      // disposable; if all are busy, this observation takes the uncached path.
      const victim = [...sessions].find(([id, cached]) => !cached.dirty.size && !queues.has(id));
      if (!victim) return false;
      clearTimeout(victim[1].timer); sessions.delete(victim[0]);
    }
    sessions.set(account, entry);
    return true;
  }
  async function flushEntry(account, entry) {
    clearTimeout(entry.timer); entry.timer = null;
    try {
      for (const [key, pending] of entry.dirty) {
        const row = await store.updateProgress(account, pending.progress, { cycle: pending.progress.cycle, expectedRevision: pending.revision, expectedGeneration: entry.generation });
        // A replay must never ACK and discard other valid events in this batch.
        // Partial events are screened before batching; keep this defensive guard.
        if (row.replayed) throw new RangeError('stale_revision');
        entry.generation++;
        const p = entry.s.progress.find(p => p.questId === pending.progress.questId && p.cycle === pending.progress.cycle);
        p.revision = Number(row.revision); p.updatedAt = row.updated_at;
        entry.s.revision += Number(row.revision) - pending.revision;
        entry.dirty.delete(key);
      }
      for (const waiter of entry.waiters ?? []) waiter.resolve();
      entry.waiters = [];
    } catch (error) {
      entry.error = error;
      if (error.message === 'stale_revision') sessions.delete(account);
      for (const waiter of entry.waiters ?? []) waiter.reject(error);
      entry.waiters = [];
      throw error;
    }
  }
  function schedule(account, entry) {
    if (entry.timer) return;
    entry.timer = setTimeout(() => {
      entry.timer = null;
      serial(account, () => flushEntry(account, entry)).catch(() => {}); // flushEntry rejects all waiting ACKs
    }, BATCH_MS);
  }
  async function release(account) {
    const entry = sessions.get(account);
    if (!entry) return;
    await flushEntry(account, entry);
    sessions.delete(account);
  }
  async function sessionState(account, ctx) {
    let entry = sessions.get(account);
    if (entry?.error) { await release(account); entry = null; }
    if (entry && entry.session !== ctx.sessionId) { await release(account); entry = null; }
    if (entry && (performance.now() - entry.checkedAt >= BATCH_MS || entry.s.catalogVersion !== current.version)) {
      const v = await version(account);
      if (v?.status !== 'active') fail('not_eligible', 403);
      if (entry.generation !== Number(v.quest_cache_version) || entry.s.catalogVersion !== current.version) {
        await release(account); entry = null;
      } else entry.checkedAt = performance.now();
    }
    if (!entry) {
      const s = await snapshot(account);
      entry = { session: ctx.sessionId, s, generation: s[GENERATION], checkedAt: performance.now(), dirty: new Map(), timer: null };
      if (!admit(account, entry)) return null;
    }
    for (const pending of entry.dirty.values()) if (performance.now() - pending.at >= MAX_DIRTY_MS) { await flushEntry(account, entry); break; }
    return entry;
  }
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
    if (closing) fail('service_unavailable', 503);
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
      return { ...s, claimedQuests: [...new Set(s.progress.filter(p=>p.status==='claimed').map(p=>p.questId))], revision: s.progress.reduce((n, p) => n + Number(p.revision), 0) + Number(s.onboarding?.revision ?? 0) + s.stamps.length + Number(s.wallet?.balance_version ?? 0), catalogVersion: current.version };
    }
    // All D3 stores lock the account before mutating. Read under that same lock so
    // a snapshot can never pair old rows with a newer revision, even across workers.
    const advanced = [];
    const result = await db.tx(async tx => {
      const accountRow = await tx.one('SELECT id,status,quest_cache_version FROM accounts WHERE id=$1 FOR UPDATE', [account]);
      if (accountRow?.status !== 'active') fail('not_eligible', 403);
      // Read active-first once: getState used to fetch history first, then this
      // snapshot discarded that progress and issued the same projection again.
      const scoped = createQuest3Store({ ...tx, tx: fn => fn(tx) });
      const s = await scoped.getState(account, { activeFirst: true });
      const history = (await tx.query(`SELECT quest_id,status,updated_at,choices->'definition'->'rewards'->'xp'->>'citizen' AS xp FROM quest_progress WHERE account_id=$1 AND status IN ('done','claimed')`, [account])).rows;
      s.completedQuests = [...new Set(history.map(p => p.quest_id))];
      s.claimedQuests = [...new Set(history.filter(p=>p.status==='claimed').map(p=>p.quest_id))];
      s.citizenXp = history.filter(p => p.status === 'claimed').reduce((n, p) => n + (Number(p.xp) || 0), 0);
      s.cooldowns = Object.fromEntries(history.map(p => [p.quest_id, new Date(p.updated_at).getTime()]).sort((a, b) => a[1] - b[1]));
      if (current.data.v2) {
        const chapters = [...s.progress];
        for (const h of history) {
          if (h.status !== 'done' || !chapterReceiptScene(h.quest_id) ||
              chapters.some(p => p.questId === h.quest_id)) continue;
          chapters.push(await tx.one(`SELECT quest_id AS "questId",quest_version AS version,status,cycle,step_id AS "stepId",
            choices,counters,event_ids AS "eventIds",revision FROM quest_progress WHERE account_id=$1 AND quest_id=$2 AND cycle='once'`, [account, h.quest_id]));
        }
        s.v2Facts = frozen(copy(await readFacts(tx, account, current.data.v2)));
        s.v2Origin = s.v2Facts.origin;
        s.v2Gates = chapterGates(current.data.v2.chapters, current.data.v2.sides, s.v2Facts, await v2Tables());
        const final = current.data.v2.chapters.find(c => c.id === 'ch6');
        const complete = final?.scenes?.length && final.scenes.every(scene => s.completedQuests.includes('v2story.' + scene.id));
        s.v2ChapterZones = [];
        if (complete && s.v2Facts.chaptersDone?.includes('ch6')) {
          const access = await chapterPorts?.regionAccess?.(tx, account);
          s.v2ChapterZones = chapterZones(s.v2Facts.chaptersDone, zonesExt, access, {doson: config.dosonReady});
        }
        for (const p of chapters) {
          if (p?.choices?.definition?.v2?.source !== 'G13b') continue;
          const definition = chapterDefinition(p.choices.definition);
          const historical = legacyReceiptStep(p);
          if (pendingChapterClaim(p)) s.completedQuests = s.completedQuests.filter(id => id !== p.questId);
          const step = historical ?? (p.status === 'active' && chapterStep(definition, p.stepId));
          if (!step || firstMeal(definition, step) || step.fact.what === 'shop_helper') continue;
          const events = await readChapterEvents(tx, account, p, step, s.v2Facts, await v2Tables(), now());
          let changed = p;
          for (const event of events) {
            if (historical) changed = withChapterReceipt(p, event);
            else {
              changed = advance(definition, changed, event, {state: stateOf(s, {}), now: {utcMs: now()}}).progress;
              if (changed !== p) changed = withChapterReceipt(changed, event);
            }
            if (changed.stepId !== step.id) break;
          }
          if (changed === p) continue;
          const saved = await scoped.saveProgress(account, changed, {cycle: p.cycle, expectedRevision: Number(p.revision)});
          Object.assign(p, changed, {revision: saved.revision, updatedAt: saved.updated_at});
          if (p.status === 'done') s.completedQuests.push(p.questId);
          advanced.push([definition, step.id]);
        }
        // getState is bounded/active-first. Story choices must survive that
        // window and resolve oldest-to-newest, as required by v2StoryFlags.
        s.v2Flags = v2StoryFlags((await tx.query(`SELECT quest_id AS "questId",choices
          FROM quest_progress WHERE account_id=$1 AND (quest_id LIKE 'v2story.%' OR quest_id LIKE 'v2side.%')
          ORDER BY updated_at,quest_id,cycle`, [account])).rows);
      }
      const row = await tx.one(`SELECT (COALESCE((SELECT SUM(revision) FROM quest_progress WHERE account_id=$1),0)
        + COALESCE((SELECT revision FROM onboarding WHERE account_id=$1),0)
        + (SELECT COUNT(*) FROM passport_stamps WHERE account_id=$1)
        + COALESCE((SELECT MAX(balance_version) FROM wallet_ledger WHERE account_id=$1),0)) AS revision`, [account]);
      return { ...s, revision: Number(row.revision), catalogVersion: current.version, [GENERATION]: Number(accountRow.quest_cache_version) + advanced.length };
    });
    for (const [definition, stepId] of advanced) storyProgressed(account, definition, stepId);
    return result;
  }
  const find = p => chapterDefinition(p.choices?.definition ?? archive.get(`${p.questId}:${p.version}`));
  const stateOf = (s, ctx) => ({ flags: story2Flags(s.progress), doneQuests: s.completedQuests ?? s.progress.filter(p => ['done', 'claimed'].includes(p.status)).map(p => p.questId), jobLevels: Object.fromEntries(s.jobs.map(j => [j.job_id, j.level])), age: ctx.age, features: ctx.features ?? {},
    ...(current.data.v2 ? { flags: { ...story2Flags(s.progress), ...(s.v2Flags ?? v2StoryFlags(s.progress)) }, v2Origin: s.v2Origin, v2Gates: s.v2Gates } : {}) });
  function storyProgressed(account, q, stepId) {
    if (!current.data.v2 || !q.v2) return;
    const payload = { accountId: account, chapterId: q.v2.chapter ?? q.v2.side ?? q.v2.task, stepId };
    if (validateBusEvent('v2.story.progress', payload) === true) storyBus?.emit('v2.story.progress', payload);
  }
  const oldDaily = q => current.data.v2 && q?.kind === 'daily' && q.id.startsWith('daily.');
  async function claimV2(account, q, p, rewards) {
    if (!db) fail('service_unavailable', 503);
    const tables = await v2Tables();
    // Quote and payment share the SAME account transaction. Independent HTTP
    // engines cannot both quote against the pre-cap daily ledger balance.
    return db.tx(async tx => {
      const acct = await tx.one("SELECT created_at FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [account]);
      if (!acct) fail('not_eligible', 403);
      const row = await tx.one('SELECT status,revision,choices FROM quest_progress WHERE account_id=$1 AND quest_id=$2 AND cycle=$3 FOR UPDATE', [account, q.id, p.cycle]);
      if (row?.status === 'claimed') return { claimed: false };
      if (row?.status !== 'done' || Number(row.revision) !== Number(p.revision)) fail('stale_revision', 409);
      let revision = Number(row.revision);
      if (q.v2.pay) {
        const day = vnDay(now()), start = new Date(`${day}T00:00:00+07:00`);
        const earned = await tx.one(`SELECT COALESCE(sum(amount),0) AS amount FROM wallet_ledger
          WHERE account_id=$1 AND amount>0 AND created_at>=$2 AND created_at<$3
          AND (source IN ('job_wage','job4_wage','shop4_counter','svc_wage','talent_role_wage') OR source='quest' AND idempotency_key LIKE $4)`,
          [account, start, new Date(start.getTime() + 86400000), `quest:${account}:v2vp.%`]);
        const facts = await readFacts(tx, account, current.data.v2);
        const rank = facts.ranks?.[q.v2.pay.jobId] ?? 'hoc_viec';
        rewards.money = taskPay(tables, q.v2.pay, { rank, accountAgeMs: Math.max(0, now() - new Date(acct.created_at).getTime()),
          quality: 1, minutesWorkedToday: 0, earnedToday: Number(earned.amount) });
        if (q.v2.pay.rel && !(row.choices.v2Effects ?? []).some(record => record.key === 'pay')) {
          const choices = { ...row.choices, v2Effects: [...(row.choices.v2Effects ?? []),
            { key: 'pay', effects: [{ kind: 'rel', npc: q.v2.pay.giver, delta: q.v2.pay.rel }], status: 'pending' }] };
          await tx.query('UPDATE quest_progress SET choices=$4,revision=revision+1 WHERE account_id=$1 AND quest_id=$2 AND cycle=$3', [account, q.id, p.cycle, JSON.stringify(choices)]);
          revision++;
        }
      }
      return createQuest3Store({ ...tx, tx: fn => fn(tx), talentHooks: db.talentHooks }).claimQuest(account, q.id,
        { cycle: p.cycle, expectedRevision: revision, rewards });
    });
  }
  function cycleProgress(s, q) { return s.progress.find(p => p.questId === q.id && p.cycle === questCycle(q, now())); }
  function targetPoint(target, ctx) { return ctx.storyQuest?.version === 32 && /^story\.[1-6]\.[1-3]$/.test(ctx.storyQuest.id) ? story2ScenePoint(ctx.storyQuest.id) : resolveTarget(target, ctx); }
  function near(target, ctx, radius) {
    const point = targetPoint(target, ctx);
    if (!point || point.reachable !== true || distance(ctx.position, point) > radius) fail('not_eligible', 403);
    return point;
  }
  function npcOpen(target, ctx, quest) {
    if (!target?.npcId) return;
    const npc = current.data.npcs?.npcs.find(n => n.id === target.npcId);
    if (!npc) fail('not_eligible', 403);
    if(tourSceneAnchor(current.data.npcs?.npcs,target.npcId,quest?.id))return;
    if (hasStoryDeskNotes(quest) && npc.afterHours?.serviceId) return;
    const h = ctx.gameHour, ranges = npc.hourRanges ?? [npc.hours];
    if (ranges.some(([a, b]) => a < b ? h >= a && h < b : h >= a || h < b)) return;
    const starts = ranges.map(([a]) => a).sort((a, b) => a - b);
    fail('npc_closed', 403, { nextOpen: starts.find(a => a > h) ?? starts[0] + 24, fallback: npc.afterHours });
  }
  function normalized(event, ctx) {
    if (!event || typeof event.eventId !== 'string' || !KEY.test(event.eventId) || !KINDS[event.kind] || !int(event.serverAt, Number.MAX_SAFE_INTEGER) || event.serverAt > now() || event.serverAt < now() - 30000 || event.teleport || event.corrected) fail('bad_request');
    const kind = KINDS[event.kind], target = event.target;
    const v2Fact = current.data.v2 && (V2_FACT_KINDS.includes(kind) || kind === 'job' && event.fact !== undefined);
    if (V2_FACT_KINDS.includes(kind) && !current.data.v2) fail('bad_request');
    if (v2Fact && (event.verified !== true || !event.fact || typeof event.fact !== 'object' || Array.isArray(event.fact))) fail('not_eligible', 403);
    if (target) {
      if (!own(target, [...TARGETS, 'radiusM']) || TARGETS.filter(k => target[k]).length !== 1) fail('bad_request');
      near(target, ctx, kind === 'talk' ? 4 : kind === 'photo' ? 30 : 50);
      npcOpen(target, ctx);
    } else if (!['emote', 'wait', 'job', 'quiz'].includes(kind) && !v2Fact) fail('not_eligible', 403);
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
    return { eventId: event.eventId, serverAt: event.serverAt, kind, target, ...(v2Fact ? { fact: copy(event.fact) } : {}) };
  }
  async function apply(account, event, ctx, s, entry) {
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
      if (chapterStep(q, p.stepId)) continue; // Only the locked chapter owner can attest these steps.
      // Legacy NPC interactions cannot finish a pinned story conversation.
      // Its tree, selected node and handoff inventory are committed together
      // by the story command path, including alternative talk branches.
      if (q.dialogueId && (['talk', 'choice'].includes(e.kind) || step.anyOf && step.kind !== e.kind)) continue;
      if (current.data.v2 && q.v2 && ['talk', 'choice'].includes(e.kind) &&
          [step, ...(step.anyOf ?? [])].some(branch => branch.dialogueId)) continue;
      if (event.serverAt < (p.choices?.startedAt ?? 0)) continue;
      const matches = step.anyOf ?? [step];
      const branch = matches.find(t => t.kind === e.kind && (!t.target || TARGETS.every(k => !t.target[k] || t.target[k] === e.target?.[k])));
      if (!branch) continue;
      if (branch.when && !eligible({ ...q, requires: branch.when }, stateOf(s, ctx), { gameHour: Math.floor(ctx.gameHour), utcMs: now() })) continue;
      if (db && !entry && await db.one('SELECT 1 FROM quest_progress WHERE account_id=$1 AND quest_id=$2 AND cycle<>$3 AND event_ids ? $4 LIMIT 1', [account, p.questId, p.cycle, e.eventId])) continue;
      if (branch.target) near(branch.target, ctx, Math.min(e.kind === 'talk' ? 4 : e.kind === 'photo' ? 30 : 50, branch.target.radiusM));
      if (e.kind === 'collect' && (p.choices?.pickups ?? []).includes(event.pickupId)) continue;
      const result = advance(q, p, e, { state: stateOf(s, ctx), now: { gameHour: Math.floor(ctx.gameHour), utcMs: now() } });
      if (result.progress === p) continue;
      if (result.progress.eventIds.length > 512) fail('not_eligible', 403);
      if (e.kind === 'collect') result.progress.choices = { ...result.progress.choices, pickups: [...(p.choices?.pickups ?? []), event.pickupId] };
      if (result.events.length && step.nextStepId) result.progress = { ...result.progress, status: 'active', stepId: step.nextStepId };
      const successor = q.steps.find(t => t.id === result.progress.stepId);
      if (result.progress.stepId !== p.stepId && e.kind === 'talk' && successor?.kind === 'deliver' && !result.progress.choices?.carried)
        result.progress.choices = { ...result.progress.choices, carried: { id: `${q.id}:${successor.id}`, questId: q.id, from: e.target, at: e.serverAt } };
      if (e.kind === 'collect') result.progress.choices = { ...result.progress.choices, carried: { id: `${q.id}:${step.id}`, questId: q.id, from: e.target, at: e.serverAt } };
      if (e.kind === 'deliver') result.progress.choices = { ...result.progress.choices, carried: null };
      // Partial counters can wait for a batch, but a replay must not contaminate
      // that batch. This lookup is only for partial counts; step boundaries do
      // the same cross-cycle check inside their single atomic write statement.
      if (entry && result.progress.stepId === p.stepId && result.progress.status === p.status &&
          await db.one('SELECT 1 FROM quest_progress WHERE account_id=$1 AND quest_id=$2 AND cycle<>$3 AND event_ids ? $4 LIMIT 1', [account, p.questId, p.cycle, e.eventId])) continue;
      if (entry && store.updateProgress) {
        const next = { ...result.progress, cycle: p.cycle, revision: Number(p.revision) };
        const key = `${p.questId}:${p.cycle}`;
        const pending = entry.dirty.get(key);
        if (next.stepId !== p.stepId || next.status !== p.status) {
          const row = await store.updateProgress(account, next, { cycle: p.cycle, expectedRevision: pending?.revision ?? Number(p.revision), expectedGeneration: entry.generation });
          if (row.replayed) continue;
          if (result.events.length) storyProgressed(account, q, step.id);
          entry.generation++;
          next.revision = Number(row.revision); next.updatedAt = row.updated_at;
          s.revision += next.revision - Number(p.revision);
          entry.dirty.delete(key);
          if (!entry.dirty.size) { for (const waiter of entry.waiters ?? []) waiter.resolve(); entry.waiters = []; }
          if (next.status === 'done') {
            s.completedQuests = [...new Set([...(s.completedQuests ?? []), next.questId])];
            s.cooldowns = { ...s.cooldowns, [next.questId]: now() };
          }
        } else {
          entry.dirty.set(key, { progress: next, revision: pending?.revision ?? Number(p.revision), at: pending?.at ?? performance.now() });
          schedule(account, entry);
        }
        s.progress[s.progress.indexOf(p)] = next;
      } else {
        await store.saveProgress(account, result.progress, { cycle: p.cycle, expectedRevision: Number(p.revision) });
        if (result.events.length) storyProgressed(account, q, step.id);
      }
    }
    // Tutorial completion facts come only from a server adapter that verified all signals for this step.
    const tutorial = onboardingState(s.onboarding);
    if (event.tutorialStep === tutorial.step && event.tutorialVerified === true) {
      const transition = tutorialTransition(tutorial, { type: 'complete', stepId: tutorial.step, eventId: e.eventId });
      await store.saveOnboarding(account, transition.state, { expectedRevision: Number(s.onboarding?.revision ?? 0) });
    }
    if (entry && !event.tutorialStep && !(e.target?.landmarkId && (event.kind === 'photo_pose' || event.kind === 'interact_service' && event.readBoard === true))) return copy(s);
    if (entry) { await flushEntry(account, entry); sessions.delete(account); }
    return snapshot(account);
  }
  async function command(account, intent, ctx) {
    guard(ctx);
    if (!validateQuestIntent(intent)) fail('bad_request');
    rate(account);
    return serial(account, async () => {
      await release(account);
      const receipt = `${account}:${ctx.sessionId ?? 'http'}:${intent.sessionRevision}:${intent.reqId}`, fingerprint = JSON.stringify(intent);
      const previous = replies.get(receipt);
      if (previous) { if (previous.fingerprint !== fingerprint) fail('bad_request'); return copy(previous.value); }
      const finish = async () => {
        const value = await snapshot(account);
        if (db) admit(account, { session: ctx.sessionId, s: copy(value), generation: value[GENERATION], checkedAt: performance.now(), dirty: new Map(), timer: null });
        replies.set(receipt, { fingerprint, value: copy(value) });
        if (replies.size > 1000) replies.delete(replies.keys().next().value);
        return value;
      };
      const s = await snapshot(account);
      if (intent.sessionRevision !== s.revision) fail('stale_revision', 409, { revision: s.revision });
      if (intent.kind === 'meal' || intent.kind === 'hire') {
        if (!current.data.v2 || !chapterPorts?.performChapterAction) fail('service_unavailable', 503);
        await chapterPorts.performChapterAction(account, intent, ctx);
        return finish();
      }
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
        if (!q || oldDaily(q) || !eligible(q, stateOf(s, ctx), { gameHour: Math.floor(ctx.gameHour), utcMs: now() })) fail('not_eligible', 403);
        if (!supported(q, ctx)) fail('service_unavailable', 503);
        if (cycleProgress(s, q)) fail('not_eligible', 403);
        if (s.progress.some(p => p.questId === q.id && p.status === 'active')) fail('not_eligible', 403);
        if (q.repeat.mode === 'cooldown' && now() - (s.cooldowns?.[q.id] ?? -Infinity) < q.repeat.cooldownS * 1000) fail('not_eligible', 403);
        if (s.progress.filter(p => p.status === 'active').length >= 100) fail('not_eligible', 403);
        const cap = q.kind === 'daily' ? config.dailyCount ?? 3 : q.kind === 'weekly' ? config.weeklyCount ?? 2 : 100;
        if (s.progress.filter(p => p.status === 'active' && find(p)?.kind === q.kind).length >= cap) fail('not_eligible', 403);
        const startTarget=storyStartTarget(q);
        if (startTarget) { near(startTarget, {...ctx,storyQuest:q}, 4); npcOpen(startTarget, ctx, q); }
        const dialogueDefinition = current.data.dialogues?.dialogues.find(d => d.id === q.dialogueId);
        const pinned=q.steps.some(s=>s.dialogueId||s.anyOf?.some(b=>b.dialogueId))?{dialogueDefinitions:pinStoryDialogues(q,current.data.dialogues?.dialogues)}:{};
        await store.saveProgress(account, { questId: q.id, version: q.version, status: 'active', stepId: q.steps[0].id, counters: {}, choices: { definition: q, startedAt: now(), stepStartedAt: now(), ...pinned, ...(dialogueDefinition ? { dialogueDefinition } : {}) }, eventIds: [] }, { cycle: questCycle(q, now()) });
        return finish();
      }
      if (intent.kind === 'claim') {
        const p = s.progress.find(p => p.questId === intent.targetId && p.status === 'done') ?? await store.getClaimable?.(account, intent.targetId);
        const q = p && find(p);
        if (!q || pendingChapterClaim(p)) fail('not_eligible', 403);
        // Rewards are read from the pinned server definition, never from intent fields.
        if (q.rewards.items?.length || Object.keys(q.rewards.xp ?? {}).some(k => k !== 'citizen')) fail('service_unavailable', 503);
        const rewards = Object.fromEntries(Object.entries(q.rewards).filter(([k]) => ['money', 'entitlements', 'stamps'].includes(k)));
        const claimed = current.data.v2 && q.v2 ? await claimV2(account, q, p, rewards) :
          await store.claimQuest(account, q.id, { cycle: p.cycle, expectedRevision: Number(p.revision), rewards, finishIntro: q.id === 'story.1.3' && q.version >= 30 });
        if (claimed?.claimed) await drainNpcCompletions(db, account).catch(() => {});
        if (claimed?.claimed) storyProgressed(account, q, q.steps.at(-1).id);
        return finish();
      }
      // Story actions select an active, pinned definition. The world checks the
      // real session and public object; intents never carry completion facts.
      const storyProgress = s.progress.find(p => p.questId === intent.targetId && p.status === 'active');
      if (storyProgress && ['talk', 'choice', 'collect', 'deliver', 'photo', 'wait', 'goto', ...TOUR_STEP_KINDS].includes(intent.kind)) {
        const q = find(storyProgress), step = q?.steps.find(t => t.id === storyProgress.stepId);
        let storyInput = storyProgress;
        if (current.data.v2 && q.v2 && intent.kind === 'choice' && storyProgress.choices?.dialogue?.stepId === step.id) {
          const selected = storyProgress.choices.dialogueDefinition?.nodes.find(node => node.id === storyProgress.choices.dialogue.nodeId)?.options.find(option => option.id === intent.optionId);
          if (selected?.effect?.type === 'setLocalFlag') storyInput = { ...storyProgress, choices: { ...storyProgress.choices,
            flags: setV2StoryFlag({ ...stateOf(s, ctx).flags, ...storyProgress.choices.flags }, selected.effect.value,
              Object.values(storyProgress.choices.dialogueDefinitions ?? {})) } };
        }
        const action = storyIntent(q, storyInput, intent, current.data.dialogues?.dialogues, {
          state: stateOf(s, ctx), now: { gameHour: Math.floor(ctx.gameHour), utcMs: now() }, serverAt: now(),
        });
        if (!action || typeof ctx.perform !== 'function') fail('not_eligible', 403);
        if (current.data.v2 && q.v2 && intent.kind === 'choice' && storyProgress.choices?.dialogue?.stepId === step.id) {
          const option = storyProgress.choices.dialogueDefinition?.nodes.find(node => node.id === storyProgress.choices.dialogue.nodeId)?.options.find(option => option.id === intent.optionId);
          if (option?.effect?.type === 'setLocalFlag') action.choices.flags = setV2StoryFlag(action.choices.flags, option.effect.value,
            Object.values(action.choices.dialogueDefinitions ?? {}));
          const effects = q.v2.effects?.[option?.id];
          const preferred = helperForOption(q, option?.id);
          if (preferred) action.choices.preferredHelper = preferred;
          if (effects?.length && !(action.choices.v2Effects ?? []).some(record => record.optionId === option.id))
            action.choices.v2Effects = [...(action.choices.v2Effects ?? []), { optionId: option.id, effects: copy(effects), status: 'pending' }];
        }
        const proof = await ctx.perform(intent, onboardingState(s.onboarding), { quest: q, progress: storyProgress, action });
        if (!proof || proof.accountId !== account || proof.storyVerified !== true || !KEY.test(proof.eventId ?? '') || !int(proof.serverAt, Number.MAX_SAFE_INTEGER) || proof.serverAt > now() || proof.serverAt < now() - 2000) fail('not_eligible', 403);
        if (action.target) { near(action.target, {...ctx,storyQuest:q}, 4); if (action.dialogueOnly || ['talk', 'choice'].includes(action.kind)) npcOpen(action.target, ctx, q); }
        let next = { ...storyProgress, choices: action.choices, updatedAt: proof.serverAt };
        if (!action.dialogueOnly) {
          // anyOf remains a reducer alternative contract. A physical parent
          // action and the explicit, board-read photo fallback are normalized
          // only inside this trusted adapter boundary.
          const effectiveStep = { ...step, kind: action.kind };
          delete effectiveStep.anyOf;
          if (action.branch.target) effectiveStep.target = action.branch.target; else delete effectiveStep.target;
          if (step.kind === 'wait' && (action.skipWait && step.skippable === true || action.boundedWait && action.branch === step)) delete effectiveStep.when;
          const effective = { ...q, steps: q.steps.map(t => t === step ? effectiveStep : t) };
          const result = advance(effective, next, { eventId: proof.eventId, serverAt: proof.serverAt, kind: action.kind, target: action.target }, { state: stateOf(s, ctx), now: { gameHour: Math.floor(ctx.gameHour), utcMs: now() } });
          if (result.progress === next) fail('not_eligible', 403);
          next = result.progress;
          if (result.events.length && step.nextStepId) next = { ...next, status: 'active', stepId: step.nextStepId };
          next.choices = { ...next.choices, stepStartedAt: now(), lastAction: { kind: action.kind, photoFallback: action.photoFallback === true, skippedWait: action.skipWait === true } };
        }
        if (next.eventIds.length > 512) fail('not_eligible', 403);
        if (!action.dialogueOnly || JSON.stringify(next.choices) !== JSON.stringify(storyProgress.choices))
          await store.saveProgress(account, next, { cycle: storyProgress.cycle, expectedRevision: Number(storyProgress.revision) });
        if (!action.dialogueOnly) storyProgressed(account, q, step.id);
        return finish();
      }
      // Action intents must be resolved by the trusted game service, which owns objects/camera/dialogue state.
      // It returns an actual server event; a missing adapter leaves play available but refuses progression.
      if (typeof ctx.perform !== 'function') fail('service_unavailable', 503);
      if (intent.kind === 'choice') {
        const p = s.progress.find(p => p.questId === intent.targetId && p.status === 'active'), q = p && find(p);
        const d = current.data.dialogues?.dialogues.find(d => d.id === q?.dialogueId);
        if (!d || !chooseDialogue(d, ctx.dialogueNode, intent.optionId, { state: stateOf(s, ctx), now: { gameHour: Math.floor(ctx.gameHour), utcMs: now() } })) fail('not_eligible', 403);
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
    flush(account) { return serial(account, () => release(account)); },
    async close() {
      closing = true;
      await Promise.allSettled([...queues.values()]);
      const results = await Promise.allSettled([...sessions.keys()].map(account => serial(account, () => release(account))));
      const failure = results.find(result => result.status === 'rejected');
      if (failure) throw failure.reason;
    },
    bindChapterPorts(ports) { chapterPorts = ports; },
    async state(account, ctx) { guard(ctx); return serial(account, async () => { await release(account); await store.enterOnboarding?.(account); return snapshot(account); }); },
    observe(account, event, ctx) {
      guard(ctx);
      const work = serial(account, async () => {
        const fullWrite = event?.tutorialStep || event?.target?.landmarkId &&
          (event.kind === 'photo_pose' || event.kind === 'interact_service' && event.readBoard === true);
        if (current.data.v2 || !db || !store.updateProgress || fullWrite) {
          await release(account);
          return { result: await apply(account, event, ctx, await snapshot(account)) };
        }
        const entry = await sessionState(account, ctx);
        if (!entry) return { result: await apply(account, event, ctx, await snapshot(account)) };
        try {
          const result = await apply(account, event, ctx, entry.s, entry);
          if (!entry.dirty.size) return { result };
          // Release the per-account queue while the short batch collects. The ACK
          // waits for durable commit, so a crash loses zero acknowledged progress.
          let resolve, reject;
          const durable = new Promise((yes, no) => { resolve = yes; reject = no; });
          (entry.waiters ??= []).push({ resolve, reject });
          return { result, durable, entry };
        } catch (error) {
          if (entry.dirty.size && !error.code) {
            entry.error = error;
            for (const waiter of entry.waiters ?? []) waiter.reject(error);
            entry.waiters = [];
          }
          if (!entry.dirty.size || error.message === 'stale_revision') { clearTimeout(entry.timer); sessions.delete(account); }
          if (error.message === 'stale_revision' && (await version(account))?.status !== 'active') fail('not_eligible', 403);
          throw error;
        }
      });
      return work.then(async ({ result, durable, entry }) => {
        if (durable) { await durable; return copy(entry.s); }
        return result;
      });
    },
    async catalog(account, ctx, version) {
      guard(ctx);
      if (version && version !== current.version) fail('not_eligible', 403);
      await serial(account, () => release(account));
      const s = await snapshot(account), active = new Set(s.progress.filter(p => ['active', 'done'].includes(p.status)).map(p => `${p.questId}:${p.version}`));
      const definitions = new Map([...archive.values(), ...s.progress.filter(p => ['active', 'done'].includes(p.status)).map(find)].filter(Boolean).map(q => [`${q.id}:${q.version}`, q]));
      const quests = [...definitions.values()].filter(q => active.has(`${q.id}:${q.version}`) ||
        !oldDaily(q) && supported(q, ctx) && current.quests.some(c => c.id === q.id && c.version === q.version) && eligible(q, stateOf(s, ctx), { gameHour: Math.floor(ctx.gameHour), utcMs: now() }) && (q.kind === 'main' || q.deskFallback === true || distance(ctx.position, targetPoint(q.giver, ctx)) <= 50));
      const result = { version: current.version, quests: copy(quests), tutorial: copy(current.data.tutorial?.steps ?? []) };
      return { ...result, etag: `"${createHash('sha256').update(JSON.stringify(result)).digest('hex')}"` };
    },
  });
}
