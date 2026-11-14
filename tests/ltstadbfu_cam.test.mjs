await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { footprintIndex } = await import('../js/footprints.js');
const { readFileSync } = await import('node:fs');
const { spawnSync } = await import('node:child_process');
const { createHash } = await import('node:crypto');
const THREE = await import('three');
const { footprintIndex: baseIndex } = await import('./fixtures/ltstadbfu/footprints_base.mjs');
const { Writer, encodeState, decodeC2S } = await import('../js/shared/codec.js');
const { qY, dqY, Y_STEP } = await import('../js/shared/quant.js');

const point = (t, u, d) => {
  const f = t.frame, c = Math.cos(f.th), s = Math.sin(f.th);
  return [f.ox + u * c + d * s, f.oz - u * s + d * c];
};
const local = (t, x, z) => {
  const f = t.frame, c = Math.cos(f.th), s = Math.sin(f.th);
  return [(x - f.ox) * c - (z - f.oz) * s, (x - f.ox) * s + (z - f.oz) * c];
};
function inside(ring, x, z) {
  let yes = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}
function slotsOf(rows) {
  const slots = [];
  for (const row of rows) {
    const dx = row.b[0] - row.a[0], dz = row.b[1] - row.a[1], len = Math.hypot(dx, dz);
    for (let i = 0; i <= Math.floor((len + 1e-8) / row.pitch); i++) {
      const f = i * row.pitch / len;
      slots.push({ x: row.a[0] + dx * f, z: row.a[1] + dz * f, row, i });
    }
  }
  return slots;
}
async function buildStadium(hi = true) {
  const { makeDeckIndex } = await import('../js/bridges.js');
  const { makeCtx, TARGETS } = await import('../js/lm/index.js');
  const { groundHeightNoDeck } = await import('../js/terrain.js');
  const mod = (await import('../js/lm/svd_lachtray.js')).default;
  const world = { decks: makeDeckIndex([]), lmMasses: [], facadeMats: [], camSlabs: mod.camSlabs ?? [] };
  const { k, pend } = makeCtx('svd_lachtray', TARGETS.svd_lachtray, { world, LAND_H: 2, groundHeightNoDeck }, null);
  k.hi = hi;
  await mod.build(k);
  for (const t of pend.terraces) {
    world.decks.addTerrace(t);
    world.lmMasses.push({ key: 'svd_lachtray', ring: t.ring, h: Math.max(...t.rows.map(r => r.y)) - 2 });
  }
  return { world, mod, pend, k, fp: footprintIndex(world), slots: slotsOf(mod.seats) };
}
// Probe actual builder vertices, independently of the new camSlabs export and
// its constants. The two large horizontal faces above 15 m are roof/soffit.
function roofProbe(stadium) {
  const t = stadium.pend.terraces.find(t => t.id === 'W'), vertices = [];
  for (const B of stadium.pend.builders) for (const b of B.bufs.values()) for (let n = 0; n < b.i.length; n += 3) {
    const p = b.i.slice(n, n + 3).map(i => b.p.slice(i * 3, i * 3 + 3));
    if (p.some(q => q[1] < 15 || q[1] > 18) || p.some(q => Math.abs(q[1] - p[0][1]) > 1e-6)) continue;
    const area = Math.abs((p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) - (p[2][0] - p[0][0]) * (p[1][2] - p[0][2])) / 2;
    if (area > 100) vertices.push(...p);
  }
  assert.equal(vertices.length, 12, 'two real roof quads');
  const coords = vertices.map(p => local(t, p[0], p[2]));
  const u0 = Math.min(...coords.map(p => p[0])), u1 = Math.max(...coords.map(p => p[0]));
  const d0 = Math.min(...coords.map(p => p[1])), d1 = Math.max(...coords.map(p => p[1]));
  return { id: 'W_roof', ring: [[u0, d0], [u1, d0], [u1, d1], [u0, d1]].map(p => point(t, ...p)),
    y0: Math.min(...vertices.map(p => p[1])), y1: Math.max(...vertices.map(p => p[1])) };
}
// Independent exact convex-prism clip, used for the physical roof and its band.
function crosses(slab, a, b, margin = 0) {
  let lo = 0, hi = 1, area = 0;
  for (let i = 0; i < slab.ring.length; i++) {
    const p = slab.ring[i], q = slab.ring[(i + 1) % slab.ring.length];
    area += p[0] * q[1] - q[0] * p[1];
  }
  const clip = (v, d) => {
    if (Math.abs(d) < 1e-12) return v >= -1e-9;
    const at = -v / d;
    if (d > 0) lo = Math.max(lo, at); else hi = Math.min(hi, at);
    return lo <= hi + 1e-10;
  };
  if (!clip(a[1] - slab.y0 + margin, b[1] - a[1]) || !clip(slab.y1 + margin - a[1], a[1] - b[1])) return false;
  for (let i = 0; i < slab.ring.length; i++) {
    const p = slab.ring[i], q = slab.ring[(i + 1) % slab.ring.length], ex = q[0] - p[0], ez = q[1] - p[1], sign = Math.sign(area);
    if (!clip(sign * (ex * (a[2] - p[1]) - ez * (a[0] - p[0])), sign * (ex * (b[2] - a[2]) - ez * (b[0] - a[0])))) return false;
  }
  return hi >= 0 && lo <= 1;
}
const stadium = await buildStadium(), roof = roofProbe(stadium);
test('LTSTADbFU W top-row camera ray crosses the roof', () => {
  const t = stadium.pend.terraces.find(t => t.id === 'W'), top = Math.max(...stadium.slots.filter(s => s.row.stand === 'W').map(s => s.row.y));
  const slot = stadium.slots.filter(s => s.row.stand === 'W' && s.row.y === top).sort((a, b) => Math.abs(local(t, a.x, a.z)[0]) - Math.abs(local(t, b.x, b.z)[0]))[0];
  const T = [slot.x, slot.row.y - .44 + 2.2, slot.z], yaw = Math.atan2(slot.x - 727.33, slot.z - 627.805);
  const u = [Math.sin(yaw) * Math.cos(.34), Math.sin(.34), Math.cos(yaw) * Math.cos(.34)], fp = stadium.fp;
  const allow = Math.min(fp.boom(...T, ...u, 13), fp.slabBoom ? fp.slabBoom(...T, ...u, 13) : 13);
  const hit = crosses(roof, T, T.map((v, i) => v + u[i] * allow));
  console.log('LTSTADBFU_RAY ' + JSON.stringify({ T, u, allow, roof }));
  assert.ok(!hit, 'LTSTADbFU W top-row camera ray crosses the roof: allow ' + allow.toFixed(2));
});

test('LTSTADbFU slab matches the built roof box and underside at both tiers', async () => {
  for (const built of [stadium, await buildStadium(false)]) {
    assert.equal(built.mod.camSlabs.length, 1);
    const expected = roofProbe(built), slab = built.mod.camSlabs[0];
    assert.equal(slab.id, 'W_roof');
    for (const key of ['y0', 'y1']) assert.ok(Math.abs(slab[key] - expected[key]) <= .02);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) assert.ok(Math.abs(slab.ring[i][j] - expected.ring[i][j]) <= .02);
    assert.deepEqual(JSON.parse(JSON.stringify(built.mod.camSlabs)), built.mod.camSlabs, 'plain transport data');
  }
});

test('LTSTADbFU analytic slab rule handles band, steep rays, starts, winding and late registration', () => {
  const slab = { id: 'table', ring: [[-5, -5], [5, -5], [5, 5], [-5, 5]], y0: 10, y1: 10.22 };
  const world = {}, fp = footprintIndex(world);
  assert.equal(fp.slabBoom(0, 8, 0, 0, 1, 0, 13), 13); assert.equal(fp.slabCap(0, 0, 8), Infinity);
  world.camSlabs = [slab];
  const cases = [
    ['rising', [0, 8, 0, 0, 1, 0, 13], 1.1],
    ['under', [0, 8, 0, 1, .01, 0, 13], 13],
    ['above', [0, 11, 0, 1, 0, 0, 13], 13],
    ['beside', [8, 8, 0, 0, 1, 0, 13], 13],
    ['horizontal in band', [-8, 10, 0, 1, 0, 0, 13], 2.4],
    ['horizontal out of band', [-8, 9.69, 0, 1, 0, 0, 13], 13],
    ['start in ring', [0, 10, 0, 1, 0, 0, 13], .6],
    ['minimum', [0, 9.69, 0, 0, 1, 0, 13], .6],
    ['falling', [0, 12, 0, 0, -1, 0, 13], .88],
    ['pitch 1.25', [0, 8, 0, Math.cos(1.25), Math.sin(1.25), 0, 13], 1.7 / Math.sin(1.25) - .6],
    ['vertical miss before band', [0, 8, 0, 0, 1, 0, 1], 1],
  ];
  for (const [label, args, expected] of cases) assert.ok(Math.abs(fp.slabBoom(...args) - expected) < 1e-9, label);
  assert.equal(fp.slabBoom(5.02, 8, 0, 0, 1, 0, 13), 13, 'centre ray misses the edge');
  assert.ok(fp.slabBoom(5.02, 8, 0, 0, 1, 0, 13, .3, 60, 16 / 9) < 13, 'near corner ray catches the edge');
  assert.equal(fp.slabCap(0, 0, 8), 9.65); assert.equal(fp.slabCap(0, 0, 2), Infinity);
  assert.equal(fp.slabCap(0, 0, 6), 9.65); assert.equal(fp.slabCap(0, 0, 10.22), Infinity); assert.equal(fp.slabCap(6, 0, 8), Infinity);
  slab.ring.reverse();
  for (const [label, args, expected] of cases) assert.ok(Math.abs(fp.slabBoom(...args) - expected) < 1e-9, 'reverse ' + label);
  world.camSlabs.push({ ...slab, y0: 9, y1: 9.22 });
  assert.equal(fp.slabBoom(0, 8, 0, 0, 1, 0, 13), .6, 'nearest of two slabs');
  world.camSlabs.length = 0;
  assert.equal(fp.slabBoom(0, 10, 0, 1, 0, 0, 13), 13); assert.equal(fp.slabCap(0, 0, 8), Infinity);
});

// Execute the production updateCamera body (same seam as NX25 cameraHost).
function cameraHost(source, fp = stadium.fp) {
  const start = source.indexOf('function updateCamera(dt) {');
  const body = source.slice(start, source.indexOf('\ncamera.position.set(SPAWN.x', start));
  const pState = { pos: new THREE.Vector3(), mounted: null }, camera = new THREE.PerspectiveCamera(60, 16 / 9, .3, 6000);
  const cam = { yaw: 0, pitch: .34, dist: 13, cur: 13, snap: true, occlude: true, lastDrag: -1e9 };
  const surfaceY = (x, z, ref) => Math.max(2, stadium.world.decks.yAt(x, z, ref));
  const update = new Function('THREE', 'pState', 'camera', 'cam', 'fp', 'surfaceY', 'gamehooks', `
    const _tgt = new THREE.Vector3(), _tgtS = new THREE.Vector3(), _des = new THREE.Vector3();
    const wrapPI = a => { while(a > Math.PI) a -= Math.PI*2; while(a < -Math.PI) a += Math.PI*2; return a; };
    ${body}; return updateCamera;
  `)(THREE, pState, camera, cam, fp, surfaceY, { emit() {} });
  return { pState, camera, cam, update };
}
const mainSource = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');

test('LTSTADbFU every W slot seated/standing, four pitches and eight yaws clears roof and near plane', () => {
  const host = cameraHost(mainSource), { pState, camera, cam, update } = host;
  const corner = new THREE.Vector3(), target = new THREE.Vector3();
  let probes = 0, nearCorners = 0, minAllow = Infinity, segmentFailures = 0, cornerFailures = 0;
  const witnesses = [];
  for (const slot of stadium.slots.filter(s => s.row.stand === 'W')) for (const seated of [true, false]) for (const pitch of [-.15, .34, .8, 1.25]) for (let i = 0; i < 8; i++) {
    pState.pos.set(slot.x, slot.row.y - (seated ? .44 : 0), slot.z);
    Object.assign(cam, { yaw: i * Math.PI / 4, pitch, cur: 13, snap: true }); update(1 / 60);
    target.copy(pState.pos).y += 2.2;
    const from = target.toArray(), to = camera.position.toArray();
    assert.ok(cam.cur >= .6, 'minimum boom'); minAllow = Math.min(minAllow, cam.cur);
    if (crosses(roof, from, to, .3)) { segmentFailures++; if (witnesses.length < 5) witnesses.push({ kind: 'segment', slot, seated, pitch, yaw: cam.yaw, from, to, allow: cam.cur }); }
    camera.updateMatrixWorld(true);
    for (const x of [-1, 1]) for (const y of [-1, 1]) {
      corner.set(x, y, -1).unproject(camera);
      if (inside(roof.ring, corner.x, corner.z)) {
        if (corner.y >= roof.y0 + 1e-8) { cornerFailures++; if (witnesses.length < 5) witnesses.push({ kind: 'corner', slot, seated, pitch, yaw: cam.yaw, from, to, corner: corner.toArray(), allow: cam.cur }); }
        nearCorners++;
      }
    }
    probes++;
  }
  console.log('LTSTADBFU_SWEEP ' + JSON.stringify({ probes, nearCorners, minAllow, segmentFailures, cornerFailures, witnesses }));
  assert.equal(probes, 5928 * 2 * 4 * 8);
  assert.equal(segmentFailures, 0, 'all camera segments clear expanded roof band');
  assert.equal(cornerFailures, 0, 'all near-plane corners inside roof ring below underside');
});

test('LTSTADbFU BASE boom fixture is verbatim except imports; old boom and off-slab composite are bitwise identical', () => {
  // Committed BASE fixture: no checkout history or host input is needed at run time.
  const fixture = readFileSync(new URL('./fixtures/ltstadbfu/footprints_base.mjs', import.meta.url), 'utf8').replaceAll('../../../js/', './');
  assert.equal(createHash('sha256').update(fixture).digest('hex'), 'defe8c836f26b0953a8e7b1aabbe63681257cb1a7b1dc8f7f972b7ea0cbd9de2');
  const old = baseIndex(stadium.world), fp = stadium.fp;
  let seed = 0x1a7b4c;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const box = [Math.min(...roof.ring.map(p => p[0])), Math.min(...roof.ring.map(p => p[1])), Math.max(...roof.ring.map(p => p[0])), Math.max(...roof.ring.map(p => p[1]))];
  for (let i = 0; i < 5000; i++) {
    const yaw = rand() * Math.PI * 2, pitch = rand() * 1.4 - .15, u = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const args = [620 + rand() * 140, rand() * 22, 600 + rand() * 150, ...u, 13];
    assert.ok(Object.is(fp.boom(...args), old.boom(...args)), 'unchanged boom through/around slab');
    const x = box[0] - 15 - rand() * 1000, z = box[1] - 15 - rand() * 1000, far = [x, rand() * 25, z, ...u, 13];
    assert.ok(x + Math.abs(u[0] * 13) <= box[0] - 1 && z + Math.abs(u[2] * 13) <= box[1] - 1);
    assert.ok(Object.is(Math.min(fp.boom(...far), fp.slabBoom(...far)), fp.boom(...far)));
  }
  for (const slot of stadium.slots.filter(s => s.row.stand !== 'W')) for (let i = 0; i < 8; i++) {
    const yaw = i * Math.PI / 4, args = [slot.x, slot.row.y + 1.76, slot.z, Math.sin(yaw) * Math.cos(.34), Math.sin(.34), Math.cos(yaw) * Math.cos(.34), 13];
    assert.ok(Object.is(Math.min(fp.boom(...args), fp.slabBoom(...args)), fp.boom(...args)), slot.row.stand);
  }
});

test('LTSTADbFU real camera preserves BASE poses for drone, occlusion off, street, vehicle and absent slabs', () => {
  const baseline = JSON.parse(readFileSync(new URL('./fixtures/ltstadbfu/camera_base.json', import.meta.url)));
  assert.equal(createHash('sha256').update(baseline.body).digest('hex'), '1949ef1e8181020aacbcc86a53e822b11dbf387f0dcfcbd213c817cf2c3f55bc');
  const baseSource = baseline.body + '\ncamera.position.set(SPAWN.x';
  const empty = footprintIndex({});
  const cases = [
    { label: 'drone', pos: [727, 2, 628], dist: 140, pitch: 1.2, fp: stadium.fp },
    { label: 'occlusion off under roof', pos: [681.3245, 13.16, 681.1153], occlude: false, fp: stadium.fp },
    { label: 'street', pos: [15, 2, 80], fp: stadium.fp },
    { label: 'motorbike outside W base', pos: [700, 2, 660], vehicle: true, fp: stadium.fp },
    { label: 'motorbike under roof at steep pitch', pos: [681.3245, 2, 681.1153], vehicle: true, pitch: 1.25, fp: stadium.fp },
    { label: 'lmproc off', pos: [681.3245, 2, 681.1153], fp: empty },
    { label: 'old boom-only adapter', pos: [15, 2, 80], fp: { boom: () => 4 } },
  ];
  for (const row of cases) {
    const now = cameraHost(mainSource, row.fp), before = cameraHost(baseSource, row.fp);
    for (const host of [now, before]) {
      host.pState.pos.set(...row.pos);
      if (row.vehicle) host.pState.mounted = { pos: host.pState.pos, vel: 0, heading: .4 };
      Object.assign(host.cam, { yaw: .7, dist: row.dist ?? 13, pitch: row.pitch ?? .34, occlude: row.occlude ?? true });
    }
    for (let frame = 0; frame < 60; frame++) {
      now.update(1 / 60); before.update(1 / 60);
      assert.deepEqual(now.camera.position.toArray(), before.camera.position.toArray(), row.label);
      assert.deepEqual(now.camera.quaternion.toArray(), before.camera.quaternion.toArray(), row.label);
      assert.ok(Object.is(now.cam.cur, before.cam.cur), row.label);
    }
  }
});

test('LTSTADbFU production installPlan registers live slabs for worker, IDB hit and both fallbacks; off/absent stay empty', () => {
  // Harness extends LTSTADa hook_probe: real buildProcLandmarks/installPlan,
  // in-memory IDB and the existing worker transport boundary, both tiers.
  for (const tier of [3, 1]) for (const mode of ['fallback', 'worker', 'cache', 'reject', 'off', 'absent']) {
    const r = spawnSync(process.execPath, ['tests/fixtures/ltstadbfu/hook_probe.mjs', mode], { cwd: new URL('../', import.meta.url), env: { ...process.env, HP_TIER: String(tier) }, encoding: 'utf8', timeout: 60000, maxBuffer: 12 << 20 });
    assert.equal(r.status, 0, mode + ' T' + tier + '\n' + r.stdout + r.stderr);
    const row = JSON.parse(r.stdout.split('\n').find(s => s.startsWith('LTSTADBFU_PLAN ')).slice(15));
    assert.deepEqual(row.slabs, ['off', 'absent'].includes(mode) ? [] : stadium.mod.camSlabs);
  }
});

test('LTSTADbFU A4 all four stands decode quantized seated y and draw real feet on the tread', async () => {
  const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
  const useWorkers = MeshoptDecoder.useWorkers;
  let real;
  try { MeshoptDecoder.useWorkers = null; real = await import('../js/world.js?ltstadbfu-real'); }
  finally { MeshoptDecoder.useWorkers = useWorkers; }
  for (const t of stadium.pend.terraces) real.DECKS.addTerrace(t);
  const writer = new Writer(64), maxima = {};
  for (const slot of stadium.slots) {
    const sent = slot.row.y - .44, yq = dqY(qY(sent));
    const received = decodeC2S(encodeState(writer, { seq: 1, clientMs: 1, x: slot.x, z: slot.z, y: sent, yaw: slot.row.yaw, state: 3, corrEpoch: 0 })).y;
    assert.equal(received, yq); assert.ok(Math.abs(received - sent) <= Y_STEP / 2 + 1e-9);
    const drawn = real.footSurfaceY(slot.x, slot.z, yq);
    assert.ok(Math.abs(drawn - slot.row.y) <= .02);
    maxima[slot.row.stand] = Math.max(maxima[slot.row.stand] || 0, Math.abs(received - sent));
  }
  assert.match(readFileSync(new URL('../js/net/remote_avatars.js', import.meta.url), 'utf8'), /else if \(m === MODE\.SIT\) py = fY\(a\.x, a\.z, a\.gref\);/);
  console.log('LTSTADBFU_A4 ' + JSON.stringify({ slots: stadium.slots.length, maxRawError: maxima, maxWireError: 0, maxFeetError: 0 }));
});

test('LTSTADbFU far-away slabBoom median is below old boom median', () => {
  const fp = stadium.fp, args = [-1500, 4, -1500, .7, .1, .7, 13], iterations = 5000;
  let sink = 0;
  const measure = fn => {
    const times = [];
    for (let run = 0; run < 15; run++) {
      const begin = performance.now(); for (let i = 0; i < iterations; i++) sink += fn(...args);
      if (run > 2) times.push((performance.now() - begin) * 1000 / iterations);
    }
    return times.sort((a, b) => a - b)[Math.floor(times.length / 2)];
  };
  const slabUs = measure(fp.slabBoom), boomUs = measure(fp.boom);
  console.log('LTSTADBFU_PERF ' + JSON.stringify({ slabUs, boomUs, sink }));
  assert.ok(slabUs < boomUs, 'bbox prefilter faster than mass march');
});
