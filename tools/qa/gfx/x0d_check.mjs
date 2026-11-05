#!/usr/bin/env node
/** One Chromium lifetime, one world boot. Software checks only: images, programs, APIs.
 * Save lossless RGBA gzip for every view and a small selection of PNGs (<=40 per run).
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { packRGBA, unpackRGBA } from './x0d_compare.mjs';
const args = process.argv.slice(2), arg = (key, fallback) => { const i = args.indexOf('--' + key); return i < 0 ? fallback : args[i + 1]; };
const root = path.resolve(arg('root', '/work/repo')), mode = arg('mode', 'off'), tier = +arg('tier', '1'), phone = args.includes('--phone');
const name = arg('name', `${mode}-${phone ? 'phone' : 't' + tier}`), out = path.resolve(arg('out', '/work/evidence/x0d'));
const require = createRequire(new URL('../../../server/package.json', import.meta.url)), sharp = require('sharp');
const { chromium } = await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(path.join(out, name), { recursive: true });
const result = { name, root, mode, tier, phone, note: 'SwiftShader: no FPS/frame/GPU performance verdict.', phase: 'start', pageerrors: [], errors: [], failed: [], aliases: [], captures: [], started: false };
const save = () => fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify(result, null, 2));
const phase = value => { result.phase = value; save(); console.log(name + ': ' + value); };
const sha = data => createHash('sha256').update(data).digest('hex');
const views = JSON.parse(fs.readFileSync(new URL('../views_std.json', import.meta.url)));
const mime = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.glb': 'model/gltf-binary', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  let rel; try { rel = decodeURIComponent(new URL(req.url, 'http://local').pathname).replace(/^\/+/, ''); } catch { res.writeHead(400).end(); return; }
  if (rel.split('/').includes('..')) { res.writeHead(403).end(); return; }
  let file = path.join(root, rel || 'index.html');
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  // The base worktree intentionally contains no asset copies. Both roots serve the same supplied lite files.
  if (!fs.existsSync(file) && /^assets(?:_lite)?\//.test(rel)) {
    let asset = path.join('/work/repo', rel);
    if (!fs.existsSync(asset) && /^assets\/.+\.glb$/i.test(rel)) asset = path.join('/work/repo', rel.replace(/^assets\//, 'assets_lite/'));
    if (fs.existsSync(asset)) { file = asset; if (!result.aliases.includes(rel)) result.aliases.push(rel); }
  }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(file).pipe(res);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser, page;
const watchdog = setTimeout(() => { result.fatal = 'Whole boot exceeded 3600 seconds'; save(); browser?.close().finally(() => process.exit(3)); }, 3600000);
async function programs() {
  const list = await page.evaluate(() => {
    const r = __hp.renderer, gl = r.getContext();
    return r.info.programs.map(p => ({ name: p.name || '', cacheKey: p.cacheKey, shaders: (gl.getAttachedShaders(p.program) || []).map(s => ({ type: gl.getShaderParameter(s, gl.SHADER_TYPE), source: gl.getShaderSource(s) })).sort((a, b) => a.type - b.type) }));
  });
  return list.map(p => ({ ...p, keySha: sha(p.cacheKey), sourceSha: sha(p.shaders.map(s => s.source).join('\n')) })).sort((a, b) => a.cacheKey.localeCompare(b.cacheKey));
}
async function frames(count = 2) {
  await page.evaluate(n => new Promise((resolve, reject) => { let count = 0; const timer = setTimeout(() => { off(); reject(Error('rendered frames timeout')); }, 240000);
    const off = __hp.hooks.on('rendered', () => { if (++count >= n) { off(); clearTimeout(timer); resolve(); } }); }), count);
}
async function camera(view, hour = 10, weather = 'clear') {
  await page.evaluate(({ v, hour, weather }) => {
    const h = __hp; h.weather.force(weather, true); h.setTime(hour / 24); h.camOcclusion(false); h.traffic?.setEnabled?.(false);
    h.aerialOff(); if (v.kind === 'aerial') h.aerial(v.x, v.z, v.half || 400);
    else h.teleport(v.X ?? v.x, v.Z ?? v.z, v.kind === 'pano' ? -v.h * Math.PI / 180 : v.yaw ?? 0, v.kind === 'pano' ? .02 : v.pitch ?? .02, v.kind === 'pano' ? .1 : v.dist ?? 10);
    h.player.group.visible = false;
  }, { v: view, hour, weather });
  await frames(2);
}
async function capture(id, keep = false) {
  const png = await page.screenshot({ timeout: 240000, scale: 'css' }), raw = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const file = `${name}/${id}.rgba.gz`; fs.writeFileSync(path.join(out, file), gzipSync(packRGBA(raw.data, raw.info.width, raw.info.height), { level: 9 }));
  if (keep) fs.writeFileSync(path.join(out, name, id + '.png'), png);
  if (id.startsWith('fxaa-')) await sharp(png).extract({ left: 160, top: 80, width: 320, height: 180 }).png().toFile(path.join(out, name, id + '-crop.png'));
  const row = { id, file, width: raw.info.width, height: raw.info.height, sha: sha(raw.data) }; result.captures.push(row); save(); return row;
}
try {
  phase('launch');
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/chromium', headless: true, timeout: 180000,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking', '--disable-component-update', '--no-first-run', '--disable-sync', '--disable-features=Translate,MediaRouter,OptimizationHints', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 640, height: 360 }, deviceScaleFactor: phone ? 3 : 1,
    isMobile: phone, hasTouch: phone, serviceWorkers: 'block', ...(phone ? { userAgent: 'Mozilla/5.0 (Linux; Android 14; TestPhone) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' } : {}) });
  page = await context.newPage();
  page.on('pageerror', e => { result.pageerrors.push(e.message); save(); });
  page.on('console', m => { if (m.type() === 'error') result.errors.push(m.text().slice(0, 3000)); });
  page.on('response', r => { if (r.status() >= 400) result.failed.push({ status: r.status(), url: r.url().replace(/^http:\/\/[^/]+/, '') }); });
  await page.addInitScript(({ phone }) => {
    let seed = 314159; Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    Date.now = () => 1793872800000;
    if (phone) {
      const get = WebGL2RenderingContext.prototype.getParameter;
      WebGL2RenderingContext.prototype.getParameter = function(p) { return p === 37446 ? 'Phone test adapter' : get.call(this, p); };
    }
  }, { phone });
  result.emulation = phone ? { gpuStringOverride: 'Phone test adapter', reason: 'Exercise phone policy on a software renderer; never a hardware claim' } : { qaProfileOverride: mode === 'on' ? 'T' + tier : null };
  const query = new URLSearchParams({ qa: '1', perfstatic: '1', timefreeze: '1', time: '10', weather: 'clear', traffic: 'off', aq: '0' });
  if (!phone) query.set('qaTier', String(tier));
  if (mode === 'on' && args.includes('--isolate-core')) { result.isolated = true; query.set('gfx2', 'core,grade'); }
  if (mode === 'on') { if (!query.has('gfx2')) query.set('gfx2', '1'); if (!phone) query.set('qaProfile', 'T' + tier); }
  else if (root !== '/work/base') query.set('gfx2', '0');
  result.url = `http://127.0.0.1:${server.address().port}/index.html?${query}`;
  phase('world'); await page.goto(result.url, { waitUntil: 'domcontentloaded', timeout: 300000 });
  await page.waitForFunction(() => !!window.__hp?.teleport && __hp.timing?.warm && !document.getElementById('startBtn')?.classList.contains('loading'), null, { timeout: 900000 });
  // Let the loading queues finish before Start; capture remains at Start +3s.
  await page.waitForTimeout(15000);
  phase('start');
  await page.evaluate(() => { document.querySelector('#appearanceChoice button[data-gender="male"]')?.click(); (document.getElementById('mpSolo') || document.getElementById('startBtn')).click(); });
  await page.waitForFunction(() => document.getElementById('titleScreen')?.classList.contains('hidden'), null, { timeout: 300000 }); result.started = true;
  const atStart = await programs(); result.startPrograms = atStart.map(({ shaders, ...p }) => p);
  await page.evaluate(() => { const h = __hp; window.__x0dStart = h.gfx?.warmup?.snapshot(); h.pinQuality(true); h.camOcclusion(false);
    for (const el of document.querySelectorAll('body > :not(canvas):not(script):not(style)')) if (el.id !== 'scene') el.style.visibility = 'hidden'; });
  await page.waitForTimeout(3000);
  const sources = await programs();
  fs.writeFileSync(path.join(out, name + '-programs.json.gz'), gzipSync(JSON.stringify(sources)));
  result.programs = sources.map(({ shaders, ...p }) => p);
  result.device = await page.evaluate(() => ({ tier: __hp.tier, gpu: __hp.gpu, composer: !!__hp.post.composer, description: __hp.gfx?.pipeline?.describe() ?? null, bench: __hp.gfx?.governor?.bench ?? null }));
  if (mode === 'on') {
    result.caps = await page.evaluate(() => { const h = __hp, initial = h.gfx.pipeline.describe().frameCap, control = document.querySelector('select[data-graphics="fps"]');
      const option120 = !!control?.querySelector('option[value="120"]');
      dispatchEvent(new CustomEvent('hp-graphics-change', { detail: { fps: '120', battery: false } })); const cap120 = h.gfx.pipeline.describe().frameCap;
      dispatchEvent(new CustomEvent('hp-graphics-change', { detail: { fps: 'auto', battery: true } })); const battery = h.gfx.pipeline.describe().frameCap;
      dispatchEvent(new CustomEvent('hp-graphics-change', { detail: { fps: 'auto', battery: false } })); const auto = h.gfx.pipeline.describe().frameCap;
      return { initial, option120, cap120, battery, auto }; });
    if (!phone) {
      await page.evaluate(() => { const p = __hp.post.finalPass; p.setIdentity(true); p.setFxaa(false); p.setSharpen(0); __hp.gfx.dynres.pin(1); });
    }
  }
  if (mode === 'off' && root !== '/work/base' && tier === 3) {
    phase('detached shader check after source snapshot');
    const errorsBefore = result.errors.length;
    result.shaderProbe = await page.evaluate(async () => {
      const h = __hp, T = h.THREE, renderer = h.renderer, previous = renderer.getRenderTarget();
      const [{ SceneAOPass }, { createRTPool }, { createLutDriver }, { LUT_DATA }, { createFinalPass2 }] = await Promise.all([
        import('/js/post.js'), import('/js/gfx/rtpool.js'), import('/js/gfx/lut.js'), import('/js/gfx/lut_data.js'), import('/js/gfx/finalpass.js')]);
      const scene = new T.Scene(), camera = new T.PerspectiveCamera(60, 1, .1, 10), geometry = new T.BoxGeometry(), material = new T.MeshBasicMaterial();
      camera.position.z = 3; scene.add(new T.Mesh(geometry, material));
      const pool = createRTPool({ maxRenderMP: .9 }), pass = new SceneAOPass(scene, camera, { dynres: pool, ao: true, samples: 0 }); pass.setSize(64, 64); pool.setScale(.6);
      const lut = createLutDriver({ data: LUT_DATA, taps: 3 }), final = createFinalPass2({ profile: 'T3', lut }), target = new T.WebGLRenderTarget(64, 64, { type: T.HalfFloatType });
      const pixel = new Uint16Array(4), gl = renderer.getContext();
      try {
        pass.render(renderer, target);
        for (const m of final.materials.values()) { final.material = m; final.fsQuad.material = m; final.render(renderer, target, pass.sceneRT); renderer.readRenderTargetPixels(target, 0, 0, 1, 1, pixel); }
        return { variants: final.materials.size, error: gl.getError(), programs: renderer.info.programs.filter(p => p.name?.startsWith('X0d')).map(p => ({ name: p.name, runnable: p.diagnostics?.runnable ?? null })) };
      } finally {
        renderer.setRenderTarget(previous); final.dispose(); lut.dispose(); target.dispose(); geometry.dispose(); material.dispose();
        for (const name of ['aoMat', 'blurMat', 'compMat', 'copyMat']) pass[name].dispose();
        for (const rt of Object.values(pool.targets)) rt.dispose();
      }
    });
    result.shaderProbe.errors = result.errors.slice(errorsBefore);
  }
  if (!phone) {
    for (let i = 0; i < views.length; i++) {
      phase(`day ${i + 1}/24`); await camera(views[i]); await capture('day-' + views[i].id, i === 0);
      if (i === 0) await capture('aa-' + views[i].id);
    }
    if (mode === 'off') for (let i = 0; i < 6; i++) { phase(`night ${i + 1}/6`); await camera(views[i], 21); await capture('night-' + views[i].id, i === 0); }
    if (mode === 'on' && tier === 1) {
      phase('fxaa and pin'); await camera(views[3]); await capture('fxaa-off', true);
      await page.evaluate(() => __hp.post.finalPass.setFxaa(true)); await frames(2); await capture('fxaa-on', true);
      result.pin = await page.evaluate(() => {
        const g = __hp.gfx, targets = Object.values(g.pipeline.pool.targets), originals = []; let reallocations = 0;
        for (const target of targets) for (const key of ['setSize', 'dispose']) { const method = target[key]; originals.push([target, key, method]); target[key] = function(...args) { reallocations++; return method.apply(this, args); }; }
        const began = performance.now(); g.dynres.pin(.6); const elapsedMs = performance.now() - began;
        const describe = g.pipeline.describe(), viewport = targets[0].viewport.toArray();
        for (const [target, key, method] of originals) target[key] = method;
        return { reallocations, elapsedMs, describe, viewport };
      });
      await frames(2); const shot = await capture('pin-06', true);
      const raw = unpackRGBA(gunzipSync(fs.readFileSync(path.join(out, shot.file)))).data, w = shot.width, h = shot.height;
      const black = i => raw[i * 4] <= 2 && raw[i * 4 + 1] <= 2 && raw[i * 4 + 2] <= 2;
      result.pin.blackBorders = [Array.from({ length: w }, (_, x) => x), Array.from({ length: w }, (_, x) => (h - 1) * w + x),
        Array.from({ length: h }, (_, y) => y * w), Array.from({ length: h }, (_, y) => y * w + w - 1)].filter(edge => edge.every(black)).length;
      await page.evaluate(() => __hp.gfx.dynres.pin(1));
    }
    if (mode === 'on' && tier === 3) {
      await page.evaluate(() => __hp.post.finalPass.setIdentity(false));
      for (const hour of [12, 21]) { phase('grade ' + hour); await camera(views[0], hour); await capture('grade-' + hour, true); }
    }
  } else { phase('phone capture'); await frames(2); await capture('phone', true); }
  phase('60s drive');
  const driveStart = Date.now();
  for (let i = 0; i < 8; i++) { await camera(views[i], [10, 21, 6][Math.floor(i / 3)], ['clear', 'showers', 'fog'][Math.floor(i / 3)]); await page.waitForTimeout(7500); }
  result.driveWallMs = Date.now() - driveStart;
  const after = await programs(), keys = new Set(atStart.map(p => p.cacheKey));
  result.late = after.filter(p => !keys.has(p.cacheKey)).map(({ shaders, ...p }) => p);
  if (mode === 'on') result.lateOwned = await page.evaluate(() => __hp.gfx.warmup.since(window.__x0dStart).filter(p => p.name.startsWith('X0d')));
  result.final = await page.evaluate(() => ({ description: __hp.gfx?.pipeline?.describe() ?? null, lutStats: __hp.gfx?.lut?.stats ?? null,
    cache: localStorage.getItem('hp3d.gfx.mbench.v1'), assetFailures: (() => { const last = new Map(); for (const entry of __hp.assetFetchLog?.() || []) last.set(entry.url, entry); return [...last.values()].filter(e => e.error); })() }));
  if (mode === 'off' && root !== '/work/base' && tier === 3) {
    phase('isolated CPU checks after browser evidence');
    await browser.close(); browser = null;
    // Run timing-sensitive Node tests with no Chrome process; game snapshots are complete.
    const { execFileSync } = await import('node:child_process');
    for (const [tree, label] of [['/work/base', 'base'], ['/work/repo', 'final']]) {
      try { const log = execFileSync(process.execPath, ['--import', './tests/net/register.mjs', '--test', '--test-concurrency=1', 'tests/j13b_ai.test.mjs'], { cwd: tree, timeout: 180000, encoding: 'utf8' }); fs.writeFileSync(path.join(out, 'tests_chess_' + label + '.txt'), log); }
      catch (error) { fs.writeFileSync(path.join(out, 'tests_chess_' + label + '.txt'), String(error.stdout || '') + String(error.stderr || '')); }
    }
  }
  if (mode === 'on') {
    const d = result.device.description, b = result.device.bench, c = result.caps;
    result.checks = { composer: result.device.composer, profile: d?.profile === (phone ? 'T1' : 'T' + tier),
      aa: d?.aa === (phone || tier === 1 ? 'FXAA' : 'MSAA'), taps: d?.lutTaps === (phone || tier === 1 ? 1 : 3),
      msaa: d?.msaaSamples === (phone || tier === 1 ? 0 : 4), auto60: c.auto === 60, battery30: c.battery === 30,
      option120: c.option120 === (!phone && tier === 3), cap120: c.cap120 === (!phone && tier === 3 ? 120 : 60), warm: result.lateOwned.length === 0 };
    if (phone) Object.assign(result.checks, { phoneSource: ['phone-default', 'phone-bench'].includes(d.source),
      benchmarkRan: !!b && !b.cached, benchmarkDeadline: !!b && b.elapsedMs <= 400, benchmarkDisposed: b?.disposed === true, benchmarkCached: !!result.final.cache });
    if (result.pin) Object.assign(result.checks, { pinNoReallocation: result.pin.reallocations === 0, pinCpu: result.pin.elapsedMs <= 2, pinScale: result.pin.describe.scale === .6, pinBorders: result.pin.blackBorders === 0 });
  }
  result.pass = Object.values(result.checks || {}).every(v => v === true) && result.started && !result.pageerrors.length && !result.errors.some(e => /Shader Error|VALIDATE_STATUS|gl\.INVALID/.test(e)) && !(result.lateOwned?.length);
  phase('complete');
} catch (error) { result.fatal ||= error.stack; result.pass = false; phase('failed'); }
finally { save(); clearTimeout(watchdog); await browser?.close(); await new Promise(resolve => server.close(resolve)); }
console.log(JSON.stringify({ name, pass: result.pass, fatal: result.fatal, pageerrors: result.pageerrors.length, late: result.late?.length, captures: result.captures.length }));
process.exitCode = result.pass ? 0 : 1;
