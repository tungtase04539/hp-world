// GATESIGN1 (19/11/2026) — biển tên THPT Ngô Quyền phải đọc TRƯỚC băng rôn tri ân 20/11 ở cổng chính (G1) và cổng phụ (G2).
// Khoá: tương phản canvas ≥ 7:1, phần tự sáng ngày/đêm nối cho CẢ HAI biển (dải UV đúng ô atlas), worker/fallback cùng
// đường (hook theo tên material sau MaterialLoader), chữ trên biển giữ nguyên nguyên văn.
import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const THREE = await import('three');
const G = await import('../js/lm/night_glow.js');
const D = await import('../js/lm/thptnq_detail.js');
const src = (rel) => readFileSync(fileURLToPath(new URL('../' + rel, import.meta.url)), 'utf8');
const lum = (hex) => hex.match(/[a-f\d]{2}/gi).map((x) => { const c = parseInt(x, 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; })
  .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

function recorder() {
  const ops = [];
  const g = new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'measureText') return (s) => ({ width: String(s).length * 14, actualBoundingBoxAscent: 20, actualBoundingBoxDescent: 5, actualBoundingBoxRight: String(s).length * 14 });
      return (...args) => ops.push({ method: k, args, fill: t.fillStyle, stroke: t.strokeStyle });
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  return { g, ops };
}

test('canvas: nền ngà, chữ đậm — tương phản ≥ 7:1 cho cả 3 dòng biển chính và biển cổng phụ', () => {
  const ink = D.GATE_SIGN_INK;
  assert.ok(ink, 'GATE_SIGN_INK exported');
  assert.ok(lum(ink.field) > 0.8, 'ivory field, not the old dull #d6cfb2');
  for (const k of ['teal', 'name', 'sideFrame', 'sideTop']) assert.ok(contrast(ink.field, ink[k]) >= 7, `${k} ${contrast(ink.field, ink[k]).toFixed(2)}`);
  for (const W of [512, 1024]) {
    const { g, ops } = recorder(); D.paintGateName(g, W, W / 4);
    const field = ops.find((o) => o.method === 'fillRect');
    assert.equal(field.fill, ink.field);
    assert.deepEqual(field.args, [0, 0, W, W / 4]);
    const inks = new Set(ops.filter((o) => o.method === 'fillText').map((o) => o.fill));
    for (const c of inks) assert.ok(contrast(ink.field, c) >= 7, c);
  }
  const { g, ops } = recorder(); D.paintDetailAtlas(g, 1024);
  const [x, y] = D.DETAIL_CELLS.name.map((v) => v * 1024);
  const at = ops.findIndex((o) => o.method === 'translate' && o.args[0] === x && o.args[1] === y);
  assert.ok(at >= 0);
  const end = ops.findIndex((o, i) => i > at && o.method === 'restore'), cell = ops.slice(at, end);
  assert.equal(cell.find((o) => o.method === 'fillRect').fill, ink.field, 'side-gate board uses the same ivory');
  for (const o of cell.filter((o) => o.method === 'fillText')) assert.ok(contrast(ink.field, o.fill) >= 7, o.fill);
});

test('nguyên văn biển không đổi (UiText đã duyệt)', () => {
  const S = JSON.parse(src('content/lm/thptnq_signs.json'));
  assert.equal(S.gateTop.vi, 'TRƯỜNG TRUNG HỌC PHỔ THÔNG');
  assert.equal(S.gateName.vi, 'NGÔ QUYỀN');
  assert.equal(S.gateAddress.vi, 'ĐC: SỐ 2 - MÊ LINH - LÊ CHÂN - HP');
  assert.equal(S.name.vi, 'TRƯỜNG TRUNG HỌC PHỔ THÔNG NGÔ QUYỀN');
  const { g, ops } = recorder(); D.paintGateName(g, 1024, 256);
  assert.equal(ops.filter((o) => o.method === 'fillText').map((o) => o.args[0]).join('|'), 'TRƯỜNG TRUNG HỌC PHỔ THÔNG|NGÔ QUYỀ|N|ĐC: SỐ 2 - MÊ LINH - LÊ CHÂN - HP');
  assert.doesNotMatch(src('js/lm/thptnq_detail.js') + src('js/lm/night_glow.js'), /<text|<tspan/, 'canvas text only');
});

test('dải UV tự sáng khớp đúng ô atlas của biển G1 (trang 0) và biển G2 (DETAIL_CELLS.name)', () => {
  const S = G.GATE_SIGN;
  assert.equal(S.material, 'lm_sign_thptnq');
  assert.ok(src('js/lm/thptnq.js').includes("m.name = 'lm_sign_thptnq'"), 'atlas keeps the name the hook keys on');
  // G1 board quad (thptnq_campus.js) samples v ∈ [11/12, 1]; the gate card below starts at the same line.
  assert.ok(src('js/lm/thptnq_campus.js').includes('[[1,11/12],[0,11/12],[0,1],[1,1]]'));
  assert.ok(S.main[0] <= 11 / 12 && S.main[0] > 11 / 12 - 0.004);
  const [x, y, w, h] = D.DETAIL_CELLS.name;
  const v0 = 1 - (y + h) / 3, v1 = 1 - y / 3;
  assert.ok(S.side[0] <= x && S.side[1] >= x + w && S.side[2] <= v0 && S.side[3] >= v1, 'covers the G2 name cell');
  for (const [k, c] of Object.entries(D.DETAIL_CELLS)) {
    if (k === 'name') continue;
    const cv0 = 1 - (c[1] + c[3]) / 3, cv1 = 1 - c[1] / 3;
    const overlapV = Math.min(cv1, S.side[3]) - Math.max(cv0, S.side[2]), overlapU = Math.min(c[0] + c[2], S.side[1]) - Math.max(c[0], S.side[0]);
    assert.ok(overlapV <= 0 || overlapU <= 0, `${k} must not self-light`);
  }
});

test('ánh sáng: ngày > 0 (giữ giá trị trong bóng mái), đêm > 0, không quá mức loé', () => {
  assert.ok(G.gateSignLevel(0) > 0.2 && G.gateSignLevel(0) <= 0.6);
  assert.ok(G.gateSignLevel(1) > 0.15 && G.gateSignLevel(1) <= 0.6);
  // ivory field × level × HP_UNLIT_K(≈1,18) stays well under display white before tone mapping
  assert.ok(lum(D.GATE_SIGN_INK.field) * Math.max(G.gateSignLevel(0), G.gateSignLevel(1)) * 1.18 < 0.6);
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  assert.equal(G.patchGateSignShader(shader, { uGateNight: { value: 0 } }), true);
  assert.match(shader.fragmentShader, /uniform float uGateNight;/);
  assert.match(shader.fragmentShader, /totalEmissiveRadiance \+= gsLit;/);
  assert.match(shader.fragmentShader, /HP_UNLIT_K/);
  assert.equal((shader.fragmentShader.match(/uniform float uGateNight;/g) || []).length, 1);
});

test('worker + fallback: material sau MaterialLoader (worker) và material gốc (fallback) đều được nối, cả khi đang mờ dần', () => {
  const night = { value: 0 };
  const fallback = new THREE.MeshLambertMaterial({ map: new THREE.Texture() }); fallback.name = 'lm_sign_thptnq';
  const json = fallback.toJSON(); const worker = new THREE.MaterialLoader().parse(json);
  assert.equal(worker.name, 'lm_sign_thptnq');
  const scene = new THREE.Scene(), world = { facadeMats: [fallback, worker], lmProc: { built: {}, pending: 1 } };
  const add = (name, mat) => { const o = new THREE.Mesh(new THREE.BufferGeometry(), mat); o.name = name; scene.add(o); return o; };
  add('lmp_thptnq_sign_thptnq', fallback);
  const fading = add('lmp_thptnq_sign_thptnq_near', worker.clone()); fading.userData.lmOriginalMaterial = worker;
  const other = new THREE.MeshLambertMaterial(); other.name = 'lm_stucco'; add('lmp_thptnq_stucco', other);
  const glow = G.installPlaceGlow({ scene, world, nightU: night });
  assert.ok(fallback.userData.gateSign && worker.userData.gateSign, 'both build paths get the self-lit term');
  assert.equal(other.userData.gateSign, undefined);
  assert.equal(fallback.userData.placeGlow, undefined, 'sign is not also flood-lit (would double uniforms)');
  assert.equal(fallback.userData.gateSign.uGateNight, night, 'shares daynight NIGHT_U');
  assert.ok(fallback.customProgramCacheKey().endsWith('|' + G.GATE_SIGN_KEY));
  const n = glow.signs; glow.poll(); world.lmProc.pending = 0; glow.poll(); assert.equal(glow.signs, n, 'idempotent');
  assert.ok(world.facadeMats.includes(fallback), 'night window switch unchanged');
});
