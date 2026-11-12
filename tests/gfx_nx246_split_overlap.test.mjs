import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beginSplit, tagRoots, subsystemOf, hideSys, SUBSYSTEMS } from '../js/gfx/subsys.js';

const callbacks = ['onBeforeRender', 'onAfterRender', 'onBeforeShadow', 'onAfterShadow'];
const rowKeys = ['callsMain', 'callsShadow', 'trisMain', 'trisShadow'];
const zero = () => ({ callsMain: 0, callsShadow: 0, trisMain: 0, trisShadow: 0 });
const orders = [[0, 1], [1, 0], [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];

// Snapshot every own descriptor and the complete real Three prototype chain.
function snapshot(object) {
  const prototypes = [];
  for (let proto = Object.getPrototypeOf(object); proto; proto = Object.getPrototypeOf(proto)) {
    prototypes.push({ proto, descriptors: Object.getOwnPropertyDescriptors(proto) });
  }
  return { own: Object.getOwnPropertyDescriptors(object), prototypes };
}

function fixture(objects = [new THREE.Mesh()], autoReset = false) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), shadowCamera = new THREE.Camera();
  scene.add(...objects);
  const renderer = {
    info: { autoReset, render: { calls: 41, triangles: 101 } },
    render() {},
    shadowMap: { render() {} },
  };
  function draw(object = objects[0], { shadow = false, calls = 1, tris = 12, group = {}, body, before, after } = {}) {
    const args = shadow
      ? [renderer, object, camera, shadowCamera, object.geometry, object.material, group]
      : [renderer, scene, camera, object.geometry, object.material, group];
    const names = shadow ? callbacks.slice(2) : callbacks.slice(0, 2);
    const beforeResult = (before || object[names[0]]).apply(object, args);
    body?.();
    renderer.info.render.calls += calls;
    renderer.info.render.triangles += tris;
    const afterResult = (after || object[names[1]]).apply(object, args);
    return { args, beforeResult, afterResult };
  }
  return { scene, renderer, objects, draw };
}

function assertRows(rows, expected = {}) {
  assert.deepEqual(Object.keys(rows), [...SUBSYSTEMS]);
  for (const sys of SUBSYSTEMS) {
    assert.deepEqual(Object.keys(rows[sys]), rowKeys);
    assert.deepEqual(rows[sys], { ...zero(), ...expected[sys] }, sys);
  }
}

function originals(object, events) {
  const counts = Object.fromEntries(callbacks.map(name => [name, 0]));
  for (const [index, name] of callbacks.entries()) {
    Object.defineProperty(object, name, {
      value: function (...args) {
        counts[name]++;
        assert.equal(this, object);
        events?.push({ name, args });
      },
      writable: true, enumerable: index % 2 === 0, configurable: index % 2 !== 0,
    });
  }
  return counts;
}

test('NX246 failing first: A finishes before B, B records the next 1 call and 12 triangles', () => {
  const f = fixture(), mesh = f.objects[0], saved = snapshot(mesh);
  const a = beginSplit(f.scene, f.renderer), b = beginSplit(f.scene, f.renderer);
  try {
    assertRows(a.finish());
    f.draw();
    const rows = b.finish();
    assert.equal(rows.other.callsMain, 1, 'B must keep observing after A finishes');
    assert.equal(rows.other.trisMain, 12);
    assert.deepEqual(snapshot(mesh), saved);
    assert.equal(b.finish(), rows);
  } finally {
    a.finish(); b.finish();
  }
});

for (const order of orders) {
  test(`NX246 ${order.length} overlapping handles finish in order ${order.join(',')}`, () => {
    const f = fixture(), mesh = f.objects[0], counts = originals(mesh), saved = snapshot(mesh);
    const handles = order.map(() => beginSplit(f.scene, f.renderer)), finished = [];
    try {
      for (const [stage, index] of order.entries()) {
        f.draw(mesh, { calls: 2, tris: 17 });
        f.draw(mesh, { shadow: true, calls: 3, tris: 29 });
        const rows = handles[index].finish();
        assertRows(rows, { other: { callsMain: 2 * (stage + 1), callsShadow: 3 * (stage + 1),
          trisMain: 17 * (stage + 1), trisShadow: 29 * (stage + 1) } });
        finished.push({ index, rows, copy: structuredClone(rows) });
        for (const entry of finished) {
          assert.equal(handles[entry.index].finish(), entry.rows);
          assert.deepEqual(entry.rows, entry.copy);
        }
      }
      assert.deepEqual(snapshot(mesh), saved);
      for (const name of callbacks) assert.equal(counts[name], order.length, name);
    } finally {
      for (const handle of handles) handle.finish();
    }
  });
}

for (const autoReset of [false, true]) {
  test(`NX246 meshes, lines, points and sprites keep main/shadow deltas with autoReset=${autoReset}`, () => {
    const objects = [new THREE.Mesh(), new THREE.Line(), new THREE.Points(), new THREE.Sprite()];
    const systems = ['buildings', 'veg', 'water', 'ui'], tris = [12, 0, 0, 2];
    for (const [i, object] of objects.entries()) object.userData.gfxSys = systems[i];
    const counts = objects.map(o => originals(o)), f = fixture(objects, autoReset), saved = objects.map(snapshot);
    const rendererSaved = snapshot(f.renderer), render = f.renderer.render;
    const shadowRender = f.renderer.shadowMap.render, handles = orders[2].map(() => beginSplit(f.scene, f.renderer));
    try {
      for (let frame = 0; frame < 3; frame++) {
        for (const shadow of [true, false]) {
          if (autoReset) f.renderer.info.render = { calls: 0, triangles: 0 };
          for (const [i, object] of objects.entries()) f.draw(object, { shadow, calls: i + 1, tris: tris[i] });
        }
      }
      for (const index of [1, 0, 2]) {
        const expected = Object.fromEntries(systems.map((sys, i) => [sys, {
          callsMain: 3 * (i + 1), callsShadow: 3 * (i + 1), trisMain: 3 * tris[i], trisShadow: 3 * tris[i],
        }]));
        assertRows(handles[index].finish(), expected);
      }
      objects.forEach((object, i) => assert.deepEqual(snapshot(object), saved[i]));
      counts.forEach(count => callbacks.forEach(name => assert.equal(count[name], 3)));
      assert.equal(f.renderer.info.autoReset, autoReset);
      assert.equal(f.renderer.render, render);
      assert.equal(f.renderer.shadowMap.render, shadowRender);
      assert.deepEqual(snapshot(f.renderer), rendererSaved);
    } finally {
      handles.forEach(h => h.finish());
    }
  });
}

test('NX246 original before/after order, receiver, arguments and counter boundaries survive three observers', () => {
  const f = fixture(), mesh = f.objects[0], events = [], token = {}, shadowToken = {};
  for (const [i, name] of callbacks.entries()) mesh[name] = function (...args) {
    assert.equal(this, mesh);
    assert.equal(args[0], f.renderer);
    assert.equal(args[1], i < 2 ? f.scene : mesh);
    assert.equal(args.length, i < 2 ? 6 : 7);
    events.push({ name, args });
    f.renderer.info.render.calls += i % 2 ? 5 : 4;
    f.renderer.info.render.triangles += i % 2 ? 50 : 40;
    return i < 2 ? token : shadowToken;
  };
  const saved = snapshot(mesh), handles = [0, 1, 2].map(() => beginSplit(f.scene, f.renderer));
  try {
    const main = f.draw(), shadow = f.draw(mesh, { shadow: true, calls: 2, tris: 7 });
    assert.deepEqual(events.map(e => e.name), callbacks);
    for (const [i, event] of events.entries()) assert.deepEqual(event.args, i < 2 ? main.args : shadow.args);
    assert.equal(main.beforeResult, token); assert.equal(main.afterResult, token);
    assert.equal(shadow.beforeResult, shadowToken); assert.equal(shadow.afterResult, shadowToken);
    handles.forEach(h => assertRows(h.finish(), { other: { callsMain: 1, trisMain: 12, callsShadow: 2, trisShadow: 7 } }));
    assert.deepEqual(snapshot(mesh), saved);
  } finally { handles.forEach(h => h.finish()); }
});

test('NX246 nested original callbacks on the same object observe every draw once', () => {
  const f = fixture(), mesh = f.objects[0], trace = [];
  mesh.onBeforeRender = function (...args) {
    assert.equal(this, mesh);
    const label = args.at(-1).label;
    trace.push(`before ${label}`);
    if (label === 'outer') f.draw(mesh, { tris: 5, group: { label: 'before child' } });
  };
  mesh.onAfterRender = function (...args) {
    assert.equal(this, mesh);
    const label = args.at(-1).label;
    trace.push(`after ${label}`);
    if (label === 'outer') f.draw(mesh, { tris: 7, group: { label: 'after child' } });
  };
  const saved = snapshot(mesh), handles = [0, 1, 2].map(() => beginSplit(f.scene, f.renderer));
  try {
    f.draw(mesh, { group: { label: 'outer' }, body() { trace.push('body outer'); } });
    assert.deepEqual(trace, ['before outer', 'before before child', 'after before child', 'body outer',
      'after outer', 'before after child', 'after after child']);
    for (const index of [0, 2, 1]) assertRows(handles[index].finish(), { other: { callsMain: 3, trisMain: 24 } });
    assert.deepEqual(snapshot(mesh), saved);
  } finally { handles.forEach(h => h.finish()); }
});

test('NX246 nested draw bodies exclude child draws from the parent subsystem and pass', () => {
  const mesh = new THREE.Mesh(), line = new THREE.Line();
  mesh.userData.gfxSys = 'buildings'; line.userData.gfxSys = 'street';
  const f = fixture([mesh, line]), counts = [originals(mesh), originals(line)], saved = [mesh, line].map(snapshot);
  const handles = [0, 1, 2].map(() => beginSplit(f.scene, f.renderer));
  try {
    f.draw(mesh, { body() {
      f.draw(line, { calls: 2, tris: 0 });
      f.draw(mesh, { tris: 3 });
      f.draw(mesh, { shadow: true, calls: 4, tris: 9 });
    } });
    for (const index of [1, 2, 0]) assertRows(handles[index].finish(), {
      buildings: { callsMain: 2, trisMain: 15, callsShadow: 4, trisShadow: 9 }, street: { callsMain: 2 },
    });
    assert.deepEqual(counts[0], { onBeforeRender: 2, onAfterRender: 2, onBeforeShadow: 1, onAfterShadow: 1 });
    assert.deepEqual(counts[1], { onBeforeRender: 1, onAfterRender: 1, onBeforeShadow: 0, onAfterShadow: 0 });
    [mesh, line].forEach((o, i) => assert.deepEqual(snapshot(o), saved[i]));
  } finally { handles.forEach(h => h.finish()); }
});

test('NX246 final release restores inherited methods, data flags and configurable accessors exactly', () => {
  class ApplicationMesh extends THREE.Mesh {
    onBeforeRender() { calls++; assert.equal(this, inherited); }
    onAfterShadow() { calls++; assert.equal(this, inherited); }
  }
  let calls = 0, getterCalls = 0, setterCalls = 0;
  const inherited = new ApplicationMesh(), own = new THREE.Mesh(), accessor = new THREE.Mesh();
  originals(own);
  const original = function () { calls++; assert.equal(this, accessor); };
  Object.defineProperty(accessor, 'onBeforeRender', {
    get() { getterCalls++; return original; }, set() { setterCalls++; }, enumerable: false, configurable: true,
  });
  const f = fixture([inherited, own, accessor]), saved = f.objects.map(snapshot);
  const handles = [beginSplit(f.scene, f.renderer), beginSplit(f.scene, f.renderer)];
  try {
    f.objects.forEach(o => { f.draw(o); f.draw(o, { shadow: true }); });
    handles[0].finish(); handles[1].finish();
    f.objects.forEach((o, i) => assert.deepEqual(snapshot(o), saved[i]));
    assert.equal(calls, 3); assert.equal(getterCalls, 1); assert.equal(setterCalls, 0);
  } finally { handles.forEach(h => h.finish()); }
});

test('NX246 application callback replacement survives finish and retained released layers are inert', () => {
  const f = fixture(), mesh = f.objects[0], counts = originals(mesh);
  const handles = [beginSplit(f.scene, f.renderer), beginSplit(f.scene, f.renderer)];
  const retained = callbacks.map(name => mesh[name]), replacementCalls = [0, 0, 0, 0];
  // These descriptors belong to the application as soon as it replaces the callbacks.
  callbacks.forEach((name, i) => Object.defineProperty(mesh, name, {
    value: function () { replacementCalls[i]++; }, writable: false, enumerable: true, configurable: false,
  }));
  const replacement = snapshot(mesh);
  try {
    assertRows(handles[0].finish());
    f.draw(mesh, { before: retained[0], after: retained[1] });
    const rows = handles[1].finish();
    assertRows(rows, { other: { callsMain: 1, trisMain: 12 } });
    assert.deepEqual(snapshot(mesh), replacement);
    const frozen = structuredClone(rows);
    f.draw(mesh, { before: retained[0], after: retained[1] });
    f.draw(mesh, { shadow: true, before: retained[2], after: retained[3] });
    f.draw(); f.draw(mesh, { shadow: true });
    assert.deepEqual(rows, frozen);
    assert.deepEqual(replacementCalls, [1, 1, 1, 1]);
    assert.deepEqual(counts, { onBeforeRender: 2, onAfterRender: 2, onBeforeShadow: 1, onAfterShadow: 1 });
    assert.deepEqual(snapshot(mesh), replacement);
  } finally { handles.forEach(h => h.finish()); }
});

test('NX246 a newer descriptor on a retained dispatcher survives release without keeping observers', () => {
  const f = fixture(), mesh = f.objects[0], counts = originals(mesh);
  const a = beginSplit(f.scene, f.renderer), b = beginSplit(f.scene, f.renderer);
  Object.defineProperty(mesh, 'onBeforeRender', { writable: false });
  Object.defineProperty(mesh, 'onAfterRender', { enumerable: true });
  const changed = callbacks.slice(0, 2).map(name => Object.getOwnPropertyDescriptor(mesh, name));
  f.draw(); a.finish(); f.draw();
  const rows = b.finish(), frozen = structuredClone(rows);
  assertRows(rows, { other: { callsMain: 2, trisMain: 24 } });
  callbacks.slice(0, 2).forEach((name, i) => assert.deepEqual(Object.getOwnPropertyDescriptor(mesh, name), changed[i]));
  f.draw(); assert.deepEqual(rows, frozen);
  assert.equal(counts.onBeforeRender, 3); assert.equal(counts.onAfterRender, 3);
});

test('NX246 overlapping scene and subtree samples share callbacks only on their common objects', () => {
  const mesh = new THREE.Mesh(), line = new THREE.Line(), f = fixture([mesh, line]);
  mesh.userData.gfxSys = 'buildings'; line.userData.gfxSys = 'street';
  const counts = f.objects.map(o => originals(o)), saved = f.objects.map(snapshot);
  const scene = beginSplit(f.scene, f.renderer), subtree = beginSplit(mesh, f.renderer), sibling = beginSplit(line, f.renderer);
  try {
    f.draw(mesh); f.draw(line, { tris: 0 });
    assertRows(scene.finish(), { buildings: { callsMain: 1, trisMain: 12 }, street: { callsMain: 1 } });
    f.draw(mesh); f.draw(line, { tris: 0 });
    assertRows(sibling.finish(), { street: { callsMain: 2 } });
    assert.deepEqual(snapshot(line), saved[1]);
    f.draw(mesh);
    assertRows(subtree.finish(), { buildings: { callsMain: 3, trisMain: 36 } });
    assert.deepEqual(snapshot(mesh), saved[0]);
    assert.equal(counts[0].onBeforeRender, 3); assert.equal(counts[1].onBeforeRender, 2);
  } finally { scene.finish(); subtree.finish(); sibling.finish(); }
});

test('NX246 a handle can finish inside an original callback while another observes that draw', () => {
  const f = fixture(), mesh = f.objects[0]; let a, beforeCalls = 0, afterCalls = 0;
  mesh.onBeforeRender = function () { beforeCalls++; a.finish(); };
  mesh.onAfterRender = function () { afterCalls++; };
  const saved = snapshot(mesh);
  a = beginSplit(f.scene, f.renderer);
  const b = beginSplit(f.scene, f.renderer);
  try {
    f.draw(); assertRows(a.finish());
    assertRows(b.finish(), { other: { callsMain: 1, trisMain: 12 } });
    assert.equal(beforeCalls, 1); assert.equal(afterCalls, 1);
    assert.deepEqual(snapshot(mesh), saved);
  } finally { a.finish(); b.finish(); }
});

test('NX246 resets between passes and nonpositive deltas do not change renderer controls', () => {
  const f = fixture(), mesh = f.objects[0], saved = snapshot(mesh), a = beginSplit(f.scene, f.renderer), b = beginSplit(f.scene, f.renderer);
  try {
    f.draw(mesh, { shadow: true, calls: 2, tris: 24 });
    f.renderer.info.render = { calls: 0, triangles: 0 };
    a.finish(); f.draw();
    mesh.onBeforeRender();
    f.renderer.info.render = { calls: 0, triangles: 0 };
    mesh.onAfterRender();
    assertRows(b.finish(), { other: { callsMain: 1, trisMain: 12, callsShadow: 2, trisShadow: 24 } });
    assert.equal(f.renderer.info.autoReset, false);
    assert.deepEqual(snapshot(mesh), saved);
  } finally { a.finish(); b.finish(); }
});

for (const order of [[0, 1, 2], [2, 1, 0], [1, 2, 0]]) {
  test(`NX246 replacement delegates to an older wrapper with release order ${order.join(',')}`, () => {
    const f = fixture(), mesh = f.objects[0], counts = originals(mesh);
    const handles = [beginSplit(f.scene, f.renderer), beginSplit(f.scene, f.renderer)], appCounts = [0, 0, 0, 0];
    const retained = callbacks.map(name => mesh[name]);
    callbacks.forEach((name, i) => { mesh[name] = function () { appCounts[i]++; return retained[i].apply(this, arguments); }; });
    const replacement = snapshot(mesh);
    handles.push(beginSplit(f.scene, f.renderer));
    try {
      for (const [stage, index] of order.entries()) {
        f.draw(); f.draw(mesh, { shadow: true });
        assertRows(handles[index].finish(), { other: {
          callsMain: stage + 1, callsShadow: stage + 1, trisMain: 12 * (stage + 1), trisShadow: 12 * (stage + 1),
        } });
      }
      const finished = handles.map(h => structuredClone(h.finish()));
      f.draw(); f.draw(mesh, { shadow: true });
      handles.forEach((h, i) => assert.deepEqual(h.finish(), finished[i]));
      assert.deepEqual(snapshot(mesh), replacement);
      callbacks.forEach((name, i) => { assert.equal(counts[name], 4); assert.equal(appCounts[i], 4); });
    } finally { handles.forEach(h => h.finish()); }
  });
}

for (const name of callbacks) {
  test(`NX246 non-writable ${name} on a later object rolls back the entire installation`, () => {
    const first = new THREE.Mesh(), later = new THREE.Mesh(), f = fixture([first, later]);
    originals(first);
    Object.defineProperty(later, name, { value() {}, writable: false, configurable: true, enumerable: false });
    const saved = [first, later].map(snapshot);
    assert.throws(() => beginSplit(f.scene, f.renderer), TypeError);
    [first, later].forEach((object, i) => assert.deepEqual(snapshot(object), saved[i]));
    // A subsequent independent installation must have no phantom observer from the failure.
    f.scene.remove(later);
    const next = beginSplit(f.scene, f.renderer);
    try { f.draw(); assertRows(next.finish(), { other: { callsMain: 1, trisMain: 12 } }); }
    finally { next.finish(); }
    assert.deepEqual(snapshot(first), saved[0]);
  });
}

test('NX246 failed overlapping installation releases only its own layers', () => {
  const first = new THREE.Mesh(), later = new THREE.Mesh(), f = fixture([first]), counts = originals(first);
  const saved = snapshot(first), active = beginSplit(f.scene, f.renderer), live = snapshot(first);
  Object.defineProperty(later, 'onAfterShadow', { value() {}, writable: false });
  f.scene.add(later);
  const laterSaved = snapshot(later);
  try {
    assert.throws(() => beginSplit(f.scene, f.renderer), TypeError);
    assert.deepEqual(snapshot(first), live); assert.deepEqual(snapshot(later), laterSaved);
    f.draw(); f.draw(first, { shadow: true });
    assertRows(active.finish(), { other: { callsMain: 1, callsShadow: 1, trisMain: 12, trisShadow: 12 } });
    assert.deepEqual(snapshot(first), saved);
    callbacks.forEach(name => assert.equal(counts[name], 1));
  } finally { active.finish(); }
});

test('NX246 traversal and callback getter failures restore every previously installed descriptor', () => {
  for (const failure of ['traversal', 'getter', 'not extensible']) {
    const first = new THREE.Mesh(), later = new THREE.Mesh(), f = fixture([first, later]), error = new Error(failure);
    originals(first);
    if (failure === 'traversal') f.scene.traverse = visit => { visit(f.scene); visit(first); throw error; };
    if (failure === 'getter') Object.defineProperty(later, 'onAfterShadow', { get() { throw error; }, configurable: true });
    if (failure === 'not extensible') Object.preventExtensions(later);
    const saved = [first, later].map(snapshot);
    assert.throws(() => beginSplit(f.scene, f.renderer), failure === 'not extensible' ? TypeError : e => e === error);
    [first, later].forEach((o, i) => assert.deepEqual(snapshot(o), saved[i]));
  }
});

test('NX246 inherited non-writable callbacks and fixed accessors reject installation transactionally', () => {
  class ReadOnlyMesh extends THREE.Mesh {}
  Object.defineProperty(ReadOnlyMesh.prototype, 'onAfterShadow', { value() {}, writable: false });
  for (const later of [new ReadOnlyMesh(), new THREE.Mesh()]) {
    if (!(later instanceof ReadOnlyMesh)) Object.defineProperty(later, 'onAfterShadow', { get() { return () => {}; } });
    const first = new THREE.Mesh(), f = fixture([first, later]), saved = [first, later].map(snapshot);
    assert.throws(() => beginSplit(f.scene, f.renderer), TypeError);
    [first, later].forEach((o, i) => assert.deepEqual(snapshot(o), saved[i]));
  }
});

for (const phase of ['before', 'body', 'after']) {
  test(`NX246 finish in finally is idempotent after ${phase} throws and a survivor keeps measuring`, () => {
    const f = fixture(), mesh = f.objects[0], error = new Error('draw failed');
    const counts = originals(mesh), callback = phase === 'before' ? 'onBeforeRender' : 'onAfterRender';
    const original = mesh[callback]; let throwing = true;
    if (phase !== 'body') mesh[callback] = function () { original.apply(this, arguments); if (throwing) throw error; };
    const saved = snapshot(mesh), a = beginSplit(f.scene, f.renderer), b = beginSplit(f.scene, f.renderer);
    try {
      assert.throws(() => {
        try { f.draw(mesh, { body() { if (phase === 'body') throw error; } }); }
        finally { const rows = a.finish(); assert.equal(a.finish(), rows); }
      }, e => e === error);
      throwing = false;
      f.draw();
      assertRows(b.finish(), { other: { callsMain: phase === 'after' ? 2 : 1, trisMain: phase === 'after' ? 24 : 12 } });
      assert.deepEqual(snapshot(mesh), saved);
      assert.equal(counts.onBeforeRender, 2);
      assert.equal(counts.onAfterRender, phase === 'after' ? 2 : 1);
    } finally { a.finish(); b.finish(); }
  });
}

test('NX246 100 repeated three-handle cycles restore all descriptors and exact invocation totals', () => {
  const objects = [new THREE.Mesh(), new THREE.Line(), new THREE.Points(), new THREE.Sprite()];
  const tris = [12, 0, 0, 2], counts = objects.map(o => originals(o)), f = fixture(objects), saved = objects.map(snapshot);
  const retainedRows = [];
  for (let cycle = 0; cycle < 100; cycle++) {
    const order = orders[2 + cycle % 6], handles = [0, 1, 2].map(() => beginSplit(f.scene, f.renderer));
    try {
      for (const [stage, index] of order.entries()) {
        objects.forEach((o, i) => { f.draw(o, { tris: tris[i] }); f.draw(o, { shadow: true, tris: tris[i] }); });
        const rows = handles[index].finish();
        assertRows(rows, { other: { callsMain: 4 * (stage + 1), callsShadow: 4 * (stage + 1),
          trisMain: 14 * (stage + 1), trisShadow: 14 * (stage + 1) } });
        retainedRows.push({ rows, copy: structuredClone(rows) });
      }
      objects.forEach((o, i) => assert.deepEqual(snapshot(o), saved[i], `cycle ${cycle}`));
      counts.forEach(count => callbacks.forEach(name => assert.equal(count[name], 3 * (cycle + 1))));
    } finally { handles.forEach(h => h.finish()); }
  }
  retainedRows.forEach(({ rows, copy }) => assert.deepEqual(rows, copy));
});

test('NX246 provided exports retain their source signatures, classification and QA hide behaviour', () => {
  const source = readFileSync(new URL('../js/gfx/subsys.js', import.meta.url), 'utf8');
  for (const name of ['beginSplit', 'tagRoots', 'hideSys']) assert.match(source, new RegExp(`export function ${name}\\(`, 'm'));
  const scene = new THREE.Scene(), root = new THREE.Group(), mesh = new THREE.Mesh(), explicit = new THREE.Mesh();
  root.name = 'buildings'; root.add(mesh); explicit.userData.gfxSys = 'water'; root.add(explicit); scene.add(root);
  assert.equal(tagRoots(scene, { world: { trees: { group: root } } }), scene);
  assert.equal(subsystemOf(mesh), 'veg'); assert.equal(subsystemOf(explicit), 'water');
  assert.equal(Object.hasOwn(mesh.userData, 'gfxSys'), false);
  const local = { hostname: 'localhost', search: '' };
  hideSys(scene, 'veg', true, local); assert.equal(root.visible, false);
  hideSys(scene, 'veg', false, local); assert.equal(root.visible, true);
  assert.throws(() => hideSys(scene, 'veg', true, { hostname: 'example.invalid', search: '' }), /local QA/);
});
