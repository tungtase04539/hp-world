import { freezeData, rankOf, shiftPay, dailyCap } from '../econ.js';
import { LEGACY_MAPS, SO_PAGE_IDS } from '../ids.js';
import { npcId, REL_LEVELS, relLevel } from '../npc.js';
import { BUS_EVENTS, validateBusEvent } from '../bus_events.js';
import { validFact, factMatchesEvent } from '../../quest3.js';
import { GROUP_IDS } from './ids.js';

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const natural = value => Number.isSafeInteger(value) && value >= 0;
const positive = value => natural(value) && value > 0;
const rankIndex = (tables, id) => (tables?.ranks?.rows ?? []).findIndex(row =>
  row.id === id && rankOf(row.minLevel, { hasVenue: row.requiresVenue }) === id);
const levelIndex = id => REL_LEVELS.findIndex(row => relLevel(row.min) === id);
const groupId = id => GROUP_IDS[id] ?? (Object.values(GROUP_IDS).includes(id) ? id : null);
const canonicalNpc = id => typeof id === 'string' && id.startsWith('npc.') ? npcId(id.slice(4)) : npcId(id);
function rankedJobs(facts, tables, minimum) {
  const required = rankIndex(tables, minimum);
  if (required < 0 || !record(facts?.ranks)) return [];
  return (tables?.jobs?.rows ?? []).filter(job => {
    const actual = rankIndex(tables, facts.ranks[job.id]), cap = rankIndex(tables, job.rankCap);
    return actual >= required && actual <= cap;
  });
}

// Unknown observations never open a gate. No global release date participates.
export const evalRequirement = Object.freeze((req, facts, tables) => {
  if (!record(req) || !record(facts)) return false;
  switch (req.kind) {
    case 'chapter_done': {
      if (!Array.isArray(facts.chaptersDone) || typeof req.id !== 'string') return false;
      const id = req.id === 'ch0' && tables?.economy?.origins?.some(row => row.id === facts.origin)
        ? `ch0_${facts.origin}` : req.id === 'ch0' ? null : req.id;
      return id !== null && facts.chaptersDone.includes(id);
    }
    case 'rank': {
      const jobs = rankedJobs(facts, tables, req.rank);
      if (req.groups === undefined) return jobs.length > 0;
      return Array.isArray(req.groups) && req.groups.length > 0 &&
        req.groups.every(group => groupId(group) !== null && jobs.some(job => job.group === groupId(group)));
    }
    case 'rel_count': {
      const required = levelIndex(req.level);
      return required >= 0 && positive(req.count) && record(facts.relLevels) &&
        Object.entries(facts.relLevels).filter(([id, level]) => canonicalNpc(id) === id && levelIndex(level) >= required).length >= req.count;
    }
    case 'rel': {
      const id = canonicalNpc(req.npc), required = levelIndex(req.level);
      return typeof id === 'string' && required >= 0 && record(facts.relLevels) && levelIndex(facts.relLevels[id]) >= required;
    }
    case 'quality_shifts':
      return req.min === 1 && positive(req.count) && natural(facts.qualityShifts) && facts.qualityShifts >= req.count;
    case 'owns':
      return ['room', 'cart', 'stall', 'front', 'vehicle'].includes(req.what) && facts.owns?.[req.what] === true;
    case 'reputation':
      return natural(req.min) && natural(facts.reputation) && facts.reputation >= req.min;
    case 'shop_level':
      return positive(req.min) && natural(facts.shopLevel) && facts.shopLevel >= req.min;
    case 'any':
      return Array.isArray(req.of) && req.of.length > 0 && req.of.some(child => evalRequirement(child, facts, tables));
    default: return false;
  }
});
export const chapterGates = Object.freeze((chapters, sides, facts, tables) => freezeData(Object.fromEntries(
  [...(Array.isArray(chapters) ? chapters : []), ...(Array.isArray(sides) ? sides : [])].map(row => [row.id,
    Array.isArray(row.requires) && row.requires.every(req => evalRequirement(req, facts, tables))]))));

export const requirementFact = Object.freeze(req => {
  if (!record(req)) return null;
  let step;
  if (req.kind === 'rank') step = { kind: 'job_rank', fact: { rank: req.rank,
    ...(req.groups ? { groups: req.groups.map(groupId) } : { anyJob: true }) } };
  if (req.kind === 'owns') step = { kind: 'own', fact: { what: req.what } };
  if (req.kind === 'rel_count') step = { kind: 'npc_level', fact: { level: req.level, count: req.count } };
  if (req.kind === 'rel') step = { kind: 'npc_level', fact: { npcId: canonicalNpc(req.npc), level: req.level } };
  if (req.kind === 'quality_shifts') step = { kind: 'quality_streak', fact: { min: req.min, count: req.count } };
  return step && validFact(step.kind, step.fact) ? freezeData(step) : null;
});

// Only state-step owners may turn this predicate into an observation. In
// particular, a rank snapshot is never evidence that a job was completed.
export const factMet = Object.freeze((fact, facts, tables) => {
  if (!record(fact) || !record(facts)) return false;
  if (validFact('job_rank', fact)) {
    const jobs = rankedJobs(facts, tables, fact.rank);
    return fact.groups ? evalRequirement({ kind: 'rank', rank: fact.rank, groups: fact.groups }, facts, tables)
      : fact.anyJob === true ? jobs.length > 0 : jobs.some(job => fact.jobIds.includes(job.id));
  }
  if (validFact('own', fact)) return evalRequirement({ kind: 'owns', what: fact.what }, facts, tables);
  if (validFact('npc_level', fact)) return fact.npcId
    ? evalRequirement({ kind: 'rel', npc: fact.npcId, level: fact.level }, facts, tables)
    : evalRequirement({ kind: 'rel_count', level: fact.level, count: fact.count }, facts, tables);
  if (validFact('quality_streak', fact)) return evalRequirement({ kind: 'quality_shifts', ...fact }, facts, tables);
  return false;
});
export const stateEventForStep = Object.freeze((step, facts, tables) => {
  if (!['job_rank', 'own', 'npc_level', 'quality_streak'].includes(step?.kind) ||
      !validFact(step.kind, step.fact) || !factMet(step.fact, facts, tables)) return null;
  const event = { kind: step.kind, fact: structuredClone(step.fact) };
  return factMatchesEvent(step.fact, event) ? freezeData(event) : null;
});

// The host routes committed receipts to their account, adds eventId/serverAt,
// and persists deduplication. A returned fragment is not authentication.
export const busEventForStep = Object.freeze((step, kind, payload, facts, tables) => {
  if (!step || !validFact(step.kind, step.fact) || !Object.hasOwn(BUS_EVENTS, kind) || validateBusEvent(kind, payload) !== true) return null;
  let observed;
  if (step.kind === 'job' && ['v2.legacy.jobs3.shift_paid', 'v2.shift.done'].includes(kind)) {
    if (kind === 'v2.shift.done' && payload.valid !== true) return null;
    const job = kind === 'v2.shift.done' ? payload.jobId : LEGACY_MAPS.jobs[payload.jobId];
    if (!tables?.jobs?.rows?.some(row => row.id === job)) return null;
    observed = { bus: kind, jobId: job };
    const rank = facts?.ranks?.[job];
    if (rankedJobs(facts, tables, rank).some(row => row.id === job)) observed.rank = rank;
    // Neither current shift bus payload carries group participation evidence.
  } else if (step.kind === 'buy' && kind === 'v2.legacy.economy.purchase') {
    observed = { bus: kind, what: payload.itemId };
  } else if (step.kind === 'v2_bus' && kind === 'v2.so.confirmed') {
    const category = step.fact.category, page = SO_PAGE_IDS[category];
    if (!page || !payload.entryId.startsWith(`so.${page}.`)) return null;
    observed = { bus: kind, category, entryId: payload.entryId };
  } else return null;
  const event = { kind: step.kind, fact: observed };
  return factMatchesEvent(step.fact, event) ? freezeData(event) : null;
});

// A quote only; the authority credits the unified wallet exactly once on claim.
export const taskPay = Object.freeze((tables, pay, args = {}) => {
  if (!Number.isFinite(pay?.payMinutes) || pay.payMinutes <= 0 || rankIndex(tables, args.rank) < 0) return 0;
  return shiftPay(tables.economy, { ...args, seconds: pay.payMinutes * 60,
    dailyCap: dailyCap(tables.economy, args.accountAgeMs) });
});
