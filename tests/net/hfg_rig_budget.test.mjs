// HOTFIX G — trần bộ khung N1 người chơi khác ở TIER ≤ 1 (bộ nhớ điện thoại, IOSMEM/growth.json).
// Chạy được cả hai cách: node --test tests/net/hfg_rig_budget.test.mjs
//                        node --import ./tests/net/register.mjs --test tests/net/hfg_rig_budget.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

await import('./register.mjs');   // loader 'three' + device/world giả (idempotent nếu đã --import)
const THREE = await import('three');
const { createRemoteAvatars } = await import('../../js/net/remote_avatars.js');
const { withN1Gender } = await import('../../js/shared/n1.js');
const { MODE } = await import('../../js/shared/constants.js');

const rigCount = (scene) => { let n = 0; scene.traverse(o => { if (o.isSkinnedMesh) n++; }); return n; };
const rec = (x, z) => ({ x, z, y: 2, yaw: 0, spd: 0, state: MODE.WALK });

// Mô phỏng như tmp/growth/growth_ra.mjs: mỗi 15 s có 3 người mới cách 4–8 m, đợt trước đi ra 150 m nhưng vẫn kết nối.
function wave({ tier, ios = false, seconds = 240 }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.3, 500);
  camera.position.set(0, 4, 8); camera.lookAt(0, 2, 0); camera.updateMatrixWorld();
  const ra = createRemoteAvatars({ scene, camera, tier, ios });
  const live = []; let id = 100, maxRigs = 0;
  const looks = [withN1Gender(null, 'male'), withN1Gender(null, 'female')];
  for (let t = 0; t <= seconds * 1000 + 8000; t += 100) {
    const ms = 10000 + t;
    if (t % 15000 === 0) {
      for (const a of live) if (a.near) { a.near = false; a.x = 150 + (a.id % 20); a.z = 150; }
      for (let i = 0; i < 3; i++) { const a = { id: ++id, x: 4 + i * 2, z: -6, near: true }; live.push(a); ra.enter(a.id, rec(a.x, a.z), looks[a.id % 2], ms - 150); }
    }
    for (const a of live) ra.update(a.id, rec(a.x, a.z), ms - 100);
    ra.frame(0.1, ms - 50, camera.position);
    maxRigs = Math.max(maxRigs, rigCount(scene));
  }
  return { ra, scene, live, maxRigs, rigs: rigCount(scene) };
}

test('TIER 1: other players far away for > 6 s release their N1 rig — rigs do not pile up', () => {
  const r = wave({ tier: 1 });
  assert.equal(r.live.length, 51);
  assert.ok(r.rigs <= 32, `rigs at end ${r.rigs}`);
  assert.ok(r.maxRigs <= 34, `max live rigs ${r.maxRigs}`);
  const near = r.ra.positions().filter(p => p.n1).map(p => p.netId).sort();
  assert.deepEqual(near, r.live.filter(a => a.near).map(a => a.id).sort(), 'the current near wave still gets full rigs');
  r.ra.dispose(); assert.equal(rigCount(r.scene), 0);
});

test('TIER 1: at most 10 full rigs (nearest first), the rest keep the cheap marker; iOS 8', () => {
  for (const [ios, max, inR, outR] of [[false, 32, 19, 22], [true, 24, 19, 22]]) {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.3, 500);
    camera.position.set(0, 4, 0); camera.updateMatrixWorld();
    const ra = createRemoteAvatars({ scene, camera, tier: 1, ios });
    const m = withN1Gender(null, 'male');
    for (let i = 0; i < max + 3; i++) ra.enter(10 + i, rec(2 + i * 0.4, 0), m, 1000);   // 2..16 m
    ra.enter(50, rec(inR, 0), m, 1000); ra.enter(51, rec(outR, 0), m, 1000);
    for (let k = 0; k < 5; k++) ra.frame(1 / 30, 1120 + k * 33, camera.position);
    const n1 = ra.positions().filter(p => p.n1).map(p => p.netId).sort((a, b) => a - b);
    assert.deepEqual(n1, Array.from({ length: max }, (_, i) => 10 + i), `ios=${ios}`);
    assert.equal(rigCount(scene), max);
    assert.equal(ra.positions().length, max + 5, 'everybody is still drawn as a marker');
    // nearest five walk 150 m away → after 6 s their rigs are freed and the next ones get rigs
    for (let i = 0; i < max; i++) ra.update(10 + i, rec(150 + i, 150), 1200);
    for (let k = 0; k < 250; k++) { const t = 1300 + k * 33; for (let i = 0; i < max; i++) ra.update(10 + i, rec(150 + i, 150), t - 100); ra.frame(1 / 30, t, camera.position); }
    const after = ra.positions().filter(p => p.n1).map(p => p.netId);
    assert.ok(after.every(id => id >= 10 + max), `far players lost their rig ${after}`);
    assert.ok(rigCount(scene) <= max, `rigs ${rigCount(scene)}`);
    assert.ok(ra.stats().rigDrops >= max);
    ra.dispose();
  }
});

test('TIER 2/3 (PC) unchanged: no rig cap, no idle release', () => {
  for (const tier of [2, 3]) {
    const r = wave({ tier, seconds: 60 });
    assert.equal(r.rigs, r.live.length, `tier ${tier}: every player that came near keeps its rig until leave()`);
    r.ra.dispose();
  }
});
