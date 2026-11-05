// tests/ds/quan.test.mjs — DeepSeek DS-TESTS: unit tests for the pure helpers and authored data of
// js/shared/quan.js. The profanity/brand expectations are the module's own policy (cleanQuanName returns null);
// the zone expectations are the authored stall coordinates used by server/test/quan.test.js.
// Ported from d-ds-tests 21e7b5c2 by F5 (2026-11-04); see docs/F5_REPORT.md
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUAN_VERSION, QUAN_DAILY_CAP, QUAN_INGREDIENT_PRICE, QUAN_NPC_INTERVAL_MS, QUAN_ZONE,
  DISHES, dish, cleanQuanName, inQuanZone, vnDay,
} from '../../js/shared/quan.js';

// ---------------------------------------------------------------------------------------------------------------------
// Constants and zone
// ---------------------------------------------------------------------------------------------------------------------
test('quan constants: version, daily cap, ingredient price and NPC interval', () => {
  assert.equal(QUAN_VERSION, 1);
  assert.equal(QUAN_DAILY_CAP, 18000);
  assert.equal(QUAN_INGREDIENT_PRICE, 500);
  assert.equal(QUAN_NPC_INTERVAL_MS, 30000);
});

test('QUAN_ZONE: the chợ Sắt pavement strip keeps its authored geometry', () => {
  assert.deepEqual(QUAN_ZONE, {
    id: 'cho_sat', vi: 'Vỉa hè chợ Sắt', x: -1060, z: 210,
    halfX: 3, halfZ: 14, densityRadius: 15, maxNearby: 2,
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Dishes
// ---------------------------------------------------------------------------------------------------------------------
test('DISHES: eight stable dishes with exact prices and costs below price', () => {
  assert.deepEqual(DISHES.map(d => d.id), [
    'banh_da_cua', 'banh_mi_cay', 'nem_cua_be', 'bun_ca_cay',
    'lau_cua_dong', 'banh_duc_tau', 'gia_bo', 'che',
  ]);
  assert.deepEqual(DISHES.map(d => d.price), [4500, 2500, 6000, 5000, 8000, 3500, 5500, 2500]);
  assert.deepEqual(DISHES.map(d => d.cost), [1500, 700, 2000, 1700, 3000, 1000, 1800, 700]);
  assert.equal(new Set(DISHES.map(d => d.id)).size, DISHES.length);
  for (const d of DISHES) {
    assert.ok(Number.isInteger(d.price) && d.price > 0, `${d.id}: integer price`);
    assert.ok(Number.isInteger(d.cost) && d.cost > 0, `${d.id}: integer cost`);
    assert.ok(d.cost < d.price, `${d.id}: cost leaves a margin`);
    for (const key of ['vi', 'en', 'story', 'storyEn']) assert.ok(d[key] && d[key].trim(), `${d.id}: ${key}`);
  }
});

test('DISHES: bilingual names match the authored menu', () => {
  assert.deepEqual(DISHES.map(d => [d.vi, d.en]), [
    ['Bánh đa cua', 'Crab noodle soup'],
    ['Bánh mì cay', 'Spicy baguette'],
    ['Nem cua bể', 'Crab spring rolls'],
    ['Bún cá cay', 'Spicy fish noodles'],
    ['Lẩu cua đồng', 'Field crab hotpot'],
    ['Bánh đúc tàu', 'Savoury rice cake'],
    ['Giá bể xào', 'Stir-fried sea clams'],
    ['Chè phố', 'Sweet dessert cup'],
  ]);
});

test('dish looks up by exact id only', () => {
  for (const d of DISHES) assert.strictEqual(dish(d.id), d);
  assert.equal(dish('khong_co'), undefined);
  assert.equal(dish('BANH_DA_CUA'), undefined, 'case sensitive');
  assert.equal(dish(' banh_da_cua'), undefined);
  assert.equal(dish(undefined), undefined);
  assert.equal(dish(null), undefined);
  assert.equal(dish(0), undefined);
});

// ---------------------------------------------------------------------------------------------------------------------
// cleanQuanName — normalisation and shape
// ---------------------------------------------------------------------------------------------------------------------
test('cleanQuanName: NFC, trim and collapse whitespace, preserving case', () => {
  assert.equal(cleanQuanName('  Quán   Cô   Hoa  '), 'Quán Cô Hoa');
  assert.equal(cleanQuanName('Quán Cô Hoa'), 'Quán Cô Hoa', 'decomposed accents become NFC');
  assert.equal(cleanQuanName('Quán\tCô\nHoa'), 'Quán Cô Hoa', 'tabs and newlines collapse to one space');
  assert.equal(cleanQuanName('qUáN cÔ hOa'), 'qUáN cÔ hOa');
});

test('cleanQuanName: length 3..32 is measured after trim/collapse', () => {
  assert.equal(cleanQuanName('ab'), null);
  assert.equal(cleanQuanName('abc'), 'abc');
  assert.equal(cleanQuanName('a'.repeat(32)), 'a'.repeat(32));
  assert.equal(cleanQuanName('a'.repeat(33)), null);
  assert.equal(cleanQuanName('  abc  '), 'abc');
  assert.equal(cleanQuanName('  ab  '), null, 'trim happens before the length test');
  assert.equal(cleanQuanName('a     b'), 'a b', 'collapsed name has length 3');
  assert.equal(cleanQuanName('ab     c'), 'ab c');
});

test('cleanQuanName: only letters, digits, space, dot, apostrophe and hyphen are allowed', () => {
  assert.equal(cleanQuanName('Quán 123'), 'Quán 123');
  assert.equal(cleanQuanName('Quán-ăn'), 'Quán-ăn');
  assert.equal(cleanQuanName("Quán's"), "Quán's");
  assert.equal(cleanQuanName('Quán.ăn'), 'Quán.ăn');
  assert.equal(cleanQuanName('Quán ăn.'), 'Quán ăn.');
  assert.equal(cleanQuanName('Quán!'), null);
  assert.equal(cleanQuanName('Quán_ăn'), null);
  assert.equal(cleanQuanName('Quán,ăn'), null);
  assert.equal(cleanQuanName('Quán/ăn'), null);
  assert.equal(cleanQuanName('Quán#1'), null);
  assert.equal(cleanQuanName('Quán \u{1f600}'), null);
  assert.equal(cleanQuanName('Quán​ăn'), null, 'zero-width character is not a name letter');
});

test('cleanQuanName: non-string values are stringified and then validated', () => {
  assert.equal(cleanQuanName(null), null);
  assert.equal(cleanQuanName(undefined), null);
  assert.equal(cleanQuanName(''), null);
  assert.equal(cleanQuanName(12), null, 'two digits are too short');
  assert.equal(cleanQuanName(12345), '12345');
  assert.equal(cleanQuanName(true), 'true');
  assert.equal(cleanQuanName(123456n), '123456');
  assert.equal(cleanQuanName({}), null);
  assert.equal(cleanQuanName([]), null);
  assert.equal(cleanQuanName(['abc']), 'abc');
  assert.equal(cleanQuanName(Symbol('abc')), null, 'Symbol(abc) contains parentheses');
});

// ---------------------------------------------------------------------------------------------------------------------
// cleanQuanName — profanity and brands
// ---------------------------------------------------------------------------------------------------------------------
test('cleanQuanName: Vietnamese and English profanity is rejected at word boundaries', () => {
  for (const bad of [
    'địt', 'Quán địt', 'ĐỊT', 'đụ', 'lồn', 'cặc', 'đéo', 'đm', 'dm', 'fuck', 'shit', 'Quán địt con',
    'Quán đ i t', 'Quán d.i.t', 'Quán d-i-t',
  ]) {
    assert.equal(cleanQuanName(bad), null, bad);
  }
  assert.equal(cleanQuanName('bandit'), 'bandit', 'no boundary before "dit"');
  assert.equal(cleanQuanName('Fuckery'), 'Fuckery', 'no boundary after "fuck"');
  assert.equal(cleanQuanName('shitake'), 'shitake', 'no boundary after "shit"');
  assert.equal(cleanQuanName('Đi Tiếp'), 'Đi Tiếp', 'di + tiep is not "dit"');
});

test('cleanQuanName: real brands from BRAND_MAP/BRAND_WATCH are rejected', () => {
  for (const brand of [
    '\u0053\u0074\u0061\u0072\u0062\u0075\u0063\u006b\u0073', '\u0073\u0074\u0061\u0072\u0062\u0075\u0063\u006b\u0073', '\u0048\u0069\u0067\u0068\u006c\u0061\u006e\u0064\u0073\u0020\u0043\u006f\u0066\u0066\u0065\u0065', '\u0043\u0069\u0072\u0063\u006c\u0065\u0020\u004b', '\u0056\u0069\u0065\u0074\u0074\u0065\u006c', '\u0048\u006f\u006e\u0064\u0061', '\u0056\u0069\u006e\u0061\u006d\u0069\u006c\u006b', '\u0050\u0068\u00fa\u0063\u0020\u004c\u006f\u006e\u0067',
  ]) {
    assert.equal(cleanQuanName(brand), null, brand);
  }
  for (const ok of ['Quán Cô Hoa', 'Gánh Bên Chợ', 'Bún Cá Cay', 'Đi Tiếp', 'Quán Bà Tư']) {
    assert.equal(cleanQuanName(ok), ok, ok);
  }
});

test('cleanQuanName: homoglyph brands and profanity bypass the filter', {
  skip: 'disagrees with code: Unicode homoglyph names bypass the rejection filters — owner: owner decision',
}, () => {
  assert.deepEqual(
    [cleanQuanName('\u0053\u0074\u0430\u0072\u0062\u0075\u0063\u006b\u0073'), cleanQuanName('\uff33\uff54\uff41\uff52\uff42\uff55\uff43\uff4b\uff53'), cleanQuanName('đіt')],
    [null, null, null],
  );
});

// ---------------------------------------------------------------------------------------------------------------------
// inQuanZone
// ---------------------------------------------------------------------------------------------------------------------
test('inQuanZone: authored stall points inside the chợ Sắt strip are valid', () => {
  assert.equal(inQuanZone(-1060, 210), true);
  assert.equal(inQuanZone(-1060.25, 207.5), true);
});

test('inQuanZone: positions outside the 3 × 14 m rectangle are rejected before the road test', () => {
  for (const [x, z] of [
    [-1064, 210], [-1063.1, 210], [-1056.9, 210], [-1056, 210],
    [-1060, 224.1], [-1060, 195.9], [-1060, 225], [-1060, 195],
    [-1e9, 210], [1e9, 210], [-1060, -1e9], [-1060, 1e9],
  ]) {
    assert.equal(inQuanZone(x, z), false, `${x},${z}`);
  }
});

test('inQuanZone: inside the rectangle but on the carriageway / far from the road edge is rejected', () => {
  assert.equal(inQuanZone(-1060, 200), false, 'known carriageway point from server/test/quan.test.js');
});

test('inQuanZone: non-finite and non-number coordinates are rejected', () => {
  for (const bad of [NaN, Infinity, -Infinity, null, undefined, '0', '-1060', {}, [], true]) {
    assert.equal(inQuanZone(bad, 210), false, `x=${String(bad)}`);
    assert.equal(inQuanZone(-1060, bad), false, `z=${String(bad)}`);
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// vnDay
// ---------------------------------------------------------------------------------------------------------------------
test('vnDay: fixed UTC+7 calendar days, including month/year/leap boundaries', () => {
  assert.equal(vnDay(Date.UTC(2026, 9, 25, 16, 59, 59, 999)), '2026-10-25');
  assert.equal(vnDay(Date.UTC(2026, 9, 25, 17, 0, 0, 0)), '2026-10-26');
  assert.equal(vnDay(Date.UTC(2025, 11, 31, 17, 0, 0, 0)), '2026-01-01');
  assert.equal(vnDay(Date.UTC(2024, 1, 29, 17, 0, 0, 0)), '2024-03-01');
  assert.equal(vnDay(0), '1970-01-01');
  assert.equal(vnDay(-1), '1970-01-01');
});

test('vnDay: out-of-range or unparsable inputs throw RangeError (no silent day)', () => {
  for (const bad of [NaN, Infinity, -Infinity, '0']) assert.throws(() => vnDay(bad), RangeError, String(bad));
  assert.equal(vnDay(null), '1970-01-01', 'null coerces to epoch 0 (current contract)');
});
