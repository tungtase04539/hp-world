await import('../../net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const THREE = await import('three');
const { footprintIndex } = await import('../../../js/footprints.js');
const { terraces } = await import('../../../js/lm/svd_lachtray.js');

const stand = terraces.find(t => t.id === 'W'), back = stand.rows.at(-1).d1;
const point = (u, d) => [stand.frame.ox + u * Math.cos(stand.frame.th) + d * Math.sin(stand.frame.th),
  stand.frame.oz - u * Math.sin(stand.frame.th) + d * Math.cos(stand.frame.th)];
// Independent build() constants, available even when BASE has no camSlabs.
const roof = { ring: [[-stand.length / 2, back - .725 * stand.depth], [stand.length / 2, back - .725 * stand.depth],
  [stand.length / 2, back + .005 * stand.depth], [-stand.length / 2, back + .005 * stand.depth]].map(p => point(...p)),
  y0: stand.rows.at(-1).y + 3.1 - .56, y1: stand.rows.at(-1).y + 3.1 - .34 };
const source = readFileSync(new URL('../../../js/main.js', import.meta.url), 'utf8');
const start = source.indexOf('function updateCamera(dt) {');
const body = source.slice(start, source.indexOf('\ncamera.position.set(SPAWN.x', start));
function host(aspect = 16 / 9) {
  const pState = { pos: new THREE.Vector3(), mounted: null };
  const camera = new THREE.PerspectiveCamera(60, aspect, .3, 6000);
  const cam = { yaw: 0, pitch: .34, dist: 13, cur: 13, snap: true, occlude: true, lastDrag: 0 };
  const fp = footprintIndex({ camSlabs: [roof] });
  const update = new Function('THREE', 'pState', 'camera', 'cam', 'fp', 'surfaceY', 'gamehooks', `
    const _tgt = new THREE.Vector3(), _tgtS = new THREE.Vector3(), _des = new THREE.Vector3();
    const wrapPI = a => Math.atan2(Math.sin(a), Math.cos(a));
    ${body}; return updateCamera;
  `)(THREE, pState, camera, cam, fp, () => 2, { emit() {} });
  return { pState, camera, cam, update };
}
function inside(x, z) {
  let yes = false;
  for (let i = 0, j = 3; i < 4; j = i++) {
    const a = roof.ring[j], b = roof.ring[i];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}
test('LTSTADbFUF default W top preserves a visible-avatar boom on PC and phone', () => {
  for (const aspect of [16 / 9, 390 / 844]) {
    const h = host(aspect);
    h.pState.pos.set(681.3245046492301, 13.16, 681.1152687670551);
    h.cam.yaw = Math.atan2(h.pState.pos.x - 727.33, h.pState.pos.z - 627.805);
    h.update(1 / 60);
    assert.ok(h.cam.cur >= 5, `avatar boom ${h.cam.cur}`);
    assert.ok(h.camera.position.y <= roof.y0 - .35 + 1e-9, `camera under soffit: ${h.camera.position.y}`);
    h.camera.updateMatrixWorld();
    // The complete seated body, not only its hair, lies within the frustum.
    for (const y of [13.6, 14.8]) {
      const p = new THREE.Vector3(h.pState.pos.x, y, h.pState.pos.z).project(h.camera);
      assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1, JSON.stringify(p));
    }
  }
});
test('LTSTADbFUF lower-row edge witness constrains all four near-plane corners', () => {
  const h = host();
  h.pState.pos.set(646.3039769824095, 4.76, 626.5404277927755);
  Object.assign(h.cam, { pitch: 1.25, yaw: 5.497787143782138 });
  h.update(1 / 60); h.camera.updateMatrixWorld();
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    const p = new THREE.Vector3(x, y, -1).unproject(h.camera);
    assert.ok(!inside(p.x, p.z) || p.y < roof.y0, JSON.stringify(p));
  }
});
