// PROMO1 — tools/promo/shots.json theo lược đồ tools/promo/shots.mjs: mọi cảnh hợp lệ, id duy nhất, thời lượng 3–7 s, toạ độ trong
// vùng chơi (bán kính 1588 m quanh Nhà hát lớn — js/main.js:203, js/build_radius.js), đủ nội dung chủ dự án yêu cầu; đường máy
// không chạm đất/nhà theo DỮ LIỆU THẬT (tools/promo/lint.mjs); kế hoạch khung/URL/cỡ ảnh.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateShotList, validateShot, loadShots, outputPlan, framePlan, shotUrl, shotStorage, parseSize, configHash, summarize,
  PLAY_RADIUS, BUILD_RADIUS, WORLD, ACTIONS, SHOT_COUNT, SHOT_SECONDS, NEEDS } from '../tools/promo/shots.mjs';
import { specPoints, makeRail, makeFormation } from '../tools/promo/camera.mjs';
import { lintShots } from '../tools/promo/lint.mjs';

const FILE = new URL('../tools/promo/shots.json', import.meta.url);
const doc = loadShots(FILE), shots = doc.shots;
const clone = (o) => JSON.parse(JSON.stringify(o));

test('hằng số vùng chơi khớp mã game (không sao chép lệch)', async () => {
  const br = await import('../js/build_radius.js'), map = await import('../js/mapdata.js');
  assert.equal(BUILD_RADIUS, br.BUILD_RADIUS_FULL); assert.equal(PLAY_RADIUS, br.playRadiusOf(br.BUILD_RADIUS_FULL));
  assert.deepEqual({ ...WORLD }, map.WORLD);
  assert.match(fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), /const PLAY_RADIUS = BUILD_RADIUS - 12;/);
});

test('shots.json: hợp lệ toàn bộ, 24–32 cảnh, id duy nhất, 3–7 s, luôn trời quang', () => {
  const v = validateShotList(doc);
  assert.deepEqual(v.errors, []);
  assert.ok(shots.length >= SHOT_COUNT[0] && shots.length <= SHOT_COUNT[1]);
  assert.equal(new Set(shots.map((s) => s.id)).size, shots.length);
  shots.forEach((s, i) => assert.equal(s.id.slice(0, 3), 's' + String(i + 1).padStart(2, '0'), 'id đánh số liên tục theo thứ tự'));
  for (const s of shots) {
    assert.ok(s.duration >= SHOT_SECONDS[0] && s.duration <= SHOT_SECONDS[1], s.id);
    assert.equal(s.weather, 'clear'); assert.ok([1, 2, 3].includes(s.tier));
    for (const k of ['title', 'titleEn', 'feel', 'move', 'notes', 'place']) assert.ok(s[k].length >= 6, `${s.id}.${k}`);
  }
});

test('mọi toạ độ trong vùng chơi: chủ thể/điểm neo/điểm nhìn ≤ 1588 m, máy ≤ 1600 m, trong WORLD', () => {
  for (const s of shots) {
    const pts = [];
    if (s.anchor) pts.push({ x: s.anchor[0], z: s.anchor[1], role: 'anchor' });
    for (const p of s.subject?.rail || []) pts.push({ x: p[0], z: p[1], role: 'subject' });
    if (s.subject?.at) pts.push({ x: s.subject.at[0], z: s.subject.at[1], role: 'subject' });
    for (const a of [...(s.setup || []), ...(s.events || [])]) if (Array.isArray(a.at)) pts.push({ x: a.at[0], z: a.at[1], role: 'action' });
    pts.push(...specPoints(s.camera));
    assert.ok(pts.length >= 1, s.id);
    for (const p of pts) {
      const r = Math.hypot(p.x, p.z);
      assert.ok(p.x > WORLD.minX && p.x < WORLD.maxX && p.z > WORLD.minZ && p.z < WORLD.maxZ, `${s.id} ${p.role} ngoài WORLD`);
      assert.ok(r <= (p.role === 'camera' ? BUILD_RADIUS : PLAY_RADIUS), `${s.id}: ${p.role} (${p.x}, ${p.z}) r=${r.toFixed(0)} m`);
    }
  }
});

test('đủ nội dung yêu cầu: địa danh, ngày/đêm, hoạt động, giao diện, trường, cảnh kết', () => {
  const has = (re, pred = () => true) => shots.some((s) => re.test(`${s.id} ${s.title} ${s.place}`) && pred(s));
  const hour = (s) => (Array.isArray(s.time) ? s.time[0] : s.time), night = (s) => hour(s) >= 19 || hour(s) < 5;
  const need = {
    'Nhà hát lớn lúc bình minh (cần trục)': has(/Nhà hát/, (s) => hour(s) >= 5 && hour(s) < 6.5 && s.camera.move === 'crane'),
    'Nhà hát lớn ban đêm': has(/Nhà hát/, night), 'dải vườn hoa trung tâm': has(/vườn hoa trung tâm|Dải vườn hoa/i),
    'cầu Hoàng Văn Thụ': has(/Hoàng Văn Thụ/, (s) => /cau_hvt/.test(s.id)), 'Ga': has(/Ga Hải Phòng/), 'Bưu điện': has(/Bưu điện/), 'Nhà thờ': has(/Nhà thờ/),
    'Quán Hoa': has(/Quán Hoa/, (s) => /quan_hoa/.test(s.id)), 'Đền Nghè': has(/Đền Nghè/), 'Chợ Sắt': has(/Chợ Sắt/),
    'nhịp phố ban ngày': has(/pho_ngay/, (s) => s.traffic?.walk > 1), 'đèn phố ban đêm': shots.filter(night).length >= 3 && has(/pho_dem/, night),
    'xe máy bám sau': shots.some((s) => s.subject?.kind === 'moto' && s.camera.move === 'follow'),
    'câu cá': has(/cau_ca/), 'thả diều': has(/tha_dieu/), 'cờ / đá cầu': has(/co_da_cau/),
    'biển địa danh + thẻ thông tin (HUD bật)': shots.some((s) => s.hud === true && (s.events || []).some((e) => e.do === 'placeCard')),
    'điện thoại / bản đồ': shots.some((s) => s.hud === true && (s.events || []).some((e) => e.do === 'phone')),
    'công viên sau Cung triển lãm': has(/triển lãm/i), 'cổng A THCS Ngô Quyền': has(/thcs_cong_a/), 'cổng B THCS Ngô Quyền': has(/thcs_cong_b/), 'cổng phụ THPT': has(/nq_cong_phu/),
    'THPT NQ: cổng': has(/nq_cong/), 'chào cờ': has(/nq_chao_co/, (s) => s.flags?.nq2011ceremony === 'flag'), 'vào lớp': has(/nq_vao_lop/),
    'bảng tri ân': has(/tri ân/), 'trống': has(/nq_trong/, (s) => (s.events || []).some((e) => e.do === 'nqDrum')), 'ảnh lớp': has(/ảnh lớp/),
    'đám đông avatar ở sân': shots.some((s) => /nq_san/.test(s.id) && s.crowd?.count >= 40), 'cảnh kết cho logo': /hero/.test(shots[shots.length - 1].id),
  };
  assert.deepEqual(Object.entries(need).filter(([, ok]) => !ok).map(([k]) => k), []);
  assert.equal(shots.filter((s) => s.hud === true).length, 2, 'chỉ 2 cảnh giao diện có HUD');
});

test('quy tắc dự án: không tên người thật cho đám đông, có fallback khi phụ thuộc móc QA, không cảnh nào cần máy chủ ở bản đầu', () => {
  for (const s of shots) {
    if (s.crowd) assert.notEqual(s.crowd.names, true, `${s.id}: đám đông không hiện tên`);
    if (s.deps.some((d) => d !== 'solo')) assert.ok(s.fallback.length > 8, `${s.id}: thiếu fallback`);
    assert.equal(s.deps.includes('server'), false, `${s.id}: bản đầu chạy một mình (bot cục bộ thay máy chủ)`);
    for (const a of [...(s.setup || []), ...(s.events || [])]) assert.ok(ACTIONS.includes(a.do));
    if (s.storage) assert.deepEqual(Object.keys(s.storage), ['hp3d.nq.role.v1'], 'chỉ gieo vai "khách" của sự kiện trường');
    assert.ok(['reframe', 'native'].includes(s.vertical.mode));
  }
  assert.ok(shots.filter((s) => s.vertical.mode === 'native').length >= 5, 'các cảnh cần quay riêng bản dọc đã được đánh dấu');
  const text = fs.readFileSync(FILE, 'utf8');
  assert.equal(/iPhone|iPad/.test(text), false);
});

test('lược đồ bắt được lỗi: ngoài vùng chơi, ray ngắn, thiếu neo, thời lượng, thời tiết, hành động lạ, canvas + HUD', () => {
  const base = clone(shots[0]);
  assert.deepEqual(validateShot(base), []);
  const errs = (patch) => validateShot({ ...clone(base), ...patch }).join(' | ');
  assert.match(errs({ duration: 9 }), /duration/); assert.match(errs({ weather: 'rain' }), /clear/); assert.match(errs({ tier: 5 }), /tier/);
  assert.match(errs({ anchor: [1700, 0] }), /ngoài vùng chơi/); assert.match(errs({ anchor: undefined }), /cần anchor/);
  assert.match(errs({ camera: { ...base.camera, path: [[0, 2, 0], [2000, 2, 0]] } }), /ngoài bán kính dựng/);
  assert.match(errs({ camera: { move: 'static', pos: [0, 2, 0], look: [1595, 2, 0] } }), /ngoài vùng chơi/);
  assert.match(errs({ hud: true }), /capture:"page"/); assert.match(errs({ setup: [{ do: 'eval' }] }), /không biết/);
  assert.match(errs({ events: [{ t: 99, do: 'key' }] }), /0–duration/); assert.match(errs({ deps: ['server'], fallback: '' }), /fallback/);
  assert.match(errs({ flags: { perfstatic: 1 } }), /không nằm trong danh sách/); assert.match(errs({ id: 'Shot 1' }), /id phải dạng/);
  assert.match(errs({ subject: { kind: 'moto', rail: [[0, 60], [10, 60]], speed: 9 }, anchor: undefined }), /ray dài/);
  assert.match(errs({ subject: { kind: 'walk', rail: [[0, 60], [40, 60]], speed: 6 }, anchor: undefined }), /speed/);
  assert.match(errs({ crowd: { formation: 'scatter', count: 500, polygon: [[0, 0], [1, 0], [1, 1]] } }), /1–90/);
  assert.match(errs({ crowd: { formation: 'grid', rows: 1, cols: 2, names: ['Nguyễn Văn A'] } }), /không bao giờ tên người thật/);
  assert.match(errs({ camera: { move: 'follow', behind: 5, height: 2 } }), /cần subject/);
  assert.match(validateShotList({ shots: [base, base] }).errors.join(' | '), /trùng id/);
  assert.match(validateShotList({ shots: [base] }).errors.join(' | '), /cần 24–32 cảnh/);
  assert.match(errs({ needs: ['new-map'] }), /needs/); assert.match(errs({ crowd: { formation: 'grid', rows: 1, cols: 2, lift: 9 } }), /lift/);
});

test('trang trí tri ân 20/11 "Chàm phượng": đủ cảnh, đánh dấu needs, đúng mốc sân khấu/cổng trong js/nq/site.js + js/schools', async () => {
  const { SITE } = await import('../js/nq/site.js');
  const tribute = shots.filter((s) => (s.needs || []).includes('tribute-dressing')).map((s) => s.id.slice(4));
  assert.deepEqual(NEEDS, ['tribute-dressing']);
  assert.deepEqual(tribute, ['thcs_cong_a', 'thcs_cong_b', 'nq_cong_phu', 'nq_cong', 'nq_qua_cong', 'nq_san_khau', 'nq_chao_co', 'nq_anh_lop', 'nq_san_dong', 'nq_san_khau_dem']);
  const by = (n) => shots.find((s) => s.id.slice(4) === n), hour = (s) => (Array.isArray(s.time) ? s.time[0] : s.time);
  const stage = SITE.anchors?.stage || SITE.stage || Object.values(SITE).find((v) => v && v.id === 'stage') || findStage(SITE);
  assert.ok(stage && Math.abs(stage.x + 260.31) < 0.01 && Math.abs(stage.z - 286.857) < 0.01, 'mốc sân khấu trong site.js');
  const f = [Math.sin(stage.yaw * Math.PI / 180), Math.cos(stage.yaw * Math.PI / 180)];           // hướng mặt sân khấu (đông)
  const axis = (p) => ({ along: (p[0] - stage.x) * f[0] + (p[1] - stage.z) * f[1], across: (p[0] - stage.x) * -f[1] + (p[1] - stage.z) * f[0] });
  // cảnh chủ lực: đẩy thẳng trên trục sân khấu, buổi SÁNG (phông quay mặt đông), nhìn đúng tâm phông (1,4 m sau tâm bục)
  const hero = by('nq_san_khau'), h0 = axis([hero.camera.from[0], hero.camera.from[2]]), h1 = axis([hero.camera.to[0], hero.camera.to[2]]), look = axis([hero.camera.look[0], hero.camera.look[2]]);
  assert.ok(hour(hero) >= 6 && hour(hero) < 8, 'giờ vàng buổi sáng'); assert.equal(hero.camera.move, 'push');
  assert.ok(h0.along > 18 && h1.along > 8 && h1.along < h0.along && Math.abs(h1.across) < 1 && Math.abs(h0.across) < 3, JSON.stringify([h0, h1]));
  assert.ok(look.along < -1 && look.along > -2 && Math.abs(look.across) < 0.2, 'điểm nhìn = tâm phông');
  assert.ok(h0.along - look.along <= 35, 'chữ lớn đọc được tới ~35 m (RECIPE mục 4)');
  const night = by('nq_san_khau_dem'); assert.ok(hour(night) >= 19 && night.warm >= 3 && night.deps.includes('night'));
  // ảnh lớp: 12 avatar TRÊN bục (lift = cao bục), trong vùng chụp ±1,8 m quanh tim phông, trước mặt phông
  const photo = by('nq_anh_lop'), spots = makeFormation(photo.crowd, 1);
  assert.equal(spots.length, 12); assert.equal(photo.crowd.lift, stage.y); assert.notEqual(photo.crowd.names, true);
  for (const p of spots) { const a = axis([p.x, p.z]); assert.ok(Math.abs(a.across) <= 1.85 && a.along > -1.2 && a.along < 1, JSON.stringify(a)); assert.ok(Math.abs(p.yaw - stage.yaw * Math.PI / 180) < 0.01); }
  // cổng chính: toàn cảnh từ phía phố (đông), cách ≤ 22 m; cảnh đi qua cổng: ray qua đúng tim cổng rồi hướng về sân khấu
  const gate = SITE.gate, est = by('nq_cong');
  assert.ok(est.camera.from[0] > gate.x + 10 && Math.hypot(est.camera.from[0] - gate.x, est.camera.from[2] - gate.z) <= 22);
  const walk = by('nq_qua_cong'), rail = makeRail(walk.subject.rail, { speed: 3, start: walk.subject.start });
  let best = Infinity; for (let t = 0; t <= walk.duration; t += 0.05) { const r = rail.at(t); best = Math.min(best, Math.hypot(r.x - gate.x, r.z - gate.z)); }
  assert.ok(best < 0.3, `ray cách tim cổng ${best.toFixed(2)} m (hai phướn trụ ở ±2,5 m)`);
  const end = rail.at(walk.duration), want = Math.atan2(stage.x - end.x, stage.z - end.z);
  assert.ok(Math.abs(Math.atan2(Math.sin(end.heading - want), Math.cos(end.heading - want))) < 0.15, 'cuối cảnh nhìn thẳng về sân khấu');
  assert.ok(end.x < gate.x - 10 && rail.at(0).x > gate.x, 'bắt đầu ngoài phố, kết thúc trong sân'); assert.equal(walk.camera.move, 'follow');
  // cổng phụ + hai cổng THCS: đứng phía phố (bắc), cách cổng trong tầm đọc băng rôn/phướn
  const side = SITE.sideGate, sp = by('nq_cong_phu');
  assert.ok(Math.hypot(sp.camera.look[0] - side.x, sp.camera.look[2] - side.z) < 0.1 && sp.camera.path.every((p) => p[2] < side.z && Math.hypot(p[0] - side.x, p[2] - side.z) <= 14));
  const T = await import('../js/schools/thcsnq_frontage.js');
  const text = fs.readFileSync(new URL('../js/schools/thcsnq_frontage.js', import.meta.url), 'utf8');
  assert.ok(text.length > 100 && T, 'mô-đun cổng THCS tồn tại');
  for (const [n, gx, gz, far] of [['thcs_cong_a', -347.811, 244.559, 24], ['thcs_cong_b', -332.618, 241.49, 19]]) {
    const s = by(n), cams = s.camera.path || [s.camera.from, s.camera.to];
    assert.ok(Math.hypot(s.camera.look[0] - gx, s.camera.look[2] - gz) < 0.1, n);
    for (const p of cams) { const d = Math.hypot(p[0] - gx, p[2] - gz); assert.ok(p[2] < gz && d >= 8 && d <= far, `${n}: máy cách cổng ${d.toFixed(1)} m (đọc được tới ${far} m)`); }
    assert.ok(s.duration <= 4);
  }
});
function findStage(o, depth = 0) { if (!o || typeof o !== 'object' || depth > 4) return null; if (o.id === 'stage' && Number.isFinite(o.x)) return o; for (const v of Object.values(o)) { const r = findStage(v, depth + 1); if (r) return r; } return null; }

test('lint tĩnh với địa hình + 44 nghìn footprint nhà thật: không cảnh nào có đường máy chạm đất/nhà/thân cây', async () => {
  const reps = await lintShots(shots);
  assert.equal(reps.length, shots.length);
  const bad = reps.filter((r) => !r.ok).map((r) => `${r.id}: ${r.violations.map((v) => `${v.kind}@${v.t}s`).join(', ')}`);
  assert.deepEqual(bad, []);
  for (const r of reps) if (!r.skipped) { assert.ok(r.stats.samples > 60, r.id); assert.ok(r.stats.minAgl >= 0.5, `${r.id} cao ${r.stats.minAgl}`); assert.ok(r.stats.maxSpeed < 70, r.id); }
  assert.equal(reps.filter((r) => r.skipped).length, shots.filter((s) => s.camera.move === 'game').length);
  // điểm nhìn không bị nhà chắn quá nửa cảnh (trừ cảnh trong lô trường — lint tĩnh coi cả lô là khối đặc)
  for (const r of reps) assert.equal(r.warnings.some((w) => w.kind === 'occlusion'), false, `${r.id}: điểm nhìn bị che`);
});

test('cỡ ảnh: 16:9, 4K, dọc 9:16, bản nháp nửa cỡ 30 fps, supersample, cảnh có HUD dùng DPR 2 ở 4K', () => {
  assert.deepEqual(parseSize('1080x1920'), { width: 1080, height: 1920 });
  for (const bad of ['1921x1080', '4k', '100x100', '5000x2000']) assert.throws(() => parseSize(bad), RangeError);
  assert.deepEqual(outputPlan({ size: '1920x1080' }), { width: 1920, height: 1080, fps: 60, capture: 'canvas', dsf: 1, pixelRatio: 1, viewport: { width: 1920, height: 1080 }, canvas: [1920, 1080], supersample: 1 });
  const d = outputPlan({ size: '1920x1080', fps: 60, draft: true, supersample: 2 });
  assert.deepEqual([d.width, d.height, d.fps, d.pixelRatio], [960, 540, 30, 1]);
  const ss = outputPlan({ size: '1920x1080', supersample: 2 }); assert.deepEqual(ss.canvas, [3840, 2160]); assert.deepEqual(ss.viewport, { width: 1920, height: 1080 });
  const ui = outputPlan({ size: '3840x2160', capture: 'page', supersample: 2 });
  assert.deepEqual([ui.dsf, ui.pixelRatio, ui.viewport.width, ui.canvas[0], ui.supersample], [2, 2, 1920, 3840, 1]);
  assert.equal(outputPlan({ size: '1080x1920', capture: 'page' }).dsf, 1);
  assert.throws(() => outputPlan({ size: '1920x1080', fps: 120 }), RangeError); assert.throws(() => outputPlan({ size: '1920x1080', supersample: 3 }), RangeError);
});

test('kế hoạch khung: đủ mọi khung ở bản chính; bản nháp 3 s = 3 cửa sổ 1 s đầu/giữa/cuối; trần cứng số khung', () => {
  const full = framePlan(6, 60); assert.equal(full.total, 360); assert.equal(full.recorded, 360); assert.ok(full.record(0) && full.record(359) && !full.record(360));
  const draft = framePlan(6, 30, { draft: true });
  assert.equal(draft.total, 180); assert.equal(draft.recorded, 90); assert.deepEqual(draft.windows, [[0, 30], [75, 105], [150, 180]]);
  assert.ok(draft.record(29) && !draft.record(30) && draft.record(90) && draft.record(179));
  assert.equal(framePlan(3, 30, { draft: true }).recorded, 90, 'cảnh 3 s: nháp = cả cảnh');
  assert.throws(() => framePlan(7, 60, { maxFrames: 400 }), /trần/);
  for (const s of shots) assert.equal(framePlan(s.duration, 30, { draft: true }).recorded, 90, `${s.id}: nháp đúng 3 s`);
});

test('URL vào game: qa=1 + TIER, trời quang, giờ đầu cảnh, một mình, GLB cùng origin ở bản dist, cờ lễ của cảnh trường', () => {
  const u = new URL(shotUrl('http://127.0.0.1:5000', shots[0], { build: 'dist' }));
  assert.equal(u.pathname, '/index.html');
  assert.deepEqual(Object.fromEntries(u.searchParams), { quality: 'full', qa: '1', qaTier: '3', aq: '0', dynres: 'off', time: '5.5', weather: 'clear', server: 'off', assetsrc: 'pages' });
  assert.equal(new URL(shotUrl('http://127.0.0.1:1', shots[0], { build: 'source' })).searchParams.has('assetsrc'), false);
  const flag = shots.find((s) => /chao_co/.test(s.id));
  assert.equal(new URL(shotUrl('http://127.0.0.1:1', flag)).searchParams.get('nq2011ceremony'), 'flag');
  assert.equal(new URL(shotUrl('http://127.0.0.1:1', { ...shots[0], time: 0.5 })).searchParams.get('time'), '0.02083', 'giờ < 1 gửi dạng phần của ngày (js/daynight.js)');
  const t1 = new URL(shotUrl('http://127.0.0.1:1', { ...shots[0], tier: 1 })).searchParams; assert.equal(t1.get('quality'), 'lite'); assert.equal(t1.get('qaTier'), '1');
  const online = { ...shots[0], deps: ['server'], fallback: 'x' };
  assert.equal(new URL(shotUrl('http://127.0.0.1:1', online, { server: 'http://127.0.0.1:9100' })).searchParams.get('server'), 'http://127.0.0.1:9100');
  assert.equal(new URL(shotUrl('http://127.0.0.1:1', online)).searchParams.get('server'), 'off');
});

test('localStorage gieo trước: tắt hướng dẫn, giới tính, vai khách sự kiện trường (mốc thời gian thay __NOW__)', () => {
  const st = shotStorage(shots.find((s) => /nq_cong/.test(s.id)), 1234);
  assert.equal(st['hp3d.coach.enabled'], 'off');
  assert.deepEqual(JSON.parse(st['hp3d.appearance.v1']), { gender: 'male' });
  assert.deepEqual(JSON.parse(st['hp3d.nq.role.v1']), { role: 'guest', at: 1234 });
  assert.deepEqual(Object.keys(shotStorage(shots[0])), ['hp3d.coach.enabled', 'hp3d.appearance.v1']);
  assert.equal(configHash({ a: 1 }), configHash({ a: 1 })); assert.notEqual(configHash({ a: 1 }), configHash({ a: 2 }));
  assert.equal(summarize(shots).length, shots.length);
});
