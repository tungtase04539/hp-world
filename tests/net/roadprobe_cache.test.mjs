import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoadProbe } from '../../js/roadprobe.js';
import fs from 'node:fs';

test('published hole geometry remains bit-exact after hoisting segment math and hash salts', () => {
  const golden = JSON.parse(fs.readFileSync(new URL('./fixtures/roadprobe_geometry.json', import.meta.url), 'utf8'));
  for (const cell of [4, 8, 16, 32]) {
    const probe = createRoadProbe(golden.roads, { cell });
    for (const region of golden.regions) {
      const holes = [];
      assert.equal(probe.potholesNear(region.x, region.z, region.r, holes), region.holes.length);
      assert.deepEqual(holes, region.holes);
      assert.deepEqual(holes.map(hole => probe.pothole(hole.x, hole.z)), region.depths);
    }
  }
});

test('nearest keeps row-major cell priority at exact crossing ties', () => {
  const roads = [
    { c: 'r', pts: [[-20, 0], [20, 0]] },
    { c: 'p', pts: [[0, -20], [0, 20]] },
  ];
  // The vertical segment is encountered in the earlier grid row, although it
  // follows the horizontal segment in the input. Original nearest picks p.
  const probe = createRoadProbe(roads);
  assert.equal(probe.at(0, 0).cls, 'p');
  // Within the same first cell, original segment order still breaks the tie.
  const same = createRoadProbe([
    { c: 'h', pts: [[0, 0], [12, 0]] },
    { c: 's', pts: [[0, 0], [0, 12]] },
  ]);
  assert.equal(same.at(0, 0).cls, 'h');
});

test('expanded edge buckets do not wrap rows or omit the outer neighbourhood', () => {
  const probe = createRoadProbe([{ c: 'r', pts: [[0, 0], [32, 0]] }]);
  assert.equal(probe.at(-1, 0).kind, 'road');
  assert.equal(probe.at(33, 0).kind, 'road');
  assert.equal(probe.at(-17, 0).d, Infinity);
  assert.equal(probe.at(64, 0).d, Infinity);
  assert.equal(probe.at(0, -17).d, Infinity);
  assert.equal(probe.at(0, 32).d, Infinity);
});

test('hole cache eviction preserves depths and never exposes cached storage', () => {
  const probe = createRoadProbe([{ c: 'r', pts: [[-20000, 0], [20000, 0]] }]);
  const first = [];
  probe.potholesNear(-16000, 0, 60, first);
  assert.ok(first.length > 0);
  const expected = structuredClone(first);
  const depths = first.map(p => probe.pothole(p.x, p.z));
  assert.ok(depths.every(d => d > 0));
  // Many more hashed cells than cache slots, including negative coordinates.
  const other = [];
  probe.potholesNear(0, 0, 1500, other);
  first[0].x = NaN; first[0].depth = 999;
  const after = [];
  probe.potholesNear(-16000, 0, 60, after);
  assert.deepEqual(after, expected);
  assert.deepEqual(after.map(p => probe.pothole(p.x, p.z)), depths);
  assert.notEqual(after[0], first[0]);
  const result = probe.at(after[0].x, after[0].z);
  probe.at(50000, 0);
  assert.equal(result.kind, 'road');
});

test('query neighbourhood copies survive both cache evictions and distant coordinate aliases', () => {
  const roads = [{ c: 'r', pts: [[-60000, 0], [60000, 0]] }];
  const probe = createRoadProbe(roads);
  const holes = [];
  probe.potholesNear(-200, 0, 100, holes);
  assert.ok(holes.length > 0);
  const original = holes.map(h => probe.pothole(h.x, h.z));
  // Evict hole geometry without touching query neighbourhoods. Cached offsets
  // would now point at unrelated cells; copied coordinates must stay exact.
  probe.potholesNear(10000, 0, 1600, []);
  assert.deepEqual(holes.map(h => probe.pothole(h.x, h.z)), original);
  // More than 4096 query cells forces the bounded neighbourhood cache to evict.
  for (let x = -59996; x < 60000; x += 8) probe.pothole(x, 0);
  assert.deepEqual(holes.map(h => probe.pothole(h.x, h.z)), original);
  for (const h of holes) assert.equal(probe.pothole(h.x + 2 ** 35, h.z), 0);
});
