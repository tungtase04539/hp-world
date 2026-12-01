// hotfix/phone-I: BUILD_RADIUS riêng cho iOS (trần bộ nhớ WebKit), PC/Android giữ nguyên 1600.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BUILD_RADIUS_FULL, BUILD_RADIUS_IOS, QA_BUILD_R_MIN, pickBuildRadius, playRadiusOf } from '../js/build_radius.js';
import { entryPoint } from '../js/entrypoint.js';
import { BUILD_RADIUS as SERVER_BUILD_RADIUS, PLAY_RADIUS as SERVER_PLAY_RADIUS } from '../js/shared/constants.js';
import { SPAWNS } from '../js/shared/spawns.js';
import { SHUTTLE_COURT } from '../js/shared/shuttle_court.js';
import { QUAN_ZONE } from '../js/shared/quan.js';
import { LIFE_POINTS } from '../js/shared/life.js';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const loc = (search, hostname) => ({ search, hostname });
// Đo WebKit 18/11 (KNOWLEDGE): bán kính KHÔNG phải đòn bẩy bộ nhớ ⇒ BUILD_RADIUS_IOS giữ 1600. Nhánh thu nhỏ vẫn phải đúng
// (bật bằng 1 hằng số): thử với 1200 = bán kính nhỏ nhất còn giữ Quán/Chợ Sắt.
const R_TEST = 1200, IOS_PLAY = playRadiusOf(R_TEST);

test('PC/Android giữ nguyên 1600; iOS có hằng số riêng', () => {
  assert.equal(BUILD_RADIUS_FULL, 1600);
  assert.ok(BUILD_RADIUS_IOS <= BUILD_RADIUS_FULL && BUILD_RADIUS_IOS >= 1200, 'iOS < 1200 làm mất Quán/Chợ Sắt');
  for (const l of [undefined, null, loc('', ''), loc('', 'phocang.app'), loc('?quality=lite', 'localhost')])
    assert.equal(pickBuildRadius(false, l), 1600);
  assert.equal(pickBuildRadius(true, loc('', 'phocang.app')), BUILD_RADIUS_IOS);
  assert.equal(playRadiusOf(1600), 1588);
});

test('?buildR= chỉ nhận với qa=1 trên máy dev, trong [QA_BUILD_R_MIN, 1600]', () => {
  assert.equal(pickBuildRadius(false, loc('?qa=1&buildR=900', '127.0.0.1')), 900);
  assert.equal(pickBuildRadius(true, loc('?qa=1&buildR=1600', 'localhost')), 1600);
  assert.equal(pickBuildRadius(false, loc('?qa=1&buildR=1200.4', 'game.localhost')), 1200);
  assert.equal(pickBuildRadius(false, loc('?qa=1&buildR=900', 'phocang.app')), 1600, 'máy chủ thật: bỏ qua');
  assert.equal(pickBuildRadius(true, loc('?qa=1&buildR=900', 'phocang.app')), BUILD_RADIUS_IOS);
  assert.equal(pickBuildRadius(false, loc('?buildR=900', 'localhost')), 1600, 'thiếu qa=1');
  assert.equal(pickBuildRadius(false, loc('?qa=1&buildR=99999', 'localhost')), 1600, 'quá 1600');
  assert.equal(pickBuildRadius(false, loc('?qa=1&buildR=100', 'localhost')), 1600, 'dưới sàn');
  assert.equal(pickBuildRadius(false, loc('?qa=1&buildR=abc', 'localhost')), 1600);
});

test('mọi nơi tiêu thụ dùng CÙNG một BUILD_RADIUS (world.js) — không còn số 1600 riêng ở client', () => {
  const world = read('js/world.js');
  assert.match(world, /export const BUILD_RADIUS = pickBuildRadius\(IS_IOS, globalThis\.location\);/);
  assert.match(world, /export const BUILD_RADIUS_REDUCED = BUILD_RADIUS < BUILD_RADIUS_FULL;/);
  assert.equal((world.match(/BUILD_RADIUS\s*=(?!=)/g) || []).length, 1, 'chỉ một phép gán');
  assert.match(world, /const LOCAL_HALF = BUILD_RADIUS \+ 400;/);
  assert.match(world, /prepareKits\(\{ scene, D: fabricData\(\), BUILD_RADIUS,/);
  assert.match(world, /buildRealFabric\(scene, \{[^}]*maxR: BUILD_RADIUS,/);
  assert.match(read('js/main.js'), /const PLAY_RADIUS = BUILD_RADIUS - 12;/);
  assert.match(read('js/quests.js'), /import \{ BUILD_RADIUS \} from '\.\/world\.js';[\s\S]*const PLAY_R = BUILD_RADIUS - 12 - 2;/);
  // máy chủ: đĩa chung cho mọi máy, KHÔNG đổi
  assert.equal(SERVER_BUILD_RADIUS, 1600);
  assert.equal(SERVER_PLAY_RADIUS, 1588);
});

test('entrypoint: mặc định như cũ; vùng iOS nhỏ hơn → #khu/vị trí cuối ngoài vùng về tâm', () => {
  const now = Date.now(), last = (x, z) => JSON.stringify({ x, z, t: now - 1000 }), CENTER = { x: 0, z: 0, src: 'center' };
  const far = SPAWNS.find((s) => Math.hypot(s.x, s.z) > IOS_PLAY);
  const near = SPAWNS.find((s) => Math.hypot(s.x, s.z) <= IOS_PLAY);
  assert.ok(far && near);
  assert.deepEqual(entryPoint('#khu=' + far.id, null, SPAWNS), { x: far.x, z: far.z, src: 'khu' });
  assert.deepEqual(entryPoint('#khu=' + far.id, null, SPAWNS, IOS_PLAY), CENTER);
  assert.deepEqual(entryPoint('#khu=' + near.id, null, SPAWNS, IOS_PLAY), { x: near.x, z: near.z, src: 'khu' });
  assert.deepEqual(entryPoint('', last(1500, 0), SPAWNS), { x: 1500, z: 0, src: 'last' });
  assert.deepEqual(entryPoint('', last(IOS_PLAY + 1, 0), SPAWNS, IOS_PLAY), CENTER);
  assert.deepEqual(entryPoint('', last(IOS_PLAY - 1, 0), SPAWNS, IOS_PLAY), { x: IOS_PLAY - 1, z: 0, src: 'last' });
  assert.match(read('js/assets.js'), /entryPoint\(hash, last, SPAWNS, playRadiusOf\(pickBuildRadius\(IS_IOS, globalThis\.location\)\)\)/);
});

test('điểm neo nằm trong vùng chơi iOS (cả khi thu về 1200)', () => {
  assert.ok(R_TEST >= QA_BUILD_R_MIN);
  const anchors = {
    nha_hat: [0, 0], nq_gate: [-198.25, 274.6], thpt_nq_campus_far_corner: [-300, 330], da_cau_court: [SHUTTLE_COURT.x, SHUTTLE_COURT.z],
    spawn_main: [15, 80], cau_hoang_van_thu: [-36, -915],
  };
  for (const p of LIFE_POINTS.filter((p) => /opera/.test(p.id))) anchors[p.id] = [p.x, p.z];
  for (const R of [BUILD_RADIUS_IOS, R_TEST]) {
    const play = playRadiusOf(R);
    for (const [id, [x, z]] of Object.entries(anchors)) assert.ok(Math.hypot(x, z) <= play - 20, id + ' r=' + Math.hypot(x, z).toFixed(0));
    assert.ok(Math.hypot(QUAN_ZONE.x, QUAN_ZONE.z) + QUAN_ZONE.halfZ <= play, 'Quán Chợ Sắt');
  }
});

// Chạy NGUYÊN VĂN clampReducedPlayArea của main.js với bản giả net/ui/time.
function loadClamp(online) {
  const src = read('js/main.js');
  const m = src.match(/let _iosAllowR = 0, _iosPrevR = 0;\nfunction clampReducedPlayArea\(pos, r\) \{[\s\S]*?\n\}\n/);
  assert.ok(m, 'clampReducedPlayArea');
  const toasts = [];
  const f = new Function('PLAY_RADIUS', 'net', 'ui', 'tx', 'state',
    'let _edgeToastAt = -9; let time = 0;\n' + m[0] + '\nreturn { step(pos, t) { time = t; return clampReducedPlayArea(pos, Math.hypot(pos.x, pos.z)); } };');
  return { toasts, api: f(888, { online }, { toast: (s) => toasts.push(s) }, (o) => o.vi, {}) };
}

test('main.js: PC/Android không đi vào nhánh iOS; nhánh iOS kẹp đúng', () => {
  const src = read('js/main.js');
  assert.match(src, /function clampToPlayArea\(pos\) \{\n  const r = Math\.hypot\(pos\.x, pos\.z\);\n  if \(BUILD_RADIUS_REDUCED\) return clampReducedPlayArea\(pos, r\);[^\n]*\n  if \(r <= PLAY_RADIUS\) return false;/);
  // solo: ra ngoài → kẹp về mép
  { const { api, toasts } = loadClamp(false); const p = { x: 900, z: 0 };
    assert.equal(api.step(p, 1), true); assert.ok(Math.abs(p.x - 888) < 1e-9); assert.equal(toasts.length, 1);
    assert.match(toasts[0], /Khu này chưa mở/); const q = { x: 100, z: 0 }; assert.equal(api.step(q, 2), false); assert.equal(q.x, 100); }
  // online: máy chủ đặt ở 1494 m → giữ nguyên (không nhảy → không CORRECT), cấm đi xa thêm, co dần khi đi vào
  { const { api } = loadClamp(true); const p = { x: 0, z: 0 };
    api.step(p, 0);
    p.x = 1494; assert.equal(api.step(p, 1), false); assert.equal(p.x, 1494);
    p.x = 1495; assert.equal(api.step(p, 1.1), true); assert.equal(p.x, 1494);
    p.x = 1400; assert.equal(api.step(p, 1.2), false);
    p.x = 1401; assert.equal(api.step(p, 1.3), true); assert.equal(p.x, 1400);
    p.x = 884; assert.equal(api.step(p, 2), false);
    p.x = 889; assert.equal(api.step(p, 2.1), true); assert.ok(Math.abs(p.x - 888) < 1e-9); }
});

test('bản đồ không dẫn đường ra vùng chưa dựng trên iOS', () => {
  const map = read('js/map2/index.js');
  assert.match(map, /import \{ groundHeightNoDeck, BUILD_RADIUS, BUILD_RADIUS_REDUCED \} from '\.\.\/world\.js';/);
  assert.match(map, /if\(BUILD_RADIUS_REDUCED&&!cityGuide&&Math\.hypot\(p\.x,p\.z\)>BUILD_RADIUS-14\)\{toast\(local\('🚧 Khu này chưa mở trên máy iOS'/);
});
