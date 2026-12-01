// Loạt hotfix 18/11/2026 (nhánh hotfix/rel2-live) sửa vài tệp đang bị GHIM TỪNG BYTE ở test khác. Mỗi ghim được ghim
// lại theo byte mới phải chứng minh nguồn gốc ở đây: byte hiện tại = byte đã duyệt trước đó (hash cũ `approved`) + ĐÚNG
// các khối hotfix đã soát (mỗi khối có mặt đúng một lần). Sửa thêm bất cứ byte nào khác trong tệp ⇒ đỏ ở đây và ở test
// giữ ghim; muốn đổi tiếp phải thêm khối đã soát vào `undo` trong CÙNG commit ghim lại.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const sha = text => createHash('sha256').update(text).digest('hex');
const lines = (...rows) => rows.map(row => row + '\n').join('');

const REPINS = [
  {
    // SENS1 (tests/sensitive_sites.test.mjs) + RGCLEAN3b protection pins + ENTRY1OR/CIFIX116 replays read this pin.
    file: 'js/citygen.js', hotfix: 'HOTFIX J 47cd9b055 (iOS: facade photo overlay off by default)',
    approved: 'cf3df0351cb7ea174db97d9226884f404a2ff9635fd0e1ce51c0a9aacd1beea5',   // GFX2FIXaFUFU 853de176c
    pin: () => JSON.parse(read('tests/fixtures/SENS1_preservation.json')).files['js/citygen.js'],
    undo: [
      // NQFENCE1 item 3: exact intersection before the existing 20% claim rule.
      ["import { lotFootprintBlocked } from './lot_clearance.js'; // NQFENCE1: exact lot exclusion.\n", ''],
      ["    if (lotFootprintBlocked(pts)) { D.dead[b] = 1; st.deadClaim++; continue; } // NQFENCE1: even a narrow intrusion blocks N1.\n", ''],
      [
      lines(
        '  // HOTFIX J (18/11): iOS mặc định không phủ ảnh mặt tiền thật lên atlas (bớt ~200 MB đỉnh WebKit); ?facadeImages=on bật lại.',
        "  const _nav=globalThis.navigator, _IOS=!!_nav&&(/iP(?:hone|ad|od)/i.test(_nav.userAgent||'')||(_nav.maxTouchPoints>1&&/Macintosh/.test(_nav.userAgent||'')));   // = device.js IS_IOS (không thêm import: test thay dòng import)",
        "  const _fi = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('facadeImages');",
        "  const imagesEnabled = typeof location === 'undefined' || (_IOS ? _fi === 'on' : _fi !== 'off');",
      ),
      lines("  const imagesEnabled = typeof location === 'undefined' || new URLSearchParams(location.search).get('facadeImages') !== 'off';"),
    ]],
  },
  {
    // RGCLEAN3j DISPATCH_UNCHANGED (replayed by CIFIX103) pins the shared landmark kit.
    file: 'js/lm/kit.js', hotfix: 'HFF 07e2d56af (NQ upper-floor camera: terrace ceiling + camera-only walls)',
    approved: '4fe5734e7ef86347da7fa0a0c3b6588c83021119b5a732848eec540cef2e50a3',   // RGCLEAN3j dispatch bytes
    pin: () => read('tests/pages/rgclean3j_slice.test.mjs').match(/^  "js\/lm\/kit\.js": "([0-9a-f]{64})",$/m)?.[1],
    undo: [
      // FLAGGAME (owner 19/11): optional shaft/cloth dimensions, old defaults preserved.
      [lines(
        '// FLAGGAME: opt-in dimensions; all other landmarks retain their original pole/cloth.',
        'export function flagpole(B, x, z, y0, h, { flag = true, w = 1.5, clothHeight = w * 0.66, shaftScale = 1 } = {}) {',
      ), lines('export function flagpole(B, x, z, y0, h, { flag = true, w = 1.5 } = {}) {')],
      ['B.cyl(x, z, y0, y0 + h, 0.06 * shaftScale, 0.045 * shaftScale, 6);', 'B.cyl(x, z, y0, y0 + h, 0.06, 0.045, 6);'],
      ['y2 = y1 - clothHeight;', 'y2 = y1 - w * 0.66;'],
      [lines(
        '  // HFF: optional camera ceiling (underside above this floor), absolute like rows.',
        '  if(Number.isFinite(t.ceiling))t.ceiling+=frame.y0+(f.y0||0);',
        '  // HFF: optional camera-only walls {ring,y0,y1} (no player collision).',
        '  if(t.walls)t.walls=terraceWalls(t.walls,frame,f.y0||0);',
      ), ''],
      [lines(
        '// Local camera-only walls -> world plan data (same mapping as terrace rings/rows).',
        'export function terraceWalls(walls,frame,dy=0) {',
        '  const c=Math.cos(frame.th),s=Math.sin(frame.th),y=frame.y0+dy;',
        '  return walls.map(w=>({ring:w.ring.map(([x,z])=>[frame.ox+x*c+z*s,frame.oz-x*s+z*c]),y0:w.y0+y,y1:w.y1+y}));',
        '}',
      ), ''],
    ],
  },
  {
    // Ring A NE/SW live source pins (tests/ring_a_ne, ring_a_sw, cifix83_wlake_integration). The tool now reads the
    // build radius from js/build_radius.js; the number it reads is unchanged, so the committed sector payloads stand.
    file: 'tools/gfx/kit_cost.mjs', hotfix: 'phone-I 5c9df2fa9 (BUILD_RADIUS anchor moved to js/build_radius.js)',
    approved: '5e902010b886a52e36df237647a6c9e9bfa5d538b4979df51393fdee044e6e39',   // NE/SW sector.json toolShas before 18/11
    pin: () => {
      const [ne, sw] = ['ne', 'sw'].map(q => JSON.parse(read(`content/cityx/ring_a/${q}/sector.json`)).sources.toolShas['tools/gfx/kit_cost.mjs']);
      assert.equal(ne, sw, 'NE and SW pin the same tool bytes');
      assert.match(read('js/build_radius.js'), /^export const BUILD_RADIUS_FULL = 1600;$/m, 'same radius the old world.js anchor gave');
      return ne;
    },
    undo: [[
      String.raw`fs.readFileSync(new URL('js/build_radius.js',root),'utf8'),match=world.match(/export const BUILD_RADIUS_FULL\s*=`,
      String.raw`fs.readFileSync(new URL('js/world.js',root),'utf8'),match=world.match(/export const BUILD_RADIUS\s*=`,
    ]],
  },
];

for (const row of REPINS) {
  test(`HF1811 re-pin of ${row.file}: approved bytes + exactly the reviewed ${row.hotfix}`, () => {
    let source = read(row.file);
    assert.equal(row.pin(), sha(source), 'the live pin holds the exact current bytes');
    for (const [added, prior] of row.undo) {
      assert.equal(source.split(added).length, 2, 'each reviewed hotfix block occurs exactly once');
      source = source.replace(added, () => prior);
    }
    assert.equal(sha(source), row.approved, 'nothing but the reviewed hotfix blocks differs from the approved bytes');
  });
}
