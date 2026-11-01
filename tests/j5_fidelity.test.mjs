import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decodeRB } from '../js/buildings_data.js';
import { RB_B64, RB_PARCELS } from '../js/buildings_real.js';
import { loadFacadeFP, mapFacadeFP } from '../tools/gen_facade_fp.mjs';
import { plantStreetTrees } from '../js/trees.js';
import { ROADS_DT } from '../js/mapdata.js';
import { filterParcelWalls, HOTEL_FRONTAGE, PWALL } from '../js/parcels.js';

function facadeMap() {
  const d = decodeRB(RB_B64), polys = [];
  for (let b = 0; b < d.nB; b++) {
    const p = [];
    for (let v = d.vStart[b]; v < d.vStart[b + 1]; v++) p.push([d.x[v], d.z[v]]);
    polys.push(p);
  }
  return mapFacadeFP(polys, loadFacadeFP()).fp;
}

test('J5 facade fingerprints keep the restaurant and one tall storey', () => {
  const fp = facadeMap();
  const restaurant = [...fp.values()].find((v) => v.src === 'pano_331_h090');
  assert.ok(restaurant, 'pano_331 h090 must map to a building');
  assert.equal(restaurant.ground, 7, 'pano_331 h090 must be restaurant');
  assert.equal(restaurant.awning, 4, 'pano_331 h090 must use striped awning');
  const tallStorey = [...fp.values()].find((v) => v.src === 'pano_533_h180');
  assert.ok(tallStorey, 'pano_533 h180 must map to a building');
  assert.equal(tallStorey.floors, 1, 'pano_533 h180 must be one tall storey');
});

test('J5 Hồ Sen corridor is sparse while tree-lined control remains populated', () => {
  const planted = [];
  plantStreetTrees({
    ROADS_DT, R: 1600, landH: 2,
    groundHeightNoDeck: () => 2, isWater: () => false,
    colliders: [], addCollider: (x, z, r) => planted.push({ x, z, r }),
  });
  const near = (x, z) => planted.filter((p) => Math.hypot(p.x - x, p.z - z) < 40).length;
  assert.ok(near(-37.8, 1064.8) <= 2, 'pano_320 corridor must stay nearly treeless');
  assert.ok(near(-53.1, 986.1) >= 20, 'pano_322 tree-lined control must retain its base density');
});

test('J5 hotel frontage has no campus fence segments', () => {
  const walls = filterParcelWalls(RB_PARCELS.walls);
  for (const w of walls) {
    if ((w[0] | 0) !== PWALL.FENCE) continue;
    for (let i = 2; i + 3 < w.length; i += 2) {
      const mx = (w[i] + w[i + 2]) / 2, mz = (w[i + 1] + w[i + 3]) / 2;
      assert.ok(!(mx >= HOTEL_FRONTAGE.x0 && mx <= HOTEL_FRONTAGE.x1 && mz >= HOTEL_FRONTAGE.z0 && mz <= HOTEL_FRONTAGE.z1), `fence at ${mx},${mz}`);
    }
  }
});

test('J5 capture evidence records tier and GPU', () => {
  const files = ['before/_capture.json', 'after/_capture.json'].map((p) => `C:/Users/Admin/hp-world-work/jobs-out/J5/${p}`);
  for (const file of files) {
    if (!fs.existsSync(file)) continue;
    const log = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.ok(log.tier !== null && log.gpu, `${file} must record __hp.tier and __hp.gpu`);
  }
});
