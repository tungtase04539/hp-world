// GFX-N3 — roadnet.surfaceAt (fast per-cell candidate lists) must return the SAME BITS as the original query
// (kept as surfaceAt.ref) for every input, and clearance.onCarriageDisc must probe the same sample points.
// Run: node --test tests/gfxn3_surface_identity.test.mjs   (also fine with --import ./tests/net/register.mjs)
import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as terrain from '../js/terrain.js';
import { ROADS_DT, MEDIANS } from '../js/mapdata.js';
import { buildRoadNet } from '../js/roadnet.js';
import { OSM_SIGNALS, OSM_CROSSINGS, ROAD_MARK_EVIDENCE } from '../js/roadmarks.js';
import { initClearance, releaseClearance, onCarriageDisc } from '../js/clearance.js';

// Real map data. The synthetic arch (rise > 3) sits on the first junction so the "under an arch → 0" branch runs too.
const deps = { groundHeightNoDeck: terrain.groundHeightNoDeck, groundHeight: terrain.groundHeight, isWater: terrain.isWater, LAND_H: 2,
  R: 1600, T: 450, MEDIANS, OWNER_SIGNALS: [], OSM_SIGNALS, OSM_CROSSINGS, MARKS: ROAD_MARK_EVIDENCE };
const plain = buildRoadNet(ROADS_DT, deps);
const J0 = plain.junctions[Math.floor(plain.junctions.length / 2)];
const arched = buildRoadNet(ROADS_DT, { ...deps, bridges: [{ x: J0.x, zc: J0.z, sin: 0.6, cos: 0.8, half: 45, rise: 5 }] });

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function sweep(net, seed, nRandom) {
  const fast = net.surfaceAt, ref = net.surfaceAt.ref, rnd = rng(seed), classes = new Map(), bad = [];
  let n = 0;
  const chk = (x, z) => {
    const a = fast(x, z), b = ref(x, z); n++;
    if (!Object.is(a, b) && bad.length < 8) bad.push({ x, z, fast: a, ref: b });
    classes.set(b, (classes.get(b) || 0) + 1);
  };
  for (let i = 0; i < nRandom; i++) chk((rnd() - 0.5) * 3600, (rnd() - 0.5) * 3600);                    // whole city (> cache cap ⇒ cache resets happen)
  for (const rd of ROADS_DT) for (const [x, z] of rd.pts) for (let k = 0; k < 6; k++) chk(x + (rnd() - 0.5) * 40, z + (rnd() - 0.5) * 40);   // kerbs/sidewalks
  for (const J of net.junctions) for (let k = 0; k < 60; k++) chk(J.x + (rnd() - 0.5) * 2.2 * (J.rad || 10), J.z + (rnd() - 0.5) * 2.2 * (J.rad || 10));
  for (let i = -105; i <= 105; i += 1) for (let j = -105; j <= 105; j += 3) {                               // cell / sub-cell / junction-grid edges
    chk(i * 16, j * 16); chk(i * 16 - 1e-13, j * 16 + 1e-13); chk(i * 4, j * 4 + 1e-9); chk(i * 50, j * 50 - 1e-12);
  }
  const odd = [0, -0, 1e-20, -1e-20, -1e-300, 5e-324, -5e-324, NaN, Infinity, -Infinity, 1e9, -1e9, 639999.5, -640000, 640000, 1e6, 2 ** 31, 2 ** 53];
  for (const v of odd) for (const w of [0, -1e-20, NaN, Infinity, 123.4, -1e9, 640001]) { chk(v, w); chk(w, v); }
  return { n, bad, classes };
}

test('fast surfaceAt is bit-identical to the reference query on the real road network', () => {
  assert.equal(typeof plain.surfaceAt.ref, 'function'); assert.equal(typeof plain.surfaceAt.trim, 'function');
  const r = sweep(plain, 12345, 600000);
  assert.deepEqual(r.bad, []);
  assert.ok(r.n > 700000, String(r.n));
  // every result class of the query was exercised: outside (0), sidewalk (0.25), several carriageway/junction heights
  const road = [...r.classes].filter(([v, c]) => v > 0.05 && v < 0.2 && c > 100);
  assert.ok(r.classes.get(0) > 1000 && r.classes.get(0.25) > 1000 && road.length >= 5, JSON.stringify([...r.classes]));
  plain.surfaceAt.trim();
  const again = sweep(plain, 999, 50000);
  assert.deepEqual(again.bad, []);
});

test('fast surfaceAt keeps the arch cut-out and stays identical around it', () => {
  const fast = arched.surfaceAt, ref = arched.surfaceAt.ref, rnd = rng(77);
  let zeroed = 0, bad = 0;
  for (let i = 0; i < 200000; i++) {
    const x = J0.x + (rnd() - 0.5) * 160, z = J0.z + (rnd() - 0.5) * 160, a = fast(x, z), b = ref(x, z);
    if (!Object.is(a, b)) bad++;
    if (b === 0 && plain.surfaceAt.ref(x, z) !== 0) zeroed++;
  }
  assert.equal(bad, 0);
  assert.ok(zeroed > 500, 'arch branch must actually override road/sidewalk points: ' + zeroed);
  assert.deepEqual(sweep(arched, 4242, 100000).bad, []);
});

test('onCarriageDisc probes exactly the centre and the 8 historical rim points, in order', () => {
  const seen = [];
  initClearance({ ROADS_DT: [], surfaceAt: (x, z) => { seen.push(x, z); return 0; }, LAND_H: 2 });
  try {
    const rnd = rng(5);
    for (let i = 0; i < 2000; i++) {
      const x = (rnd() - 0.5) * 3200, z = (rnd() - 0.5) * 3200, r = i % 7 === 0 ? 0 : rnd() * 3;
      seen.length = 0;
      assert.equal(onCarriageDisc(x, z, r), false);
      const want = [x, z];
      if (r > 0) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; want.push(x + Math.cos(a) * r, z + Math.sin(a) * r); }
      assert.equal(seen.length, want.length);
      for (let q = 0; q < want.length; q++) assert.ok(Object.is(seen[q], want[q]), `sample ${q} of disc ${i}`);
    }
  } finally { releaseClearance(); }
});
