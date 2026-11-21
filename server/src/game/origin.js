import recipes from '../../../content/v2/recipes.json' with {type: 'json'};
// Opt-in G18 authority. No storage, timer or subscription is touched on import.
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { parseBool } from './v2/registry.js';
import { createQuest3Store, ledger } from './quest3_store.js';
import { httpError } from '../http/router.js';
import { isUuid } from '../chat/util.js';
import { advance, tutorialTransition, TUTORIAL_STEPS } from '../../../js/shared/quest3.js';
import { freezeData, rankOf } from '../../../js/shared/v2/econ.js';
import { vnDay } from '../../../js/shared/v2/clock.js';
import { LEGACY_MAPS } from '../../../js/shared/v2/ids.js';
import { validateBusEvent } from '../../../js/shared/v2/bus_events.js';
import { originRow, bonusGroups, starterItems, originBonusActive } from '../../../js/shared/v2/story/origins.js';
import { chapterClaims } from '../../../js/shared/v2/story/side_arcs.js';
import { factMet, stateEventForStep, busEventForStep } from '../../../js/shared/v2/story/gates.js';
import {chapterDefinition, chapterStep, firstMeal, firstMealMenu, mealKey, pendingLegacyHire, helperAvailable, helperAssignment, helperForOption, preferredHelper} from '../../../js/shared/v2/story/chapter_facts.js';
import {applyShopIntent, shopView} from '../../../js/shared/v2/shop_sim.js';
import {triKyEligible} from '../../../js/shared/v2/npc80/tri_ky.js';
import { readV2StoryFacts } from './v2/story_facts.js';
import { readVenues } from './v2/venues.js';

// G0 has no server accessor/feature hook. This is G18's ONLY env read; the
// registry's opts.enabled override is not exposed to earlier FEATURES modules.
export function v2On(app) {
  return (app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)) === true;
}

const breakfastMenu = firstMealMenu(recipes);
const root = new URL('../../../', import.meta.url);
const json = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
let tablesPromise, sourcesPromise;
export function loadOriginTables() {
  return tablesPromise ??= Promise.all(['economy', 'jobs', 'ranks', 'npc_index'].map(async name =>
    [name, await json(`content/v2/${name}.json`)])).then(async rows =>
    freezeData({ ...Object.fromEntries(rows), origins: await json('content/v2/origin/origins.json') }));
}
export function loadOriginStory() {
  return sourcesPromise ??= (async () => {
    const manifest = await json('content/v2/origin/story_files.json');
    return freezeData({ version: manifest.version, ...Object.fromEntries(await Promise.all(
      ['chapters', 'sides', 'tasks'].map(async name => [name, await Promise.all(manifest[name].map(json))]))) });
  })();
}

// Frozen readers share the caller's account transaction. V2 rows override the
// legacy projection per job, including lower ranks and invalid observations.
export const STORY_FACT_READERS = Object.freeze([
  async (q, account, _options, facts) => {
    facts.origin = (await q.one('SELECT origin FROM v2_account WHERE account_id=$1', [account]))?.origin ?? null;
  },
  async (q, account, { chapters }, facts) => {
    const rows = (await q.query("SELECT quest_id FROM quest_progress WHERE account_id=$1 AND status='claimed'", [account])).rows;
    const claimed = new Set(rows.map(row => row.quest_id));
    facts.chaptersDone = chapterClaims(chapters).filter(row => claimed.has(row.lastQuestId)).map(row => row.chapter);
  },
  async (q, account, { tables, venues }, facts) => {
    venues ??= await readVenues(q, account, tables);
    facts.ranks = {};
    for (const row of (await q.query('SELECT job_id,level FROM job_levels WHERE account_id=$1', [account])).rows) {
      const job = tables.jobs.rows.find(job => job.id === LEGACY_MAPS.jobs[row.job_id]);
      if (job) facts.ranks[job.id] = rankOf(row.level, { hasVenue: venues.includes(job.id), rankCap: job.rankCap });
    }
  },
  async (q, account, { tables, venues }, facts) => {
    const { ranks, ...domains } = await readV2StoryFacts(q, account, { tables, venues });
    Object.assign(facts, domains);
    for (const [job, rank] of Object.entries(ranks)) {
      if (rank === null) delete facts.ranks[job];
      else facts.ranks[job] = rank;
    }
  },
].map(Object.freeze));

export async function readStoryFacts(q, account, options = {}) {
  const tables = options.tables ?? await loadOriginTables();
  const chapters = options.chapters ?? (await loadOriginStory()).chapters;
  const venues = await readVenues(q, account, tables);
  const facts = { origin: null, chaptersDone: null, ranks: null, relLevels: null,
    qualityShifts: null, owns: null, reputation: null, shopLevel: null };
  for (const read of STORY_FACT_READERS) await read(q, account, { tables, chapters, venues }, facts);
  return freezeData(facts);
}

const service = value => typeof value === 'function' ? value() : value;
const playable = ctx => ctx?.canPlay === true && ctx.dailyLimitReached !== true && ctx.age !== 'u12' && !(typeof ctx.age === 'number' && ctx.age < 12);
const eventKey = /^[a-z0-9_.:-]{1,160}$/;
const CHOICE_KEYS = ['origin', 'reqId'];
function validChoice(body, tables) {
  return body && typeof body === 'object' && !Array.isArray(body) &&
    Object.keys(body).length === 2 && Object.keys(body).every(key => CHOICE_KEYS.includes(key)) &&
    Number.isInteger(body.reqId) && body.reqId >= 0 && body.reqId <= 65535 &&
    typeof body.origin === 'string' && originRow(tables, body.origin) !== null;
}
async function legacy(q, account) {
  return (await q.one(`SELECT EXISTS(SELECT 1 FROM onboarding WHERE account_id=$1 AND finished)
    OR EXISTS(SELECT 1 FROM quest_progress WHERE account_id=$1)
    OR EXISTS(SELECT 1 FROM job_levels WHERE account_id=$1 AND level>1) AS legacy`, [account])).legacy;
}

export function createOrigin({ db, tables, playtime, quest3, authority, bus, shop4, npcRel, needs, now = Date.now } = {}) {
  if (!db || !tables) throw new TypeError('origin_dependencies');
  const clockChanged = Symbol('origin-day-changed');
  async function clockFor(account) {
    // Read playtime BEFORE opening a DB transaction: its live service may load
    // the daily row through db. Never nest a global DB call inside PGlite tx.
    for (;;) {
      const day = vnDay(now());
      const seconds = await service(playtime)?.usedTodayS(account);
      const at = now();
      if (day === vnDay(at)) return { day, at, seconds: Number.isSafeInteger(seconds) && seconds >= 0 ? seconds : null };
    }
  }
  async function lock(q, account) {
    if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [account])) throw httpError(403, 'not_eligible');
  }
  async function withClock(account, fn) {
    for (;;) {
      const clock = await clockFor(account);
      try {
        return await db.tx(async q => {
          await lock(q, account);
          // Waiting for another writer may straddle VN midnight. Retry the
          // live sample outside tx instead of pairing yesterday's base with today.
          if (vnDay(now()) !== clock.day) throw clockChanged;
          return fn(q, clock);
        });
      } catch (error) { if (error !== clockChanged) throw error; }
    }
  }
  async function origin(q, account) {
    const canonical = (await q.one('SELECT origin FROM v2_account WHERE account_id=$1', [account]))?.origin;
    const row = await q.one('SELECT * FROM v2_origin WHERE account_id=$1', [account]);
    if ((canonical ?? null) !== (row?.origin ?? null)) throw httpError(503, 'service_unavailable');
    return row;
  }
  async function bonus(q, account, row, clock) {
    if (!row) return { groups: [], remainingS: 0, active: false };
    const choiceDay = vnDay(new Date(row.chosen_at).getTime());
    // Store effective post-choice seconds, so the base is subtracted exactly
    // once, even after playtime_daily's 30-day purge. Today stays live.
    await q.query(`INSERT INTO v2_origin_days(account_id,vn_day,seconds)
      SELECT account_id,day,CASE WHEN day=$2::date THEN GREATEST(0,seconds-$3) ELSE seconds END
      FROM playtime_daily WHERE account_id=$1 AND day>=$2::date AND day<$4::date
      ON CONFLICT(account_id,vn_day) DO NOTHING`, [account, choiceDay, row.base_used_s, clock.day]);
    const past = Number((await q.one('SELECT COALESCE(sum(seconds),0) AS seconds FROM v2_origin_days WHERE account_id=$1', [account])).seconds);
    const used = clock.seconds ?? Number((await q.one('SELECT seconds FROM playtime_daily WHERE account_id=$1 AND day=$2::date', [account, clock.day]))?.seconds ?? 0);
    const played = past + Math.max(0, used - (choiceDay === clock.day ? row.base_used_s : 0));
    const remainingS = row.bonus_expired_at ? 0 : Math.max(0, Math.floor(tables.economy.origin.firstPlayedHours * 3600 - played));
    if (!row.bonus_expired_at && remainingS === 0) {
      await q.query('UPDATE v2_origin SET bonus_expired_at=$2,revision=revision+1 WHERE account_id=$1 AND bonus_expired_at IS NULL', [account, new Date(now())]);
    }
    return { groups: [...bonusGroups(tables, row.origin)], remainingS,
      active: !row.bonus_expired_at && remainingS > 0, played };
  }
  async function view(account, replay = false) {
    return withClock(account, async (q, clock) => {
      const row = await origin(q, account), b = await bonus(q, account, row, clock);
      return { origin: row?.origin ?? null, legacyAccount: row?.legacy_account ?? await legacy(q, account),
        mentor: row ? originRow(tables, row.origin).mentor : null,
        items: (row?.items ?? []).map(item => item.id),
        bonus: { groups: b.groups, remainingS: b.remainingS, active: b.active }, ...(replay ? { replay: true } : {}) };
    });
  }
  async function advanceFacts(account) {
    const engine = service(quest3), auth = service(authority);
    if (!engine || !auth) return;
    const ctx = await auth.context(account);
    if (!playable(ctx)) return;
    let snapshot = await engine.state(account, ctx);
    const facts = snapshot.v2Facts ?? await db.tx(q => readStoryFacts(q, account, { tables }));
    for (const initial of snapshot.progress.filter(p => p.status === 'active' && p.choices?.definition?.v2)) {
      // Bound contiguous state steps; stable IDs prevent counting a state twice.
      for (let i = 0; i < initial.choices.definition.steps.length; i++) {
        const p = snapshot.progress.find(p => p.questId === initial.questId && p.cycle === initial.cycle);
        if (p?.status !== 'active') break;
        const definition = chapterDefinition(p.choices.definition);
        if (chapterStep(definition, p.stepId)) break;
        const step = definition.steps.find(step => step.id === p.stepId);
        const branch = [step, ...(step?.anyOf ?? [])].find(step =>
          ['job_rank', 'own', 'npc_level', 'quality_streak'].includes(step?.kind) && factMet(step.fact, facts, tables));
        const fragment = stateEventForStep(branch, facts, tables);
        if (!fragment) break;
        const eventId = `fact:${p.questId}:${p.stepId}:${p.cycle}`;
        if (!eventKey.test(eventId) || p.eventIds.includes(eventId)) break;
        snapshot = await engine.observe(account, { ...fragment, eventId, accountId: account,
          serverAt: Math.floor(now()), verified: true }, ctx);
      }
    }
  }
  async function consumeEvent(kind, payload) {
    if (validateBusEvent(kind, payload) !== true || kind === 'v2.shift.done' && payload.valid !== true) return;
    const engine = service(quest3), auth = service(authority);
    if (!engine || !auth) return;
    const ctx = await auth.context(payload.accountId);
    if (!playable(ctx)) return;
    const snapshot = await engine.state(payload.accountId, ctx);
    const facts = snapshot.v2Facts ?? await db.tx(q => readStoryFacts(q, payload.accountId, { tables }));
    const id = payload.offerId ?? payload.shiftId ?? payload.requestId ?? payload.entryId;
    const eventId = `bus:${kind}:${id}`;
    if (eventKey.test(eventId)) for (const p of snapshot.progress.filter(p => p.status === 'active' && p.choices?.definition?.v2)) {
      const definition = chapterDefinition(p.choices.definition);
      if (chapterStep(definition, p.stepId)) continue;
      const step = definition.steps.find(step => step.id === p.stepId);
      const fragment = [step, ...(step?.anyOf ?? [])].map(step => busEventForStep(step, kind, payload, facts, tables)).find(Boolean);
      if (fragment) await engine.observe(payload.accountId, { ...fragment, kind: fragment.kind === 'job' ? 'job_done' : fragment.kind, eventId, accountId: payload.accountId,
        serverAt: Math.floor(now()), verified: true }, ctx);
    }
    await advanceFacts(payload.accountId);
  }
  const savedScene = (tx, account, id) => tx.one(`SELECT quest_id AS "questId", quest_version AS version, cycle, status,
    step_id AS "stepId", counters, choices, event_ids AS "eventIds", revision FROM quest_progress
    WHERE account_id=$1 AND quest_id=$2 AND cycle='once' FOR UPDATE`, [account, id]);
  async function settleChapterStep(tx, account, definition, row, event, changes) {
    const prior = await tx.one("SELECT 1 FROM quest_progress WHERE account_id=$1 AND quest_id=$2 AND status IN ('done','claimed')", [account, definition.requires.questDone]);
    const next = advance(definition, row, event, {state: {doneQuests: prior ? [definition.requires.questDone] : []}, now: {utcMs: event.serverAt}});
    if (next.progress === row) throw httpError(403, 'not_eligible');
    Object.assign(next.progress.choices, changes);
    const store = createQuest3Store({...tx, tx: fn => fn(tx)});
    await store.saveProgress(account, next.progress, {cycle: row.cycle, expectedRevision: Number(row.revision)});
  }
  async function eatMeal(account, body, ctx) {
    if (!body || Object.keys(body).length !== 2 || typeof body.questId !== 'string' || !/^v2story\.ch0_[a-z_]+\.s03$/.test(body.questId)) throw httpError(400, 'bad_request');
    const dish = breakfastMenu.find(d => d.foodId === body.foodId);
    if (!dish) throw httpError(400, 'bad_request');
    if (!playable(ctx)) throw httpError(403, 'not_eligible');
    const health = service(needs);
    if (!health?.consumeTx) throw httpError(503, 'service_unavailable');
    const result = await db.tx(async tx => {
      await lock(tx, account);
      const row = await savedScene(tx, account, body.questId);
      const q = row?.choices?.definition, step = q?.steps.find(s => firstMeal(q, s));
      if (!step) throw httpError(403, 'not_eligible');
      const key = mealKey(q, step);
      if (row.eventIds.includes(key) && row.choices.firstMeal === dish.foodId) return {ok: true, replay: true};
      if (row.stepId !== step.id || row.status !== 'active') throw httpError(403, 'not_eligible');
      const proof = await ctx.perform?.({kind: 'consume', targetId: q.id}, null,
        {quest: q, progress: row, action: {kind: 'consume', target: step.target, branch: step}});
      if (proof?.accountId !== account || proof.storyVerified !== true) throw httpError(403, 'not_eligible');
      await ledger(tx, account, account + ':' + key, 'story_meal', -dish.price, 'none', 'expense');
      await health.consumeTx(tx, account, {kind: 'food', id: dish.foodId, key});
      await settleChapterStep(tx, account, q, row, {kind: 'consume', target: step.target, serverAt: proof.serverAt, eventId: key}, {firstMeal: dish.foodId});
      return {ok: true, chapterId: q.v2.chapter, stepId: step.id};
    });
    if (!result.replay) service(bus)?.emit('v2.story.progress', {accountId: account, chapterId: result.chapterId, stepId: result.stepId});
    return result;
  }
  async function hireHelper(account, body, ctx) {
    if (!body || Object.keys(body).length !== 1 || typeof body.optionId !== 'string') throw httpError(400, 'bad_request');
    if (!playable(ctx)) throw httpError(403, 'not_eligible');
    const shop = service(shop4), contacts = service(npcRel);
    if (!shop || !contacts) throw httpError(503, 'service_unavailable');
    // Shop4's account/lot lock also serializes invitations with phone commands,
    // release/reclaim and quest claims. The assignment and story receipt commit together.
    return shop.locked([account], async (tx, emits) => {
      const row = await savedScene(tx, account, 'v2story.ch5.s03');
      const definition = chapterDefinition(row?.choices?.definition), npc = helperForOption(definition, body.optionId);
      if (!npc) throw httpError(403, 'not_eligible');
      const previous = row.choices.chapterHire;
      if (previous && previous.npcId === npc) return {ok: true, replay: true, ...previous};
      const legacyHire = pendingLegacyHire(row);
      const step = legacyHire ? definition.steps.at(-1) : chapterStep(definition, row.stepId);
      if ((!legacyHire && row.status !== 'active') || step?.fact.what !== 'shop_helper') throw httpError(403, 'not_eligible');
      const at = Math.floor(now());
      if (!helperAvailable(contacts.npcState(npc, at))) throw httpError(409, 'helper_unavailable');
      const triKyNpcIds = (await tx.query('SELECT npc_id,points FROM v2_npc_rel WHERE account_id=$1', [account])).rows
        .filter(r => triKyEligible(r.points)).map(r => r.npc_id);
      if (!triKyNpcIds.includes(npc)) throw httpError(409, 'helper_not_tri_ky');
      await shop.flush(tx, account);
      const before = await shop.accrue(tx, account, await shop.read(tx, account), at, emits);
      const assignment = helperAssignment(Object.values(before.lots), account, npc);
      if (!assignment) throw httpError(409, 'helper_limit');
      const intent = {kind: 'helper_npcs', requestId: randomUUID(), ...assignment};
      await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['shop4:' + assignment.lotId]);
      const change = applyShopIntent(shop.tables, before, account, intent, {now: at, triKyNpcIds});
      if (!change.ok) throw httpError(409, change.code);
      const hire = {npcId: npc, lotId: change.lotId, requestId: intent.requestId};
      await shop.pay(tx, change.moves);
      await shop.save(tx, before, change.state);
      await shop.flush(tx, account);
      const result = {ok: true, kind: intent.kind, lotId: change.lotId, state: {...shopView(shop.tables, change.state, account, at), helperCandidates: triKyNpcIds}};
      await tx.query('INSERT INTO v2_shop4_commands(account_id,request_id,intent,result) VALUES($1,$2,$3,$4)', [account, intent.requestId, intent, result]);
      const event = {kind: 'own', fact: step.fact, serverAt: at, eventId: 'hire:' + intent.requestId};
      const active = legacyHire ? {...row, status: 'active', stepId: step.id} : row;
      await settleChapterStep(tx, account, definition, active, event, {chapterHire: hire, preferredHelper: preferredHelper(definition, row)});
      emits.push(['v2.story.progress', {accountId: account, chapterId: definition.v2.chapter, stepId: step.id}]);
      return {ok: true, ...hire};
    });
  }
  async function choose(account, body, ctx) {
    if (!validChoice(body, tables)) throw httpError(400, 'bad_request');
    if (!playable(ctx)) throw httpError(403, 'not_eligible');
    const replay = await withClock(account, async (q, clock) => {
      const previous = await origin(q, account);
      if (previous) {
        if (previous.origin !== body.origin) throw httpError(409, 'already_chosen');
        return true;
      }
      const legacyAccount = await legacy(q, account);
      const used = clock.seconds ?? Number((await q.one('SELECT seconds FROM playtime_daily WHERE account_id=$1 AND day=$2::date', [account, clock.day]))?.seconds ?? 0);
      const chosenAt = new Date(clock.at);
      await q.query(`INSERT INTO v2_account(account_id,origin,v2_started_at) VALUES($1,$2,$3)
        ON CONFLICT(account_id) DO UPDATE SET origin=EXCLUDED.origin,v2_started_at=COALESCE(v2_account.v2_started_at,EXCLUDED.v2_started_at)`, [account, body.origin, chosenAt]);
      await q.query(`INSERT INTO v2_origin(account_id,origin,chosen_at,legacy_account,base_used_s,items)
        VALUES($1,$2,$3,$4,$5,$6)`, [account, body.origin, chosenAt, legacyAccount, used, JSON.stringify(starterItems(tables, body.origin))]);
      const row = await q.one('SELECT * FROM onboarding WHERE account_id=$1', [account]);
      if (!row?.finished) {
        const state = { step: row ? `T${row.step}` : 'T0', skipped: TUTORIAL_STEPS.filter((_, i) => (row?.skipped ?? 0) & (1 << i)).map(step => step.id),
          finished: false, starterGranted: !!row?.starter_granted_at, appearancePending: row?.appearance_pending ?? true };
        await createQuest3Store({ ...q, tx: fn => fn(q) }).saveOnboarding(account,
          tutorialTransition(state, { type: 'skipAll' }).state, { expectedRevision: Number(row?.revision ?? 0) });
      }
      return false;
    });
    await advanceFacts(account);
    return view(account, replay);
  }
  async function originBonus(account, jobId) {
    return withClock(account, async (q, clock) => {
      const row = await origin(q, account);
      if (!row) return false;
      const b = await bonus(q, account, row, clock);
      return b.active && originBonusActive(tables, { origin: row.origin, jobId, playedSinceChoiceS: b.played });
    });
  }
  async function rollDays() {
    const rows = (await db.query('SELECT account_id FROM v2_origin WHERE bonus_expired_at IS NULL ORDER BY account_id')).rows;
    for (const row of rows) await db.tx(async q => {
      // Banned accounts still need their historical time retained. Reusing the
      // public active-account guard would abort the whole day's roll at one ban.
      if (!await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [row.account_id])) return;
      const saved = await origin(q, row.account_id);
      await bonus(q, row.account_id, saved, { day: vnDay(now()), seconds: null });
    });
  }
  return Object.freeze({ async state(account) { await advanceFacts(account); return view(account); },
    choose, eatMeal, hireHelper, originBonus, advanceFacts, consumeEvent, rollDays });
}

export const ORIGIN_BUS_KINDS = Object.freeze(['v2.legacy.jobs3.shift_paid', 'v2.shift.done',
  'v2.legacy.economy.purchase', 'v2.so.seen', 'v2.so.confirmed']);

export async function registerOrigin(app) {
  if (!v2On(app)) return;
  if (app.has('v2origin')) return app.get('v2origin');
  const get = name => app.has(name) ? app.get(name) : null;
  const svc = createOrigin({ db: app.db, tables: await loadOriginTables(), playtime: () => get('playtime'),
    quest3: () => get('quest3'), needs: () => get('needs'), shop4: () => get('shop4'), npcRel: () => get('npcRel'), authority: () => get('quest3Authority'), bus: () => get('v2bus'), now: () => app.nowMs?.() ?? Date.now() });
  let attached = false, stopped = false, attempts = 0, retry;
  const off = [];
  const warn = () => app.log?.warn?.('v2 origin service unavailable');
  const chapterPorts = Object.freeze({
    canServeMeal: () => typeof get('needs')?.consumeTx === 'function',
    regionAccess: (tx, account) => get('worldV2')?.regionAccess?.(tx, account),
  });
  function attach() {
    if (!stopped) get('quest3')?.bindChapterPorts?.(chapterPorts);
    if (stopped || attached || !app.has('v2bus')) return attached;
    const bus = app.get('v2bus');
    for (const kind of ORIGIN_BUS_KINDS) off.push(bus.on(kind, payload => { svc.consumeEvent(kind, payload).catch(warn); }));
    attached = true;
    retry?.();
    return true;
  }
  const publicService = Object.freeze(Object.fromEntries(Object.entries(svc).map(([name, fn]) =>
    [name, (...args) => { attach(); return fn(...args); }])));
  app.provide('v2origin', publicService);
  function startup() {
    if (stopped || attach()) return;
    if (++attempts >= 60) { warn(); return; }
    retry = app.timers.after(1000, startup);
  }
  retry = app.timers.after(0, startup);
  const daily = app.timers.every(86400000, 'v2_origin_days', () => { attach(); return svc.rollDays(); });
  app.onStop(() => { stopped = true; retry?.(); daily(); for (const stop of off) stop(); });
  async function identity(req, { readOnly = false } = {}) {
    if (app.config.quest3?.enabled !== true) throw httpError(404, 'unsupported');
    const h = req.headers.authorization ?? '', token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
    if (!token || token.length > 4096 || !app.has('auth')) throw httpError(401, 'unauthorized');
    const claims = await app.get('auth').verifyAccess(token).catch(() => null);
    if (!isUuid(claims?.sub)) throw httpError(401, 'unauthorized');
    const row = await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1', [claims.sub]);
    if (row?.status !== 'active') throw httpError(401, 'unauthorized');
    if (row.age_band === 'u12') throw httpError(403, 'not_eligible');
    if (!app.has('quest3Authority')) throw httpError(503, 'service_unavailable');
    const ctx = await app.get('quest3Authority').context(claims.sub);
    if (!ctx) throw httpError(503, 'service_unavailable');
    // đọc trạng thái nguồn gốc không bị chặn bởi giới hạn giờ chơi/ngày (như quest3); chọn nguồn gốc thì có
    if (!(readOnly ? (ctx.canPlay === true || ctx.dailyLimitReached === true) && ctx.age !== 'u12' && !(typeof ctx.age === 'number' && ctx.age < 12) : playable(ctx))) throw httpError(403, 'not_eligible');
    return { account: claims.sub, ctx };
  }
  async function safely(fn) {
    try { return await fn(); }
    catch (error) {
      if (error.status) throw error;
      if (error.message === 'stale_revision') throw httpError(409, 'stale_revision');
      if (error.message === 'insufficient_funds') throw httpError(409, 'insufficient_funds');
      if (['account_unavailable', 'not_eligible'].includes(error.message)) throw httpError(403, 'not_eligible');
      throw httpError(503, 'service_unavailable');
    }
  }
  app.http.get('/v1/origin', req => safely(async () => {
    const { account } = await identity(req, { readOnly: true });
    return publicService.state(account);
  }));
  app.http.post('/v1/origin/choose', req => safely(async () => {
    const { account, ctx } = await identity(req);
    return publicService.choose(account, req.json, ctx);
  }), { bodyLimit: 512 });
  app.http.post('/v1/origin/helper', req => safely(async () => {
    const {account, ctx} = await identity(req);
    return publicService.hireHelper(account, req.json, ctx);
  }), {bodyLimit: 512});
  app.http.post('/v1/origin/meal', req => safely(async () => {
    const {account, ctx} = await identity(req);
    return publicService.eatMeal(account, req.json, ctx);
  }), {bodyLimit: 512});
  return publicService;
}
