// tests/ds/economy.test.mjs — DeepSeek DS-TESTS: unit tests for the pure catalog/lottery helpers of
// js/shared/economy.js. Prices, IDs, odds and pity boundaries are written out by hand from the module's
// published contract so that changing a constant or the draw rule turns a test red.
// Ported from d-ds-tests 21e7b5c2 by F5 (2026-11-04); see docs/F5_REPORT.md
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ECONOMY_VERSION, SPIN_PRICE, PITY, DEMO_TITLE, THEMES, CLOTHES, TIERS, VEHICLES,
  CATALOG, itemById, vnDay, drawPrize,
} from '../../js/shared/economy.js';

const hex = /^#[0-9a-f]{6}$/;

// ---------------------------------------------------------------------------------------------------------------------
// Published constants and themes
// ---------------------------------------------------------------------------------------------------------------------
test('economy constants: version 1, 60k spin, pity 50, demo title', () => {
  assert.equal(ECONOMY_VERSION, 1);
  assert.equal(SPIN_PRICE, 60000);
  assert.equal(PITY, 50);
  assert.equal(DEMO_TITLE, 'demo_pioneer');
});

test('THEMES: four stable themes, two keys each, globally unique', () => {
  assert.deepEqual(THEMES.map(t => t.id), ['phuong', 'bien', 'pho', 'hoi']);
  assert.deepEqual(THEMES.map(t => t.keys), [
    ['phuong_do', 'hai_dang'],
    ['long_van', 'anh_trang_bien'],
    ['pho_cang', 'cong_so'],
    ['tet', 'trung_thu'],
  ]);
  assert.deepEqual(THEMES.map(t => t.vi), ['Sắc phượng', 'Biển đêm', 'Nhịp phố', 'Ngày hội']);
  assert.deepEqual(THEMES.map(t => t.en), ['Flamboyant', 'Sea at night', 'Port life', 'Festivals']);
  assert.equal(new Set(THEMES.flatMap(t => t.keys)).size, 8);
  for (const theme of THEMES) assert.ok(theme.keys.length === 2, `${theme.id}: two looks`);
});

// ---------------------------------------------------------------------------------------------------------------------
// CLOTHES
// ---------------------------------------------------------------------------------------------------------------------
test('CLOTHES: eight outfits keep the stable wire ids and look ids 32–39', () => {
  assert.equal(CLOTHES.length, 8);
  assert.deepEqual(CLOTHES.map(c => c.id), [
    'n2_phuong_do', 'n2_hai_dang', 'n2_long_van', 'n2_anh_trang_bien',
    'n2_pho_cang', 'n2_cong_so', 'n2_tet', 'n2_trung_thu',
  ]);
  assert.deepEqual(CLOTHES.map(c => c.look), [32, 33, 34, 35, 36, 37, 38, 39]);
  assert.deepEqual(CLOTHES.map(c => c.key), THEMES.flatMap(t => t.keys));
  assert.deepEqual(CLOTHES.map(c => c.theme), [
    'phuong', 'phuong', 'bien', 'bien', 'pho', 'pho', 'hoi', 'hoi',
  ]);
  assert.equal(new Set(CLOTHES.map(c => c.id)).size, CLOTHES.length);
  for (const item of CLOTHES) assert.equal(item.kind, 'outfit');
});

test('CLOTHES: common 600k/weight 98/refund 6k, rare 1.2m/weight 2/refund 18k', () => {
  for (const theme of THEMES) {
    const pool = CLOTHES.filter(c => c.theme === theme.id);
    assert.equal(pool.length, 2, theme.id);
    assert.deepEqual(
      pool.map(c => [c.id, c.rarity, c.weight, c.price, c.duplicate]),
      [
        [`n2_${theme.keys[0]}`, 'common', 98, 600000, 6000],
        [`n2_${theme.keys[1]}`, 'rare', 2, 1200000, 18000],
      ],
    );
    assert.equal(pool.reduce((sum, c) => sum + c.weight, 0), 100, `${theme.id}: weights sum to 100`);
  }
});

test('CLOTHES: Vietnamese and English display names follow the theme order', () => {
  assert.deepEqual(CLOTHES.map(c => c.vi), [
    'Phượng Đỏ', 'Hải Đăng', 'Long Vân', 'Ánh Trăng Biển', 'Phố Cảng', 'Công Sở', 'Tết', 'Trung Thu',
  ]);
  assert.deepEqual(CLOTHES.map(c => c.en), [
    'Flamboyant Bloom', 'Lighthouse', 'Dragon Clouds', 'Sea Moonlight', 'Port Streets', 'Office', 'New Year', 'Mid Autumn',
  ]);
});

// ---------------------------------------------------------------------------------------------------------------------
// drawPrize
// ---------------------------------------------------------------------------------------------------------------------
test('drawPrize: base odds are exactly 200 rare in 10,000 for every theme', () => {
  for (const theme of THEMES) {
    const rare = CLOTHES.filter(c => c.theme === theme.id)[1];
    const common = CLOTHES.filter(c => c.theme === theme.id)[0];
    let rareCount = 0;
    for (let roll = 0; roll < 10000; roll++) if (drawPrize(theme.id, 0, roll).id === rare.id) rareCount++;
    assert.equal(rareCount, 200, `${theme.id}: exact published odds`);
    for (const roll of [0, 1, 198, 199]) assert.equal(drawPrize(theme.id, 0, roll).id, rare.id);
    for (const roll of [200, 201, 9998, 9999]) assert.equal(drawPrize(theme.id, 0, roll).id, common.id);
  }
});

test('drawPrize: the 50th consecutive non-rare draw is forced, earlier ones are not', () => {
  for (const theme of THEMES) {
    const rare = CLOTHES.filter(c => c.theme === theme.id)[1];
    const common = CLOTHES.filter(c => c.theme === theme.id)[0];
    for (const roll of [0, 200, 9999]) assert.equal(drawPrize(theme.id, PITY - 1, roll).id, rare.id);
    assert.equal(drawPrize(theme.id, PITY - 2, 199).id, rare.id, 'natural rare at 48 misses');
    assert.equal(drawPrize(theme.id, PITY - 2, 200).id, common.id, 'no pity at 48 misses');
    assert.equal(drawPrize(theme.id, 0, 0).id, rare.id);
  }
});

test('drawPrize: unknown themes, invalid misses and invalid rolls throw bad_draw', () => {
  const badThemes = ['', 'nope', 'PHUONG', null, undefined, 0, {}];
  for (const theme of badThemes) assert.throws(() => drawPrize(theme, 0, 0), /bad_draw/);
  const badMisses = [-1, PITY, PITY + 1, 0.5, '0', NaN, Infinity, -Infinity, null, 2 ** 31];
  for (const misses of badMisses) assert.throws(() => drawPrize('phuong', misses, 0), /bad_draw/);
  const badRolls = [-1, 10000, 10001, 0.5, '0', NaN, Infinity, -Infinity, null, 2 ** 31];
  for (const roll of badRolls) assert.throws(() => drawPrize('phuong', 0, roll), /bad_draw/);
  assert.throws(() => drawPrize('phuong'), /bad_draw/);
  assert.throws(() => drawPrize('phuong', 0), /bad_draw/);
});

// ---------------------------------------------------------------------------------------------------------------------
// Tiers and vehicles
// ---------------------------------------------------------------------------------------------------------------------
test('TIERS: four upgrades with exact ids, names and prices', () => {
  assert.deepEqual(TIERS.map(t => t.id), ['normal', 'nice', 'vip', 'rich']);
  assert.deepEqual(TIERS.map(t => t.price), [0, 900000, 1500000, 6100000]);
  assert.deepEqual(TIERS.map(t => t.vi), ['Thường', 'Khá', 'VIP', 'Đại gia']);
  assert.deepEqual(TIERS.map(t => t.en), ['Normal', 'Fine', 'VIP', 'Prestige']);
  for (const tier of TIERS) {
    assert.match(tier.color, hex, `${tier.id}: color`);
    assert.match(tier.emissive, hex, `${tier.id}: emissive`);
    assert.ok(tier.metalness >= 0 && tier.metalness <= 1, `${tier.id}: metalness in 0..1`);
  }
});

test('tier prices reproduce the published 400k / 1.3m / 2.8m / 8.9m vehicle totals', () => {
  const base = VEHICLES[0].price;
  assert.equal(base, 400000);
  const totals = TIERS.map((_, i) => base + TIERS.slice(0, i + 1).reduce((sum, t) => sum + t.price, 0));
  assert.deepEqual(totals, [400000, 1300000, 2800000, 8900000]);
});

test('VEHICLES: two vehicles, both owned for 400k and rented for 25k', () => {
  assert.deepEqual(VEHICLES.map(v => v.id), ['port_bike', 'port_car']);
  assert.deepEqual(VEHICLES.map(v => v.kind), ['vehicle', 'vehicle']);
  assert.deepEqual(VEHICLES.map(v => v.type), ['motorbike', 'car']);
  assert.deepEqual(VEHICLES.map(v => v.price), [400000, 400000]);
  assert.deepEqual(VEHICLES.map(v => v.rent), [25000, 25000]);
  assert.deepEqual(VEHICLES.map(v => v.vi), ['Xe phố', 'Xe dạo cảng']);
  assert.deepEqual(VEHICLES.map(v => v.en), ['Port bike', 'Port car']);
});

// ---------------------------------------------------------------------------------------------------------------------
// CATALOG / itemById
// ---------------------------------------------------------------------------------------------------------------------
test('CATALOG: outfits + vehicles + furniture, unique ids, positive prices', () => {
  assert.equal(CATALOG.length, CLOTHES.length + VEHICLES.length + 6);
  assert.deepEqual(CATALOG.slice(0, 8), CLOTHES);
  assert.deepEqual(CATALOG.slice(8, 10), VEHICLES);
  assert.deepEqual(CATALOG.slice(10).map(i => i.id), [
    'home_chair', 'home_table', 'home_sofa', 'home_shelf', 'home_plant', 'home_rug',
  ]);
  assert.equal(new Set(CATALOG.map(i => i.id)).size, CATALOG.length);
  for (const item of CATALOG) {
    assert.ok(['outfit', 'vehicle', 'furniture'].includes(item.kind), `${item.id}: kind`);
    assert.ok(Number.isInteger(item.price) && item.price > 0, `${item.id}: positive integer price`);
    assert.ok(item.vi && item.en, `${item.id}: bilingual name`);
  }
});

test('itemById: exact, case-sensitive id lookup only', () => {
  for (const item of CATALOG) assert.strictEqual(itemById(item.id), item);
  assert.equal(itemById('nope'), undefined);
  assert.equal(itemById('N2_PHUONG_DO'), undefined, 'case sensitive');
  assert.equal(itemById(' n2_phuong_do'), undefined);
  assert.equal(itemById(undefined), undefined);
  assert.equal(itemById(null), undefined);
  assert.equal(itemById(32), undefined);
  assert.equal(itemById({ id: 'n2_phuong_do' }), undefined);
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
  assert.equal(vnDay(Date.UTC(2026, 9, 25, 0, 0, 0, 0)), '2026-10-25');
  assert.equal(vnDay(Date.UTC(2026, 9, 25, 23, 59, 59, 999)), '2026-10-26');
});

test('vnDay: out-of-range or unparsable inputs throw RangeError (no silent day)', () => {
  for (const bad of [NaN, Infinity, -Infinity, '0']) {
    assert.throws(() => vnDay(bad), RangeError, String(bad));
  }
  assert.equal(vnDay(null), '1970-01-01', 'null coerces to epoch 0 (current contract)');
});
