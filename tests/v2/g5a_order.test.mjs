import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTables } from './harness.mjs';
import { freezeData } from '../../js/shared/v2/econ.js';
import { telemetryMetrics, validateTransportEvents } from '../../js/shared/v2/jobs/transport/common.js';

const table = loadTables(undefined, ['jobs_transport']).jobs_transport;
const ids = ['s1', 's2', 's3'];
const task = (stopIds = ids, extra = {}) => ({
  jobId: 'giao_hang', vehicleKind: 'bike', initialObservation: { atMs: 0, x: 0, z: 0, v: 0, h: 0 },
  route: { points: [[0, 0], [0, 10]], roadIds: [], distanceM: 10 }, potholes: [], weather: { rain: false },
  stops: stopIds.map(id => ({ id })), ...extra,
});
const samples = () => [1000, 2017].map((atMs, i) => ({
  atMs, reactionMs: i ? 1017 : 1000, kind: 'tel', payload: { x: 0, z: 0, v: 0, h: 0 },
}));
const payload = (kind, extra = {}) => kind === 'drop'
  ? { stopId: 's1', frontId: 'front.1', ...extra }
  : { strapId: 'strap.1', action: 'tighten', ...extra };
const beat = (kind, p, i = 0) => ({ atMs: 2321 + i * 289, reactionMs: 304, kind, payload: p });
const log = (...beats) => [...samples(), ...beats];
const helpers = {
  metrics: (events, t, config = table) => telemetryMetrics(events, t, config),
  finish: (events, t, config = table) => validateTransportEvents(events, t, {
    table: config, position: { x: 0, z: 0 }, finishRequest: { events },
  }),
};
function acceptBoth(events, t, config = table) {
  const results = Object.entries(helpers).map(([name, validate]) => {
    const result = validate(events, t, config);
    assert.equal(result.ok, true, `${name}: ${JSON.stringify(result)}`);
    return result;
  });
  assert.deepEqual(results[0], results[1]);
  return results;
}
function rejectBoth(events, t, code, index = 2) {
  for (const [name, validate] of Object.entries(helpers)) {
    const result = validate(events, t);
    assert.deepEqual(result, { ok: false, code, index }, name);
    assert.ok(Object.isFrozen(result));
  }
}

test('G5aO regression: drop and bulky tie accept assigned permutations of one through six stops', () => {
  for (const kind of ['drop', 'tie']) for (const count of [1, 3, 6]) {
    const stopIds = Array.from({ length: count }, (_, i) => `s${i + 1}`), order = stopIds.toReversed();
    const events = log(beat(kind, payload(kind, { order })));
    for (const result of acceptBoth(events, task(stopIds))) assert.deepEqual(result.metrics.beats[0].payload.order, order);
  }
});

test('G5aO order rejects non-arrays, empty, duplicate, oversized, invalid and sparse members', () => {
  const invalid = [undefined, null, false, 1, 's1', {}, [], ['s1', 's1'],
    Array.from({ length: 7 }, (_, i) => `s${i + 1}`), [''], [' \t '], ['s1', 2], ['s1', null], [undefined],
    new Array(1), ['s1', , 's3']];
  for (const kind of ['drop', 'tie']) for (const order of invalid)
    rejectBoth(log(beat(kind, payload(kind, { order }))), task(), 'invalid_payload');
});

test('G5aO unknown payload keys remain invalid and other event kinds cannot carry order', () => {
  for (const kind of ['drop', 'tie']) for (const extra of [{ order: ids, quality: 1.25 }, { stopOrder: ids }])
    rejectBoth(log(beat(kind, payload(kind, extra))), task(), 'invalid_payload');
  const others = [
    ['hand', { targetId: 'p1', item: 'helmet', action: 'give' }], ['slip', { field: 'seal', match: true }],
    ['stamp', {}], ['hitch', { action: 'attach' }], ['meter', { on: true }],
    ['viol', { rule: 'red_light' }], ['bump', { impactMps: 0 }],
  ];
  for (const [kind, p] of others) rejectBoth(log(beat(kind, { ...p, order: ids })), task(), 'invalid_payload');
  const events = samples(); events[0].payload.order = ids;
  rejectBoth(events, task(), 'invalid_payload', 0);
});

test('G5aO order rejects subsets, supersets and unknown assigned stop ids', () => {
  for (const kind of ['drop', 'tie']) for (const order of [['s1'], ['s1', 's2'], [...ids, 's4'], ['s1', 's2', 'other']])
    rejectBoth(log(beat(kind, payload(kind, { order }))), task(), 'order_not_permutation');
});

test('G5aO order requires stored stop rows with a complete unique matching set', () => {
  const malformed = [undefined, null, {}, [], ids, [null, { id: 's2' }, { id: 's3' }],
    [{}, { id: 's2' }, { id: 's3' }], [{ id: '' }, { id: 's2' }, { id: 's3' }],
    [{ id: 's1' }, { id: 's1' }, { id: 's3' }], new Array(3), [{ id: 's1' }, , { id: 's3' }]];
  for (const kind of ['drop', 'tie']) for (const stops of malformed)
    rejectBoth(log(beat(kind, payload(kind, { order: ids }))), task(ids, { stops }), 'order_not_permutation');
  const missing = task(); delete missing.stops; missing.stopIds = ids;
  rejectBoth(log(beat('drop', payload('drop', { order: ids }))), missing, 'order_not_permutation');
});

test('G5aO different permutations fail at the later carrying event across drop and tie', () => {
  for (const [firstKind, secondKind] of [['drop', 'drop'], ['tie', 'tie'], ['tie', 'drop'], ['drop', 'tie']]) {
    const events = log(beat(firstKind, payload(firstKind, { order: ['s3', 's1', 's2'] })),
      beat(secondKind, payload(secondKind, { order: ['s1', 's3', 's2'],
        ...(secondKind === 'drop' ? { stopId: 's2' } : { strapId: 'strap.2' }) }), 1));
    rejectBoth(events, task(), 'order_inconsistent', 3);
  }
});

test('G5aO identical orders can repeat across carriers with intervening omitted order', () => {
  const order = ['s3', 's1', 's2'];
  const events = log(beat('tie', payload('tie')),
    beat('drop', payload('drop', { order }), 1),
    beat('tie', payload('tie', { action: 'release' }), 2),
    beat('tie', payload('tie', { order }), 3),
    beat('drop', payload('drop', { stopId: 's2', order: [...order] }), 4));
  for (const result of acceptBoth(events, task())) {
    assert.equal(Object.hasOwn(result.metrics.beats[0].payload, 'order'), false);
    assert.equal(Object.hasOwn(result.metrics.beats[2].payload, 'order'), false);
    assert.deepEqual(result.metrics.beats.filter(b => Object.hasOwn(b.payload, 'order')).map(b => b.payload.order), [order, order, order]);
  }
});

test('G5aO committed order is local to each validation invocation', () => {
  const t = task();
  for (const validate of Object.values(helpers)) for (const order of [ids, ids.toReversed(), ids]) {
    const result = validate(log(beat('drop', payload('drop', { order }))), t);
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.deepEqual(result.metrics.beats[0].payload.order, order);
  }
});

test('G5aO legacy payloads retain identical evidence without assigned stop data', () => {
  const beats = [
    ['hand', { targetId: 'p1', item: 'helmet', action: 'give' }], ['drop', payload('drop')],
    ['slip', { field: 'seal', match: true }], ['stamp', {}], ['hitch', { action: 'attach' }], ['tie', payload('tie')],
    ['meter', { on: true }], ['viol', { rule: 'red_light' }], ['bump', { impactMps: 0 }],
    ['tie', payload('tie', { action: 'release' })], ['hitch', { action: 'detach' }], ['meter', { on: false }],
  ].map(([kind, p], i) => beat(kind, p, i));
  const events = log(...beats), legacy = task(); delete legacy.stops;
  const expected = acceptBoth(events, legacy);
  for (const stops of [undefined, null, [], {}, [{ id: 's1' }, { id: 's1' }]])
    assert.deepEqual(acceptBoth(events, task(ids, { stops })), expected);
  assert.equal(Object.hasOwn(events[2].payload, 'order'), false);
});

test('G5aO optional order preserves duplicate and invalid transition reason codes', () => {
  for (const extra of [{}, { order: ids }]) {
    rejectBoth(log(beat('drop', payload('drop', extra)), beat('drop', payload('drop', extra), 1)), task(), 'duplicate_transition', 3);
    rejectBoth(log(beat('tie', payload('tie', { action: 'release', ...extra }))), task(), 'invalid_transition');
    rejectBoth(log(beat('tie', payload('tie', extra)), beat('tie', payload('tie', extra), 1)), task(), 'duplicate_transition', 3);
  }
});

test('G5aO returned order is frozen and detached while caller arrays remain writable', () => {
  for (const validate of Object.values(helpers)) {
    const order = ['s3', 's1', 's2'], events = log(beat('tie', payload('tie', { order })),
      beat('drop', payload('drop', { order }), 1));
    const t = task(), config = loadTables(undefined, ['jobs_transport']).jobs_transport;
    const before = structuredClone({ events, t, config }), result = validate(events, t, config);
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.deepEqual({ events, t, config }, before);
    for (const value of [order, events, events[2].payload, t.stops, t.stops[0], config.defaults]) assert.equal(Object.isFrozen(value), false);
    for (const value of [result, result.metrics, result.metrics.beats, result.metrics.beats[0].payload, result.metrics.beats[0].payload.order])
      assert.ok(Object.isFrozen(value));
    const [first, second] = result.metrics.beats.map(b => b.payload.order);
    assert.notStrictEqual(first, order); assert.notStrictEqual(second, order); assert.notStrictEqual(first, second);
    order[0] = 'caller.changed';
    assert.deepEqual(first, ['s3', 's1', 's2']); assert.deepEqual(second, first);
    assert.throws(() => { first[0] = 'output.changed'; }, TypeError);
  }
});

test('G5aO already frozen input data replays with identical immutable evidence', () => {
  const t = freezeData(task()), events = freezeData(log(beat('drop', payload('drop', { order: ['s2', 's3', 's1'] }))));
  const config = freezeData(loadTables(undefined, ['jobs_transport']).jobs_transport), before = structuredClone({ t, events, config });
  const first = acceptBoth(events, t, config);
  assert.deepEqual(acceptBoth(events, t, config), first); assert.deepEqual({ t, events, config }, before);
});

test('G5aO order-bearing events retain the exact 256-byte UTF-8 boundary', () => {
  for (const kind of ['drop', 'tie']) {
    const p = payload(kind, { order: ids }), field = kind === 'drop' ? 'frontId' : 'strapId';
    p[field] = 'ắ';
    const e = beat(kind, p);
    p[field] += 'a'.repeat(256 - Buffer.byteLength(JSON.stringify(e)));
    assert.equal(Buffer.byteLength(JSON.stringify(e)), 256);
    acceptBoth(log(e), task());
    p[field] += 'a';
    assert.equal(Buffer.byteLength(JSON.stringify(e)), 257);
    rejectBoth(log(e), task(), 'event_bytes');
  }
});

test('G5aO trusted finish rejects order changes or removal from the scored log', () => {
  const events = log(beat('drop', payload('drop', { order: ids }))), t = task();
  const context = { table, position: { x: 0, z: 0 } };
  assert.equal(validateTransportEvents(events, t, { ...context, finishRequest: { events } }).ok, true);
  for (const changed of [ids.toReversed(), undefined]) {
    const submitted = structuredClone(events);
    if (changed === undefined) delete submitted[2].payload.order;
    else submitted[2].payload.order = changed;
    assert.deepEqual(validateTransportEvents(events, t, { ...context, finishRequest: { events: submitted } }),
      { ok: false, code: 'request_log_mismatch' });
  }
});

test('G5aO stop identities follow the existing id rule without trimming or coercion', () => {
  const stopIds = [' s1 ', 's2'], order = ['s2', ' s1 '];
  for (const kind of ['drop', 'tie']) {
    acceptBoth(log(beat(kind, payload(kind, { order }))), task(stopIds));
    rejectBoth(log(beat(kind, payload(kind, { order: ['s2', 's1'] }))), task(stopIds), 'order_not_permutation');
  }
});
