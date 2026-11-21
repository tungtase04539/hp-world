import { originRow, bonusGroups, originBonusActive, starterItems } from '../../shared/v2/story/origins.js';
import { chapterGates, stateEventForStep, busEventForStep, taskPay } from '../../shared/v2/story/gates.js';
import { chapterClaims } from '../../shared/v2/story/side_arcs.js';
import { setV2StoryFlag, v2StoryFlags } from '../../shared/v2/story/flags.js';
import { freezeData } from '../../shared/v2/econ.js';
import { vnDay } from '../../shared/v2/clock.js';
import { getV2Enabled, solo } from '../registry.js';
import { chapterDefinition, chapterStep, chapterZones, firstMeal, mealKey, pendingLegacyHire, pendingChapterClaim, legacyReceiptStep, withChapterReceipt, helperForOption, helperAvailable, helperAssignment, preferredHelper } from '../../shared/v2/story/chapter_facts.js';
import regions from '../../../content/v2/zones_ext.json' with {type: 'json'};
import { resolveStoryNpcTarget } from '../../shared/v2/story/npc_targets.js';
import { triKyEligible } from '../../shared/v2/npc80/tri_ky.js';
import { createSoloStoryFactsReader, soloChapterEvent, breakfastMenu } from './story_facts.js';
import { createSoloNpcCompletions } from './npc_completions.js';

/** Solo authority, injected into the existing quest save/runtime by useV2.
 * @param {object} options
 * @param {{accountId?:string, records:ReadonlyArray<object>}} [options.npcFacts] Trusted optional NPC records/account; defaults to the current NPC adapter's ready records/account (legacy adapters use 'solo').
 */
export function createSoloOrigin({ getState, save, tables, now = Date.now, storyContext, registry = { enabled: getV2Enabled, solo }, npcFacts }) {
  let api, lastAt = now(), wasActive = false, pendingS = 0;
  let npcDrainScheduled = false, npcDraining = false;
  const snapshots = new WeakSet();
  const drainNpcClaims = () => {
    if (npcDraining || npcDrainScheduled) return;
    npcDraining = true;
    try {
      if (registry.enabled() !== true || !api?.getDurableState) return;
      // Never retain adapters/store across drains: boot, mode or ownership may
      // have changed while the claim microtask was waiting.
      const wallet = registry.solo('wallet'), owner = registry.solo('origin'), npc = registry.solo('npc');
      if (!wallet || !owner || !npc) return;
      const store = wallet.store, accountId = npcFacts?.accountId === undefined ?
        (Object.hasOwn(npc, 'accountId') ? npc.accountId : 'solo') : npcFacts.accountId;
      if (!store || npc.store !== store || typeof accountId !== 'string' || !accountId) return;
      const agrees = value =>
        (!('store' in value) || value.store === store) && (!('current' in value) || value.current() === true) &&
        (!('accountId' in value) || value.accountId === accountId);
      const leasesAgree = () => {
        if (![wallet, owner, npc, store].every(agrees)) return false;
        if (npcFacts && (('store' in npcFacts && npcFacts.store !== store) ||
            ('current' in npcFacts && npcFacts.current() !== true) ||
            (npcFacts.accountId !== undefined && npcFacts.accountId !== accountId))) return false;
        if (storyContext === undefined) return true;
        const host = storyContext();
        return !!host && host.store === store && agrees(host);
      };
      if (!leasesAgree()) return;
      // owner.state() can call this adapter.state(); guard that re-entry while
      // retaining the existing snapshot ownership check.
      if (!snapshots.has(owner.state())) return;
      const snapshot = npc.state();
      if (snapshot?.status !== 'ready' || ('store' in snapshot && snapshot.store !== store) ||
          ('accountId' in snapshot && snapshot.accountId !== accountId)) return;
      const records = npcFacts === undefined ? snapshot.records : npcFacts.records;
      if (!Array.isArray(records)) return;
      if (!leasesAgree() || registry.enabled() !== true || registry.solo('wallet') !== wallet || registry.solo('origin') !== owner ||
          registry.solo('npc') !== npc) return;
      const result = createSoloNpcCompletions({ store, accountId, records, now,
        getDurableState: () => api.getDurableState() }).drain();
      if (result.applied > 0) {
        const refreshed = npc.refresh?.();
        refreshed?.catch?.(() => {});
      }
    } catch {
      // The durable claim remains pending through unavailable hosts, rollback
      // or a crash. A later state/tick/attach retries without paying the quest.
    } finally { npcDraining = false; }
  };
  const scheduleNpcDrain = () => {
    if (npcDrainScheduled) return;
    npcDrainScheduled = true;
    queueMicrotask(() => { npcDrainScheduled = false; drainNpcClaims(); });
  };
  const enabled = () => {
    try { return storyContext !== undefined || registry.enabled() === true; }
    catch { return true; } // A failing flag resolver must not restore legacy done gates.
  };
  const hostForStory = () => {
    if (storyContext !== undefined) return storyContext();
    if (registry.enabled() !== true) return null;
    const store = registry.solo('wallet')?.store, owner = registry.solo('origin');
    if (!owner || ('store' in owner && owner.store !== store) ||
        ('current' in owner && owner.current() !== true) || !snapshots.has(owner.state())) return null;
    return { store, solo: name => registry.solo(name) };
  };
  const readFacts = createSoloStoryFactsReader({ getState, tables, getDurableState: () => api?.getDurableState?.(), context: hostForStory });
  const played = () => (getState().v2?.playedS ?? 0) + pendingS;
  const legacy = () => getState().v2?.legacy ?? !!(getState().updatedAt || getState().onboarding?.finished ||
    getState().onboarding?.spawnAtStation === false || Object.keys(getState().quests ?? {}).length);
  const progress = () => Object.values(getState().quests ?? {});
  const adapter = {
    attach(questApi) { api = questApi; scheduleNpcDrain(); },
    state() {
      drainNpcClaims();
      const origin = getState().v2?.origin ?? null, row = originRow(tables, origin);
      const snapshot = { origin, legacyAccount: legacy(), mentor: row?.mentor ?? null, items: structuredClone(getState().v2?.items ?? []),
        bonus: { groups: bonusGroups(tables, origin), remainingS: row ? Math.max(0, tables.economy.origin.firstPlayedHours * 3600 - played()) : 0,
          active: (tables.jobs?.rows ?? []).some(job => adapter.originBonus(job.id)) } };
      snapshots.add(snapshot);
      return snapshot;
    },
    choose(origin) {
      if (getState().v2?.origin) return { ok: false, error: 'already_chosen', data: adapter.state() };
      if (!originRow(tables, origin)) return { ok: false, error: 'bad_request' };
      const old = legacy();
      // Reuse the old entitlement grant; it is already idempotent and does not
      // change the wallet. Never mark unfinished onboarding finished by hand.
      if (!getState().onboarding.finished) {
        if (!api) return { ok: false, error: 'solo_not_attached' };
        const closed = api.act({ type: 'skipAll' });
        if (!closed.ok) return closed;
      }
      const result = save({ ...getState(), v2: { origin, chosenAt: now(), items: starterItems(tables, origin), playedS: 0, legacy: old } });
      if (result.ok) { lastAt = now(); pendingS = 0; }
      return result.ok ? { ok: true, data: adapter.state() } : result;
    },
    originBonus(jobId) {
      return originBonusActive(tables, { origin: getState().v2?.origin, jobId, playedSinceChoiceS: played() });
    },
    tick({ visible = true, running = true } = {}) {
      const at = now(), elapsed = (at - lastAt) / 1000, active = visible && running;
      lastAt = at;
      // Discard suspended-clock gaps, rather than billing a sleeping tab.
      if (getState().v2?.origin && wasActive && active && elapsed > 0 && elapsed <= 30) pendingS += elapsed;
      wasActive = active;
      if (pendingS >= 30 || !active) adapter.flush();
      drainNpcClaims();
      return played();
    },
    flush() {
      if (!pendingS || !getState().v2?.origin) return;
      const amount = pendingS;
      const result = save({ ...getState(), v2: { ...getState().v2, playedS: played() } });
      if (result.ok) pendingS -= amount;
      return result;
    },
    facts() {
      const facts = readFacts();
      if (enabled()) return facts;
      try {
        const ps = progress();
        return freezeData({ ...facts,
          chaptersDone: chapterClaims(tables.chapters ?? []).filter(row => ps.some(p => p.questId === row.lastQuestId && ['done', 'claimed'].includes(p.status))).map(row => row.chapter),
        });
      } catch { return facts; }
    },
    chapterDefinition, chapterStep, pendingChapterClaim, withChapterReceipt,
    chapterEvent(row, step) {
      const host = hostForStory();
      return host ? soloChapterEvent(host, row, step, adapter.facts(), tables, now()) : null;
    },
    eatMeal(questId, foodId, ctx) {
      const row = progress().find(p => p.questId === questId);
      const q = row?.choices?.definition, step = q?.steps.find(s => firstMeal(q, s));
      const dish = breakfastMenu.find(d => d.foodId === foodId);
      const host = hostForStory(), store = host?.store;
      const needs = host?.solo('needs'), funds = host?.solo('wallet');
      if (!step || !dish || !store?.status?.().persistent || needs?.store !== store || funds?.store !== store) return {ok: false};
      const key = mealKey(q, step), paid = store.get('v2needs:solo:receipt:' + key);
      if (paid?.intent?.id === foodId && row.eventIds.includes(key)) return {ok: true, replay: true};
      if (row.status !== 'active' || row.stepId !== step.id || !ctx.presence?.verify(ctx.position, step.target)) return {ok: false};
      const purchaseMeal = () => {
        if (paid) return {ok: paid.intent.id === foodId};
        const debit = funds.wallet.debit(key, dish.price, 'story_meal');
        if (!debit.ok) return debit;
        needs.consume({kind: 'food', id: foodId, key});
        return {ok: true};
      };
      const result = store.tx(purchaseMeal);
      if (!result.ok || !store.status().persistent) return {ok: false};
      adapter.advanceFacts([q]);
      return {ok: progress().some(p => p.questId === questId && p.eventIds.includes(key))};
    },
    chapterZones() {
      const chapter = tables.chapters?.find(c => c.id === 'ch6'), rows = Object.values(api?.getDurableState?.()?.quests ?? {});
      if (!chapter?.scenes.length || !chapter.scenes.every(s => rows.some(p => p.questId === 'v2story.' + s.id &&
          ['done', 'claimed'].includes(p.status)))) return [];
      const host = hostForStory(), world = host?.solo('world');
      if (host?.store?.status?.().persistent !== true || world?.store !== host.store) return [];
      return chapterZones(adapter.facts().chaptersDone, regions, world.regionAccess?.());
    },
    hireHelper(optionId) {
      const row = progress().find(p => p.questId === 'v2story.ch5.s03');
      const q = chapterDefinition(row?.choices?.definition);
      const step = pendingLegacyHire(row) ? q.steps.at(-1) : chapterStep(q, row?.stepId);
      const npc = helperForOption(q, optionId), host = hostForStory(), store = host?.store;
      const shop = host?.solo('shop4'), contacts = host?.solo('npc');
      if (!npc || !store?.status?.().persistent || shop?.store !== store || contacts?.store !== store ||
          contacts.current?.() === false) return {ok: false};
      if (step?.fact?.what !== 'shop_helper') return {ok: store.get('story.ch5.s03.hire')?.npcId === npc, replay: true};
      const assignHelper = () => {
        const prior = store.get('story.ch5.s03.hire');
        if (prior) return {ok: prior.npcId === npc};
        const state = resolveStoryNpcTarget({npcId: npc}, {snapshot: contacts.state?.()});
        const account = Object.hasOwn(contacts, 'accountId') ? contacts.accountId : 'solo';
        if (!helperAvailable(state)) return {ok: false, code: 'helper_unavailable'};
        if (typeof account !== 'string' || !account ||
            !triKyEligible(store.get('npc80:' + account)?.state?.npcs?.[npc]?.points)) return {ok: false, code: 'helper_not_tri_ky'};
        const assignment = helperAssignment(Object.values(store.get('shop4.state')?.lots ?? {}), 'solo', npc);
        if (!assignment) return {ok: false, code: 'helper_limit'};
        const requestId = crypto.randomUUID();
        const hire = shop.command({kind: 'helper_npcs', requestId, ...assignment});
        if (!hire.ok) return hire;
        store.set('story.ch5.s03.hire', {npcId: npc, lotId: assignment.lotId, requestId, at: now()});
        return {ok: true};
      };
      const result = store.tx(assignHelper);
      if (!store.status().persistent) return {ok: false};
      if (result.ok && pendingLegacyHire(row)) {
        const event = adapter.chapterEvent(row, step);
        if (!event) return {ok: false};
        const current = getState(), key = Object.keys(current.quests).find(key => current.quests[key] === row);
        return save({...current, quests: {...current.quests, [key]: {...row, choices: {...row.choices,
          preferredHelper: preferredHelper(q, row), chapterHire: store.get('story.ch5.s03.hire')}, counters: {...row.counters, [step.id]: 1},
          eventIds: [...row.eventIds, event.eventId]}}});
      }
      if (result.ok) adapter.advanceFacts([q]);
      return result;
    },
    v2State() {
      const facts = adapter.facts();
      return { v2Origin: facts.origin, v2Gates: chapterGates(tables.chapters, tables.sides, facts, tables), flags: v2StoryFlags(progress()) };
    },
    storyProgress(row, intent) {
      if (intent.kind !== 'choice') return row;
      const d = row.choices?.dialogueDefinition, node = d?.nodes.find(n => n.id === row.choices?.dialogue?.nodeId);
      const npc = helperForOption(row.choices?.definition, intent.optionId);
      if (npc && node?.options?.some(o => o.id === intent.optionId)) return {...row, choices: {...row.choices, preferredHelper: npc}};
      const effect = node?.options.find(o => o.id === intent.optionId)?.effect;
      return effect?.type === 'setLocalFlag' ? { ...row, choices: { ...row.choices,
        flags: setV2StoryFlag({ ...adapter.v2State().flags, ...row.choices.flags }, effect.value, [d]) } } : row;
    },
    advanceFacts(quests) {
      if (!api?.observeQuest) return [];
      const results = [];
      for (const quest of quests) {
        const old = progress().find(p => p.questId === quest.id && legacyReceiptStep(p));
        if (old) {
          const proof = adapter.chapterEvent(old, legacyReceiptStep(old));
          if (proof) {
            const current = getState(), key = quest.id + ':' + old.cycle;
            const saved = save({...current, quests: {...current.quests, [key]: withChapterReceipt(old, proof)}});
            if (saved.ok) results.push(saved);
          }
          continue;
        }
        for (let guard = 0; guard < quest.steps.length; guard++) {
          const row = progress().find(p => p.questId === quest.id && p.status === 'active');
          if (!row) break;
          const definition = chapterDefinition(row?.choices?.definition ?? quest), step = definition.steps.find(s => s.id === row?.stepId);
          const fragment = chapterStep(definition, step?.id) ? adapter.chapterEvent(row, step) : stateEventForStep(step, adapter.facts(), tables);
          if (!row || !fragment) break;
          const result = api.observeQuest(definition, { verified: true, serverAt: now(), eventId: `fact:${quest.id}:${step.id}:${row.cycle}`, ...fragment });
          if (!result.ok || !result.events?.length && !progress().some(p => p.questId === quest.id && p.eventIds.includes(fragment.eventId))) break;
          results.push(result);
        }
      }
      return results;
    },
    // A feature adapter may forward a real committed solo receipt here. A UI
    // click/photo notification is never promoted into economic evidence.
    observeBus(quests, kind, payload, receiptId) {
      if (!api?.observeQuest || typeof receiptId !== 'string' || !receiptId) return [];
      return quests.flatMap(q => {
        const row = progress().find(p => p.questId === q.id && p.status === 'active');
        if (!row) return [];
        const definition = chapterDefinition(row?.choices?.definition ?? q), step = definition.steps.find(s => s.id === row?.stepId);
        if (chapterStep(definition, step?.id)) return payload?.accountId === 'solo' ? adapter.advanceFacts([definition]) : [];
        const fragment = busEventForStep(step, kind, payload, adapter.facts(), tables);
        return fragment ? [api.observeQuest(definition, { ...fragment, verified: true, serverAt: now(), eventId: `bus:${kind}:${receiptId}` })] : [];
      });
    },
    claimMoney(q) {
      if (!q.v2?.pay) return q.rewards.money ?? 0;
      const s = getState(), day = vnDay(now());
      // This base stores jobs3 XP/level, but no paid-job daily ledger. Only
      // recorded street-work receipts can be summed until G2/G20 provide it.
      const earnedToday = (s.v2?.earnings ?? []).filter(row => row.day === day).reduce((sum, row) => sum + row.money, 0);
      const firstPlay = s.firstPlayedAt ?? s.v2?.chosenAt;
      return taskPay(tables, q.v2.pay, { rank: adapter.facts().ranks[q.v2.pay.jobId] ?? 'hoc_viec', quality: 1,
        minutesWorkedToday: 0, earnedToday, accountAgeMs: Number.isFinite(firstPlay) ? Math.max(0, now() - firstPlay) : 0 });
    },
    claimChanges(q, row, money) {
      if (q.v2?.pay) scheduleNpcDrain();
      if (!q.v2?.pay || !getState().v2?.origin) return {};
      return { v2: { ...getState().v2, earnings: [...(getState().v2.earnings ?? []),
        { questId: q.id, cycle: row.cycle, day: vnDay(now()), money }] } };
    },
  };
  return Object.freeze(adapter);
}
