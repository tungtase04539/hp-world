import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/terrain.js';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { SPAWNS } from '../js/shared/spawns.js';
import { KITE_SPOTS } from '../js/shared/kite_spots.js';
import { FISHING_SPOTS } from '../js/shared/fish_spots.js';
import { BENCHES, BENCHES_V2, benchSeatWorld } from '../js/shared/benches.js';
import { coverage, fullLake, polygonSD, ringArea, supplementRings } from './fixtures/wlake/geometry.mjs';

test('WLAKE Hồ Quần Ngựa ring is water', () => {
  const h = T.groundHeightNoDeck(1062, 847);
  assert.ok(h < -0.5, 'WLAKE Hồ Quần Ngựa (1062,847) dry: h=' + h.toFixed(2));
});

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const lakes = () => [...(T.WATER_MP || []), ...(T.WATER_LAKE_IDX || []).map(i => T.WATER[i])];
const sdL = (x, z) => Math.min(...lakes().map(w => polygonSD(x, z, w)));

test('WLAKE all named probes are wet; islands and stadium stay dry', () => {
  for (const [x, z] of [[835, 800], [950, 690], [909, 426], [1183, 776], [1304, 1004], [1450, 1250], [-666, 1482], [-119, 1690]]) {
    assert.ok(T.isWater(x, z), `dry probe (${x},${z}): ${T.groundHeightNoDeck(x, z)}`);
  }
  for (const [x, z] of [[946, 806], [1419, 1078], [725, 627]]) {
    assert.ok(T.groundHeightNoDeck(x, z) >= 1.9, `flooded island/stadium (${x},${z})`);
    assert.equal(T.isWater(x, z), false);
  }
});

test('WLAKE WATER keeps the pinned BASE hash; new lake ids and holes are complete', () => {
  assert.equal(createHash('sha256').update(JSON.stringify(T.WATER)).digest('hex'), '6466707384d666e035dc10bc7cdd921815b639b604a262719fc2a07e86713829');
  assert.deepEqual(T.WATER_MP.map(w => w.id), ['r18133682', 'r2334040', 'w203720484', 'w240821920']);
  for (const id of ['r2334040', 'r18133682']) assert.equal(T.WATER_MP.find(w => w.id === id).holes.length, 1, id);
  assert.deepEqual(T.WATER_LAKE_IDX, [20, 21, 22]); // w681124218, w744820218, w798646580 (WATER hash above)
  assert.equal(T.WATER_ALL.length, T.WATER.length + T.WATER_MP.length);
  assert.deepEqual(T.WATER_ALL.find(w => w.n === 'Hồ Tam Bạc').pts, T.LAKE_POLY);
});

test('WLAKE every FULL LAKE in the tracked ODbL supplement is exported whole', () => {
  const raw = readFileSync(new URL('../tools/data/osm_water_supp.json', import.meta.url));
  assert.equal(createHash('sha256').update(raw).digest('hex'), 'd16bcabfcc1e9df624e8f54f2ff8c8877c4cf68af4e7e96695dfb04f91ec1ed8');
  const elements = JSON.parse(raw).elements;
  const expected = elements.filter(fullLake).map(e => (e.type === 'relation' ? 'r' : 'w') + e.id).sort();
  assert.deepEqual(T.WATER_MP.map(w => w.id), expected);
  for (const e of elements.filter(fullLake)) {
    const id = (e.type === 'relation' ? 'r' : 'w') + e.id;
    const actual = T.WATER_MP.filter(w => w.id === id);
    const outers = supplementRings(e, 'outer').filter(p => ringArea(p) >= 200);
    const inners = supplementRings(e, 'inner').filter(p => ringArea(p) >= 20);
    assert.equal(actual.length, outers.length, id + ' missing outer');
    assert.equal(actual.flatMap(w => w.holes || []).length, inners.length, id + ' missing inner');
    // Simplify 1.5 m + rounding 0.1 m must preserve each original shoreline.
    for (const p of outers) for (const [x, z] of p) assert.ok(Math.min(...actual.map(w => Math.abs(polygonSD(x, z, w)))) < 1.6, id + ' clipped shoreline');
  }
});

test('WLAKE ALL-LAKES: 4 m grid is at least 99% water beyond the 4 m bank', t => {
  const legacy = json('./fixtures/wlake/base_coverage.json');
  for (const [i, w] of lakes().entries()) {
    const result = coverage(w, T.groundHeightNoDeck);
    assert.ok(result.samples > 0, `empty lake sample ${w.id || i}`);
    assert.ok(result.ratio >= 0.99, `${w.id || 'WATER[' + T.WATER_LAKE_IDX[i - T.WATER_MP.length] + ']'} coverage ${JSON.stringify(result)}`);
    t.diagnostic(`${w.id || w.n || 'rim lake'}: ${result.wet}/${result.samples} wet`);
  }
  const expectedLegacy = T.WATER.map((w, i) => ({ w, i })).filter(({ w }) => w.n !== 'Hồ Tam Bạc' && !/^(Sông|Kênh|Mương)/i.test(w.n) && ringArea(w.pts) >= 1000 && w.pts.some(([x, z]) => Math.hypot(x, z) < 1750));
  assert.deepEqual(legacy.entries.map(e => e.index), expectedLegacy.map(e => e.i), 'legacy census must cover every eligible WATER entry');
  for (const e of legacy.entries) {
    const result = coverage(T.WATER[e.index], T.groundHeightNoDeck);
    if (e.ratio < 0.99) t.diagnostic(`BASE report-only ${e.index} ${e.n}: ${e.ratio}; HEAD ${result.ratio}`);
    else assert.ok(result.ratio >= 0.99, `legacy WATER[${e.index}] ${e.n}: ${JSON.stringify(result)}`);
  }
});

test('WLAKE bucket distances agree with independent even-odd rings, including island edges', () => {
  let seed = 0x574c414b;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const points = [];
  for (let i = 0; i < 12000; i++) points.push([-1959 + rand() * 3918, -1959 + rand() * 3918]);
  for (const w of T.WATER_MP) for (const hole of w.holes || []) for (const [x, z] of hole) for (const [dx, dz] of [[0.1, 0.1], [-2, 2], [4, -4]]) points.push([x + dx, z + dz]);
  for (const [x, z] of points) {
    const sds = T.WATER_ALL.map(w => polygonSD(x, z, w));
    const expected = Math.min(40, ...sds.map(Math.abs)) * (sds.some(sd => sd < 0) ? -1 : 1);
    assert.ok(Math.abs(T.waterSD(x, z) - expected) < 1e-7, `waterSD (${x},${z}) expected ${expected}, got ${T.waterSD(x, z)}`);
    const full = Math.max(-40, Math.min(40, sdL(x, z)));
    assert.ok(Math.abs(T.fullLakeSD(x, z) - full) < 1e-7, `fullLakeSD (${x},${z})`);
  }
});

test('WLAKE no shared spawn/kite/fish/bench anchor or non-bridge road vertex floods', () => {
  const anchors = [...SPAWNS, ...KITE_SPOTS, ...FISHING_SPOTS, ...BENCHES, ...BENCHES_V2];
  for (let i = 0; i < BENCHES.length; i++) for (let j = 0; j < BENCHES[i].seats.length; j++) anchors.push({ ...benchSeatWorld(i, j), id: `${BENCHES[i].id}:seat${j}` });
  for (const a of anchors) for (const w of T.WATER_MP) assert.ok(polygonSD(a.x, a.z, w) >= 0, `${a.id} floods in ${w.id}`);
  const footbridges = new Set([1116, 1117, 1181]);
  for (const [ri, road] of T.ROADS_DT.entries()) if (!footbridges.has(ri)) for (const [x, z] of road.pts) for (const w of T.WATER_MP) assert.ok(polygonSD(x, z, w) >= 0, `ROADS_DT[${ri}] vertex (${x},${z}) in ${w.id}`);
});

test('WLAKE shore roads do not leave land fingers; crossing footbridges retain decks', () => {
  assert.ok(T.groundHeight(1071, 318) < -0.5, 'An Biên shore-road finger');
  for (const ri of [1116, 1117, 1181]) {
    let checked = 0;
    const road = T.ROADS_DT[ri];
    for (let i = 1; i < road.pts.length; i++) for (let k = 1; k < 10; k++) {
      const t = k / 10, x = road.pts[i - 1][0] * (1 - t) + road.pts[i][0] * t, z = road.pts[i - 1][1] * (1 - t) + road.pts[i][1] * t;
      if (!T.WATER_MP.some(w => polygonSD(x, z, w) < -2)) continue;
      assert.ok(T.groundHeight(x, z) >= 2, `footbridge ${ri} lost deck (${x},${z})`);
      checked++;
    }
    assert.ok(checked > 0, `footbridge ${ri} not sampled`);
  }
});

test('WLAKE identity: BASE heights on the entire 10 m grid outside L + 40 m', () => {
  const base = json('./fixtures/wlake/base_grid.json');
  assert.equal(base.base, '35f7005f8ab3305ea7126ab2e4c3a51d706ba183');
  let i = 0, checked = 0;
  for (let z = base.min; z <= base.max; z += base.step) for (let x = base.min; x <= base.max; x += base.step, i++) {
    if (sdL(x, z) <= 40) continue;
    const h = T.groundHeightNoDeck(x, z);
    assert.ok(Math.abs(h - base.heights[i]) <= 1e-9, `outside L (${x},${z}) BASE ${base.heights[i]}, HEAD ${h}`);
    checked++;
  }
  assert.equal(i, 160801);
  assert.ok(checked > 150000, 'identity coverage shrank');
});

// WLAKEF: sample the signed normal on long, straight shore segments. A bank
// reaches its actual land height continuously, with no step at the OSM edge.
test('WLAKEF lake banks meet land continuously over a three metre slope', () => {
  assert.ok(T.groundHeightNoDeck(1062, 847) < -0.5, 'lake must exist before checking its bank');
  let checked = 0;
  for (const w of lakes()) for (const ring of [w.pts, ...(w.holes || [])]) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
      if (length < 12) continue;
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
      let nx = -dz / length, nz = dx / length;
      if (polygonSD(x + nx, z + nz, w) < 0) { nx = -nx; nz = -nz; }
      if (Math.abs(polygonSD(x - nx * 3, z - nz * 3, w) + 3) > 0.01) continue;
      // A shared boundary with a river is water on both sides, not a bank.
      if (T.WATER_ALL.some(other => polygonSD(x + nx * 0.001, z + nz * 0.001, other) < 0)) continue;
      const land = T.groundHeightNoDeck(x + nx * 0.001, z + nz * 0.001);
      const edge = T.groundHeightNoDeck(x - nx * 0.001, z - nz * 0.001);
      assert.ok(Math.abs(land - edge) < 0.002, `${w.id || w.n}: shoreline step ${land - edge} at (${x},${z})`);
      let previous = -3.001;
      for (let k = 0; k <= 12; k++) {
        const d = -3 + k / 4;
        const h = T.groundHeightNoDeck(x + nx * d, z + nz * d);
        assert.ok(h >= previous - 0.002 && h <= land + 0.002, `${w.id || w.n}: broken slope at ${d}`);
        previous = h;
      }
      checked++;
    }
  }
  assert.ok(checked >= 60, `only ${checked} banks checked`);
});

test('WLAKEF corrected Ông Báo probe follows the original attachment projection', () => {
  const raw = json('../tools/data/osm_water_supp.json').elements.find(e => e.id === 240821920);
  const original = { pts: supplementRings(raw, 'outer')[0] };
  assert.ok(polygonSD(-119, 1702, original) > 4, 'old probe is on land in the unmodified attachment');
  assert.ok(polygonSD(-119, 1690, original) < -4, 'replacement is safely inside the original lake');
  assert.equal(T.isWater(-119, 1690), true);
});
