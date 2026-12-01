import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import * as THREE from 'three';
import { shadowAttribution } from '../tools/qa/gfx/diet_shadow.mjs';
import { gateView, noiseEnvelope, projectRules, summarize } from '../tools/qa/gfx/shadow_options.mjs';

function fixture({ composer = false, fail = false } = {}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const light = new THREE.DirectionalLight();
  light.castShadow = true;
  light.shadow.camera = new THREE.OrthographicCamera(-4, 4, 4, -4, .1, 20);
  light.shadow.camera.position.z = 10;
  light.shadow.camera.updateMatrixWorld(true);
  light.shadow.mapSize.set(16, 16); // .5 m/texel; use the hook's camera/light.
  const other = new THREE.DirectionalLight();
  other.shadow.mapSize.set(1, 1);
  scene.add(other, light);
  function caster(name, radius, x = 0, kind = 'mesh') {
    const g = new THREE.BufferGeometry();
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius);
    const o = kind === 'inst' ? new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), 3)
      : kind === 'line' ? new THREE.Line(g, new THREE.LineBasicMaterial())
        : kind === 'points' ? new THREE.Points(g, new THREE.PointsMaterial())
          : new THREE.Mesh(g, new THREE.MeshBasicMaterial());
    o.name = name; o.position.x = x; o.castShadow = true;
    scene.add(o); return o;
  }
  const small = caster('small', .249), half = caster('half', .25), edge = caster('edge', .5, 3);
  const two = caster('two', 1), four = caster('four', 2), inst = caster('inst', .2, 0, 'inst');
  const scaled = caster('scaled', .25); scaled.scale.set(2, 1, 1);
  const line = caster('line', .1, 0, 'line'), points = caster('points', .1, 0, 'points');
  const non = caster('noncaster', .1); non.castShadow = false;
  const culled = caster('culled', .1, 100);
  const hidden = caster('hidden', .1); hidden.visible = false;
  let before = 0, after = 0, shadowThis = false;
  half.onBeforeShadow = function () { assert.equal(this, half); before++; };
  half.onAfterShadow = function () { assert.equal(this, half); after++; };
  // A non-default descriptor must survive, as must inherited hook semantics.
  Object.defineProperty(edge, 'onBeforeShadow', { value: () => {}, writable: false, configurable: true, enumerable: false });
  const info = { autoReset: true, render: { frame: 7, calls: 99, triangles: 999 }, reset() { this.render.calls = 0; this.render.triangles = 0; } };
  const renderer = { info, shadowMap: { enabled: true, needsUpdate: false, autoUpdate: false,
    render() {
      shadowThis = this === renderer.shadowMap;
      assert.equal(info.autoReset, false);
      const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(light.shadow.camera.projectionMatrix, light.shadow.camera.matrixWorldInverse));
      scene.traverseVisible(o => {
        if (!(o.isMesh || o.isLine || o.isPoints) || !o.castShadow) return;
        const sphere = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
        if (o.frustumCulled && !frustum.intersectsSphere(sphere)) return;
        for (let group = 0; group < (o === edge ? 2 : 1); group++) {
          const args = [renderer, o, camera, light.shadow.camera, o.geometry, o.material, { materialIndex: group }];
          assert.equal(Object.hasOwn(o, 'onBeforeShadow'), true);
          o.onBeforeShadow(...args);
          if (fail) throw Error('draw failed');
          info.render.calls++; info.render.triangles += o.isLine || o.isPoints ? 0 : 10 * (o.isInstancedMesh ? o.count : 1);
          o.onAfterShadow(...args);
        }
      });
      this.needsUpdate = false;
    } }, render() {
    info.render.frame++;
    scene.updateMatrixWorld(true);
    this.shadowMap.render();
    // Main/composer work must never leak into shadow totals.
    info.render.calls += 100; info.render.triangles += 10000;
  } };
  const post = composer ? { scenePass: { camera: null }, composer: { render() { renderer.render(); info.render.calls += 7; } } } : {};
  const objects = [small, half, edge, two, four, inst, scaled, line, points, non, culled, hidden];
  const hooks = objects.map(o => [o, Object.getOwnPropertyDescriptor(o, 'onBeforeShadow'), Object.getOwnPropertyDescriptor(o, 'onAfterShadow')]);
  return { h: { THREE, scene, camera, renderer, post }, hooks, objects, counters: () => [before, after, shadowThis] };
}
const attribute = h => shadowAttribution(h, { classify: () => 'fixture', prefix: name => name });
function sumBuckets(buckets) {
  return Object.values(buckets).reduce((s, b) => ({ calls: s.calls + b.calls, triangles: s.triangles + b.tris }), { calls: 0, triangles: 0 });
}

for (const composer of [false, true]) test(`shadow pass attribution, exact edges and restoration (composer=${composer})`, () => {
  const f = fixture({ composer }), oldRender = f.h.renderer.shadowMap.render;
  const result = attribute(f.h), buckets = Object.values(result.buckets);
  assert.equal(result.shadowOn, true);
  assert.deepEqual(result.pass, { calls: 10, triangles: 100 });
  assert.deepEqual(sumBuckets(result.buckets), result.pass);
  assert.deepEqual(result.camera.mapSize, { x: 16, y: 16 });
  assert.equal(result.camera.texel, .5);
  const byName = name => buckets.find(b => b.prefix === name);
  assert.equal(byName('half').radiusB, 1);
  assert.equal(byName('edge').radiusB, 2); // .5 starts [.5,1).
  assert.equal(byName('edge').texelB, 1); // 1 starts [1,2).
  assert.equal(byName('two').texelB, 2);
  assert.equal(byName('four').texelB, 3);
  assert.equal(byName('edge').ndcB, 3); // .75 starts [.75,1).
  assert.equal(byName('edge').calls, 2);
  assert.equal(byName('edge').casters, 1);
  assert.deepEqual(byName('scaled').worldRadius, { min: .5, max: .5 });
  assert.equal(byName('inst').radiusSource, 'geometry-local-proxy');
  assert.equal(byName('inst').count, 3);
  assert.equal(byName('line').type, 'Line');
  assert.equal(byName('points').type, 'Points');
  for (const name of ['noncaster', 'culled', 'hidden']) assert.equal(byName(name), undefined);
  for (const [key, b] of Object.entries(result.buckets)) assert.equal(key, [b.subsystem, b.prefix, b.type, b.instanced, b.radiusB, b.texelB, b.ndcB].join('|'));
  assert.equal(result.stateHash.before, result.stateHash.after);
  assert.match(result.stateHash.before, /^[0-9a-f]{16}$/);
  assert.deepEqual(f.counters(), [1, 1, true]);
  assert.equal(f.h.renderer.shadowMap.render, oldRender);
  assert.equal(f.h.renderer.shadowMap.needsUpdate, false);
  assert.equal(f.h.renderer.info.autoReset, true);
  assert.deepEqual(f.h.renderer.info.render, { frame: 8, calls: 99, triangles: 999 });
  if (composer) assert.equal(f.h.post.scenePass.camera, null);
  for (const [o, b, a] of f.hooks) {
    assert.deepEqual(Object.getOwnPropertyDescriptor(o, 'onBeforeShadow'), b);
    assert.deepEqual(Object.getOwnPropertyDescriptor(o, 'onAfterShadow'), a);
  }
});

test('all instrumentation restores after a draw exception; disabled shadows stay disabled', () => {
  const f = fixture({ fail: true }), old = f.h.renderer.shadowMap.render;
  assert.throws(() => attribute(f.h), /draw failed/);
  assert.equal(f.h.renderer.shadowMap.render, old);
  assert.equal(f.h.renderer.shadowMap.needsUpdate, false);
  assert.equal(f.h.renderer.info.autoReset, true);
  for (const [o, b, a] of f.hooks) {
    assert.deepEqual(Object.getOwnPropertyDescriptor(o, 'onBeforeShadow'), b);
    assert.deepEqual(Object.getOwnPropertyDescriptor(o, 'onAfterShadow'), a);
  }
  const off = fixture(); off.h.renderer.shadowMap.enabled = false;
  off.h.renderer.render = () => { throw Error('disabled shadow should need no render'); };
  const result = attribute(off.h);
  assert.equal(result.shadowOn, false); assert.deepEqual(result.pass, { calls: 0, triangles: 0 });
});

test('a shadow refresh with no drawn casters still records the matching camera', () => {
  const f = fixture();
  for (const o of f.objects) o.castShadow = false;
  f.h.renderer.shadowMap.needsUpdate = true;
  const result = attribute(f.h);
  assert.deepEqual(result.pass, { calls: 0, triangles: 0 });
  assert.deepEqual(result.buckets, {});
  assert.equal(result.camera.texel, .5);
  assert.equal(f.h.renderer.shadowMap.needsUpdate, true);
});

function synthetic() {
  const specs = [
    ['small', false, 1, 0, 0, 2, 20], ['edge', false, 2, 1, 3, 3, 30],
    ['inst', true, 1, 2, 0, 4, 40], ['large', false, 4, 3, 4, 1, 10],
  ];
  const buckets = Object.fromEntries(specs.map(([prefix, instanced, radiusB, texelB, ndcB, calls, tris]) => {
    const b = { subsystem: 'fixture', prefix, type: instanced ? 'InstancedMesh' : 'Mesh', instanced, radiusB, texelB, ndcB, calls, tris };
    return [[b.subsystem, prefix, b.type, instanced, radiusB, texelB, ndcB].join('|'), b];
  }));
  return { schema: 'hp.gfx.shadow-census/1', baseSha: 'fixture-base', completed: true, errors: [], rows: [{ view: { id: 'v' }, main: { calls: 12, triangles: 200 }, full: { calls: 22, triangles: 300 }, dietShadow: null,
    shadow: { shadowOn: true, pass: { calls: 10, triangles: 100 }, stateHash: { before: 'same', after: 'same' }, buckets } }] };
}

test('noise envelope uses matching views, missing buckets as zero and strict per-metric bounds', () => {
  const a = synthetic(), a2 = structuredClone(a), d = structuredClone(a);
  a2.rows[0].shadow.pass.calls = 12; a2.rows[0].shadow.pass.triangles = 105;
  a2.rows[0].main.calls = 15; a2.rows[0].main.triangles = 190;
  const key = Object.keys(a.rows[0].shadow.buckets)[0];
  delete a2.rows[0].shadow.buckets[key];
  const env = noiseEnvelope(a, a2)[0];
  assert.equal(env.view, 'v');
  assert.deepEqual(env.shadow, { calls: 2, triangles: 5 });
  assert.deepEqual(env.main, { calls: 3, triangles: 10 });
  assert.equal(env.buckets[key], 20);
  for (const [value, expected] of [[8, 'noise'], [9, 'noise'], [7, 'better'], [13, 'worse']]) {
    d.rows[0].shadow.pass.calls = value;
    assert.equal(gateView({ base: a.rows[0], repeat: a2.rows[0], exp: d.rows[0] }, 'shadow.calls'), expected);
  }
  d.rows[0].shadow.pass.triangles = 94;
  assert.equal(gateView({ base: a.rows[0], repeat: a2.rows[0], exp: d.rows[0] }, 'shadow.triangles'), 'better');
  assert.throws(() => gateView({ base: a.rows[0], repeat: a2.rows[0], exp: d.rows[0] }, 'bogus'), /metric/);
  assert.throws(() => noiseEnvelope(a, { ...a2, rows: [] }), /view/);
});

test('projectRules counts exact upper bounds, medians, p90 and per-view shares', () => {
  const run = synthetic(), p = projectRules(run);
  const wanted = { R_small: [2, 20], R_tex1: [2, 20], R_tex2: [5, 50], R_tex4: [9, 90], R_rim: [4, 40], R_inst: [4, 40] };
  for (const [rule, [calls, triangles]] of Object.entries(wanted)) {
    assert.deepEqual(p[rule].views, [{ view: 'v', calls, triangles, share: triangles / 100 }]);
    assert.deepEqual(p[rule].median, { calls, triangles, share: triangles / 100 });
    assert.deepEqual(p[rule].p90, p[rule].median);
  }
  const second = structuredClone(run.rows[0]); second.view.id = 'w';
  for (const b of Object.values(second.shadow.buckets)) { b.calls *= 2; b.tris *= 2; }
  second.shadow.pass.calls *= 2; second.shadow.pass.triangles *= 2; run.rows.push(second);
  assert.equal(projectRules(run).R_small.median.triangles, 30);
  assert.equal(projectRules(run).R_small.p90.triangles, 40);
});

test('summarize is deterministic and materiality requires both noise and five percent gates', () => {
  const a = synthetic();
  a.rows = Array.from({ length: 24 }, (_, i) => ({ ...structuredClone(a.rows[0]), view: { id: `v${i}` } }));
  const a2 = structuredClone(a), d = structuredClone(a);
  for (const row of d.rows) { row.shadow.pass.calls -= 1; row.shadow.pass.triangles -= 20;
    const b = Object.values(row.shadow.buckets)[0]; b.calls -= 1; b.tris -= 20;
    row.dietShadow = { on: true, casters: 3, triangles: 240 }; }
  const x = summarize({ a, a2, d });
  assert.equal(JSON.stringify(x), JSON.stringify(summarize({ a, a2, d })));
  assert.equal(x.schema, 'hp.gfx.shadow-attrib/1');
  assert.equal(x.projections.R_small.verdict, 'material');
  assert.equal(x.measuredD.calls.better, 24);
  assert.equal(x.measuredD.triangles.medianDelta, -20);
  assert.deepEqual(x.measuredD.views[0].dietShadow, { on: true, casters: 3, triangles: 240 });
  assert.deepEqual(JSON.parse(inflateRawSync(Buffer.from(x.envelope.bucketTris.data, 'base64'))),
    noiseEnvelope(a, a2).map(({ view, buckets }) => ({ view, buckets })));
  const near = structuredClone(a2);
  for (const row of near.rows.slice(0, 5)) {
    row.shadow.pass.triangles += 20; Object.values(row.shadow.buckets)[0].tris += 20;
  }
  assert.equal(summarize({ a, a2: near, d }).projections.R_small.verdict, 'not material');
  near.rows[4] = structuredClone(a.rows[4]);
  assert.equal(summarize({ a, a2: near, d }).projections.R_small.verdict, 'material');
  const tiny = structuredClone(a);
  for (const row of tiny.rows) {
    Object.values(row.shadow.buckets)[0].tris = 4;
    Object.values(row.shadow.buckets)[3].tris += 16;
  }
  assert.equal(summarize({ a: tiny, a2: tiny, d: tiny }).projections.R_small.verdict, 'not material');
  for (const row of a2.rows) row.shadow.pass.triangles += 100;
  // Keep totals reconciled while making the repeat noise exceed every projection.
  for (const row of a2.rows) Object.values(row.shadow.buckets)[0].tris += 100;
  assert.equal(summarize({ a, a2, d }).projections.R_small.verdict, 'not material');
  assert.ok(Buffer.byteLength(JSON.stringify(x)) <= 65536);
});

test('committed census summary contains three reconciled std24 runs and provenance', () => {
  const bytes = readFileSync(new URL('../docs/gfx/shadow_attrib_t2m.json', import.meta.url));
  const doc = JSON.parse(bytes);
  assert.equal(doc.schema, 'hp.gfx.shadow-attrib/1');
  assert.ok(bytes.length <= 65536);
  assert.match(doc.inputs.baseSha, /^[0-9a-f]{40}$/);
  const std = JSON.parse(readFileSync(new URL('../tools/qa/views_std.json', import.meta.url)));
  for (const name of ['a', 'a2', 'd']) {
    assert.match(doc.inputs[name].sha256, /^[0-9a-f]{64}$/);
    const rows = doc.runs[name].rows;
    assert.equal(rows.length, 24);
    assert.equal(new Set(rows.map(r => r.view)).size, 24);
    assert.deepEqual(rows.map(r => r.view), std.map(v => v.id));
    for (const row of rows) {
      const sums = row.groups.reduce((s, [, calls, tris]) => ({ calls: s.calls + calls, triangles: s.triangles + tris }), { calls: 0, triangles: 0 });
      assert.deepEqual(sums, row.shadow);
      assert.equal(row.stateUnchanged, true);
    }
  }
});
