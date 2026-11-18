// NX125: the browser measures immutable world geometry; Node's world import is a stub.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
// Only the explicitly requested --gpu lane needs a native browser or Git base.
// The shared environment helper checks a path; all geometry fixtures stay here.
import { pathHas } from '../helpers/env_gate.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const BASE = '9dbfd2be83dc934bc32eee0ee7d57a650f24f68f';
const SOURCE_SHA = 'af7b969c18d29b87d7691f2435c0015eeb29d787fa7c99abc4a1cfe086421eb7';
const KEYS = ['thcsnq', 'thcstp'];
const TITLES = ['THCS NGÔ QUYỀN', 'THCS TRẦN PHÚ'];
// Immutable browser measurements, before freeze; flags and all vegetation excluded.
const LEGACY = { thcsnq: { triangles: 188, calls: 7 }, thcstp: { triangles: 188, calls: 7 } };
const ANALYSED = { thcsnq: 284, thcstp: 252 };
const sha = s => createHash('sha256').update(s).digest('hex');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
function anchored(source) {
  source = source.replace(/\r\n/g, '\n');
  const start = source.indexOf('  function schoolCompound(key, label) {');
  const last = "  schoolCompound('thcstp', 'THCS TRẦN PHÚ');";
  const end = source.indexOf(last, start);
  assert.ok(start >= 0 && end > start, 'schoolCompound through both calls: text anchors');
  const slice = source.slice(start, end + last.length);
  assert.equal(sha(slice), SOURCE_SHA, 'normalized legacy source is immutable');
  return slice;
}

// Independent geometry oracle, also used to locate the exact old gate and all
// five candidate trees, whether or not landmarkHit permitted planting them.
function inside([x, z], P) {
  let yes = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[j], b = P[i];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}
function edgeDistance(p, P) {
  return Math.min(...P.map((a, i) => {
    const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
  }));
}
const distance = (p, P) => inside(p, P) ? 0 : edgeDistance(p, P);
function legacyLayout(P, F, o, key) {
  let best;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    let n = [u[1], -u[0]], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (inside([mid[0] + n[0] * .05, mid[1] + n[1] * .05], P)) n = n.map(x => -x);
    const score = L * Math.max(0, n[0] * F[0] + n[1] * F[1]);
    if (!best || score > best.score) best = { i, a, L, u, n, score };
  }
  const at = (t, d) => best.a.map((v, i) => v + best.u[i] * (best.L / 2 + t) - best.n[i] * d);
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const th = Math.atan2(F[0], F[1]), gate = at(0, 1.2);
  const posts = [-4.4, 4.4].map(x => [gate[0] + x * Math.cos(th), gate[1] - x * Math.sin(th), .6]);
  return { ...best, gate, posts, pole: at(0, 9), candidates: Array.from({ length: 5 }, (_, i) =>
    at((hash(i, key.length) - .5) * o.hv * 1.1, 14 + hash(i, 17) * Math.max(4, o.hu * 2 - 34))) };
}

async function tierChecks() {
  await import('../net/register.mjs');
  const T = await import('three');
  const { makeCtx, obbOf } = await import('../../js/lm/index.js');
  const { Builder, initKit, HI } = await import('../../js/lm/kit.js');
  const { workerImportSpecifiers } = await import('../../js/lm/idle_build.js');
  const { convertLandmarkBuffers } = await import('../../js/gfx/lm/convert.js');
  const { LM_POLY } = await import('../../js/landmark_polys.js');
  const { LM_FACE } = await import('../../js/mapdata.js');
  const { groundHeightNoDeck } = await import('../../js/terrain.js');
  const createCanvas = document.createElement.bind(document);
  document.createElement = (...args) => {
    const cv = createCanvas(...args), get = cv.getContext.bind(cv); cv.nx125Text = [];
    cv.getContext = (...args) => new Proxy(get(...args), { get(target, key) {
      const value = target[key];
      if (key === 'fillText') return (...a) => { cv.nx125Text.push(a[0]); return value.apply(target, a); };
      return typeof value === 'function' ? value.bind(target) : value;
    }, set(target, key, value) { target[key] = value; return true; } });
    return cv;
  };
  const tier = +process.env.HP_TIER;
  assert.equal(HI, tier === 3, 'fresh tier process');
  anchored(read('js/world.js'));
  const make = (key, roadNet = null) => {
    const world = { lmMasses: [], facadeMats: [], roadNet }; initKit(world);
    return { ...makeCtx(key, { key, title: TITLES[KEYS.indexOf(key)] }, { world, LAND_H: 2, groundHeightNoDeck }, null), world };
  };
  const snap = c => c.pend.builders.flatMap(B => [...B.bufs.values()]);
  const results = [];
  for (const key of KEYS) {
    const mod = await import('../../js/lm/' + key + '.js');
    assert.equal(mod.default.build, mod.build);
    assert.deepEqual(Object.keys(mod.default).sort(), ['build', 'suppress']);
    const s = mod.default.suppress, P = LM_POLY[key], old = legacyLayout(P, LM_FACE[key], obbOf(P), key);
    assert.deepEqual(Object.keys(s).sort(), ['circles', 'groups', 'masses', 'names']);
    assert.equal(s.masses, 'all'); assert.deepEqual(s.names, ['lm_' + key]);
    assert.deepEqual(s.circles(), old.posts);
    const gate = new T.Group();
    const sizes = [[.9, 3.6, .9], [.9, 3.6, .9], [7.8, 1.2, 1], [14, 1.4, .4], [14, 1.4, .4]];
    const positions = [[-4.4, 1.8, 0], [4.4, 1.8, 0], [0, 3.9, 0], [-11.5, .7, 0], [11.5, .7, 0]];
    sizes.forEach((size, i) => { const m = new T.Mesh(new T.BoxGeometry(...size)); m.position.set(...positions[i]); gate.add(m); });
    gate.position.set(old.gate[0], 2, old.gate[1]); gate.rotation.y = Math.atan2(LM_FACE[key][0], LM_FACE[key][1]);
    assert.equal(s.groups(gate), true);
    for (const mutate of [g => { g.name = 'lmp_' + key; }, g => { g.name = 'neighbor'; },
      g => { g.position.x += .1; }, g => { g.children[0].position.x += .1; },
      g => { g.rotation.y += .1; }, g => { g.children.pop(); },
      g => { g.children[0].geometry = new T.BoxGeometry(2, 3.6, .9); }]) {
      const other = gate.clone(true); mutate(other); assert.equal(s.groups(other), false, 'narrow gate predicate');
    }
    assert.equal(s.groups(new T.Mesh(new T.CylinderGeometry(.09, .12, 9, 6))), false, 'keep legacy pole');
    const a = make(key), b = make(key), saved = new Map();
    for (const name of ['setTimeout', 'setInterval', 'requestAnimationFrame', 'requestIdleCallback']) {
      saved.set(name, globalThis[name]); globalThis[name] = () => { throw Error('builder scheduled ' + name); };
    }
    let info, second;
    try { info = mod.build(a.k); second = mod.build(b.k); }
    finally { for (const [name, value] of saved) globalThis[name] = value; }
    assert.deepEqual(info, JSON.parse(JSON.stringify(info)));
    assert.deepEqual(info, second); assert.deepEqual(a.pend, b.pend, 'independent deterministic contexts');
    assert.ok(a.pend.builders.every(B => B instanceof Builder)); assert.ok(a.pend.solids.length >= 2);
    const buffers = snap(a).filter(b => b.i.length), counts = { triangles: buffers.reduce((n, b) => n + b.i.length / 3, 0), calls: buffers.length };
    const thcsCap = tier === 3 ? 2048 : 768;
    assert.ok(counts.triangles > 0 && counts.triangles <= (key === 'thcsnq' ? thcsCap : LEGACY[key].triangles), key + ' own building/gate triangle cap');
    assert.ok(counts.triangles <= (key === 'thcsnq' ? thcsCap : ANALYSED[key]), 'also respect the dispatch analysed ceiling');
    assert.ok(counts.calls <= (key === 'thcsnq' ? 6 : LEGACY[key].calls), key + ' own building/gate call cap');
    assert.deepEqual(info.budget, counts);
    // Execute the production early plan installer and suppressor by text
    // anchors; this fixture has its own scene, old masses and circle inventory.
    const indexSource = read('js/lm/index.js');
    const s0 = indexSource.indexOf('function suppress(name, T, extra, deps, scene) {');
    const s1 = indexSource.indexOf('  return rep;\n}', s0) + '  return rep;\n}'.length;
    const p0 = indexSource.indexOf('  function installPlan(e, p) {');
    const p1 = indexSource.indexOf('  // The fallback', p0);
    assert.ok(s0 >= 0 && s1 > s0 && p0 >= 0 && p1 > p0);
    const suppress = new Function('return (' + indexSource.slice(s0, s1) + ')')();
    const scene = new T.Scene(), named = () => { const m = new T.Mesh(new T.BoxGeometry()); m.name = 'lm_' + key; return m; };
    const pole = new T.Mesh(new T.CylinderGeometry(.09, .12, 9, 6)), flag = new T.Mesh(new T.PlaneGeometry(2.2, 1.4)); flag.userData.dyn = true;
    const kept = new T.Group(); kept.name = 'lmp_' + key;
    scene.add(named(), named(), gate, pole, flag, kept);
    const oldRing = P.slice(0, 3), neighbors = { key: 'neighbor', ring: P.slice(3, 6), h: 5 };
    const world = { lmMasses: [{ key, ring: oldRing, h: 7.2 }, neighbors], updaters: [() => {}] };
    const circles = [...old.posts.map(([x, z, r]) => ({ x, z, r })), { x: old.pole[0], z: old.pole[1], r: .3 },
      ...old.candidates.map(([x, z]) => ({ x, z, r: .55 }))];
    const initialCircles = structuredClone(circles), plants = [], lmSolids = [{ key, ring: oldRing }];
    const deps = { world, colliders: circles, lmSolids, addCollider: (x, z, r) => circles.push({ x, z, r }),
      lmSolid: (ring, key) => lmSolids.push({ key, ring }), veg: { plant: (...args) => plants.push(args) } };
    const state = { planned: {}, layout: {} }, metrics = [];
    const install = new Function('suppress', 'state', 'deps', 'scene', 'world', 'performance', 'return (' + indexSource.slice(p0, p1) + ')')
      (suppress, state, deps, scene, world, { now: () => 0, measure: (...args) => metrics.push(args) });
    const entry = { name: key, target: { key, legacy: { circles: [[999, 999, 99]], groups: () => true } }, mod: mod.default };
    install(entry, { ...a.pend, info });
    assert.deepEqual(entry.removed, { masses: 1, solids: 1, colliders: 2, objects: 3 });
    assert.deepEqual(scene.children, [pole, flag, kept], 'keep the original animated flag, pole and lmp objects');
    assert.equal(world.updaters.length, 1); assert.equal(metrics.length, 1);
    assert.ok(world.lmMasses.includes(neighbors));
    assert.equal(world.lmMasses.filter(m => m.key === key && m.proc).length, a.pend.solids.length);
    assert.ok(circles.slice(0, 2).every(c => c.x === 1e7 && c.z === 1e7));
    assert.deepEqual(circles.slice(2, initialCircles.length), initialCircles.slice(2), 'flag and five old tree circles survive');
    assert.deepEqual(plants, a.pend.plants); assert.equal(circles.length, initialCircles.length + (key === 'thcsnq' ? 0 : 2) + a.pend.plants.length);
    const site = key === 'thcsnq' ? a.k.poly : P; // THCSNQ1 authored entrance extension
    let vertices = 0, far = 0, maxOutside = 0;
    for (const B of a.pend.builders) for (const buffer of B.bufs.values()) {
      for (const arr of [buffer.p, buffer.n, buffer.c, buffer.u, buffer.i]) assert.ok(arr.every(Number.isFinite));
      assert.equal(buffer.n.length, buffer.p.length); assert.equal(buffer.u.length, buffer.p.length / 3 * 2);
      assert.ok(buffer.i.every(i => Number.isInteger(i) && i >= 0 && i < buffer.p.length / 3));
      for (let j = 0; j < buffer.i.length; j += 3) {
        const tri = buffer.i.slice(j, j + 3).map(i => [buffer.p[i * 3], buffer.p[i * 3 + 2]]);
        for (const weights of [[1/3, 1/3, 1/3], [.5, .5, 0], [.5, 0, .5], [0, .5, .5]]) {
          const p = [0, 1].map(axis => tri.reduce((n, v, i) => n + v[axis] * weights[i], 0));
          assert.ok(distance(p, site) <= .5, 'triangle interior stays in the concave site');
        }
      }
      for (let i = 0; i < buffer.p.length; i += 3) {
        vertices++; const d = distance([buffer.p[i], buffer.p[i + 2]], site); maxOutside = Math.max(maxOutside, d); if (d > 15) far++;
        assert.ok(d <= .5 + 1e-6, key + ' true concave polygon: ' + d);
        assert.ok(Math.abs(Math.hypot(...buffer.n.slice(i, i + 3)) - 1) < .02);
      }
    }
    assert.ok(far / vertices <= .02);
    for (const solid of a.pend.solids) for (let i = 0; i < solid.ring.length; i++) {
      const p = solid.ring[i], q = solid.ring[(i + 1) % solid.ring.length];
      for (let j = 0; j <= 40; j++) assert.ok(distance(p.map((v, axis) => v + (q[axis] - v) * j / 40), site) <= .5);
    }
    // A walking disc must fit from the old street gate to the retained pole and courtyard.
    for (const p of info.access) {
      assert.equal(inside(p, site), true);
      assert.ok(a.pend.solids.every(s => !inside(p, s.ring) && edgeDistance(p, s.ring) >= (key === 'thcsnq' ? .8 : 1)), 'no courtyard-blocking whole-site solid');
      assert.ok(a.pend.colliders.every(([x, z, r]) => Math.hypot(x - p[0], z - p[1]) >= r + .7));
    }
    assert.equal(info.signText, key === 'thcsnq' ? 'TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN' : TITLES[KEYS.indexOf(key)]);
    const sign = a.pend.builders.flatMap(B => [...B.custom]).find(([material]) => material === (key === 'thcsnq' ? 'thcsnq_atlas' : 'school_sign'))[1].m;
    assert.ok(sign.map.image.nx125Text.includes(info.signText), 'real sign canvas writes the full Vietnamese name');
    assert.deepEqual(info.wings.map(w => w.roof), key === 'thcsnq' ? ['gable', 'gable', 'hip'] : ['hip', 'flat', 'hip', 'flat']);
    assert.equal(info.flagsAdded, key === 'thcsnq' ? 4 : 0); // THCSNQ1 photo flags
    if (key === 'thcsnq') assert.equal(info.trees.count, 0, 'THCSNQ2 retains world trees without new plants');
    assert.equal(a.pend.plants.length, info.trees.count); assert.ok(info.trees.count <= 2);
    assert.deepEqual(info.trees.triangles, { 3: info.trees.count * 1056, 1: info.trees.count * 562 });
    assert.ok(info.trees.triangles[3] <= 2112 && info.trees.triangles[1] <= 1124);
    for (const [kind, x, z, options] of a.pend.plants) {
      assert.equal(kind, 'phuong'); assert.ok(inside([x, z], P) && edgeDistance([x, z], P) >= 3);
      assert.equal(options.variant, 0, 'use the measured 1056/562 triangle flame-tree variant');
      assert.ok(old.candidates.every(([tx, tz]) => Math.hypot(x - tx, z - tz) >= 4));
      assert.ok(a.pend.solids.every(s => !inside([x, z], s.ring) && edgeDistance([x, z], s.ring) >= 3));
      assert.ok(Math.hypot(x - old.pole[0], z - old.pole[1]) >= 4);
    }
    const roads = [];
    for (const value of [0, 9, -7]) {
      const calls = [], ctx = make(key, { surfaceAt(x, z) { calls.push([x, z]); return value; } });
      mod.build(ctx.k); roads.push(calls);
    }
    assert.deepEqual(roads[0], roads[1]); assert.deepEqual(roads[0], roads[2]);
    if (key === 'thcsnq') assert.equal(roads[0].length, 0, 'no new THCS plants or adaptive road queries');
    else assert.ok(roads[0].length > 0 && roads[0].length <= 4096 && roads[0].flat().every(Number.isFinite));
    for (const file of [key + '.js', 'school_kit.js']) {
      const source = read('js/lm/' + file), imports = workerImportSpecifiers(source).map(r => r.spec);
      assert.ok(imports.every(s => s.startsWith('./') || s.startsWith('../') || s === 'three'));
      assert.doesNotMatch(source, /\bimport\s*\(/);
    }
    const converted = convertLandmarkBuffers(buffers, { v: 1, rows: {} });
    assert.equal(converted.buffers.length, buffers.length);
    const normalized = buffers.filter(b => b.mk !== 'school_sign').map(b => ({
      p: Array.from({ length: b.p.length / 3 }, (_, i) => {
        const [x, z] = a.k.toLocal(b.p[i * 3], b.p[i * 3 + 2]); return [x, b.p[i * 3 + 1] - a.k.F.y0, z].map(v => +v.toFixed(5));
      }), i: b.i,
    }));
    results.push({ key, tier, ...counts, trees: info.trees, normalizedSHA: sha(JSON.stringify(normalized)),
      footprintSHA: sha(JSON.stringify(info.wings.map(w => ({ ring: w.ring, height: w.height, roof: w.roof })))),
      collisionSHA: sha(JSON.stringify([a.pend.solids, a.pend.colliders])), maxOutside, solids: a.pend.solids.length, roadSamples: roads[0].length });
  }
  assert.notEqual(results[0].normalizedSHA, results[1].normalizedSHA, 'X13: geometry differs after removing translation, heading and title');
  console.log('NX125_RESULT ' + JSON.stringify({ tier, base: BASE, sourceSHA: SOURCE_SHA, schools: results }));
}

async function gpuAcceptance() {
  const av = process.argv.slice(2), opt = (key, value) => { const i = av.indexOf('--' + key); return i < 0 ? value : av[i + 1]; };
  assert.equal(opt('base'), BASE);
  assert.ok(pathHas(process.env.CHROME_PATH), '--gpu requires the supplied native Chromium executable');
  const out = path.resolve(opt('out')); fs.mkdirSync(out, { recursive: true });
  fs.rmSync(path.join(out, 'GPU_COMPLETE'), { force: true });
  const save = (file, data) => fs.writeFileSync(path.join(out, file), typeof data === 'string' ? data : JSON.stringify(data, null, 2));
  const source = p => execFileSync('git', ['show', BASE + ':' + p], { cwd: ROOT, encoding: 'utf8', timeout: 30000, maxBuffer: 16 << 20 });
  const world = source('js/world.js'), main = source('js/main.js'); anchored(world);
  const needle = 'world.freezeStatic(!WEAK_GPU);'; assert.equal(main.split(needle).length, 2, 'exact current freeze needle required');
  save('base-source.json', { base: BASE, sourceSHA: SOURCE_SHA, worldSHA: sha(world), mainSHA: sha(main), needle });
  const { PW_URL } = await import('../../tools/qa/pw.mjs');
  const { chromium } = await import(PW_URL);
  const { acquireGpu, gpuChromeArgs } = await import('../../tools/qa/gpulock.mjs');
  console.log('NX125_GPU_WAIT bounded by outer 2400s deadline');
  const release = await acquireGpu('NX125 schools shared browser', 1200000);
  let browser, server;
  try {
    server = http.createServer((req, res) => {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname), evidence = pathname.startsWith('/__nx_evidence/');
      const base = evidence ? out : ROOT;
      const p = path.resolve(base, evidence ? pathname.slice('/__nx_evidence/'.length) : '.' + pathname);
      if (!p.startsWith(base + path.sep) || (evidence && !/\.(png|jpg|html)$/.test(p)) || !fs.existsSync(p) || !fs.statSync(p).isFile()) { res.writeHead(404); res.end(); return; }
      const mime = { '.js': 'application/javascript', '.mjs': 'application/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
      res.setHeader('Content-Type', mime[path.extname(p)] || 'application/octet-stream'); res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(p).pipe(res);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const chromeArgs = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...gpuChromeArgs().filter(a => !/d3d|swiftshader/i.test(a)), '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: chromeArgs, timeout: 90000 });
    save('launch.json', { arch: process.arch, platform: process.platform, chrome: process.env.CHROME_PATH, chromeArgs, browser: browser.version(), launches: 1 });
    let candidate = false;
    const measurements = [];
    async function open(tier) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
      const pg = await ctx.newPage(); pg.setDefaultTimeout(120000);
      const errors = [], resources = [];
      pg.on('pageerror', e => errors.push(e.message));
      pg.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
      pg.on('response', r => { if (r.status() >= 400) resources.push({ path: new URL(r.url()).pathname, status: r.status() }); });
      await pg.addInitScript(() => {
        let seed = 125; Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        window.__nxScopes = {};
        const raf = window.requestAnimationFrame.bind(window); window.__nxPendingRAF = [];
        window.requestAnimationFrame = callback => raf(time => {
          if (window.__nxPause) window.__nxPendingRAF.push(callback); else callback(time);
        });
        window.__nxResume = () => { window.__nxPause = false; for (const cb of window.__nxPendingRAF.splice(0)) raf(cb); };
        window.__nxBeforeFreeze = (scene, world) => {
          const count = roots => { let triangles = 0, calls = 0; const rows = [];
            for (const root of roots) root.traverse(o => { if (!o.isMesh) return;
              const tris = (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
              triangles += tris; const draws = Array.isArray(o.material) ? o.geometry.groups.length : 1; calls += draws;
              rows.push({ name: root.name, type: o.geometry.type, triangles: tris, calls: draws, position: o.position.toArray() });
            }); return { triangles, calls, rows }; };
          window.__nxScene = scene; window.__nxWorld = world;
          window.__nxLegacy = Object.fromEntries(Object.entries(window.__nxScopes).map(([key, roots]) => [key, {
            removed: count(roots.filter(o => o.name === 'lm_' + key || (o.isGroup && !o.name && o.children.length === 5))),
            retained: count(roots.filter(o => o.name !== 'lm_' + key && !(o.isGroup && !o.name && o.children.length === 5))),
            removedStillPresent: roots.filter(o => o.parent === scene && (o.name === 'lm_' + key || (o.isGroup && !o.name && o.children.length === 5))).length,
            flagsPresent: roots.filter(o => o.parent === scene && o.userData.dyn).length,
            polesPresent: roots.filter(o => o.parent === scene && o.geometry?.type === 'CylinderGeometry').length,
            legacyMasses: world.lmMasses.filter(m => m.key === key && !m.proc).length,
            procMasses: world.lmMasses.filter(m => m.key === key && m.proc).length,
          }]));
        };
      });
      await ctx.route('**/js/main.js', async route => {
        const body = main.replace(needle, 'await window.__nxBeforeFreeze(scene, world);\n' + needle);
        save('main-route.js', body);
        await route.fulfill({ body, contentType: 'application/javascript' });
      });
      await ctx.route('**/js/world.js', async route => {
        const start = '  function schoolCompound(key, label) {';
        const end = "  schoolCompound('thcsnq', 'THCS NGÔ QUYỀN');";
        let body = world.replace(start, start + '\n const __nxBefore = new Set(scene.children);');
        const marker = '  }\n' + end;
        assert.ok(body.includes(marker));
        body = body.replace(marker, ' window.__nxScopes[key] = scene.children.filter(o => !__nxBefore.has(o));\n' + marker);
        save('world-route.js', body);
        await route.fulfill({ body, contentType: 'application/javascript' });
      });
      if (candidate) {
        await ctx.route('**/js/lm/registry.js', route => route.fulfill({ contentType: 'application/javascript', body: source('js/lm/registry.js').replace('export const LM_MODULES = {', "export const LM_MODULES = {\n thcsnq:'thcsnq.js', thcstp:'thcstp.js',") }));
        await ctx.route('**/js/lm/index.js', route => route.fulfill({ contentType: 'application/javascript', body: source('js/lm/index.js').replace('export const TARGETS = {', "export const TARGETS = {\n thcsnq:{key:'thcsnq',title:'THCS Ngô Quyền',legacy:{}}, thcstp:{key:'thcstp',title:'THCS Trần Phú',legacy:{}},") }));
      }
      const t0 = Date.now();
      await pg.goto(`http://127.0.0.1:${port}/index.html?quality=${tier === 3 ? 'full' : 'lite'}&qa=1&time=10&timefreeze=1&month=6`, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await pg.waitForFunction(() => window.__hp?.teleport, { timeout: 300000 });
      await pg.evaluate(() => {
        for (const d of document.querySelectorAll('dialog[open]')) d.close();
        document.querySelector('#appearanceChoice [data-gender="male"]')?.click(); document.querySelector('#startBtn')?.click();
        window.__hp.pinQuality(true);
      });
      await pg.waitForTimeout(1500);
      const info = await pg.evaluate(async ({ layoutSource, insideSource }) => {
        const { LM_POLY } = await import('/js/landmark_polys.js'), { LM_FACE } = await import('/js/mapdata.js'), { obbOf } = await import('/js/lm/index.js');
        const inPoly = new Function('return (' + insideSource + ')')(), layout = new Function('inside', 'return (' + layoutSource + ')')(inPoly);
        const hp = window.__hp;
        const legacyTrees = Object.fromEntries(['thcsnq', 'thcstp'].map(key => {
          const old = layout(LM_POLY[key], LM_FACE[key], obbOf(LM_POLY[key]), key);
          return [key, old.candidates.map(([x, z]) => hp.world.trees.recs.filter(r => Math.hypot(r.x - x, r.z - z) < .15).map(r => [r.x, r.z, r.sp]))];
        }));
        return { tier: hp.tier, gpu: hp.gpu, legacy: window.__nxLegacy, updaters: hp.world.updaters.length, legacyTrees };
      }, { layoutSource: legacyLayout.toString(), insideSource: inside.toString() });
      assert.equal(info.tier, tier); assert.ok(/Metal|Apple|M[1-9]/i.test(info.gpu) && !/swiftshader|llvmpipe|software/i.test(info.gpu), 'real native GPU required: ' + info.gpu);
      console.log('NX125_GPU ' + JSON.stringify({ candidate, ...info }));
      const game = { br: browser, ctx, pg, errors, tier, gpu: info.gpu, hpReadyMs: Date.now() - t0, startReadyMs: Date.now() - t0,
        close: async () => {}, cleanUI: async () => pg.evaluate(() => {
          for (const id of ['titleScreen', 'hud', 'dialogue', 'prompt', 'toast', 'banner', 'touchControls', 'demoToolbar']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
          document.querySelector('[data-coach="resident.later"]')?.click(); document.querySelector('.lean-coach-close')?.click();
        }) };
      return { ...game, info, resources };
    }
    for (const tier of [3, 1]) {
      const g = await open(tier); measurements.push({ tier, ...g.info, errors: g.errors, resources: g.resources });
      save('legacy-T' + tier + '.json', measurements.at(-1));
      for (const key of KEYS) assert.deepEqual({ triangles: g.info.legacy[key].removed.triangles, calls: g.info.legacy[key].removed.calls }, LEGACY[key]);
      await g.pg.screenshot({ path: path.join(out, 'base-T' + tier + '.png') }); await g.ctx.close();
    }
    save('BASELINE_READY', { base: BASE, sourceSHA: SOURCE_SHA, measurements });
    console.log('NX125_BASELINE_READY waiting for FINAL_READY in evidence folder');
    const waitStart = Date.now();
    while (!fs.existsSync(path.join(out, 'FINAL_READY'))) {
      assert.ok(Date.now() - waitStart < 1500000, 'bounded wait for completed builders');
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    candidate = true;
    // This loader replaces only launch.mjs. The original diagnostic and tour
    // modules execute unchanged and use the same browser, page and live game.
    const adapter = `export const openGame = async () => globalThis.__nxSharedGame;\nexport function args(av=process.argv.slice(2)){return {get:(k,d)=>{let i=av.indexOf('--'+k);return i<0?d:av[i+1]},has:k=>av.includes('--'+k)}}\nexport const defaultOut=()=>${JSON.stringify(out)};\nexport const mapdata=()=>import(${JSON.stringify(pathToFileURL(path.join(ROOT, 'js/mapdata.js')).href)});\n`;
    const adapterPath = path.join(out, 'shared-launch.mjs'); save('shared-launch.mjs', adapter);
    save('loader.mjs', `export async function resolve(s,c,n){let r=await n(s,c);if(r.url.endsWith('/tools/qa/launch.mjs'))return {url:${JSON.stringify(pathToFileURL(adapterPath).href)},shortCircuit:true};return r;}\n`);
    const { register } = await import('node:module'); register(pathToFileURL(path.join(out, 'loader.mjs')), import.meta.url);
    save('tool-hashes.json', Object.fromEntries(['tools/qa/launch.mjs', 'tools/diag.mjs', 'tools/tour.mjs', 'tools/waterbfs.mjs'].map(p => [p, sha(read(p))])));
    async function originalTool(g, tier, tool, stage = '') {
      globalThis.__nxSharedGame = g;
      const suffix = stage + 'T' + tier;
      const exit = process.exit, argv = process.argv, log = console.log, error = console.error, lines = []; let status = 0;
      process.argv = [process.execPath, path.join(ROOT, 'tools', tool + '.mjs'), '--out', path.join(out, 'tour-' + suffix), '--wait', '250', '--settle', '500', '--quality', tier === 3 ? 'full' : 'lite'];
      console.log = (...a) => { lines.push(a.join(' ')); log(...a); }; console.error = (...a) => { lines.push(a.join(' ')); error(...a); };
      const sentinel = new Error('NX125_TOOL_EXIT'); process.exit = code => { status = code; throw sentinel; };
      try { await import(pathToFileURL(path.join(ROOT, 'tools', tool + '.mjs')).href + '?nx125=' + suffix); }
      catch (e) { if (e !== sentinel) throw e; }
      finally { process.exit = exit; process.argv = argv; console.log = log; console.error = error; save(tool + '-' + suffix + '.log', lines.join('\n') + '\n'); }
      save(tool + '-' + suffix + '-status.json', { status, originalSourceSHA: sha(read('tools/' + tool + '.mjs')), sharedBrowser: true });
    }
    // Same adapter/error contract on the unchanged base: inherited resource or
    // diagnostic failures stay visible and can be compared by name.
    candidate = false;
    for (const tier of [3, 1]) {
      const g = await open(tier); await originalTool(g, tier, 'diag', 'base-');
      save('base-diagnostics-T' + tier + '.json', { errors: g.errors, resources: g.resources }); await g.ctx.close();
    }
    candidate = true;
    for (const tier of [3, 1]) {
      const g = await open(tier); globalThis.__nxSharedGame = g;
      await g.pg.waitForFunction(() => ['thcsnq', 'thcstp'].every(key => Object.hasOwn(window.__hp.world.lmProc.built, key) && window.__hp.world.lmProc.built[key].tris > 0), { timeout: 180000 });
      for (const key of KEYS) {
        const scope = g.info.legacy[key];
        assert.equal(scope.removedStillPresent, 0, 'early installPlan removed only its old building and gate');
        assert.equal(scope.flagsPresent, 1); assert.equal(scope.polesPresent, 1);
        assert.equal(scope.legacyMasses, 0); assert.equal(scope.procMasses, 6);
        assert.deepEqual(g.info.legacyTrees[key], measurements.find(m => m.tier === tier).legacyTrees[key], 'every already queued legacy park tree is retained');
      }
      const integrated = await g.pg.evaluate(() => {
        const hp = window.__hp, treeRows = Object.fromEntries(['thcsnq', 'thcstp'].map(key => [key,
          hp.world.lmProc.built[key].trees.positions.map(([x, z]) => {
            const r = hp.world.trees.recs.find(r => Math.hypot(r.x - x, r.z - z) < .15);
            return r ? { x: r.x, z: r.z, species: r.sp, kit: r.kit, triangles: hp.world.trees.kits[r.kit].tris } : null;
          })]));
        const circles = Object.fromEntries(['thcsnq', 'thcstp'].map(key => {
          const scope = window.__nxScopes[key], pole = scope.find(o => o.geometry?.type === 'CylinderGeometry').position;
          const p = hp.world.lmProc.built[key], th = Math.atan2(p.face[0], p.face[1]);
          return [key, { pole: hp.world.colliders.filter(c => c.r === .3 && Math.hypot(c.x - pole.x, c.z - pole.z) < .01).length,
            posts: [-4.4, 4.4].map(x => hp.world.colliders.filter(c => c.r === .6 && Math.hypot(c.x - p.gate[0] - x * Math.cos(th), c.z - p.gate[1] + x * Math.sin(th)) < .01).length) }];
        }));
        return { state: hp.world.lmProc, date: hp.world.trees.getDate(), diag: hp.diag(), treeRows, circles,
          planCounts: Object.fromEntries(['thcsnq', 'thcstp'].map(key => [key, performance.getEntriesByName('lm:plan:' + key).length])) };
      });
      save('candidate-T' + tier + '.json', { tier, gpu: g.gpu, ...integrated, errors: g.errors, resources: g.resources });
      assert.equal(g.info.updaters, measurements.find(m => m.tier === tier).updaters, 'zero new callbacks');
      for (const key of KEYS) {
        assert.equal(integrated.planCounts[key], 1, 'one early installPlan per school');
        assert.deepEqual(integrated.circles[key], { pole: 1, posts: [1, 1] });
        for (const row of integrated.treeRows[key]) { assert.ok(row); assert.equal(row.species, 2); assert.equal(row.kit, 4); assert.equal(row.triangles, tier === 3 ? 1056 : 562); }
      }
      save('candidate-T' + tier + '.json', { tier, gpu: g.gpu, ...integrated, errors: g.errors, resources: g.resources });
      await g.cleanUI();
      for (const key of KEYS) {
        const layout = integrated.state.built[key];
        for (const view of ['street', 'yard', 'aerial', 'trees']) {
          await g.pg.evaluate(({ key, view, layout }) => {
            const hp = window.__hp, p = layout.gate, center = layout.center, F = layout.face;
            hp.aerialOff(); hp.setTime(.42); hp.world.trees.setDate(6, 15); hp.player.group.visible = false;
            if (view === 'aerial') hp.aerial(center[0], center[1], 65);
            else if (view === 'trees') {
              const trees = layout.trees.positions, c = trees.reduce((a, p) => [a[0] + p[0] / trees.length, a[1] + p[1] / trees.length], [0, 0]);
              hp.world.trees.setSeason(1); hp.camOcclusion(false); hp.teleport(c[0], c[1], 0, .1, .1);
            } else { const d = view === 'street' ? (key === 'thcstp' ? 6 : 21) : -23; hp.camOcclusion(false); hp.teleport(p[0] + F[0] * d, p[1] + F[1] * d, Math.atan2(F[0], F[1]) + (d < 0 ? Math.PI : 0), .08, .1); }
          }, { key, view, layout });
          await g.pg.waitForTimeout(700);
          if (view === 'trees') await g.pg.evaluate(layout => {
            const hp = window.__hp, points = layout.trees.positions, c = points.reduce((a, p) => [a[0] + p[0] / points.length, a[1] + p[1] / points.length], [0, 0]);
            window.__nxPause = true; window.__nxOldFov = hp.camera.fov;
            const F = layout.face, y = hp.gh(...c);
            hp.camera.position.set(c[0] + F[0] * 14 + F[1] * -6, y + 5, c[1] + F[1] * 14 + F[0] * 6);
            hp.camera.fov = 55; hp.camera.lookAt(c[0], y + 6.5, c[1]); hp.camera.updateProjectionMatrix(); hp.camera.updateMatrixWorld(true);
            if (hp.post.composer) hp.post.composer.render(0); else hp.renderer.render(hp.scene, hp.camera);
          }, layout);
          save(key + '-T' + tier + '-' + view + '-camera.json', await g.pg.evaluate(() => ({
            tier: window.__hp.tier, gpu: window.__hp.gpu, camera: window.__hp.camera.matrixWorld.toArray(), projection: window.__hp.camera.projectionMatrix.toArray(),
            near: window.__hp.camera.near, far: window.__hp.camera.far, date: window.__hp.world.trees.getDate(), time: window.__hp.dayNight.t,
          })));
          await g.pg.screenshot({ path: path.join(out, key + '-T' + tier + '-' + view + '.png') });
          if (view === 'trees') await g.pg.evaluate(() => { window.__hp.camera.fov = window.__nxOldFov; window.__hp.camera.updateProjectionMatrix(); window.__nxResume(); });
        }
        // Self-render real Builder buffers in an isolated scene, same WebGL renderer.
        await g.pg.evaluate(async ({ key }) => {
          const hp = window.__hp, { makeCtx } = await import('/js/lm/index.js'), { groundHeightNoDeck } = await import('/js/terrain.js');
          const { initKit } = await import('/js/lm/kit.js'), module = await import('/js/lm/' + key + '.js');
          const world = { lmMasses: [], facadeMats: [], roadNet: null }; initKit(world);
          const { k, pend } = makeCtx(key, { key, title: key }, { world, LAND_H: 2, groundHeightNoDeck }, null), layout = module.build(k), T = hp.THREE;
          const scene = new T.Scene(); scene.background = new T.Color(0xc5d7df); scene.add(new T.HemisphereLight(0xffffff, 0x635442, 2));
          const sun = new T.DirectionalLight(0xfff1db, 2.5); sun.position.set(-100, 150, -100); scene.add(sun);
          for (const B of pend.builders) B.flush(scene, 'nx125-self-' + key);
          const bounds = new T.Box3().setFromObject(scene), c = bounds.getCenter(new T.Vector3()), sphere = bounds.getBoundingSphere(new T.Sphere());
          const camera = new T.PerspectiveCamera(50, hp.camera.aspect, .2, 600), dist = sphere.radius / Math.sin(25 * Math.PI / 180) * 1.2;
          camera.position.copy(c).add(new T.Vector3(layout.face[0] + .3, .7, layout.face[1]).normalize().multiplyScalar(dist)); camera.lookAt(c);
          window.__nxPause = true; window.__nxSelf = { scene, camera };
          hp.renderer.setRenderTarget(null); hp.renderer.render(scene, camera);
        }, { key });
        await g.pg.waitForTimeout(100); await g.pg.screenshot({ path: path.join(out, key + '-T' + tier + '-self.png') });
        await g.pg.evaluate(() => {
          for (const o of window.__nxSelf.scene.children) if (o.geometry) o.geometry.dispose();
          window.__nxSelf = null; window.__nxResume();
        });
      }
      for (const tool of ['diag', 'tour']) await originalTool(g, tier, tool);
      await g.ctx.close();
    }
    const allShots = fs.readdirSync(out).filter(n => /\.png$/.test(n));
    for (const tier of [3, 1]) {
      const tour = fs.readdirSync(path.join(out, 'tour-T' + tier)).filter(n => n.endsWith('.png')).map(n => 'tour-T' + tier + '/' + n);
      for (const [name, files] of [['schools', allShots.filter(n => n.includes('-T' + tier + '-'))], ['tour', tour]]) {
        const html = '<!doctype html><style>body{margin:0;background:#eee;font:14px sans-serif;display:grid;grid-template-columns:repeat(4,360px)}figure{margin:0;padding:4px}img{width:352px;height:245px;object-fit:contain;background:#111}figcaption{height:20px}</style>' +
          files.map(n => '<figure><figcaption>' + n + '</figcaption><img src="/__nx_evidence/' + n + '"></figure>').join('');
        save(name + '-T' + tier + '-gallery.html', html);
        const pg = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
        await pg.goto(`http://127.0.0.1:${port}/__nx_evidence/${name}-T${tier}-gallery.html`, { waitUntil: 'networkidle', timeout: 30000 });
        await pg.screenshot({ path: path.join(out, name + '-T' + tier + '-gallery.jpg'), fullPage: true }); await pg.close();
      }
    }
    save('GPU_COMPLETE', { base: BASE, sourceSHA: SOURCE_SHA, acceptanceSHA: sha(read('tests/lm/nx125_schools.test.mjs')), launches: 1, tiers: [3, 1] });
  } finally { if (browser) await browser.close(); if (server) await new Promise(resolve => server.close(resolve)); release(); }
}

// The selector's nested group has no CLI preload; register before any export
// contract imports. Keep the native browser lane free of the Node world stub.
if (!process.argv.includes('--gpu')) await import('../net/register.mjs');
if (process.argv.includes('--gpu')) await gpuAcceptance();
else if (process.env.NX125_CHILD === '1') await tierChecks();
else {
  const tiers = new Map();
  test('NX125: immutable school source anchors', () => anchored(read('js/world.js')));
  for (const key of KEYS) test('NX125: ' + key + ' exports the absent-on-base builder contract', async () => {
    const m = await import('../../js/lm/' + key + '.js'); assert.equal(typeof m.build, 'function'); assert.equal(m.default.build, m.build);
  });
  for (const tier of [3, 1]) test('NX125: independent real builders, geometry, tree ledger and suppression T' + tier, () => {
    const r = spawnSync(process.execPath, ['--import', './tests/net/register.mjs', fileURLToPath(import.meta.url)], {
      cwd: ROOT, env: { ...process.env, HP_TIER: String(tier), NX125_CHILD: '1' }, encoding: 'utf8', timeout: 110000, maxBuffer: 4 << 20,
    });
    if (r.stdout) process.stdout.write(r.stdout);
    assert.equal(r.error, undefined); assert.equal(r.status, 0, r.stderr || r.stdout);
    const line = r.stdout.split('\n').find(s => s.startsWith('NX125_RESULT ')); assert.ok(line);
    const rows = JSON.parse(line.slice('NX125_RESULT '.length)).schools;
    tiers.set(tier, rows);
    if (tiers.size === 2) for (let i = 0; i < KEYS.length; i++) {
      const a = tiers.get(3)[i], b = tiers.get(1)[i];
      if (KEYS[i] === 'thcsnq') {
        assert.equal(a.footprintSHA, b.footprintSHA, 'THCSNQ2 retains wing massing across TIER LOD');
        assert.equal(a.collisionSHA, b.collisionSHA, 'THCSNQ2 collision is identical at every tier');
        assert.notEqual(a.normalizedSHA, b.normalizedSHA, 'THCSNQ2 uses four/eight canopy segments and simplified trim');
      } else assert.equal(a.normalizedSHA, b.normalizedSHA, 'site boundaries and geometry are stable between tiers');
      assert.deepEqual(a.trees, b.trees, 'tree placement and per-tier ledger are stable between tiers');
      assert.equal(a.solids, b.solids);
    }
  });
}
