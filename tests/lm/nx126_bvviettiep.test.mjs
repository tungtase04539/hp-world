// NX126: immutable legacy measurements come from the real browser, never the Node world stub.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createServer } from 'node:http';
import { pathHas } from '../helpers/env_gate.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const SELF = fileURLToPath(import.meta.url);
const BASE = '4a6cec43d890fe674ea30510b17592288dd67927';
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
  assert.equal(LM_MODULES.bvviettiep, 'bvviettiep.js', 'NYAf alone owns registration');
  const generated = JSON.stringify([LM_POLY, LM_PARTS, LM_LOTS]);
  const deck = new Set(BRIDGE_WAYS.filter(b => b.kind === 'deck').flatMap(b => b.ri));
  const roadNet = buildRoadNet(ROADS_DT, { groundHeightNoDeck, isWater, LAND_H: 2, R: 1600, bridges: BRIDGES.slice(1), skipWay: i => ELEVATED_RI.has(i) && !deck.has(i) });
  const drawnLabels = [], g = document.createElement('canvas').getContext('2d'), fillText = g.fillText;
  g.fillText = function(text,...args) { drawnLabels.push(String(text)); return fillText.call(this,text,...args); };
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
  const metadata = run((x, z) => { assert.ok(Number.isFinite(x) && Number.isFinite(z)); queries.set(x + ',' + z, [x, z]); return 0; }, true);
  assert.equal(queries.size, 0, 'hospital metadata must not round-trip road queries through the idle scheduler');
  assert.ok(drawnLabels.includes('BỆNH VIỆN HỮU NGHỊ VIỆT TIỆP'), 'the actual sign canvas retains its exact official uppercase name');
  g.fillText = fillText;
  const isolated = run(() => { throw Error('unexpected worker/main road query'); }, true);
  const a = run(roadNet.surfaceAt), b = run(roadNet.surfaceAt);
  assert.deepEqual(metadata.info, a.info, 'worker metadata equals fallback');
  assert.deepEqual(isolated.info, a.info, 'no road adapter or retry is needed');
  assert.deepEqual(metadata.pend.solids, a.pend.solids);
  assert.deepEqual(metadata.pend.colliders, a.pend.colliders);
  const digest = r => sha(JSON.stringify({ info: r.info, solids: r.pend.solids, colliders: r.pend.colliders, buffers: r.pend.builders.flatMap(B => [...B.bufs]) }));
  assert.equal(digest(a), digest(b), 'deterministic two-build geometry hash');
  const info = a.info;
  assert.equal(info.blocks, baseline.blocks);
  assert.ok(Math.abs(info.wallM - baseline.wallM) <= baseline.wallM * .02, `wall ${info.wallM} vs ${baseline.wallM}`);
  assert.ok(Math.abs(info.planterM - baseline.planterM) <= baseline.planterM * .02, `planter ${info.planterM} vs ${baseline.planterM}`);
  assert.deepEqual(info.gates, baseline.gates, 'all three OSM gate anchors retained');
  assert.deepEqual(info.mainBeam, baseline.mainBeam, 'main gate wall supports and road-safe piers');
  assert.equal(info.heightsProvisional, true);
  assert.equal(info.roadData, 'local-roads'); assert.ok(info.roadNonzero > 0);
  assert.ok(info.roadSamples > 0 && info.roadSamples <= 32768, 'bounded local point-to-road work');
  assert.equal(a.pend.plants.length, 0); assert.equal(info.cars, 0); assert.equal(info.trees, 0);
  assert.ok(a.pend.solids.length >= baseline.blocks);
  assert.deepEqual(info.parts.map(p => p.id), LM_PARTS.bvviettiep.map(p => p.id));
  for (const p of info.parts) assert.ok(p.h >= 3.6 && p.h <= 16.8, 'unchanged provisional floor recipe');
  assert.deepEqual(run(() => 0, true, true).info, info, 'generated road facts do not depend on worker/main road adapters');
  for (const poly of [[[NaN,0],[0,0],[0,1]], Array.from({length:257},()=>[0,0])]) {
    assert.throws(() => mod.build({...a.k,poly}), /hospital invalid road-test boundary/, 'invalid input fails before a road query/retry');
  }
  assert.throws(() => mod.build({...a.k,poly:[[-7000,-7000],[20000,0],[0,20000]]}), /hospital local road data unavailable or excessive/, 'oversized local road work fails loudly');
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

// Exercise the actual registration, worker, installer and publisher without
// rendering the rest of the city. NYAeF permits createLandmarkWorker for this
// smoke; native GPU rendering and the real game __hp remain in --gpu below.
async function workerFixture({ names, circles }) {
  const THREE = await import('/lib/three.module.js');
  const { buildProcLandmarks } = await import('/js/lm/index.js');
  const { LM_PARTS } = await import('/js/landmark_polys.js');
  const { groundHeightNoDeck } = await import('/js/terrain.js');
  const scene = new THREE.Scene(), neighbor = new THREE.Group();
  neighbor.name = 'lm_viettiep'; scene.add(neighbor);
  for (const name of names) { const old = new THREE.Group(); old.name = name; scene.add(old); }
  const masses = LM_PARTS.bvviettiep.map(p => ({ key:'bvviettiep', ring:p.ring, h:4 }));
  const lmSolids = masses.map(m => ({ ...m }));
  const colliders = circles.map(([x,z,r]) => ({x,z,r}));
  const retainedCollider = {x:0,z:0,r:1}; colliders.push(retainedCollider);
  let roadQueries = 0;
  const world = { lmMasses:masses, facadeMats:[], roadNet:{surfaceAt(){roadQueries++;return 0;}} };
  const state = await buildProcLandmarks(scene, {
    world, LAND_H:2, groundHeightNoDeck, lmSolids, colliders,
    lmSolid(ring,key){lmSolids.push({ring,key});},
    addCollider(x,z,r){colliders.push({x,z,r});},
  });
  state.releaseIdle(); await state.done;
  if (state.error) throw Error(state.error);
  window.__nx126Result = {
    tier:state.tier, fallback:state.fallback, info:state.built.bvviettiep,
    published:Object.hasOwn(state.built,'bvviettiep'), sourceHash:state.sourceHash,
    wire:window.__nx126Wire.filter(x=>x.name==='bvviettiep'), roadQueries,
    legacyMeshes:scene.children.filter(x=>/^lm_bvviettiep(?:_|$)/.test(x.name)).map(x=>x.name),
    meshes:scene.children.filter(x=>x.name.startsWith('lmp_bvviettiep')).map(x=>({name:x.name,farHide:x.userData.farHide})),
    neighborRetained:scene.children.includes(neighbor),
    colliderRetained:colliders.includes(retainedCollider)&&retainedCollider.x===0,
    oldCirclesRemoved:colliders.slice(0,circles.length).every(c=>c.x===1e7&&c.z===1e7),
    massesInstalled:world.lmMasses.every(m=>m.proc)&&world.lmMasses.length===state.built.bvviettiep.solids,
  };
}

// A disposable registration is served from copied files. Production registry,
// TARGETS, A11 and XB9 stay untouched; the future owner must add both records.
async function registeredBrowser({ acceptance = false, workerSmoke = false } = {}) {
  const shared = workerSmoke ? null : option('cdp', process.env.NX126_CDP);
  if(acceptance)assert.ok(shared,'--gpu requires --cdp for the retained gpulock browser lifetime');
  const suppliedOut = option('out', null);
  const out = suppliedOut ? path.resolve(suppliedOut) : fs.mkdtempSync(path.join(ROOT, 'out/nx126-smoke-'));
  fs.mkdirSync(out, { recursive: true });
  const overlay = fs.mkdtempSync(path.join(out, 'registered-'));
  const copied = ['js/lm/registry.js', 'js/lm/index.js'];
  for (const name of copied) {
    let text = fs.readFileSync(path.join(ROOT, name), 'utf8');
    const needle = name.endsWith('registry.js') ? 'export const LM_MODULES = {' : 'export const TARGETS = {';
    assert.equal(text.split(needle).length, 2, 'disposable registration anchor');
    text = text.replace(needle, needle + (name.endsWith('registry.js')
      ? "\n  bvviettiep: 'bvviettiep.js',"
      : "\n  bvviettiep: { key: 'bvviettiep', title: 'Bệnh viện Hữu nghị Việt Tiệp', legacy: {} },"));
    const file = path.join(overlay, name);
    fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text);
  }
  const mime = { '.html':'text/html', '.js':'application/javascript', '.mjs':'application/javascript', '.json':'application/json', '.wasm':'application/wasm', '.css':'text/css', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.png':'image/png', '.webp':'image/webp', '.glb':'model/gltf-binary' };
  const assetSha = /export const ASSETS_SHA = '([a-f0-9]{40})'/.exec(fs.readFileSync(path.join(ROOT,'js/assets.js'),'utf8'))[1];
  const binaries = new Map();
  const server = createServer((req, res) => {
    try {
      const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const rel = name === '/' ? 'index.html' : name.slice(1);
      if(workerSmoke && rel==='index.html') {
        const fixture = JSON.stringify({names:LEGACY[3].inventory.map(([name])=>name),circles:REMOVED_CIRCLES});
        res.writeHead(200,{'content-type':'text/html','cache-control':'no-store'}).end(`<!doctype html><meta charset="utf-8">
<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>
<script type="module">(${workerFixture.toString()})(${fixture}).catch(e=>{window.__nx126Error=String(e)+'\\n'+e.stack;});</script>`);
        return;
      }
      const file = path.resolve(copied.includes(rel) ? overlay : ROOT, rel);
      assert.ok(file.startsWith(ROOT + path.sep) || file.startsWith(overlay + path.sep));
      if(!fs.existsSync(file) && /^(?:assets|assets_lite)\/[\w./-]+\.(?:glb|png|webp|ogg)$/.test(rel)) {
        if(!binaries.has(rel)) {
          try { binaries.set(rel,execFileSync('git',['show',`${assetSha}:${rel}`],{cwd:ROOT,timeout:30000,maxBuffer:128<<20,stdio:['ignore','pipe','pipe']})); }
          catch { binaries.set(rel,null); }
        }
        const bytes=binaries.get(rel);
        if(bytes){res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store'}).end(bytes);return;}
      }
      assert.ok(fs.statSync(file).isFile());
      res.writeHead(200, { 'content-type':mime[path.extname(file)] || 'application/octet-stream', 'cache-control':'no-store' });
      fs.createReadStream(file).pipe(res);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const port = server.address().port;
  const { PW_URL } = await import('../../tools/qa/pw.mjs');
  const { chromium } = await import(PW_URL);
  const chromePath = process.env.CHROME_PATH || chromium.executablePath();
  if(workerSmoke)assert.ok(pathHas(chromePath),'NX126 real-worker smoke requires Chromium (CHROME_PATH)');
  const gpu = workerSmoke ? null : await import('../../tools/qa/gpulock.mjs');
  const release = shared || workerSmoke ? () => {} : await gpu.acquireGpu('NX126 registered boot');
  let browser;
  const contexts = [], records = [], observations = [], errors = [], missing = [], logs = [];
  const log = value => { console.log('NX126_BROWSER ' + JSON.stringify(value)); };
  try {
    browser = shared ? await chromium.connectOverCDP(shared) : await chromium.launch({ executablePath:chromePath, headless:true, timeout:60000,
      args:workerSmoke ? [
        ...(process.platform === 'linux' ? ['--no-sandbox'] : []), '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
      ] : [...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', ...gpu.gpuChromeArgs()] });
    async function boot(tier, fallback = false, phone = false) {
      const phase = `T${tier}-${fallback ? 'fallback' : 'worker'}`;
      const context = await browser.newContext({ viewport:workerSmoke ? {width:640,height:360} : phone ? {width:390,height:844} : {width:1440,height:900}, deviceScaleFactor:phone ? 3 : 1,
        hasTouch:phone, isMobile:phone, serviceWorkers:'block' }); contexts.push(context);
      await context.addInitScript(({fallback}) => {
        window.__nx126Wire = [];
        const Native = window.Worker;
        window.Worker = class extends Native {
          constructor(url, options) {
            if (fallback && options?.name === 'hp3d-landmarks') throw Error('NX126 explicit fallback QA');
            super(url, options);
            this.landmark = options?.name === 'hp3d-landmarks'; this.sent = new Map();
            if (this.landmark) this.addEventListener('message', ({data}) => {
              const sent = this.sent.get(data.id), r = data.result;
              window.__nx126Wire.push({ type:sent?.type, name:sent?.name, ms:performance.now() - (sent?.at ?? performance.now()), error:data.error,
                queries:r?.queries?.length ?? 0, jsonBytes:new TextEncoder().encode(JSON.stringify(data)).byteLength,
                transferBytes:[...new Set([...(r?.buffers ?? []).flatMap(b=>['p','n','c','u','i'].map(k=>b[k]?.buffer)),
                  ...(r?.materials ?? []).flatMap(m=>Object.values(m.textures).map(t=>t.pixels?.buffer))].filter(Boolean))].reduce((n,b)=>n+b.byteLength,0),
                workerMs:r?.workerMs ?? 0, plan:!!r?.plan });
            });
          }
          postMessage(data, ...rest) {
            if (this.landmark) this.sent.set(data.id, {type:data.type,name:data.name || data.data?.name,at:performance.now()});
            return super.postMessage(data, ...rest);
          }
        };
      }, {fallback});
      const page = await context.newPage();
      page.on('console', m => { if (m.text().startsWith('[lmproc] bvviettiep ')) logs.push({phase,text:m.text()}); });
      page.on('pageerror', e => errors.push({phase,error:e.message}));
      page.on('response', r => { if(r.status() >= 400) missing.push({phase,status:r.status(),path:new URL(r.url()).pathname}); });
      const start = Date.now();
      const modules = acceptance && !fallback ? 'all' : 'only:bvviettiep';
      await page.goto(`http://127.0.0.1:${port}/index.html?qa=1&quality=${tier === 3 ? 'full' : 'lite'}&lmproc=${modules}&time=10&timefreeze=1&weather=clear`, {waitUntil:'domcontentloaded',timeout:60000});
      if(workerSmoke) {
        await page.waitForFunction(()=>window.__nx126Result||window.__nx126Error,null,{timeout:60000});
        assert.equal(await page.evaluate(()=>window.__nx126Error),undefined);
        const actual = await page.evaluate(()=>window.__nx126Result), readyMs = Date.now()-start;
        assert.ok(readyMs<60000,'registered hospital must boot and publish within 60 s');
        assert.ok(logs.some(l=>l.phase===phase),'real [lmproc] bvviettiep publication log');
        assert.equal(actual.tier,tier); assert.equal(actual.fallback,false);
        assert.equal(actual.published,true); assert.match(actual.sourceHash,/^[a-f0-9]{64}$/);
        assert.equal(actual.info.blocks,25); assert.ok(Math.abs(actual.info.wallM-245.4)<=245.4*.02);
        assert.deepEqual(actual.info.gates,LEGACY[tier].gates); assert.deepEqual(actual.info.mainBeam,LEGACY[tier].mainBeam);
        assert.equal(actual.roadQueries,0);
        assert.equal(actual.wire.reduce((n,x)=>n+x.queries,0),0,'no road query/retry round trip');
        assert.ok(actual.wire.some(x=>x.type==='plan'&&x.plan)); assert.ok(actual.wire.some(x=>x.type==='build'));
        assert.ok(actual.wire.every(x=>!x.error)); assert.equal(actual.legacyMeshes.length,0);
        assert.equal(actual.info.removed.objects,LEGACY[tier].inventory.length);
        assert.equal(actual.info.removed.colliders,REMOVED_CIRCLES.length);
        assert.equal(actual.oldCirclesRemoved,true); assert.equal(actual.massesInstalled,true);
        assert.equal(actual.neighborRetained,true); assert.equal(actual.colliderRetained,true);
        assert.equal(actual.meshes.length,actual.info.meshes); assert.ok(actual.meshes.length>0);
        assert.ok(actual.meshes.some(m=>m.farHide)&&actual.meshes.some(m=>!m.farHide));
        const record={phase,readyMs,...actual}; records.push(record); log(record);
        return {page,context,record};
      }
      await page.waitForFunction(() => window.__hp?.teleport && Object.hasOwn(window.__hp.world.lmProc.built, 'bvviettiep'), null, {timeout:60000});
      const readyMs = Date.now() - start;
      assert.ok(readyMs < 60000, 'registered hospital must boot and publish within 60 s');
      assert.ok(logs.some(l => l.phase === phase), 'real [lmproc] bvviettiep publication log');
      await page.evaluate(() => {
        const hp = window.__hp;
        for (const d of document.querySelectorAll('dialog[open]')) d.close();
        document.querySelector('#appearanceChoice [data-gender="male"]')?.click(); document.getElementById('startBtn')?.click();
        document.getElementById('rotateDismiss')?.click();
        hp.pinQuality(true); hp.camOcclusion(false);
      });
      const actual = await page.evaluate(() => {
        const hp=window.__hp, state=hp.world.lmProc, gl=hp.renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
        return {tier:hp.tier,gpu:hp.gpu,renderer:ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
          fallback:state.fallback,info:state.built.bvviettiep,wire:window.__nx126Wire.filter(x=>x.name==='bvviettiep'),
          measures:performance.getEntriesByType('measure').filter(x=>x.name.endsWith(':bvviettiep')).map(x=>({name:x.name,ms:x.duration})),
          publishSliceMs:performance.getEntriesByName('lm:publish-slice').reduce((n,x)=>n+x.duration,0),
          legacyMeshes:hp.scene.children.filter(x=>/^lm_bvviettiep(?:_|$)/.test(x.name)).map(x=>x.name),
          cullCenter:hp.scene.children.find(x=>x.name.startsWith('lmp_bvviettiep')&&x.userData.farHide)?.userData.farHide,
          cars:hp.world.bvvtLotCars?.length};
      });
      assert.equal(actual.tier,tier); assert.equal(actual.fallback,fallback);
      assert.doesNotMatch(actual.renderer,/SwiftShader|llvmpipe|software/i);
      if(process.platform==='darwin')assert.match(actual.renderer,/Apple|Metal/);
      assert.equal(actual.info.blocks,25); assert.ok(Math.abs(actual.info.wallM-245.4)<=245.4*.02);
      assert.equal(actual.legacyMeshes.length,0); assert.equal(actual.cars,40);
      assert.equal(actual.wire.reduce((n,x)=>n+x.queries,0),0,'no road query/retry round trip');
      if(!fallback){assert.ok(actual.wire.some(x=>x.type==='plan'&&x.plan));assert.ok(actual.wire.some(x=>x.type==='build'));}
      const record={phase,readyMs,...actual}; records.push(record); log(record);
      return {page,context,record};
    }
    async function originalTools(page) {
      // Node 24 synchronous hooks run after the Mac preload. Only transport and
      // screenshot storage are adapted: reuse this live page and retain the
      // tour's full pose/visibility diagnostics within the eight-image limit.
      const adapter = path.join(overlay,'shared-tools.mjs');
      const launchURL = new URL('../../tools/qa/launch.mjs',import.meta.url).href;
      function sharedToolAdapter(launchURL) {
        registerHooks({load(url,ctx,next) {
          if(url!==launchURL)return next(url,ctx);
          let s=fs.readFileSync(new URL(url),'utf8');
          const a=s.indexOf('  const br = await chromium.launch({'),b=s.indexOf('  // Optional repeatable QA randomness',a);
          if(a<0||b<a)throw Error('shared launch anchors');
          s=s.slice(0,a)+`  const br = await chromium.connectOverCDP(process.env.NX126_CDP);
  const ctx = br.contexts().find(c=>c.pages().some(p=>p.url()===process.env.NX126_SHARED_PAGE));
  if(!ctx)throw Error('shared registered page missing');
`+s.slice(b);
          const r=s.indexOf('  const releaseGpu = software'),re=s.indexOf('\n',r);
          if(r<0)throw Error('shared lease anchor');
          s=s.slice(0,r)+'  const releaseGpu = () => {};'+s.slice(re);
          s=s.replace('const pg = await ctx.newPage();',`const pg = ctx.pages().find(p=>p.url()===process.env.NX126_SHARED_PAGE);
  if(process.env.NX126_TOUR_POSES)pg.screenshot=async opt=>{
    const pose=await pg.evaluate(()=>({camera:window.__hp.camera.position.toArray(),tier:window.__hp.tier,gpu:window.__hp.gpu}));
    fs.appendFileSync(process.env.NX126_TOUR_POSES,JSON.stringify({name:path.basename(opt.path),...pose})+'\\n');
    return Buffer.alloc(0);
  };`);
          const n=s.indexOf('  await pg.goto('),e=s.indexOf('\n',n);
          if(n<0)throw Error('shared navigation anchor');
          s=s.slice(0,n)+'  // Reuse the booted registered world.'+s.slice(e);
          return {format:'module',source:'import fs from "node:fs";\n'+s,shortCircuit:true};
        }});
      }
      fs.writeFileSync(adapter, `import {registerHooks} from 'node:module';\nimport fs from 'node:fs';\n(${sharedToolAdapter.toString()})(${JSON.stringify(launchURL)});\n`);

      const result = {};
      for (const [name,args,seconds] of [
        ['tools/diag.mjs',['--port',String(port),'--quality','lite','--settle','1000'],120],
        ['tools/tour.mjs',['--port',String(port),'--quality','lite','--out',path.join(out,'tour'),'--wait','50'],180],
        ['tools/waterbfs.mjs',[],60],
      ]) {
        const child=spawn(process.execPath,['--import',adapter,name,...args],{cwd:ROOT,env:{...process.env,NX126_CDP:shared,NX126_SHARED_PAGE:page.url(),NX126_TOUR_POSES:path.join(out,'tour-poses.jsonl')},stdio:['ignore','pipe','pipe']});
        const stream=fs.createWriteStream(path.join(out,path.basename(name)+'.log'));child.stdout.pipe(stream);child.stderr.pipe(stream);
        const timer=setTimeout(()=>child.kill('SIGTERM'),seconds*1000);
        result[name]=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',(code,signal)=>resolve({code,signal}));});
        clearTimeout(timer);await new Promise(resolve=>stream.end(resolve));log({tool:name,...result[name]});
      }
      return result;
    }
    async function shot(page, name, {x,z,yaw,pitch,dist,time=10}) {
      await page.evaluate(({x,z,yaw,pitch,dist,time})=>{
        const hp=window.__hp, ex=x+Math.sin(yaw)*dist,ez=z+Math.cos(yaw)*dist;
        hp.cine.stop();hp.setTime(time/24);hp.teleport(ex,ez,yaw,0,.1);hp.player.group.visible=false;
        hp.camera.position.set(ex,hp.gh(x,z)+2.2+Math.tan(pitch)*dist,ez);hp.camera.lookAt(x,hp.gh(x,z)+2.2,z);hp.cine.free(true);
        for(const d of document.querySelectorAll('dialog[open]'))d.close();
        document.getElementById('rotateDismiss')?.click();
        document.querySelector('.coach-hint button')?.click();
        for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','demoToolbar']){const el=document.getElementById(id);if(el)el.style.display='none';}
      },{x,z,yaw,pitch,dist,time});
      await page.waitForTimeout(1000);
      const state=await page.evaluate(()=>{
        const hp=window.__hp,info=hp.world.lmProc.built.bvviettiep;
        return {tier:hp.tier,gpu:hp.gpu,dpr:devicePixelRatio,viewport:[innerWidth,innerHeight],camera:hp.camera.position.toArray(),player:hp.pState.pos.toArray(),
          meshes:hp.scene.children.filter(x=>x.name.startsWith('lmp_bvviettiep')).map(x=>({name:x.name,visible:x.visible,farHide:x.userData.farHide})),
          parts:info.blocks,wallM:info.wallM};
      });
      assert.ok(state.meshes.length>0,'registered candidate geometry is present');
      const core=state.meshes.filter(m=>!m.farHide),near=state.meshes.filter(m=>m.farHide);
      assert.ok(core.length>0&&core.every(m=>m.visible),'permanent roofs/core');
      assert.ok(near.length>0,'real near band');
      if(name.includes('390'))assert.ok(near.every(m=>m.visible),'near band at 390 m');
      if(name.includes('410'))assert.ok(near.every(m=>!m.visible),'near band hidden at 410 m');
      await page.screenshot({path:path.join(out,name+'.png'),timeout:30000}); observations.push({name,...state});
    }
    const t3=await boot(3);
    if(acceptance){
      const center={x:t3.record.cullCenter.x,z:t3.record.cullCenter.z,yaw:1.15,pitch:.7};
      for(const dist of [390,410])await shot(t3.page,`T3-roof-${dist}`,{...center,dist});
      await shot(t3.page,'T3-main-PC-10h',{x:-989.6,z:547.7,yaw:1.38,pitch:.12,dist:19});
      await shot(t3.page,'T3-south-gate',{x:-1027.3,z:637.4,yaw:.22,pitch:.14,dist:24});
      await shot(t3.page,'T3-lot-gate-north-parking',{x:-1009.3,z:428.6,yaw:-1.4,pitch:.8,dist:75});
    }
    await t3.context.close();
    let tools;
    if(workerSmoke){const t1=await boot(1);await t1.context.close();}
    if(acceptance){
      const t1=await boot(1);
      const center={x:t1.record.cullCenter.x,z:t1.record.cullCenter.z,yaw:1.15,pitch:.7};
      for(const dist of [390,410])await shot(t1.page,`T1-roof-${dist}`,{...center,dist});
      if(shared)tools=await originalTools(t1.page);
      await t1.context.close();
      const phone=await boot(1,false,true);
      await shot(phone.page,'T1-main-phone-21h',{x:-989.6,z:547.7,yaw:1.38,pitch:.12,dist:19,time:21});
      await phone.context.close();
      for(const tier of [3,1]){const run=await boot(tier,true);await run.context.close();}
    }
    const summary={base:BASE,oneBrowserLifetime:true,shared:!!shared,records,observations,errors,missing,logs,tools};
    fs.writeFileSync(path.join(out,'browser-summary.json'),JSON.stringify(summary,null,2));
    assert.equal(errors.length,0,'page errors: '+JSON.stringify(errors));
    if(workerSmoke)assert.deepEqual(missing,[],'real-worker fixture has no missing inputs');
    if(acceptance){
      assert.equal(observations.length,8,'bounded A3 screenshot set');
      assert.ok(tools,'original QA tool sequence must run in the retained browser');
      for(const [name,result] of Object.entries(tools))assert.equal(result.code,0,name+': '+JSON.stringify(result));
    }
    return summary;
  } finally {
    for(const context of contexts)await context.close().catch(()=>{});
    await browser?.close(); release(); await new Promise(resolve=>server.close(resolve));
    fs.rmSync(overlay,{recursive:true,force:true});
    if(!suppliedOut)fs.rmSync(out,{recursive:true,force:true});
  }
}

if (process.argv.includes('--gpu')) await registeredBrowser({ acceptance: true });
else if (process.argv.includes('--boot-smoke')) await registeredBrowser({workerSmoke:true});
else if (process.argv.includes('--tier-probe')) await tierProbe();
else {
  const { default: test } = await import('node:test');
  test('NX126 immutable hospital source pin', () => {
    // SOURCE_SHA is the reviewed base block's immutable digest. Checking the
    // current block needs no historical Git object in a snapshot-only checkout.
    assert.equal(sha(sourceBlock(fs.readFileSync(path.join(ROOT, 'js/world.js'), 'utf8'))), SOURCE_SHA, 'legacy producer remains byte identical');
  });
  test('NX126 has no new translation debt outside the reviewed proper names', async () => {
    const {scanJsLiterals} = await import('../../tools/check_i18n_js.mjs');
    const {properNames} = JSON.parse(fs.readFileSync(path.join(ROOT,'tools/i18n_js_baseline.json'),'utf8'));
    const source = fs.readFileSync(path.join(ROOT,'js/lm/bvviettiep.js'),'utf8');
    assert.deepEqual(scanJsLiterals(source,{file:'js/lm/bvviettiep.js',properNames}),[]);
  });
  test('NX126 registered boot: real worker publishes before 60 seconds', { timeout: 180000 }, async () => {
    const r = spawnSync(process.execPath, [SELF,'--boot-smoke'], { cwd: ROOT, env:process.env, encoding: 'utf8', timeout: 175000, maxBuffer: 4 << 20 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /NX126_BROWSER /);
  });
  for (const tier of [3, 1]) test(`NX126 T${tier}: hospital builder preserves measured base and worker contract`, () => {
    const r = spawnSync(process.execPath, ['--import', './tests/net/register.mjs', SELF, '--tier-probe'], { cwd: ROOT, env: { ...process.env, HP_TIER: String(tier) }, encoding: 'utf8', timeout: 120000, maxBuffer: 8 << 20 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /NX126_TIER /);
  });
}
