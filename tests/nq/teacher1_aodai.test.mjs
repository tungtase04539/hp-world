// TEACHER1 (19/11/2026): cô giáo áo dài — tệp mô hình có mặt + trong ngân sách (đầy đủ / nhẹ), bộ nạp không làm mất
// hình nhân cũ khi lỗi, sự kiện tặng hoa phát đúng clip, và bản dựng phát hành chép đủ hai tệp.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

await import('../net/register.mjs');
const THREE = await import('three');
const { makeHumanoid } = await import('../../js/character.js');
const { createTeacherRoster } = await import('../../js/nq/teachers/roster.js');
const A = await import('../../js/nq/teachers/aodai.js');
const F = await import('../../js/nq/shared/gesture_flowers.js');
const read = file => fs.readFileSync(new URL('../../' + file, import.meta.url));
const teachers = JSON.parse(read('content/nq/teachers.json')).teachers;
const spot = { x: 3, y: 2, z: 5, yaw: .4 };
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

function glb(file) {
  const bytes = read(file);
  assert.equal(bytes.toString('latin1', 0, 4), 'glTF', file + ' is a binary glTF');
  assert.equal(bytes.readUInt32LE(8), bytes.length, file + ' header length matches the file');
  const jsonLength = bytes.readUInt32LE(12), json = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength)), bin = bytes.subarray(20 + jsonLength + 8);
  const images = json.images.map(image => {
    const view = json.bufferViews[image.bufferView], data = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
    assert.equal(image.mimeType, 'image/jpeg');
    for (let i = 2; i < data.length;) { // JPEG SOFn marker carries the size
      const marker = data[i + 1], length = data.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xc3) return { width: data.readUInt16BE(i + 7), height: data.readUInt16BE(i + 5), bytes: data.length };
      i += 2 + length;
    }
    throw Error('no JPEG size');
  });
  const tris = json.meshes.flatMap(mesh => mesh.primitives).reduce((sum, p) => sum + json.accessors[p.indices].count / 3, 0);
  return { bytes: bytes.length, json, images, tris };
}

test('TEACHER1 assets: full and lite exist, same rig and clips, inside the NPC budgets', () => {
  const full = glb(A.AODAI_FULL), lite = glb(A.AODAI_LITE);
  assert.equal(A.AODAI_LITE, A.AODAI_FULL.replace(/^assets\//, 'assets_lite/'), 'lite mirrors the full path');
  for (const [name, model, maxTris, texture, maxBytes] of [['full', full, 30000, 2048, 3.5 * 2 ** 20], ['lite', lite, 15000, 1024, 1.7 * 2 ** 20]]) {
    assert.ok(model.tris <= maxTris && model.tris > maxTris * .8, `${name}: ${model.tris} triangles`);
    assert.ok(model.bytes <= maxBytes, `${name}: ${model.bytes} bytes`);
    assert.ok(model.images.length >= 1 && model.images.length <= 2, name + ' base colour (+ normal)');
    for (const image of model.images) assert.deepEqual([image.width, image.height], [texture, texture], name + ' texture size');
    assert.equal(model.json.meshes.length, 1); assert.equal(model.json.materials.length, 1); assert.equal(model.json.skins.length, 1);
    assert.equal(model.json.skins[0].joints.length, 24);
    assert.deepEqual(model.json.animations.map(clip => clip.name).sort(), [...A.AODAI_CLIPS].sort(), name + ' clip names are the loader contract');
    assert.ok(model.json.extensionsUsed.includes('EXT_meshopt_compression'), name + ' geometry is meshopt-compressed');
    assert.equal(model.json.materials[0].pbrMetallicRoughness.metallicFactor, 0);
    for (const bone of ['Hips', 'Head', 'neck', 'LeftHand', 'RightHand']) assert.ok(model.json.nodes.some(node => node.name === bone), `${name} has ${bone}`);
    // No text, no embedded names of services or people in the shipped JSON chunk.
    assert.doesNotMatch(JSON.stringify(model.json), /meshy|openai|gpt|hp-world|teacher1/i);
  }
});

test('TEACHER1R release: each file has its own allow-list row pointing at the provenance record, and the record matches the bytes', async () => {
  const {createHash} = await import('node:crypto');
  const manifest = JSON.parse(read('tools/pages_manifest.json')), record = JSON.parse(read('assets/nq/teacher/PROVENANCE.json'));
  for (const file of [A.AODAI_FULL, A.AODAI_LITE]) {
    const rows = manifest.include.filter(entry => entry.glob === file);
    assert.equal(rows.length, 1, file + ' has exactly one literal include (never a wildcard)');
    assert.match(rows[0].why, /TEACHER1/); assert.match(rows[0].why, /assets\/nq\/teacher\/PROVENANCE\.json/);
    assert.match(file, /\.glb\.bin$/, 'copied byte-for-byte by the build (BINARY_EXT .bin)');
    assert.equal(record.files[file].sha256, createHash('sha256').update(read(file)).digest('hex'), file + ' bytes are the recorded ones');
  }
  assert.equal(manifest.include.filter(entry => /teacher/.test(entry.glob)).length, 2, 'the provenance record itself is not shipped');
  assert.equal(manifest.include.findIndex(entry => entry.glob === A.AODAI_LITE), manifest.include.findIndex(entry => entry.glob === A.AODAI_FULL) + 1);
  assert.equal(manifest.include[manifest.include.findIndex(entry => entry.glob === A.AODAI_LITE) + 1].glob, 'assets/nhahat_portrait.jpg', 'rows sit right before the portrait row');
  for (const key of ['gen', 'remesh', 'rig', 'retarget_receive']) assert.match(record.model.tasks[key], /^[0-9a-f-]{36}$/);
  assert.ok(record.concept.prompts.front.length > 200 && record.approval.includes('19/11/2026'));
});

test('TEACHER1 retint: plum tunic pixels turn jade; skin, hair and ivory stay', () => {
  const rule = A.AODAI_TINT.nq_t01, pixels = new Uint8ClampedArray([92, 38, 110, 255, 226, 180, 150, 255, 20, 18, 22, 255, 240, 236, 225, 255]);
  A.retintPixels(pixels, rule);
  assert.ok(pixels[1] > pixels[0] && pixels[1] > pixels[2] * .9, 'tunic is now green-dominant: ' + [...pixels.subarray(0, 3)]);
  assert.deepEqual([...pixels.subarray(4)], [226, 180, 150, 255, 20, 18, 22, 255, 240, 236, 225, 255]);
  assert.equal(A.AODAI_TINT.nq_t03, undefined, 'the stall teacher keeps the approved plum');
});

function fakeSource(receiveSeconds = 1) {
  const scene = new THREE.Group(), bone = new THREE.Bone(); bone.name = 'Hips'; scene.add(bone);
  for (const [name, x] of [['LeftHand', .1], ['RightHand', -.1]]) { const hand = new THREE.Bone(); hand.name = name; hand.position.set(x, 1, 0); bone.add(hand); }
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()); scene.add(mesh);
  const clip = (name, seconds) => new THREE.AnimationClip(name, seconds, [new THREE.NumberKeyframeTrack('Hips.position[y]', [0, seconds], [0, 1])]);
  return { scene, animations: [clip('Idle', 2), clip('Nod', 1), clip('Receive', receiveSeconds), clip('Talk', 2), clip('Unknown', 1)] };
}

test('TEACHER1 actor: idle by default, greets once on approach, turns within its limit, receive then back to idle', () => {
  const actor = A.createAodaiActor({ THREE, source: fakeSource(), teacherId: 'nq_t03' });
  assert.equal(actor.tris, 12); assert.equal(actor.busy(), false);
  actor.update(.05, { x: 0, z: 10 }); assert.equal(actor.busy(), false, 'far away: stays idle');
  actor.update(.05, { x: 2, z: 2 }); assert.equal(actor.busy(), true, 'nods when the player comes close');
  for (let i = 0; i < 40; i++) actor.update(.05, { x: 2, z: 2 });
  assert.equal(actor.busy(), false, 'back to idle after the nod');
  assert.ok(Math.abs(actor.group.rotation.y - Math.PI / 4) < .05, 'faces the player: ' + actor.group.rotation.y);
  for (let i = 0; i < 60; i++) actor.update(.05, { x: 3, z: -.5 });
  assert.ok(actor.group.rotation.y <= A.AODAI_TURN_MAX + 1e-6, 'never twists past the limit');
  actor.update(.05, { x: 2, z: 2 }); assert.equal(actor.busy(), false, 'no second nod without leaving');
  actor.play('Receive', 'Missing'); assert.equal(actor.busy(), true);
  for (let i = 0; i < 40; i++) actor.update(.05, null, true);
  assert.equal(actor.busy(), false);
  actor.update(NaN, { x: NaN, z: 1 }); actor.dispose(); actor.dispose(); actor.update(.1, null); actor.play('Nod');
  assert.equal(actor.group.parent, null);
  assert.throws(() => A.createAodaiActor({ THREE, source: { scene: new THREE.Group(), animations: [] }, teacherId: 'x' }), /AODAI_NO_IDLE/);
});

test('TEACHER1 loader: other teachers and non-browser hosts resolve to null without touching the network', async () => {
  assert.equal(await A.loadAodaiActor('nq_t04'), null);
  assert.equal(await A.loadAodaiActor('nq_t02'), null);
  assert.equal(await A.loadAodaiActor('nq_t03'), null, 'no document under node');
  assert.deepEqual([...A.AODAI_TEACHERS], ['nq_t01', 'nq_t03']);
});

test('TEACHER1 roster: the old figure stays until the model is ready, and comes back when the model fails', async () => {
  const rows = teachers.filter(t => t.id === 'nq_t03' || t.id === 'nq_t04'), parent = new THREE.Group();
  const made = [], played = [];
  const actorFor = id => id === 'nq_t03' ? Promise.resolve((() => { const group = new THREE.Group(); let broken = false;
    const actor = { group, tris: 29550, meshes: 1, play: (...names) => played.push(names), update() { if (broken) throw Error('boom'); }, dispose() { group.removeFromParent(); actor.disposed = true; }, fail() { broken = true; } };
    made.push(actor); return actor; })()) : Promise.resolve(null);
  const roster = createTeacherRoster({ makeHumanoid, teachers: rows, spots: { nq_t03: spot, nq_t04: { ...spot, x: 6 } }, parent, focus: () => ({ x: 3, z: 7 }), actorFor, talkOpen: () => false });
  const teacher = roster.teachers.find(row => row.id === 'nq_t03'), guard = roster.teachers.find(row => row.id === 'nq_t04');
  assert.equal(teacher.rig.mesh.visible, true, 'procedural figure is there first');
  assert.equal(roster.actor('nq_t03'), null);
  await settle();
  assert.equal(teacher.rig.mesh.visible, false); assert.equal(made[0].group.parent, teacher.rig.group);
  assert.equal(guard.rig.mesh.visible, true); assert.equal(roster.actor('nq_t04'), null, 'the guard keeps the simple figure');
  assert.equal(roster.stats().tris, 29550 + guard.rig.tris);
  roster.update(.016, 1);
  globalThis.dispatchEvent?.(new CustomEvent('hp3d:nq', { detail: { type: 'flower_given', teacherId: 'nq_t03' } }));
  globalThis.dispatchEvent?.(new CustomEvent('hp3d:nq', { detail: { type: 'flower_given', teacherId: 'nq_t04' } }));
  if (globalThis.dispatchEvent) assert.deepEqual(played, [['Receive']]);
  made[0].fail();
  assert.doesNotThrow(() => roster.update(.016, 2), 'a broken model never throws into the frame loop');
  assert.equal(teacher.rig.mesh.visible, true, 'old figure is back'); assert.equal(made[0].disposed, true); assert.equal(roster.actor('nq_t03'), null);
  roster.dispose();
});

test('TEACHER1 roster: a rejected or throwing loader leaves every figure standing; late models are released', async context => {
  context.mock.method(console, 'warn', () => {});
  const row = teachers.filter(t => t.id === 'nq_t01');
  for (const actorFor of [() => Promise.reject(Error('404')), () => { throw Error('sync'); }, () => null, undefined]) {
    const roster = createTeacherRoster({ makeHumanoid, teachers: row, spots: { nq_t01: spot }, parent: new THREE.Group(), actorFor });
    await settle();
    assert.equal(roster.teachers[0].rig.mesh.visible, true);
    assert.doesNotThrow(() => roster.update(.016, 1));
    assert.equal(roster.stats().meshes, 2);
    roster.dispose();
  }
  let release, disposed = 0;
  const late = createTeacherRoster({ makeHumanoid, teachers: row, spots: { nq_t01: spot }, parent: new THREE.Group(), actorFor: () => new Promise(resolve => { release = resolve; }) });
  late.dispose(); release({ group: new THREE.Group(), dispose() { disposed++; } }); await settle();
  assert.equal(disposed, 1, 'a model that arrives after disposal is released, not attached');
});

test('TEACHER1R hand-over: the exchange clock drives her Receive clip; the bouquet goes from the hand-over point to her hands', () => {
  const actor = A.createAodaiActor({ THREE, source: fakeSource(7), teacherId: 'nq_t03' }), target = [0, 1.2, .45];
  const driver = actor.flowerReceiver();
  assert.ok(driver); assert.equal(actor.driven(), true); assert.equal(actor.flowerReceiver(), null, 'one exchange at a time');
  actor.play('Nod'); actor.update(.016, { x: 2, z: 2 }, true);
  let state = driver.update(0, target);
  assert.ok(Math.abs(state.clipTime - A.AODAI_RECEIVE_LEAD) < 1e-6, 'starts ahead so the hands are out at the hand-over');
  assert.deepEqual(state.centre, target);
  state = driver.update(F.FLOWER_TIMING.handover, target);
  assert.ok(Math.abs(state.clipTime - (A.AODAI_RECEIVE_LEAD + F.FLOWER_TIMING.handover)) < 1e-6); assert.deepEqual(state.centre, target, 'bouquet is exactly at the hand-over point when it changes hands');
  for (let i = 0; i < 5; i++) actor.update(.05, null); // roster ticks in between never restart or re-time the clip
  state = driver.update(F.FLOWER_TIMING.handover + A.AODAI_TAKE + .2, target);
  const hipsY = (A.AODAI_RECEIVE_LEAD + F.FLOWER_TIMING.handover + A.AODAI_TAKE + .2) / 7; // fake clip lifts Hips 0→1 m
  assert.ok(Math.abs(state.centre[0]) < 1e-6 && Math.abs(state.centre[1] - (1 + hipsY + A.AODAI_HOLD_UP)) < .03 && Math.abs(state.centre[2] - A.AODAI_HOLD_FORWARD) < 1e-6, 'between her wrists, a little forward and up: ' + state.centre);
  assert.equal(state.weight, 1); assert.deepEqual(Object.keys(state.palms), ['L', 'R']);
  assert.ok(Math.abs(actor.group.rotation.y) < .2, 'her own turn goes back to straight ahead while the exchange aims her');
  driver.dispose(); driver.dispose();
  assert.equal(actor.driven(), false); assert.equal(actor.busy(), true, 'the clip finishes on its own after the hand-over');
  for (let i = 0; i < 120; i++) actor.update(.05, null);
  assert.equal(actor.busy(), false, 'then idle');
  const cancelled = actor.flowerReceiver(); cancelled.update(.3, target); cancelled.dispose();
  assert.equal(actor.busy(), false, 'cancelled before the hand-over: straight back to idle');
  actor.dispose(); assert.equal(actor.flowerReceiver(), null);
  const noHands = A.createAodaiActor({ THREE, source: { scene: (() => { const g = new THREE.Group(), b = new THREE.Bone(); b.name = 'Hips'; g.add(b); return g; })(), animations: fakeSource().animations }, teacherId: 'nq_t01' });
  assert.equal(noHands.flowerReceiver(), null, 'no wrists: the standard receiver is used');
});

test('TEACHER1R hand-over: GESTURE1 exchange uses her driver on the receiver side and leaves the old figure unposed', () => {
  const giver = makeHumanoid({}), receiver = makeHumanoid({}), scene = new THREE.Scene();
  giver.group.position.set(0, 0, .9); scene.add(giver.group, receiver.group);
  const before = []; receiver.group.traverse(node => { if (node.isBone) before.push(node.quaternion.toArray().join()); });
  const calls = [], held = [.02, 1.14, .26];
  const receiverGesture = { update(time, target) { calls.push(time); return { centre: time < F.FLOWER_TIMING.handover ? [...target] : held, palms: { L: held, R: held }, weight: 1 }; }, dispose() { calls.push('dispose'); } };
  let commits = 0;
  const exchange = F.createFlowerExchange({ THREE, giver, receiver, scene, canvas: () => ({ getContext: () => null }), receiverGesture, onHandover: () => { commits++; return true; } });
  assert.equal(exchange.update(.4), true); assert.equal(exchange.state().owner, 'giver');
  assert.equal(exchange.update(1.2), true); assert.equal(commits, 1); assert.equal(exchange.state().owner, 'receiver');
  assert.deepEqual(exchange.bouquet.mesh.position.toArray().map(n => +n.toFixed(4)), held, 'the bouquet follows her hands');
  const after = []; receiver.group.traverse(node => { if (node.isBone) after.push(node.quaternion.toArray().join()); });
  assert.deepEqual(after, before, 'no arm solver touched the hidden procedural figure');
  assert.equal(exchange.update(F.FLOWER_TIMING.end + .01), false); assert.equal(calls.at(-1), 'dispose');
  assert.equal(exchange.bouquet.mesh.parent, null);
});

test('TEACHER1R hand-over: the installer asks the loaded model, and falls back to the standard receiver while it loads', () => {
  const install = read('js/nq/glue/install.js').toString('utf8'), runtime = read('js/nq/shared/gesture_runtime.js').toString('utf8');
  assert.match(install, /const actor=hit\?roster\.actor\?\.\(id\):yardActs\.teacherActor\?\.\(\);/);
  assert.match(install, /receiverGesture:\(\)=>actor\?\.flowerReceiver\?\.\(\)\?\?null/);
  assert.match(runtime, /try \{ custom = receiverGesture\(\) \?\? null; \} catch \{ custom = null; \}/);
  assert.match(read('js/nq/yard/acts.js').toString('utf8'), /teacherActor: \(\) => roster\?\.actor\?\.\(YARD_TEACHER_ID\) \?\? null/);
});

test('TEACHER1 placement: the áo dài teacher takes the stall-front spot, the guard keeps his dialogue', () => {
  const install = read('js/nq/glue/install.js').toString('utf8'), integration = JSON.parse(read('content/nq/integration.json'));
  assert.match(install, /export const STALL_TEACHER_ID='nq_t03', STALL_GUARD_SIDE=2\.1;/);
  assert.match(install, /spots:\{nq_t04:guardSpot,\[STALL_TEACHER_ID\]:gateSpot\}/);
  assert.match(install, /talk\.show\(\{teacherId:'nq_t04'/); assert.match(install, /talk\.show\(\{teacherId:STALL_TEACHER_ID/);
  assert.deepEqual(integration.stallTeacher, { vi: 'Trò chuyện với cô giáo', en: 'Talk to the teacher' });
  assert.ok(A.AODAI_TEACHERS.includes('nq_t03'));
  assert.equal(read('js/main.js').toString('utf8').split('\n').length - 1, 1798, 'js/main.js untouched');
});
