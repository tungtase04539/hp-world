import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectCaptureTree, matrixMismatch, MATRIX_EPSILON} from '../tools/qa/gfx/x0a_capture.mjs';
import {conditions} from '../tools/qa/gfx/x0a_compare.mjs';

// Synthetic module namespaces, not an archived r160 game or rendering evidence.
// Real dynamic imports exercise missing exports and module evaluation failures.
const sources = {
  '/js/world.js': 'export function surfaceY(x,z,yRef){return yRef+1;}',
  '/js/terrain.js': 'export function groundHeightNoDeck(x,z){return x-z;}',
  '/js/horizon.js': 'export function updateHorizon(){throw Error("inspection must not update the horizon");}',
};
const fixtureHp = () => Object.freeze({
  dayNight: Object.freeze({clearAirFogDensity: 0.00075}),
  pState: Object.freeze({vy: 0, pos: Object.freeze({x: 7, y: 3, z: 2})}),
});
async function inspect(hp = fixtureHp(), overrides = {}) {
  const warnings = [], imports = [];
  const result = await inspectCaptureTree(hp, {
    revision: '160', warn: message => warnings.push(message),
    importModule: specifier => {
      imports.push(specifier);
      const source = overrides[specifier] ?? sources[specifier];
      return import('data:text/javascript,' + encodeURIComponent(source));
    },
  });
  return {result, warnings, imports};
}

test('capture inspection imports real namespaces, records zero velocity, and leaves state/horizon untouched', async () => {
  const hp = fixtureHp(), before = JSON.stringify(hp);
  const {result, warnings, imports} = await inspect(hp);
  assert.equal(result.status, 'available');
  assert.deepEqual(result.missing, []);
  assert.deepEqual(warnings, []);
  assert.deepEqual(imports.sort(), Object.keys(sources).sort());
  assert.equal(result.surfaceY, 4);
  assert.equal(result.groundHeightNoDeck, 5);
  assert.equal(result.clearAirFogDensity, 0.00075);
  assert.equal(result.vy, 0);
  assert.equal(result.horizonUpdateInvoked, false);
  assert.equal(JSON.stringify(hp), before);
});

for (const [url, name] of [['/js/world.js', 'surfaceY'], ['/js/terrain.js', 'groundHeightNoDeck'], ['/js/horizon.js', 'updateHorizon']]) {
  test(`r160 fixture: absent ${name} export degrades with its module path`, async () => {
    const {result, warnings} = await inspect(fixtureHp(), {[url]: 'export const fixtureRevision = 160;'});
    assert.equal(result.status, 'degraded');
    assert.deepEqual(result.missing, [name]);
    assert.equal(result.capabilities[name], false);
    assert.equal(warnings.length, 1);
    assert.ok(warnings[0].includes('[x0a r160]'));
    assert.ok(warnings[0].includes(url));
    assert.ok(warnings[0].includes(`${name} unavailable`));
    assert.ok(warnings[0].includes('excluded from parity'));
    if (name !== 'updateHorizon') assert.equal(result[name], null);
  });
  test(`r160 fixture: rejected dynamic import for ${name} preserves the cause`, async () => {
    const {result, warnings} = await inspect(fixtureHp(), {[url]: 'throw Error("fixture module absent on r160 tree");'});
    assert.equal(result.status, 'degraded');
    assert.deepEqual(result.missing, [name]);
    assert.ok(warnings[0].includes(`dynamic import ${url} failed`));
    assert.ok(warnings[0].includes('fixture module absent on r160 tree'));
  });
}

test('r160 fixture: all five absent capabilities are readable and serialize as unknown', async () => {
  const {result, warnings} = await inspect({pState: {pos: {x: 7, y: 3, z: 2}}},
    Object.fromEntries(Object.keys(sources).map(url => [url, 'export const fixtureRevision = 160;'])));
  assert.equal(result.status, 'degraded');
  assert.deepEqual(result.missing, ['surfaceY', 'groundHeightNoDeck', 'updateHorizon', 'hp.dayNight.clearAirFogDensity', 'hp.pState.vy']);
  assert.equal(warnings.length, 5);
  assert.deepEqual(result.messages, warnings);
  const saved = JSON.parse(JSON.stringify(result));
  for (const key of ['surfaceY', 'groundHeightNoDeck', 'clearAirFogDensity', 'vy']) assert.equal(saved[key], null);
});

test('r160 fixture: a missing horizon module reports import failure instead of crashing capture', async () => {
  const warnings = [];
  const result = await inspectCaptureTree(fixtureHp(), {
    revision: '160', warn: message => warnings.push(message),
    importModule: url => url === '/js/horizon.js'
      ? import(new URL('./fixtures/x0a_r160_absent/horizon.mjs', import.meta.url))
      : import('data:text/javascript,' + encodeURIComponent(sources[url])),
  });
  assert.deepEqual(result.missing, ['updateHorizon']);
  assert.match(warnings[0], /updateHorizon unavailable: dynamic import \/js\/horizon\.js failed/);
  assert.ok(warnings[0].includes('Cannot find module'));
});

test('a real zero fog density is available and is not replaced by a fallback', async () => {
  const hp = structuredClone(fixtureHp());
  hp.dayNight.clearAirFogDensity = 0;
  const {result} = await inspect(hp);
  assert.equal(result.status, 'available');
  assert.equal(result.clearAirFogDensity, 0);
});

for (const [container, field] of [['dayNight', 'clearAirFogDensity'], ['pState', 'vy']]) {
  test(`r160 fixture: absent hp.${container}.${field} is named without a TypeError`, async () => {
    const hp = structuredClone(fixtureHp());
    delete hp[container][field];
    const {result, warnings} = await inspect(hp);
    assert.deepEqual(result.missing, [`hp.${container}.${field}`]);
    assert.equal(result[field], null);
    assert.ok(warnings[0].includes(`hp.${container}.${field} unavailable`));
  });
  for (const invalid of [undefined, null, NaN, Infinity, '0']) {
    test(`capture treats ${field}=${String(invalid)} as unknown instead of substituting zero`, async () => {
      const hp = structuredClone(fixtureHp());
      hp[container][field] = invalid;
      const {result} = await inspect(hp);
      assert.equal(result.status, 'degraded');
      assert.equal(result[field], null);
    });
  }
}

test('a throwing numeric getter and a failing height query have readable causes', async () => {
  const hp = {pState: fixtureHp().pState, dayNight: {get clearAirFogDensity() {throw Error('fixture getter unavailable');}}};
  const {result, warnings} = await inspect(hp, {'/js/world.js': 'export function surfaceY(){throw Error("fixture surface unavailable");}'});
  assert.equal(result.status, 'degraded');
  assert.equal(result.capabilities.surfaceY, false);
  assert.ok(warnings.some(message => message.includes('fixture getter unavailable')));
  assert.ok(warnings.some(message => message.includes('fixture surface unavailable')));
});

const matrix = () => Array(16).fill(0);
const validView = () => ({
  stable: true, hour: 10,
  boot: {complete: true, compileClean: true, protocol: 'X0aFFUFUFU-1', tier: 3, seed: 160,
    renderSetup: {canvasAntialias: false, sceneSamples: 0, width: 640, height: 360, pixelRatio: 1}},
  snapshot: {hour: 10, exposure: 1, tone: 4, output: 'srgb', camera: matrix(), projection: matrix(),
    captureSupport: {status: 'available', missing: []},
    weather: {state: 'clear', cloud: 0, precipitation: 0, wetness: 0, wind: 0, fog: 0}},
});

test('projection equality includes exactly 1e-6 and excludes a larger difference', () => {
  const base = matrix(), other = matrix();
  other[5] = MATRIX_EPSILON;
  assert.equal(matrixMismatch('projection', base, other), null);
  other[5] = 1.0001e-6;
  const cause = matrixMismatch('projection', base, other);
  assert.match(cause, /^projection differs: element\[5\]/);
  assert.ok(cause.includes('base=0'));
  assert.ok(cause.includes('other=0.0000010001'));
  assert.ok(cause.includes('> 0.000001'));
});

test('the real comparator rejects projection mismatch while camera and other conditions match', () => {
  const base = validView(), other = validView();
  assert.deepEqual(conditions(base, other), []);
  other.snapshot.projection[10] = 2e-6;
  const causes = conditions(base, other);
  assert.equal(causes.length, 1);
  assert.match(causes[0], /^projection differs: element\[10\]/);
  assert.ok(!causes.some(cause => cause.startsWith('camera differs')));
});

for (const invalid of [undefined, null, [], Array(16).fill(NaN), Array(16).fill(Infinity), Array(16).fill('0')]) {
  test(`projection cannot pass with ${String(invalid).slice(0, 35)} metadata`, () => {
    const base = validView(), other = validView();
    other.snapshot.projection = invalid;
    assert.ok(conditions(base, other).some(cause => cause.startsWith('projection differs: other')));
    assert.ok(matrixMismatch('projection', invalid, matrix()).startsWith('projection differs: base'));
  });
}

test('a degraded r160 capture cannot pass the comparator even with matching projection', async () => {
  const {result} = await inspect({pState: {pos: {x: 7, y: 3, z: 2}}},
    Object.fromEntries(Object.keys(sources).map(url => [url, 'export const fixtureRevision = 160;'])));
  const base = validView(), other = validView();
  base.snapshot.captureSupport = result;
  const causes = conditions(base, other);
  assert.equal(causes.length, 1);
  assert.match(causes[0], /^base capture degraded:/);
  for (const field of result.missing) assert.ok(causes[0].includes(field));
  assert.ok(conditions(other, base).some(cause => cause.startsWith('other capture degraded:')));
});

test('new capture protocol requires support metadata; old snapshots cannot prove projection match', () => {
  const base = validView(), other = validView();
  delete other.snapshot.captureSupport;
  assert.ok(conditions(base, other).includes('other capture support missing'));
  other.boot.protocol = 'X0aF-2';
  delete other.snapshot.projection;
  assert.ok(conditions(base, other).some(cause => cause.startsWith('projection differs:')));
});
