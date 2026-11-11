import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { acquireGpu } from '../../../../tools/qa/gpulock.mjs';
import { assertAppleGPU } from '../../../../mac-kit/smoke_mac.mjs';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const args = process.argv.slice(2), options = {};
for (let i = 0; i < args.length; i += 2) {
  if (!['--base', '--out'].includes(args[i]) || !args[i + 1]) throw Error('usage: native_probe.mjs --base SHA --out DIR');
  options[args[i].slice(2)] = args[i + 1];
}
if (!/^[a-f0-9]{40}$/.test(options.base || '') || !options.out) throw Error('base SHA and output directory required');
const out = path.resolve(options.out), stopAt = Date.now() + 300000;
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const check = (ok, message) => { if (!ok) throw Error(message); };
fs.mkdirSync(out, { recursive: true });
const source = execFileSync('git', ['show', `${options.base}:js/jobs4/food/servings.js`], { cwd: root, timeout: 30000, maxBuffer: 1e6 });
check((source.toString().match(/^import .+$/gm) || []).join('\n') === "import * as THREE from 'three';", 'base module must import only three');
const baseFile = path.join(out, 'base-servings.mjs');
fs.writeFileSync(baseFile, source, { mode: 0o600 }); fs.chmodSync(baseFile, 0o600);
const candidateSource = fs.readFileSync(path.join(root, 'js/jobs4/food/servings.js'));
const result = {
  base: options.base, started: new Date().toISOString(), host: { platform: process.platform, arch: process.arch, node: process.version },
  sourceHashes: { base: hash(source), candidate: hash(candidateSource), three: hash(fs.readFileSync(path.join(root, 'lib/three.module.js'))), look: hash(fs.readFileSync(path.join(root, 'content/v2/jobs_food_look.json'))) },
  browserLifetimes: 0, rows: [], errors: [], requests: [], cleanup: {},
};
let browser, server, release, page;
const write = () => fs.writeFileSync(path.join(out, 'native.json'), JSON.stringify(result, null, 2) + '\n');
async function close() {
  try {
    if (browser) { await browser.close({ reason: 'NX72 probe complete' }); browser = null; result.cleanup.browserClosed = true; }
  } finally {
    try {
      if (server) {
        await new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }); server = null; result.cleanup.serverClosed = true;
      }
    } finally { if (release) { await release(); release = null; result.cleanup.nestedGpuLeaseReleased = true; } }
  }
}
process.once('SIGTERM', () => { result.errors.push('SIGTERM'); process.exitCode = 124; void close().finally(write); });
try {
  check(process.platform === 'darwin' && process.arch === 'arm64', 'native Apple Silicon host required');
  check(process.env.PW_PATH && process.env.CHROME_PATH, 'installed PW_PATH and CHROME_PATH required');
  check(fs.existsSync(process.env.PW_PATH) && fs.existsSync(process.env.CHROME_PATH), 'installed native tools missing');
  const pw = await import(pathToFileURL(process.env.PW_PATH).href);
  release = await acquireGpu('NX72 food normal base/candidate', 60000);
  result.sharedMacLease = Boolean(process.env.HPW_MAC_GPU_LEASE);
  check(result.sharedMacLease, 'Mac preload must share the existing GPU lease');
  server = http.createServer((req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
      const file = pathname === '/__nx72_base__/servings.js' ? baseFile : path.resolve(root, '.' + pathname);
      if (file !== baseFile && !file.startsWith(root)) throw Error('outside repository');
      if (!fs.statSync(file).isFile()) throw Error('not a file');
      const type = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' }[path.extname(file)];
      if (!type) throw Error('unsupported static type');
      res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', type);
      result.requests.push({ path: pathname, status: 200 });
      const stream = fs.createReadStream(file); stream.on('error', error => { result.errors.push(error.message); res.destroy(); }); stream.pipe(res);
    } catch (error) { result.requests.push({ path: req.url, status: 404 }); res.writeHead(404); res.end('Not found'); }
  });
  server.requestTimeout = 30000; server.headersTimeout = 10000; server.keepAliveTimeout = 1000;
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  result.launchArgs = ['--use-angle=metal', '--enable-gpu', '--disable-background-timer-throttling'];
  browser = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, timeout: 30000, args: result.launchArgs });
  result.browserLifetimes++; result.browserVersion = browser.version();
  page = await browser.newPage({ viewport: { width: 800, height: 640 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(30000);
  page.on('pageerror', error => result.errors.push('pageerror: ' + error.message));
  page.on('console', message => { if (message.type() === 'error') result.errors.push('console: ' + message.text()); });
  page.on('requestfailed', request => result.errors.push('requestfailed: ' + request.url() + ' ' + request.failure()?.errorText));
  await page.goto(`http://127.0.0.1:${server.address().port}/tests/v2/fixtures/nx72/native.html`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.nx72));
  result.gpu = assertAppleGPU(await page.evaluate(() => window.nx72.info));
  check(/metal/i.test(result.gpu.renderer), 'measured renderer must use Metal');
  result.setup = await page.evaluate(() => window.nx72.setup);
  for (const profile of ['T0', 'T3']) for (const foodId of ['banh_ran', 'chao_ca', 'tra_da']) for (const state of ['raw', 'cooking', 'eaten']) for (const version of ['base', 'candidate']) {
    check(Date.now() < stopAt, 'native probe five-minute deadline');
    const row = await page.evaluate(options => window.nx72.renderCase(options), { version, foodId, profile, state });
    row.screenshot = `${profile}-${foodId}-${state}-${version}.png`;
    try { await page.locator('canvas').screenshot({ path: path.join(out, row.screenshot), timeout: 30000 }); }
    finally { row.afterDispose = await page.evaluate(() => window.nx72.disposeCurrent()); }
    row.screenshotSHA256 = hash(fs.readFileSync(path.join(out, row.screenshot)));
    result.rows.push(row); write();
  }
  result.shutdown = await page.evaluate(() => window.nx72.shutdown());
  check(result.errors.length === 0 && !result.requests.some(request => request.status !== 200), 'browser/request errors');
  check(result.rows.length === 36 && result.browserLifetimes === 1, 'incomplete native matrix');
  check(result.shutdown.renderers === 1 && result.shutdown.renderingContexts === 1 && result.shutdown.disposedServings === 36, 'single-context lifecycle mismatch');
  for (const foodId of ['banh_ran', 'chao_ca']) check(result.rows.some(row => row.version === 'base' && row.foodId === foodId && row.measured.maxAngleDegrees > 1), 'base direction error must exceed one degree for ' + foodId);
  result.ok = true;
} catch (error) {
  result.ok = false; result.errors.push(error.stack || String(error)); process.exitCode = 1;
} finally {
  try { await close(); } catch (error) { result.ok = false; result.errors.push('cleanup: ' + (error.stack || String(error))); process.exitCode = 1; }
  result.ended = new Date().toISOString(); write();
}
console.log(JSON.stringify({ ok: result.ok, gpu: result.gpu, rows: result.rows.length, errors: result.errors, cleanup: result.cleanup, output: path.join(out, 'native.json') }));
