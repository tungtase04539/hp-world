import { originRow, bonusGroups, originBonusActive, starterItems } from '../../shared/v2/story/origins.js';
import { chapterGates, stateEventForStep, busEventForStep, taskPay } from '../../shared/v2/story/gates.js';
import { chapterClaims } from '../../shared/v2/story/side_arcs.js';
import { setV2StoryFlag, v2StoryFlags } from '../../shared/v2/story/flags.js';
import { freezeData } from '../../shared/v2/econ.js';
import { vnDay } from '../../shared/v2/clock.js';
import { getV2Enabled, solo } from '../registry.js';
import { createSoloStoryFactsReader } from './story_facts.js';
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
  const readFacts = createSoloStoryFactsReader({ getState, tables, getDurableState: () => api?.getDurableState?.(),
    context: () => {
      if (storyContext !== undefined) {
        const host = storyContext();
        return { store: host?.store, solo: name => host?.solo?.(name) };
      }
      if (registry.enabled() !== true) return null;
      const store = registry.solo('wallet')?.store, owner = registry.solo('origin');
      if (!owner || ('store' in owner && owner.store !== store) ||
          ('current' in owner && owner.current() !== true) || !snapshots.has(owner.state())) return null;
      return { store, solo: name => registry.solo(name) };
    } });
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
    v2State() {
      const facts = adapter.facts();
      return { v2Origin: facts.origin, v2Gates: chapterGates(tables.chapters, tables.sides, facts, tables), flags: v2StoryFlags(progress()) };
    },
    storyProgress(row, intent) {
      if (intent.kind !== 'choice') return row;
      const d = row.choices?.dialogueDefinition, node = d?.nodes.find(n => n.id === row.choices?.dialogue?.nodeId);
      const effect = node?.options.find(o => o.id === intent.optionId)?.effect;
      return effect?.type === 'setLocalFlag' ? { ...row, choices: { ...row.choices,
        flags: setV2StoryFlag({ ...adapter.v2State().flags, ...row.choices.flags }, effect.value, [d]) } } : row;
    },
    advanceFacts(quests) {
      if (!api?.observeQuest) return [];
      const results = [];
      for (const quest of quests) {
        for (let guard = 0; guard < quest.steps.length; guard++) {
          const row = progress().find(p => p.questId === quest.id && p.status === 'active');
          if (!row) break;
          const definition = row?.choices?.definition ?? quest, step = definition.steps.find(s => s.id === row?.stepId);
          const fragment = stateEventForStep(step, adapter.facts(), tables);
          if (!row || !fragment) break;
          const result = api.observeQuest(definition, { ...fragment, verified: true, serverAt: now(), eventId: `fact:${quest.id}:${step.id}:${row.cycle}` });
          if (!result.ok || !result.events?.length) break;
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
        const definition = row?.choices?.definition ?? q, step = definition.steps.find(s => s.id === row?.stepId);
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
