import { freezeData } from '../../shared/v2/econ.js';
import { streetEventsAt } from '../../shared/v2/world/street.js';
import { makeStreetHelpTask, scoreStreetHelp, streetHelpHash } from '../../shared/v2/world/street_help.js';

export const SOLO_STREET_HELP_VERSION = 'street-help/1';

const plain = value => value !== null && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const exact = (value, keys) => plain(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor?.enumerable === true && Object.hasOwn(descriptor, 'value');
});
const token = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(value);
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const hash = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
const time = value => Number.isSafeInteger(value) && value >= 0;
const fail = code => Object.freeze({ ok: false, code });
const keyFor = accountId => 'v2.street_help:' + accountId;
const own = (object, key) => Object.hasOwn(object, key) ? object[key] : undefined;
const rowKeys = ['schema', 'helpId', 'accountId', 'occurrenceId', 'eventType', 'zone', 'leadNpcId', 'status', 'startedAt', 'completedAt', 'taskHash', 'proofHash'];
const occurrenceKeys = ['id', 'type', 'zone', 'gameDay', 'startHour', 'endHour'];
const copyOccurrence = row => Object.fromEntries(occurrenceKeys.map(key => [key, row[key]]));
const validStore = store => store && ['get', 'set', 'tx'].every(key => typeof store[key] === 'function');

function success(row, accountId, helpId) {
  return exact(row, rowKeys) && row.schema === SOLO_STREET_HELP_VERSION && row.status === 'succeeded' &&
    row.accountId === accountId && row.helpId === helpId &&
    ['helpId', 'accountId', 'occurrenceId', 'eventType', 'zone', 'leadNpcId'].every(key => token(row[key])) &&
    time(row.startedAt) && time(row.completedAt) && row.completedAt >= row.startedAt && hash(row.taskHash) && hash(row.proofHash);
}

// Archive readers inspect only this account's committed facts. In particular,
// they need neither current policy nor the pending task and replay envelopes.
export function readSoloStreetHelpSuccess(store, accountId, helpId) {
  if (!validStore(store)) throw new TypeError('street_help_store');
  if (!token(accountId) || !token(helpId)) return null;
  const envelope = store.get(keyFor(accountId));
  const row = envelope?.schema === SOLO_STREET_HELP_VERSION && plain(envelope.helps) ? own(envelope.helps, helpId) : null;
  return success(row, accountId, helpId) ? freezeData(structuredClone(row)) : null;
}

export function listSoloStreetHelpSuccesses(store, accountId, { limit = 128, matches = () => true } = {}) {
  if (!Number.isInteger(limit) || limit <= 0) throw new RangeError('street_help_limit');
  if (!validStore(store)) throw new TypeError('street_help_store');
  if (!token(accountId)) return Object.freeze([]);
  const envelope = store.get(keyFor(accountId));
  if (envelope?.schema !== SOLO_STREET_HELP_VERSION || !plain(envelope.helps)) return Object.freeze([]);
  return freezeData(Object.keys(envelope.helps).sort().filter(id => success(envelope.helps[id], accountId, id) && matches(envelope.helps[id]))
    .slice(0, Math.min(limit, 128)).map(id => structuredClone(envelope.helps[id])));
}

function documentFor(store, accountId) {
  const value = store.get(keyFor(accountId));
  if (value === undefined) return { schema: SOLO_STREET_HELP_VERSION, helps: {}, occurrences: {}, requests: {}, tasks: {} };
  return exact(value, ['schema', 'helps', 'occurrences', 'requests', 'tasks']) && value.schema === SOLO_STREET_HELP_VERSION &&
    ['helps', 'occurrences', 'requests', 'tasks'].every(key => plain(value[key])) ? value : null;
}

/** The host passes the NPC facade's exact store/account/current lease. No store,
 * account or reward authority is manufactured here. All transitions stay sync. */
export function createSoloStreetHelp({ store, accountId, current: lease, data, now, position, weather } = {}) {
  if (!validStore(store) || !token(accountId) || ![lease, now, position, weather].every(fn => typeof fn === 'function')) {
    throw new TypeError('street_help_binding');
  }
  let disposed = false;
  const transact = store.tx.bind(store);
  const lost = new Error('street_help_session_unavailable');
  const current = () => {
    if (!disposed) {
      try {
        disposed = lease() !== true || ('accountId' in store && store.accountId !== accountId) ||
          ('current' in store && store.current() !== true);
      } catch { disposed = true; }
    }
    return !disposed;
  };
  const check = () => { if (!current()) throw lost; };
  const transaction = fn => {
    if (!current()) return fail('session_unavailable');
    try {
      return transact(() => {
        check();
        const doc = documentFor(store, accountId);
        check();
        return doc ? fn(doc) : fail('invalid_state');
      });
    } catch (error) { if (error === lost) return fail('session_unavailable'); throw error; }
  };
  const write = (doc, operation, requestId, fingerprint, reply) => {
    doc.requests[requestId] = { operation, fingerprint, reply };
    check(); store.set(keyFor(accountId), doc); check();
    return freezeData(reply);
  };
  const replay = (doc, requestId, operation, fingerprint) => {
    const receipt = own(doc.requests, requestId);
    if (!receipt) return null;
    check();
    return receipt.operation === operation && receipt.fingerprint === fingerprint ?
      freezeData({ ...receipt.reply, replayed: true }) : fail('intent_conflict');
  };
  const startReply = (helpId, pending, replayed) => ({ ok: true, helpId, occurrenceId: pending.occurrence.id,
    leadNpcId: pending.leadNpcId, startedAt: pending.startedAt, task: pending.task, taskHash: pending.taskHash, replayed });

  function start(intent) {
    if (!current()) return fail('session_unavailable');
    if (!exact(intent, ['occurrenceId', 'requestId']) || !token(intent.occurrenceId) || !uuid(intent.requestId)) return fail('invalid_request');
    const fingerprint = streetHelpHash({ operation: 'start', occurrenceId: intent.occurrenceId });
    return transaction(doc => {
      const repeated = replay(doc, intent.requestId, 'start', fingerprint);
      if (repeated) return repeated;
      const reserved = own(doc.occurrences, intent.occurrenceId), pending = reserved && own(doc.tasks, reserved);
      if (reserved) {
        if (!pending || pending.occurrence?.id !== intent.occurrenceId) return fail('invalid_state');
        return write(doc, 'start', intent.requestId, fingerprint, startReply(reserved, pending, true));
      }
      const startedAt = now();
      if (!time(startedAt)) return fail('invalid_time');
      // Resolve the actual occurrence from the canonical schedule, never a
      // caller-supplied event/lead/task or the world_copy display overlay.
      const occurrences = (data?.tables?.transit_geo?.zones ?? []).flatMap(zone => {
        const rows = streetEventsAt(data.tables, zone.id, startedAt);
        return Array.isArray(rows) ? rows : [];
      });
      const occurrence = occurrences.find(row => row.id === intent.occurrenceId);
      if (!occurrence) return fail('inactive_occurrence');
      const seed = globalThis.crypto.randomUUID(), p = position(), raining = weather();
      const made = makeStreetHelpTask({ occurrence: copyOccurrence(occurrence), seed, nowMs: startedAt, position: p, raining, data });
      if (made.ok !== true) return made;
      let helpId;
      do { helpId = globalThis.crypto.randomUUID(); } while (own(doc.tasks, helpId) || own(doc.helps, helpId));
      const retained = { occurrence: copyOccurrence(occurrence), leadNpcId: made.leadNpcId, startedAt, seed,
        task: made.task, taskHash: streetHelpHash(made.task), position: { x: p.x, z: p.z }, raining };
      doc.tasks[helpId] = retained; doc.occurrences[occurrence.id] = helpId;
      return write(doc, 'start', intent.requestId, fingerprint, startReply(helpId, retained, false));
    });
  }

  function submit(intent) {
    if (!current()) return fail('session_unavailable');
    if (!exact(intent, ['helpId', 'requestId', 'events']) || !token(intent.helpId) || !uuid(intent.requestId) || !Array.isArray(intent.events)) return fail('invalid_request');
    return transaction(doc => {
      const pending = own(doc.tasks, intent.helpId);
      if (!pending || !plain(pending.task) || !plain(pending.occurrence)) return fail('help_unavailable');
      // Bound event count before hashing, including replays, and serialized
      // bytes below. Only the retained task owns these limits.
      if (intent.events.length > pending.task.logLimits.maxEvents) return fail('invalid_events');
      let fingerprint, proofHash;
      try {
        fingerprint = streetHelpHash({ operation: 'submit', helpId: intent.helpId, events: intent.events });
        if (new TextEncoder().encode(JSON.stringify(intent.events)).length > pending.task.logLimits.maxBytes) return fail('invalid_events');
        proofHash = streetHelpHash({ helpId: intent.helpId, accountId, occurrenceId: pending.occurrence.id,
          leadNpcId: pending.leadNpcId, startedAt: pending.startedAt, events: intent.events });
      } catch { return fail('invalid_events'); }
      const repeated = replay(doc, intent.requestId, 'submit', fingerprint);
      if (repeated) return repeated;
      const previous = own(doc.helps, intent.helpId);
      if (previous) {
        if (!success(previous, accountId, intent.helpId)) return fail('invalid_state');
        if (proofHash !== previous.proofHash) return fail('proof_conflict');
        return write(doc, 'submit', intent.requestId, fingerprint, { ok: true, receipt: previous, replayed: true });
      }
      const completedAt = now(), elapsedMs = completedAt - pending.startedAt;
      if (!time(completedAt) || !time(pending.startedAt) || elapsedMs < 0) return fail('invalid_time');
      if (intent.events.some(event => !Number.isFinite(event?.atMs) || event.atMs > elapsedMs)) return fail('future_events');
      if (doc.occurrences[pending.occurrence.id] !== intent.helpId || pending.seed !== pending.task.seed || streetHelpHash(pending.task) !== pending.taskHash) return fail('invalid_state');
      const evaluated = scoreStreetHelp({ task: pending.task, events: intent.events, elapsedMs, occurrence: pending.occurrence,
        nowMs: completedAt, position: position(), raining: weather(), data, leadNpcId: pending.leadNpcId });
      if (evaluated.ok !== true) return evaluated;
      const row = { schema: SOLO_STREET_HELP_VERSION, helpId: intent.helpId, accountId, occurrenceId: pending.occurrence.id,
        eventType: pending.occurrence.type, zone: pending.occurrence.zone, leadNpcId: pending.leadNpcId, status: 'succeeded',
        startedAt: pending.startedAt, completedAt, taskHash: pending.taskHash, proofHash };
      doc.helps[intent.helpId] = row;
      return write(doc, 'submit', intent.requestId, fingerprint, { ok: true, receipt: row, replayed: false });
    });
  }
  return Object.freeze({ store, accountId, current, start, submit, dispose() { disposed = true; } });
}
