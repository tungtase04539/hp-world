// Resume remaining acceptance assertions on the original, still-live Chromium.
// The original shooter Node is paused at its second screenshot, so route new
// static requests to IDENTICAL repo bytes until it resumes and closes normally.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { chromium } from '/usr/local/lib/node_modules/playwright-core/index.mjs';

const out = '/work/evidence/nx25', repo = fs.realpathSync(new URL('../../../../', import.meta.url)), shooterPid = Number(process.argv[2]);
if (!fs.readFileSync(`/proc/${shooterPid}/cmdline`, 'utf8').includes('/opt/box/game-shot.mjs')) throw Error('original shooter required');
const previous = JSON.parse(fs.readFileSync(path.join(out, 'browser-check.json'), 'utf8'));
fs.writeFileSync(path.join(out, 'browser-first-attempt.json'), JSON.stringify(previous, null, 2));
const result = { ...previous, assertions: previous.assertions.filter(x => x.pass), phases: [...previous.phases], pass: false, errors: [],
  resume: { shooterPid, at: new Date().toISOString(), browserLaunches: 0, routeAdapter: 'same source bytes; original static server temporarily paused' } };
result.repo = repo;
result.ports = JSON.parse(fs.readFileSync(path.join(out, 'ports.json'), 'utf8'));
delete result.fatal; delete result.shooter; delete result.stockSummary;
const save = () => fs.writeFileSync(path.join(out, 'browser-resume.json'), JSON.stringify(result, null, 2) + '\n');
const check = (condition, message) => { result.assertions.push({ message, pass: !!condition }); save(); assert.ok(condition, message); };
let page;
const trace = async name => { const value = await page.evaluate(() => window.__nx25.trace); fs.writeFileSync(path.join(out, `${name}.json.gz`), gzipSync(JSON.stringify(value))); return value; };
async function phase(name, frames = 0) {
  console.log(`NX25_RESUME ${name}`);
  const start = await page.evaluate(name => { window.__nx25.stage = name; return window.__nx25.trace.length; }, name);
  if (frames) await page.waitForFunction(({ start, frames }) => window.__nx25.trace.length >= start + frames, { start, frames }, { timeout: 240000, polling: 200 });
  const state = await page.evaluate(() => {
    const x = window.__nx25, g = x.game, c = g.camera, v = g.pState.mounted;
    return { phase: x.stage, frames: x.trace.length, cameraEvents: x.cameraEvents, position: c.position.toArray(), fov: c.fov,
      matrix: c.matrixWorld.toArray(), projection: c.projectionMatrix.toArray(), cam: { dist: g.cam.dist, pitch: g.cam.pitch, cur: g.cam.cur, yaw: g.cam.yaw },
      lease: x.lease?.state, vehicle: v ? { x: v.pos.x, z: v.pos.z, v: v.vel, h: v.heading } : null };
  }); result.phases.push(state); await trace('camera-trace'); save(); return state;
}
const requests = [], types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
try {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${result.ports.cdp}`);
  page = browser.contexts().flatMap(ctx => ctx.pages()).find(pg => pg.url().includes('/index.html'));
  if (!page) throw Error('original game page missing');
  await page.bringToFront();
  page.on('pageerror', e => { result.errors.push(e.message); save(); });
  await page.route(`http://127.0.0.1:${result.ports.shot}/**`, async route => {
    const pathname = decodeURIComponent(new URL(route.request().url()).pathname);
    const file = path.resolve(repo, '.' + pathname);
    if (!file.startsWith(repo + '/') || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      requests.push({ pathname, status: 404 }); return route.fulfill({ status: 404, body: '404' });
    }
    const body = fs.readFileSync(file); requests.push({ pathname, status: 200, sha256: createHash('sha256').update(body).digest('hex') });
    return route.fulfill({ status: 200, contentType: types[path.extname(file)] || 'application/octet-stream', body });
  });
  const baseline = previous.phases.find(row => row.phase === 'mounted-no-lease');
  // Reuse the exact remaining assertion source; no criteria are relaxed. The
  // only fixture correction is the explicit authored PC work rectangle above.
  const source = fs.readFileSync(new URL('./browser_check.mjs', import.meta.url), 'utf8');
  const start = source.indexOf('  result.nativeInput = await page.evaluate('), end = source.indexOf('\n} catch (error)', start);
  if (start < 0 || end < 0) throw Error('NX25 browser assertion boundary changed');
  result.resume.assertionSourceSha256 = createHash('sha256').update(source).digest('hex'); save();
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  await new AsyncFunction('page', 'phase', 'trace', 'check', 'result', 'out', 'path', 'fs', 'spawn', 'baseline', 'save', source.slice(start, end))(
    page, phase, trace, check, result, out, path, fs, spawn, baseline, save);
} catch (error) {
  result.fatal = String(error.stack || error); result.pass = false; save(); console.error(result.fatal);
  if (page) await trace('camera-trace').catch(() => {});
} finally {
  fs.writeFileSync(path.join(out, 'paused-server-routes.json'), JSON.stringify(requests, null, 2) + '\n');
  process.kill(shooterPid, 'SIGCONT');
  for (let i = 0; i < 240; i++) {
    const summary = JSON.parse(fs.readFileSync(path.join(out, 'shots/nx25-host/summary.json'), 'utf8'));
    if (summary.phase === 'done' || summary.fatal) { result.stockSummary = summary; break; }
    await sleep(1000);
  }
  result.pass = result.pass && result.stockSummary?.pass === true; save();
  console.log(JSON.stringify({ pass: result.pass, assertions: result.assertions.length, diag: result.diag, fatal: result.fatal }));
  process.exit(result.pass ? 0 : 1);
}
