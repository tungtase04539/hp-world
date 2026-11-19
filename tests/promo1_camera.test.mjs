// PROMO1 — toán máy quay của tools/promo/camera.mjs: spline, easing, quỹ đạo, bám chủ thể, rung tay có hạt giống, kiểm khoảng trống.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ease, EASE, fovFromFocal, makeSpline, makeRail, createCamera, sampleCamera, checkClearance, validateCameraSpec, specPoints, makeFormation, noise1, mulberry32, wrapPi } from '../tools/promo/camera.mjs';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b} (±${eps})`);
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('easing: đầu mút 0/1, đơn điệu, kẹp ngoài khoảng', () => {
  for (const name of Object.keys(EASE)) {
    near(ease(name, 0), 0); near(ease(name, 1), 1); near(ease(name, -3), 0); near(ease(name, 7), 1);
    let prev = 0;
    for (let i = 1; i <= 100; i++) { const v = ease(name, i / 100); assert.ok(v >= prev - 1e-12, `${name} không đơn điệu tại ${i}`); prev = v; }
  }
  near(ease('inOut', 0.5), 0.5); near(ease('smoother', 0.5), 0.5);
  assert.throws(() => ease('bounce', 0.5), RangeError);
});

test('ống kính: tiêu cự 35 mm tương đương → FOV dọc theo tỉ lệ khung', () => {
  near(fovFromFocal(36 / 2 / Math.tan(Math.PI / 4), 1), 90, 1e-9);            // cạnh dài 90° ở khung vuông
  const wide = fovFromFocal(28, 16 / 9), tele = fovFromFocal(85, 16 / 9);
  assert.ok(wide > 35 && wide < 42, `28 mm 16:9 ≈ 39,6° dọc, được ${wide}`);
  assert.ok(tele > 12 && tele < 15, `85 mm 16:9 ≈ 13,6° dọc, được ${tele}`);
  assert.ok(fovFromFocal(28, 9 / 16) > wide, 'khung dọc: cạnh dài là chiều dọc ⇒ FOV dọc lớn hơn');
  near(fovFromFocal(28, 9 / 16), 2 * Math.atan(18 / 28) * 180 / Math.PI, 1e-9);
  assert.throws(() => fovFromFocal(0), RangeError);
});

test('spline: đi qua mọi điểm mốc, tốc độ đều theo độ dài cung, 2 điểm = đoạn thẳng', () => {
  const pts = [[0, 0, 0], [10, 2, 0], [20, 2, 15], [40, 8, 15]];
  const sp = makeSpline(pts);
  assert.deepEqual(sp.at(0).map((v) => +v.toFixed(6)), pts[0]);
  assert.deepEqual(sp.at(1).map((v) => +v.toFixed(6)), pts[3]);
  for (const p of pts.slice(1, 3)) {                                   // mốc giữa nằm trên đường cong
    let best = Infinity; for (let i = 0; i <= 2000; i++) best = Math.min(best, dist(sp.at(i / 2000), p));
    assert.ok(best < 0.05, `cách mốc ${p} ${best} m`);
  }
  const N = 200; let prev = sp.at(0), min = Infinity, max = 0;
  for (let i = 1; i <= N; i++) { const p = sp.at(i / N), d = dist(p, prev); min = Math.min(min, d); max = Math.max(max, d); prev = p; }
  assert.ok(max / min < 1.08, `bước không đều: ${min}…${max}`);
  near(min * N, sp.length, sp.length * 0.03);
  const line = makeSpline([[0, 0], [30, 40]]);
  near(line.length, 50, 1e-9); near(line.at(0.5)[0], 15, 1e-9); near(line.at(0.5)[1], 20, 1e-9);
  const tg = line.tangentAt(0.3); near(tg[0], 0.6, 1e-6); near(tg[1], 0.8, 1e-6);
  assert.throws(() => makeSpline([[0, 0], [1, NaN]]), RangeError);
  assert.equal(makeSpline([[3, 4, 5]]).length, 0);
});

test('ray chủ thể: tốc độ đều, hướng theo quy ước yaw của game, tốc độ rẽ có dấu', () => {
  const east = makeRail([[0, 0], [100, 0]], { speed: 10, start: 5 });
  const a = east.at(0), b = east.at(2);
  near(a.x, 5); near(b.x, 25); near(b.z, 0);
  near(a.heading, Math.PI / 2, 1e-6);                                  // tiến = (sin yaw, cos yaw) = (1, 0) = Đông
  near(a.turnRate, 0, 1e-6); assert.equal(b.done, false); assert.equal(east.at(20).done, true);
  // góc cua từ hướng Nam (+z) sang Đông (+x): yaw tăng ⇒ turnRate dương (rẽ trái trong hệ x Đông / z Nam)
  const bend = makeRail([[0, 0], [0, 30], [30, 60], [60, 60]], { speed: 8 });
  let sawLeft = false; for (let t = 0; t < 8; t += 0.25) if (bend.at(t).turnRate > 0.05) sawLeft = true;
  assert.ok(sawLeft);
  near(wrapPi(3 * Math.PI), -Math.PI, 1e-9); near(wrapPi(-0.5), -0.5, 1e-12);
});

test('camera path: AGL cộng cao độ mặt đất, abs giữ nguyên; lens nội suy; ease đúng đầu mút', () => {
  const ground = (x) => (x > 50 ? 12 : 2);
  const spec = { move: 'push', from: [0, 3, 0], to: [100, 5, 0], look: [50, 1, 40], lens: { mm: [28, 85] }, ease: 'linear' };
  const cam = createCamera(spec, { duration: 4, aspect: 16 / 9, ground });
  const p0 = cam.at(0), p1 = cam.at(4), pm = cam.at(2);
  assert.deepEqual(p0.pos, [0, 5, 0]); assert.deepEqual(p1.pos, [100, 17, 0]);
  near(pm.pos[0], 50, 1e-6); assert.deepEqual(p0.look, [50, 3, 40]);
  near(p0.fov, fovFromFocal(28)); near(p1.fov, fovFromFocal(85)); assert.ok(pm.fov < p0.fov && pm.fov > p1.fov);
  assert.deepEqual(cam.at(99).pos, p1.pos, 'sau thời lượng: đứng ở điểm cuối');
  const abs = createCamera({ ...spec, y: 'abs' }, { duration: 4, ground });
  assert.deepEqual(abs.at(4).pos, [100, 5, 0]);
});

test('orbit: bán kính/độ cao nội suy, góc theo quy ước (sin, cos), nhìn về tâm', () => {
  const cam = createCamera({ move: 'orbit', center: [10, 1, 20], radius: [30, 20], height: [4, 10], startDeg: 0, sweepDeg: 90, ease: 'linear' }, { duration: 5, ground: () => 2 });
  const a = cam.at(0), b = cam.at(5), m = cam.at(2.5);
  assert.deepEqual(a.pos.map((v) => +v.toFixed(6)), [10, 6, 50]);      // a = 0 ⇒ phía +z (Nam) của tâm
  assert.deepEqual(b.pos.map((v) => +v.toFixed(6)), [30, 12, 20]);     // a = 90° ⇒ phía +x (Đông)
  near(Math.hypot(m.pos[0] - 10, m.pos[2] - 20), 25, 1e-9); near(m.pos[1], 9, 1e-9);
  assert.deepEqual(a.look, [10, 3, 20]);
});

test('look timing can settle on a landmark while the camera keeps approaching', () => {
  const spec = { move: 'fly', y: 'abs', path: [[0, 10, 0], [60, 10, 0]], ease: 'linear',
    look: { path: [[0, 0, 30], [60, 0, 30]], timing: [[0, 0], [2, 1], [6, 1]] } };
  const cam = createCamera(spec, { duration: 6 });
  assert.deepEqual(cam.at(3).pos, [30, 10, 0]);
  assert.deepEqual(cam.at(3).look, [60, 0, 30]);
  assert.deepEqual(cam.at(6).look, cam.at(3).look);
  assert.ok(dist(cam.at(2 - 1e-4).look, cam.at(2 + 1e-4).look) < .001);
  assert.ok(validateCameraSpec({ ...spec, look: { ...spec.look, timing: [[1, 0], [0, 1]] } }).some((e) => e.startsWith('camera.look.')));
});

test('look {ahead, side}: nhìn dọc tiếp tuyến, side dương = bên PHẢI hướng đi', () => {
  // đi về Tây (−x): bên phải là Bắc (−z)
  const cam = createCamera({ move: 'track', path: [[0, 1, 0], [-40, 1, 0]], look: { ahead: 20, side: 5, height: 1.5 }, ease: 'linear' }, { duration: 4, ground: () => 2 });
  const p = cam.at(1);
  near(p.look[0], p.pos[0] - 20, 1e-6); near(p.look[2], -5, 1e-6); near(p.look[1], 3.5, 1e-9);
});

test('follow: sau lưng chủ thể, làm mượt hội tụ, tất định giữa hai lần chạy', () => {
  const spec = { move: 'follow', behind: 6, height: 2, side: 1, lookAhead: 10, lookHeight: 1.5, smooth: { pos: 0.3, look: 0.2 } };
  const rail = makeRail([[0, 0], [0, 200]], { speed: 9 });               // chạy về Nam (+z), yaw 0
  const subj = (t) => { const r = rail.at(t); return { pos: [r.x, 2, r.z], yaw: r.heading }; };
  const run = () => { const cam = createCamera(spec, { duration: 6, seed: 7 }); const out = []; for (let i = 0; i <= 360; i++) out.push(cam.at(i / 60, subj(i / 60), i ? 1 / 60 : 0)); return out; };
  const A = run(), B = run();
  assert.deepEqual(A[200], B[200], 'cùng đầu vào ⇒ cùng kết quả');
  // khung đầu: đúng vị trí mong muốn (bắt ngay, không trượt từ gốc); bên phải khi nhìn về Nam là Tây (−x)
  assert.deepEqual(A[0].pos.map((v) => +v.toFixed(6)), [-1, 4, -6]);
  const last = A[360], s = subj(6);
  near(last.pos[0], -1, 1e-6); near(last.pos[1], 4, 1e-6);
  const al = 1 - Math.exp(-(1 / 60) / 0.3);                                // làm mượt mũ rời rạc: trễ ổn định = v·dt·(1 − α)/α ≈ v·τ
  near(s.pos[2] - last.pos[2], 6 + 9 / 60 * (1 - al) / al, 1e-3);
  assert.ok(last.look[2] > s.pos[2], 'nhìn về phía trước chủ thể');
  assert.throws(() => createCamera(spec, {}).at(0, null), /chủ thể/);
});

test('rung tay: có hạt giống, bị chặn theo biên độ, liên tục; hạt giống khác ⇒ khác', () => {
  const spec = { move: 'static', pos: [0, 2, 0], look: [0, 2, 50], handheld: { pos: 0.05, rot: 0.3, freq: 1.2 } };
  const a = createCamera(spec, { duration: 5, seed: 11 }), b = createCamera(spec, { duration: 5, seed: 11 }), c = createCamera(spec, { duration: 5, seed: 12 });
  let prev = a.at(0), moved = 0;
  for (let i = 1; i <= 300; i++) {
    const t = i / 60, p = a.at(t);
    assert.deepEqual(p, b.at(t));
    assert.ok(dist(p.pos, [0, 4, 0]) <= 0.05 * Math.sqrt(3) + 1e-9, 'vị trí vượt biên độ');
    assert.ok(dist(p.look, [0, 4, 50]) < 50 * Math.tan(0.3 * Math.PI / 180) * 1.5, 'hướng nhìn vượt biên độ');
    assert.ok(dist(p.pos, prev.pos) < 0.02, 'nhảy giữa 2 khung');
    moved += dist(p.pos, prev.pos); prev = p;
  }
  assert.ok(moved > 0.05, 'không rung');
  assert.notDeepEqual(a.at(1.3).pos, c.at(1.3).pos);
  for (let i = 0; i < 50; i++) assert.ok(Math.abs(noise1(5, 2, i * 0.37)) <= 1);
});

test('đặc tả camera: báo lỗi rõ ràng; specPoints liệt kê điểm máy + điểm nhìn', () => {
  assert.deepEqual(validateCameraSpec({ move: 'game' }), []);
  assert.ok(validateCameraSpec({ move: 'zoom' }).length);
  assert.ok(validateCameraSpec({ move: 'dolly', path: [[0, 1, 0]], look: [0, 0, 0] }).some((e) => /≥ 2 điểm/.test(e)));
  assert.ok(validateCameraSpec({ move: 'push', from: [0, 1, 0], to: [1, 1, 1] }).some((e) => /look/.test(e)));
  assert.ok(validateCameraSpec({ move: 'static', pos: [0, 1, 0], look: [1, 1, 1], lens: { mm: 500 } }).some((e) => /14–200/.test(e)));
  assert.ok(validateCameraSpec({ move: 'follow', behind: 5 }).some((e) => /height/.test(e)));
  const pts = specPoints({ move: 'orbit', center: [0, 1, 0], radius: 10, startDeg: 0, sweepDeg: 180 });
  assert.equal(pts.filter((p) => p.role === 'camera').length, 9);
  assert.ok(pts.some((p) => p.role === 'camera' && Math.abs(p.x - 10) < 1e-9 && Math.abs(p.z) < 1e-9));
  assert.equal(specPoints({ move: 'dolly', path: [[1, 2, 3], [4, 5, 6]], look: { from: [7, 0, 8], to: [9, 0, 10] } }).length, 4);
});

// ---------- kiểm khoảng trống với mặt đất/nhà/cây GIẢ ----------
const box = { x0: 40, x1: 60, z0: -10, z1: 10, top: 14 };
const surface = { ground: () => 2, top: (x, z) => (x >= box.x0 && x <= box.x1 && z >= box.z0 && z <= box.z1 ? box.top : -1), trees: [[20, 0], [80, 30]] };
const samplesOf = (spec, duration = 4) => sampleCamera(createCamera(spec, { duration, ground: surface.ground }), { duration, fps: 30 });

test('clearance: đường máy xuyên nhà bị từ chối kèm thời điểm + vị trí; bay trên mái thì qua', () => {
  const through = checkClearance(samplesOf({ move: 'dolly', path: [[30, 4, 5], [70, 4, 5]], look: [100, 2, 5], ease: 'linear' }), surface);
  assert.equal(through.ok, false);
  const v = through.violations.find((x) => x.kind === 'building');
  assert.ok(v && v.t > 0.5 && v.t < 1.5 && v.t1 > 2.5 && v.n > 30, JSON.stringify(v));
  assert.ok(v.pos[0] >= 39 && v.pos[0] <= 41, 'vị trí chạm đầu tiên ở mép nhà (kể cả bán kính thân máy)');
  const over = checkClearance(samplesOf({ move: 'dolly', path: [[30, 20, 5], [70, 20, 5]], look: [100, 2, 5], ease: 'linear' }), surface);
  assert.equal(over.ok, true); assert.equal(over.stats.minAgl, 20);
  const skim = checkClearance(samplesOf({ move: 'dolly', path: [[30, 12.2, 5], [70, 12.2, 5]], look: [100, 2, 5], ease: 'linear' }), surface);
  assert.equal(skim.ok, false, 'sát mái trong biên an toàn 0,4 m vẫn là chạm');
  const beside = checkClearance(samplesOf({ move: 'dolly', path: [[30, 4, 10.3], [70, 4, 10.3]], look: [100, 2, 10.3], ease: 'linear' }), surface);
  assert.equal(beside.ok, false, 'thân máy bán kính 0,5 m quệt tường');
  assert.equal(checkClearance(samplesOf({ move: 'dolly', path: [[30, 4, 5], [70, 4, 5]], look: [100, 2, 5] }), surface, { skip: ['building', 'occlusion'] }).ok, true);
});

test('clearance: chui đất, thân cây, tán cây (cảnh báo), che khuất, ngoài bán kính', () => {
  const low = checkClearance(samplesOf({ move: 'dolly', path: [[0, 0.2, 30], [10, 0.2, 30]], look: [20, 1, 30] }), surface);
  assert.equal(low.violations[0].kind, 'ground');
  const trunk = checkClearance(samplesOf({ move: 'dolly', path: [[10, 2, 0.2], [30, 2, 0.2]], look: [35, 1, 20], ease: 'linear' }), surface);
  assert.ok(trunk.violations.some((v) => v.kind === 'tree-trunk'));
  const crown = checkClearance(samplesOf({ move: 'dolly', path: [[10, 6, 1.8], [30, 6, 1.8]], look: [35, 1, 20], ease: 'linear' }), surface);
  assert.equal(crown.ok, true); assert.ok(crown.warnings.some((w) => w.kind === 'tree-crown'));
  const hidden = checkClearance(samplesOf({ move: 'static', pos: [30, 2, 0], look: [75, 1, 0] }), surface);
  assert.equal(hidden.ok, true); assert.ok(hidden.warnings.some((w) => w.kind === 'occlusion'), 'nhà chắn giữa máy và điểm nhìn');
  const atBuilding = checkClearance(samplesOf({ move: 'static', pos: [30, 2, 0], look: [50, 6, 0] }), surface);
  assert.equal(atBuilding.warnings.some((w) => w.kind === 'occlusion'), false, 'nhìn VÀO chính công trình không phải bị che');
  const far = checkClearance(samplesOf({ move: 'static', pos: [1700, 30, 0], look: [0, 5, 0] }), surface, { maxRadius: 1600 });
  assert.ok(far.warnings.some((w) => w.kind === 'outside'));
  const nan = checkClearance([{ t: 0, pos: [0, NaN, 0], look: [1, 1, 1], fov: 40 }], surface);
  assert.equal(nan.ok, false);
});

test('đội hình đám đông: lưới đúng số chỗ, rải trong đa giác, tránh vùng cấm, tất định', () => {
  const grid = makeFormation({ formation: 'grid', origin: [0, 0], dir: [1, 0], rows: 2, cols: 6, dx: 0.65, dy: 0.8, yawDeg: 90 });
  assert.equal(grid.length, 12); near(grid[5].x, 3.25); near(grid[6].z, 0.8); near(grid[0].yaw, Math.PI / 2);
  const poly = [[0, 0], [20, 0], [20, 10], [0, 10]];
  const spec = { formation: 'scatter', polygon: poly, count: 40, minGap: 1, face: [10, -50], jitter: 0, avoid: [[10, 5, 3]] };
  const a = makeFormation(spec, 99), b = makeFormation(spec, 99), c = makeFormation(spec, 100);
  assert.equal(a.length, 40); assert.deepEqual(a, b); assert.notDeepEqual(a, c);
  for (const p of a) { assert.ok(p.x >= 0 && p.x <= 20 && p.z >= 0 && p.z <= 10); assert.ok(Math.hypot(p.x - 10, p.z - 5) >= 3); near(p.yaw, Math.atan2(10 - p.x, -50 - p.z), 1e-9); }
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) assert.ok(Math.hypot(a[i].x - a[j].x, a[i].z - a[j].z) >= 1 - 1e-9);
  const r = mulberry32(5), seq = [r(), r(), r()]; const r2 = mulberry32(5); assert.deepEqual(seq, [r2(), r2(), r2()]);
  assert.throws(() => makeFormation({ formation: 'ring' }), RangeError);
});
