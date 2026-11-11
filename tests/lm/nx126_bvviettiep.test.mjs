// NX126: immutable legacy measurements come from the real browser, never the Node world stub.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createServer } from 'node:http';
import { gitHas } from '../helpers/env_gate.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SELF = fileURLToPath(import.meta.url);
const BASE = 'f0b783f9f1ffa8f29c1b857afc9bf9367a7f6bfa';
const START = '  // ===== BỆNH VIỆN HỮU NGHỊ VIỆT TIỆP (';
const END = '  // Trung tâm Triển lãm & Mỹ thuật (';
const SOURCE_SHA = '206c413ba22e05840ff05629c1f70cf16a7c5a93a43c18b9e742f1f9803209cb';
const NAMES = ['lm_bvviettiep', 'lm_bvviettiep_far', 'lm_bvviettiep_wall', 'lm_bvviettiep_rail', 'lm_bvviettiep_sign', 'lm_bvviettiep_hedge'];
const sha = s => createHash('sha256').update(s).digest('hex');
const option = (key, fallback) => { const i = process.argv.indexOf('--' + key); return i < 0 ? fallback : process.argv[i + 1]; };
const sourceBlock = s => { const a = s.indexOf(START), b = s.indexOf(END, a); assert.ok(a >= 0 && b > a, 'hospital source anchors'); return s.slice(a, b).replace(/\r\n?/g, '\n'); };

// Filled only from base-T3.json/base-T1.json captured before the production module exists.
const LEGACY = {
  "3": {
    "blocks": 25,
    "trisBlocks": 377,
    "trisExtra": 4652,
    "wallM": 245.4,
    "planterM": 156.2,
    "gates": [
      [
        "main",
        -989.6,
        547.7,
        0.02
      ],
      [
        "lot",
        -1009.3,
        428.6,
        0.31
      ],
      [
        "south",
        -1027.3,
        637.4,
        0.04
      ]
    ],
    "mainBeam": [
      -4.35,
      4.8
    ],
    "trees": 67,
    "cars": 40,
    "calls": 11,
    "inventory": [
      [
        "lm_bvviettiep",
        216,
        1
      ],
      [
        "lm_bvviettiep",
        61,
        1
      ],
      [
        "lm_bvviettiep",
        44,
        1
      ],
      [
        "lm_bvviettiep",
        8,
        1
      ],
      [
        "lm_bvviettiep",
        16,
        1
      ],
      [
        "lm_bvviettiep",
        32,
        1
      ],
      [
        "lm_bvviettiep_far",
        117,
        1
      ],
      [
        "lm_bvviettiep_wall",
        1860,
        1
      ],
      [
        "lm_bvviettiep_rail",
        16,
        1
      ],
      [
        "lm_bvviettiep_sign",
        8,
        1
      ],
      [
        "lm_bvviettiep_hedge",
        2768,
        1
      ]
    ],
    "retainedCircles": 147
  },
  "1": {
    "blocks": 25,
    "trisBlocks": 377,
    "trisExtra": 4652,
    "wallM": 245.4,
    "planterM": 156.2,
    "gates": [
      [
        "main",
        -989.6,
        547.7,
        0.02
      ],
      [
        "lot",
        -1009.3,
        428.6,
        0.31
      ],
      [
        "south",
        -1027.3,
        637.4,
        0.04
      ]
    ],
    "mainBeam": [
      -4.35,
      4.8
    ],
    "trees": 67,
    "cars": 40,
    "calls": 11,
    "inventory": [
      [
        "lm_bvviettiep",
        216,
        1
      ],
      [
        "lm_bvviettiep",
        61,
        1
      ],
      [
        "lm_bvviettiep",
        44,
        1
      ],
      [
        "lm_bvviettiep",
        8,
        1
      ],
      [
        "lm_bvviettiep",
        16,
        1
      ],
      [
        "lm_bvviettiep",
        32,
        1
      ],
      [
        "lm_bvviettiep_far",
        117,
        1
      ],
      [
        "lm_bvviettiep_wall",
        1860,
        1
      ],
      [
        "lm_bvviettiep_rail",
        16,
        1
      ],
      [
        "lm_bvviettiep_sign",
        8,
        1
      ],
      [
        "lm_bvviettiep_hedge",
        2768,
        1
      ]
    ],
    "retainedCircles": 147
  }
};
const REMOVED_CIRCLES = [[-988.8195328692666,551.367943737079,0.804],[-989.8089779449818,550.0409175722493,0.5],[-990.4305664169406,543.5828894079,0.804],[-990.8120743048543,545.1936195937038,0.5],[-1008.7772849474601,433.0052712509194,0.6],[-1009.83792870641,424.2694235635682,0.6],[-1009.6799278489301,432.2082544427994,0.4],[-1031.694976536886,638.3673983057511,0.7],[-1022.888139661234,636.5127759060003,0.7],[-1015.8777232672473,392.77654476754657,0.7]];

async function tierProbe() {
  const mod = await import('../../js/lm/bvviettiep.js');
  assert.equal(mod.default.build, mod.build);
  assert.equal(typeof mod.build, 'function');
  assert.deepEqual(Object.keys(mod.default).sort(), ['build', 'suppress']);
  const { makeCtx, LM_MODULES } = await import('../../js/lm/index.js');
  const { LM_POLY, LM_PARTS, LM_LOTS } = await import('../../js/landmark_polys.js');
  const { groundHeightNoDeck, isWater, ROADS_DT, ELEVATED_RI, BRIDGE_WAYS, BRIDGES } = await import('../../js/terrain.js');
  const { buildRoadNet } = await import('../../js/roadnet.js');
  const { workerImportSpecifiers } = await import('../../js/lm/idle_build.js');
  const tier = +process.env.HP_TIER, baseline = LEGACY[tier];
  const culturalPalace = LM_POLY.viettiep;
  assert.ok(culturalPalace && culturalPalace !== LM_POLY.bvviettiep, 'separate generated Cung Văn hóa footprint');
  const source = fs.readFileSync(path.join(ROOT, 'js/lm/bvviettiep.js'), 'utf8');
  for (const entry of workerImportSpecifiers(source)) assert.ok(entry.spec === 'three' || entry.spec.startsWith('.'), entry.spec);
  assert.doesNotMatch(source, /\bk\.offStreet\s*\(/);
  assert.equal(LM_MODULES.bvviettiep, undefined, 'NYAf alone owns registration');
  const generated = JSON.stringify([LM_POLY, LM_PARTS, LM_LOTS]);
  const deck = new Set(BRIDGE_WAYS.filter(b => b.kind === 'deck').flatMap(b => b.ri));
  const roadNet = buildRoadNet(ROADS_DT, { groundHeightNoDeck, isWater, LAND_H: 2, R: 1600, bridges: BRIDGES.slice(1), skipWay: i => ELEVATED_RI.has(i) && !deck.has(i) });
  function run(surfaceAt, metadata = false, absent = false) {
    const world = { lmMasses: [], facadeMats: [], roadNet: absent ? null : { surfaceAt } };
    const { k, pend } = makeCtx('bvviettiep', { key: 'bvviettiep', title: 'BV Hữu nghị Việt Tiệp' }, { world, LAND_H: 2, groundHeightNoDeck }, null);
    k.offStreet = () => { throw Error('worker offStreet must not be used'); };
    if (metadata) {
      const builder = k.builder;
      k.builder = opt => { const B = builder(opt); for (const method of ['poly', 'quad', 'flatPoly', 'box', 'box2', 'prism', 'lathe', 'cyl', 'sweep', 'tube', 'loft', 'wall', 'flatPolyZ']) B[method] = function () { return this; }; return B; };
    }
    const info = mod.build(k);
    assert.deepEqual(JSON.parse(JSON.stringify(info)), info, 'serializable build info');
    return { info, pend, k };
  }
  const queries = new Map();
  run((x, z) => { assert.ok(Number.isFinite(x) && Number.isFinite(z)); queries.set(x + ',' + z, [x, z]); return 0; }, true);
  assert.ok(queries.size > 0);
  const roads = new Map([...queries].map(([key, [x, z]]) => [key, roadNet.surfaceAt(x, z)]));
  assert.ok([...roads.values()].some(v => v > .02), 'real roads are present; null data cannot prove gates');
  const retryKeys = new Set();
  const retry = run((x, z) => { const key = x + ',' + z; assert.ok(roads.has(key), 'a third query pass would be necessary: ' + key); retryKeys.add(key); return roads.get(key); }, true);
  assert.deepEqual([...retryKeys], [...queries.keys()], 'exact first pass + one retry');
  const differentKeys = new Set();
  run((x, z) => { differentKeys.add(x + ',' + z); return .25; }, true);
  assert.deepEqual([...differentKeys], [...queries.keys()], 'queries are independent of returned values');
  const a = run(roadNet.surfaceAt), b = run(roadNet.surfaceAt);
  assert.deepEqual(retry.info, a.info, 'worker metadata equals real-road fallback');
  assert.deepEqual(retry.pend.solids, a.pend.solids);
  assert.deepEqual(retry.pend.colliders, a.pend.colliders);
  const digest = r => sha(JSON.stringify({ info: r.info, solids: r.pend.solids, colliders: r.pend.colliders, buffers: r.pend.builders.flatMap(B => [...B.bufs]) }));
  assert.equal(digest(a), digest(b), 'deterministic two-build geometry hash');
  const info = a.info;
  assert.equal(info.blocks, baseline.blocks);
  assert.ok(Math.abs(info.wallM - baseline.wallM) <= baseline.wallM * .02, `wall ${info.wallM} vs ${baseline.wallM}`);
  assert.ok(Math.abs(info.planterM - baseline.planterM) <= baseline.planterM * .02, `planter ${info.planterM} vs ${baseline.planterM}`);
  assert.deepEqual(info.gates, baseline.gates, 'all three OSM gate anchors retained');
  assert.deepEqual(info.mainBeam, baseline.mainBeam, 'main gate wall supports and road-safe piers');
  assert.equal(info.heightsProvisional, true);
  assert.equal(info.roadData, 'sampled'); assert.ok(info.roadNonzero > 0);
  assert.equal(a.pend.plants.length, 0); assert.equal(info.cars, 0); assert.equal(info.trees, 0);
  assert.ok(a.pend.solids.length >= baseline.blocks);
  assert.deepEqual(info.parts.map(p => p.id), LM_PARTS.bvviettiep.map(p => p.id));
  for (const p of info.parts) assert.ok(p.h >= 3.6 && p.h <= 16.8, 'unchanged provisional floor recipe');
  assert.equal(run(() => 0, true, true).info.roadData, 'absent', 'null roads are compatible, never a successful road proof');
  const s = mod.default.suppress;
  assert.deepEqual(s.names, NAMES); assert.equal(s.masses, 'all');
  assert.deepEqual(s.circles(), REMOVED_CIRCLES);
  for (const name of [...NAMES, 'lmp_bvviettiep_flat', 'lm_viettiep', 'trees', 'props_cars', 'lm_bvviettiep_extra']) assert.equal(s.groups({ name }), NAMES.includes(name));
  assert.ok(!s.circles().some(c => c[2] === .55 || c[2] === .85), 'car/tree colliders are excluded');
  const distance = (x, z, P) => {
    let inside = false, d = Infinity;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [ax, az] = P[j], [bx, bz] = P[i], dx = bx - ax, dz = bz - az;
      if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    return inside ? -d : d;
  };
  for (const g of info.gateLayout) {
    assert.ok(g.d < 1 && g.w >= 7.2);
    // A pedestrian/ambulance lane through each opening, with 0.45 m clearance.
    for (const u of [-1, 0, 1]) for (const n of [-1, 0, 1]) {
      const x = g.x + g.ux * u + g.nx * n, z = g.z + g.uz * u + g.nz * n;
      assert.ok(!a.pend.solids.some(s => distance(x, z, s.ring) < .45), g.kind + ' blocked by solid');
      assert.ok(!a.pend.colliders.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + .45), g.kind + ' blocked by collider');
    }
  }
  let tris = 0, calls = 0, vertices = 0, outside = 0;
  const bands = new Set(), nearTriangles = new Set(), coreTriangles = new Set();
  for (const B of a.pend.builders) {
    assert.equal(B.nearR, 400);
    for (const [key, buf] of B.bufs) {
      if (!buf.i.length) continue;
      calls++; tris += buf.i.length / 3; bands.add(buf.bk);
      assert.ok(buf.bk === 'near' || buf.bk === 'core');
      for (const values of [buf.p, buf.n, buf.c, buf.u]) assert.ok(values.every(Number.isFinite), key);
      for (let i = 0; i < buf.p.length; i += 3) {
        vertices++; if (distance(buf.p[i], buf.p[i + 2], LM_POLY.bvviettiep) > 15) outside++;
        assert.ok(distance(buf.p[i], buf.p[i + 2], culturalPalace) > 15, 'no Cung Văn hóa footprint');
        assert.ok(Math.abs(Math.hypot(...buf.n.slice(i, i + 3)) - 1) < .02, 'unit normals');
      }
      for (let i = 0; i < buf.i.length; i += 3) {
        const triangle = buf.i.slice(i, i + 3).map(index => { assert.ok(index >= 0 && index < buf.p.length / 3); return buf.p.slice(index * 3, index * 3 + 3).join(','); }).sort().join('|');
        (buf.bk === 'near' ? nearTriangles : coreTriangles).add(triangle);
      }
    }
  }
  assert.ok(outside <= vertices * .02, '98% within hospital polygon + 15 m');
  assert.deepEqual([...bands].sort(), ['core', 'near']);
  assert.ok(coreTriangles.size > 0, 'permanent far-visible core');
  assert.ok(![...nearTriangles].some(t => coreTriangles.has(t)), 'no doubled coplanar core/detail triangles');
  assert.equal(tris, info.trisBlocks + info.trisExtra, 'returned budget info agrees with actual buffers');
  assert.ok(tris <= baseline.trisBlocks + baseline.trisExtra, `${tris} > removed triangle scope`);
  assert.ok(calls <= baseline.calls, `${calls} > removed call scope`);
  assert.equal(generated, JSON.stringify([LM_POLY, LM_PARTS, LM_LOTS]), 'generated inputs remain read-only');
  console.log('NX126_TIER ' + JSON.stringify({ tier, info, tris, calls, vertices, outside, queries: queries.size, hash: digest(a) }));
}

// This hook is evidence only. It observes the real world immediately before freezeStatic.
// Candidate geometry is staged here for visual review; production registration belongs to NYAf.
async function preFreeze(scene, world, candidate) {
  window.__nx126World = world;
  window.__nx126Scene = scene;
  const names = ['lm_bvviettiep', 'lm_bvviettiep_far', 'lm_bvviettiep_wall', 'lm_bvviettiep_rail', 'lm_bvviettiep_sign', 'lm_bvviettiep_hedge'];
  const inventory = () => scene.children.filter(o => names.includes(o.name)).map(o => {
    const g = o.geometry;
    g.computeBoundingBox();
    return { name: o.name, tris: (g.index?.count ?? g.attributes.position.count) / 3, calls: Array.isArray(o.material) ? Math.max(1, g.groups.length) : 1,
      visible: o.visible, bounds: [g.boundingBox.min.toArray(), g.boundingBox.max.toArray()], farHide: o.userData.farHide,
      material: { name: o.material.name, emissiveMap: !!o.material.emissiveMap, map: !!o.material.map } };
  });
  window.__nx126Raw = { stats: { ...world.bvviettiep }, inventory: inventory(), gateCircles: world.__nx126GateCircles,
    layout: world.__nx126Layout, cars: world.bvvtLotCars, retainedCircles: world.__nx126RetainedCircles };
  if (candidate) {
    const { makeCtx } = await import('/js/lm/index.js');
    const { groundHeightNoDeck } = await import('/js/terrain.js');
    const { initKit } = await import('/js/lm/kit.js');
    const mod = await import('/js/lm/bvviettiep.js');
    initKit(world);
    const { k, pend } = makeCtx('bvviettiep', { key: 'bvviettiep', title: 'BV Hữu nghị Việt Tiệp', legacy: {} }, { world, LAND_H: 2, groundHeightNoDeck }, null);
    const samples = [];
    const road = k.roadAt;
    k.roadAt = (x, z) => { const v = road(x, z); samples.push([x, z, v]); return v; };
    const info = mod.build(k);
    const removed = scene.children.filter(o => mod.suppress.names.includes(o.name));
    for (const o of removed) scene.remove(o);
    const oldCircles = typeof mod.suppress.circles === 'function' ? mod.suppress.circles() : mod.suppress.circles;
    let removedCircles = 0;
    for (const [x, z, r] of oldCircles) for (const c of world.colliders) if (Math.abs(c.x - x) < .05 && Math.abs(c.z - z) < .05 && Math.abs(c.r - r) < .01) { c.x = c.z = 1e7; removedCircles++; }
    world.lmMasses = world.lmMasses.filter(m => m.key !== 'bvviettiep' || m.proc);
    const solids = world.__nx126Solids;
    for (let i = solids.length - 1; i >= 0; i--) if (solids[i].key === 'bvviettiep' && !solids[i].proc) solids.splice(i, 1);
    for (const { ring, h } of pend.solids) { world.__nx126Solid(ring, 'bvviettiep'); solids.at(-1).proc = true; world.lmMasses.push({ key: 'bvviettiep', ring, h, proc: true }); }
    for (const [x, z, r] of pend.colliders) world.colliders.push({ x, z, r });
    const meshes = [], calls = [];
    let tris = 0;
    for (const B of pend.builders) { const r = B.flush(scene, 'lmp_bvviettiep'); meshes.push(...r.meshes); calls.push(...r.calls); tris += r.tris; }
    window.__nx126Meshes = meshes;
    window.__nx126Candidate = { info, tris, calls, solids: pend.solids, colliders: pend.colliders, plants: pend.plants,
      removed: removed.map(o => o.name), removedCircles, retainedCars: world.bvvtLotCars.length,
      retainedCircles: world.__nx126RetainedCircles.filter(a => world.colliders.some(c => c.x === a[0] && c.z === a[1] && c.r === a[2])).length };
    window.__nx126Samples = samples;
  }
}

async function gpu() {
  assert.equal(option('base', BASE), BASE, 'GPU comparison must use the saved base');
  assert.equal(process.platform, 'darwin');
  assert.equal(process.arch, 'arm64');
  assert.equal(sha(sourceBlock(execFileSync('git', ['show', `${BASE}:js/world.js`], { cwd: ROOT, encoding: 'utf8', timeout: 30000, maxBuffer: 8 << 20 }))), SOURCE_SHA);
  const out = path.resolve(option('out', ''));
  assert.ok(out.includes('NYAe') && out !== ROOT);
  fs.mkdirSync(out, { recursive: true });
  const { acquireGpu, gpuChromeArgs } = await import('../../tools/qa/gpulock.mjs');
  const release = await acquireGpu('NX126 one native browser');
  const { PW_URL } = await import('../../tools/qa/pw.mjs');
  const { chromium } = await import(PW_URL);
  const port = 18936, cdpPort = 18937;
  let browser, context, page, candidate = false;
  const errors = [], requests = [], phases = [];
  const server = createServer((req, res) => {
    try {
      const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const file = path.resolve(ROOT, '.' + (name === '/' ? '/index.html' : name));
      if (!file.startsWith(ROOT) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
      const mime = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
      res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  const log = data => { console.log(JSON.stringify(data)); fs.appendFileSync(path.join(out, 'events.jsonl'), JSON.stringify(data) + '\n'); };
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, timeout: 60000,
      args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `--remote-debugging-port=${cdpPort}`, ...gpuChromeArgs()] });
    context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    page = await context.newPage();
    page.setDefaultTimeout(120000);
    page.on('pageerror', e => { errors.push({ phase: phases.at(-1), error: e.message }); log(errors.at(-1)); });
    page.on('console', m => { if (/\[landmarks\] BV|error/i.test(m.text()) || m.type() === 'error') log({ console: m.type(), text: m.text().slice(0, 1500) }); });
    page.on('response', r => { if (r.status() >= 400) requests.push({ phase: phases.at(-1), status: r.status(), path: new URL(r.url()).pathname }); });
    await page.addInitScript({ content: `window.__nx126PreFreeze = ${preFreeze.toString()};` });
    await page.route('**/js/main.js', async route => {
      const response = await route.fetch(); let body = await response.text();
      const needle = 'world.freezeStatic(!WEAK_GPU);';
      assert.equal(body.split(needle).length, 2, 'exact current freezeStatic needle');
      body = body.replace(needle, `await window.__nx126PreFreeze(scene, world, ${candidate});\n${needle}`);
      await route.fulfill({ response, body, headers: { ...response.headers(), 'content-type': 'application/javascript', 'cache-control': 'no-store' } });
    });
    await page.route('**/js/world.js', async route => {
      const response = await route.fetch(); let body = await response.text();
      assert.equal(sha(sourceBlock(body)), SOURCE_SHA, 'browser legacy hospital source pin');
      const a = 'if (LM_POLY.bvviettiep && LM_PARTS && LM_PARTS.bvviettiep) {';
      const b = '    // ---- (3) BÃI XE RỢP CÂY:';
      const c = '    world.bvvtLotCars = cars;';
      for (const needle of [a, b, c, '  world.lmMasses = [];']) assert.equal(body.split(needle).length, 2, needle);
      body = body.replace(a, a + '\n    const __nx126Start = colliders.length;');
      body = body.replace(b, '    world.__nx126GateCircles = colliders.slice(__nx126Start).map(c => [c.x,c.z,c.r]);\n    const __nx126RetainedStart = colliders.length;\n' + b);
      body = body.replace(c, '    world.__nx126RetainedCircles = colliders.slice(__nx126RetainedStart).map(c => [c.x,c.z,c.r]);\n    world.__nx126Layout = {pos:Pos,parts,gates:GATES};\n' + c);
      body = body.replace('  world.lmMasses = [];', '  world.__nx126Solids = _lmSolids; world.__nx126Solid = lmSolid;\n  world.lmMasses = [];');
      await route.fulfill({ response, body, headers: { ...response.headers(), 'content-type': 'application/javascript', 'cache-control': 'no-store' } });
    });
    async function boot(tier, phase) {
      phases.push(`${phase}-T${tier}`);
      const start = Date.now();
      await page.goto(`http://127.0.0.1:${port}/index.html?qa=1&quality=${tier === 3 ? 'full' : 'lite'}&time=10&timefreeze=1&weather=clear`, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await page.waitForFunction(() => window.__hp?.teleport && window.__nx126Raw, { timeout: 240000 });
      await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.querySelector('#appearanceChoice [data-gender="male"]')?.click(); document.getElementById('startBtn')?.click(); window.__hp.pinQuality(true); window.__hp.camOcclusion(false); });
      await page.waitForTimeout(2000);
      const actual = await page.evaluate(() => {
        const hp = window.__hp, gl = hp.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
        return { tier: hp.tier, gpu: hp.gpu, renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), raw: window.__nx126Raw, candidate: window.__nx126Candidate };
      });
      assert.equal(actual.tier, tier);
      assert.match(actual.renderer, /Apple|Metal/);
      assert.doesNotMatch(actual.renderer, /SwiftShader|llvmpipe|software|D3D11/i);
      fs.writeFileSync(path.join(out, `${phase}-T${tier}.json`), JSON.stringify({ base: BASE, sourceSha: SOURCE_SHA, ...actual }, null, 2));
      log({ phase, tier, renderer: actual.renderer, ms: Date.now() - start, stats: actual.raw.stats, candidate: actual.candidate && { info: actual.candidate.info, tris: actual.candidate.tris, calls: actual.candidate.calls } });
      return actual;
    }
    async function shots(tier, phase) {
      const poses = [
        ['near', -1070, 522.3, 1.15, .65, 210],
        ['far', -1070, 522.3, 1.15, .55, 620],
        ['roof-390', -1070, 522.3, 1.15, .7, 390],
        ['roof-410', -1070, 522.3, 1.15, .7, 410],
        ['main', -989.6, 547.7, 1.38, .12, 19],
        ['lot', -1009, 428.6, 1.4, .15, 23],
        ['south', -1027.3, 637.4, .22, .14, 24],
        ['north-parking', -1045, 434, -.5, .8, 100],
      ];
      const observations = [];
      for (const time of [10, 21]) for (const [name, x, z, yaw, pitch, dist] of poses) {
        await page.evaluate(({ x, z, yaw, pitch, dist, time }) => {
          const hp = window.__hp, ex = x + Math.sin(yaw) * dist, ez = z + Math.cos(yaw) * dist;
          hp.cine.stop(); hp.setTime(time / 24); hp.teleport(ex, ez, yaw, 0, .1);
          hp.camera.position.set(ex, hp.gh(x, z) + 2.2 + Math.tan(pitch) * dist, ez);
          hp.camera.lookAt(x, hp.gh(x, z) + 2.2, z); hp.cine.free(true);
          for (const d of document.querySelectorAll('dialog[open]')) d.close();
          for (const id of ['titleScreen', 'hud', 'dialogue', 'prompt', 'toast', 'banner', 'touchControls']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
        }, { x, z, yaw, pitch, dist, time });
        await page.waitForTimeout(850);
        const file = `${phase}-T${tier}-${time}-${name}.png`;
        await page.screenshot({ path: path.join(out, file), timeout: 30000 });
        observations.push(await page.evaluate(({ file }) => ({ file, player: window.__hp.pState.pos.toArray(), camera: window.__hp.camera.position.toArray(), meshes: (window.__nx126Meshes || []).map(m => ({ name: m.name, visible: m.visible, farHide: m.userData.farHide })) }), { file }));
      }
      fs.writeFileSync(path.join(out, `${phase}-T${tier}-shots.json`), JSON.stringify(observations, null, 2));
    }
    for (const tier of [3, 1]) { await boot(tier, 'base'); await shots(tier, 'base'); }
    fs.writeFileSync(path.join(out, 'base-ready'), BASE + '\n');
    log({ state: 'base measured; waiting for candidate-ready', pid: process.pid });
    const waitEnd = Date.now() + 1500000;
    while (!fs.existsSync(path.join(out, 'candidate-ready'))) { assert.ok(Date.now() < waitEnd, 'candidate readiness deadline'); await new Promise(r => setTimeout(r, 1000)); }
    candidate = true;
    for (const tier of [3, 1]) { await boot(tier, 'candidate'); await shots(tier, 'candidate'); }

    // Preserve the adapter source and execute the original tools in this same Chrome lifetime.
    const adapter = path.join(out, 'shared-launch-loader.mjs');
    const launchURL = new URL('../../tools/qa/launch.mjs', import.meta.url).href;
    fs.writeFileSync(adapter, `import fs from 'node:fs';\nexport async function load(url,ctx,next){\n if(url!==${JSON.stringify(launchURL)})return next(url,ctx);\n let s=fs.readFileSync(new URL(url),'utf8');\n const a=s.indexOf('  const br = await chromium.launch({'), b=s.indexOf('  // Optional repeatable QA randomness',a);\n if(a<0||b<a)throw Error('launch adapter anchors');\n s=s.slice(0,a)+'  const br = await chromium.connectOverCDP(process.env.NX126_CDP);\\n  const ctx = br.contexts()[0];\\n'+s.slice(b);\n s=s.replace('const pg = await ctx.newPage();','const pg = ctx.pages()[0];');\n const close='close: async () => { try { await br.close(); } finally { releaseGpu(); } },';\n if(!s.includes(close))throw Error('launch adapter close anchor');\n s=s.replace(close,'close: async () => { releaseGpu(); },');\n return {format:'module',source:s,shortCircuit:true};\n}\n`);
    const tools = {};
    for (const name of ['tools/qa/launch.mjs', 'tools/diag.mjs', 'tools/tour.mjs', 'tools/waterbfs.mjs']) tools[name] = sha(fs.readFileSync(path.join(ROOT, name)));
    fs.writeFileSync(path.join(out, 'tool-hashes.json'), JSON.stringify(tools, null, 2));
    async function originalTool(name, args, seconds) {
      const child = spawn(process.execPath, ['--experimental-loader', pathToFileURL(adapter).href, name, ...args], { cwd: ROOT, env: { ...process.env, NX126_CDP: `http://127.0.0.1:${cdpPort}` }, stdio: ['ignore', 'pipe', 'pipe'] });
      const stream = fs.createWriteStream(path.join(out, path.basename(name) + '.log'));
      child.stdout.pipe(stream); child.stderr.pipe(stream);
      const timer = setTimeout(() => child.kill('SIGTERM'), seconds * 1000);
      const code = await new Promise((resolve, reject) => { child.on('error', reject); child.on('exit', code => resolve(code)); });
      clearTimeout(timer); stream.end(); log({ originalTool: name, code }); return code;
    }
    const diag = await originalTool('tools/diag.mjs', ['--port', String(port), '--quality', 'lite'], 240);
    const tour = await originalTool('tools/tour.mjs', ['--port', String(port), '--quality', 'lite', '--out', path.join(out, 'tour'), '--wait', '100'], 300);
    const water = await originalTool('tools/waterbfs.mjs', [], 120);
    fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify({ base: BASE, sourceSha: SOURCE_SHA, oneBrowserLifetime: true, reusedPage: true, phases, errors, requests, tools: { diag, tour, water } }, null, 2));
    assert.equal(errors.length, 0, 'page errors');
    assert.equal(diag, 0, 'original diag'); assert.equal(tour, 0, 'original tour'); assert.equal(water, 0, 'original waterbfs');
  } finally {
    await browser?.close(); release(); await new Promise(resolve => server.close(resolve));
  }
}

if (process.argv.includes('--gpu')) await gpu();
else if (process.argv.includes('--tier-probe')) await tierProbe();
else {
  const { default: test } = await import('node:test');
  test('NX126 immutable hospital source pin', () => {
    assert.ok(gitHas(BASE, ROOT), 'NX126 requires its immutable Git base; missing input is a setup failure');
    const text = execFileSync('git', ['show', `${BASE}:js/world.js`], { cwd: ROOT, encoding: 'utf8', timeout: 30000, maxBuffer: 8 << 20 });
    assert.equal(sha(sourceBlock(text)), SOURCE_SHA);
    assert.equal(sha(sourceBlock(fs.readFileSync(path.join(ROOT, 'js/world.js'), 'utf8'))), SOURCE_SHA, 'legacy producer remains byte identical');
  });
  for (const tier of [3, 1]) test(`NX126 T${tier}: hospital builder preserves measured base and worker contract`, () => {
    const r = spawnSync(process.execPath, ['--import', './tests/net/register.mjs', SELF, '--tier-probe'], { cwd: ROOT, env: { ...process.env, HP_TIER: String(tier) }, encoding: 'utf8', timeout: 120000, maxBuffer: 8 << 20 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /NX126_TIER /);
  });
}
