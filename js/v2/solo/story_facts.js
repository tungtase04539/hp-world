import {chapterShiftEvent, festivalEvent, landmarkEvents, shiftVehicleKind, mealKey, firstMealMenu} from '../../shared/v2/story/chapter_facts.js';
import {listSoloStreetHelpSuccesses} from './street_help.js';
import { freezeData, rankOf } from '../../shared/v2/econ.js';
import { LEGACY_MAPS } from '../../shared/v2/ids.js';
import { jobRankState } from '../../shared/v2/jobs/rank.js';
import { npcId } from '../../shared/v2/npc.js';
import { relLevel } from '../../shared/v2/npc80/rel.js';
import { chapterClaims } from '../../shared/v2/story/side_arcs.js';
import { venuesFor } from '../../shared/v2/jobs/venues.js';
import { PLAYER_REP_VERSION } from '../../shared/v2/rep/player_rep.js';
import { soloNpcProfile } from './npc_identity.js';

import recipes from '../../../content/v2/recipes.json' with {type: 'json'};

export const breakfastMenu = firstMealMenu(recipes);
export const chapterHireKey = id => id === 'solo' ? 'story.ch5.s03.hire' : 'story.ch5.s03.hire:' + id;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const canonicalNpc = id => typeof id === 'string' && id.startsWith('npc.') ? npcId(id.slice(4)) : npcId(id);

/** A synchronous projection of existing solo keys. Resolve the host on every read. */
export function createSoloStoryFactsReader({ getState, tables, context, getDurableState }) {
  return Object.freeze(function read() {
    let state = {}, origin = null, ranks = {}, chaptersDone = [];
    try {
      state = getState() ?? {};
      origin = typeof state.v2?.origin === 'string' ? state.v2.origin : null;
    } catch {}
    try {
      for (const [old, id] of Object.entries(LEGACY_MAPS.jobs)) {
        const job = tables.jobs.rows.find(row => row.id === id);
        const rank = rankOf(state.jobs?.[old]?.level, { rankCap: job?.rankCap });
        if (job && typeof rank === 'string') ranks[id] = rank;
      }
    } catch {}
    // Claims are independent of the availability of the G20 business adapters.
    try {
      const quests = getDurableState?.()?.quests;
      if (record(quests)) chaptersDone = chapterClaims(tables.chapters ?? []).filter(row =>
        Object.values(quests).some(p => p?.questId === row.lastQuestId && p.status === 'claimed')).map(row => row.chapter);
    } catch {}
    const base = { origin, chaptersDone,
      ranks, relLevels: null, qualityShifts: null, owns: null, reputation: null, shopLevel: null };
    try {
      const host = context?.(), store = host?.store;
      if (store?.status?.().persistent !== true) return freezeData(base);
      // Business state() methods can ensure, accrue or pay. Only read raw keys.
      const readDomain = (name, key) => host.solo(name)?.store === store ? store.get(key) : undefined;
      const home = readDomain('home', 'v2home:solo:state');
      const shop = readDomain('shop4', 'shop4.state');
      const fleet = readDomain('fleet', 'fleet.state');
      const jobs = readDomain('jobs4', 'v2.jobs4.account.solo');
      const profile = soloNpcProfile(host.solo('npc'));
      const npc = profile && readDomain('npc', 'npc80:' + profile);
      // NX198's account history belongs to the shared shop adapter, not a board.
      const playerRep = readDomain('shop4', 'player_rep');
      if (store.status().persistent !== true) return freezeData(base);

      const homes = Array.isArray(home?.homes) ? home.homes.filter(h => record(h) &&
        ['ward_bed', 'room', 'apartment', 'townhouse'].includes(h.houseId) && typeof h.hold === 'string' && h.hold.length > 0) : [];
      const lots = record(shop?.lots) ? Object.values(shop.lots).filter(l => record(l) && l.holder === 'solo') : [];
      const vehicles = Array.isArray(fleet?.vehicles) ? fleet.vehicles.filter(v => record(v) &&
        typeof v.id === 'string' && v.id.length > 0 && typeof v.kind === 'string' && v.kind.length > 0) : [];
      const owns = homes.length || lots.length || vehicles.length ? {
        room: homes.some(h => ['room', 'apartment', 'townhouse'].includes(h.houseId)),
        cart: lots.some(l => l.kind === 'cart'), stall: lots.some(l => l.kind === 'stall'),
        front: lots.some(l => l.kind === 'front'), vehicle: vehicles.length > 0,
      } : null;
      const projectedRanks = { ...ranks };
      // The ordinary story tables omit jobs_food. I1's existing jobs adapter
      // exposes the same read-only list as its context, using its prepared tables.
      const ownership = { lots,
        fleet: { licensed: Number.isSafeInteger(fleet?.licensedAt) && fleet.licensedAt >= 0, vehicles: vehicles.length } };
      const adapter = host.solo('jobs4');
      const preparedVenues = !tables.jobs_food && adapter?.store === store &&
        host.solo('shop4')?.store === store && host.solo('fleet')?.store === store ? adapter.venues?.(ownership) : null;
      const venues = Array.isArray(preparedVenues) ? preparedVenues : venuesFor(tables, ownership);
      for (const [old, id] of Object.entries(LEGACY_MAPS.jobs)) {
        if (!venues.includes(id) || typeof projectedRanks[id] !== 'string') continue;
        const job = tables.jobs.rows.find(row => row.id === id);
        projectedRanks[id] = rankOf(state.jobs?.[old]?.level, { hasVenue: true, rankCap: job.rankCap });
      }
      if (record(jobs?.xp)) for (const job of tables.jobs.rows) {
        if (!Object.hasOwn(jobs.xp, job.id)) continue;
        const value = jobs.xp[job.id];
        const xp = typeof value === 'number' || typeof value === 'string' && value.trim() ? Number(value) : NaN;
        const rank = jobRankState(tables, { jobId: job.id, xp, hasVenue: venues.includes(job.id) });
        if (typeof rank.rank === 'string') projectedRanks[job.id] = rank.rank;
        else delete projectedRanks[job.id];
      }
      let relLevels = null;
      if (record(npc?.state?.npcs) && Object.keys(npc.state.npcs).length) {
        relLevels = {};
        for (const [id, row] of Object.entries(npc.state.npcs)) {
          if (canonicalNpc(id) !== id) continue;
          const level = relLevel(row?.points);
          if (typeof level === 'string') relLevels[id] = level;
        }
      }
      const done = Array.isArray(jobs?.tasks) ? jobs.tasks.filter(t => record(t) && t.status === 'done') : [];
      const qualityShifts = done.length ? new Set(done.filter(t => typeof t.taskId === 'string' && t.taskId.length > 0 &&
        t.result?.valid === true && Number.isFinite(t.result.quality) && t.result.quality >= 1).map(t => t.taskId)).size : null;
      const level = record(shop?.accounts?.solo) ? shop.accounts.solo.shopLevel : null;
      const shopLevel = Number.isSafeInteger(level) && level >= 0 ? level : null;
      const reputation = playerRep?.schema === PLAYER_REP_VERSION &&
        Number.isSafeInteger(playerRep.total) && playerRep.total >= 0 &&
        record(playerRep.zones) && Object.values(playerRep.zones).every(value => Number.isSafeInteger(value) && value >= 0) &&
        record(playerRep.receipts) ? playerRep.total : null;
      return freezeData({ ...base, ranks: projectedRanks, owns, relLevels, qualityShifts, reputation, shopLevel });
    } catch { return freezeData(base); }
  });
}

// Read the job receipts only while a protected chapter step is active.
export function soloChapterEvent(host, row, step, facts, tables, now) {
  const store = host?.store;
  if (!step || store?.status?.().persistent !== true) return null;
  const read = (domain, key) => host.solo(domain)?.store === store ? store.get(key) : null;
  if (step.fact?.bus === 'v2.street_help.succeeded') {
    const npc = host.solo('npc'), profile = soloNpcProfile(npc);
    if (!profile || npc.store !== store) return null;
    const since = row.choices?.stepStartedAt ?? row.choices?.startedAt;
    const [receipt] = listSoloStreetHelpSuccesses(store, profile, {limit: 1, matches: r =>
      r.eventType === step.fact.event && r.zone === 'K1' && r.leadNpcId === 'npc.n04_chi_mai' &&
      r.startedAt >= since && r.completedAt <= now});
    return store.status().persistent ? festivalEvent(step, receipt) : null;
  }
  if (step.kind === 'v2_bus') {
    const book = host.solo('so');
    if (!book || book.store && book.store !== store) return null;
    const saved = store.get('hp3d.v2.so.v1');
    const entries = saved?.accounts?.solo?.entries ?? saved?.entries;
    return store.status().persistent && entries ? landmarkEvents(step, row, Object.values(entries), now)[0] ?? null : null;
  }
  if (step.kind === 'consume') {
    const key = mealKey(row.choices.definition, step);
    const meal = read('needs', 'v2needs:solo:receipt:' + key);
    const debit = read('wallet', 'v2.wallet')?.receipts?.[key];
    const dish = breakfastMenu.find(d => d.foodId === meal?.intent?.id);
    return store.status().persistent && dish && meal.intent.kind === 'food' && meal.intent.action === 'consume' &&
      debit?.kind === 'story_meal' && debit.direction === 'debit' && debit.amount === dish.price
      ? {kind: 'consume', target: step.target, eventId: key, serverAt: debit.at} : null;
  }
  if (step.fact.what === 'shop_helper') {
    const profile = soloNpcProfile(host.solo('npc'));
    if (!profile || host.solo('npc').store !== store) return null;
    const hire = read('shop4', chapterHireKey(profile));
    const receipt = hire && read('shop4', 'shop4.receipt.' + hire.requestId);
    const lot = receipt?.result?.state?.places?.find(lot => lot.id === hire.lotId && lot.holder === 'solo');
    return store.status().persistent && (receipt?.npcAccountId ?? 'solo') === profile && receipt?.result?.ok && lot?.helperNpcIds?.includes(hire.npcId)
      ? {kind: 'own', fact: step.fact, eventId: 'hire:' + hire.requestId, serverAt: hire.at} : null;
  }
  if (step.fact.what === 'rented_room') {
    const home = read('home', 'v2home:solo:state');
    return store.status().persistent && home?.homes?.some(h => h.houseId === 'room' && h.hold === 'rent')
      ? {kind: 'own', fact: step.fact, eventId: 'home:' + step.id, serverAt: Math.floor(now)} : null;
  }
  const jobs = read('jobs4', 'v2.jobs4.account.solo'), shifts = read('shop4', 'shop4.shifts');
  const receipts = (jobs?.tasks ?? []).filter(t => t.status === 'done' && t.result?.valid === true && t.result.finished === true &&
    t.result.taskId === t.taskId && t.result.jobId === t.jobId && Number.isSafeInteger(t.result.money) && t.result.money >= 0).map(t => ({
    bus: 'v2.shift.done', id: 'bus:v2.shift.done:' + t.taskId, at: t.finishedAt, job: t.jobId, rank: t.rank, paid: t.result.money > 0,
    vehicleKind: shiftVehicleKind(t.jobId, t.rank, t.task),
  }));
  const wages = read('wallet', 'v2.wallet')?.receipts ?? {};
  for (const [id, shift] of Object.entries(shifts ?? {})) {
    const wage = wages['shop4_counter:' + id];
    if (shift.finished && wage?.kind === 'shop4_counter' && wage.amount > 0) receipts.push({bus: 'v2.shift.done', paid: true,
      id: 'bus:v2.shift.done:' + id, at: wage.at, job: shift.task.jobId, rank: facts.ranks?.[shift.task.jobId] ?? 'hoc_viec'});
  }
  const fleet = step.fact.chapterShift === 'owned_vehicle' ? read('fleet', 'fleet.state') : null;
  return store.status().persistent ? chapterShiftEvent(step, row, receipts, tables,
    fleet?.vehicles?.filter(v => typeof v.id === 'string' && v.id.length).map(v => v.kind), now) : null;
}
