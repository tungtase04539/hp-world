// GFX-N1 (18/11/2026) — chỉnh nhanh "cái nhìn" (ánh sáng/grade, không tài nguyên mới) theo kiểm toán mỹ thuật GFXAUDIT_1811.
// Oracle của các hằng số mới + cổng TIER của bloom KHÔNG đổi + màu sương đường vẽ thẳng (TIER ≤ 1) khớp chân trời.
// Chạy được cả thường lẫn `--import ./tests/net/register.mjs` (chỉ đọc nguồn, không nạp three).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const daynight = read('js/daynight.js'), post = read('js/post.js'), main = read('js/main.js'), device = read('js/device.js');
const nums = (s) => s.split(',').map(Number);
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);

// LIGHT là object literal trong daynight.js; daynight kéo cả mapdata/terrain nên đọc bằng nguồn.
const lightSrc = daynight.slice(daynight.indexOf('export const LIGHT = {'), daynight.indexOf('const SKY_VS'));
const scalar = (name) => { const m = lightSrc.match(new RegExp(`\\b${name}: ([0-9.]+)`)); assert.ok(m, name); return +m[1]; };
const vector = (name) => { const m = lightSrc.match(new RegExp(`\\b${name}: \\[([^\\]]+)\\]`)); assert.ok(m, name); return nums(m[1]); };

test('GFX-N1 day look: deeper shade, bluer sky', () => {
  assert.equal(scalar('hemiScale'), 0.51);   // 18/11 điều phối: 0,46 làm chiều tối (17:30) tối đi 13 % — chủ dự án chê tối ⇒ lấy mức giữa
  assert.equal(scalar('skyViewSat'), 0.62);
  assert.deepEqual(vector('skyGradeHi'), [1.0, 1.06, 1.2]);
  // untouched neighbours: the tweak must not drift the rest of the daylight model
  assert.deepEqual(vector('skyGradeLo'), [0.84, 0.90, 0.97]);
  assert.equal(scalar('skyViewGain'), 1.2); assert.equal(scalar('hemiSat'), 0.25); assert.equal(scalar('hazeDesat'), 0.35);
  assert.equal(scalar('exposure'), 1.0); assert.equal(scalar('maxGain'), 4.0);
});

test('GFX-N1 day sky grade weight follows skyViewSat (no stale 0.55 divisor)', () => {
  // dw = (1 - uSat) / (1 - skyViewSat): with the old literal 0.55 the new 0.62 saturation would apply only 69 % of the grade.
  // The GLSL literal itself stays byte-identical (its fingerprint is a reviewed entry of tools/i18n_js_baseline.json);
  // the divisor is swapped right after the literal and the module throws if the pattern ever stops matching.
  assert.match(daynight, /const SKY_DW_OLD = '\(1\.0 - uSat\) \/ 0\.55,', SKY_DW = `\(1\.0 - uSat\) \/ \$\{\(1 - LIGHT\.skyViewSat\)\.toFixed\(3\)\},`;/);
  const literal = daynight.slice(daynight.indexOf('const SKY_FS = /* glsl */`'), daynight.indexOf('function smooth(a, b, x)'));
  assert.equal(literal.split('float dw = clamp((1.0 - uSat) / 0.55, 0.0, 1.0);').length, 2, 'pattern occurs exactly once in SKY_FS');
  assert.match(literal, /\}`\.replace\(SKY_DW_OLD, SKY_DW\);\nif \(!SKY_FS\.includes\(SKY_DW\)\) throw new Error\(/);
  const divisor = +(1 - scalar('skyViewSat')).toFixed(3);
  assert.equal(divisor, 0.38);
  close((1 - scalar('skyViewSat')) / divisor, 1, 1e-3);   // dw = 1 at full day; with 0.55 it would be 0.69
});

test('GFX-N1 night street light: city ambient x1.5, lamp pools and sign glow', () => {
  const amb = vector('cityAmb'), old = [0.090, 0.072, 0.050];
  assert.deepEqual(amb, [0.135, 0.108, 0.075]);
  for (let i = 0; i < 3; i++) close(amb[i] / old[i], 1.5, 1e-9);
  assert.equal(scalar('poolOpacity'), 0.34);
  assert.equal(scalar('signGlow'), 0.55);
  // night must stay night: street ambient stays far below daylight sky irradiance scale and warm (R > G > B)
  assert.ok(amb[0] > amb[1] && amb[1] > amb[2] && amb[0] < 0.2);
  assert.equal(scalar('cityAmbUp'), 0.7); assert.equal(scalar('cityAmbDown'), 0.8);
  assert.deepEqual(vector('moonAmb'), [0.014, 0.018, 0.030]);
});

test('GFX-N1 grade: sat 1.10, toe 0.004', () => {
  const m = post.match(/export const GRADE = \{ curve: '(\w+)', sat: ([0-9.]+), toe: ([0-9.]+), tint: \[([^\]]+)\] \};/);
  assert.ok(m);
  assert.equal(m[1], 'aces'); assert.equal(+m[2], 1.10); assert.equal(+m[3], 0.004); assert.deepEqual(nums(m[4]), [1, 1, 1]);
});

test('GFX-N1 night bloom values; TIER gating unchanged', () => {
  const lines = main.split('\n');
  const at = lines.findIndex((l) => l.trim() === 'if (bloomPass) {');
  assert.ok(at > 0);
  assert.equal(lines[at + 1].trim(), 'bloomPass.enabled = _bloomOK && sky.night > 0.04;');   // night-only + autoQuality kill switch
  assert.equal(lines[at + 2].trim(), 'bloomPass.strength = sky.night * 0.81;');
  assert.equal(lines[at + 3].trim(), 'bloomPass.threshold = 0.87 / renderer.toneMappingExposure;');
  assert.equal(lines[at + 4].trim(), '}');
  // the pass exists only on the composer path (TIER >= 2, or gfx2 core profiles T3/T2) and starts disabled
  assert.match(device, /export const GFX = \{\n  post: TIER >= 2,/);
  assert.match(main, /const usePost = _gfx\.core \|\| GFX\.post;/);
  const make = lines.findIndex((l) => l.includes('bloomPass = new UnrealBloomPass('));
  assert.equal(lines.filter((l) => l.includes('new UnrealBloomPass(')).length, 1);
  assert.equal(lines[make - 1].trim(), "if (!_gfx.core || ['T3','T2'].includes(_gfx.profile.id)) {");
  assert.equal(lines[make + 1].trim().split(';')[0], 'bloomPass.enabled = false');
  const open = lines.slice(0, make).map((l) => l.trim()).lastIndexOf('if (usePost) {');
  assert.ok(open > 0 && make - open <= 6, 'bloom pass is created inside if (usePost)');
  // TIER 2 keeps half-resolution bloom
  assert.match(main, /if \(bloomPass && TIER < 3\) \{/);
});

// ---- CPU mirror of CustomToneMapping (used for the direct-to-screen fog colour) ----
const cpuSrc = post.slice(post.indexOf('export const ACES_CPU'), post.indexOf("const _STUB = 'vec3 CustomToneMapping"));
assert.ok(cpuSrc.includes('export function toneMapDisplay'));
const gradeLine = post.match(/export const GRADE = .*;/)[0];
const cpu = await import('data:text/javascript,' + encodeURIComponent(`${gradeLine}\n${cpuSrc}`));

// Independent oracle: evaluate three's own GLSL text (column-major mat3) + the GLSL grade formula.
const three = read('lib/three.module.js');
const chunk = JSON.parse(three.match(/var tonemapping_pars_fragment = ("(?:[^"\\]|\\.)*");/)[1]);
const mat = (name) => { const m = chunk.match(new RegExp(`${name} = mat3\\(([\\s\\S]*?)\\);`)); assert.ok(m, name);
  return [...m[1].matchAll(/vec3\(([^)]+)\)/g)].map((c) => nums(c[1])); };   // columns
const IN = mat('ACESInputMat'), OUT = mat('ACESOutputMat');
const fit = chunk.match(/vec3 a = v \* \( v \+ ([0-9.]+) \) - ([0-9.]+);\s*vec3 b = v \* \( ([0-9.]+) \* v \+ ([0-9.]+) \) \+ ([0-9.]+);/).slice(1).map(Number);
const expScale = chunk.match(/vec3 ACESFilmicToneMapping[\s\S]*?color \*= toneMappingExposure \/ ([0-9.]+);/)[1];
const mul = (cols, v) => [0, 1, 2].map((row) => cols[0][row] * v[0] + cols[1][row] * v[1] + cols[2][row] * v[2]);
function oracle(rgb, exposure, G) {
  let c = rgb.map((x) => x * exposure / +expScale);
  c = mul(IN, c).map((v) => (v * (v + fit[0]) - fit[1]) / (v * (fit[2] * v + fit[3]) + fit[4]));
  c = mul(OUT, c).map((v) => Math.min(1, Math.max(0, v)));
  const gl = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  c = c.map((v, i) => Math.max(0, gl + G.sat * (v - gl)) * G.tint[i]);
  return c.map((v) => Math.min(1, Math.max(0, v + G.toe * (1 - v) * Math.exp(-v * 24))));
}

test('toneMapDisplay mirrors three ACES + GRADE (coefficients cross-checked against lib/three.module.js)', () => {
  assert.equal(+expScale, 0.6); close(cpu.ACES_CPU.exposureScale, 1 / 0.6, 1e-12);
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
    assert.equal(cpu.ACES_CPU.input[row][col], IN[col][row]); assert.equal(cpu.ACES_CPU.output[row][col], OUT[col][row]);
  }
  assert.deepEqual(cpu.ACES_CPU.fit, fit);
  // the GLSL grade the renderer compiles uses the same sat/toe formula as the oracle above
  assert.match(post, /\+ \$\{\(\+G\.sat\)\.toFixed\(4\)\} \* \( color - vec3\( gl \) \)/);
  assert.match(post, /\$\{\(\+G\.toe\)\.toFixed\(4\)\} \* \( 1\.0 - color \) \* exp\( - color \* 24\.0 \)/);
  const cases = [
    [[0.770, 0.839, 0.959], 1.173], [[0.800, 0.877, 1.021], 1], [[0.111, 0.070, 0.051], 4], [[0.010, 0.009, 0.010], 4],
    [[0, 0, 0], 1], [[5, 5, 5], 4], [[0.18, 0.18, 0.18], 1], [[0.9, 0.1, 0.05], 2],
  ];
  for (const [rgb, exposure] of cases) {
    const got = cpu.toneMapDisplay(rgb, exposure), want = oracle(rgb, exposure, cpu.GRADE);
    for (let i = 0; i < 3; i++) { close(got[i], want[i], 1e-12); assert.ok(got[i] >= 0 && got[i] <= 1); }
  }
  // sanity anchors: black sits on the toe, overexposed white clips to 1, grey stays grey, brighter in = brighter out
  for (const v of cpu.toneMapDisplay([0, 0, 0], 1)) close(v, cpu.GRADE.toe, 1e-3);
  assert.deepEqual(cpu.toneMapDisplay([50, 50, 50], 4), [1, 1, 1]);
  const grey = cpu.toneMapDisplay([0.18, 0.18, 0.18], 1); close(grey[0], grey[1], 1e-3); close(grey[1], grey[2], 2e-3);
  let prev = -1; for (const e of [0.25, 0.5, 1, 2, 4]) { const y = cpu.toneMapDisplay([0.2, 0.2, 0.2], e)[1]; assert.ok(y > prev); prev = y; }
  // out parameter is reused (no per-frame allocation in updateFog) and may alias the input
  const buf = [0.3, 0.4, 0.5], ref = cpu.toneMapDisplay([0.3, 0.4, 0.5], 1.5);
  assert.equal(cpu.toneMapDisplay(buf, 1.5, buf), buf); assert.deepEqual(buf, ref);
});

test('TIER <= 1 horizon: direct path fog = tone-mapped horizon, composer path stays scene-linear', () => {
  // main.js hands the CPU tone map to daynight only when there is no composer
  assert.match(main, /import \{[^}]*\btoneMapDisplay\b[^}]*\} from '\.\/post\.js';/);
  assert.match(main, /attachSkyRenderer\(renderer, usePost \? null : toneMapDisplay\);/);
  assert.match(daynight, /export function attachSkyRenderer\(r, displayTone = null\) \{ _renderer = r; _displayTone = typeof displayTone === 'function' \? displayTone : null; \}/);
  const fogAt = daynight.indexOf('function updateFog(dt)'); assert.ok(fogAt > 0);
  const fog = daynight.slice(fogAt).split('\n').slice(0, 20).join('\n');
  // the sky dome always blends to the SCENE-LINEAR fog (its shader tone-maps it) …
  assert.match(fog, /skyMat\.uniforms\.uFog\.value\.copy\(_fogLin\);/);
  // … geometry fog gets the display colour on the direct path (three mixes fog after tone mapping there), linear otherwise
  assert.match(fog, /if \(_displayTone && _renderer\) \{ _displayTone\(_fogLin\.toArray\(_fogDisp\), _renderer\.toneMappingExposure, _fogDisp\); scene\.fog\.color\.setRGB\(_fogDisp\[0\], _fogDisp\[1\], _fogDisp\[2\]\); \}\n\s+else scene\.fog\.color\.copy\(_fogLin\);/);
  assert.match(fog, /scene\.background\.copy\(scene\.fog\.color\);/);
  // three r186 really does put fog after tone mapping + colour conversion in the lit material template
  const std = JSON.parse(three.match(/const fragment\$\w+ = ("#define STANDARD(?:[^"\\]|\\.)*");/)[1]);
  assert.ok(std.indexOf('#include <tonemapping_fragment>') < std.indexOf('#include <colorspace_fragment>') && std.indexOf('#include <colorspace_fragment>') < std.indexOf('#include <fog_fragment>'));
  // the day/night horizon colours measured in jobs-out/GFXN1 differ visibly between raw and tone-mapped fog — the seam
  for (const [rgb, exposure] of [[[0.770, 0.839, 0.959], 1.173], [[0.010, 0.009, 0.010], 4]]) {
    const shown = cpu.toneMapDisplay(rgb, exposure);
    assert.ok(Math.max(...shown.map((v, i) => Math.abs(v - rgb[i]))) > 0.01);
  }
});
