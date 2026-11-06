// E3bFFUFUFU: fail loudly if regenerated RB/pano data outgrows the local patches.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import './net/register.mjs';
import { decodeRB } from '../js/buildings_data.js';
import { RB_B64, RB_HERO_CARRY_OSM } from '../js/buildings_real.js';
import { PANO_CAM } from '../js/panoclear.js';
import { centroid, absArea } from '../tools/bgeom.mjs';
import { captureFacade, classificationPort } from './helpers/nightfix_shader.mjs';

const [{ TRAN_PHU_POLISH }, { TRAN_PHU_POTS }] = await Promise.all([
  import('../js/citygen.js'), import('../js/streetlife.js'),
]);
const D = decodeRB(RB_B64);
const lots = Array.from({ length: D.nB }, (_, b) => {
  const p = Array.from({ length: D.vStart[b + 1] - D.vStart[b] }, (_, i) =>
    [D.x[D.vStart[b] + i], D.z[D.vStart[b] + i]]);
  return { c: centroid(p), area: absArea(p), floors: D.floors[b] };
});

for (const [name, pin, area, floors] of [
  ['hotel', { x: 658.27, z: -256.68, radius: 0.6 }, 57.52482, 3],
  ['corner15', { x: 682.42, z: -289.30, radius: 0.6 }, 40.94017, 5],
]) test(`E3b polish pin: ${name} follows its area centroid, independent of RB index`, () => {
  assert.deepEqual(TRAN_PHU_POLISH[name], pin, `${name}: local patch coordinates changed`);
  const inside = lots.filter(l => Math.hypot(l.c[0] - pin.x, l.c[1] - pin.z) <= pin.radius);
  assert.equal(inside.length, 1, `${name}: OSM/RB REGENERATED — local patch must match exactly one footprint; review E3bFFUFU`);
  const l = inside[0], drift = Math.hypot(l.c[0] - pin.x, l.c[1] - pin.z);
  assert.ok(drift <= 0.05, `${name}: OSM/RB CENTROID DRIFT ${drift.toFixed(4)} m at ${l.c}; review the shutter patch before updating this pin`);
  assert.ok(Math.abs(l.area - area) < 0.05, `${name}: footprint changed (${l.area} m²); check that the local patch still belongs here`);
  assert.equal(l.floors, floors);
});

test('E3b polish pin: OSM 737465374 hotel carry still targets the hotel body', () => {
  const carry = RB_HERO_CARRY_OSM['737465374:hotel'];
  assert.deepEqual(carry.to, [6937, -2282], 'HOTEL CARRY MOVED — review the local ground-floor shutter patch');
  const inside = lots.filter(l => Math.hypot(l.c[0] - carry.to[0] / 10, l.c[1] - carry.to[1] / 10) <= 0.05);
  assert.equal(inside.length, 1, 'HOTEL BODY CENTROID MOVED after RB regeneration');
  assert.ok(Math.abs(inside[0].area - 7866.46809) < 0.05);
  assert.equal(inside[0].floors, 6);
});

test('E3b polish pin: temporary pots stay within r16 of the pano_231 camera', () => {
  assert.deepEqual(TRAN_PHU_POTS, { x: 685.4, z: -323.9, radius: 16 });
  const cameras = PANO_CAM.filter(([x, z]) => Math.hypot(x - TRAN_PHU_POTS.x, z - TRAN_PHU_POTS.z) < 0.05);
  assert.deepEqual(cameras, [[685.4, -323.9]], 'PANO CAMERA MOVED — review the temporary pot rule; FEATURED_CLEAR/scatter remain unresolved');
});

for (const cityx of [false, true]) test(`E3b polish lights: fixed r110 disk, stable sign probability and unchanged masks (cityx=${cityx})`, async () => {
  assert.deepEqual(TRAN_PHU_POLISH.signs, { x: 690, z: -245, radius: 110, coreRadius: 90 });
  const root = fileURLToPath(new URL('../', import.meta.url));
  const capture = await captureFacade(root, cityx), s = capture.shader;
  assert.match(capture.vertex, /vFabXZ = \(modelMatrix \* vec4\(position, 1\.0\)\)\.xz/);
  assert.match(s, /vec2 tranPhuDelta = vFabXZ \+ \(floor\(vFUv\.x\) \+ 0\.5 - vFUv\.x\) \* tpPerQ - vec2\(690\.0, -245\.0\);/);   // tâm bay, không theo fragment
  assert.match(s, /float tranPhuSignChance = 1\.0 - smoothstep\(90\.0, 110\.0, length\(tranPhuDelta\)\);/);
  // A per-sign hash has no frame/time dependency. Core probability 1 retains
  // every sign; probability 0 outside the disk retains the old room selection.
  assert.match(s, /if \(h21\(vec2\(signSeed \* 31\.7, 9\.3\)\) < tranPhuSignChance\) rowSign = ss;/);
  assert.doesNotMatch(s, /bool tranPhu =|if \(tranPhu\)/);
  assert.match(capture.cacheKey, /_tranphu_fade/);
  const selection = s.indexOf('lit = mix(lit, 1.0, rowSign);');
  assert.ok(selection > 0 && selection < s.indexOf('lit *= (isG < 0.5'), 'sign choice must precede the shutter/warehouse mask');
  const port = classificationPort(s, capture), M = capture.MOD;
  assert.equal(port.lit(M.G_WARE, 1, 0.9), 0, 'warehouse metal stays dark');
  assert.equal(port.lit(M.G_SHUT0, 1, 0.5), 0, 'closed shutter metal stays dark');
  assert.equal(port.lit(M.G_SHUT0, 1, 0.99), 1, 'sign band can light');
  assert.match(s, /totalEmissiveRadiance = fabGlow \* emissive\.r \+ fabDay/);
});
