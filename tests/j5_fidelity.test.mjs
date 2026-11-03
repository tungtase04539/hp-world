import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeRB, heightOf, FLOOR_H } from '../js/buildings_data.js';
import { RB_B64, RB_PARCELS } from '../js/buildings_real.js';
import { loadFacadeFP, mapFacadeFP, makeCaster } from '../tools/gen_facade_fp.mjs';
import { plantStreetTrees } from '../js/trees.js';
import { ROADS_DT } from '../js/mapdata.js';
import { filterParcelWalls, HOTEL_FRONTAGE, PWALL } from '../js/parcels.js';

const FP = loadFacadeFP();
assert.ok(FP, 'Materialize the committed audit/facade_fp.json in sparse checkouts');
const C = Object.fromEntries(FP.cols.map((k, i) => [k, i]));
const D = decodeRB(RB_B64), polys = [];
for (let b = 0; b < D.nB; b++) {
  const p = [];
  for (let v = D.vStart[b]; v < D.vStart[b + 1]; v++) p.push([D.x[v], D.z[v]]);
  polys.push(p);
}
const mapped = mapFacadeFP(polys, FP).fp, caster = makeCaster(polys);
function inView(pano, heading, screenX) {
  const [, x, z] = FP.panos.find(p => p[0] === pano);
  const a = heading * Math.PI / 180 + Math.atan((screenX - 0.5) * 2 * Math.tan(FP.halfFov * Math.PI / 180));
  const hit = caster.cast(x, z, Math.sin(a), -Math.cos(a));
  assert.ok(hit, `${pano} h${heading} ray must hit a footprint`);
  return { bi: hit.bi, fp: mapped.get(hit.bi), distance: hit.t };
}

test('J5 331: both views hit the restaurant, without changing its neighbours', () => {
  const east = inView('pano_331', 90, 0.83), south = inView('pano_331', 180, 0.17);
  assert.equal(east.bi, south.bi, 'two views of the same corner restaurant');
  assert.ok(east.distance < 8 && south.distance < 8, 'test the foreground building');
  assert.equal(east.fp.ground, FP.enums.ground.indexOf('restaurant'));
  assert.equal(east.fp.awning, FP.enums.awning.indexOf('tarp_stripe'));
  assert.equal(east.fp.src, 'pano_331_h090', 'reviewed direct view wins over oblique neighbouring views');
  const pi = FP.panos.findIndex(p => p[0] === 'pano_331');
  for (const [x0, x1, ground, awning] of [[0.145, 0.29, 'shutter', 'blue_tin'], [0.29, 0.66, 'gate', 'tarp_blue']]) {
    const o = FP.obs.find(o => o[C.pano] === pi && o[C.heading] === 90 && o[C.x0] === x0 && o[C.x1] === x1);
    assert.ok(o);
    assert.equal(o[C.ground], FP.enums.ground.indexOf(ground));
    assert.equal(o[C.awning], FP.enums.awning.indexOf(awning));
  }
});

test('J5 533: the camera-facing footprint maps to one tall ground storey', () => {
  const view = inView('pano_533', 180, 0.7);
  assert.ok(view.distance < 20, 'test the near wall, not the distant apartment');
  assert.equal(view.fp.floors, 1);
  assert.ok(view.fp.flAgree >= 0.6, 'the building generator must accept the floor vote');
  assert.ok(heightOf(view.fp.floors) > FLOOR_H, 'ground storey has the established high ceiling');
  const pi = FP.panos.findIndex(p => p[0] === 'pano_533');
  const far = FP.obs.find(o => o[C.pano] === pi && o[C.heading] === 180 && o[C.depth] === 2);
  assert.equal(far[C.floors], 15, 'do not lower the distant apartment');
  const legacy = structuredClone(FP);
  const o = legacy.obs.find(o => o[C.pano] === pi && o[C.heading] === 180 && o[C.x0] === 0.423);
  o[C.floors] = 2;
  const old = mapFacadeFP(polys, legacy).fp.get(view.bi);
  for (const key of ['ground', 'awning', 'style', 'wall', 'windows', 'balcony']) {
    assert.deepEqual(view.fp[key], old[key], `${key} must not change with the floor re-read`);
  }
});

test('J5 320: no more than two nearby tree sites; every control keeps its base count', () => {
  const planted = [];
  plantStreetTrees({
    ROADS_DT, R: 1600, landH: 2,
    groundHeightNoDeck: () => 2, isWater: () => false,
    colliders: [], addCollider: (x, z, r) => planted.push({ x, z, r }),
  });
  const near = (x, z) => planted.filter((p) => Math.hypot(p.x - x, p.z - z) < 40).length;
  assert.ok(near(-37.8, 1064.8) <= 2, 'pano_320 corridor must stay nearly treeless');
  for (const [pano, x, z, base] of [
    ['062', -265.5, -521, 15], ['183', -504.8, -463.4, 6], ['217', -61.9, -879.6, 3],
    ['218', -60.4, -809.1, 13], ['220', -57.8, -686.6, 23], ['322', -53.1, 986.1, 21],
    ['547', -595.6, -216.2, 15], ['549', -594.5, -267, 15],
  ]) assert.ok(near(x, z) >= base, `pano_${pano}: retain >= ${base} base tree sites`);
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

