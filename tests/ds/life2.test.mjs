// tests/ds/life2.test.mjs — DeepSeek DS-TESTS: unit tests for the pure helpers and data contract of
// js/shared/life2.js. Expected values are transcribed from the module (current contract), not computed by
// importing implementation helpers, so a behaviour change in life2.js turns at least one test red.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FISH, GEAR, FISH_DAILY_CAP, MARKET, FISHING_SPOTS, KITE_FIELDS, CHECKINS,
  near, kiteWeatherOk, life2Now, castPhase,
} from '../../js/shared/life2.js';

// ---------------------------------------------------------------------------------------------------------------------
// Data catalog
// ---------------------------------------------------------------------------------------------------------------------
test('FISH: four stable fish ids with exact prices and bilingual copy', () => {
  assert.equal(Object.isFrozen(FISH), true);
  assert.deepEqual(FISH.map(f => f.id), ['fish_ca_doi', 'fish_ca_ro_phi', 'fish_ca_chep', 'fish_ca_bong']);
  assert.deepEqual(FISH.map(f => f.price), [1800, 1400, 2200, 1600]);
  assert.deepEqual(FISH.map(f => f.vi), ['Cá đối', 'Cá rô phi', 'Cá chép', 'Cá bống']);
  assert.deepEqual(FISH.map(f => f.en), ['Mullet', 'Tilapia', 'Carp', 'Goby']);
  for (const fish of FISH) {
    assert.equal(typeof fish.description, 'string');
    assert.ok(fish.description.length > 20, `${fish.id}: Vietnamese description`);
    assert.equal(typeof fish.descriptionEn, 'string');
    assert.ok(fish.descriptionEn.length > 20, `${fish.id}: English description`);
    assert.ok(Number.isInteger(fish.price) && fish.price > 0);
  }
});

test('GEAR: rod, bait and three kites keep their permanent ids and prices', () => {
  assert.equal(Object.isFrozen(GEAR), true);
  assert.deepEqual(GEAR.rod, { id: 'life2_rod', price: 12000 });
  assert.deepEqual(GEAR.bait, { id: 'life2_bait', price: 500 });
  assert.deepEqual(GEAR.kites.map(k => k.id), ['life2_kite_phuong', 'life2_kite_song', 'life2_kite_sao']);
  assert.deepEqual(GEAR.kites.map(k => k.price), [7000, 7000, 8500]);
  assert.deepEqual(GEAR.kites.map(k => k.color), ['#e45b3e', '#42aab2', '#f3bc55']);
  assert.equal(new Set(GEAR.kites.map(k => k.id)).size, GEAR.kites.length);
  for (const kite of GEAR.kites) assert.ok(kite.vi && kite.en, `${kite.id}: bilingual name`);
});

test('FISH_DAILY_CAP: 12,000 VND per VN day and every fish fits below it', () => {
  assert.equal(FISH_DAILY_CAP, 12000);
  for (const fish of FISH) assert.ok(fish.price <= FISH_DAILY_CAP, fish.id);
  assert.equal(FISH_DAILY_CAP + 18000, 30000, 'fish + stall side income stays in the 30k budget');
});

test('MARKET: the Tam Bạc market anchor is stable', () => {
  assert.deepEqual(MARKET, { id: 'tam_bac_market', vi: 'Chợ Tam Bạc', en: 'Tam Bạc Market', x: -1056, z: 210 });
});

test('FISHING_SPOTS: six unique riverbank spots with water offsets toward the river', () => {
  assert.equal(Object.isFrozen(FISHING_SPOTS), true);
  assert.deepEqual(FISHING_SPOTS.map(s => s.id), [
    'tam_bac_ke_1', 'tam_bac_ke_2', 'tam_bac_ke_3', 'cam_ben_1', 'cam_ben_2', 'lach_tray_ke_1',
  ]);
  assert.deepEqual(FISHING_SPOTS.map(s => [s.x, s.z]), [
    [-450, -52], [-600, -13], [-900, -47], [300, -1312], [600, -1422], [-3000, 3555],
  ]);
  assert.deepEqual(FISHING_SPOTS.map(s => s.river), [
    'Sông Tam Bạc', 'Sông Tam Bạc', 'Sông Tam Bạc', 'Sông Cấm', 'Sông Cấm', 'Sông Lạch Tray',
  ]);
  assert.equal(new Set(FISHING_SPOTS.map(s => s.id)).size, FISHING_SPOTS.length);
  for (const spot of FISHING_SPOTS) {
    assert.equal(spot.waterDz, Math.sign(spot.waterDz), `${spot.id}: waterDz is ±1`);
    assert.ok(spot.vi && spot.en, `${spot.id}: bilingual name`);
  }
});

test('KITE_FIELDS: three unique launch fields', () => {
  assert.equal(Object.isFrozen(KITE_FIELDS), true);
  assert.deepEqual(KITE_FIELDS.map(f => f.id), ['square', 'river', 'lechan']);
  assert.deepEqual(KITE_FIELDS.map(f => [f.x, f.z]), [[60, 80], [300, -1320], [-205, 190]]);
  assert.equal(new Set(KITE_FIELDS.map(f => f.id)).size, KITE_FIELDS.length);
  for (const field of KITE_FIELDS) assert.ok(field.vi && field.en, `${field.id}: bilingual name`);
});

test('CHECKINS: ten unique photo spots, exactly one night-only', () => {
  assert.equal(Object.isFrozen(CHECKINS), true);
  assert.equal(CHECKINS.length, 10);
  assert.deepEqual(CHECKINS.map(c => c.id), [
    'opera', 'phuong', 'hvt', 'tam_bac_night', 'river_port', 'lechan', 'market', 'postoffice', 'museum', 'binh_bridge',
  ]);
  assert.equal(new Set(CHECKINS.map(c => c.id)).size, CHECKINS.length);
  assert.deepEqual(CHECKINS.filter(c => c.night).map(c => c.id), ['tam_bac_night']);
  for (const spot of CHECKINS) {
    assert.ok(Number.isFinite(spot.x) && Number.isFinite(spot.z), `${spot.id}: coordinates`);
    assert.ok(spot.frame && spot.frameEn, `${spot.id}: framing tips in both languages`);
    assert.ok(spot.vi && spot.en, `${spot.id}: bilingual name`);
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// near
// ---------------------------------------------------------------------------------------------------------------------
test('near: Euclidean distance with an inclusive radius', () => {
  const a = { x: 0, z: 0 }, b = { x: 3, z: 4 };
  assert.equal(near(a, b, 5), true, 'distance 5 is inside radius 5');
  assert.equal(near(a, b, 5.0001), true);
  assert.equal(near(a, b, 4.999), false);
  assert.equal(near({ x: 1, z: 1 }, { x: 1, z: 1 }, 0), true, 'same point, zero radius');
  assert.equal(near(a, { x: 0, z: 0.001 }, 0), false);
  assert.equal(near(a, b, -1), false, 'a negative radius never matches');
});

test('near: null, missing and non-finite operands are rejected', () => {
  assert.equal(near(null, { x: 0, z: 0 }, 5), false);
  assert.equal(near({ x: 0, z: 0 }, null, 5), false);
  assert.equal(near(undefined, undefined, 5), false);
  assert.equal(near({}, {}, 5), false);
  assert.equal(near({ x: NaN, z: 0 }, { x: 0, z: 0 }, 5), false);
  assert.equal(near({ x: Infinity, z: 0 }, { x: 0, z: 0 }, 5), false);
  assert.equal(near({ x: 0, z: 0 }, { x: 0, z: 0 }, NaN), false);
});

// ---------------------------------------------------------------------------------------------------------------------
// kiteWeatherOk
// ---------------------------------------------------------------------------------------------------------------------
test('kiteWeatherOk: 14:00–18:00, wind >= 0.25, precipitation <= 0.15, all inclusive', () => {
  assert.equal(kiteWeatherOk(14, 0.25, 0.15), true);
  assert.equal(kiteWeatherOk(16, 0.4, 0), true);
  assert.equal(kiteWeatherOk(18, 0.25, 0.15), true);
  assert.equal(kiteWeatherOk(13.999, 0.4, 0), false);
  assert.equal(kiteWeatherOk(18.001, 0.4, 0), false);
  assert.equal(kiteWeatherOk(16, 0.249999, 0), false);
  assert.equal(kiteWeatherOk(16, 0.4, 0.150001), false);
  assert.equal(kiteWeatherOk(16, -1, 0), false);
  assert.equal(kiteWeatherOk(16, 0.4, -1), true, 'negative precipitation is dry weather');
  assert.equal(kiteWeatherOk(NaN, 0.4, 0), false);
  assert.equal(kiteWeatherOk(16, NaN, 0), false);
  assert.equal(kiteWeatherOk(16, 0.4, NaN), false);
});

// ---------------------------------------------------------------------------------------------------------------------
// life2Now
// ---------------------------------------------------------------------------------------------------------------------
test('life2Now: offline uses the local clock and never the network', () => {
  let localCalls = 0;
  const local = () => { localCalls++; return 12345; };
  let networkCalls = 0;
  const net = { weatherClock: () => { networkCalls++; return { now: 999 }; } };
  assert.equal(life2Now(net, false, local), 12345);
  assert.equal(life2Now(null, false, local), 12345);
  assert.equal(life2Now(undefined, 0, local), 12345, 'falsy online means offline');
  assert.equal(localCalls, 3);
  assert.equal(networkCalls, 0);
});

test('life2Now: online uses only the synchronised network clock', () => {
  let localCalls = 0;
  const local = () => { localCalls++; return 1; };
  assert.equal(life2Now({ weatherClock: () => ({ now: 777 }) }, true, local), 777);
  assert.equal(life2Now({ weatherClock: () => ({ now: 0 }) }, true, local), 0, 'zero is a valid clock, not missing');
  assert.equal(localCalls, 0, 'local clock must not leak into an online game');
});

test('life2Now: a missing sync is NaN, never the local clock', () => {
  const local = () => 1;
  assert.ok(Number.isNaN(life2Now(null, true, local)));
  assert.ok(Number.isNaN(life2Now({}, true, local)));
  assert.ok(Number.isNaN(life2Now({ weatherClock: () => undefined }, true, local)));
  assert.ok(Number.isNaN(life2Now({ weatherClock: () => ({}) }, true, local)));
  assert.ok(Number.isNaN(life2Now({ weatherClock: () => ({ now: null }) }, true, local)));
  assert.ok(Number.isNaN(life2Now({ weatherClock: () => ({ now: undefined }) }, true, local)));
  assert.ok(Number.isNaN(life2Now({ weatherClock: () => ({ now: NaN }) }, true, local)));
});

// ---------------------------------------------------------------------------------------------------------------------
// castPhase
// ---------------------------------------------------------------------------------------------------------------------
const cast = Object.freeze({ biteAt: new Date(1000).toISOString(), expiresAt: new Date(2800).toISOString() });

test('castPhase: unsynced when the cast is missing or now is not a finite number', () => {
  assert.equal(castPhase(null, 1000), 'unsynced');
  assert.equal(castPhase(undefined, 1000), 'unsynced');
  assert.equal(castPhase(cast, NaN), 'unsynced');
  assert.equal(castPhase(cast, Infinity), 'unsynced');
  assert.equal(castPhase(cast, -Infinity), 'unsynced');
  assert.equal(castPhase(cast, '1000'), 'unsynced');
  assert.equal(castPhase(cast, null), 'unsynced');
  assert.equal(castPhase(cast, 1000), 'bite', 'a valid pair is never unsynced');
});

test('castPhase: waiting, bite and expired at the exact boundaries', () => {
  assert.equal(castPhase(cast, 999), 'waiting');
  assert.equal(castPhase(cast, 1000), 'bite', 'biteAt is inclusive');
  assert.equal(castPhase(cast, 2800), 'bite', 'expiresAt is inclusive');
  assert.equal(castPhase(cast, 2801), 'expired');
  assert.equal(castPhase(cast, 0), 'waiting');
  assert.equal(castPhase(cast, 1e9), 'expired');
});

test('castPhase: a network-synced clock drives the phase end to end', () => {
  const net = { weatherClock: () => ({ now: 101_000 }) };
  const live = Object.freeze({
    biteAt: new Date(100_000).toISOString(),
    expiresAt: new Date(102_800).toISOString(),
  });
  assert.equal(castPhase(live, life2Now(net, true)), 'bite');
  assert.equal(castPhase(live, 99_999), 'waiting');
  assert.equal(castPhase(live, 102_801), 'expired');
});

test('castPhase: malformed cast timestamps fall through to expired (current contract)', () => {
  // The only "unknown" bucket is a missing cast / non-finite now. A truthy cast object with unparsable dates
  // is reported as expired; the server always stores valid ISO strings, so this is documented, not exercised
  // by the game. See DS_TESTS_REPORT.md if this ever needs an "unsynced" answer instead.
  assert.equal(castPhase({}, 1000), 'expired');
  assert.equal(castPhase({ biteAt: 'not-a-date', expiresAt: 'not-a-date' }, 1000), 'expired');
});
