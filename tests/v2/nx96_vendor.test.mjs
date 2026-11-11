import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { VENDOR_POLICY_VERSION, validateVendorMap, vendorOf, createVendorLookup } from '../../js/shared/v2/npc80/vendor.js';
import { fromInterim } from '../../js/shared/v2/npc80/convert.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS as EPOCH } from '../../js/shared/v2/clock.js';

const read = file => JSON.parse(fs.readFileSync(new URL('../../' + file, import.meta.url)));
const YEN = 'npc.n21_chi_yen', HONG = 'npc.n12_chi_hong', TEA = 'obj.tambac-tea';
const expectedRows = [
  ['obj.buudien-tea', HONG, HONG + '.a0'],
  ['obj.chosat-tea', 'npc.n23_co_thoa', 'npc.n23_co_thoa.a0'],
  ['obj.ga-tea', 'npc.n48_co_oanh', 'npc.n48_co_oanh.a0'],
  [TEA, YEN, YEN + '.a0'],
  ['obj.vending.k2.01', HONG, HONG + '.a0'],
].map(([objectId, npcId, workAnchor]) => ({ objectId, npcId, workAnchor }));
const hour = h => EPOCH + h * GAME_DAY_S * 1000 / 24;
function production() {
  const vendorMap = read('content/v2/npc_vendors.json'), index = read('content/v2/npc_index.json');
  return { vendorMap, records: [...new Set(vendorMap.rows.map(r => r.npcId))].map(id => {
    const row = index.rows.find(r => r.id === id);
    return fromInterim(read(row.interimFile), row);
  }), anchors: read('content/v2/npc80/anchors.json'), paths: read('content/v2/npc80/paths.json'), objects: read('content/v2/objects.json') };
}
test('NX96 exact production ownership map and real schedules use epoch game clock, with no radius rule', () => {
  const d = production();
  assert.equal(VENDOR_POLICY_VERSION, 'npc-vendor/1');
  assert.deepEqual(d.vendorMap, { version: 1, schema: 'npc-vendor-map/1', rows: expectedRows });
  assert.deepEqual(validateVendorMap(d.vendorMap, d), { ok: true, errors: [] });
  assert.equal(d.records.length, 4);
  assert.equal(vendorOf(TEA, hour(10), d), YEN);
  assert.equal(vendorOf(TEA, hour(3), d), null);
  assert.equal(vendorOf('obj.vending.k2.01', hour(10), d), HONG);
  assert.equal(vendorOf('obj.vending.k2.01', hour(3), d), null);
  const p = d.objects.positions.find(o => o.id === TEA), a = d.anchors.points[YEN + '.a0'];
  assert.ok(Math.hypot(p.x - a.x, p.z - a.z) > 160, 'authored role remains mapped despite distance');
  assert.equal(vendorOf(d.objects.positions.find(o => o.kind === 'tea_stall' && !expectedRows.some(r => r.objectId === o.id)).id, hour(10), d), null);
  assert.equal(vendorOf(TEA, NaN, d), null);
  assert.equal(vendorOf(TEA, Infinity, d), null);
  assert.equal(vendorOf(TEA, hour(10), null), null);
});

test('NX96 validator rejects schema/keys/order/identity/object and non-work anchors; whole lookup fails closed', () => {
  const mutations = [
    d => d.vendorMap.version = 2,
    d => d.vendorMap.schema = 'other',
    d => d.vendorMap.extra = true,
    d => delete d.vendorMap.version,
    d => d.vendorMap.rows[0].radius = 1000,
    d => delete d.vendorMap.rows[0].npcId,
    d => d.vendorMap.rows.reverse(),
    d => d.vendorMap.rows.splice(1, 0, d.vendorMap.rows[0]),
    d => d.vendorMap.rows[0].npcId = 'npc.n99_missing',
    d => d.vendorMap.rows[0].npcId = 'n12_chi_hong',
    d => d.vendorMap.rows[0].npcId = HONG + '\n',
    d => d.vendorMap.rows[0].objectId = 'obj.missing',
    d => d.objects.positions.find(o => o.id === d.vendorMap.rows[0].objectId).kind = 'fuel',
    d => d.vendorMap.rows[0].workAnchor = HONG + '.a1',
    d => delete d.anchors.points[HONG + '.a0'],
    d => d.anchors.points[HONG + '.a0'].x = NaN,
    d => d.records.find(r => r.id === HONG).schedule.forEach(b => b.activity = 'sleep'),
    d => d.records = [],
    d => d.objects = {},
    d => d.anchors = null,
    d => d.records.find(r => r.id === HONG).schedule = null,
  ];
  for (const [i, mutate] of mutations.entries()) {
    const d = structuredClone(production()); mutate(d);
    const validation = validateVendorMap(d.vendorMap, d);
    assert.equal(validation.ok, false, 'mutation ' + i);
    assert.ok(validation.errors.length, 'mutation ' + i);
    assert.equal(createVendorLookup(d)(TEA, hour(10)), null, 'invalid row disables entire map ' + i);
  }
  assert.equal(validateVendorMap(null).ok, false);
  assert.equal(validateVendorMap(production().vendorMap, null).ok, false);
});

test('NX96 moving/sleep/bad-path/other-anchor states are full price; memoized lookup has a private snapshot', () => {
  const d = structuredClone(production()), record = d.records.find(r => r.id === YEN);
  const index = record.schedule.findIndex(b => b.from <= 10 && b.to > 10);
  const route = d.paths.routes[d.paths.npcBlocks[YEN].dry[index]];
  route.length = GAME_DAY_S * 100; route.points = [[0, 0], [1, 1]]; route.cum = [0, route.length];
  assert.equal(validateVendorMap(d.vendorMap, d).ok, true);
  assert.equal(vendorOf(TEA, hour(10), d), null, 'still walking during a work block');
  route.length = 0;
  assert.equal(vendorOf(TEA, hour(10), d), YEN);
  const lookup = createVendorLookup(d);
  d.vendorMap.rows[3].npcId = HONG; record.schedule[index].activity = 'sleep';
  assert.equal(lookup(TEA, hour(10)), YEN, 'caller mutation cannot change validated content');
  assert.equal(createVendorLookup({ ...production(), paths: null })(TEA, hour(10)), null);
  const other = structuredClone(production());
  const workIndex = other.records.find(r => r.id === YEN).schedule.findIndex(b => b.from <= 10 && b.to > 10);
  other.anchors.npcs[YEN].blocks[workIndex].dry = YEN + '.a1';
  // Other authored work blocks still validate the mapping, but this block must
  // match the exact mapped anchor, even when it has zero travel length.
  assert.equal(vendorOf(TEA, hour(10), other), null);
});
