import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as classes from '../js/gfx/diet/classes.js';
import { mergeClassA } from '../js/gfx/diet/merge.js';
import { applyDiet, dietStats } from '../js/gfx/diet/index.js';
import { dietOn } from '../js/gfx/diet/flag.js';

let oldLocation, oldHP;
beforeEach(() => {
  oldLocation = globalThis.location; oldHP = globalThis.__hp;
  globalThis.location = { hostname: 'localhost', search: '?qa=1&gfx2=diet&dietOnly=A' };
  globalThis.__hp = {};
});
afterEach(() => { globalThis.location = oldLocation; globalThis.__hp = oldHP; });
const context = scene => ({ scene, THREE, mergeGeometries, T: 220, LITE: true, TIER: 1, farHideList: [], farSet: new Set(), shadowOn: false });
function fixture() {
  const scene = new THREE.Scene(), material = new THREE.MeshLambertMaterial();
  const geometry = new THREE.BoxGeometry(2, 3, 4), sources = [], excluded = [];
  for (let i = 0; i < 8; i++) {
    const o = new THREE.Mesh(geometry, material); o.name = i < 2 ? `mrgm1_legacy_${i}` : `legacy_${i}`;
    o.position.set(30 + i * 4, 7, 30); o.rotation.y = i * .07;
    o.scale.set(i === 3 ? -1 : 1, 1 + i * .03, 1);
    o.castShadow = o.receiveShadow = true; scene.add(o); sources.push(o);
  }
  const c = context(scene);
  for (const kind of ['lm', 'dyn', 'far', 'transparent', 'activity', 'owner', 'ancestor-far', 'ancestor-lm', 'ancestor-noMerge', 'cell']) {
    const o = new THREE.Mesh(geometry, kind === 'transparent' ? new THREE.MeshLambertMaterial({ transparent: true }) : material);
    o.position.set(60, 8, 40); o.name = `excluded_${kind}`; scene.add(o);
    if (kind === 'lm') o.name = 'lm_public_lookup';
    if (kind === 'cell') o.name = 'mrgm1_0,0';
    if (kind === 'far') { c.farHideList.push([o, 60, 40]); c.farSet.add(o); }
    if (kind === 'dyn') { const root = new THREE.Group(); root.userData.dyn = true; root.scale.x = -1; root.add(o); scene.add(root); }
    if (kind === 'activity') { const root = new THREE.Group(); root.name = 'act3d_table'; root.add(o); scene.add(root); }
    if (kind === 'owner') { const root = new THREE.Group(); root.userData.owner = 'legacy-visibility'; root.add(o); scene.add(root); }
    if (kind.startsWith('ancestor-')) {
      const root = new THREE.Group(); root.add(o); scene.add(root);
      if (kind === 'ancestor-far') { c.farHideList.push([root, 0, 0]); c.farSet.add(root); }
      if (kind === 'ancestor-lm') root.name = 'lm_visibility_owner';
      if (kind === 'ancestor-noMerge') root.userData.noMerge = true;
    }
    excluded.push(o);
  }
  scene.updateMatrixWorld(true);
  return { scene, sources, excluded, geometry, material, c };
}
function triangles(g) {
  const a = g.attributes, rows = [], count = g.index?.count ?? a.position.count;
  for (let i = 0; i < count; i += 3) {
    const tri = [];
    for (let j = 0; j < 3; j++) {
      const n = g.index ? g.index.getX(i + j) : i + j;
      tri.push([...new THREE.Vector3().fromBufferAttribute(a.position, n).toArray(), ...new THREE.Vector3().fromBufferAttribute(a.normal, n).toArray()]);
    }
    rows.push(tri);
  }
  return rows;
}
function sourceTriangles(o) {
  const baked=o.geometry.clone().applyMatrix4(o.matrixWorld),rows=triangles(baked);
  if(o.matrixWorld.determinant()<0)for(const tri of rows)[tri[1],tri[2]]=[tri[2],tri[1]];
  baked.dispose();return rows;
}

test('T1 Lambert class A replaces at least one group (base regression: zero replacements)', () => {
  const { c, sources, excluded, material, geometry } = fixture();
  const parents = excluded.map(o => o.parent), expected = sources.flatMap(sourceTriangles);
  let disposed = 0; geometry.addEventListener('dispose', () => disposed++);
  const stats = { excluded: {} }, result = mergeClassA(c, stats);
  assert.ok(result.meshesIn >= 2 && result.callsSavedEst >= 1, `expected T1 replacements > 0, got ${result.meshesIn}`);
  const published = c.scene.children.filter(o => o.userData.dietClass === 'A');
  assert.equal(published.length, 1); assert.equal(result.meshesIn, sources.length);
  assert.deepEqual(published.flatMap(o => triangles(o.geometry)), expected, 'world positions, normal values and mirrored winding');
  for (const o of published) {
    assert.doesNotMatch(o.name,/_-?\d+,-?\d+$/,'a Lambert replacement must never enter nearCull on a later mode change');
    assert.equal(o.material, material); assert.equal(o.castShadow, true); assert.equal(o.receiveShadow, true);
    assert.equal(o.frustumCulled, true); assert.equal(o.matrixAutoUpdate, false);
    assert.deepEqual(o.matrixWorld.toArray(), new THREE.Matrix4().toArray());
  }
  excluded.forEach((o, i) => { assert.equal(o.parent, parents[i]); assert.equal(o.visible, true); });
  assert.equal(disposed, 0, 'shared source buffers must survive');
});

test('idle slices publish each group atomically and QA swap restores the same sources', () => {
  const { c, sources, excluded } = fixture(), callbacks = [];
  c.scheduleIdle = fn => callbacks.push(fn);
  const initial = applyDiet(c);
  applyDiet(c);assert.equal(callbacks.length,1,'a pending scene is queued only once');
  assert.equal(initial.classes.A.meshesIn, 0); assert.ok(callbacks.length, 'merge must be deferred');
  assert.ok(sources.every(o => o.parent === c.scene));
  let slices = 0;
  while (callbacks.length) {
    assert.ok(++slices < 2000, 'idle builder terminates');
    callbacks.shift()({ didTimeout: true, timeRemaining: () => 0 });
    const present = sources.filter(o => o.parent === c.scene).length;
    assert.ok(present === 0 || present === sources.length, 'no partial group publication');
    assert.ok(excluded.every(o => o.visible));
  }
  assert.ok(slices > 1); assert.equal(dietStats().pending, false);
  assert.ok(dietStats().classes.A.meshesIn > 0);
  assert.equal(typeof __hp.dietQA.swap, 'function');
  const merged = c.scene.children.filter(o => o.userData.dietClass === 'A');
  __hp.dietQA.swap(false);
  assert.ok(sources.every(o => o.parent === c.scene && o.visible)); assert.ok(merged.every(o => !o.visible));
  __hp.dietQA.swap(true);
  assert.ok(sources.every(o => !o.visible)); assert.ok(merged.every(o => o.visible));
  __hp.dietQA.swap(false); __hp.dietQA.swap(false); __hp.dietQA.swap(true);
  assert.equal(__hp.diet.classes.A.meshesIn, sources.length);
  const location=globalThis.location;
  for(const denied of [{hostname:'localhost',search:''},{hostname:'example.org',search:'?qa=1&gfx2=diet&dietOnly=A'}]){
    globalThis.location=denied;assert.deepEqual(__hp.dietQA.swap(false),{disabled:true});
    assert.ok(sources.every(o=>!o.visible));assert.ok(merged.every(o=>o.visible));
  }
  globalThis.location=location;
});

test('blocker census reports first blocker by material and mesh/call estimates without mutation', () => {
  assert.equal(typeof classes.blockerCensus, 'function');
  const { c, scene } = fixture(), before = scene.children.slice();
  const census = classes.blockerCensus(scene, c);
  assert.ok(Array.isArray(census));
  assert.equal(census.reduce((n, r) => n + r.meshes, 0), 18);
  assert.ok(census.some(r => r.blocker === 'eligible' && r.materialType === 'MeshLambertMaterial' && r.meshes === 8 && r.estimatedCalls === 8));
  for (const reason of ['dyn ancestor', 'farHide', 'transparent', 'landmark lookup prefix', 'activity root', 'userData owner', 'noMerge', 'cell visibility owner']) assert.ok(census.some(r => r.blocker === reason), reason);
  assert.deepEqual(scene.children, before);
});

test('flag off and non-QA calls schedule no work and expose no swap', () => {
  for (const [hostname, search] of [['localhost', ''], ['localhost', '?dietOnly=A'], ['localhost', '?gfx2=diet'], ['example.org', '?qa=1&gfx2=diet&dietOnly=A']]) {
    globalThis.location = { hostname, search }; globalThis.__hp = {};
    const { c, scene } = fixture(), before = scene.children.slice(); let queued = 0;
    c.scheduleIdle = () => queued++; applyDiet(c);
    assert.deepEqual(scene.children, before); assert.equal(queued, 0); assert.equal(__hp.dietQA, undefined);
    assert.equal(dietStats().blockerCensus, undefined);
  }
  assert.equal(dietOn(''), false); assert.equal(dietOn('?gfx2=diet'), true);
  assert.equal(classes.selectedClasses('?dietOnly=A', true)('A'), true);
});

test('required Provides are exported functions with their contractual declarations', () => {
  for (const [file, name, fn] of [['classes.js', 'blockerCensus', classes.blockerCensus], ['merge.js', 'mergeClassA', mergeClassA], ['index.js', 'applyDiet', applyDiet], ['flag.js', 'dietOn', dietOn]]) {
    assert.equal(typeof fn, 'function', name);
    assert.match(fs.readFileSync(new URL(`../js/gfx/diet/${file}`, import.meta.url), 'utf8'), new RegExp(`export function ${name}\\b`));
  }
});

test('scene data catalogues do not veto the city, while scene-level owners stay excluded', () => {
  const {c,scene}=fixture();scene.userData.npc4PropsPeople=[];scene.userData.gfx4hSharedWarm=true;
  assert.equal(classes.exclusion(c.scene.children[0],c),null);
  scene.userData.owner='scene-visibility';
  assert.equal(classes.exclusion(c.scene.children[0],c),'userData owner');
  const result=mergeClassA(c,{excluded:{}});assert.equal(result.meshesIn,0);
});

test('T1 waits for landmark completion and retains owner decisions after freeze flattens ancestry', async () => {
  const {c,scene,excluded}=fixture(),callbacks=[],listeners=[];
  const previous=window.addEventListener;
  window.addEventListener=(_name,fn)=>listeners.push(fn);
  let ready;const done=new Promise(resolve=>{ready=resolve;});
  try{
    c.scheduleIdle=fn=>callbacks.push(fn);applyDiet(c);
    assert.equal(callbacks.length,0,'no geometry work before the world lifecycle event');
    // freezeStatic lifts children and prunes their original static owner roots.
    for(const o of excluded)if(o.parent!==scene)scene.attach(o);
    const material=new THREE.MeshLambertMaterial(),late=[];
    for(let i=0;i<3;i++){
      const o=new THREE.Mesh(new THREE.BoxGeometry(),material);o.name=`lmp_fixture_piece${i}`;
      o.position.set(80+i*2,4,80);scene.add(o);o.updateMatrixWorld(true);o.matrixAutoUpdate=false;late.push(o);
    }
    __hp.world={lmProc:{done}};listeners.forEach(fn=>fn());
    assert.equal(callbacks.length,0,'owner completion is a promise, not a timed guess');
    ready();await done;await Promise.resolve();
    assert.ok(callbacks.length);
    while(callbacks.length)callbacks.shift()({didTimeout:true,timeRemaining:()=>0});
    assert.equal(dietStats().classes.A.meshesIn,11);
    assert.equal(dietStats().classes.A.meshesOut,2,'landmark and cell keys stay separate');
    assert.ok(excluded.every(o=>o.parent===scene && o.visible),'lost ancestor metadata must not admit an owned source');
    assert.ok(late.every(o=>o.parent===null));
  }finally{if(previous)window.addEventListener=previous;else delete window.addEventListener;}
});

test('browser setTimeout fallback remains deferred and asynchronous failure preserves sources and entropy', () => {
  const {c,sources,geometry}=fixture(),callbacks=[];
  const saved={raf:globalThis.requestAnimationFrame,idle:globalThis.requestIdleCallback,timer:globalThis.setTimeout,add:window.addEventListener,random:Math.random};
  let sourceDisposed=0,randomCalls=0;geometry.addEventListener('dispose',()=>sourceDisposed++);
  try{
    globalThis.requestAnimationFrame=()=>0;delete globalThis.requestIdleCallback;delete window.addEventListener;
    globalThis.setTimeout=fn=>{callbacks.push(fn);return callbacks.length;};
    Math.random=()=>{randomCalls++;return .25;};
    c.mergeGeometries=()=>{throw Error('injected asynchronous merge failure');};
    applyDiet(c);assert.equal(sources.filter(o=>o.parent===c.scene).length,sources.length);assert.equal(callbacks.length,1);
    while(callbacks.length)callbacks.shift()();
    assert.equal(dietStats().pending,false);assert.match(dietStats().error,/injected asynchronous merge failure/);
    assert.ok(sources.every(o=>o.parent===c.scene && o.visible));assert.equal(sourceDisposed,0);
    assert.equal(randomCalls,0);assert.equal(Math.random() ,.25);assert.equal(randomCalls,1);
  }finally{
    for(const [key,value]of [['requestAnimationFrame',saved.raf],['requestIdleCallback',saved.idle],['setTimeout',saved.timer],['addEventListener',saved.add]]){
      if(value===undefined)delete globalThis[key];else globalThis[key]=value;
    }
    Math.random=saved.random;
  }
});

test('idle budgets and interleaved caller randomness leave publication order, UUIDs and geometry deterministic', () => {
  const run=budget=>{
    const {c,scene}=fixture(),callbacks=[];c.scheduleIdle=fn=>callbacks.push(fn);
    const original=Math.random;let callerCalls=0,slices=0;
    Math.random=()=>{callerCalls++;return .125;};
    try{
      applyDiet(c);
      while(callbacks.length){callbacks.shift()({didTimeout:budget===0,timeRemaining:()=>budget});slices++;Math.random();}
      assert.equal(callerCalls,slices,'builder UUIDs never consume the caller stream');
      return scene.children.filter(o=>o.userData.dietClass==='A').map(o=>({name:o.name,uuid:o.uuid,
        attributes:Object.fromEntries(Object.entries(o.geometry.attributes).map(([name,a])=>[name,[...a.array]]))}));
    }finally{Math.random=original;}
  };
  assert.deepEqual(run(0),run(100));
});
