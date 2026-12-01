import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { createLitter, litterBudget } from '../js/gfx/veg/litter.js';
import { createSeason } from '../js/gfx/veg/season.js';

const fixtureURL = new URL('./fixtures/nx249/litter_parity.json', import.meta.url);
const fixtureText = readFileSync(fixtureURL, 'utf8');
const fixture = JSON.parse(fixtureText);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const bytes = (array, length = array.length) => Buffer.from(array.buffer, array.byteOffset, length * array.BYTES_PER_ELEMENT);

function recordsFor(recipe) {
  let recs = recipe.records?.map(r => ({ ...r })) || Array.from({ length: recipe.count }, (_, i) => {
    const k = i * (recipe.step || 1) % recipe.count;
    const r = { x: k % recipe.columns * recipe.spacing + recipe.offset[0],
      z: Math.floor(k / recipe.columns) * recipe.spacing + recipe.offset[1],
      sp: recipe.uniform ? 1 : 1 + k % 4, park: recipe.uniform ? 1 : +(k % 4 === 0) };
    if (recipe.uniform) r.Rf = 4;
    else if (k % 3 === 0) r.Rf = 2 + k % 7 * .75;
    else if (k % 3 === 1) r.Rr = 3 + k % 5;
    else r.r = k % 2 ? 3 : 0;
    return r;
  });
  if (recipe.stage) {
    recs.push({ x: 4, z: 5, sp: 2, Rf: 5, park: 0 }, { x: 6000, z: -6000, sp: 1, Rr: 3, park: 1 });
    if (['shrink', 'move', 'reorder'].includes(recipe.stage)) recs.length = 11;
    if (['move', 'reorder'].includes(recipe.stage)) {
      recs[0].x = 15000; recs[0].z = 15000;
      recs[1].x = 4; recs[1].z = 4;
    }
    if (recipe.stage === 'reorder') recs.reverse();
  }
  return recs;
}

function seasonFor(month, recipe = {}) {
  const season = createSeason({ now: () => Date.UTC(2026, 0, 15), search: '' });
  season.setPreview(month === 1 ? '01-12' : '06-10');
  if (recipe.litter !== undefined) {
    const channels = season.channels;
    season.channels = (...args) => ({ ...channels(...args), litter: recipe.litter });
  }
  return season;
}

const groundHeight = (x, z) => 2 + x * .001 - z * .002;
function sampleFor(recipe) {
  if (!recipe.sample) return undefined;
  const sample = (x, z) => Math.floor(x / 9) % 3 === 0 && z > -31;
  sample.kerb = (x, z) => Math.floor(z / 11) % 2 ? { dx: 1 + x % 3, dz: -2 + z % 5 } : null;
  return sample;
}

function snapshot(litter) {
  const { mesh } = litter, count = mesh.count;
  const matrix = bytes(mesh.instanceMatrix.array, count * 16);
  const attributes = bytes(mesh.geometry.getAttribute('aLitter').array, count * 2);
  const center = mesh.boundingSphere.center.toArray(), radius = mesh.boundingSphere.radius;
  return { count, visible: mesh.visible,
    matrix: { bytes: matrix.length, sha256: digest(matrix) },
    aLitter: { bytes: attributes.length, sha256: digest(attributes) },
    bounds: { center, radius, sha256: digest(bytes(new Float64Array([...center, radius]))) } };
}

function renderSnapshot(litter) {
  const { mesh } = litter, geom = mesh.geometry, mat = mesh.material, map = mat.map;
  const sh = { uniforms: {}, vertexShader: '#include <uv_vertex>\n#include <begin_vertex>',
    fragmentShader: '#include <alphatest_fragment>' };
  mat.onBeforeCompile(sh);
  return { geometry: Object.fromEntries(['position', 'normal', 'uv'].map(key => [key, digest(bytes(geom.getAttribute(key).array))])),
    index: digest(bytes(geom.index.array)), texture: digest(bytes(map.image.data)),
    textureSize: [map.image.width, map.image.height], textureSettings: [map.colorSpace, map.magFilter, map.minFilter],
    material: [mat.type, mat.side, mat.alphaTest, mat.depthWrite, mat.polygonOffset, mat.polygonOffsetFactor, mat.polygonOffsetUnits],
    shaders: [digest(sh.vertexShader), digest(sh.fragmentShader), mat.customProgramCacheKey()],
    mesh: [mesh.name, mesh.userData, mesh.receiveShadow, mesh.frustumCulled, mesh.instanceMatrix.usage] };
}

function trackedRecords(recs) {
  const reads = { x: 0, z: 0 };
  return { recs: recs.map(record => {
    const r = { ...record };
    for (const key of ['x', 'z']) Object.defineProperty(r, key, { enumerable: true,
      get() { reads[key]++; return record[key]; }, set(value) { record[key] = value; } });
    return r;
  }), reads, reset() { reads.x = reads.z = 0; }, total: () => reads.x + reads.z };
}

function expected(recipe, profile, month, pose) {
  const row = fixture.cases.find(row => row.recipe === recipe && row.profile === profile && row.month === month
    && row.pose[0] === pose[0] && row.pose[1] === pose[1]);
  assert.ok(row, `Missing committed case: ${recipe} ${profile} ${month} ${pose}`);
  return row.output;
}

test('NX249 FIRST warm sparse move reads at most 4000 coordinates and preserves original bytes', t => {
  const recipe = fixture.recipes.sparse, tracked = trackedRecords(recordsFor(recipe));
  const litter = createLitter({ profile: 'T3', recs: tracked.recs, season: seasonFor(1, recipe), groundHeight });
  t.after(() => litter.dispose());
  assert.equal(litter.update(100, 100), true);
  tracked.reset();
  assert.equal(litter.update(108, 100), true);
  t.diagnostic(JSON.stringify({ records: tracked.recs.length, warmReads: tracked.total(), ...tracked.reads, instances: litter.mesh.count }));
  assert.ok(tracked.total() <= 4000, `Warm move read ${tracked.total()} coordinates; limit is 4000`);
  assert.deepEqual(snapshot(litter), expected('sparse', 'T3', 1, [108, 100]));
});

test('NX249 committed original-module fixtures match all live used bytes, counts and bounds', t => {
  assert.ok(Buffer.byteLength(fixtureText) <= 64 * 1024);
  assert.equal(fixture.schema, 1);
  assert.match(fixture.source.commit, /^[0-9a-f]{40}$/);
  assert.match(fixture.source.sha256, /^[0-9a-f]{64}$/);
  assert.equal(fixture.source.path, 'js/gfx/veg/litter.js');
  assert.equal(digest(JSON.stringify(fixture.recipes)), fixture.recipeSha256);
  for (const row of fixture.cases) {
    const recipe = fixture.recipes[row.recipe];
    const recs = Object.freeze(recordsFor(recipe).map(Object.freeze));
    const litter = createLitter({ profile: row.profile, recs, season: seasonFor(row.month, recipe),
      sample: sampleFor(recipe), groundHeight });
    try {
      assert.equal(litter.update(...row.pose, .23), true);
      assert.deepEqual(snapshot(litter), row.output, JSON.stringify({ ...row, output: undefined }));
      assert.deepEqual(renderSnapshot(litter), fixture.render[row.profile]);
      assert.equal(litter.stats().instances, row.output.count);
      assert.equal(litter.stats().triangles, row.output.count * 2);
    } finally { litter.dispose(); }
  }
  t.diagnostic(`Original production parity: ${fixture.cases.length} cases; zero differing used bytes or bounds`);
});

test('NX249 warm-coordinate gate holds for every enabled profile and both seasons', t => {
  const recipe = fixture.recipes.sparse;
  for (const profile of ['T3', 'T2', 'T2M']) for (const month of [1, 6]) {
    const tracked = trackedRecords(recordsFor(recipe));
    const litter = createLitter({ profile, recs: tracked.recs, season: seasonFor(month, recipe), groundHeight });
    try {
      litter.update(100, 100);
      tracked.reset();
      assert.equal(litter.update(108, 100), true);
      assert.ok(tracked.total() <= 4000, `${profile}/${month}: ${tracked.total()} coordinate reads`);
      assert.deepEqual(snapshot(litter), expected('sparse', profile, month, [108, 100]));
      t.diagnostic(JSON.stringify({ profile, month, warmReads: tracked.total(), instances: litter.mesh.count }));
    } finally { litter.dispose(); }
  }
});

test('NX249 more than 6000 nearby leaves retain original record order and exact cap', () => {
  const recipe = fixture.recipes.dense, recs = recordsFor(recipe);
  assert.ok(recs.length * 6 > 6000);
  for (const profile of ['T3', 'T2', 'T2M']) {
    const options = { profile, season: seasonFor(1, recipe), sample: sampleFor(recipe), groundHeight };
    const litter = createLitter({ ...options, recs }), prefix = createLitter({ ...options, recs: recs.slice(0, 1000) });
    try {
      litter.update(0, 0); prefix.update(0, 0);
      assert.equal(litter.mesh.count, 6000);
      assert.deepEqual(snapshot(litter), expected('dense', profile, 1, [0, 0]));
      assert.deepEqual(snapshot(litter), snapshot(prefix));
    } finally { litter.dispose(); prefix.dispose(); }
  }
});

test('NX249 exact radius boundary, negative cells and empty areas match original fixtures', () => {
  for (const profile of ['T3', 'T2', 'T2M']) {
    const name = profile === 'T2M' ? 'edge40' : 'edge60', recipe = fixture.recipes[name];
    const litter = createLitter({ profile, recs: recordsFor(recipe), season: seasonFor(1, recipe), groundHeight });
    try {
      litter.update(0, 0);
      assert.equal(litter.mesh.count, 36, 'Four exact-boundary roots and two just-inside roots contribute');
      assert.deepEqual(snapshot(litter), expected(name, profile, 1, [0, 0]));
      assert.equal(litter.update(-10000, -10000), true);
      assert.equal(litter.mesh.count, 0); assert.equal(litter.mesh.visible, false);
      assert.deepEqual(snapshot(litter), expected(name, profile, 1, [-10000, -10000]));
    } finally { litter.dispose(); }
  }
});

test('NX249 append, shrink, position edits and reorder refresh the same camera cell', () => {
  const recipe = fixture.recipes.mutable, recs = recordsFor(recipe);
  const litter = createLitter({ profile: 'T3', recs, season: seasonFor(1, recipe), sample: sampleFor(recipe), groundHeight });
  const check = name => {
    assert.equal(litter.update(0, 0), true);
    assert.deepEqual(snapshot(litter), expected(name, 'T3', 1, [0, 0]));
    assert.equal(litter.update(0, 0), false);
  };
  try {
    check('mutable');
    recs.push({ x: 4, z: 5, sp: 2, Rf: 5, park: 0 }, { x: 6000, z: -6000, sp: 1, Rr: 3, park: 1 });
    check('appended');
    recs.length = 11; check('shrunk');
    recs[0].x = 15000; recs[0].z = 15000; recs[1].x = 4; recs[1].z = 4;
    const version = litter.mesh.instanceMatrix.version;
    litter.invalidateRecords(); litter.invalidateRecords();
    assert.equal(litter.mesh.instanceMatrix.version, version, 'Invalidation is deferred until update');
    check('moved');
    recs.reverse(); litter.invalidateRecords(); check('reordered');
    recs.length = 0;
    assert.equal(litter.update(0, 0), true); assert.equal(litter.mesh.count, 0);
    recs.push({ x: -1, z: -1, sp: 1, Rf: 4, park: 1 });
    assert.equal(litter.update(0, 0), true); assert.ok(litter.mesh.count > 0);
  } finally { litter.dispose(); }
});

test('NX249 indexes the suffix only and coalesces shrink and explicit rebuilds', () => {
  const recipe = { ...fixture.recipes.sparse, offset: [10000, 10000] };
  const tracked = trackedRecords(recordsFor(recipe)), season = seasonFor(1, recipe);
  const litter = createLitter({ profile: 'T3', recs: tracked.recs, season, groundHeight });
  try {
    assert.equal(tracked.total(), 40000, 'Construction indexes every initial coordinate once');
    litter.update(0, 0); tracked.reset();
    assert.equal(litter.update(8, 0), true); assert.equal(tracked.total(), 0);
    const suffix = trackedRecords([{ x: 20000, z: 20000, sp: 1, Rf: 4, park: 1 }]);
    tracked.recs.push(...suffix.recs);
    assert.equal(litter.update(8, 0), true);
    assert.equal(tracked.total(), 0); assert.equal(suffix.total(), 2);
    assert.equal(litter.update(8, 0), false); assert.equal(suffix.total(), 2);
    tracked.recs.length = 10000; tracked.reset();
    assert.equal(litter.update(8, 0), true); assert.equal(tracked.total(), 20000);
    tracked.reset(); assert.equal(litter.update(8, 0), false); assert.equal(tracked.total(), 0);
    litter.invalidateRecords(); litter.invalidateRecords(); assert.equal(tracked.total(), 0);
    assert.equal(litter.update(8, 0), true); assert.equal(tracked.total(), 20000);
    tracked.reset(); assert.equal(litter.update(8, 0), false); assert.equal(tracked.total(), 0);
    season.setPreview('06-10');
    assert.equal(litter.update(8, 0), true); assert.equal(tracked.total(), 0, 'Season changes reuse the spatial index');
    assert.equal(litter.update(8, 0), false);
    if ('indexedRecords' in litter.stats()) assert.equal(litter.stats().indexedRecords, 10000);
  } finally { litter.dispose(); }
});

test('NX249 stationary season updates retain byte parity and the existing sweep policy', () => {
  const recipe = fixture.recipes.mixed, season = seasonFor(1, recipe);
  const litter = createLitter({ profile: 'T3', recs: recordsFor(recipe), season, sample: sampleFor(recipe), groundHeight });
  try {
    litter.update(17, 25, 0);
    const sh = { uniforms: {}, vertexShader: '', fragmentShader: '' };
    litter.mesh.material.onBeforeCompile(sh);
    const sweep = sh.uniforms.uLitterSweep;
    for (const [time, value] of [[4 / 24, 1], [5.5 / 24, .8], [6 / 24, .6], [18 / 24, .6 + .4 * 12 / 18]]) {
      litter.mesh.castShadow = true;
      assert.equal(litter.update(17, 25, time), false);
      assert.ok(Math.abs(sweep.value - value) < 1e-14);
      assert.equal(litter.mesh.castShadow, false);
    }
    season.setPreview('06-10');
    assert.equal(litter.update(17, 25), true);
    assert.deepEqual(snapshot(litter), expected('mixed', 'T3', 6, [17, 25]));
    assert.equal(litter.update(17, 25), false);
  } finally { litter.dispose(); }
});

test('NX249 disposal unsubscribes once, releases owned resources and leaves later calls inert', () => {
  const recipe = fixture.recipes.mixed, season = seasonFor(1, recipe);
  const subscribe = season.onChange, tracked = trackedRecords(recordsFor(recipe));
  let offCalls = 0, retainedListener, externalDisposals = 0;
  season.onChange = listener => {
    retainedListener = listener;
    const off = subscribe(listener);
    return () => { offCalls++; off(); };
  };
  const sample = sampleFor(recipe); sample.dispose = () => externalDisposals++;
  season.dispose = () => externalDisposals++;
  const litter = createLitter({ profile: 'T3', recs: tracked.recs, season, sample, groundHeight });
  litter.update(0, 0);
  const before = snapshot(litter), versions = [litter.mesh.instanceMatrix.version, litter.mesh.geometry.getAttribute('aLitter').version];
  const disposed = { geometry: 0, material: 0, map: 0 };
  for (const [name, resource] of [['geometry', litter.mesh.geometry], ['material', litter.mesh.material], ['map', litter.mesh.material.map]])
    resource.addEventListener('dispose', () => disposed[name]++);
  litter.dispose(); litter.dispose();
  tracked.reset(); litter.mesh.castShadow = true;
  tracked.recs.push({ x: 0, z: 0, sp: 1 });
  season.setPreview('06-10'); retainedListener();
  litter.invalidateRecords();
  assert.equal(litter.update(1000, -1000, .8), false);
  assert.equal(tracked.total(), 0); assert.equal(offCalls, 1);
  assert.equal(litter.mesh.castShadow, true);
  assert.deepEqual(snapshot(litter), before);
  assert.deepEqual([litter.mesh.instanceMatrix.version, litter.mesh.geometry.getAttribute('aLitter').version], versions);
  assert.deepEqual(disposed, { geometry: 1, material: 1, map: 1 });
  assert.equal(externalDisposals, 0);
  if ('indexedRecords' in litter.stats()) {
    assert.equal(litter.stats().indexedRecords, 0); assert.equal(litter.stats().indexCells, 0);
  }
});

test('NX249 disposal retains ownership when a caller replaces the material map', () => {
  const litter = createLitter({ profile: 'T3', season: seasonFor(1), groundHeight });
  const owned = litter.mesh.material.map, replacement = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  let ownedDisposals = 0, replacementDisposals = 0;
  owned.addEventListener('dispose', () => ownedDisposals++);
  replacement.addEventListener('dispose', () => replacementDisposals++);
  litter.mesh.material.map = replacement;
  litter.dispose(); litter.dispose();
  assert.equal(ownedDisposals, 1); assert.equal(replacementDisposals, 0);
  replacement.dispose();
});

test('NX249 Provides exports and disabled profiles keep compatible behaviour', () => {
  const source = readFileSync(new URL('../js/gfx/veg/litter.js', import.meta.url), 'utf8');
  for (const pattern of [/export function createLitter\(/m, /invalidateRecords\(/m, /export const litterBudget/m]) assert.match(source, pattern);
  for (const profile of ['T3', 'T2', 'T2M']) assert.equal(litterBudget(profile), 6000);
  for (const profile of ['T1', 'T0', 'other']) {
    assert.equal(litterBudget(profile), 0);
    const litter = createLitter({ profile });
    assert.equal(litter.mesh, null); assert.equal(litter.update(0, 0), undefined);
    assert.deepEqual(litter.stats(), { instances: 0 });
    litter.invalidateRecords(); litter.dispose(); litter.dispose();
    assert.equal(litter.update(0, 0), undefined);
  }
});
