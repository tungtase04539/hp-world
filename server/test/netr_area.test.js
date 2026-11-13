await import('../../tests/net/register.mjs');
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { MoveCheck, MV, MCF, landOk, waterOk, onBridge } = await import('../../js/shared/move.js');
const { MODE, PLAY_RADIUS } = await import('../../js/shared/constants.js');
const { BRIDGE_WAYS, ROADS_DT, ELEVATED_RI, isWater } = await import('../../js/terrain.js');
const { Validator, register } = await import('../src/game/validate.js');
const { loadConfig } = await import('../src/config.js');
const areaURL = new URL('../../js/shared/play_area.js', import.meta.url);
const m = await import(areaURL).catch(e => {
  if (e.code === 'ERR_MODULE_NOT_FOUND' && e.url === areaURL.href) return {};
  throw e;
});
const later = { skip: !fs.existsSync(areaURL) && 'implementation absent on base' };
const skipSurface = MCF.SKIP_SURFACE | MCF.VEHICLE_OK;
function step(area, x, z = 0, mode = MODE.WALK, flags = skipSurface, from = [x - 1, z]) {
  const mc = new MoveCheck({ area });
  mc.reset(...from, mode, 0);
  return { code: mc.check(1000, x, z, mode, 1000, flags), hard: mc.hard };
}
test('NETRa ring player at 5 km is not out of bounds', () => {
  const area = m.createPlayArea?.(['ring']);
  const mc = new MoveCheck(area ? { area } : undefined);
  mc.reset(5000, 0, MODE.WALK, 0);
  const r = mc.check(1000, 5001, 0, MODE.WALK, 1000, MCF.SKIP_SURFACE);
  assert.equal(r, MV.OK, 'NETRa region authority missing: ' + r);
});
test('NETRa parses empty regions', later, () => assert.deepEqual(m.parseRegions(), []));
test('NETRa parses sorted unique region ids', later, () => {
  assert.deepEqual(m.parseRegions(' doson,ring, doson,dsea '), ['doson', 'dsea', 'ring']);
  assert.deepEqual(m.REGION_IDS, ['ring', 'doson', 'dsea']);
  assert.ok(Object.isFrozen(m.REGION_IDS));
});
test('NETRa rejects unknown region ids', later, () => {
  assert.throws(() => m.parseRegions('ring,mars'), { name: 'TypeError', message: /mars/ });
  assert.throws(() => m.createPlayArea(['mars']), { name: 'TypeError', message: /mars/ });
});
test('NETRa empty area is literal null', later, () => {
  assert.equal(m.createPlayArea(), null);
  assert.equal(m.createPlayArea([]), null);
});
test('NETRa area and owned ids are frozen', later, () => {
  const ids = ['ring']; const area = m.createPlayArea(ids); ids.push('dsea');
  assert.ok(Object.isFrozen(area)); assert.ok(Object.isFrozen(area.ids));
  assert.deepEqual(area.ids, ['ring']);
});
test('NETRa ring inside, soft and hard thresholds', later, () => {
  const area = m.createPlayArea(['ring']);
  assert.deepEqual(step(area, 10049), { code: MV.OK, hard: false });
  assert.deepEqual(step(area, 10060), { code: MV.OUT_OF_BOUNDS, hard: false });
  assert.deepEqual(step(area, 10110), { code: MV.OUT_OF_BOUNDS, hard: true });
  assert.equal(area.outside(10050, 0), 0);
  assert.equal(area.outside(10060, 0), 10);
});
test('NETRa soft boundary retains quantisation tolerance', later, () => {
  const area = m.createPlayArea(['ring']);
  assert.equal(step(area, 10052).code, MV.OK);
  assert.equal(step(area, 10052.01).code, MV.OUT_OF_BOUNDS);
});
test('NETRa teleport in soft band still wins', later, () => {
  assert.deepEqual(step(m.createPlayArea(['ring']), 10060, 0, MODE.WALK, skipSurface, [9800, 0]), { code: MV.TELEPORT, hard: true });
});
test('NETRa doson corridor joins the ring near DOSON_CUT', later, () => {
  const area = m.createPlayArea(['doson']);
  assert.equal(area.outside(4780, 8792), 0);
  assert.equal(step(area, 4780, 8792, MODE.WALK, 0).code, MV.OK);
  const a = m.REGION_GEOMETRY.cut, b = m.REGION_GEOMETRY.peninsulaCentroid;
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
  const offset = m.REGION_GEOMETRY.corridorHalfWidthM + 1000;
  const x = (a[0] + b[0]) / 2 - dz / length * offset, z = (a[1] + b[1]) / 2 + dx / length * offset;
  assert.ok(area.outside(x, z) > 950, 'one kilometre beyond the corridor must stay outside');
});
test('NETRa dsea authorises BOAT only and enforces water', later, async () => {
  const { seaSamples } = await import('../../tools/net/netr_region_probe.mjs');
  const [x, z] = seaSamples()[0];
  const area = m.createPlayArea(['dsea']);
  assert.ok(isWater(x, z)); assert.equal(area.boatOutside(x, z), 0);
  assert.ok(area.outside(x, z) > 50);
  assert.equal(step(area, x, z, MODE.BOAT, MCF.VEHICLE_OK).code, MV.OK);
  assert.equal(step(area, x, z, MODE.WALK, 0).code, MV.OUT_OF_BOUNDS);
  const [lx, lz] = m.REGION_GEOMETRY.peninsulaCentroid;
  assert.equal(area.waterOk(lx, lz), false, 'inland fixture is outside docking tolerance');
  assert.equal(step(area, lx, lz, MODE.BOAT, MCF.VEHICLE_OK).code, MV.MODE, 'boat footprint still requires a water surface');
});
test('NETRa wide bridge deck outside base index accepts WALK', later, async () => {
  // BASE has zero BRIDGE_WAYS outside ±2048. A fresh module owns this fixture index.
  let p;
  for (let z = -6000; z < 9000 && !p; z += 100) for (let x = -6000; x < 9000; x += 100) {
    if (Math.hypot(x, z) < 9500 && Math.max(Math.abs(x), Math.abs(z)) > 2200 && isWater(x, z) && !landOk(x, z)) { p = [x, z]; break; }
  }
  assert.ok(p, 'need an open water fixture outside the base index');
  assert.equal(step(m.createPlayArea(['ring']), ...p, MODE.WALK, 0).code, MV.WATER, 'unbridged ring water stays forbidden');
  const bridge = { w: 10, pts: [[p[0] - 100, p[1], 8], [p[0] + 100, p[1], 8]] };
  BRIDGE_WAYS.push(bridge);
  try {
    const fresh = await import('../../js/shared/play_area.js?netr-bridge-fixture');
    const area = fresh.createPlayArea(['ring']);
    assert.equal(onBridge(...p), false);
    assert.equal(area.onBridgeWide(...p), true);
    assert.equal(area.onBridgeWide(p[0], p[1] + 8), true, 'half width + BASE margin');
    assert.equal(area.onBridgeWide(p[0], p[1] + 8.01), false);
    assert.equal(step(area, ...p, MODE.WALK, 0).code, MV.OK);
    assert.equal(step(null, ...p, MODE.WALK, 0).code, MV.OUT_OF_BOUNDS);
  } finally { assert.equal(BRIDGE_WAYS.pop(), bridge); }
  const road = { c: 's', pts: [[p[0] - 80, p[1]], [p[0] + 80, p[1]]] }, ri = ROADS_DT.length;
  ROADS_DT.push(road); ELEVATED_RI.add(ri);
  try {
    const { roadHW, sidewalkW } = await import('../../js/xsection.js');
    const fresh = await import('../../js/shared/play_area.js?netr-elevated-fixture');
    const area = fresh.createPlayArea(['ring']), width = roadHW(road) + sidewalkW(road) + 3;
    assert.equal(area.onBridgeWide(...p), true);
    assert.equal(area.onBridgeWide(p[0], p[1] + width), true);
    assert.equal(area.onBridgeWide(p[0], p[1] + width + .01), false);
    assert.equal(step(area, ...p, MODE.WALK, 0).code, MV.OK);
  } finally { ELEVATED_RI.delete(ri); assert.equal(ROADS_DT.pop(), road); }
});
test('NETRa 5000 core samples preserve checker results and diagnostics', later, () => {
  const area = m.createPlayArea(['ring', 'doson', 'dsea']);
  for (let i = 0; i < 5000; i++) {
    const a = i * 2.399963229728653, r = PLAY_RADIUS * Math.sqrt((i + .5) / 5000);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, mode = i & 15;
    const plain = step(null, x, z, mode, i & 7), enabled = step(area, x, z, mode, i & 7);
    assert.deepEqual(enabled, plain, `core sample ${i}`);
  }
});
test('NETRa hard bounds preserve Validator correction, points and kick sequence', later, () => {
  const validators = [new Validator(), new Validator(m.createPlayArea(['ring', 'doson', 'dsea']))];
  const sequences = validators.map(v => {
    v.reset(0, 0, MODE.WALK, 0); v.extraFlags = MCF.SKIP_SURFACE;
    const out = [];
    for (let i = 1; i <= 10; i++) {
      const r = { ...v.onState(i * 66, -20000, -20000, MODE.WALK, i * 66, true) };
      out.push({ ...r, points: v.pointsNow, corrections: v.corrections });
      if (r.kick) break;
      if (r.correct) v.corrected(0, 0, MODE.WALK, i * 66);
    }
    return out;
  });
  assert.deepEqual(sequences[1], sequences[0]);
  assert.equal(sequences[0][0].violation, MV.OUT_OF_BOUNDS);
  assert.ok(sequences[0][0].correct); assert.ok(sequences[0].at(-1).kick);
});
function service(regions) {
  const config = loadConfig({ env: { NODE_ENV: 'test', ...(regions === undefined ? {} : { NET_REGIONS: regions }) }, envFile: null });
  let validate;
  register({ config, provide(name, value) { assert.equal(name, 'validate'); validate = value; } });
  return validate;
}
test('NETRa config unset registers literal base checker', later, () => {
  assert.equal(service().createValidator().mc.area, null);
  assert.equal(service('').createValidator().mc.area, null);
});
test('NETRa config ring registers one shared frozen area and independent sessions', later, () => {
  const svc = service('ring'), a = svc.createValidator(), b = svc.createValidator();
  assert.ok(a.mc.area); assert.equal(a.mc.area, b.mc.area); assert.notEqual(a.mc, b.mc);
});
test('NETRa bad config fails boot with offending id', later, () => {
  assert.throws(() => service('mars'), { name: 'TypeError', message: /mars/ });
});
test('NETRa regional surfaces preserve base allowances and bound tolerance', later, () => {
  const area = m.createPlayArea(['ring']);
  assert.ok(m.REGION_EDGE_TOL_M >= 0 && m.REGION_EDGE_TOL_M <= 25);
  for (let i = 0; i < 2000; i++) {
    const x = (i * 7919 % 20000) - 10000, z = (i * 3571 % 20000) - 10000;
    if (landOk(x, z)) assert.ok(area.landOk(x, z));
    if (waterOk(x, z)) assert.ok(area.waterOk(x, z));
  }
});
test('NETRa core boundary never calls injected area methods', later, () => {
  const unexpected = () => assert.fail('regional code reached inside core');
  const area = { outside: unexpected, boatOutside: unexpected, landOk: unexpected, waterOk: unexpected };
  for (const mode of [MODE.WALK, MODE.BOAT]) {
    assert.deepEqual(step(area, PLAY_RADIUS, 0, mode, MCF.VEHICLE_OK), step(null, PLAY_RADIUS, 0, mode, MCF.VEHICLE_OK));
  }
});
test('NETRa all real bridge and elevated road centrelines have wide coverage', later, () => {
  const area = m.createPlayArea(['ring']);
  for (const bridge of BRIDGE_WAYS) for (const p of bridge.pts) assert.ok(area.onBridgeWide(p[0], p[1]));
  for (const ri of ELEVATED_RI) for (const p of ROADS_DT[ri]?.pts || []) assert.ok(area.onBridgeWide(p[0], p[1]));
  for (const p of [[-6901, 0], [48001, 0], [0, -6801], [0, 24801]]) assert.equal(area.onBridgeWide(...p), false);
});
test('NETRa emitted integer polygons are deeply frozen and stay within the vertex cap', later, () => {
  const geometry = m.REGION_GEOMETRY;
  assert.ok(Object.isFrozen(geometry));
  assert.ok(geometry.mask.maxLandBufferM <= 300);
  for (const polygon of [...geometry.corridor, ...geometry.land]) {
    assert.ok(Object.isFrozen(polygon));
    for (const ring of [polygon.outer, ...polygon.holes]) {
      assert.ok(Object.isFrozen(ring)); assert.ok(ring.length >= 3 && ring.length <= 200);
      for (const p of ring) { assert.ok(Object.isFrozen(p)); assert.ok(p.every(Number.isInteger)); }
    }
  }
});
test('NETRa land regions are opt in and dsea does not add land', later, () => {
  const ring = m.createPlayArea(['ring']), sea = m.createPlayArea(['dsea']);
  assert.equal(ring.outside(8000, 0), 0);
  assert.equal(sea.outside(8000, 0), 8000 - PLAY_RADIUS);
  assert.ok(ring.boatOutside(30000, 20000) > 50);
});
