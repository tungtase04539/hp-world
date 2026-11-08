// Run directly with Node 24. Reuses the public procedural helpers from the
// unchanged NK1l test; importing them also runs its 33 hermetic checks.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { makeFixture, makeGLB, makePNG } from './nk1l.test.mjs';

const root = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const output = path.resolve(root, process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'out');
await fs.mkdir(output, { recursive: true });
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const read = name => fs.readFile(path.join(root, name), 'utf8');
const protectedPaths = ['tests/npc5/nk1l.test.mjs', 'tests/npc5/fixtures/nk1l/recipe.json',
  'tests/j13a_contract.test.mjs', 'tests/j13b_adapter.test.mjs', 'tests/fixtures/j13a_standing_adapter.mjs',
  'js/act3d/seat.js', 'js/act3d/chess-game.js', 'js/act3d/board-boot.js',
  'js/phone/activities.js', 'js/life.js', 'js/life2.js', 'js/player_hold.js',
  ...['renderer', 'assets', 'packed_tint', 'rig', 'lod'].map(name => 'js/npc5/' + name + '.js')];
const hashes = async () => Object.fromEntries(await Promise.all(protectedPaths.map(async name => [name, sha(await read(name))])));
const summary = { ok: false, baseline: spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim(),
  fixture: 'Existing procedural NK1l geometry; canonical D4 identity/palette. No production-art or performance claim.',
  protectedBefore: await hashes(), pageerrors: [], consoleErrors: [], consoleWarnings: [], failedRequests: [], httpErrors: [], screenshots: [] };
const save = () => fs.writeFile(path.join(output, 'nk1l-smoke.json'), JSON.stringify(summary, null, 2) + '\n');
await save();
// Keep the existing fishing/kite split and both Board v1 contracts in this
// reproducible smoke command. The asset-gated N1 full case is left untouched.
const regressionFiles = ['tests/j12a_hold.test.mjs', 'tests/j12a_kite_hook.test.mjs',
  'tests/j12aF_integration.test.mjs', 'tests/j12a_fish_state.test.mjs',
  'tests/j12b_kite_sim.test.mjs', 'tests/j12b_kite_session.test.mjs',
  'tests/j13a_contract.test.mjs', 'tests/j13b_adapter.test.mjs', 'tests/phone_activities.test.mjs'];
const regressionArgs = ['--import', './tests/net/register.mjs', '--test', '--test-concurrency=1', '--test-reporter=tap', ...regressionFiles];
const regressions = spawnSync(process.execPath, regressionArgs, { cwd: root, encoding: 'utf8', timeout: 120000, maxBuffer: 8 * 1024 * 1024 });
const regressionLog = (regressions.stdout || '') + (regressions.stderr || '');
await fs.writeFile(path.join(output, 'nk1l-regressions.tap'), regressionLog);
summary.regressions = { files: regressionFiles, exit: regressions.status,
  counts: Object.fromEntries([...regressionLog.matchAll(/^# (tests|pass|fail|skipped|todo) (\d+)/gm)].map(m => [m[1], +m[2]])),
  skipped: regressionLog.split('\n').filter(line => /# SKIP/.test(line)), log: 'nk1l-regressions.tap' };
await save(); assert.equal(regressions.status, 0, 'Existing hold/Board/Activities tests');
const fixture = makeFixture();
fixture.manifest.d4Looks = JSON.parse(await read('content/v2/npc_looks.json'));
const binding = fixture.manifest.sourceContract.bindings.find(b => b.row === 1);
fixture.manifest.looks = [{ id: binding.canonicalId, d4Id: binding.d4Id, states: fixture.look.states }];
const file = (name, bytes) => { fixture.files.set(name, bytes); return { path: name, bytes: bytes.length, sha256: sha(bytes) }; };
for (const [id, rgba] of [['garment', [255, 0, 0, 0]], ['luma', [128, 128, 128, 255]]]) {
  const png = makePNG(rgba);
  fixture.manifest.textures.push({ id, allocationId: id, page: 'hero', role: id === 'luma' ? 'luma' : 'tint',
    width: 1, height: 1, format: 'rgba8', layers: 1, faces: 1, encoding: 'png', mips: [{ width: 1, height: 1, bytes: 4 }],
    contentSha256: sha(png), decodedSha256: sha(Buffer.from(rgba)), file: file('fixture/' + id + '.png', png) });
}
const gripFile = file('fixture/grip.glb', makeGLB({ rigid: true, grip: true, morph: false }).bytes);
for (const variant of ['full', 'lite']) {
  const body = fixture.manifest.parts.find(p => p.id === variant + '-hero-0');
  body.tint = { format: 'GarmentTint', mask: 'garment', luma: 'luma' }; body.textureIds = ['garment', 'luma'];
  const prop = { ...structuredClone(fixture.manifest.parts.find(p => p.id === variant + '-hero-1')),
    id: variant + '-grip', kind: 'prop', designId: 'phone', socket: 'S_RH', twoHanded: true, file: gripFile };
  delete prop.skin; delete prop.morphNames;
  fixture.manifest.parts.push(prop); fixture.look.states[0].parts[variant].hero.push(prop.id);
}
const contractTest = await read('tests/j13a_contract.test.mjs');
const hostMethods = contractTest.match(/for\(const k of (\[[^\]]+\])\)assert\.equal\(typeof host\[k\]/);
assert.ok(hostMethods, 'Existing Board v1 method fixture must be readable');
const seatImports = contractTest.match(/import \{([^}]+)\} from '\.\.\/js\/act3d\/seat\.js'/);
assert.ok(seatImports, 'Existing Board v1 exported names must be readable');
const chessImports = (await read('tests/j13b_adapter.test.mjs')).match(/import \{([^}]+)\} from '\.\.\/js\/act3d\/chess-game\.js'/);
assert.ok(chessImports, 'Existing chess v1 export contract must be readable');
const boardExpectation = { methods: JSON.parse(hostMethods[1].replaceAll("'", '"')),
  imports: seatImports[1].split(',').map(s => s.trim()),
  adapterExports: chessImports[1].split(',').map(s => s.trim()).sort(),
  fixtureExports: [...(await read('tests/fixtures/j13a_standing_adapter.mjs')).matchAll(/export\s+(?:async\s+)?(?:function|const)\s+(\w+)/g)].map(m => m[1]).sort() };

const html = `<!doctype html><html lang="vi" data-theme="day"><meta charset="utf-8">
<title>NK1l functional smoke</title><link rel="icon" href="data:,">
<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>
<link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/apps4.css">
<link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/phone.css">
<style>body{margin:0;background:#18232d;color:#eee;font:14px sans-serif}header{padding:12px}canvas{display:block;margin:auto}</style>
<header>NK1l · fixture thủ tục · kiểm chức năng</header><div id="render"></div>
<script type="module">import * as smoke from '/tests/npc5/nk1l_smoke_page.mjs';window.smoke=smoke;</script></html>`;
const mime = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost'), name = decodeURIComponent(url.pathname).slice(1);
    res.setHeader('Cache-Control', 'no-store');
    if (name === '__nk1l.html') return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
    if (name === 'fixture/manifest.json') return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(fixture.manifest));
    if (fixture.files.has(name)) return res.writeHead(200, { 'Content-Type': 'application/octet-stream' }).end(fixture.files.get(name));
    const filename = path.resolve(root, name);
    if (!filename.startsWith(root + path.sep)) return res.writeHead(403).end();
    const bytes = await fs.readFile(filename);
    res.writeHead(200, { 'Content-Type': mime[path.extname(filename)] || 'application/octet-stream' }).end(bytes);
  } catch { res.writeHead(404).end(); }
});
let browser;
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { chromium } = await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], timeout: 180000 });
  summary.chromium = browser.version();
  const context = await browser.newContext({ viewport: { width: 800, height: 540 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage(); page.setDefaultTimeout(180000);
  page.on('pageerror', error => { summary.pageerrors.push(error.message); console.error('PAGEERROR', error.message); });
  page.on('console', msg => { if (msg.type() === 'error') summary.consoleErrors.push(msg.text()); if (msg.type() === 'warning') summary.consoleWarnings.push(msg.text()); });
  page.on('requestfailed', req => summary.failedRequests.push({ url: req.url(), error: req.failure()?.errorText }));
  page.on('response', res => { if (res.status() >= 400) summary.httpErrors.push({ url: res.url(), status: res.status() }); });
  await page.goto('http://127.0.0.1:' + server.address().port + '/__nk1l.html?qa=1&quality=lite');
  await page.waitForFunction(() => window.smoke, null, { timeout: 30000 });
  summary.device = await page.evaluate(() => smoke.init()); await save();
  summary.tiers = [];
  for (const tier of [0, 1, 2, 3]) {
    summary.tiers.push(await page.evaluate(t => smoke.rendererCase(t), tier));
    const name = 'nk1l-tier-' + tier + '.png';
    await page.locator('#render').screenshot({ path: path.join(output, name) }); summary.screenshots.push(name); await save();
  }
  summary.shader = await page.evaluate(() => smoke.shaderCases()); await save();
  summary.board = await page.evaluate(expectation => smoke.boardCase(expectation), boardExpectation); await save();
  await page.evaluate(() => smoke.activitiesCase());
  const tabs = page.locator('[data-a4-main-tabs] [role=tab]');
  summary.tabs = await tabs.allTextContents();
  assert.deepEqual(summary.tabs, ['Đời sống phố', 'Câu cá & diều', 'Bàn cờ']);
  summary.selectedTabs = [];
  for (const label of summary.tabs) {
    await page.getByRole('tab', { name: label, exact: true }).click();
    assert.equal(await page.getByRole('tab', { name: label, exact: true }).getAttribute('aria-selected'), 'true');
    assert.ok(await page.locator('[role=tabpanel]').innerText()); summary.selectedTabs.push(label);
  }
  await page.screenshot({ path: path.join(output, 'nk1l-activities.png') }); summary.screenshots.push('nk1l-activities.png');
  await page.evaluate(() => smoke.dispose());
  summary.fetches = await page.evaluate(() => smoke.fetchTrace());
  // NK1l aborts the file controller after the final reader releases it. Chromium
  // can report ERR_ABORTED after those bytes have already passed hash/decode.
  summary.expectedAborts = summary.failedRequests.filter(req => req.error === 'net::ERR_ABORTED'
    && summary.fetches.some(row => row.url === req.url && row.aborted && row.status === 200 && row.bodyUsed && row.bodyLocked === false));
  assert.equal(summary.expectedAborts.length, summary.failedRequests.length, 'no unexpected request failures');
  summary.protectedAfter = await hashes(); assert.deepEqual(summary.protectedAfter, summary.protectedBefore);
  for (const key of ['pageerrors', 'consoleErrors', 'consoleWarnings', 'httpErrors']) assert.deepEqual(summary[key], [], key);
  summary.ok = true;
} catch (error) { summary.error = error.stack; process.exitCode = 1; }
finally { await save(); await browser?.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
console.log('NK1L_SMOKE ' + JSON.stringify({ ok: summary.ok, renderer: summary.device?.renderer, error: summary.error, output }));
