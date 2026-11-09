// Box Chromium, real ES modules/WebGL2; no npm packages or game integration.
// node tests/npc5/nk1l_smoke.mjs [--out out]
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const root = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const arg = (name, fallback) => {
  const i = process.argv.indexOf('--' + name);
  return i < 0 ? fallback : process.argv[i + 1];
};
const out = path.resolve(root, arg('out', 'out'));
const evidence = process.env.NK1LFU_EVIDENCE || '/work/evidence/nk1lfu';
const generated = path.join(evidence, 'fixture');
await fs.mkdir(out, { recursive: true });
await fs.mkdir(generated, { recursive: true });
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const runtimePaths = ['js/npc5/renderer.js', 'js/npc5/assets.js', 'js/npc5/packed_tint.js', 'js/npc5/lod.js', 'js/npc5/rig.js'];
const protectedPaths = [...runtimePaths, 'js/phone/activities.js', 'js/act3d/chess-game.js', 'tests/j13b_adapter.test.mjs',
  'tests/fixtures/j13b_host.mjs', 'js/player_hold.js', 'js/hobby/kite_session.js',
  'tests/npc5/nk1l.test.mjs', 'tests/npc5/fixtures/nk1l/recipe.json'];
const hashes = async () => Object.fromEntries(await Promise.all(protectedPaths.map(async p =>
  [p, sha(await fs.readFile(path.join(root, p)))])));
const before = await hashes();
const boardTest = await fs.readFile(path.join(root, 'tests/j13b_adapter.test.mjs'), 'utf8');
const boardImport = boardTest.match(/import\s*\{([^}]+)\}\s*from\s*['"][^'"]*\/chess-game\.js['"]/);
assert.ok(boardImport, 'Read the unchanged pre-existing Board v1 test, not an invented export list');
const boardExports = boardImport[1].split(',').map(s => s.trim()).sort();
const result = { ok: false, chromium: null, renderer: null, stages: [], screenshots: [],
  pageerrors: [], consoleErrors: [], consoleWarnings: [], requestFailures: [], httpErrors: [],
  board: { fixture: 'tests/j13b_adapter.test.mjs', expectedExports: boardExports },
  protectedSha256: before, servedSha256: {},
  note: 'Procedural functional fixture and lite game; SwiftShader is not GPU/performance evidence.' };
const save = async () => {
  const json = JSON.stringify(result, null, 2) + '\n';
  await fs.writeFile(path.join(out, 'nk1l-smoke.json'), json);
  await fs.writeFile(path.join(evidence, 'nk1l-smoke.json'), json);
};
async function child(name, args, env = {}) {
  const r = spawnSync(process.execPath, args, { cwd: root, env: { ...process.env, ...env },
    encoding: 'utf8', timeout: 180000, maxBuffer: 8 << 20 });
  const log = (r.stdout || '') + (r.stderr || '');
  await fs.writeFile(path.join(evidence, name + '.log'), log);
  assert.equal(r.status, 0, name + ': ' + log.slice(-5000));
  return log;
}

// Reuse the existing procedural fixture exports without changing the test or
// fixture. Importing that module also replays its 33 unit tests in this child.
const exportFixture = `
  import fs from 'node:fs/promises';
  import path from 'node:path';
  import { createHash } from 'node:crypto';
  import { makeFixture, makeKTX, makePNG } from './tests/npc5/nk1l.test.mjs';
  const f = makeFixture(), manifest = f.manifest;
  const hash = b => createHash('sha256').update(b).digest('hex');
  manifest.d4Looks = JSON.parse(await fs.readFile('content/v2/npc_looks.json'));
  const binding = manifest.sourceContract.bindings[0];
  manifest.looks = [{ id: binding.canonicalId, d4Id: binding.d4Id, distance: 25, states: f.look.states }];
  const mask = makeKTX({ rgba: [255, 0, 0, 0] }), luma = makePNG([128, 128, 128, 255]);
  for (const [id, bytes, encoding, mips, rgba] of [
    ['garment-mask', mask.bytes, 'ktx2', mask.mips, mask.raw],
    ['luma', luma, 'png', [{ width: 1, height: 1, bytes: 4 }], Buffer.from([128, 128, 128, 255])],
  ]) {
    const p = 'fixture/' + id + '.' + encoding;
    f.files.set(p, bytes);
    manifest.textures.push({ id, allocationId: id, page: 'hero', role: id === 'luma' ? 'luma' : 'tint',
      width: mips[0].width, height: mips[0].height, format: 'rgba8', layers: 1, faces: 1, encoding,
      mips, contentSha256: hash(bytes), decodedSha256: hash(rgba), samplerMaxLevel: 0,
      file: { path: p, bytes: bytes.length, sha256: hash(bytes) } });
  }
  for (const p of manifest.parts.filter(p => p.lod === 'hero' && p.kind === 'body')) {
    p.kind = 'garment'; p.textureIds = ['garment-mask', 'luma'];
    p.tint = { format: 'GarmentTint', mask: 'garment-mask', luma: 'luma' };
  }
  const dir = process.env.NK1LFU_FIXTURE;
  for (const [p, bytes] of f.files) {
    const dest = path.join(dir, p); await fs.mkdir(path.dirname(dest), { recursive: true }); await fs.writeFile(dest, bytes);
  }
  await fs.writeFile(path.join(dir, 'manifest.json'), JSON.stringify(manifest));
`;
await child('fixture-unit-tests', ['--import', './tests/net/register.mjs', '--input-type=module', '-e', exportFixture],
  { NK1LFU_FIXTURE: generated });
const holdFiles = ['tests/j12a_hold.test.mjs', 'tests/j12a_kite_hook.test.mjs', 'tests/j12bG_pose.test.mjs',
  'tests/j12bH_pose.test.mjs', 'tests/j12b_kite_session.test.mjs', 'tests/phone_activities.test.mjs', 'tests/j13b_adapter.test.mjs'];
const holdLog = await child('hold-board-activities-tests', ['--import', './tests/net/register.mjs', '--test',
  '--test-concurrency=1', '--test-reporter=tap', ...holdFiles]);
result.regressions = { files: holdFiles, pass: Number(holdLog.match(/# pass (\d+)/)?.[1]),
  fail: Number(holdLog.match(/# fail (\d+)/)?.[1]), skipped: Number(holdLog.match(/# skipped (\d+)/)?.[1]),
  skips: holdLog.split('\n').filter(line => /# SKIP/.test(line)) };
await save();

const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><link rel="icon" href="data:,">
<title>NK1l browser smoke</title><style>body{margin:16px;background:#0e1b2a;color:#fff;font:16px sans-serif}
h1{font-size:20px}canvas{display:block}#lanes{display:flex;width:640px;justify-content:space-around}</style>
<h1>NK1l — D4 / PackedTint</h1><canvas id="fixture"></canvas><div id="lanes"><span>T0 Lambert</span>
<span>T1 Lambert</span><span>T2 Standard</span><span>T3 Physical</span></div><p id="stage"></p>
<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script></html>`;
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.css': 'text/css', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.ktx2': 'image/ktx2' };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/nk1l-smoke.html') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(html); return; }
    const pathname = decodeURIComponent(url.pathname);
    const base = pathname.startsWith('/fixture/') ? generated : root;
    const rel = pathname === '/fixture/manifest.json' ? 'manifest.json' : pathname.replace(/^\/+/, '');
    const file = path.resolve(base, rel);
    if (!file.startsWith(base + path.sep) || pathname.includes('\0')) { res.writeHead(403).end(); return; }
    const data = await fs.readFile(file);
    const relative = path.relative(root, file).split(path.sep).join('/');
    if (Object.hasOwn(before, relative)) {
      result.servedSha256[relative] = sha(data);
      assert.equal(result.servedSha256[relative], before[relative], 'Source changed while serving ' + relative);
    }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream',
      'Content-Length': data.length, 'Cache-Control': 'no-store' }); res.end(data);
  } catch { res.writeHead(404).end('404'); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  const { chromium } = await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], timeout: 180000 });
  result.chromium = browser.version();
  const context = await browser.newContext({ viewport: { width: 800, height: 480 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.setDefaultTimeout(300000);
  let phase = 'fixture';
  page.on('pageerror', error => result.pageerrors.push({ phase, message: error.message }));
  page.on('console', message => {
    if (message.type() === 'error') result.consoleErrors.push({ phase, message: message.text() });
    if (message.type() === 'warning') result.consoleWarnings.push({ phase, message: message.text() });
  });
  page.on('requestfailed', req => {
    const error = req.failure()?.errorText;
    result.requestFailures.push({ phase, url: req.url(), error, aborted: /ERR_ABORTED/.test(error || '') });
  });
  page.on('response', res => { if (res.status() >= 400) result.httpErrors.push({ phase, url: res.url(), status: res.status() }); });
  async function screenshot(name) {
    await page.screenshot({ path: path.join(out, name), timeout: 120000 });
    await fs.copyFile(path.join(out, name), path.join(evidence, name));
    result.screenshots.push('out/' + name); await save();
  }
  await page.goto(origin + '/nk1l-smoke.html', { waitUntil: 'load' });
  result.fixture = await page.evaluate(async () => {
    const [T, A, R, P] = await Promise.all([import('/lib/three.module.js'), import('/js/npc5/assets.js'),
      import('/js/npc5/renderer.js'), import('/js/npc5/packed_tint.js')]);
    const check = (v, message) => { if (!v) throw Error(message); };
    const manifest = await fetch('/fixture/manifest.json').then(r => r.json());
    const renderer = new T.WebGLRenderer({ canvas: document.getElementById('fixture'), antialias: false, preserveDrawingBuffer: true });
    renderer.setSize(640, 320); renderer.setPixelRatio(1); renderer.setClearColor('#0e1b2a');
    const gl = renderer.getContext(), debug = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    const scene = new T.Scene(), camera = new T.OrthographicCamera(-3.1, 3.1, 2.2, -.9, .1, 50);
    camera.position.set(0, 0, 5); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    const ambient = new T.AmbientLight(0xffffff, 1), key = new T.DirectionalLight(0xffffff, 2);
    key.position.set(0, 2, 5); scene.add(ambient, key);
    const target = new T.WebGLRenderTarget(640, 320), rows = [], errors = [];
    const id = manifest.sourceContract.bindings[0].canonicalId;
    for (let tier = 0; tier < 4; tier++) {
      const assets = A.createNpc5Assets({ manifest, tier, renderer, resolveURL: p => '/' + p, fetch: window.fetch.bind(window) });
      const look = assets.resolveLook(id), palette = P.npc5Palette(look, { contract: manifest.sourceContract, kit: manifest.kit });
      check(look.n > 0 && look.id === id, 'D4 identity must resolve by the published binding');
      check(palette.length === 16 && palette.every(c => c.length === 3 && c.every(v => Number.isFinite(v) && v >= 0))
        && palette.some(c => c.some(v => v > 0)), 'PackedTint colours must be non-empty');
      const npc5 = R.createNpc5Renderer({ assets, tier, scene, renderer, onError: e => errors.push(e.message) });
      const actor = npc5.bind('smoke', id); actor.root.position.x = (tier - 1.5) * 1.5; await actor.ready;
      check(actor.info.error === null && actor.info.lod === 'l1', 'Real loader must attach L1: ' + actor.info.error);
      let mesh; actor.root.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
      check(mesh?.material.userData.npc5Tint && actor.info.rig.joints === 24 && actor.info.rig.sockets === 12, 'Real rig and tint required');
      rows.push({ tier, assets, npc5, actor, palette, skeleton: mesh.skeleton, root: actor.root });
    }
    function draw() { renderer.setRenderTarget(null); renderer.render(scene, camera); check(gl.getError() === gl.NO_ERROR, 'WebGL error'); }
    function pixel(mesh) {
      scene.updateMatrixWorld(true); renderer.setClearColor(0, 0); renderer.setRenderTarget(target); renderer.render(scene, camera);
      const center = new T.Vector3(), v = new T.Vector3();
      for (let i = 0; i < 4; i++) center.add(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld));
      center.multiplyScalar(.25).project(camera);
      const data = new Uint8Array(4); renderer.readRenderTargetPixels(target,
        Math.floor((center.x + 1) * 320), Math.floor((center.y + 1) * 160), 1, 1, data);
      renderer.setRenderTarget(null); renderer.setClearColor('#0e1b2a', 1); return [...data];
    }
    function meshes(row) { const list = []; row.actor.root.traverse(o => { if (o.isSkinnedMesh) list.push(o); }); return list; }
    async function step(name) {
      const samples = [];
      for (const row of rows) {
        const distance = { l1: 25, l0: 12, hero: 2, proxy: row.tier === 0 ? 70 : 90 }[name];
        await row.npc5.update({ dt: 0, night: .6, actors: { smoke: { distance, clip: 'Walk' } } });
        const expected = name === 'hero' ? row.tier ? 'hero' : 'l1' : name === 'l0' && row.tier < 2 ? 'l1' : name;
        check(row.actor.info.error === null && row.actor.info.lod === expected, name + ': ' + JSON.stringify(row.actor.info));
        const list = meshes(row);
        check(row.actor.root === row.root && list.every(m => m.skeleton === row.skeleton), 'LOD must preserve root and skeleton');
        draw();
        for (const m of list) {
          const colour = pixel(m); check(colour[3] > 0 && colour.slice(0, 3).some(v => v > 0), 'PackedTint must render non-empty pixels');
          samples.push({ tier: row.tier, format: (Array.isArray(m.material) ? m.material[0] : m.material).userData.npc5Tint.format, colour });
        }
      }
      draw(); document.getElementById('stage').textContent = name;
      return { name, samples, actors: rows.map(r => r.actor.info) };
    }
    async function holdAndCone() {
      const hold = [], cone = [];
      for (const row of rows) {
        const kin = {};
        for (const [side, socket] of [['left', 'S_LH'], ['right', 'S_RH']]) {
          const p = row.actor.root.worldToLocal(row.actor.root.getObjectByName(socket).getWorldPosition(new T.Vector3()));
          p.x += side === 'left' ? .15 : -.15; p.y -= .1; p.z += .15; kin[side] = p.toArray();
        }
        for (let i = 0; i < 2; i++) {
          await row.npc5.update({ dt: 0, actors: { smoke: { distance: 2, clip: 'Walk', hold: kin } } });
          for (const [side, socket] of [['left', 'S_LH'], ['right', 'S_RH']]) {
            const p = row.actor.root.worldToLocal(row.actor.root.getObjectByName(socket).getWorldPosition(new T.Vector3()));
            const error = p.distanceTo(new T.Vector3(...kin[side])); check(error < .03, 'Default hold contact ' + row.tier + '/' + side + ': ' + error);
            hold.push({ tier: row.tier, side, error });
          }
        }
        await row.npc5.update({ dt: 0, actors: { smoke: { distance: 2, hold: null } } });
        if (row.tier < 2) continue;
        const face = meshes(row).find(m => m.userData.npc5Part.kind === 'face'), a = face.geometry.attributes.aSurface;
        for (let i = 0; i < a.count; i++) a.setW(i, 1); a.needsUpdate = true;
        const u = face.material.userData.npc5Tint.uniforms;
        ambient.intensity = 2; key.intensity = 8; u.uNight.value = 0;
        const dark = pixel(face); u.uNight.value = 1; const brightLit = pixel(face);
        ambient.intensity = 0; key.intensity = 0; const brightUnlit = pixel(face);
        check(dark.slice(0, 3).every(v => v <= 1), 'Cone at night=0 must have no diffuse/specular contribution');
        check(brightLit.slice(0, 3).some(v => v > 8) && brightLit.every((v, i) => Math.abs(v - brightUnlit[i]) <= 1), 'Cone must be emission-only under changing lights');
        cone.push({ tier: row.tier, dark, brightLit, brightUnlit });
        for (let i = 0; i < a.count; i++) a.setW(i, 0); a.needsUpdate = true;
        ambient.intensity = 1; key.intensity = 2;
      }
      // T0 cannot enter Hero, but its GarmentTint shader is still compiled here.
      const row = rows[0], mesh = meshes(row)[0], original = mesh.material;
      const luma = meshes(rows[1]).find(m => m.material.userData.npc5Tint.format === 'GarmentTint').material.userData.npc5Tint.uniforms.tLuma.value;
      const tint = P.makePackedTint({ tier: 0, format: 'GarmentTint', palette: row.palette,
        masks: [original.userData.npc5Tint.uniforms.tMask0.value], luma });
      mesh.material = tint.material; draw(); const garmentT0 = pixel(mesh);
      check(garmentT0.slice(0, 3).some(v => v > 0), 'T0 GarmentTint pixel'); mesh.material = original; tint.dispose();
      draw(); return { hold, cone, garmentT0 };
    }
    async function dispose() {
      const allocations = [];
      for (const row of rows) {
        row.npc5.release('smoke');
        const late = row.npc5.bind('late', id); row.npc5.release('late'); await late.ready;
        check(row.npc5.info().actors.length === 0 && late.root.parent === null, 'Cancelled generation reattached');
        row.npc5.dispose(); row.assets.dispose();
        check(row.assets.info().residentBytes === 0 && row.assets.info().geometryBytes === 0, 'Disposal leaked allocations');
        allocations.push(row.assets.info());
      }
      check(errors.length === 0, 'NPC5 runtime errors: ' + errors.join(', '));
      target.dispose(); renderer.dispose(); return { released: true, errors, allocations, programsCompiled: true };
    }
    window.__nk1lSmoke = { step, holdAndCone, dispose };
    return { renderer: gpu, webgl2: renderer.capabilities.isWebGL2, canonicalId: id, palettes: rows.map(r => r.palette) };
  });
  result.renderer = result.fixture.renderer;
  for (const name of ['l1', 'l0', 'hero']) {
    result.stages.push(await page.evaluate(name => window.__nk1lSmoke.step(name), name)); await save();
    if (name !== 'l0') await screenshot('nk1l-' + name + '.png');
  }
  result.holdAndShader = await page.evaluate(() => window.__nk1lSmoke.holdAndCone()); await save();
  result.stages.push(await page.evaluate(() => window.__nk1lSmoke.step('proxy')));
  result.lifecycle = await page.evaluate(() => window.__nk1lSmoke.dispose()); await save();

  phase = 'game';
  await page.goto(origin + '/index.html?quality=lite&qa=1&aq=0&time=10:00&timefreeze=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__hp?.teleport && !document.getElementById('startBtn')?.classList.contains('loading'), null, { timeout: 300000, polling: 1000 });
  await page.evaluate(() => {
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const solo = document.getElementById('mpSolo');
    const start = solo && !solo.disabled && getComputedStyle(solo).display !== 'none' ? solo : document.getElementById('startBtn');
    if (!start || start.disabled) throw Error('No enabled solo entry'); start.click();
  });
  await page.waitForFunction(() => document.getElementById('titleScreen')?.classList.contains('hidden'), null, { timeout: 180000, polling: 1000 });
  result.game = await page.evaluate(() => ({ entered: true, tier: window.__hp.tier, renderer: window.__hp.gpu })); await save();
  await page.evaluate(async () => {
    const { openPhone } = await import('/js/phone/registry.js');
    if (!openPhone('activities')) throw Error('Activities panel failed to open');
  });
  const tabs = page.locator('[data-a4-main-tabs] [role="tab"]');
  await tabs.first().waitFor({ state: 'visible' });
  result.tabs = await tabs.allTextContents();
  assert.deepEqual(result.tabs, ['Đời sống phố', 'Câu cá & diều', 'Bàn cờ']);
  for (const label of result.tabs) {
    await page.getByRole('tab', { name: label, exact: true }).click({ timeout: 120000 });
    assert.equal(await page.getByRole('tab', { name: label, exact: true }).getAttribute('aria-selected'), 'true');
  }
  await screenshot('nk1l-activities.png');
  result.board.actual = await page.evaluate(async () => {
    const mod = await import('/js/act3d/chess-game.js');
    const { fakeHost } = await import('/tests/fixtures/j13b_host.mjs');
    const f = fakeHost(), game = await mod.createGame(f.host, { tableId: 'chess-opera', seat: 0, online: false });
    await game.start();
    const api = { exports: Object.keys(mod).sort(), apiVersion: mod.apiVersion, available: mod.available,
      instanceVersion: game.apiVersion, gridVersion: game.grid.apiVersion, pieceSetVersion: game.pieceSet.apiVersion,
      pieces: game.snapshot().pieces.length };
    game.dispose(); return api;
  });
  assert.deepEqual(result.board.actual.exports, boardExports);
  for (const k of ['apiVersion', 'instanceVersion', 'gridVersion', 'pieceSetVersion']) assert.equal(result.board.actual[k], 1);
  assert.equal(result.board.actual.available, true); assert.equal(result.board.actual.pieces, 32);
  result.protectedUnchanged = JSON.stringify(before) === JSON.stringify(await hashes());
  assert.ok(result.protectedUnchanged, 'Pre-existing API, labels, hold code and fixtures changed');
  for (const file of runtimePaths) assert.equal(result.servedSha256[file], before[file], 'Browser must load the final source: ' + file);
  assert.deepEqual(result.pageerrors, []); assert.deepEqual(result.consoleErrors, []);
  assert.deepEqual(result.consoleWarnings.filter(e => e.phase === 'fixture'), []);
  assert.deepEqual(result.httpErrors, []);
  // Like the box game-shot harness, retain ERR_ABORTED diagnostics separately:
  // NPC5 aborts a raw fetch when its last file ref is released, including after
  // successful decode, and this smoke deliberately cancels pending generations.
  // Each completed LOD still must attach, verify its bytes and render pixels.
  assert.deepEqual(result.requestFailures.filter(e => !e.aborted), []);
  result.ok = true;
} catch (error) {
  result.error = error.stack; process.exitCode = 1;
} finally {
  await save();
  await browser?.close(); await new Promise(resolve => server.close(resolve));
}
console.log(JSON.stringify({ ok: result.ok, renderer: result.renderer, tabs: result.tabs,
  pageerrors: result.pageerrors.length, consoleErrors: result.consoleErrors.length,
  error: result.error, out }));
