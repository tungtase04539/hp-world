// GFX N5 (18/11/2026): đèn đêm địa danh + quầng đèn đường — js/lm/night_glow.js.
// Khoá: ban ngày phát xạ = 0 (ảnh ngày không đổi), ban đêm > 0; TIER 1 rẻ hơn TIER 3; không đụng thuộc tính material.
import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const THREE = await import('three');
const G = await import('../js/lm/night_glow.js');
const src = (rel) => readFileSync(fileURLToPath(new URL('../' + rel, import.meta.url)), 'utf8');

test('đèn hắt: 0 ban ngày, > 0 ban đêm, giảm theo cao độ, mặt úp > tường > mặt ngửa', () => {
  for (const y of [0, 2, 6, 14, 40]) for (const n of [-1, 0, 0.5, 1]) assert.equal(G.placeGlowLevel(0, y, n), 0);
  const base = G.placeGlowLevel(1, 2, 0), mid = G.placeGlowLevel(1, 10, 0), top = G.placeGlowLevel(1, 60, 0);
  assert.ok(base > mid && mid > top && top > 0, `${base} ${mid} ${top}`);
  assert.equal(base, G.PLACE_GLOW.strength);
  assert.ok(Math.abs(top - G.PLACE_GLOW.strength * G.PLACE_GLOW.floor) < 1e-9);
  assert.ok(G.placeGlowLevel(1, 3, -1) > G.placeGlowLevel(1, 3, 0));
  assert.ok(G.placeGlowLevel(1, 3, 0) > G.placeGlowLevel(1, 3, 1) && G.placeGlowLevel(1, 3, 1) > 0);
  assert.ok(G.placeGlowLevel(0.4, 3, 0) < G.placeGlowLevel(1, 3, 0));
  // không loé: albedo trắng × ấm × mức đỉnh vẫn dưới ngưỡng bloom hiển thị 1,06 / 1,18
  assert.ok(G.PLACE_GLOW.strength * G.PLACE_GLOW.soffit * Math.max(...G.PLACE_GLOW.warm) * 0.92 <= 1.06);
});

test('shader: phần cộng nhân uPlaceNight (uniform dùng chung) và hiển thị theo màn hình', () => {
  const lib = THREE.ShaderLib.lambert, night = { value: 0 };
  const shader = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
  assert.equal(G.patchPlaceGlowShader(shader, { uPlaceNight: night }), true);
  assert.equal(shader.uniforms.uPlaceNight, night);
  const term = /vec3 placeLit = diffuseColor\.rgb \* uPlaceWarm \* \( uPlaceGlow\.z \* placeK \* uPlaceNight \);/;
  assert.match(shader.fragmentShader, term);
  assert.match(shader.fragmentShader, /#ifdef HP_UNLIT_K\s+placeLit \*= HP_UNLIT_K;/);
  assert.match(shader.fragmentShader, /totalEmissiveRadiance \+= placeLit;/);
  assert.equal(shader.fragmentShader.split('#include <emissivemap_fragment>').length, 2, 'chunk gốc giữ đúng 1 lần');
  assert.match(shader.vertexShader, /vPlaceGlow = vec4\( placeW\.xyz/);
  assert.match(shader.vertexShader, /#ifdef USE_INSTANCING\s+placeW = instanceMatrix \* placeW;/);
  // không có nguồn nhấp nháy: không uniform thời gian
  assert.doesNotMatch(shader.fragmentShader.split('uniform float uPlaceNight')[1].split('varying vec4 vPlaceGlow')[0], /time/i);
  for (const id of ['phong', 'standard']) {
    const s = { uniforms: {}, vertexShader: THREE.ShaderLib[id].vertexShader, fragmentShader: THREE.ShaderLib[id].fragmentShader };
    assert.equal(G.patchPlaceGlowShader(s, {}), true, id);
  }
  const basic = { uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
  assert.equal(G.patchPlaceGlowShader(basic, {}), false);
  assert.equal(basic.fragmentShader, THREE.ShaderLib.basic.fragmentShader);
});

test('applyPlaceGlow: tại chỗ, idempotent, giữ hook cũ + thuộc tính material', () => {
  const night = { value: 0 };
  const m = new THREE.MeshLambertMaterial({ color: 0xefd9a0, emissive: 0x4d3f2c, emissiveIntensity: 0 });
  let prior = 0; m.onBeforeCompile = () => { prior++; }; m.customProgramCacheKey = () => 'old-key';
  const before = { color: m.color.getHex(), emissive: m.emissive.getHex(), emissiveIntensity: m.emissiveIntensity, version: m.version };
  assert.equal(G.applyPlaceGlow(m, night), m);
  const hook = m.onBeforeCompile; G.applyPlaceGlow(m, night);
  assert.equal(m.onBeforeCompile, hook, 'gọi lần 2 không nối thêm');
  assert.equal(m.customProgramCacheKey(), 'old-key|' + G.PLACE_GLOW_KEY);
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  m.onBeforeCompile(shader, null);
  assert.equal(prior, 1);
  assert.equal(shader.uniforms.uPlaceNight, night, 'cùng object NIGHT_U ⇒ ngày = 0');
  assert.deepEqual([m.color.getHex(), m.emissive.getHex(), m.emissiveIntensity], [before.color, before.emissive, before.emissiveIntensity]);
  assert.ok(m.version > before.version, 'needsUpdate ⇒ biên dịch lại 1 lần');
  const u = shader.uniforms.uPlaceGlow.value;
  assert.deepEqual([u.x, u.z, u.w], [G.PLACE_GLOW.base, G.PLACE_GLOW.strength, G.PLACE_GLOW.floor]);
  // khoá mặc định (hook cũ .toString()) phải phân biệt 2 hook cũ khác nhau, và trùng nhau khi không có hook riêng
  const k = (hook) => { const x = new THREE.MeshLambertMaterial(); if (hook) x.onBeforeCompile = hook; return G.applyPlaceGlow(x, night).customProgramCacheKey(); };
  assert.notEqual(k((sh) => { sh.a = 1; }), k((sh) => { sh.b = 2; }));
  assert.equal(k(), k());
  for (const other of [new THREE.MeshBasicMaterial(), new THREE.MeshPhongMaterial()]) { G.applyPlaceGlow(other, night); assert.equal(other.userData.placeGlow, undefined, other.type); }
});

test('chọn mesh: địa danh có, chân dung/băng rôn/biển/kính/cây và mesh phố không', () => {
  const mk = (name, mat = 'lm_stucco', extra = {}) => { const o = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial(extra)); o.name = name; o.material.name = mat; return o; };
  for (const n of ['lmp_nhahat_stucco', 'lmp_thptnq_tileFR', 'lmp_school_massing', 'lm_market', 'lm_ubnd', 'centralstrip_stucco', 'lmp_hoanbien_hoanbien_granite'])
    assert.equal(G.wantsPlaceGlow(mk(n)), true, n);
  for (const n of ['lmp_nhahat_nh_portrait', 'lmp_nhahat_nh_banners', 'lmp_thptnq_sign_thptnq', 'lmp_nhahat_glass', 'lmp_lechan_hedge', 'lmp_school_flag_cloth',
    'lmp_svd_lachtray_stadium_lamps', 'lm_opera_square_paving', 'mrgm1_0,0', 'fab_main_0,0', 'roads_0,0', 'opera_displays', 'lmp_hoanbien_hoanbien_vegetation'])
    assert.equal(G.wantsPlaceGlow(mk(n)), false, n);
  assert.equal(G.wantsPlaceGlow(mk('lmp_nhahat_stucco', 'lm_nhahat_portrait')), false, 'tên material cũng được xét');
  assert.equal(G.wantsPlaceGlow(mk('lmp_x_fade', 'lm_stucco', { transparent: true })), false);
});

test('installPlaceGlow: vật liệu dùng chung với phố được nhân bản, địa danh trễ được quét khi lmProc đổi', () => {
  const scene = new THREE.Scene(), night = { value: 0 }, world = { facadeMats: [], lmProc: { built: {}, pending: 1 } };
  const sharedMat = new THREE.MeshLambertMaterial(), own = new THREE.MeshLambertMaterial();
  const add = (name, mat) => { const o = new THREE.Mesh(new THREE.BufferGeometry(), mat); o.name = name; scene.add(o); return o; };
  world.facadeMats.push(sharedMat);
  const street = add('mrgm1_0,0', sharedMat), block = add('lm_ubnd', sharedMat), opera = add('lmp_nhahat_stucco', own);
  const glow = G.installPlaceGlow({ scene, world, nightU: night });
  assert.equal(street.material, sharedMat); assert.equal(sharedMat.userData.placeGlow, undefined, 'mesh phố không bị bật');
  assert.notEqual(block.material, sharedMat); assert.ok(block.material.userData.placeGlow);
  assert.ok(world.facadeMats.includes(block.material), 'bản sao vẫn theo emissiveIntensity của daynight');
  assert.equal(opera.material, own); assert.ok(own.userData.placeGlow);
  assert.deepEqual([glow.patched, glow.cloned], [2, 1]);
  glow.poll();   // đồng bộ trạng thái lmProc hiện tại
  const lateMat = new THREE.MeshLambertMaterial(), late = add('lmp_ga_stucco', lateMat);
  glow.poll(); assert.equal(lateMat.userData.placeGlow, undefined, 'lmProc chưa đổi ⇒ không quét lại (rẻ mỗi khung)');
  world.lmProc.built.ga = {}; world.lmProc.pending = 0; glow.poll();
  assert.ok(late.material.userData.placeGlow); assert.equal(glow.patched, 3);
  glow.poll(); assert.equal(glow.patched, 3);
});

const lists = {
  cobraI: [{ x: 0, z: 0, y: 2.2, rx: 1, rz: 0 }, { x: 40, z: 0, y: 2.2, rx: 0, rz: 1 }],
  poleLampI: [{ x: 10, z: 5, y: 2.2, S: { nx: 0, nz: -1 } }], ornI: [{ x: -5, z: 9, y: 2.2 }],
};
const sample = (tier) => G.collectPlaceBulbs({ tier, lmFit: { opera: { cx: 0.3, cz: 15.5, th: 0 } }, ground: () => 2, lists, handHeads: [{ x: 3, y: 6, z: 3 }],
  bridgeWays: [{ kind: 'span', w: 10, pts: [[0, -900, 8], [0, -1000, 16], [0, -1250, 16]] }], bridgeArch: { z0: -1018, z1: -1200, h: 40 },
  kiosk: { x: -1110, z: 275.8, yaw: 0, width: 3, depth: 2, height: 2.6, counter: { x: -1110, z: 277.25 }, hoarding: [[-1122.4, 274.5], [-1089.5, 274.9]] }, radius: 1600 });

test('điểm sáng: TIER 1 thưa hơn, quầng đèn đường đủ mỗi đèn, dữ liệu hợp lệ', () => {
  const t3 = sample(3), t1 = sample(1);
  for (const d of [t3, t1]) {
    assert.equal(d.position.length, d.n * 3); assert.equal(d.color.length, d.n * 3); assert.equal(d.size.length, d.n);
    assert.ok(d.position.every(Number.isFinite)); assert.ok(d.size.every((s) => s > 0.2 && s <= 3.2));
    assert.deepEqual([d.counts.lampCobra, d.counts.lampPole, d.counts.lampOrnate, d.counts.lampHand], [2, 1, 1, 1]);
    for (const k of ['opera', 'nq_gate', 'nq_yard', 'market', 'bridge', 'arch', 'lampBridge']) assert.ok(d.counts[k] > 0, k);
  }
  assert.ok(t1.n < t3.n * 0.62, `TIER 1 ${t1.n} vs TIER 3 ${t3.n}`);
  assert.ok(t3.n < 2600, 'một Points nhỏ: ' + t3.n);
  // đầu đèn cobra: vươn 2,17 m theo (rx, rz), cao 9,18 m trên chân cột
  const i = t3.n - 5;   // 4 quầng props + 1 dựng tay ở cuối
  assert.deepEqual([...t3.position.slice(i * 3, i * 3 + 3)].map((v) => +v.toFixed(2)), [2.17, 11.38, 0]);
  // màu ấm: R ≥ G ≥ B với mọi bóng trừ đèn LED lạnh (không dùng ở đây)
  for (let k = 0; k < t3.n; k++) assert.ok(t3.color[k * 3] >= t3.color[k * 3 + 1] && t3.color[k * 3 + 1] >= t3.color[k * 3 + 2]);
  // địa danh không dựng (lmproc=off / only:) ⇒ không dây đèn lơ lửng
  const none = G.collectPlaceBulbs({ tier: 3, lmFit: { opera: { cx: 0, cz: 0, th: 0 } }, built: {}, kiosk: { x: 0, z: 0, width: 3, depth: 2, height: 2.6 } });
  assert.equal(none.n, 0);
});

test('Points: 1 mesh, chỉ hiện ban đêm, cộng sáng không ghi depth, không texture', () => {
  const scene = new THREE.Scene(), night = { value: 0 };
  const lights = G.createPlaceLights({ scene, nightU: night, tier: 1, data: sample(1) });
  assert.equal(scene.children.length, 1); assert.ok(lights.mesh.isPoints);
  assert.equal(lights.mesh.visible, false);
  lights.update(0); assert.equal(lights.mesh.visible, false, 'ban ngày: 0 draw call');
  lights.update(1); assert.equal(lights.mesh.visible, true);
  const m = lights.mesh.material;
  assert.equal(m.uniforms.uNight, night); assert.equal(m.blending, THREE.AdditiveBlending); assert.equal(m.depthWrite, false);
  assert.ok(Object.values(m.uniforms).every((u) => !(u.value && u.value.isTexture)));
  assert.match(G.BULB_VS, /vBulb = vec4\( aColor, uNight \* fade \* k \* k \);/);
  assert.doesNotMatch(G.BULB_VS + G.BULB_FS, /uTime|sin\(/, 'không nhấp nháy');
  assert.ok(m.uniforms.uMaxPx.value < G.createPlaceLights({ scene: new THREE.Scene(), nightU: night, tier: 3, data: sample(3) }).mesh.material.uniforms.uMaxPx.value);
  assert.ok(m.uniforms.uSmall.value > 1, 'TIER 1: bóng dây đèn to hơn, không thêm điểm');
  assert.equal(G.createPlaceLights({ scene, nightU: night, data: { n: 0 } }), null);
});

test('vũng sáng chân địa danh: lùi ra ngoài vòng va chạm, giới hạn mỗi nơi', () => {
  const ring = [[0, 0], [30, 0], [30, 20], [0, 20]];
  const pools = G.placePools([{ key: 'opera', ring, h: 14 }, { key: 'low', ring, h: 1 }, { key: 'far', ring: ring.map(([x, z]) => [x + 5000, z]), h: 9 }], { perPlace: 3, radius: 1600 });
  assert.equal(pools.length, 3);
  for (const p of pools) { assert.ok(p.x < 0 || p.x > 30 || p.z < 0 || p.z > 20, 'ngoài vòng'); assert.ok(p.s >= 11 && p.s <= 20); }
  // 2 khối kề nhau cùng địa danh: không đặt vũng trong khe/sân giữa; khu thường (general_/school_) không có vũng
  const twin = G.placePools([{ key: 'ga', ring, h: 10 }, { key: 'ga', ring: ring.map(([x, z]) => [x + 32, z]), h: 10 }]);
  assert.ok(twin.length >= 4 && twin.length <= 6);
  assert.ok(twin.every((p) => !(p.x > 30 && p.x < 32)), 'không rơi vào khe 2 m giữa 2 khối');
  assert.equal(G.placePools([{ key: 'general_I036', ring, h: 9 }, { key: 'school_w1', ring, h: 9 }]).length, 0);
});

test('viền đèn mái chỉ cho địa danh đã soi; trường thường sáng dịu hơn địa danh biểu tượng', () => {
  const ring = [[0, 0], [30, 0], [30, 20], [0, 20]], masses = [{ key: 'nhnn', ring, h: 12 }, { key: 'cathedral', ring, h: 18 }, { key: 'school_w1', ring, h: 12 }, { key: 'postoffice', ring, h: 3 }];
  const t3 = G.collectPlaceBulbs({ tier: 3, lmMasses: masses, built: {} }), t1 = G.collectPlaceBulbs({ tier: 1, lmMasses: masses, built: {} });
  assert.equal(t3.n, t3.counts.outline); assert.ok(t3.counts.outline > 100 && t3.counts.outline < 140, String(t3.counts.outline));
  assert.ok(t1.counts.outline < t3.counts.outline * 0.6);
  for (let i = 0; i < t3.n; i++) assert.equal(+t3.position[i * 3 + 1].toFixed(2), 14.2);   // nền 2 + h 12 + 0,2 — chỉ vòng NHNN
  assert.ok(!G.OUTLINE_KEYS.includes('cathedral'), 'khối mái dốc: vòng đèn sẽ lơ lửng');
  assert.deepEqual(G.placeGlowOptions('lmp_nhahat_stucco'), {});
  assert.ok(G.placeGlowOptions('lmp_school_massing').strength < G.PLACE_GLOW.strength);
  assert.ok(G.placeGlowOptions('lm_thcsnq').strength < G.PLACE_GLOW.strength);
  assert.deepEqual(G.placeGlowOptions('lmp_thptnq_stucco'), {}, 'THPT Ngô Quyền (20/11) sáng đủ');
});

test('daynight nối đúng 1 chỗ; props: phố r gần như mọi cột có đèn, vũng đèn theo cùng núm', () => {
  const d = src('js/daynight.js'), p = src('js/props.js');
  assert.match(d, /installPlaceNight\(\{ scene, world, nightU: NIGHT_U, tier: TIER/);
  assert.match(d, /placeNight\.update\(glow\);/);
  assert.match(d, /buildLampPools\(scene, world, placePools\(world\.lmMasses/);
  assert.match(d, /sharedMats\.lampGlow\.userData\.poolOpacity = LIGHT\.poolOpacity;/);
  assert.match(p, /export const POLE_LAMP_SHARE = Object\.freeze\(\{ t: 0\.65, r: 0\.92 \}\);/);
  assert.match(p, /hash3\(x, z, 16\) < \(r\.c === 'r' \? POLE_LAMP_SHARE\.r : POLE_LAMP_SHARE\.t\)/);
  assert.match(p, /\(glow\.userData\.poolOpacity \?\? 0\.2\)/);
  // dist build từ chối 2 từ thiết bị trong js/css
  assert.doesNotMatch(src('js/lm/night_glow.js'), /iPhone|iPad/);
});
