// One CPU Chromium; no full-world simulation or runtime QA hooks. Uses the
// game-shot launch policy, absolute installed binaries and blocked workers.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
const root = path.resolve(fileURLToPath(new URL('../../../../', import.meta.url)));
const base = process.env.NX03_BASE_DIR || '/work/nx03-base';
const out = process.env.NX03_PROBE_OUT || '/work/evidence/nx03/probe';
fs.mkdirSync(out, { recursive: true });
const summary = { pass: false, note: 'CPU SwiftShader functionality, images and resource counts only; no GPU/FPS claim.',
  startedAt: new Date().toISOString(), shots: [], errors: [], shaderErrors: [], requests: [], legacyDiff: [], comparisons: [], sourceHashes: {} };
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
for (const file of ['js/jobs4/port/props.js', 'js/jobs4/port/material_port.js', 'js/gfx/materials/library.js', 'content/gfx/materials.json']) summary.sourceHashes[file] = hash(fs.readFileSync(path.join(root, file)));
summary.sourceHashes.baseProps = hash(fs.readFileSync(path.join(base, 'js/jobs4/port/props.js')));
const save = () => fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 2)); save();
const mime = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost'), isBase = url.pathname.startsWith('/__base/');
  const home = isBase ? base : root, rel = isBase ? url.pathname.slice('/__base'.length) : url.pathname;
  const file = path.resolve(home, '.' + decodeURIComponent(rel));
  if (!file.startsWith(home + path.sep)) { res.writeHead(403).end(); return; }
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
});
let browser;
const watchdog = setTimeout(() => { summary.fatal = 'probe internal timeout'; save(); browser?.close().finally(() => process.exit(3)); }, 850000);
try {
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(Number(process.env.NX03_PROBE_PORT || 8177), '127.0.0.1', resolve); });
  const { chromium } = await import('/usr/local/lib/node_modules/playwright-core/index.mjs');
  browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking', '--disable-component-update', '--no-first-run', '--disable-sync'] });
  summary.chromium = browser.version();
  const context = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage(); page.setDefaultTimeout(120000);
  page.on('pageerror', e => { summary.errors.push(String(e)); save(); });
  page.on('console', m => { if (m.type() === 'error') { (/shader|VALIDATE_STATUS|WebGLProgram/i.test(m.text()) ? summary.shaderErrors : summary.errors).push(m.text()); save(); } });
  page.on('requestfailed', r => { summary.requests.push([r.url(), r.failure()?.errorText]); save(); });
  page.on('response', r => { if (r.status() >= 400) { summary.requests.push([r.url(), r.status()]); save(); } });
  await page.goto('http://127.0.0.1:' + server.address().port + '/tests/v2/fixtures/nx03/stage.html', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForFunction(() => !!window.nx03Probe);
  summary.renderer = await page.evaluate(() => nx03Probe.info);
  const raw = new Map();
  for (const profile of ['T1', 'T3']) for (const night of [false, true]) for (const route of ['base', 'legacy', 'port']) {
    const build = await page.evaluate(config => nx03Probe.build(config), { profile, night, route });
    assert.equal(build.counts.calls, 4); if (route === 'port') assert.deepEqual(build.stats.routes, { converted: 4, local: 0 });
    for (const view of ['overview', 'iso', 'fenders']) {
      const name = [profile, night ? 'night' : 'day', route, view].join('-');
      const frame = await page.evaluate(view => nx03Probe.render(view), view), pixels = Buffer.from(frame.pixels); delete frame.pixels;
      assert.equal(frame.render.calls, build.counts.calls); assert.equal(frame.render.tris, build.counts.tris);
      assert.ok(frame.programs.every(p => p.runnable));
      raw.set(name, pixels); fs.writeFileSync(path.join(out, name + '.rgba.gz'), gzipSync(pixels));
      await page.screenshot({ path: path.join(out, name + '.png'), timeout: 120000 });
      summary.shots.push({ name, build, frame, pixelHash: hash(pixels) }); save();
      if (route === 'legacy') {
        const reference = raw.get(name.replace('-legacy-', '-base-'));
        const differingBytes = pixels.reduce((sum, value, i) => sum + (value !== reference[i] ? 1 : 0), 0);
        summary.legacyDiff.push({ name, differingBytes }); assert.equal(differingBytes, 0, 'legacy pixels changed');
      }
      if (route === 'port') {
        const reference = raw.get(name.replace('-port-', '-legacy-'));
        let abs = 0, changed = 0;
        for (let i = 0; i < pixels.length; i++) { abs += Math.abs(pixels[i] - reference[i]); if (pixels[i] !== reference[i]) changed++; }
        summary.comparisons.push({ name, meanAbsByteDifference: abs / pixels.length, changedBytes: changed });
      }
    }
    if (route === 'port') {
      const before = await page.evaluate(() => nx03Probe.render('overview'));
      await page.evaluate(config => nx03Probe.build(config), { profile, night, route });
      const after = await page.evaluate(() => nx03Probe.render('overview'));
      assert.deepEqual(after.programs.map(p => p.key).sort(), before.programs.map(p => p.key).sort(), 'stable rebuild programs');
      assert.deepEqual(after.memory, before.memory, 'stable rebuild resource count');
    }
    console.log([profile, night ? 'night' : 'day', route, 'complete'].join(' '));
  }
  summary.shared = await page.evaluate(() => nx03Probe.sharedLifetime());
  assert.equal(summary.shared.surviving.bindings, 4); assert.equal(summary.shared.surviving.disposed, false);
  assert.equal(summary.shared.surviving.renderCalls, 4); assert.equal(summary.shared.done.bindings, 0);
  assert.equal(summary.shared.done.lease, false); assert.ok(summary.shared.pools.every(p => p[1] === 0));
  summary.cleanup = await page.evaluate(() => nx03Probe.shutdown());
  for (const row of summary.cleanup.ledger) for (const value of Object.values(row.tracking)) assert.equal(value[0], value[1], 'owned resource released exactly once');
  assert.equal(summary.cleanup.memory.geometries, 0);
  assert.ok(summary.cleanup.compiled.some(s => s.key.includes('|nx03') && s.vertex.includes('attribute float gfxLayer') && s.vertex.includes('attribute vec3 gfxTint')));
  fs.writeFileSync(path.join(out, 'compiled.json.gz'), gzipSync(JSON.stringify(summary.cleanup.compiled, null, 2)));
  summary.cleanup.compiled = summary.cleanup.compiled.map(({ key, uniforms, vertex, fragment }) => ({ key, uniforms, vertexHash: hash(vertex), fragmentHash: hash(fragment) }));
  assert.deepEqual(summary.errors, []); assert.deepEqual(summary.shaderErrors, []); assert.deepEqual(summary.requests, []);
  summary.pass = true;
} catch (error) { summary.fatal = error.stack || String(error); }
finally { clearTimeout(watchdog); await browser?.close(); await new Promise(resolve => server.close(resolve)); summary.finishedAt = new Date().toISOString(); save(); }
console.log(JSON.stringify({ pass: summary.pass, fatal: summary.fatal, errors: summary.errors.length, shaders: summary.shaderErrors.length, shots: summary.shots.length, out }));
process.exitCode = summary.pass ? 0 : 1;
