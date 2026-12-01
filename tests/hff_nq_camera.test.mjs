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
  // NQCAM2: back against a wall the camera now stays IN FRONT of the wall (down to NEAR_MIN, player hidden below
  // PLAYER_HIDE) instead of being pushed 0.8 m out into it — tests/nqcam2_camera.test.mjs.
  assert.ok(stats.minBoom >= (CV.NEAR_MIN ?? .8) - 1e-9, 'boom never collapses into the player');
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

// ---- Review 18/11: camera on the yard side, player walking along the veranda — arcade piers must not pump the boom ----
// The walk test above turns the camera behind the walking direction and skips "deliberate shrink" frames, so it could
// not see this: with a FIXED yaw on the yard side every 1.15 m pier cut the boom 12 m -> 0.8 m at once, updateCamera
// let it out at 2.5/s and the next pier cut it again (~12 zoom cycles per corridor). Yaws are the reviewer's.
function arcadeWalk(id, yawDeg, { speed = 3, f0 = .04, f1 = .96, stopAtHidden = false } = {}) {
  const t = terrace(id), { pState, camera, cam, update } = cameraHost(mainBody, fp);
  const [ax, az] = along(t, f0), [bx, bz] = along(t, f1), y = Math.max(...t.rows.map(r => r.y));
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (speed / 60));
  Object.assign(cam, { yaw: yawDeg * Math.PI / 180, pitch: .34, dist: 13, cur: 13, snap: true });
  pState.pos.set(ax, y, az); for (let i = 0; i < 120; i++) update(1 / 60);       // 2 s standing at the start
  const s = { id, yawDeg, speed, frames: 0, jumps: 0, zoomIns: 0, hidden: 0, streak: 0, above: 0, min: Infinity, max: 0 };
  let prev = cam.cur, run = 0, falling = false;
  const hiddenNow = (x, z) => blocker(camera.position.clone(), new THREE.Vector3(x, y + 1.2, z)) !== null && blocker(camera.position.clone(), new THREE.Vector3(x, y + 1.7, z)) !== null;
  const frame = (x, z) => {
    pState.pos.set(x, y, z); update(1 / 60); s.frames++;
    const d = cam.cur - prev; prev = cam.cur;
    if (Math.abs(d) > 3) s.jumps++;                                              // boom jump > 3 m between two 60 Hz frames
    if (d < -.02) { if (!falling) s.zoomIns++; falling = true; } else if (d > .005) falling = false;
    const h = hiddenNow(x, z); run = h ? run + 1 : 0;
    s.hidden += h; s.streak = Math.max(s.streak, run); s.above += camera.position.y > t.ceiling - .05;
    s.min = Math.min(s.min, cam.cur); s.max = Math.max(s.max, cam.cur);
    return h;
  };
  for (let j = 1; j <= n; j++) {
    const x = ax + (bx - ax) * j / n, z = az + (bz - az) * j / n, h = frame(x, z);
    if (stopAtHidden && h && j > n * .3 && run >= 6) return { s, cam, frame, x, z, hiddenNow, step: [(bx - ax) / n, (bz - az) / n] };
  }
  return { s };
}

test('HFF arcade walk, fixed yaw on the yard side: piers never pump the boom (D8 135/180/225, D7 0/45/315, both floors)', () => {
  const rows = [];
  for (const [id, yaws] of [['D8_veranda_1', [135, 180, 225]], ['D7_veranda_1', [0, 45, 315]], ['D8_veranda_0', [135, 180, 225]], ['D7_veranda_0', [0, 45, 315]]])
    for (const yaw of yaws) for (const speed of id.endsWith('_1') ? [3, 7] : [3]) rows.push(arcadeWalk(id, yaw, { speed }).s);
  console.log('HFF_ARCADE ' + JSON.stringify(rows.map(r => [r.id, r.yawDeg, r.speed, 'jumps', r.jumps, 'zoomIns', r.zoomIns, 'hidden', r.hidden + '/' + r.frames, 'streak', r.streak, 'boom', +r.min.toFixed(2), +r.max.toFixed(2)])));
  for (const r of rows) {
    const tag = JSON.stringify(r);
    assert.equal(r.jumps, 0, 'boom jumps > 3 m in one frame: ' + tag);
    assert.ok(r.zoomIns <= 2, 'zoom-in episodes on one corridor walk (was ~12, one per pier): ' + tag);
    assert.equal(r.above, 0, 'camera above the veranda ceiling: ' + tag);
    // a pier passing in front may hide the player briefly, never for long and never most of the time
    assert.ok(r.streak <= 60 * 3 / r.speed, 'player hidden behind one pier for more than 1 s at walking pace: ' + tag);
    assert.ok(r.hidden <= r.frames * .5, 'player hidden in more than half of the frames: ' + tag);
  }
});

test('HFF stopping behind an arcade pier: the boom eases in (no jump), the player is visible, and it lets out again when walking on', () => {
  // NQEND1 C: the upper corridor no longer hides behind a pier at all.
  const upper = arcadeWalk('D8_veranda_1', 180, { stopAtHidden: true });
  assert.equal(upper.s.hidden, 0); assert.equal(upper.s.jumps, 0);
  assert.ok(upper.s.min >= 1.1 - 1e-7 && upper.s.max <= 1.8 + 1e-7);
  // The original stop/release policy still applies on the ground veranda.
  const w = arcadeWalk('D8_veranda_0', 180, { stopAtHidden: true });
  assert.ok(w.frame, 'the walk passes behind a pier while the boom stays out');
  assert.ok(w.cam.cur > 10, 'still out while walking: ' + w.cam.cur);
  const jumps0 = w.s.jumps;
  let seenAt = -1;
  for (let i = 0; i < 150; i++) { const h = w.frame(w.x, w.z); if (!h && seenAt < 0) seenAt = i; }      // 2.5 s standing
  assert.ok(seenAt >= 0 && seenAt <= 75, 'player visible within 1.25 s of stopping: frame ' + seenAt);
  assert.equal(w.hiddenNow(w.x, w.z), false);
  assert.ok(w.cam.cur < 3, 'boom came in: ' + w.cam.cur);
  assert.equal(w.s.jumps, jumps0, 'eased, not cut');
  let x = w.x, z = w.z;
  for (let i = 0; i < 240; i++) { x += w.step[0]; z += w.step[1]; w.frame(x, z); }                       // 12 m further
  assert.ok(w.cam.cur > 10, 'boom let out again after walking on: ' + w.cam.cur);
  assert.equal(w.s.jumps, jumps0);
  console.log('HFF_PIER_STOP ' + JSON.stringify({ seenAt, zoomIns: w.s.zoomIns, boom: +w.cam.cur.toFixed(2) }));
});

test('HFF thin piers: classification, see-through ray, pierStep policy (walk past, stand, oblique span, hold, snap, hard cut)', () => {
  assert.ok(CV?.pierStep, 'js/cam_volumes.js pierStep');
  const rect = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]];
  assert.equal(CV.thinRing(rect(1.15, .6)), true, 'arcade pier'); assert.equal(CV.thinRing(rect(.09, .09)), true, 'post'); assert.equal(CV.thinRing(rect(.8, .8)), true, 'gate pier');
  assert.equal(CV.thinRing(rect(.55, .18)), false, 'wall stub joined to a long wall'); assert.equal(CV.thinRing(rect(1.5, .6)), false); assert.equal(CV.thinRing(rect(11, .18)), false, 'wall');
  const cv = CV.campusVolumes(world.lmMasses, LAND_H, b.decks.terraces), thin = cv.vols.filter(v => v.thin);
  assert.equal(cv.thin, thin.length);
  for (const v of thin) assert.ok(v.kind === 'solid' && v.y0 === -Infinity && Math.hypot(v.x1 - v.x0, v.z1 - v.z0) <= CV.THIN_MAX * Math.SQRT2 + 1e-9);
  // every pier between two bays of the D8/D7 arcades (13 bays: 12 inner piers each) is thin; long walls never are
  for (const id of ['D8_veranda_1', 'D7_veranda_1']) {
    const R = terrace(id).ring, bays = E[id.slice(0, 2)].bays, out = [R[3][0] - R[0][0], R[3][1] - R[0][1]], len = Math.hypot(...out);
    assert.equal(bays, 13);
    for (let i = 1; i < bays; i++) {
      const x = R[3][0] + (R[2][0] - R[3][0]) * i / bays - out[0] / len * .25, z = R[3][1] + (R[2][1] - R[3][1]) * i / bays - out[1] / len * .25;
      assert.ok(thin.some(v => CV.pointIn(v.ring, x, z)), id + ' pier ' + i + ' is thin');
    }
  }
  const edges = R => R.map((p, i) => Math.hypot(R[(i + 1) % R.length][0] - p[0], R[(i + 1) % R.length][1] - p[1])).sort((a, c) => a - c);
  const piers = b.pend.solids.filter(q => { const e = edges(q.ring); return q.ring.length === 4 && Math.abs(e[0] - .6) < .01 && Math.abs(e[3] - 1.15) < .01; });
  const free = piers.filter(q => thin.some(v => v.ring === q.ring)).length;
  assert.ok(piers.length >= 34 && free >= 24 && free < piers.length, 'free-standing piers are thin, corner piers joined to a wall are not: ' + free + '/' + piers.length);
  const sq = [[-5, -5], [5, -5], [5, 5], [-5, 5]], pier = [[2, -.5], [2.6, -.5], [2.6, .5], [2, .5]], wall = [[6, -5], [6.3, -5], [6.3, 5], [6, 5]];
  const v = CV.campusVolumes([{ key: 'k', ring: sq, h: .08, cam: { plates: [{ ring: sq, y: 2.08 }], walls: [{ ring: pier.map(p => [p[0] - 6, p[1]]), y0: 2, y1: 9 }] } }, { key: 'k', ring: pier, h: 7.5 }, { key: 'k', ring: wall, h: 7.5 }], 2);
  assert.equal(v.thin, 1, 'only the free pier: camera-only walls are never thin');
  const joined = CV.campusVolumes([{ key: 'k', ring: sq, h: .08, cam: { plates: [{ ring: sq, y: 2.08 }] } }, { key: 'k', ring: pier.map(p => [p[0] + 3.4, p[1]]), h: 7.5 }, { key: 'k', ring: pier.map(p => [p[0] + 2.8, p[1]]), h: 7.5 }, { key: 'k', ring: wall, h: 7.5 }], 2);
  assert.equal(joined.thin, 0, 'a pier touching a wall is part of the wall, and so is the pier touching that pier');
  assert.equal(CV.campusVolumes([{ key: 'k', ring: sq, h: .08, cam: { plates: [{ ring: sq, y: 2.08 }] } }, { key: 'k', ring: pier, h: 7.5 }, { key: 'k', ring: pier.map(p => [p[0] + .6, p[1]]), h: 7.5 }], 2).thin, 0, 'twin piers are one wide block');
  assert.ok(Math.abs(v.ray(0, 4, 0, 1, 0, 0, 13) - 2) < 1e-9, 'pier at 2 m'); assert.ok(Math.abs(v.ray(0, 4, 0, 1, 0, 0, 13, false) - 6) < 1e-9, 'see-through: wall behind at 6 m');
  assert.ok(Math.abs(v.ray(0, 4, 0, -1, 0, 0, 13, false) - 3.4) < 1e-9, 'camera wall still blocks');
  const P = CV.PIER, dt = 1 / 60, hard = 12, full = .8;
  // walking past (3 m/s): 1.15 m blocked, never engages
  let st = CV.pierState(), cur = hard;
  for (let i = 0; i < 23; i++) assert.equal(CV.pierStep(st, hard, full, .05, dt, false, cur), hard);
  assert.equal(st.on, false); assert.equal(CV.pierStep(st, hard, hard, .05, dt, false, cur), hard); assert.equal(st.bs, 0);
  // standing behind a pier: engages after WAIT, eases (each step < 3 m) down to full and stays
  st = CV.pierState(); cur = hard; let engagedAt = -1, maxStep = 0;
  for (let i = 0; i < 120; i++) { const out = CV.pierStep(st, hard, full, 0, dt, false, cur); if (st.on && engagedAt < 0) engagedAt = i; maxStep = Math.max(maxStep, cur - out); assert.ok(out >= full && out <= cur + 1e-12); cur = out; }
  assert.ok(Math.abs((engagedAt + 1) * dt - P.WAIT) < 2 * dt, 'engaged after WAIT: ' + engagedAt); assert.ok(maxStep < 3 && maxStep > .5, 'eased: ' + maxStep); assert.equal(cur, full);
  // hold: clear but standing — stays in for HOLD, then releases to hard (main.js lets the boom out at 2.5/s)
  for (let i = 0; i < Math.floor(P.HOLD / dt) - 2; i++) assert.equal(CV.pierStep(st, hard, hard, 0, dt, false, cur), full);
  for (let i = 0; i < 4; i++) CV.pierStep(st, hard, hard, 0, dt, false, cur);
  assert.equal(st.on, false); assert.equal(CV.pierStep(st, hard, hard, 0, dt, false, cur), hard);
  // oblique view: blocked along SPAN metres of walking = the colonnade is a wall — engage, and hold across gaps < CLEAR
  st = CV.pierState(); cur = hard;
  for (let i = 0; i < Math.ceil(P.SPAN / .05) + 1; i++) cur = Math.min(cur, CV.pierStep(st, hard, full, .05, dt, false, cur));
  assert.equal(st.on, true);
  for (let i = 0; i < Math.floor(P.CLEAR / .05) - 2; i++) CV.pierStep(st, hard, hard, .05, dt, false, cur);
  assert.equal(st.on, true, 'gap between two piers keeps the hold');
  CV.pierStep(st, hard, 1.5, .05, dt, false, cur); assert.equal(st.lim, full, 'held at the lowest pier limit');
  for (let i = 0; i < Math.ceil(P.CLEAR / .05) + 1; i++) CV.pierStep(st, hard, hard, .05, dt, false, cur);
  assert.equal(st.on, false, 'released after CLEAR metres without a pier');
  // snap (teleport, first frame): occlusion applies at once; a hard limit (wall/ceiling) always cuts at once
  st = CV.pierState(); assert.equal(CV.pierStep(st, hard, full, 0, dt, true, hard), full); assert.equal(st.on, true);
  st = CV.pierState(); assert.equal(CV.pierStep(st, hard, hard, 0, dt, true, hard), hard); assert.equal(st.on, false);
  st = CV.pierState(); st.on = true; st.lim = 5; assert.equal(CV.pierStep(st, 1.3, 1.3, 0, dt, false, 12), 1.3, 'wall cut is immediate while holding');
  assert.equal(CV.pierStep(CV.pierState(), 1.3, 1.3, .05, dt, false, 12), 1.3);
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
  const camSt = { cur: 13 };
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (const [now, old, skipCampus] of pairs) for (let i = 0; i < 6000; i++) {
    const yaw = rand() * Math.PI * 2, pitch = rand() * 1.4 - .15, u = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const T = skipCampus ? [-600 + rand() * 1200, 2 + rand() * 20, -400 + rand() * 1200] : [-20 + rand() * 80, 2 + rand() * 14, -20 + rand() * 80];
    const end = [T[0] + u[0] * 13, T[2] + u[2] * 13];
    if (skipCampus && !(Math.max(T[0], end[0]) < box.x0 - 1 || Math.min(T[0], end[0]) > box.x1 + 1 || Math.max(T[2], end[1]) < box.z0 - 1 || Math.min(T[2], end[1]) > box.z1 + 1)) continue;
    assert.equal(now.boom(...T, ...u, 13), old.boom(...T, ...u, 13), JSON.stringify({ T, u }));
    // the player camera's stateful boom (pier policy) is the plain boom away from the campus, and keeps no state there
    if (now.indoor?.boom) { assert.equal(now.indoor.boom(camSt, 1 / 60, i % 7 === 0, ...T, ...u, 13), old.boom(...T, ...u, 13)); assert.equal(camSt.pier ?? null, null); }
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

// NQLINK1: both upper junctions, including the opened D7 end arch and floor seam.
const {junctionRoutes}=await import('../tools/qa/nqlink/graph.mjs');
test('NQLINK1 both upper junctions keep clear camera sightlines to the player',()=>{
  const {pState,camera,cam,update}=cameraHost(mainBody,fp),failures=[];let poses=0;
  for(const route of junctionRoutes({E},1))for(const [step,p] of route.points.entries())for(const pitch of [-.15,.34,.8,1.25])for(let i=0;i<8;i++){
    pState.pos.set(p.x,p.y,p.z);Object.assign(cam,{yaw:i*Math.PI/4,pitch,dist:13,cur:13,snap:true});update(1/60);update(1/60);poses++;
    const chest=new THREE.Vector3(p.x,p.y+1.2,p.z),head=new THREE.Vector3(p.x,p.y+1.7,p.z);
    if(blocker(camera.position,chest)!==null&&blocker(camera.position,head)!==null)failures.push({junction:route.junction,step,pitch,yaw:i,camera:camera.position.toArray()});
  }
  console.log('NQLINK1_CAMERA '+JSON.stringify({poses,hidden:failures.length,failures:failures.slice(0,8)}));
  assert.deepEqual(failures,[]);
});

// NQFENCE1: boundary additions must not blind the production camera at N1,
// the corners or the narrow walking lane behind the west classroom block.
test('NQFENCE1 boundary camera sweep: the new inner faces never obscure the player', () => {
  const walls=b.info.campus.features.filter(f=>f.kind==='boundary-wall');
  assert.ok(walls.length>=6,'complete boundary required');
  const own=walls.flatMap(f=>probe.tris(b,f)),lot=b.info.campus.lot;
  const H=cameraHost(mainBody,fp),failures=[];let probes=0;
  for(let i=0;i<lot.length;i++){
    const a=lot[i],z=lot[(i+1)%lot.length],dx=z[0]-a[0],dz=z[1]-a[1],L=Math.hypot(dx,dz),n=[-dz/L,dx/L];
    for(let t=.8;t<L;t+=4)for(const inset of [.93,1.5]){const x=a[0]+dx*t/L-n[0]*inset,z0=a[1]+dz*t/L-n[1]*inset;
      if(b.pend.solids.some(s=>probe.ringDist([x,z0],s.ring)<.46))continue;
      for(const pitch of [-.1,.34,.8])for(let yaw=0;yaw<8;yaw++){
        H.pState.pos.set(x,2.08,z0);Object.assign(H.cam,{yaw:yaw*Math.PI/4,pitch,dist:13,cur:13,snap:true});H.update(1/60);H.update(1/60);probes++;
        const camera=H.camera.position,target=new THREE.Vector3(x,3.68,z0),dir=target.clone().sub(camera),len=dir.length(),ray=new THREE.Ray(camera,dir.normalize());
        const hidden=own.some(P=>{const hit=ray.intersectTriangle(...P.map(p=>new THREE.Vector3(...p)),false,new THREE.Vector3());return hit&&hit.distanceTo(camera)>.3&&hit.distanceTo(camera)<len-.1;});
        if(hidden&&!H.cam.hid)failures.push({edge:i,t,pitch,yaw,camera:camera.toArray()});
        assert.ok(H.cam.cur>=CV.NEAR_MIN-1e-6);
      }
    }
  }
  console.log('NQFENCE_CAMERA '+JSON.stringify({probes,failures:failures.slice(0,5)}));assert.ok(probes>500);assert.equal(failures.length,0);
});
