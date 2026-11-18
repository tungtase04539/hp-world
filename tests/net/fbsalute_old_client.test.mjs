// FBSALUTE — a browser still on the release-2 web build (9e86c4f06) receives WALK + SFLAG.CARGO from a
// saluting player. Execute that build's receive module (js/net/remote_avatars.js, read from Git): it must draw
// exactly the walker it draws for plain WALK — no crash, no vehicle, no gesture, no pose.
// Scope, stated exactly: ONLY remote_avatars.js (and, in the first test, constants/n1/quant) is the release-2 file.
// Its imports resolve to today's tree (N1 rig, models...). That is sound because the modules that decide what a
// state byte MEANS are unchanged since that release — the last test proves them byte-identical.
await import('./register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {execFileSync} = await import('node:child_process');
const THREE = await import('three');
const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets} = await import('../../js/n1_assets.js');
const {MODE, SFLAG} = await import('../../js/shared/constants.js');
const {withN1Gender} = await import('../../js/shared/n1.js');
const release = '9e86c4f06';
const read = file => execFileSync('git', ['show', release + ':' + file], {cwd: new URL('../../', import.meta.url), encoding: 'utf8', timeout: 30000, maxBuffer: 4 * 1024 * 1024});
const loadOld = async file => { const origin = new URL('../../' + file, import.meta.url), source = read(file).replace(/from (['"])([^'"]+)\1/g, (_, q, p) => 'from ' + q + (p.startsWith('.') ? new URL(p, origin).href : p) + q); return import('data:text/javascript,' + encodeURIComponent(source)); };

function fixture() {
  const scene = new THREE.Group(), bones = [];
  const bone = (name, parent, x, y, z = 0) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); parent.add(b); bones.push(b); return b; };
  const hips = bone('Hips', scene, 0, .9), spine = bone('Spine', hips, 0, .15), spine1 = bone('Spine01', spine, 0, .13), spine2 = bone('Spine02', spine1, 0, .14);
  const neck = bone('neck', spine2, 0, .08); bone('Head', neck, 0, .1);
  for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
    const sh = bone(side + 'Shoulder', spine2, sign * .06, .02), arm = bone(side + 'Arm', sh, sign * .13, 0);
    const fore = bone(side + 'ForeArm', arm, 0, -.25), hand = bone(side + 'Hand', fore, 0, -.25);
    hand.rotation.x = Math.PI;
    const leg = bone(side + 'UpLeg', hips, sign * .1, 0), shin = bone(side + 'Leg', leg, 0, -.4); bone(side + 'Foot', shin, 0, -.4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-.1, .1, 0, .1, .1, 0, 0, 1.7, 0], 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial()); scene.add(mesh); mesh.bind(new THREE.Skeleton(bones));
  const animations = ['Idle', 'Walk', 'Run', 'Wave', 'Phone', 'SitDown', 'Sit', 'Stand'].map(name => new THREE.AnimationClip(name, 1, [
    new THREE.NumberKeyframeTrack('Hips.rotation[y]', [0, 1], [0, 0]), new THREE.NumberKeyframeTrack('LeftArm.rotation[z]', [0, 1], [.9, .9])]));
  return {scene, animations};
}
const load = GLTFLoader.prototype.loadAsync;
GLTFLoader.prototype.loadAsync = async () => fixture();
configureN1Assets({male: 'fbsalute-old-male', female: 'fbsalute-old-female'}, s => s, s => s + '-lite');
test.after(() => { GLTFLoader.prototype.loadAsync = load; });
const SALUTE = MODE.WALK | SFLAG.CARGO << 3;

test('FBSALUTE release-2 code (web client and the server deployed from it): same state-byte layout, and its flag validation keeps WALK+CARGO', async () => {
  const constants = await loadOld('js/shared/constants.js'), n1 = await loadOld('js/shared/n1.js'), quant = await loadOld('js/shared/quant.js');
  assert.deepEqual({...constants.SFLAG}, {...SFLAG}); assert.deepEqual({...constants.MODE}, {...MODE});
  assert.equal(n1.validatedN1Flags(MODE.WALK, SFLAG.CARGO), SFLAG.CARGO, 'the release-2 server relays the bit for a walker');
  assert.equal(n1.validatedN1Flags(MODE.WALK, SFLAG.CARGO | SFLAG.BUSY), SFLAG.CARGO | SFLAG.BUSY);
  assert.equal(quant.packState(MODE.WALK, SFLAG.CARGO), SALUTE); assert.equal(constants.vmodeOf(SALUTE), MODE.WALK);
  // The gateway of that release applies exactly this validation, then overrides CARGO only for a passenger.
  const gateway = read('server/src/game/gateway.js');
  const lines = gateway.split(/\r?\n/).map(line => line.trim()), at = lines.indexOf('let flags = validatedN1Flags(mode, m.flags);');
  assert.ok(at > 0);
  assert.equal(lines[at + 1], 'if (mode === MODE.PILLION) flags = (flags & ~(SFLAG.CARGO | SFLAG.HORN)) | (s.ride ? seatFlags(s.ride.seat) : 0);');
  assert.equal(lines[at + 2], 'e.setPose(m.x, m.z, y, m.yaw, spd, mode, flags);');
});

test('FBSALUTE release-2 web client: WALK+CARGO is drawn exactly like plain WALK on its own receive path (near N1 rig, far body, late join)', async () => {
  const old = await loadOld('js/net/remote_avatars.js');
  const {vmodeOf, seatOfFlags} = await loadOld('js/shared/constants.js'), {n1Phone} = await loadOld('js/shared/n1.js');
  assert.equal(vmodeOf(SALUTE), MODE.WALK, 'not a vehicle'); assert.equal(n1Phone(MODE.WALK, SFLAG.CARGO), false, 'not a phone');
  assert.equal(typeof seatOfFlags, 'function');
  // The same script on the old client, once with the plain state and once with the salute bit.
  async function play(state) {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .1, 100); camera.position.set(0, 2, 6); camera.lookAt(0, 1, 0); camera.updateMatrixWorld();
    const ra = old.createRemoteAvatars({scene, camera, tier: 3}), trace = [], warned = [];
    const warn = console.warn, error = console.error; console.warn = (...a) => warned.push(a.join(' ')); console.error = (...a) => warned.push(a.join(' '));
    try {
      const rec = (i, s) => ({x: i === 2 ? 60 : i * .4, z: 0, y: 2, yaw: .7, spd: 0, state: s});
      ra.enter(1, rec(1, 0), withN1Gender(null, 'male'), 1000);      // starts normal, then salutes
      ra.enter(2, rec(2, 0), withN1Gender(null, 'female'), 1000);    // far: instanced body
      ra.frame(1 / 60, 1120, camera.position);
      for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r));
      let now = 1120;
      for (let f = 0; f < 240; f++) {
        now += 1000 / 60;
        const s = f >= 30 && f < 180 ? state : 0; // salute for 2.5 s, then release
        ra.update(1, rec(1, s), now - 100); ra.update(2, rec(2, s), now - 100);
        if (f === 60) ra.enter(3, rec(3, state), withN1Gender(null, 'female'), now - 100); // late joiner first seen saluting
        if (f > 60) ra.update(3, rec(3, s), now - 100);
        ra.frame(1 / 60, now, camera.position);
        if (f % 10 === 0) await new Promise(r => setImmediate(r));
        const rigs = scene.children.map(g => g.getObjectByName('N1_male') || g.getObjectByName('N1_female')).filter(Boolean);
        const stats = ra.stats();
        trace.push(JSON.stringify({f, drawn: stats.drawn, n1: stats.n1, count: stats.count, bikes: stats.bikes, peds: stats.peds,
          debug: [1, 2, 3].map(id => { const d = ra.debug(id); return d && {...d, state: undefined, flags: undefined}; }),
          pose: [1, 2, 3].map(id => { const p = ra.poseOf(id); return p && {vm: p.vm, mode: p.mode, kind: p.kind, yaw: +p.yaw.toFixed(4)}; }),
          hands: rigs.map(r => r.visible && r.getObjectByName('LeftHand').getWorldPosition(new THREE.Vector3()).toArray().map(v => +v.toFixed(5)))}));
      }
      return {trace, warned, final: ra.stats(), positions: ra.positions().map(p => p.state)};
    } finally { console.warn = warn; console.error = error; ra.dispose(); }
  }
  const plain = await play(0), salute = await play(SALUTE);
  assert.deepEqual(salute.warned, [], 'the old client logs nothing');
  assert.equal(plain.trace.length, 240);
  assert.ok(JSON.parse(plain.trace[100]).n1 >= 1, 'the comparison covers a loaded N1 rig');
  assert.ok(JSON.parse(plain.trace[100]).drawn === 3, 'near, far and late avatars are all drawn');
  assert.ok(JSON.parse(plain.trace[100]).hands.some(Boolean), 'hands are sampled on a visible rig');
  for (let f = 0; f < 240; f++) assert.equal(salute.trace[f], plain.trace[f], 'frame ' + f + ': identical picture with and without the salute bit');
  for (const row of salute.trace.map(JSON.parse)) for (const d of row.debug) if (d) assert.equal(d.pose ?? 0, 0, 'no gesture pose');
  for (const row of salute.trace.map(JSON.parse)) for (const p of row.pose) if (p) { assert.equal(p.vm, MODE.WALK); assert.equal(p.kind ?? null, plain.trace.map(JSON.parse)[0].pose[0].kind ?? null); }
});

test('FBSALUTE release-2 comparison is sound: the modules that interpret the state byte are byte-identical to that release', async () => {
  const {readFileSync} = await import('node:fs');
  const norm = s => s.replace(/\r\n/g, '\n');
  for (const file of ['js/shared/constants.js', 'js/shared/n1.js', 'js/shared/quant.js'])
    assert.equal(norm(readFileSync(new URL('../../' + file, import.meta.url), 'utf8')), norm(read(file)), file + ' unchanged since release 2');
});
