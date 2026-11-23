import {freezeData} from '../econ.js';
import {npcId} from '../npc.js';
import {extZones} from '../zones.js';
import {SO_PAGE_IDS} from '../ids.js';
import {validateSoEntry} from '../so.js';
import {chapterReceiptScene, factMatchesEvent} from '../../quest3.js';

const helperScene = 'v2story.ch5.s03';
export const musicNightFact = freezeData({bus: 'v2.street_help.succeeded', event: 'dem_nhac'});
const openingRoom = /^v2story\.ch0_[a-z_]+\.s03$/;
export const firstMeal = Object.freeze((q, step) => q?.v2?.source === 'G13b' && openingRoom.test(q.id) &&
  step?.kind === 'consume' && typeof step.target?.landmarkId === 'string');
// The two established breakfast dishes use their G4 menu prices and G10 food IDs.
export const firstMealMenu = Object.freeze(recipes => freezeData(recipes.rows.filter(row => ['banh_da_cua', 'banh_mi_que'].includes(row.foodId))
  .map(({foodId, salePrice}) => ({foodId, price: salePrice}))));
export const mealKey = Object.freeze((q, step) => 'meal:' + q.id + ':' + step.id);
const hireStep = freezeData({id: 'ch5.s03.hire', kind: 'own', fact: {what: 'shop_helper'},
  text: {vi: 'Mời người phụ việc nhận ca', en: 'Invite a shop helper'}});

// Apply the same rules to newly converted scenes and the still-active steps of
// pinned saves. Keep the saved version, dialogue nodes, step IDs and counters.
export const chapterDefinition = Object.freeze(q => {
  if (q?.v2?.source !== 'G13b') return q;
  if (q.id === 'v2story.ch6.s05' && q.version) {
    const festival = q.steps.find(s => s.id === 'ch6.s05.step1' && s.fact?.bus === 'none' && s.fact.from === 'event');
    return festival ? {...q, steps: q.steps.map(s => s === festival ? {...s, fact: musicNightFact} : s)} : q;
  }
  const shift = /^v2story\.ch0_[a-z_]+\.s02$/.test(q.id) ? 'paid_shift'
    : q.id === 'v2story.ch1.s02' ? 'different_group' : q.id === 'v2story.ch2.s02' ? 'owned_vehicle' : null;
  const room = openingRoom.test(q.id);
  if (q.id === helperScene && !q.steps.some(s => s.id === hireStep.id)) return {...q, steps: [...q.steps, hireStep]};
  if (!shift && !room) return q;
  const step = q.steps.find(s => shift ? s.kind === 'job' : s.kind === 'own');
  if (shift ? step?.fact?.chapterShift === shift : step?.fact?.what !== 'room') return q;
  if (!step) return q;
  const fact = shift ? {...step.fact, chapterShift: shift} : {what: 'rented_room'};
  return {...q, steps: q.steps.map(s => s === step ? {...s, fact} : s)};
});

export const chapterStep = Object.freeze((q, id) => {
  if (q?.v2?.source !== 'G13b') return null;
  const s = q.steps.find(step => step.id === id);
  const landmarks = q.id === 'v2story.ch1.s02' && s?.fact?.bus === 'v2.so.confirmed' && s.fact.category === 'dia_danh';
  const festival = q.id === 'v2story.ch6.s05' && s?.fact?.bus === 'v2.street_help.succeeded';
  return firstMeal(q, s) || landmarks || festival || s?.fact?.chapterShift || ['rented_room', 'shop_helper'].includes(s?.fact?.what) ? s : null;
});

export const festivalEvent = Object.freeze((step, receipt) => receipt ?
  {kind: 'v2_bus', fact: step.fact, eventId: 'help:' + receipt.helpId, serverAt: receipt.completedAt} : null);

// A confirmed G16 entry survives reconnect and can count only once, with the
// same identity as the original bus delivery. Imported, unconfirmed marks wait.
export const landmarkEvents = Object.freeze((step, progress, entries, now) => {
  const {bus, category} = step.fact;
  const events = [];
  for (const entry of entries) {
    if (entry?.page !== SO_PAGE_IDS[category] || entry.state !== 'confirmed' || entry.confirmedAt > now || validateSoEntry(entry) !== true) continue;
    const eventId = 'bus:' + bus + ':' + entry.id;
    if (!progress.eventIds.includes(eventId)) events.push({kind: 'v2_bus', fact: {bus, category, entryId: entry.id}, eventId, serverAt: Math.floor(now)});
  }
  return events;
});

// Pre-upgrade, the last dialogue could leave the scene ready to claim before
// shop4 ever received an invitation. Keep the old completed dialogue pinned.
export const pendingLegacyHire = Object.freeze(p => p?.questId === helperScene && p.status === 'done' &&
  p.choices?.definition?.v2?.source === 'G13b' && !p.choices.definition.steps.some(s => s.id === hireStep.id) &&
  !p.choices.chapterHire && !p.counters?.[hireStep.id]);

// A G18 room or job observation could finish the dialogue without satisfying
// the new condition. Keep the dialogue and reconcile the owner receipt.
export const legacyReceiptStep = Object.freeze(p => {
  if (p?.status !== 'done' || !chapterReceiptScene(p.questId) || p.questId === helperScene) return null;
  const q = p.choices?.definition;
  if (q?.v2?.source !== 'G13b') return null;
  if (openingRoom.test(p.questId)) {
    if (p.choices.chapterLeaseReceipt || !q.steps.some(s => s.kind === 'own' && s.fact?.what === 'room')) return null;
    return chapterDefinition(q).steps.find(s => s.fact?.what === 'rented_room') ?? null;
  }
  if (p.choices.chapterShiftReceipt || q.steps.some(s => s.fact?.chapterShift)) return null;
  return chapterDefinition(q).steps.find(s => s.fact?.chapterShift) ?? null;
});
export const pendingChapterClaim = Object.freeze(p => pendingLegacyHire(p) || !!legacyReceiptStep(p));
export const withChapterReceipt = Object.freeze((p, event) => {
  const key = event.fact?.what === 'rented_room' ? 'chapterLeaseReceipt' : event.fact?.chapterShift ? 'chapterShiftReceipt' : null;
  return key ? {...p, choices: {...p.choices, [key]: event.eventId},
    eventIds: p.eventIds.includes(event.eventId) ? p.eventIds : [...p.eventIds, event.eventId]} : p;
});

// The G5 policy selects and checks the player's fleet on both offer and accept
// for these three jobs above apprentice. Their scored task retains the class,
// rank and role. It does not record a vehicle serial number.
export const shiftVehicleKind = Object.freeze((job, rank, task) =>
  ['giao_hang', 'xe_om', 'taxi'].includes(job) && ['tho', 'tho_ca'].includes(rank) &&
  task?.jobId === job && task.rank === rank && task.rental !== true && typeof task.vehicleKind === 'string' &&
  typeof task.role === 'string' ? task.vehicleKind : null);

export const chapterShiftEvent = Object.freeze((step, progress, receipts, tables, vehicleKinds, now) => {
  const since = progress.choices?.stepStartedAt ?? progress.choices?.startedAt;
  const jobs = tables.jobs.rows;
  const ordered = receipts.filter(r => typeof r.id === 'string' && Number.isFinite(r.at) && r.at <= now)
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  const groupOf = id => jobs.find(job => job.id === id)?.group;
  const firstAt = ordered[0]?.at, firstGroup = groupOf(ordered[0]?.job);
  // Never pick a first group by lexical ID when two historic receipts have
  // the same recorded timestamp and disagree about that group.
  const knownFirst = firstGroup && ordered.every(r => r.at !== firstAt || groupOf(r.job) === firstGroup);
  for (const r of ordered) {
    const alreadyCounted = progress.eventIds?.includes(r.id);
    if (progress.status === 'done' && alreadyCounted) {
      if (Number.isFinite(progress.choices?.startedAt) && r.at < progress.choices.startedAt) continue;
    } else if (alreadyCounted || !Number.isFinite(since) || r.at < since) continue;
    const group = groupOf(r.job);
    if (!group) continue;
    if (step.fact.chapterShift === 'paid_shift' && !r.paid) continue;
    if (step.fact.chapterShift === 'different_group' && (!knownFirst || group === firstGroup || r.at === firstAt)) continue;
    if (step.fact.chapterShift === 'owned_vehicle' && (!r.vehicleKind || !vehicleKinds?.includes(r.vehicleKind))) continue;
    const event = {kind: 'job', eventId: r.id, serverAt: r.at, fact: {bus: r.bus, jobId: r.job, rank: r.rank, chapterShift: step.fact.chapterShift}};
    if (factMatchesEvent(step.fact, event)) return freezeData(event);
  }
  return null;
});

export const helperForOption = Object.freeze((definition, optionId) => {
  if (definition?.id !== helperScene || definition.v2?.source !== 'G13b') return null;
  const effect = definition.v2.effects?.[optionId]?.find(e => e.kind === 'helper');
  const id = effect && npcId(effect.npc);
  return typeof id === 'string' ? id : null;
});

export const preferredHelper = Object.freeze((q, p) => {
  const selected = [...(p?.choices?.v2Effects ?? []), ...(p?.choices?.dialogue?.selected ?? [])];
  return p?.choices?.preferredHelper ?? selected.map(item => helperForOption(q, item.optionId)).find(Boolean);
});

export const helperAvailable = Object.freeze(state => state?.talkable === true && state.moving === false &&
  ['home', 'leisure', 'rest', 'social'].includes(state.activity));

export const helperAssignment = Object.freeze((lots, account, npc) => {
  const owned = lots.filter(lot => lot.holder === account && Number.isSafeInteger(lot.helpers) && lot.helpers > 0)
    .sort((a, b) => a.id.localeCompare(b.id));
  const lot = owned.find(l => l.helperNpcIds?.includes(npc)) ?? owned.find(l => (l.helperNpcIds ?? []).length < l.helpers);
  return lot ? {lotId: lot.id, npcIds: [...new Set([...(lot.helperNpcIds ?? []), npc])]} : null;
});

// The world owner supplies playable zones. On the server the launcher's
// release switches also have to be on for each zone it reports.
export const chapterZones = Object.freeze((chaptersDone, registry, access, releaseFlags = access?.flags) => {
  if (!Array.isArray(chaptersDone) || !chaptersDone.includes('ch6') || !registry ||
      !access?.flags || !Array.isArray(access.zoneIds)) return [];
  const rows = extZones(registry, access.flags);
  return Array.isArray(rows) ? rows.filter(row => releaseFlags?.[row.flag] === true && access.zoneIds.includes(row.id)).map(row => row.id) : [];
});
