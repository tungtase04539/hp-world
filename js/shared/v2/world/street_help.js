import { freezeData, ruleError } from '../econ.js';
import { gameTime, gameHourFloat, realMsUntilGameHour } from '../clock.js';
import { mechanicPlugin } from '../jobs/service/mechanic.js';
import { musicianPlugin } from '../jobs/service/musician.js';
import { createJobHost } from '../jobs/host.js';
import { npcStateAt } from '../npc_schedule.js';
import { createStreetShelter } from '../npc80/shelter.js';
import { streetEventsAt } from './street.js';
import { zoneOf } from './objects.js';
import { validNow } from './geo.js';

export const STREET_HELP_VERSION = 'street-help/1';

// PLAN_NEXT7 implementation mapping. Kept equal to street_help.json by tests;
// callers supply that policy explicitly, so shared rules never load content.
const policy = freezeData({ schema: 'street-help-policy/1', rows: [
  { eventType: 'xe_chet_may', zone: 'K2', leadNpcId: 'npc.n18_chu_tam', action: 'repair_vehicle' },
  { eventType: 'xe_chet_may', zone: 'K5', leadNpcId: 'npc.n45_anh_dat', action: 'repair_vehicle' },
  { eventType: 'dem_nhac', zone: 'K1', leadNpcId: 'npc.n04_chi_mai', action: 'play_music' },
] });
const identityKeys = ['id', 'type', 'zone', 'gameDay', 'startHour', 'endHour'];
const dataKeys = ['policy', 'tables', 'records', 'anchors', 'paths'];
const tableKeys = ['jobs', 'economy', 'ranks', 'events', 'world_v2', 'objects', 'transit_geo'];
const makeKeys = ['occurrence', 'seed', 'nowMs', 'position', 'raining', 'data'];
const scoreKeys = ['task', 'events', 'elapsedMs', 'occurrence', 'nowMs', 'position', 'raining', 'data', 'leadNpcId'];
const shelterSources = new WeakMap();
function shelterFor(tables) {
  if (!shelterSources.has(tables)) shelterSources.set(tables, createStreetShelter(tables));
  return shelterSources.get(tables);
}
const plain = value => value !== null && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const exact = (value, keys) => plain(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor?.enumerable === true && Object.hasOwn(descriptor, 'value');
});

/** Finite JSON data only. Descriptors avoid invoking getters or toJSON hooks.
 * An ancestor set rejects cycles while allowing repeated references to data.
 */
function canonicalJSON(value, ancestors = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  const array = Array.isArray(value);
  if ((!array && !plain(value)) || ancestors.has(value)) throw new TypeError('street_help_json');
  const descriptors = Object.getOwnPropertyDescriptors(value), keys = Reflect.ownKeys(descriptors);
  if (keys.some(key => typeof key !== 'string')) throw new TypeError('street_help_json');
  ancestors.add(value);
  try {
    if (array) {
      if (Object.getPrototypeOf(value) !== Array.prototype || keys.length !== value.length + 1) throw new TypeError('street_help_json');
      const parts = [];
      for (let i = 0; i < value.length; i++) {
        const descriptor = descriptors[i];
        if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) throw new TypeError('street_help_json');
        parts.push(canonicalJSON(descriptor.value, ancestors));
      }
      return '[' + parts.join(',') + ']';
    }
    return '{' + keys.sort().map(key => {
      const descriptor = descriptors[key];
      if (!descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) throw new TypeError('street_help_json');
      return JSON.stringify(key) + ':' + canonicalJSON(descriptor.value, ancestors);
    }).join(',') + '}';
  } finally { ancestors.delete(value); }
}

export function streetHelpLead(typeId, zone) {
  return policy.rows.find(row => row.eventType === typeId && row.zone === zone)?.leadNpcId ?? null;
}

function validPolicy(value) {
  try { return canonicalJSON(value) === canonicalJSON(policy); }
  catch { return false; }
}

function context({ occurrence, nowMs, position, raining, data }) {
  if (!exact(data, dataKeys)) return ruleError('invalid_data');
  if (!validPolicy(data.policy)) return ruleError('invalid_policy');
  if (!tableKeys.every(key => plain(data.tables?.[key])) || !Array.isArray(data.records) || !plain(data.anchors) || !plain(data.paths)) return ruleError('invalid_data');
  if (!validNow(nowMs)) return ruleError('invalid_time');
  if (typeof raining !== 'boolean') return ruleError('invalid_weather');
  const leadNpcId = streetHelpLead(occurrence?.type, occurrence?.zone);
  if (leadNpcId === null) return ruleError('unsupported_event');
  const active = streetEventsAt(data.tables, occurrence.zone, nowMs);
  const matched = Array.isArray(active) && active.find(row => identityKeys.every(key => row[key] === occurrence[key]));
  if (!matched) return ruleError('inactive_occurrence');
  if (!Number.isFinite(position?.x) || !Number.isFinite(position?.z)) return ruleError('invalid_position');
  if (zoneOf(data.tables, position.x, position.z) !== matched.zone) return ruleError('wrong_zone');
  const records = data.records.filter(record => record?.id === leadNpcId), record = records[0];
  if (records.length !== 1 || record.zone !== matched.zone) return ruleError('invalid_npc');
  const states = [nowMs, nowMs - 2000].map(at => npcStateAt(record, data.anchors, data.paths,
    { ...gameTime(at), hourFloat: gameHourFloat(at) }, { raining, shelter: shelterFor(data.tables) }));
  const usable = state => {
    const point = data.anchors.points?.[state.anchorId];
    const weather = state.wet ? 'wet' : 'dry';
    const routeId = data.paths.npcBlocks?.[leadNpcId]?.[weather]?.[state.blockIndex];
    const route = data.paths.routes?.[routeId];
    return state.ok !== false && point?.npcId === leadNpcId && point.zone === matched.zone && route?.to === state.anchorId &&
      route.points?.at(-1)?.[0] === point.x && route.points?.at(-1)?.[1] === point.z;
  };
  if (!states.some(usable)) return ruleError('invalid_npc');
  if (!states.some(state => usable(state) && state.talkable && Math.hypot(state.x - position.x, state.z - position.z) <= 4)) {
    return ruleError(states.every(state => usable(state) && state.activity === 'sleep') ? 'npc_asleep' : 'npc_too_far');
  }
  return { ok: true, leadNpcId, occurrence: matched, plugin: matched.type === 'dem_nhac' ? musicianPlugin : mechanicPlugin };
}

/** Authority envelope only; producers own intent filtering, retained task/start
 * identity, elapsed time, account ownership and the replay transaction.
 * hoc_viec is the unchanged free training task, not a player rank or payout.
 */
export function makeStreetHelpTask(input) {
  try {
    if (!exact(input, makeKeys)) return ruleError('invalid_request');
    const checked = context(input);
    if (!checked.ok) return checked;
    const task = checked.plugin.makeTask(input.seed, 'hoc_viec');
    if (task.ok === false) return ruleError('invalid_task');
    const minimumMs = checked.plugin.minDurationS(task) * 1000;
    // The matched row is active today, so endHour=24 also works at midnight.
    const remainingMs = realMsUntilGameHour(input.nowMs, checked.occurrence.endHour % 24);
    if (!Number.isFinite(minimumMs) || minimumMs <= 0) return ruleError('invalid_task');
    if (remainingMs < minimumMs) return ruleError('insufficient_time');
    return freezeData({ ok: true, leadNpcId: checked.leadNpcId, task });
  } catch { return ruleError('invalid_input'); }
}

export function scoreStreetHelp(input) {
  try {
    if (!exact(input, scoreKeys)) return ruleError('invalid_request');
    const checked = context(input);
    if (!checked.ok) return checked;
    if (input.leadNpcId !== checked.leadNpcId) return ruleError('lead_mismatch');
    const { task, events, elapsedMs, data } = input;
    if (!plain(task)) return ruleError('invalid_task');
    // Verify the retained task's full rules and bounds against the unchanged
    // generator. Evaluate the retained task itself, never a submitted summary.
    const { plugin } = checked;
    const expected = plugin.makeTask(task.seed, 'hoc_viec');
    if (expected.ok === false || canonicalJSON(task) !== canonicalJSON(expected)) return ruleError('invalid_task');
    const minimumMs = plugin.minDurationS(task) * 1000;
    if (!Number.isFinite(elapsedMs) || elapsedMs < minimumMs || elapsedMs > task.maxDurationMs) return ruleError('invalid_duration');
    if (!Array.isArray(events) || events.length > task.logLimits.maxEvents) return ruleError('invalid_events');
    canonicalJSON(events);
    const evaluation = createJobHost({ tables: data.tables, plugins: [plugin] }).evaluate({
      jobId: plugin.id, task, events, elapsedS: elapsedMs / 1000,
    });
    if (evaluation.valid !== true || plugin === mechanicPlugin && mechanicPlugin.score(events, task).state?.completed !== true) return ruleError('invalid_score');
    return freezeData({ ok: true, leadNpcId: checked.leadNpcId });
  } catch { return ruleError('invalid_input'); }
}

// SHA-256's standard round constants and initial state. All arithmetic below
// is synchronous uint32 work over the canonical JSON's UTF-8 bytes.
const roundConstants = Object.freeze([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const rotate = (word, bits) => word >>> bits | word << 32 - bits;

/** Hash data, not summaries: taskHash = streetHelpHash(task); proofHash =
 * streetHelpHash({helpId,accountId,occurrenceId,leadNpcId,startedAt,events}).
 * The producer supplies those identity fields and the raw accepted actions.
 * Throws TypeError for values outside finite JSON data.
 */
export function streetHelpHash(value) {
  const bytes = new TextEncoder().encode(canonicalJSON(value));
  const padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
  padded.set(bytes); padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bytes.length / 0x20000000));
  view.setUint32(padded.length - 4, bytes.length * 8 >>> 0);
  const hash = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const words = new Uint32Array(64);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) words[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i++) {
      const x = words[i - 15], y = words[i - 2];
      const s0 = rotate(x, 7) ^ rotate(x, 18) ^ x >>> 3;
      const s1 = rotate(y, 17) ^ rotate(y, 19) ^ y >>> 10;
      words[i] = words[i - 16] + s0 + words[i - 7] + s1;
    }
    let [a, b, c, d, e, f, g, h] = hash;
    for (let i = 0; i < 64; i++) {
      const s1 = rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25);
      const choose = e & f ^ ~e & g;
      const t1 = h + s1 + choose + roundConstants[i] + words[i] >>> 0;
      const s0 = rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22);
      const majority = a & b ^ a & c ^ b & c;
      const t2 = s0 + majority >>> 0;
      h = g; g = f; f = e; e = d + t1 >>> 0;
      d = c; c = b; b = a; a = t1 + t2 >>> 0;
    }
    const state = [a, b, c, d, e, f, g, h];
    for (let i = 0; i < 8; i++) hash[i] = hash[i] + state[i] >>> 0;
  }
  return hash.map(word => word.toString(16).padStart(8, '0')).join('');
}
