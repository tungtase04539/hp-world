await import('./net/register.mjs');
// HFF 18/11/2026 — camera trường THPT Ngô Quyền tầng 2 (chủ dự án: "Camera khi nhân vật vào trường lên tầng 2, đang có
// vấn đề nghiêm trọng"). Lỗi gốc: footprints.js chỉ đọc mass ĐẦU TIÊN chứa điểm; sàn đi được của khuôn viên (sân,
// hiên, sàn tầng 2) đứng trước tường/trụ ⇒ cần boom không thấy tường, không có trần/mái ⇒ lên S9/tầng 2 camera vọt
// lên trên mái, nhân vật bị mái che hết. Test chạy được với TEST_TARGET_ROOT=<bản nền> để chứng minh đỏ trên nền.
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const path = await import('node:path');
const { pathToFileURL } = await import('node:url');
const { createHash } = await import('node:crypto');
const probe = await import('../tools/qa/nqcampus/layout_probe.mjs');

const ROOT = process.env.TEST_TARGET_ROOT || probe.ROOT;
const url = p => pathToFileURL(path.join(ROOT, p)).href;
const THREE = await import('three');
const b = await probe.buildLayout(ROOT);
const E = b.info.campus.elements;
const { footprintIndex } = await import(url('js/footprints.js'));
const { SITE } = await import(url('js/nq/site.js'));
let CV = null;
try { CV = await import(url('js/cam_volumes.js')); } catch { /* BASE: no camera volumes module */ }
const LAND_H = 2, KEY = 'thptnq';

// Same as js/lm/index.js installPlan (unchanged): every terrace goes to world.decks AND lmMasses (first), then solids.
function campusMasses() {
  const masses = [];
  for (const t of b.pend.terraces) masses.push({ key: KEY, ring: t.ring, h: Math.max(...t.rows.map(r => r.y)) - LAND_H, proc: true });
  for (const { ring, h } of b.pend.solids) masses.push({ key: KEY, ring, h, proc: true });
  return masses;
}
const world = { lmMasses: campusMasses(), decks: b.decks };
const fp = footprintIndex(world);
const surfaceY = (x, z, ref) => Math.max(LAND_H, b.decks.yAt(x, z, ref));

// Production updateCamera body (same seam as LTSTADbFU/NX25 cameraHost).
function cameraHost(body, index) {
  const pState = { pos: new THREE.Vector3(), mounted: null }, camera = new THREE.PerspectiveCamera(60, 16 / 9, .3, 6000);
  const cam = { yaw: 0, pitch: .34, dist: 13, cur: 13, snap: true, occlude: true, lastDrag: -1e9 };
  const update = new Function('THREE', 'pState', 'camera', 'cam', 'fp', 'surfaceY', 'gamehooks', `
    const _tgt = new THREE.Vector3(), _tgtS = new THREE.Vector3(), _des = new THREE.Vector3();
    const wrapPI = a => { while(a > Math.PI) a -= Math.PI*2; while(a < -Math.PI) a += Math.PI*2; return a; };
    ${body}; return updateCamera;
  `)(THREE, pState, camera, cam, index, surfaceY, { emit() {} });
  return { pState, camera, cam, update };
}
const bodyOf = source => { const a = source.indexOf('function updateCamera(dt) {'); return source.slice(a, source.indexOf('\ncamera.position.set(SPAWN.x', a)); };
const mainBody = bodyOf(fs.readFileSync(path.join(ROOT, 'js/main.js'), 'utf8'));

// Every emitted campus triangle (world coordinates) for an independent visibility check.
const tris = [];
for (const buf of b.buffers.values()) for (let n = 0; n < buf.i.length; n += 3) {
  const P = [0, 1, 2].map(k => new THREE.Vector3(...buf.p.slice(buf.i[n + k] * 3, buf.i[n + k] * 3 + 3)));
  tris.push({ P, lo: [0, 1, 2].map(i => Math.min(...P.map(p => p.getComponent(i)))), hi: [0, 1, 2].map(i => Math.max(...P.map(p => p.getComponent(i)))) });
}
const _ray = new THREE.Ray(), _hit = new THREE.Vector3(), _d = new THREE.Vector3();
// First campus surface between camera (beyond the 0.3 m near plane) and point p, or null.
function blocker(camPos, p, near = .3) {
  _d.copy(p).sub(camPos); const len = _d.length(); _d.normalize(); _ray.set(camPos, _d);
  const lo = [0, 1, 2].map(i => Math.min(camPos.getComponent(i), p.getComponent(i))), hi = [0, 1, 2].map(i => Math.max(camPos.getComponent(i), p.getComponent(i)));
  for (const t of tris) {
    if (t.hi[0] < lo[0] || t.lo[0] > hi[0] || t.hi[1] < lo[1] || t.lo[1] > hi[1] || t.hi[2] < lo[2] || t.lo[2] > hi[2]) continue;
    if (_ray.intersectTriangle(t.P[0], t.P[1], t.P[2], false, _hit)) { const s = _hit.distanceTo(camPos); if (s > near && s < len - .3) return s; }
  }
  return null;
}
const terrace = id => b.pend.terraces.find(t => t.id === id);
const centroid = R => R.reduce((a, p) => [a[0] + p[0] / R.length, a[1] + p[1] / R.length], [0, 0]);
const ROOF = E.D8.eave - .22 + LAND_H;     // D8 soffit underside (world)
const along = (t, f) => { const R = t.ring; return [R[0][0] + (R[1][0] - R[0][0]) * f + (R[3][0] - R[0][0]) * .5, R[0][1] + (R[1][1] - R[0][1]) * f + (R[3][1] - R[0][1]) * .5]; };
const v1 = terrace('D8_veranda_1');
const PROBES = [
  ['L2 door (namesake classrooms)', SITE.doors.L2.x, SITE.doors.L2.z, SITE.doors.L2.y],
  ['floor 2 veranda east', ...along(v1, .08), 6.13], ['floor 2 veranda middle', ...along(v1, .5), 6.13], ['floor 2 veranda west', ...along(v1, .9), 6.13],
  ['S9 landing', ...centroid(terrace('S9_landing').ring), Math.max(...terrace('S9_landing').rows.map(r => r.y))],
  ['S9 upper flight', ...centroid(terrace('S9_upper').ring), terrace('S9_upper').rows[6].y],
];

test('HFF floor 2 + S9: production camera stays under the D8 roof and sees the player (8 yaws x 4 pitches)', () => {
  const { pState, camera, cam, update } = cameraHost(mainBody, fp);
  const failures = [], stats = { probes: 0, aboveRoof: 0, hidden: 0, minBoom: Infinity };
  for (const [name, x, z, y] of PROBES) for (const pitch of [-.15, .34, .8, 1.25]) for (let i = 0; i < 8; i++) {
    pState.pos.set(x, y, z); Object.assign(cam, { yaw: i * Math.PI / 4, pitch, dist: 13, cur: 13, snap: true });
    update(1 / 60); update(1 / 60);
    const c = camera.position.clone(), chest = new THREE.Vector3(x, y + 1.2, z), head = new THREE.Vector3(x, y + 1.7, z);
    const above = c.y > ROOF - .05, hidden = blocker(c, chest) !== null && blocker(c, head) !== null;
    stats.probes++; stats.aboveRoof += above; stats.hidden += hidden; stats.minBoom = Math.min(stats.minBoom, cam.cur);
    if ((above || hidden) && failures.length < 6) failures.push({ name, pitch, yaw: i, camera: c.toArray().map(v => +v.toFixed(2)), above, hidden });
  }
  console.log('HFF_SWEEP ' + JSON.stringify({ ...stats, failures }));
  assert.equal(stats.probes, PROBES.length * 32);
  assert.equal(stats.aboveRoof, 0, 'camera above the D8 roof/soffit: ' + JSON.stringify(failures));
  assert.equal(stats.hidden, 0, 'player hidden behind campus geometry: ' + JSON.stringify(failures));
  assert.ok(stats.minBoom >= .79, 'boom never collapses into the player');
});

test('HFF walking up S9 to the L2 door: every frame under the roof, player visible, no vertical camera pops', () => {
  const { pState, camera, cam, update } = cameraHost(mainBody, fp);
  const lower = terrace('S9_lower'), upper = terrace('S9_upper'), land = terrace('S9_landing');
  // Centre line of each flight in its own frame: u middle, rows from d0 to d1 (rising), then along the veranda.
  const mid = (t, d) => { const f = t.frame, c = Math.cos(f.th), s = Math.sin(f.th), u = (t.u0 + t.u1) / 2; return [f.ox + u * c + d * s, f.oz - u * s + d * c]; };
  const rise = t => { const r = t.rows; return r[0].y < r.at(-1).y ? [r[0].d0, r.at(-1).d1] : [r.at(-1).d1, r[0].d0]; };
  const [l0, l1] = rise(lower), [u0, u1] = rise(upper);
  const path_ = [mid(lower, l0 + (l0 < l1 ? -.6 : .6)), mid(lower, l1 + (l0 < l1 ? -.2 : .2)), centroid(land.ring), mid(upper, u0 + (u0 < u1 ? .2 : -.2)), mid(upper, u1 + (u0 < u1 ? -.2 : .2)),
    along(v1, .06), [SITE.doors.L2.x, SITE.doors.L2.z], along(v1, .6)];
  let prev = null, frames = 0, hidden = 0, above = 0, maxDy = 0, y = LAND_H + .08;
  cam.snap = true; cam.pitch = .34; cam.dist = 13;
  for (let k = 1; k < path_.length; k++) {
    const [ax, az] = path_[k - 1], [bx, bz] = path_[k], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (3 / 60)));
    for (let j = 1; j <= n; j++) {
      const x = ax + (bx - ax) * j / n, z = az + (bz - az) * j / n;
      y = surfaceY(x, z, y + .3); pState.pos.set(x, y, z);
      // camera swings behind the walking direction like a dragging player (<= 2.5 rad/s)
      let dyaw = Math.atan2(ax - bx, az - bz) - cam.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      if (frames === 0) cam.yaw += dyaw; else cam.yaw += Math.max(-2.5 / 60, Math.min(2.5 / 60, dyaw));
      const before = cam.cur;
      update(1 / 60); frames++;
      const shrank = cam.cur < before - 1e-6;      // deliberate instant anti-clip shrink (existing boom rule)
      const c = camera.position, chest = new THREE.Vector3(x, y + 1.2, z);
      // under S9's soffit or the D8 floor-2 roof (independent of the fix's own ceiling data)
      if (y > 2.2 && c.y > ROOF - .05) above++;
      if (blocker(c.clone(), chest) !== null) hidden++;
      if (prev !== null && !shrank) maxDy = Math.max(maxDy, Math.abs(c.y - prev));
      prev = c.y;
    }
  }
  console.log('HFF_WALK ' + JSON.stringify({ frames, hidden, above, maxDy: +maxDy.toFixed(3), end: pState.pos.toArray() }));
  assert.ok(pState.pos.y > 6, 'reached floor 2');
  assert.equal(above, 0, 'camera never above the roof/ceiling it walks under');
  assert.ok(hidden <= frames * .03, 'player visible in >= 97% of frames: ' + hidden + '/' + frames);
  assert.ok(maxDy < .12, 'no vertical camera pop between 60 Hz frames (stairs, ceiling): ' + maxDy);
});

test('HFF deck terraces give thin campus floors their camera plates; campus emits roofs, stairs, lintels and the S9 shell wall', () => {
  assert.ok(CV, 'js/cam_volumes.js');
  // The installed decks are JSON copies; their rings match the lmMasses pushed by installPlan.
  const cv = CV.campusVolumes(world.lmMasses, LAND_H, b.decks.terraces);
  assert.deepEqual([...cv.keys], [KEY]);
  assert.equal(CV.campusVolumes(world.lmMasses, LAND_H, []), null, 'no thin floors: no camera volumes');
  assert.ok(Math.abs(fp.ceilingAt(SITE.doors.L2.x, SITE.doors.L2.z, SITE.doors.L2.y + .5) - ROOF) < 1e-9);
  const withCeil = b.pend.terraces.filter(t => Number.isFinite(t.ceiling)).map(t => t.id);
  for (const id of ['D8_veranda_0', 'D8_veranda_1', 'S9_lower', 'S9_upper', 'S9_landing', 'D6_upper_floor']) assert.ok(withCeil.includes(id), id);
  assert.ok(Math.abs(terrace('D8_veranda_1').ceiling - ROOF) < 1e-9 && Math.abs(terrace('D8_veranda_0').ceiling - (E.D8.upperFloor - .22 + LAND_H)) < 1e-9);
  for (const id of ['ground_yard', 'P1', 'D9']) assert.equal(terrace(id).ceiling, undefined, id + ' is open air');
  const cam = CV.terraceCam(terrace('S9_lower'));
  assert.equal(cam.plates.length, terrace('S9_lower').rows.length, 'one plate per tread');
  for (const p of cam.plates) for (const q of p.ring) assert.ok(probe.ringDist(q, terrace('S9_lower').ring) <= 1e-6, 'tread inside its flight');
  const walls = CV.terraceCam(terrace('ground_yard')).walls || [];
  // S9 shell back wall (no player collider) + lintels over every ground doorway, all camera-only.
  assert.ok(walls.some(w => Math.abs(w.y0 - LAND_H) < 1e-9 && Math.abs(w.y1 - ROOF) < 1e-9 && w.ring.every(p => probe.ringDist(p, E.S9.poly) <= .2)), 'S9 shell wall');
  assert.ok(walls.filter(w => w.y0 > LAND_H + 2.9).length >= 10, 'door lintels: ' + walls.length);
  assert.equal(CV.terraceCam({ ...terrace('P1') }), null, 'solidBelow platform keeps the solid mass semantics');
});

test('HFF cam_volumes pure rules: concave spans, solids/plates/ceilings, start-inside skip, smoothing', () => {
  assert.ok(CV, 'js/cam_volumes.js');
  const L = [[0, 0], [4, 0], [4, 1], [1, 1], [1, 3], [0, 3]];       // concave L
  assert.deepEqual(CV.insideSpans(L, -1, .5, 1, 0, 10).map(s => s.map(v => +v.toFixed(6))), [[1, 5]]);
  assert.deepEqual(CV.insideSpans(L, .5, -1, 0, 1, 10).map(s => s.map(v => +v.toFixed(6))), [[1, 4]]);
  assert.deepEqual(CV.insideSpans(L, 2, 2, 0, 0, 10), [], 'vertical ray outside');
  const sq = [[-5, -5], [5, -5], [5, 5], [-5, 5]], wall = [[2, -5], [2.3, -5], [2.3, 5], [2, 5]];
  const v = CV.campusVolumes([
    { key: 'k', ring: sq, h: 4.13, cam: { plates: [{ ring: sq, y: 6.13 }], ceil: 9.33 } },
    { key: 'k', ring: wall, h: 7.55 },
    { key: 'other', ring: sq, h: 30 },
  ], 2);
  assert.deepEqual([...v.keys], ['k']);
  assert.equal(v.ceilingAt(0, 0, 6.6), 9.33); assert.equal(v.ceilingAt(0, 0, 2.6), 5.83); assert.equal(v.ceilingAt(9, 0, 2.6), Infinity);
  assert.ok(Math.abs(v.ray(0, 7.7, 0, 1, 0, 0, 13) - 2) < 1e-9, 'wall at 2 m');
  assert.ok(Math.abs(v.ray(0, 7.7, 0, 0, Math.sin(.6), -Math.cos(.6), 13) - (9.03 - 7.7) / Math.sin(.6)) < 1e-9, 'ceiling band');
  assert.ok(Math.abs(v.ray(0, 7.7, 0, 0, -Math.sin(.3), -Math.cos(.3), 13) - (7.7 - 6.43) / Math.sin(.3)) < 1e-9, 'floor band');
  assert.equal(v.ray(2.1, 7.7, 0, -1, 0, 0, 13), Infinity, 'solid containing the target is skipped');
  assert.equal(v.ray(0, 7.7, 0, 0, 0, -1, 4), Infinity);
  assert.equal(v.touches(100, 100, 1, 0, 13), false);
  // headroom: drops fast, recovers slowly, returns to Infinity outdoors; Infinity in/out is a no-op
  assert.equal(CV.headroomStep(Infinity, Infinity, 4.4, 1 / 60), Infinity);
  assert.equal(CV.headroomStep(Infinity, 1, 4.4, 1 / 60, true), 1);
  const down = CV.headroomStep(Infinity, 1, 4.4, 1 / 60); assert.ok(down < 4.4 && down > 1);
  let h = 1; for (let i = 0; i < 600 && Number.isFinite(h); i++) h = CV.headroomStep(h, Infinity, 4.4, 1 / 60);
  assert.equal(h, Infinity);
  assert.equal(CV.cappedSin(.33, Infinity, 13), .33); assert.equal(CV.cappedSin(.33, 1.3, 13), .1); assert.equal(CV.cappedSin(-.1, 1, 13), -.1);
  assert.equal(CV.targetHeight(Infinity), 2.2); assert.ok(Math.abs(CV.targetHeight(3.2) - 1.6) < 1e-12); assert.equal(CV.targetHeight(9), 2.2); assert.equal(CV.targetHeight(2), 1.5);
});

// ---- Outdoor camera elsewhere is unchanged (bitwise) ----
const FIX = new URL('./fixtures/hffcam/', import.meta.url);
test('HFF BASE fixtures are verbatim HEAD copies', () => {
  const base = JSON.parse(fs.readFileSync(new URL('camera_base.json', FIX), 'utf8'));
  assert.equal(createHash('sha256').update(base.body).digest('hex'), base.bodySha256);
  assert.equal(base.bodySha256, '9499bbf9d58f09ca8880af1edabf4f77d5fb862c284189c1e60daf6a8a910849');
  const fx = fs.readFileSync(new URL('footprints_base.mjs', FIX), 'utf8');
  assert.equal(createHash('sha256').update(fx).digest('hex'), '8337d8696129bb51f6570b7b94d2ab8f034f11b4c53c9c6b20f8d435726bdf36');
});

test('HFF outdoor boom and updateCamera are bitwise identical to BASE away from the campus', async () => {
  const { footprintIndex: baseIndex } = await import(new URL('footprints_base.mjs', FIX));
  const baseBody = JSON.parse(fs.readFileSync(new URL('camera_base.json', FIX), 'utf8')).body;
  const box = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  for (const m of world.lmMasses) for (const [x, z] of m.ring) { box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.z0 = Math.min(box.z0, z); box.z1 = Math.max(box.z1, z); }
  // Two worlds: campus present (rays outside its box) and no multi-storey landmark at all (every ray).
  const plain = { lmMasses: [{ key: 'blk', ring: [[10, 10], [30, 10], [30, 25], [10, 25]], h: 12 }, { key: 'yard', ring: [[0, 0], [40, 0], [40, 40], [0, 40]], h: .08 }] };
  const pairs = [[footprintIndex(world), baseIndex({ lmMasses: campusMasses().map(({ cam, ...m }) => m), decks: b.decks }), true], [footprintIndex(plain), baseIndex(plain), false]];
  let seed = 0x5eed11, compared = 0;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (const [now, old, skipCampus] of pairs) for (let i = 0; i < 6000; i++) {
    const yaw = rand() * Math.PI * 2, pitch = rand() * 1.4 - .15, u = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const T = skipCampus ? [-600 + rand() * 1200, 2 + rand() * 20, -400 + rand() * 1200] : [-20 + rand() * 80, 2 + rand() * 14, -20 + rand() * 80];
    const end = [T[0] + u[0] * 13, T[2] + u[2] * 13];
    if (skipCampus && !(Math.max(T[0], end[0]) < box.x0 - 1 || Math.min(T[0], end[0]) > box.x1 + 1 || Math.max(T[2], end[1]) < box.z0 - 1 || Math.min(T[2], end[1]) > box.z1 + 1)) continue;
    assert.equal(now.boom(...T, ...u, 13), old.boom(...T, ...u, 13), JSON.stringify({ T, u }));
    if (now.ceilingAt) assert.equal(now.ceilingAt(T[0], T[2], T[1]), Infinity);
    compared++;
  }
  assert.ok(compared > 8000, 'compared ' + compared);
  // updateCamera: production vs BASE body, street + no-campus world, several frames incl. vehicle and drone distance.
  for (const [index, baseIdx] of [[footprintIndex(plain), baseIndex(plain)]]) {
    const A = cameraHost(mainBody, index), B = cameraHost(baseBody, baseIdx);
    for (const [x, y, z, yaw, pitch, dist, vehicle] of [[5, 2, 5, .3, .34, 13, false], [20, 2, 30, 2.1, .8, 6, false], [35, 2, 5, -1, -.15, 13, false], [12, 2, 8, 4, .34, 60, false], [5, 2, 5, 1, .34, 13, true]]) {
      for (const H of [A, B]) { H.pState.pos.set(x, y, z); H.pState.mounted = vehicle ? { pos: new THREE.Vector3(x, y, z), vel: 0, heading: 0 } : null; Object.assign(H.cam, { yaw, pitch, dist, cur: dist, snap: true }); }
      for (let f = 0; f < 30; f++) {
        for (const H of [A, B]) { H.pState.pos.x += .05; if (H.pState.mounted) H.pState.mounted.pos.x += .05; H.update(1 / 60); }
        assert.deepEqual(A.camera.position.toArray(), B.camera.position.toArray());
        assert.deepEqual(A.camera.quaternion.toArray(), B.camera.quaternion.toArray());
      }
    }
  }
});
