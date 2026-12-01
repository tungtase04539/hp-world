// tests/net/firstload.test.mjs — D2-12 (DOT2_SPEC §D2-12): báo dung lượng tải lần đầu + lớp GPU.
//   node --import ./tests/net/register.mjs --test tests/net/firstload.test.mjs
// Kiểm hàm THUẦN firstLoadText/gpuClass, bảng ASSET_MB SINH và định dạng tệp sinh (tất định, đúng dòng đầu).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { firstLoadText, gpuClass } from '../../js/ui/firstload.js';
import { ASSET_MB } from '../../js/assetsizes.js';
import { assetTotals, renderSizes } from '../../tools/gen_assetsizes.mjs';

// core.autocrlf=true trên Windows: bản checkout có CRLF, còn generator ghi LF → so sánh sau khi chuẩn hoá.
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n?/g, '\n');
const MB_KEYS = ['full', 'lite', 'mobile'];

test('js/assetsizes.js: TỆP SINH TỰ ĐỘNG, đủ ba hồ sơ chất lượng, số nguyên dương', () => {
  const src = read('../../js/assetsizes.js');
  assert.equal(src.split('\n')[0], '// TỆP SINH TỰ ĐỘNG — chạy node tools/gen_assetsizes.mjs');
  assert.match(src, /export const ASSET_MB = \{/);
  assert.deepEqual(Object.keys(ASSET_MB), MB_KEYS);
  for (const k of MB_KEYS) {
    assert.ok(Number.isInteger(ASSET_MB[k]), `ASSET_MB.${k} phải là số nguyên MB`);
    assert.ok(ASSET_MB[k] > 0, `ASSET_MB.${k} phải > 0`);
  }
  assert.ok(ASSET_MB.full >= ASSET_MB.lite, 'bộ full không thể nhỏ hơn bộ lite');
  assert.equal(ASSET_MB.mobile, ASSET_MB.lite, 'hồ sơ mobile lite dùng cùng bộ asset; mobile GPU mạnh có thể dùng full');
});

test('gen_assetsizes: render tất định + đúng dòng đầu (chạy lại cho cùng byte)', () => {
  const a = renderSizes({ full: 120, lite: 20, mobile: 20 });
  const b = renderSizes({ full: 120, lite: 20, mobile: 20 });
  assert.equal(a, b);
  assert.equal(a.split('\n')[0], '// TỆP SINH TỰ ĐỘNG — chạy node tools/gen_assetsizes.mjs');
  assert.match(a, /export const ASSET_MB = \{ full: 120, lite: 20, mobile: 20 \};\n$/);
});

test('gen_assetsizes: tệp js/assetsizes.js đã commit khớp đầu ra generator (chạy lại = cùng byte)', () => {
  let want;
  try { want = renderSizes(assetTotals()); } catch (e) { return; }   // máy chưa có nhánh assets-storage: bỏ qua
  assert.equal(read('../../js/assetsizes.js'), want);
});

test('firstLoadText: đã có trong bộ nhớ đệm → null; chưa có → {mb, wifi} theo chất lượng', () => {
  assert.equal(firstLoadText('full', true, null), null);
  assert.equal(firstLoadText('lite', true, { type: 'cellular' }), null);
  assert.deepEqual(firstLoadText('full', false, null), { mb: ASSET_MB.full, wifi: false });
  assert.deepEqual(firstLoadText('lite', false, undefined), { mb: ASSET_MB.lite, wifi: false });
  assert.deepEqual(firstLoadText('mobile', false, {}), { mb: ASSET_MB.mobile, wifi: false });
  // conn lạ (chuỗi/số) không ném
  assert.deepEqual(firstLoadText('lite', false, 'cellular'), { mb: ASSET_MB.lite, wifi: false });
  // chất lượng không có trong bảng → không báo con số sai
  assert.equal(firstLoadText('auto', false, null), null);
  assert.equal(firstLoadText('', false, null), null);
  assert.equal(firstLoadText(undefined, false, null), null);
});

test('firstLoadText: nên dùng Wi-Fi — mạng di động, tiết kiệm dữ liệu, 2g/3g (không phải 4g/wifi)', () => {
  const wifi = (conn) => firstLoadText('lite', false, conn).wifi;
  assert.equal(wifi({ type: 'cellular' }), true);
  assert.equal(wifi({ saveData: true }), true);
  assert.equal(wifi({ effectiveType: '2g' }), true);
  assert.equal(wifi({ effectiveType: '3g' }), true);
  assert.equal(wifi({ effectiveType: '4g' }), false);
  assert.equal(wifi({ type: 'wifi', effectiveType: '4g', saveData: false }), false);
  assert.equal(wifi({ saveData: false }), false);
});

test('gpuClass: igpu / dgpu / mobile / unknown theo chuỗi renderer', () => {
  assert.equal(gpuClass('AMD Radeon(TM) 890M Graphics'), 'igpu');
  assert.equal(gpuClass('AMD Radeon(TM) Graphics'), 'igpu');
  assert.equal(gpuClass('Intel(R) Iris(R) Xe Graphics'), 'igpu');
  assert.equal(gpuClass('Intel(R) UHD Graphics 630'), 'igpu');
  assert.equal(gpuClass('NVIDIA GeForce RTX 4060'), 'dgpu');
  assert.equal(gpuClass('NVIDIA GeForce GTX 1660'), 'dgpu');
  assert.equal(gpuClass('AMD Radeon RX 7600'), 'dgpu');
  assert.equal(gpuClass('Adreno (TM) 640'), 'mobile');
  assert.equal(gpuClass('Mali-G78 MP14'), 'mobile');
  assert.equal(gpuClass('Apple GPU'), 'mobile');
  assert.equal(gpuClass('PowerVR Rogue GE8320'), 'mobile');
  assert.equal(gpuClass('SwiftShader Device'), 'unknown');
  assert.equal(gpuClass(''), 'unknown');
  assert.equal(gpuClass(null), 'unknown');
  assert.equal(gpuClass(undefined), 'unknown');
});

test('js/boot.js: mẹo đổi mỗi 6 s, chỉ đọc tip1..tip20; js/net/telemetry_boot.js nạp được', async () => {
  // KHÔNG import js/boot.js trong node: nó tạo MessageChannel ở cấp module (giữ tiến trình sống) — chỉ đọc mã nguồn.
  const src = read('../../js/boot.js');
  assert.match(src, /export function createBoot/);
  assert.match(src, /TIP_MS = 6000, TIP_COUNT = 20/);
  assert.match(src, /tf\('tip' \+ \(tipN \+ 1\)\)/);
  const tb = await import('../../js/net/telemetry_boot.js');
  assert.equal(typeof tb.early, 'function');
  assert.equal(typeof tb.init, 'function');
  assert.doesNotThrow(() => tb.early({ net: null }));   // chơi một mình: không có máy chủ — không gửi
});

test('i18n: đủ khoá hiển thị của D2-12 (firstLoadSize/firstLoadWifi/relocated) + 20 mẹo ≤ 90 ký tự', async () => {
  const { VI, EN } = await import('../../js/i18n_dot2.js');
  for (const k of ['firstLoadSize', 'firstLoadWifi', 'relocated']) {
    assert.ok(VI[k] && EN[k], `thiếu chuỗi ${k}`);
  }
  for (let i = 1; i <= 20; i++) {
    const k = 'tip' + i;
    assert.ok(VI[k] && EN[k], `thiếu mẹo ${k}`);
    assert.ok(VI[k].length <= 90, `${k} dài ${VI[k].length} > 90 ký tự`);
    assert.ok(EN[k].length <= 90, `EN ${k} dài ${EN[k].length} > 90 ký tự`);
    assert.doesNotMatch(VI[k] + EN[k], /\{[A-Z]+\}/, `${k} không được có chỗ trống`);
  }
});
