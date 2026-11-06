import test from 'node:test';
import assert from 'node:assert/strict';
import * as rules from '../../js/shared/v2/jobs/host.js';
import {definePlugin} from '../../js/shared/v2/jobs_api.js';
import {loadTables} from './harness.mjs';
import {dummyPlugin, goodEvents} from './fixtures/dummy_plugin.mjs';

const tables = loadTables(), task = dummyPlugin.makeTask(1, 'hoc_viec');
const input = {jobId: dummyPlugin.id, task, events: goodEvents(task), elapsedS: 240};
const hostFor = changes => rules.createJobHost({tables, plugins: [definePlugin({...dummyPlugin, ...changes})]});
const empty = {position: null, vehicle: null, weather: null};

test('G2d trustedContext projects JSON only, bounds UTF-8 bytes and deep freezes copies', () => {
  assert.equal(typeof rules.trustedContext, 'function');
  const vehicle = {kind: 'car', owned: true, nested: {seats: [1, 2]}};
  const ctx = {position: {x: 1, z: 2, y: 9}, vehicle, weather: {rain: false, fog: true}, perform() {}, extra: 1};
  const actual = rules.trustedContext(ctx);
  assert.deepEqual(actual, {position: {x: 1, z: 2}, vehicle, weather: {rain: false}});
  assert.notEqual(actual.vehicle, vehicle);
  for (const value of [actual, actual.position, actual.vehicle, actual.vehicle.nested, actual.vehicle.nested.seats, actual.weather]) assert.ok(Object.isFrozen(value));
  vehicle.nested.seats[0] = 9;
  assert.equal(actual.vehicle.nested.seats[0], 1);
  for (const bad of [undefined, null, 1, 'ctx', () => {}]) assert.deepEqual(rules.trustedContext(bad), empty);
  for (const position of [{x: NaN, z: 0}, {x: 1, z: Infinity}, {x: '1', z: 2}, {x: 1}]) assert.equal(rules.trustedContext({position}).position, null);
  for (const vehicle of [0, 4.5, 'a'.repeat(32)]) assert.equal(rules.trustedContext({vehicle}).vehicle, vehicle);
  for (const vehicle of [NaN, Infinity, 'a'.repeat(33), true, () => {}, [], new Date(), {fn() {}}, {v: undefined}, {v: Infinity}, {v: 1n}, {v: new Map()}, {v: 'ế'.repeat(180)}]) assert.equal(rules.trustedContext({vehicle}).vehicle, null);
  const cycle = {}; cycle.self = cycle;
  assert.equal(rules.trustedContext({vehicle: cycle}).vehicle, null);
  const exact = {v: 'a'.repeat(504)};
  assert.equal(new TextEncoder().encode(JSON.stringify(exact)).length, 512);
  assert.deepEqual(rules.trustedContext({vehicle: exact}).vehicle, exact);
  assert.equal(rules.trustedContext({vehicle: {v: 'a'.repeat(505)}}).vehicle, null);
  assert.equal(rules.trustedContext({weather: {rain: 1}}).weather, null);
  for (const key of ['position', 'vehicle', 'weather']) {
    const bad = {...ctx}; Object.defineProperty(bad, key, {get() { throw Error('getter'); }});
    assert.deepEqual(rules.trustedContext(bad), empty);
  }
  assert.deepEqual(rules.trustedContext({position: {get x() { throw Error('getter'); }, z: 0}}), empty);
  assert.deepEqual(rules.trustedContext({vehicle: {get value() { throw Error('getter'); }}}), empty);
});

test('G2d validate sees exactly three frozen clones; G0 score keeps exactly two arguments', () => {
  let validation, scoring;
  const host = hostFor({validate(...args) { validation = args; return {ok: true}; }, score(...args) { scoring = args; return dummyPlugin.score(...args); }});
  const ctx = {position: {x: 1, z: 2}, vehicle: 'car', weather: {rain: true}, perform() {}};
  assert.equal(host.evaluate({...input, ctx}).valid, true);
  assert.equal(validation.length, 3); assert.equal(scoring.length, 2);
  assert.deepEqual(validation[2], {position: {x: 1, z: 2}, vehicle: 'car', weather: {rain: true}});
  assert.notEqual(validation[0], input.events); assert.notEqual(validation[1], input.task);
  for (const value of [...validation, validation[0][0], validation[2].position]) assert.ok(Object.isFrozen(value));
  assert.equal(Object.isFrozen(input.events), false);
  assert.equal(host.evaluate(input).valid, true); assert.deepEqual(validation[2], empty);
});

test('G2d validation fails closed, handles thenables and preserves earlier flags', async () => {
  for (const [validate, flag] of [
    [() => { throw Error('broken'); }, 'plugin_error'],
    [async () => { throw Error('async'); }, 'plugin_error'],
    [() => ({ok: false}), 'invalid_trusted_context'],
    [() => ({ok: false, code: 'too_far'}), 'too_far'],
    [() => ({ok: false, code: 'BAD-CODE'}), 'invalid_trusted_context'],
    [() => ({ok: false, code: 'x'.repeat(49)}), 'invalid_trusted_context'],
    [() => null, 'invalid_trusted_context'],
    [() => ({then() {}, catch(fn) { fn(); }}), 'plugin_error'],
  ]) {
    let scored = false;
    const host = hostFor({validate, score() { scored = true; return {valid: true, quality: 1, flags: []}; }});
    assert.deepEqual(host.evaluate(input), {valid: false, quality: 0, verifiedMinutes: 0, flags: [flag]});
    assert.equal(scored, false);
    assert.ok(host.evaluate({...input, elapsedS: 239}).flags.includes('too_short'));
  }
  await new Promise(resolve => setImmediate(resolve));
});

test('G2d dummy evaluation exactly matches the fixture recorded before source edits', () => {
  // /work/evidence/g2d/dummy_base_fixture.json, recorded on the snapshot base.
  const expected = {valid: true, quality: 1.25, flags: [], verifiedMinutes: 4};
  const host = hostFor({});
  for (const ctx of [{}, {position: {x: 1, z: 2}}, {position: {x: 1, z: 2}, perform() {}, questSupported() { return true; }}]) assert.deepEqual(host.evaluate({...input, ctx}), expected);
});

test('G2d plugin metadata is checked and required accept policies are discoverable', () => {
  for (const changes of [{validate: 1}, {validate: undefined}, {acceptPolicy: 'yes'}, {acceptPolicy: undefined}]) assert.throws(() => hostFor(changes), {name: 'TypeError', message: 'invalid_plugin'});
  const required = hostFor({acceptPolicy: 'required'});
  assert.equal(required.requiresAcceptPolicy(dummyPlugin.id), true);
  assert.equal(required.requiresAcceptPolicy('missing'), false);
  assert.equal(hostFor({}).requiresAcceptPolicy(dummyPlugin.id), false);
  assert.ok(Object.isFrozen(required.requiresAcceptPolicy));
});
