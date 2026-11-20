import assert from 'node:assert/strict';
import {beforeNQEND1} from './nqend1_oracles.mjs'; // NQEND1: exact budget-row undo before the older provenance.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cvh2Enabled } from '../js/lm/cvh2_flag.js';
import { beforeThcsnq1World } from './thcsnq1_oracles.mjs'; // THCSNQ1 approved live hook

// Undo only the exact CVHFLAG1 registry additions before historical byte pins.
// An unrelated change still reaches the original hash/comparison unchanged.
export function beforeCvhFlagRegistry(source) {
  source=beforeNQEND1(source,'js/lm/registry.js');
  for (const [added, prior] of [
    ["import { cvh2Enabled } from './cvh2_flag.js';\nconst CVH2_ON = cvh2Enabled();\n", ''],
    ['BẢNG ĐĂNG KÝ LMPROC (chỉ import cờ đồng bộ:', 'BẢNG ĐĂNG KÝ LMPROC (KHÔNG import gì:'],
    ["  ...(CVH2_ON ? { viettiep: 'viettiep.js', cvhkhu: 'cvhkhu.js' } : {}),", "  viettiep: 'viettiep.js',\n  cvhkhu: 'cvhkhu.js',"],
    ['  ...(CVH2_ON ? {\n    viettiep: { 3: 9000, 1: 3500, calls: 6 },\n    cvhkhu: { 3: 18000, 1: 6500, calls: 6 },\n  } : {}),',
      '  viettiep: { 3: 9000, 1: 3500, calls: 6 },\n  cvhkhu: { 3: 18000, 1: 6500, calls: 6 },'],
    ["  if (LM_DUMMY_AT && !LM_OPT_IN.includes(LM_DUMMY_AT)\n    && (CVH2_ON || !['viettiep', 'cvhkhu'].includes(LM_DUMMY_AT)))", "  if (LM_DUMMY_AT && !LM_OPT_IN.includes(LM_DUMMY_AT))"],
    // INTEG2 (owner 19/11: campus shell integrity fixes): the one reviewed thptnq budget row,
    // 25000/9000/6 -> 32738/12709/8 (final T1 12559 + 150, T3 32238 + 500; NQFENCE1 inward boundary material + NQWIN2 opening atlas).
    // Undoing exactly this row restores the historical bytes; any other registry edit still fails the pins.
    ["  // INTEG2: owner 19/11 windows per photos (NQWIN2 timing +0.15 ms worst) on top of the campus shell fixes; T1 12559 + 150, T3 32238 + 500, 6 -> 8 calls (inward boundary material, opening atlas).\n  thptnq: { 3: 32738, 1: 12709, calls: 8 },", "  thptnq: { 3: 25000, 1: 9000, calls: 6 },"],
  ]) {
    assert.equal(source.split(added).length, 2, 'one reviewed CVHFLAG1 addition');
    source = source.replace(added, prior);
  }
  return source;
}

// HOTFIX phone-I (18/11/2026, 5c9df2fa9 + 4a3675ec1): js/world.js takes BUILD_RADIUS from js/build_radius.js so
// iOS can use its own build radius. Undo exactly the two reviewed edits (each must occur once) before historical
// byte pins; any other change to world.js still reaches the original hash/comparison unchanged. Off iOS
// pickBuildRadius returns BUILD_RADIUS_FULL = 1600 (tests/phone_i_build_radius.test.mjs), so PC/Android evidence
// captured from the pinned source stays valid.
export function beforePhoneIWorld(source) {
  for (const [added, prior] of [
    ["import { IS_MOBILE, IS_IOS, LITE, TIER } from './device.js';\nimport { BUILD_RADIUS_FULL, pickBuildRadius } from './build_radius.js';\n",
      "import { IS_MOBILE, LITE, TIER } from './device.js';\n"],
    ["// PC/Android: BUILD_RADIUS_FULL = 1600 (giữ nguyên). iOS: BUILD_RADIUS_IOS nhỏ hơn (trần bộ nhớ WebKit — js/build_radius.js).\n"
      + "export const BUILD_RADIUS = pickBuildRadius(IS_IOS, globalThis.location);\n"
      + "export const BUILD_RADIUS_REDUCED = BUILD_RADIUS < BUILD_RADIUS_FULL;   // true = vùng ngoài BUILD_RADIUS chưa mở trên máy này\n",
      "export const BUILD_RADIUS = 1600;\n"],
  ]) {
    assert.equal(source.split(added).length, 2, 'one reviewed phone-I BUILD_RADIUS edit');
    source = source.replace(added, () => prior);
  }
  return source;
}

// The only world additions are the switch, one claim and the two exact
// release-1 bodies. Hash them before restoring the original outside-CVH pin.
// The reviewed phone-I build-radius edits are undone first (see above).
export function beforeCvhFlagWorld(source) {
  source = beforePhoneIWorld(beforeThcsnq1World(source)); // THCSNQ1: preserve the historical pin
  for (const [title, name, end, hash, prior] of [
    ['nguyên nhánh release 1, chỉ gọi khi bản dựng lại OFF.', 'VietTiep',
      '  // ===== BỆNH VIỆN HỮU NGHỊ VIỆT TIỆP',
      'a0bc54b57e3405147cc6d554b09d43383f85219483aeb7cd83261fdb2b755879',
      '  // CVHKHU2: the palace is owned exclusively by js/lm/viettiep.js.\n  // Legacy cream blocks, central disc and their solids are retired even in off.'],
    ['nguyên nhánh release 1, kể cả biển và collider.', 'YouthPalace',
      '  // W2-A: điểm (đĩa r, tâm + 4 điểm vành)',
      'ecf6decb406e883c0f31dda9196bf70b8ae3fea989002347cde3e37e962ad7fd',
      '  // CVHKHU2: youth tower/hall/gate belong to the single procedural hook.\n  // The old box, wrong label and radius-30 collider are permanently retired.'],
  ]) {
    const prefix = `  // CVHFLAG1: ${title}\n  function buildLegacy${name}() {\n`;
    const suffix = `\n  }\n  if (!CVH2_ON) buildLegacy${name}();\n\n`;
    assert.equal(source.split(prefix).length, 2, 'one legacy producer');
    const start = source.indexOf(prefix), stop = source.indexOf(end, start);
    assert.ok(stop > start);
    const added = source.slice(start, stop);
    assert.ok(added.endsWith(suffix), 'legacy producer only called with CVH2 OFF');
    const legacy = added.slice(prefix.length, -suffix.length);
    assert.equal(createHash('sha256').update(legacy).digest('hex'), hash, 'exact release-1 CVH body');
    source = source.slice(0, start) + prior + '\n\n' + source.slice(stop);
  }
  for (const line of ["import { cvh2Enabled } from './lm/cvh2_flag.js';\nconst CVH2_ON = cvh2Enabled();\n",
    "    if (!CVH2_ON) claimBox(947, 800, 30, 27, 0, 'civic', 'cvh_thanhnien');\n"]) {
    assert.equal(source.split(line).length, 2, 'one reviewed CVH switch/claim');
    source = source.replace(line, '');
  }
  return source;
}

export function cvhFlagStripBaseline() {
  const read = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
  const snapshot = read('tools/qa/centralstrip/baseline.json');
  if (!cvh2Enabled()) {
    const off = read('tests/cvhflag1/centralstrip_off.json');
    for (const tier of [1, 3]) Object.assign(snapshot.tiers[tier], off.tiers[tier]);
  }
  return snapshot;
}
