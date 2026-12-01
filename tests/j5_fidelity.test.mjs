import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeRB, heightOf, FLOOR_H } from '../js/buildings_data.js';
import { RB_B64, RB_PARCELS } from '../js/buildings_real.js';
import { loadFacadeFP, mapFacadeFP, makeCaster } from '../tools/gen_facade_fp.mjs';
import { plantStreetTrees } from '../js/trees.js';
import { ROADS_DT } from '../js/mapdata.js';
import * as parcels from '../js/parcels.js';
import { envSkip } from './helpers/env_gate.mjs';

const FP = loadFacadeFP();
const missingFP = envSkip('J5 facade fingerprints', { missing: FP === null ? ['audit/facade_fp.json'] : [], owner: 'J5F / ASSET1', hint: 'materialize the committed facade fingerprint input in the sparse checkout' });
if (!missingFP) assert.ok(FP, 'Materialize the committed audit/facade_fp.json in sparse checkouts');
const C = missingFP ? null : Object.fromEntries(FP.cols.map((k, i) => [k, i]));
const D = decodeRB(RB_B64), polys = [];
for (let b = 0; b < D.nB; b++) {
  const p = [];
  for (let v = D.vStart[b]; v < D.vStart[b + 1]; v++) p.push([D.x[v], D.z[v]]);
  polys.push(p);
}
const mapped = missingFP ? null : mapFacadeFP(polys, FP).fp, caster = missingFP ? null : makeCaster(polys);
function inView(pano, heading, screenX) {
  const [, x, z] = FP.panos.find(p => p[0] === pano);
  const a = heading * Math.PI / 180 + Math.atan((screenX - 0.5) * 2 * Math.tan(FP.halfFov * Math.PI / 180));
  const hit = caster.cast(x, z, Math.sin(a), -Math.cos(a));
  assert.ok(hit, `${pano} h${heading} ray must hit a footprint`);
  return { bi: hit.bi, fp: mapped.get(hit.bi), distance: hit.t };
}

test('J5 331: both views hit the restaurant, without changing its neighbours', { skip: missingFP }, () => {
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

test('J5 331: the shipped facade keeps the open restaurant and striped awning', {
  skip: missingFP,
  todo: 'J5F: source mapping only; owner pipeline must reproduce base byte-for-byte, regenerate buildings + hero together, then review 331 and enable this test.',
}, () => {
  const { bi } = inView('pano_331', 90, 0.83), i = D.fpE[bi];
  assert.ok(i >= 0, 'the foreground building must have a compiled facade fingerprint');
  assert.equal(D.fp.ground[i], FP.enums.ground.indexOf('restaurant'));
  assert.equal(D.fp.awning[i], FP.enums.awning.indexOf('tarp_stripe'));
});

test('J5 533: the camera-facing footprint maps to one tall ground storey', { skip: missingFP }, () => {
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

test('J5 533: the shipped building has applied the reviewed one-storey fingerprint', {
  skip: missingFP,
  todo: 'J5F: compiled floors have not applied the source fix; owner pipeline must reproduce base byte-for-byte, regenerate buildings + hero together, then enable this test.',
}, () => {
  const view = inView('pano_533', 180, 0.7);
  assert.equal(D.floors[view.bi], 1, 'source votes alone do not change the rendered building');
  assert.equal(heightOf(D.floors[view.bi]), heightOf(view.fp.floors));
});

test('J5 320: no more than two nearby tree sites; every control keeps its base count', { skip: missingFP }, () => {
  const planted = [];
  plantStreetTrees({
    ROADS_DT, R: 1600, landH: 2,
    groundHeightNoDeck: () => 2, isWater: () => false,
    colliders: [], addCollider: (x, z, r) => planted.push({ x, z, r }),
  });
  const near = (x, z) => planted.filter((p) => Math.hypot(p.x - x, p.z - z) < 40).length;
  assert.ok(near(-37.8, 1064.8) <= 2, 'pano_320 corridor must stay nearly treeless');
  assert.equal(near(-37.8, 1064.8), 2, 'HOSEN_NO_TREE must preserve the two existing sites');
  // Flat-ground Node fixture: these counts differ from the full terrain/claims runtime.
  for (const [pano, x, z, base] of [
    ['062', -265.5, -521, 15], ['183', -504.8, -463.4, 6], ['217', -61.9, -879.6, 3],
    ['218', -60.4, -809.1, 13], ['220', -57.8, -686.6, 23], ['322', -53.1, 986.1, 21],
    ['547', -595.6, -216.2, 15], ['549', -594.5, -267, 15],
  ]) {
    const count = near(x, z);
    assert.ok(count >= base, `pano_${pano}: retain >= ${base} base tree sites`);
    assert.equal(count, base, `pano_${pano}: HOSEN_NO_TREE must leave the control count unchanged`);
  }
});

test('J5 355: no fence crosses the hotel frontage and hospital controls remain', {
  skip: missingFP,
  todo: 'J5F: hotel and hospital fence unresolved; owner pipeline must reproduce base byte-for-byte, mask CAMPUS to PLAZA or cut at x=92 keeping the x=98 side, regenerate landuse/buildings/hero together, then enable this test.',
}, () => {
  const hotel = { x0: 45, x1: 92, z0: -286, z1: -249 };
  const walls = parcels.filterParcelWalls?.(RB_PARCELS.walls) ?? RB_PARCELS.walls;
  const intersects = (ax, az, bx, bz, box) => {
    let lo = 0, hi = 1;
    for (const [a, d, min, max] of [[ax, bx - ax, box.x0, box.x1], [az, bz - az, box.z0, box.z1]]) {
      if (Math.abs(d) < 1e-9) { if (a < min || a > max) return false; continue; }
      const t0 = (min - a) / d, t1 = (max - a) / d;
      lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
      if (lo > hi) return false;
    }
    return hi - lo > 1e-8;
  };
  const touches = (w, box) => {
    for (let i = 2; i + 3 < w.length; i += 2) if (intersects(w[i], w[i + 1], w[i + 2], w[i + 3], box)) return true;
    return false;
  };
  assert.ok(RB_PARCELS.walls.some(w => w[0] === parcels.PWALL.FENCE && touches(w, hotel)), 'fixture includes the erroneous campus fence');
  for (const w of walls) {
    if (w[0] === parcels.PWALL.FENCE) assert.equal(touches(w, hotel), false, 'test the whole segment, not just its midpoint');
  }
  const hospital = RB_PARCELS.walls.filter(w => w[0] === parcels.PWALL.FENCE && touches(w, { x0: 93, x1: 180, z0: -330, z1: -180 }));
  assert.ok(hospital.length > 0, 'hospital control must contain fences');
  for (const w of hospital.filter(w => !touches(w, hotel))) assert.ok(walls.includes(w), 'unaffected hospital fence retained verbatim');
  // This run straddles the boundary: a correct clip keeps the hospital side.
  const x = 95, z = -257.51 + (x - 84.98) * 0.31 / 13.05;
  assert.ok(walls.some(w => {
    if (w[0] !== parcels.PWALL.FENCE) return false;
    for (let i = 2; i + 3 < w.length; i += 2) {
      const dx = w[i + 2] - w[i], dz = w[i + 3] - w[i + 1], length2 = dx * dx + dz * dz;
      if (!length2) continue;
      const t = Math.max(0, Math.min(1, ((x - w[i]) * dx + (z - w[i + 1]) * dz) / length2));
      if (Math.hypot(x - w[i] - t * dx, z - w[i + 1] - t * dz) < 1e-4) return true;
    }
    return false;
  }), 'hospital side of the crossing fence must remain at x=95');
});

