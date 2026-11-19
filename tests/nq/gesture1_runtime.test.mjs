await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const THREE = await import('three');
const {makeHumanoid} = await import('../../js/character.js');
const {createCampusGestures} = await import('../../js/nq/shared/gesture_runtime.js');
const {createFlowers} = await import('../../js/nq/teachers/flowers.js');
const {createTeacherTalk} = await import('../../js/nq/teachers/talk.js');
const {photoHost} = await import('./nqfix1f_host.mjs');
const {readFileSync} = await import('node:fs');
const teachers = JSON.parse(readFileSync(new URL('../../content/nq/teachers.json', import.meta.url)));

function fixture() {
  const scene = new THREE.Scene(), player = makeHumanoid({hat: null}); scene.add(player.group);
  const game = {scene, player, pState: {pos: {x: 0, y: 0, z: 0}}, interior: {active: false}};
  let now = 0, phase = 'show';
  const layer = createCampusGestures({THREE, game, now: () => now, inCampus: x => x < 10, getPhase: () => phase, makeHumanoid,
    canvas: () => document.createElement('canvas')});
  return {scene, game, layer, setTime: t => {now = t;}, setPhase: p => {phase = p;}, place(s) {Object.assign(game.pState.pos, s);}};
}
test('GESTURE1 local and seeded crowd applause, outside-campus release and cleanup', () => {
  const f = fixture(), crowd = new THREE.Group(); crowd.name = 'nq_crowd'; f.scene.add(crowd);
  const rigs = [f.layer.makeBody({hat: null}), f.layer.makeBody({hat: null})]; rigs.forEach(r => crowd.add(r.group));
  f.game.player.playEmote(3); f.layer.tick(); f.setTime(200); f.layer.tick(); assert.equal(f.layer.state().claps, 3);
  const palms = rigs.map(r => ['L', 'R'].map(s => r.palmWorld(s, new THREE.Vector3()).toArray()));
  assert.notDeepEqual(palms[0], palms[1], 'crowd members do not clap in lockstep');
  f.game.player.group.position.x = 20; f.setTime(300); f.layer.tick(); assert.equal(f.layer.state().claps, 2);
  f.setPhase('flag'); f.setTime(600); f.layer.tick(); assert.equal(f.layer.state().claps, 0);
  rigs.forEach(r => assert.equal(r.emoteId(), -1, 'crowd attention uses existing stationary clip'));
  f.layer.dispose(); assert.equal(f.layer.state().claps, 0);
});
test('GESTURE1 yard form owns chalk until close/movement, with a 0.2 s release', () => {
  const f = fixture(); let open = true;
  assert.equal(f.layer.startWriting({origin: [0, 0, 0], yaw: .9, isOpen: () => open, place: f.place}), true);
  f.setTime(500); f.layer.tick(); assert.ok(f.layer.state().writing?.worldTip);
  open = false; f.setTime(600); f.layer.tick(); assert.ok(f.layer.writing());
  f.setTime(810); f.layer.tick(); assert.equal(f.layer.writing(), false);
  open = true; f.layer.startWriting({origin: [0, 0, 0], yaw: .9, isOpen: () => open, place: f.place});
  f.game.pState.pos.x += 1; f.setTime(900); f.layer.tick(); f.setTime(1110); f.layer.tick();
  assert.equal(f.layer.writing(), false); f.layer.dispose();
});
test('GESTURE1 campus wave raises the hand, releases outside and tolerates a headless host', () => {
  const f = fixture(), rig = f.game.player;
  rig.playEmote(1); f.layer.tick(); f.setTime(250); f.layer.tick();
  assert.equal(f.layer.state().waves, 1);
  assert.ok(rig.palmWorld('R', new THREE.Vector3()).y > rig.armR.getWorldPosition(new THREE.Vector3()).y + .15);
  rig.group.position.x = 20; f.layer.tick(); assert.equal(f.layer.state().waves, 0);
  delete f.game.player; f.layer.tick(); f.layer.dispose();
});
test('GESTURE1 real teacher button delays state/event until hand-over and rejects double clicks', () => {
  const h = photoHost(), f = fixture();
  const flowers = createFlowers({storage: null, now: () => Date.UTC(2026, 10, 20), teacherIds: ['nq_t01']}); flowers.claim();
  const receiver = makeHumanoid({hat: null}); receiver.group.position.z = .9; receiver.group.rotation.y = Math.PI; f.scene.add(receiver.group);
  let accepted = 0;
  const talk = createTeacherTalk({document: h.doc, L: p => p.vi, content: teachers, flowers,
    onGive: (_id, commit) => f.layer.give({receiver, scene: f.scene, place: f.place, commit: () => {accepted++; return commit();}, alive: () => !!talk.root})});
  talk.show({teacherId: 'nq_t01', role: 'student'});
  const button = h.all(talk.root).find(n => n.tagName === 'BUTTON' && n.textContent === teachers.ui.give.vi);
  button.click(); button.click(); assert.equal(flowers.state().held, 1); assert.equal(accepted, 0); assert.equal(button.disabled, true);
  f.setTime(799); f.layer.tick(); assert.equal(flowers.state().held, 1);
  f.setTime(800); f.layer.tick(); assert.equal(flowers.state().held, 0); assert.equal(accepted, 1);
  f.setTime(1500); f.layer.tick(); assert.equal(accepted, 1); assert.equal(f.layer.state().flowers.owner, 'receiver');
  f.setTime(2600); f.layer.tick(); assert.equal(f.layer.state().flowers, null);
  talk.dispose(); f.layer.dispose(); h.cleanup();
});
test('GESTURE1 closing before transfer preserves the unspent flower', () => {
  const f = fixture(), receiver = makeHumanoid({hat: null}); f.scene.add(receiver.group); receiver.group.position.z = .9;
  let active = true, commits = 0;
  f.layer.give({receiver, scene: f.scene, place: f.place, commit: () => {commits++; return {ok: true};}, alive: () => active});
  f.setTime(300); f.layer.tick(); active = false; f.setTime(900); f.layer.tick();
  assert.equal(commits, 0); assert.equal(f.layer.state().flowers, null); assert.equal(f.scene.getObjectByName('nq_gesture_bouquet'), undefined); f.layer.dispose();
});
test('GESTURE1 moving away before contact restores the existing give button', () => {
  const h = photoHost(), f = fixture(), flowers = createFlowers({storage: null, now: () => Date.UTC(2026, 10, 20), teacherIds: ['nq_t01']}); flowers.claim();
  const receiver = makeHumanoid({hat: null}); receiver.group.position.z = .9; f.scene.add(receiver.group);
  const talk = createTeacherTalk({document: h.doc, L: p => p.vi, content: teachers, flowers,
    onGive: (_id, commit, onCancel) => f.layer.give({receiver, scene: f.scene, place: f.place, commit, onCancel})});
  talk.show({teacherId: 'nq_t01', role: 'student'});
  const button = h.all(talk.root).find(n => n.tagName === 'BUTTON' && n.textContent === teachers.ui.give.vi);
  button.click(); assert.equal(button.disabled, true);
  f.game.player.group.position.x += 1; f.setTime(300); f.layer.tick();
  assert.equal(button.disabled, false); assert.equal(flowers.state().held, 1); assert.equal(f.layer.busy(), false);
  talk.dispose(); f.layer.dispose(); h.cleanup();
});
