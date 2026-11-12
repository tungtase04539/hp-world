import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { stallGate } from '../../tools/qa/perf1_stall_gate.mjs';
import { blockingProgramWait, PROGRAM_APIS } from '../../tools/qa/j3_stall_probe.mjs';

const capture = (frames = [{ i: 0, dt: 16 }]) => ({ done: true, validHost: true, frames });

function assertInvalid(result, diagnostic) {
  assert.equal(result.pass, false);
  assert.equal(result.stalls100, null, 'invalid evidence must not fabricate a stall count');
  assert.equal(result.blockingFrames, null, 'invalid evidence must not fabricate an empty wait list');
  assert.ok(Array.isArray(result.reasons) && result.reasons.length > 0, 'invalid evidence needs diagnostic reasons');
  if (diagnostic) assert.match(result.reasons.join('; '), diagnostic);
}

test('NX295 refuses an empty completed capture instead of reporting a successful zero-stall result', () => {
  const result = stallGate({ done: true, validHost: true, frames: [] });
  assert.equal(result.pass, false, 'empty frame evidence must fail closed');
  assertInvalid(result, /frames/);
});

test('NX295 refuses a NaN dt frame with a recorded finite API observation', () => {
  const result = stallGate(capture([{ dt: NaN, api: { getProgramParameter: { ms: 0 } } }]));
  assert.equal(result.pass, false, 'NaN dt evidence must fail closed');
  assertInvalid(result, /frames\[0\].dt/);
});

test('NX295 accepts an ordinary clean capture and optional missing API observations', () => {
  const frame = Object.assign(Object.create(null), { i: 2, dt: 0, api: Object.create(null) });
  const result = stallGate(capture([{ i: 0, dt: 16 }, { i: 1, dt: 17, api: { linkProgram: { ms: 0 } } }, frame]));
  assert.equal(result.pass, true);
  assert.equal(result.stalls100, 0);
  assert.deepEqual(result.blockingFrames, []);
});

test('NX295 permits one strict greater-than-100 ms stall and rejects two', () => {
  const one = stallGate(capture([{ i: 0, dt: 101 }, { i: 1, dt: 16 }]));
  assert.equal(one.pass, true);
  assert.equal(one.stalls100, 1);
  assert.deepEqual(one.blockingFrames, []);
  const two = stallGate(capture([{ i: 0, dt: 101 }, { i: 1, dt: 200 }]));
  assert.equal(two.pass, false);
  assert.equal(two.stalls100, 2);
  assert.deepEqual(two.blockingFrames, []);
});

test('NX295 preserves exact 50 ms program-wait and 100 ms frame boundaries', () => {
  const result = stallGate(capture([
    { i: 0, dt: 100, api: { linkProgram: { ms: 25 }, getProgramParameter: { ms: 25 } } },
    { i: 1, dt: 100 }
  ]));
  assert.equal(result.pass, true);
  assert.equal(result.stalls100, 0);
  assert.deepEqual(result.blockingFrames, []);
  const wait = stallGate(capture([{ i: 7, dt: 100, api: { getActiveUniform: { ms: 50.001 } } }]));
  assert.equal(wait.pass, false);
  assert.equal(wait.stalls100, 0);
  assert.deepEqual(wait.blockingFrames, [{ frame: 7, ms: 50.001 }]);
  const stalls = stallGate(capture([{ dt: 100.001 }, { dt: 100.001 }]));
  assert.equal(stalls.pass, false);
  assert.equal(stalls.stalls100, 2);
});

test('NX295 retains every blocking program API and sums their validated waits', async t => {
  for (const name of PROGRAM_APIS) await t.test(name, () => {
    const result = stallGate(capture([{ i: 3, dt: 16, api: { [name]: { ms: 51 } } }]));
    assert.equal(result.pass, false);
    assert.equal(result.stalls100, 0);
    assert.deepEqual(result.blockingFrames, [{ frame: 3, ms: 51 }]);
  });
  const result = stallGate(capture([{ i: 4, dt: 16, api: Object.fromEntries(PROGRAM_APIS.map(name => [name, { ms: 6 }])) }]));
  assert.equal(result.pass, false);
  assert.deepEqual(result.blockingFrames, [{ frame: 4, ms: 60 }]);
});

test('NX295 includes a first dt:null CPU stall in the unchanged one-stall budget', () => {
  const first = { i: 0, dt: null, cpu: 120 };
  const one = stallGate(capture([first, { i: 1, dt: 16 }]));
  assert.equal(one.pass, true);
  assert.equal(one.stalls100, 1);
  const two = stallGate(capture([first, { i: 1, dt: 101 }]));
  assert.equal(two.pass, false);
  assert.equal(two.stalls100, 2);
  assert.equal(stallGate(capture([{ dt: null, cpu: 100 }, { dt: null, cpu: 0 }])).stalls100, 0);
});

test('NX295 rejects absent and non-record captures without throwing', async t => {
  for (const [name, row] of [
    ['undefined', undefined], ['null', null], ['boolean', true], ['number', 1], ['string', 'capture'],
    ['array', Object.assign([], capture())], ['date', Object.assign(new Date(0), capture())]
  ]) await t.test(name, () => assertInvalid(stallGate(row)));
});

test('NX295 requires literal true completion and host flags', async t => {
  for (const flag of ['done', 'validHost']) {
    for (const [name, value] of [
      ['undefined', undefined], ['null', null], ['false', false], ['zero', 0], ['one', 1],
      ['empty string', ''], ['true string', 'true'], ['false string', 'false'],
      ['array', []], ['record', {}], ['boxed true', new Boolean(true)]
    ]) await t.test(`${flag}: ${name}`, () => assertInvalid(stallGate({ ...capture(), [flag]: value }), new RegExp(flag)));
  }
});

test('NX295 rejects missing, null and non-array frame collections', async t => {
  const missing = capture(); delete missing.frames;
  assertInvalid(stallGate(missing), /frames/);
  for (const [name, value] of [
    ['undefined', undefined], ['null', null], ['record', {}], ['string', 'frames'], ['zero', 0], ['false', false]
  ]) await t.test(name, () => assertInvalid(stallGate({ ...capture(), frames: value }), /frames/));
});

test('NX295 refuses sparse frames even when a prototype supplies the missing index', async t => {
  const inherited = [{ dt: 16 }, , { dt: 16 }];
  Object.setPrototypeOf(inherited, Object.assign(Object.create(Array.prototype), { 1: { dt: 16 } }));
  for (const [name, frames] of [
    ['all holes', new Array(2)], ['leading hole', [, { dt: 16 }]],
    ['trailing hole', [{ dt: 16 }, ,]], ['inherited hole', inherited]
  ]) await t.test(name, () => assertInvalid(stallGate(capture(frames)), /frames\[/));
});

test('NX295 rejects malformed frame records', async t => {
  for (const [name, frame] of [
    ['undefined', undefined], ['null', null], ['boolean', true], ['number', 16], ['string', '16'],
    ['array', Object.assign([], { dt: 16 })], ['date', Object.assign(new Date(0), { dt: 16 })],
    ['function', Object.assign(() => {}, { dt: 16 })], ['inherited dt', Object.create({ dt: 16 })]
  ]) await t.test(name, () => assertInvalid(stallGate(capture([frame])), /frames\[0\]/));
});

test('NX295 rejects missing, nonfinite, negative and coerced frame times', async t => {
  assertInvalid(stallGate(capture([{}])), /dt/);
  for (const [name, dt] of [
    ['undefined', undefined], ['null without CPU', null], ['NaN', NaN], ['infinity', Infinity],
    ['negative infinity', -Infinity], ['negative', -1], ['string', '16'], ['boolean', true], ['record', {}], ['array', []]
  ]) await t.test(name, () => assertInvalid(stallGate(capture([{ dt }])), /dt|cpu/));
});

test('NX295 requires finite nonnegative CPU evidence for dt:null', async t => {
  for (const [name, cpu] of [
    ['undefined', undefined], ['null', null], ['NaN', NaN], ['infinity', Infinity],
    ['negative infinity', -Infinity], ['negative', -1], ['string', '16'], ['boolean', true], ['record', {}], ['array', []]
  ]) await t.test(name, () => assertInvalid(stallGate(capture([{ dt: null, cpu }])), /cpu/));
});

test('NX295 does not discard a bad frame and score the remaining frames', () => {
  for (const dt of [16, 101]) {
    assertInvalid(stallGate(capture([{ dt }, { dt: NaN }, { dt }])));
    assertInvalid(stallGate(capture([{ dt }, null, { dt }])));
  }
});

test('NX295 rejects malformed API containers while allowing their absence', async t => {
  assert.equal(stallGate(capture([{ dt: 16 }])).pass, true);
  assert.equal(stallGate(capture([{ dt: 16, api: {} }])).pass, true);
  for (const [name, api] of [
    ['undefined', undefined], ['null', null], ['array', []], ['string', 'api'],
    ['number', 0], ['boolean', false], ['date', new Date(0)]
  ]) await t.test(name, () => assertInvalid(stallGate(capture([{ dt: 16, api }])), /api/));
});

test('NX295 validates every recorded program-wait ms before summation', async t => {
  for (const name of PROGRAM_APIS) {
    for (const [label, ms] of [
      ['NaN', NaN], ['infinity', Infinity], ['negative infinity', -Infinity], ['negative', -1],
      ['string', '0'], ['null', null], ['undefined', undefined], ['boolean', true]
    ]) await t.test(`${name}: ${label}`, () => {
      assertInvalid(stallGate(capture([{ dt: 16, api: { [name]: { ms } } }])), /api/);
    });
  }
});

test('NX295 rejects present API observations that are not timing records', async t => {
  for (const [name, observation] of [
    ['undefined', undefined], ['null', null], ['number', 0], ['boolean', false], ['string', '0'],
    ['array', Object.assign([], { ms: 0 })], ['date', Object.assign(new Date(0), { ms: 0 })], ['missing ms', {}]
  ]) await t.test(name, () => assertInvalid(stallGate(capture([{ dt: 16, api: { linkProgram: observation } }])), /api/));
  assertInvalid(stallGate(capture([{ dt: 16, api: { readPixels: { ms: NaN } } }])), /api/);
});

test('NX295 refuses nonfinite aggregate program waits', () => {
  assertInvalid(stallGate(capture([{ dt: 16, api: {
    linkProgram: { ms: Number.MAX_VALUE }, compileShader: { ms: Number.MAX_VALUE }
  } }])), /wait/);
});

test('NX295 requires array error and network collections when present', async t => {
  for (const field of ['errors', 'networkFailures', 'failedResponses']) {
    for (const [name, value] of [
      ['undefined', undefined], ['null', null], ['record', {}], ['fake empty length', { length: 0 }],
      ['empty string', ''], ['string', 'error'], ['zero', 0], ['false', false]
    ]) await t.test(`${field}: ${name}`, () => assertInvalid(stallGate({ ...capture(), [field]: value }), new RegExp(field)));
  }
});

test('NX295 keeps valid metrics when actual error arrays fail the gate', () => {
  assert.equal(stallGate({ ...capture(), errors: [], networkFailures: [], failedResponses: [] }).pass, true);
  for (const field of ['errors', 'networkFailures', 'failedResponses']) {
    const result = stallGate({ ...capture([{ i: 0, dt: 101 }]), [field]: ['failure'] });
    assert.equal(result.pass, false);
    assert.equal(result.stalls100, 1);
    assert.deepEqual(result.blockingFrames, []);
  }
});

test('NX295 catches an upstream statistics validation error as invalid evidence', () => {
  const source = fs.readFileSync(new URL('../../tools/qa/perf1_stall_gate.mjs', import.meta.url), 'utf8');
  const definitions = source.slice(0, source.indexOf('export async function main()'))
    .replace(/^import[^\n]*\n/gm, '').replace(/^export /gm, '');
  const isolatedGate = vm.runInNewContext(`${definitions}\nstallGate;`, {
    Object, Number, blockingProgramWait,
    summarize() { throw new Error('upstream statistics validation rejected evidence'); }
  }, { timeout: 1000 });
  assertInvalid(isolatedGate(capture()), /statistics/);
});

test('NX295 existing command path maps pass:false to a failed gate without capturing', () => {
  const source = fs.readFileSync(new URL('../../tools/qa/perf1_stall_gate.mjs', import.meta.url), 'utf8');
  assert.match(source, /const gate = stallGate\(row\);/);
  const assignment = source.match(/process\.exitCode = a\.has\('measure'\) \? \(row\.done \? 0 : 1\) : gate\.pass \? 0 : 1;/)?.[0];
  assert.ok(assignment, 'retain the existing measure exception and gate exit mapping');
  const processStub = {};
  vm.runInNewContext(assignment, { process: processStub, a: { has: () => false }, row: { done: true }, gate: stallGate(capture([])) }, { timeout: 1000 });
  assert.equal(processStub.exitCode, 1);
});
