import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Group, Mesh, BoxGeometry, MeshBasicMaterial } from 'three';
import { collectContactCasters, createContactShadows } from '../js/gfx/shadow/contact.js';

function fixture(t, count, capacity = 1) {
  const scene = new Scene(), root = new Group();
  const geometry = new BoxGeometry(.6, 1, .8), material = new MeshBasicMaterial();
  root.userData.gfxSys = 'actors';
  scene.add(root);
  const actors = Array.from({ length: count }, (_, i) => {
    const object = new Mesh(geometry, material);
    object.position.set(100 + i, i, 0);
    root.add(object);
    return object;
  });
  const records = actors.map(object => ({ object, instance: -1, rx: .3, rz: .4, alpha: .2, minY: 0 }));
  const api = createContactShadows({ profile: 'T1', casters: records, maxInstances: capacity });
  const camera = { position: { x: 0, y: 1, z: 0 } }, frame = { camera };
  const matrices = api.mesh.instanceMatrix.array, alpha = api.mesh.geometry.getAttribute('aShA').array;
  const work = api.info().workBuffers, retained = { ...work };
  const f = { scene, root, actors, records, api, camera, frame, matrices, alpha, maxReads: 0 };
  f.tick = (elapsed = {}) => {
    const before = api.stats();
    api.update({ ...frame, ...elapsed });
    const after = api.stats(), reads = after.visited - before.visited;
    assert.ok(reads >= 0 && reads <= 32, `candidate reads ${reads}`);
    assert.ok(after.refreshes - before.refreshes <= 1, 'one sweep can start per update');
    assert.ok(api.mesh.count <= capacity);
    assert.equal(api.mesh.instanceMatrix.array, matrices);
    assert.equal(api.mesh.geometry.getAttribute('aShA').array, alpha);
    assert.equal(api.info().workBuffers, work);
    for (const key of Object.keys(retained)) assert.equal(work[key], retained[key], key);
    f.maxReads = Math.max(f.maxReads, reads);
    return after;
  };
  t.after(() => { api.dispose(); geometry.dispose(); material.dispose(); });
  scene.updateMatrixWorld(true);
  return f;
}

function finish(f, firstFrame = {}) {
  const slices = Math.max(1, Math.ceil(f.records.length / 32));
  for (let i = 0; i < slices; i++) {
    const after = f.tick(i === 0 ? firstFrame : {});
    assert.equal(after.pending, i + 1 < slices);
    assert.equal(after.cursor, Math.min(f.records.length, (i + 1) * 32));
  }
  return slices;
}

function front(f, actors) {
  assert.equal(f.api.mesh.count, actors.length);
  for (let i = 0; i < actors.length; i++) {
    const object = actors[i], k = i * 16;
    assert.equal(f.matrices[k + 12], Math.fround(object.matrixWorld.elements[12]));
    assert.equal(f.matrices[k + 13], Math.fround(object.matrixWorld.elements[13]));
    assert.equal(f.matrices[k + 14], Math.fround(object.matrixWorld.elements[14]));
  }
}

function selected(f) {
  return Array.from({ length: f.api.mesh.count }, (_, i) => f.actors[f.matrices[i * 16 + 13]]);
}

test('NX284 stationary camera discovers the entering Mesh after the selected Mesh leaves', t => {
  const f = fixture(t, 2), [a, b] = f.actors;
  a.position.set(1, 0, 0); b.position.set(100, 0, 0);
  f.scene.updateMatrixWorld(true);
  f.tick();
  assert.equal(f.matrices[12], 1);
  assert.equal(f.api.stats().visited, 2);
  a.position.x = 100; b.position.x = 2;
  f.scene.updateMatrixWorld(true);
  for (let i = 0; i < 180; i++) f.tick({ realDt: 1 / 60 });
  assert.equal(f.matrices[12], 2, 'the entering actor replaces the actor now at x100');
  assert.ok(f.alpha[0] > 0);
  assert.equal(f.alpha[0], Math.fround(.2));
  assert.equal(f.api.stats().refreshes, 4);
  assert.equal(f.api.stats().visited, 8);
  t.diagnostic(`NX284 witness x=${f.matrices[12]} alpha=${f.alpha[0]} refreshes=${f.api.stats().refreshes} visited=${f.api.stats().visited} maxReads=${f.maxReads}`);
});

test('NX284 uses realDt before dt, falls back only for nullish realDt, and resets each completed sweep', t => {
  const f = fixture(t, 2);
  f.actors[0].position.x = 1; f.scene.updateMatrixWorld(true); f.tick();
  f.tick({ realDt: .75, dt: 100 });
  f.tick({ realDt: .125, dt: 100 });
  assert.equal(f.api.stats().refreshes, 1);
  f.tick({ realDt: null, dt: .125 });
  assert.equal(f.api.stats().refreshes, 2);
  f.tick({ dt: .5 });
  f.tick({ realDt: undefined, dt: .5 });
  assert.equal(f.api.stats().refreshes, 3);
  for (let i = 0; i < 100; i++) f.tick();
  assert.equal(f.api.stats().refreshes, 3, 'snapshots do not advance elapsed time');
  f.tick({ realDt: .75 });
  assert.equal(f.api.stats().refreshes, 3, 'the previous completed sweep reset elapsed time');
  f.tick({ realDt: .25 });
  assert.equal(f.api.stats().refreshes, 4);
});

test('NX284 invalid dt neither poisons a partial second nor causes a rescan storm', t => {
  const f = fixture(t, 2);
  f.actors[0].position.x = 1; f.scene.updateMatrixWorld(true); f.tick();
  f.tick({ realDt: .5 });
  const invalid = [
    {}, { dt: null }, { dt: 0 }, { dt: -1 }, { dt: NaN }, { dt: Infinity }, { dt: -Infinity }, { dt: '1' },
    { realDt: NaN, dt: 10 }, { realDt: Infinity, dt: 10 }, { realDt: -Infinity, dt: 10 },
    { realDt: -1, dt: 10 }, { realDt: 0, dt: 10 }, { realDt: '1', dt: 10 },
  ];
  const quiet = f.api.stats();
  for (let i = 0; i < 5; i++) for (const elapsed of invalid) {
    f.tick(elapsed);
    assert.deepEqual(f.api.stats(), quiet);
  }
  f.tick({ realDt: .5 });
  assert.equal(f.api.stats().refreshes, 2, 'valid time still completes the second');
  const completed = f.api.stats();
  for (const elapsed of invalid) { f.tick(elapsed); assert.deepEqual(f.api.stats(), completed); }
});

test('NX284 fractional frame durations start the next sweep by one accumulated second', t => {
  for (const hz of [10, 30, 60, 120, 144, 1000]) {
    const f = fixture(t, 0);
    f.tick();
    for (let i = 0; i < hz - 1; i++) {
      f.tick({ realDt: 1 / hz });
      assert.equal(f.api.stats().refreshes, 1, `${hz} Hz before one second`);
    }
    f.tick({ realDt: 1 / hz });
    assert.equal(f.api.stats().refreshes, 2, `${hz} Hz at one second`);
  }
});

test('NX284 a large finite dt schedules one sweep without catch-up backlog', t => {
  const f = fixture(t, 65);
  f.actors[0].position.x = 1; f.scene.updateMatrixWorld(true); finish(f);
  f.actors[0].position.x = 100; f.actors[64].position.x = 2; f.scene.updateMatrixWorld(true);
  assert.equal(f.tick({ realDt: Number.MAX_VALUE }).pending, true);
  assert.equal(f.api.stats().refreshes, 2);
  for (let i = 0; i < 2; i++) f.tick({ realDt: Number.MAX_VALUE });
  assert.equal(f.api.stats().pending, false);
  assert.equal(f.api.stats().refreshes, 2, 'elapsed time during a pending sweep is cleared on completion');
  assert.equal(f.matrices[12], 2);
  const completed = f.api.stats();
  for (let i = 0; i < 100; i++) f.tick();
  assert.deepEqual(f.api.stats(), completed);
  f.tick({ realDt: .75 });
  assert.deepEqual(f.api.stats(), completed);
  f.tick({ realDt: .25 });
  assert.equal(f.api.stats().refreshes, 3);
  assert.equal(f.api.stats().cursor, 32);
});

test('NX284 N=0 completes empty sweeps and remains quiet without elapsed time', t => {
  const f = fixture(t, 0);
  f.tick();
  assert.deepEqual(f.api.stats(), { instances: 0, refreshes: 1, pending: false, cursor: 0, visited: 0 });
  for (let i = 0; i < 3; i++) f.tick({ realDt: .25 });
  assert.equal(f.api.stats().refreshes, 1);
  f.tick({ realDt: .25 });
  assert.equal(f.api.stats().refreshes, 2);
  for (let i = 0; i < 100; i++) f.tick();
  assert.equal(f.api.stats().refreshes, 2);
  assert.equal(f.api.mesh.count, 0);
  assert.equal(f.api.stats().visited, 0);
});

test('NX284 N=2 publishes the complete replacement at one second and removes actors outside the radius', t => {
  const f = fixture(t, 2), [a, b] = f.actors;
  a.position.x = 1; f.scene.updateMatrixWorld(true); f.tick();
  a.position.x = 100; b.position.x = 2; f.scene.updateMatrixWorld(true);
  f.tick({ dt: .75 }); front(f, [a]); assert.equal(f.alpha[0], 0);
  f.tick({ dt: .25 }); front(f, [b]); assert.equal(f.alpha[0], Math.fround(.2));
  b.position.x = 100; f.scene.updateMatrixWorld(true); f.tick({ realDt: 1 });
  assert.equal(f.api.mesh.count, 0);
  assert.equal(f.api.stats().visited, 6);
});

for (const count of [65, 1003]) {
  test(`NX284 N=${count} keeps the complete front roster until a timed sweep publishes`, t => {
    const f = fixture(t, count, 4), slices = Math.ceil(count / 32);
    for (let i = 0; i < 4; i++) f.actors[i].position.x = i + 1;
    f.scene.updateMatrixWorld(true);
    for (let i = 0; i < slices; i++) {
      const after = f.tick();
      if (after.pending) assert.equal(f.api.mesh.count, 0, 'initial partial selection stays hidden');
    }
    const old = selected(f);
    assert.equal(old.length, 4);
    for (const actor of old) actor.position.x += 1000;
    const entering = f.actors.slice(-4);
    entering.forEach((actor, i) => { actor.position.x = i + 2; });
    f.scene.updateMatrixWorld(true);
    const visited = f.api.stats().visited;
    for (let i = 0; i < slices; i++) {
      const after = f.tick(i === 0 ? { realDt: 1 } : {});
      assert.equal(after.pending, i + 1 < slices);
      if (after.pending) {
        front(f, old);
        for (let j = 0; j < old.length; j++) assert.equal(f.alpha[j], 0);
      }
    }
    assert.deepEqual(selected(f).map(actor => f.actors.indexOf(actor)).sort((a, b) => a - b),
      entering.map(actor => f.actors.indexOf(actor)));
    front(f, selected(f));
    for (let i = 0; i < 4; i++) {
      assert.equal(f.alpha[i], Math.fround(.2));
      assert.equal(f.matrices[i * 16], Math.fround(.3));
      assert.equal(f.matrices[i * 16 + 10], Math.fround(.4));
    }
    assert.equal(f.api.stats().visited - visited, count);
    assert.equal(f.maxReads, 32);
    assert.ok(slices <= 2 * Math.ceil(count / 32) + 2);
    t.diagnostic(`N=${count} slices=${slices} visited=${f.api.stats().visited - visited} maxReads=${f.maxReads}`);
  });

  test(`NX284 N=${count} changes behind the cursor converge after two eligible sweeps`, t => {
    const f = fixture(t, count), [a, b] = f.actors, slices = Math.ceil(count / 32);
    a.position.x = 1; f.scene.updateMatrixWorld(true); finish(f);
    let updates = 1;
    assert.equal(f.tick({ realDt: 1 }).pending, true);
    assert.equal(f.api.stats().cursor, 32);
    a.position.set(100, 3, 0); a.rotation.y = Math.PI / 2; a.scale.set(2, 1, 3);
    b.position.x = 2;
    f.scene.updateMatrixWorld(true);
    for (let i = 1; i < slices; i++) {
      f.tick(); updates++;
      front(f, [a]);
      assert.equal(f.alpha[0], 0);
      assert.ok(Math.abs(f.matrices[2] + .6) < 1e-6);
      assert.ok(Math.abs(f.matrices[8] - 1.2) < 1e-6);
    }
    assert.equal(f.api.stats().pending, false);
    assert.equal(f.api.stats().refreshes, 2);
    for (let i = 0; i < slices; i++) {
      const after = f.tick(i === 0 ? { realDt: 1 } : {}); updates++;
      if (after.pending) front(f, [a]);
    }
    front(f, [b]);
    assert.equal(f.alpha[0], Math.fround(.2));
    assert.equal(updates, 2 * slices);
    assert.ok(updates <= 2 * Math.ceil(count / 32) + 2);
    assert.equal(f.api.stats().visited, 3 * count);
    t.diagnostic(`N=${count} mid-sweep convergence updates=${updates} bound=${2 * slices + 2} maxReads=${f.maxReads}`);
  });
}

test('NX284 timed selection retains the existing max-heap tie membership and order', t => {
  const f = fixture(t, 65, 4);
  for (let i = 0; i < 64; i++) f.actors[i].position.x = 5;
  f.scene.updateMatrixWorld(true); finish(f);
  front(f, f.actors.slice(0, 4));
  f.actors[64].position.x = 1; f.scene.updateMatrixWorld(true);
  finish(f, { realDt: 1 });
  front(f, [f.actors[1], f.actors[3], f.actors[2], f.actors[64]]);
  finish(f, { dt: 1 });
  front(f, [f.actors[1], f.actors[3], f.actors[2], f.actors[64]]);
});

test('NX284 hidden actors and hidden ancestors are excluded on refresh and followed while pending', t => {
  const f = fixture(t, 65, 2), [a, b, c, d] = f.actors, hidden = new Group();
  f.root.add(hidden); hidden.add(c); hidden.visible = false; a.visible = false;
  [a, b, c, d].forEach((actor, i) => { actor.position.x = i + 1; });
  f.scene.updateMatrixWorld(true); finish(f);
  const old = selected(f);
  assert.deepEqual(old.map(actor => f.actors.indexOf(actor)).sort(), [1, 3]);
  a.visible = true; hidden.visible = true; b.visible = false;
  f.tick(); front(f, old);
  assert.equal(f.alpha[old.indexOf(b)], 0, 'visibility follows without waiting for selection');
  f.tick({ realDt: 1 }); front(f, old);
  f.tick(); front(f, old);
  f.tick();
  assert.deepEqual(selected(f).map(actor => f.actors.indexOf(actor)).sort(), [0, 2]);
  f.root.visible = false; f.tick();
  assert.equal(f.alpha[0], 0); assert.equal(f.alpha[1], 0);
  finish(f, { realDt: 1 });
  assert.equal(f.api.mesh.count, 0);
  f.root.visible = true; finish(f, { realDt: 1 });
  assert.deepEqual(selected(f).map(actor => f.actors.indexOf(actor)).sort(), [0, 2]);
});

test('NX284 initial and greater-than-five-metre movement sweeps still work without dt', t => {
  const f = fixture(t, 65);
  f.actors[0].position.x = 1; f.scene.updateMatrixWorld(true); finish(f);
  const initial = f.api.stats();
  f.camera.position.x = 5; f.tick();
  assert.deepEqual(f.api.stats(), initial, 'exactly five metres keeps the existing threshold');
  f.camera.position.x = 5.01;
  f.tick({ realDt: NaN });
  assert.equal(f.api.stats().refreshes, 2);
  assert.equal(f.api.stats().pending, true);
  f.tick(); f.tick();
  const completed = f.api.stats();
  for (let i = 0; i < 100; i++) f.tick();
  assert.deepEqual(f.api.stats(), completed);
  f.tick({ realDt: .75 });
  assert.deepEqual(f.api.stats(), completed);
  f.tick({ realDt: .25 });
  assert.equal(f.api.stats().refreshes, 3);
});

test('NX284 collection still supplies real actor records with the existing footprint metadata', t => {
  const f = fixture(t, 2);
  f.actors[0].geometry.userData.shadow = [.3, .4, .2];
  const casters = collectContactCasters({ scene: f.scene });
  assert.equal(casters.records.length, 2);
  for (let i = 0; i < 2; i++) {
    assert.equal(casters.records[i].object, f.actors[i]);
    assert.equal(casters.records[i].instance, -1);
    assert.equal(casters.records[i].rx, .3);
    assert.equal(casters.records[i].rz, .4);
    assert.equal(casters.records[i].alpha, .2);
  }
  assert.ok(casters.audit.some(row => row.name === 'traffic' && row.covered));
});

test('NX284 repeated disposal during a timed sweep releases each resource once and stops updates', t => {
  const f = fixture(t, 65);
  f.actors[0].position.x = 1; f.scene.updateMatrixWorld(true); finish(f);
  f.scene.add(f.api.mesh);
  f.tick({ realDt: 1 });
  assert.equal(f.api.stats().pending, true);
  const disposed = { mesh: 0, geometry: 0, material: 0 };
  f.api.mesh.addEventListener('dispose', () => { disposed.mesh++; });
  f.api.mesh.geometry.addEventListener('dispose', () => { disposed.geometry++; });
  f.api.mesh.material.addEventListener('dispose', () => { disposed.material++; });
  f.api.dispose(); f.api.dispose(); f.api.dispose();
  assert.deepEqual(disposed, { mesh: 1, geometry: 1, material: 1 });
  assert.equal(f.api.mesh.parent, null);
  const before = f.api.stats(), matrices = [...f.matrices], alpha = [...f.alpha];
  for (let i = 0; i < 10; i++) f.tick({ realDt: Number.MAX_VALUE });
  assert.deepEqual(f.api.stats(), before);
  assert.deepEqual([...f.matrices], matrices);
  assert.deepEqual([...f.alpha], alpha);
});

test('NX284 disabled profiles and zero capacity remain safe without a contact mesh', () => {
  for (const options of [{ profile: 'T0' }, { profile: 'T1', maxInstances: 0 }]) {
    const api = createContactShadows({ ...options, casters: [] });
    try {
      assert.equal(api.mesh, null);
      for (const realDt of [1, Number.MAX_VALUE, NaN, -1]) api.update({ camera: { position: { x: 0, z: 0 } }, realDt });
      assert.deepEqual(api.stats(), { instances: 0, refreshes: 0, pending: false, cursor: 0, visited: 0 });
    } finally { api.dispose(); api.dispose(); }
  }
});
