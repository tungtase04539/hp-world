// REL1: deliberately non-releasable local builds and real-GPU Pages evidence.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as build from '../build_pages.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TMP = path.resolve('C:/Users/Admin/hp-world-work/jobs-out/REL1/tmp');
const BASE = 'b5304f073b57f2447d62de66df15b4961f562e76';
const git = (...args) => execFileSync('git', ['-C', ROOT, ...args], { maxBuffer: 256 * 1024 * 1024 });
const json = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const localArgs = ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'];
const profiles = [
  { name: 'phone', tier: 1, viewport: { width: 390, height: 844 }, mobile: true, quality: 'lite' },
  { name: 'pc', tier: 3, viewport: { width: 1280, height: 720 }, mobile: false, quality: 'full' },
];

function withinTmp(dir) {
  const resolved = path.resolve(dir), rel = path.relative(TMP, resolved);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) throw Error('QA output must be strictly below ' + TMP);
  for (let p = resolved; p !== path.dirname(p); p = path.dirname(p)) {
    if (fs.existsSync(p) && fs.lstatSync(p).isSymbolicLink()) throw Error('QA output cannot traverse a link: ' + p);
  }
  return resolved;
}

export function qaBuild({ commit, out, waive }) {
  out = withinTmp(out);
  if (fs.existsSync(out) || fs.existsSync(out + '.qa.json') || fs.existsSync(out + '.build.json')) throw Error('QA output already exists: ' + out);
  const p = build.planBuild({ repo: ROOT, commit });
  const waived = JSON.parse(fs.readFileSync(waive, 'utf8'));
  assert.ok(Array.isArray(waived) && waived.every(e => typeof e === 'string'));
  assert.equal(new Set(waived).size, waived.length, 'Duplicate waiver');
  assert.deepEqual([...new Set(p.errors)].sort(), [...waived].sort(), 'Refusals must equal the exact waiver set');
  const allowed = [
    /^assets\/facades\/manifest\.json:\d+: .*'google'/,
    /^js\/act3d\/(chess-set-data|textures)\.js: \d+ chữ MỚI giống chữ biển hiệu/,
    /^js\/guide\.js: 2 chữ MỚI giống chữ biển hiệu/,
    /^js\/hobby\/fish_world\.js → assets\/uikit\/activities\/icons\/ic-(phao-can|cau-ca)-24\.svg không có trong bản dựng$/,
    /^js\/act3d\/seat\.js → \.\.\/\.\.\/tests\/fixtures\/j13a_standing_adapter\.mjs .*không có trong bản dựng$/,
  ];
  const baseBuild = p.sha === BASE && path.basename(out) === 'qa-base';
  if (baseBuild) allowed.push(/^js\/lm\/idle_build\.js → \.\.\/ \(js\/index\.html\) không có trong bản dựng$/);
  const changed = baseBuild ? [] : git('diff', '--name-only', BASE, p.sha).toString().trim().split(/\r?\n/).filter(Boolean);
  for (const error of waived) {
    assert.doesNotMatch(error, /bị cấm phát hành|Thiếu esbuild|không có ở local|mismatch|Cache-Control/i);
    assert.ok(allowed.some(re => re.test(error)), 'Unapproved waiver type: ' + error);
    assert.ok(!changed.some(file => error.includes(file)), 'Waiver names a REL1 changed file: ' + error);
  }
  fs.mkdirSync(out, { recursive: true });
  let whole;
  for (const e of p.plan) {
    const dst = path.resolve(out, e.path);
    assert.ok(path.relative(out, dst) && !path.relative(out, dst).startsWith('..'));
    let bytes;
    if (e.content != null) bytes = Buffer.from(e.content);
    else if (e.range) {
      if (whole?.oid !== e.oid) whole = { oid: e.oid, bytes: git('cat-file', 'blob', e.oid) };
      assert.equal(whole.bytes.length, e.whole, e.path);
      bytes = whole.bytes.subarray(...e.range);
    } else bytes = git('cat-file', 'blob', e.oid);
    assert.equal(bytes.length, e.size, e.path);
    fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, bytes);
  }
  for (const s of p.split) {
    const hash = createHash('sha256');
    for (const [file] of s.parts) hash.update(fs.readFileSync(path.join(out, file)));
    const e = p.plan.find(e => e.of === s.path);
    assert.equal(hash.digest('hex'), sha256(git('cat-file', 'blob', e.oid)), s.path);
  }
  const marker = { qa: true, releasable: false, sha: p.sha, assetsSha: p.assetsSha, waived,
    summary: build.summarize(p.plan), files: p.plan.map(e => [e.path, e.size]) };
  json(out + '.qa.json', marker);
  console.log(JSON.stringify({ out, sha: p.sha, waived: waived.length, summary: marker.summary }));
  return marker;
}

// Used only by the mandatory pre-change smoke, before effectiveHeaders exists.
function baseHeaders(text, urlPath) {
  const result = {}; let match = false;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (!/^\s/.test(line)) match = line === '/*' || line === urlPath || (line.endsWith('/*') && urlPath.startsWith(line.slice(0, -1)));
    else if (match) { const i = line.indexOf(':'); result[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim(); }
  }
  return result;
}
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary' };

export async function serve(dist, port, { precheck = false } = {}) {
  dist = withinTmp(dist);
  assert.ok(port >= 18260 && port <= 18279);
  const marker = JSON.parse(fs.readFileSync(dist + '.qa.json', 'utf8'));
  assert.ok(marker.qa && marker.releasable === false);
  const headers = fs.readFileSync(path.join(dist, '_headers'), 'utf8'), requests = [];
  if (!precheck) assert.equal(typeof build.effectiveHeaders, 'function');
  const resolve = build.effectiveHeaders || baseHeaders;
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1'), pathname = decodeURIComponent(url.pathname);
      let file = path.resolve(dist, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname));
      if (path.relative(dist, file).startsWith('..')) { res.writeHead(403); res.end(); return; }
      let status = 200;
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { status = 404; file = path.join(dist, '404.html'); }
      const stat = fs.statSync(file), etag = '"' + stat.size.toString(16) + '-' + Math.trunc(stat.mtimeMs).toString(16) + '"';
      const modified = stat.mtime.toUTCString();
      for (const [key, value] of Object.entries(resolve(headers, url.pathname))) res.setHeader(key, value);
      res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
      res.setHeader('ETag', etag); res.setHeader('Last-Modified', modified); res.setHeader('Accept-Ranges', 'bytes');
      const conditional = req.headers['if-none-match'] || req.headers['if-modified-since'];
      if (status === 200 && (req.headers['if-none-match'] === etag || (!req.headers['if-none-match'] && req.headers['if-modified-since'] && Date.parse(req.headers['if-modified-since']) >= Date.parse(modified)))) status = 304;
      let start = 0, end = stat.size - 1;
      if (status === 200 && req.headers.range && (!req.headers['if-range'] || [etag, modified].includes(req.headers['if-range']))) {
        const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
        if (!range || (!range[1] && !range[2])) status = 416;
        else {
          start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2]));
          end = range[1] && range[2] ? Math.min(Number(range[2]), end) : end;
          status = start > end || start >= stat.size ? 416 : 206;
        }
        res.setHeader('Content-Range', status === 416 ? `bytes */${stat.size}` : `bytes ${start}-${end}/${stat.size}`);
      }
      if (![304, 416].includes(status)) res.setHeader('Content-Length', end - start + 1);
      requests.push({ url: req.url, status, method: req.method, conditional: conditional || null,
        range: req.headers.range || null, cacheControl: res.getHeader('Cache-Control') || null });
      res.writeHead(status);
      if (req.method === 'HEAD' || [304, 416].includes(status) || stat.size === 0) res.end();
      else fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
    } catch (error) {
      if (res.headersSent) res.destroy();
      else { res.writeHead(400); res.end(String(error.message)); }
    }
  });
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(port, '127.0.0.1', ok); });
  return { requests, marker, close: () => new Promise(ok => { server.closeAllConnections(); server.close(ok); }) };
}

async function instrument(page, observed) {
  page.on('console', msg => { if (msg.text().includes('[lmproc]') && ['warning', 'error'].includes(msg.type())) observed.warnings.push(msg.text()); });
  page.on('pageerror', error => observed.pageErrors.push(error.message));
  page.on('request', request => { if (!/^(http:\/\/127\.0\.0\.1:|blob:|data:)/.test(request.url())) observed.nonlocal.push(request.url()); });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Runtime.enable');
  cdp.on('Runtime.exceptionThrown', event => observed.runtimeErrors.push(event.exceptionDetails));
  observed.workerErrors ||= [];
  cdp.on('Target.attachedToTarget', event => {
    cdp.send('Target.sendMessageToTarget', { sessionId: event.sessionId, message: JSON.stringify({ id: 1, method: 'Runtime.enable' }) }).catch(() => {});
  });
  cdp.on('Target.receivedMessageFromTarget', event => {
    const message = JSON.parse(event.message);
    if (message.method === 'Runtime.exceptionThrown') observed.workerErrors.push(message.params.exceptionDetails);
  });
  await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: false });
  await page.addInitScript(() => {
    window.__rel1 = { longtasks: [], bootReady: null, fade: [] };
    new PerformanceObserver(list => window.__rel1.longtasks.push(...list.getEntries().map(e => [e.startTime, e.startTime + e.duration]))).observe({ type: 'longtask', buffered: true });
    addEventListener('hp3d:boot-ready', () => { window.__rel1.bootReady = performance.now(); }, { once: true });
    addEventListener('error', event => { if (event.message) (window.__rel1.errors ||= []).push(event.message); });
  });
}

async function snapshot(page) {
  return page.evaluate(() => {
    const hp = window.__hp, state = hp.world.lmProc;
    const union = values => {
      const out = [];
      for (const [a, b] of values.sort((x, y) => x[0] - y[0])) {
        if (b <= a) continue;
        if (out.length && a <= out.at(-1)[1]) out.at(-1)[1] = Math.max(b, out.at(-1)[1]);
        else out.push([a, b]);
      }
      return out;
    };
    const boot = window.__rel1.bootReady;
    const intervals = union(performance.getEntriesByType('measure').filter(e => /^lm:(plan:|fallback:|context:|publish:|publish-slice$)/.test(e.name) && e.startTime < boot).map(e => [e.startTime, Math.min(boot, e.startTime + e.duration)]));
    const intersection = union(intervals.flatMap(([a, b]) => window.__rel1.longtasks.map(([c, d]) => [Math.max(a, c), Math.min(b, d)])));
    return { tier: hp.tier, gpu: hp.gpu, fallback: state.fallback, complete: state.complete,
      error: state.error || null, pending: state.pending, modules: Object.keys(state.built).length, fonts: state.fonts || 0,
      tris: Object.fromEntries(Object.entries(state.built).map(([key, value]) => [key, value.tris])),
      lmSyncMs: intervals.reduce((n, [a, b]) => n + b - a, 0), lmLongtaskMs: intersection.reduce((n, [a, b]) => n + b - a, 0),
      bootReadyMs: boot, intervals, longtasks: window.__rel1.longtasks, measures: performance.getEntriesByType('measure').filter(e => e.name.startsWith('lm:')).map(e => ({ name: e.name, start: e.startTime, duration: e.duration })) };
  });
}

async function smokeOne(profile, variant, port, out, name, cathedral = false, captureFade = false, staticShot = false) {
  const { openGame } = await import('./launch.mjs');
  const observed = { warnings: [], pageErrors: [], runtimeErrors: [], nonlocal: [] };
  let game, launchedBrowser, fadeCapture;
  try {
    game = await openGame({ ...profile, port, seed: 530407, blockServiceWorkers: true, captureNetwork: true, chromeArgs: localArgs,
      extra: `&assetsrc=pages&server=off&qaTier=${profile.tier}&time=12&timefreeze=1&weather=clear${staticShot ? '&perfstatic=1' : ''}${cathedral ? '#khu=nhatho' : ''}`,
      beforeNavigate: async page => {
        launchedBrowser = page.context().browser();
        await instrument(page, observed);
        if (captureFade) {
          await page.exposeBinding('__rel1Fade', async (_, frame) => {
            fadeCapture = page.screenshot({ path: path.join(out, name + '-mid-fade.png') }).then(() => { observed.fade = frame; });
            await fadeCapture;
          });
          await page.addInitScript(() => {
            const nativeRAF = requestAnimationFrame.bind(window), held = [];
            let paused = false;
            window.requestAnimationFrame = callback => nativeRAF(time => {
              if (paused) held.push(callback); else callback(time);
            });
            const inspect = () => {
              const fading = [];
              window.__hp?.scene.traverse(mesh => {
                if (mesh.userData.lmOriginalMaterial && mesh.material?.opacity > .1 && mesh.material.opacity < .95)
                  fading.push({ name: mesh.name, opacity: mesh.material.opacity });
              });
              if (fading.length) {
                // Hold this real intermediate opacity until Chrome captures it;
                // otherwise the 220 ms fade can finish during screenshot I/O.
                paused = true;
                const hp = window.__hp;
                const bounds = new hp.THREE.Box3();
                hp.scene.traverse(mesh => { if (mesh.userData.lmOriginalMaterial) bounds.expandByObject(mesh); });
                const center = bounds.getCenter(new hp.THREE.Vector3()), size = bounds.getSize(new hp.THREE.Vector3());
                const distance = Math.max(size.x, size.y, size.z) * 1.4;
                hp.camera.position.set(center.x + distance * .3, center.y + distance * .25, center.z + distance);
                hp.camera.lookAt(center); hp.camera.updateMatrixWorld(true);
                hp.renderer.shadowMap.needsUpdate = true;
                for (const id of ['hud', 'touchControls', 'prompt', 'toast', 'banner', 'audioSubtitle'])
                  document.getElementById(id)?.style.setProperty('display', 'none');
                document.querySelector('.lean-coach-close')?.click();
                window.__rel1.fadeView = { center: center.toArray(), size: size.toArray() };
                if (hp.post.composer) hp.post.composer.render(0);
                else hp.renderer.render(hp.scene, hp.camera);
                window.__rel1Fade({ at: performance.now(), view: window.__rel1.fadeView, fading }).finally(() => {
                  paused = false;
                  for (const callback of held.splice(0)) requestAnimationFrame(callback);
                });
              } else nativeRAF(inspect);
            };
            nativeRAF(inspect);
          });
        }
      } });
    assert.ok(game.hpReadyMs, JSON.stringify(game.errors));
    const portrait = game.pg.locator('#rotateDismiss');
    if (await portrait.isVisible()) await portrait.click();
    await game.pg.evaluate(() => window.__hp.traffic?.setEnabled(false));
    await game.pg.waitForFunction(() => window.__hp.world.lmProc.complete || window.__hp.world.lmProc.error, undefined, { timeout: 180000 });
    await game.pg.waitForFunction(async () => !(await import('./js/assets.js')).assetsBusy(), undefined, { timeout: 120000 });
    await game.pg.waitForTimeout(3000);
    if (captureFade) {
      assert.ok(fadeCapture, 'No landmark fade frame was observed');
      await fadeCapture;
    }
    await game.pg.evaluate(() => document.querySelector('.lean-coach-close')?.click());
    const result = { name, profile: profile.name, variant, cathedral, staticShot, hpReadyMs: game.hpReadyMs,
      ...await snapshot(game.pg), ...observed, errors: game.errors,
      failedResponses: game.failedResponses, failedRequests: game.networkFailures };
    await game.cleanUI();
    if (staticShot) await game.pg.evaluate(async () => {
      // Extra parity captures only: stop animation after all runtime measurements,
      // then render both builds at the same wind phase without changing materials.
      const raf = requestAnimationFrame.bind(window);
      document.getElementById('audioSubtitle')?.style.setProperty('display', 'none');
      window.requestAnimationFrame = () => 0;
      await new Promise(resolve => raf(() => raf(resolve)));
      const hp = window.__hp, now = Object.getOwnPropertyDescriptor(performance, 'now');
      Object.defineProperty(performance, 'now', { configurable: true, value: () => 60000 });
      try {
        hp.world.updateDynMatrices();
        hp.renderer.shadowMap.needsUpdate = true;
        if (hp.post.composer) hp.post.composer.render(0);
        else hp.renderer.render(hp.scene, hp.camera);
      } finally {
        if (now) Object.defineProperty(performance, 'now', now); else delete performance.now;
      }
    });
    await game.pg.screenshot({ path: path.join(out, name + '.png') });
    json(path.join(out, name + '.json'), result);
    console.log(JSON.stringify({ name, fallback: result.fallback, modules: result.modules, lmSyncMs: result.lmSyncMs, bootReadyMs: result.bootReadyMs, errors: result.pageErrors }));
    if (variant === 'fix') {
      assert.equal(result.fallback, false, name + ': worker fell back');
      assert.ok(result.complete && result.modules === 14 && !result.error, name + ': incomplete landmarks');
      assert.deepEqual(result.warnings, [], name + ': landmark worker warning');
      assert.deepEqual(result.pageErrors, [], name + ': page error');
      assert.equal(result.fonts, 3, name + ': missing worker font faces');
    }
    return result;
  } finally { if (game) await game.close(); else if (launchedBrowser) await launchedBrowser.close(); }
}

async function cacheSmoke(port, server, out) {
  const { openGame } = await import('./launch.mjs');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/audio/manifest.json'), 'utf8'));
  const samples = manifest.entries.filter(e => e.kind === 'sfx').sort((a, b) => a.full.bytes + a.lite.bytes - b.full.bytes - b.lite.bytes).slice(0, 3);
  const urls = ['full', 'lite'].flatMap(kind => samples.map(e => '/' + e[kind].path + '?v=' + e[kind].sha256));
  const observed = { warnings: [], pageErrors: [], runtimeErrors: [], nonlocal: [] };
  let game, launchedBrowser;
  const first = server.requests.length;
  try {
    game = await openGame({ ...profiles[1], port, seed: 530407, blockServiceWorkers: true, chromeArgs: localArgs,
      extra: '&assetsrc=pages&server=off&qaTier=3', beforeNavigate: async page => {
        launchedBrowser = page.context().browser();
        await instrument(page, observed);
      } });
    await game.pg.waitForFunction(() => window.__hp.world.lmProc.complete, undefined, { timeout: 180000 });
    await game.pg.waitForFunction(async () => !(await import('./js/assets.js')).assetsBusy(), undefined, { timeout: 120000 });
    const fetches = page => page.evaluate(async urls => Promise.all(urls.map(async url => {
      const response = await fetch(url); return { url, status: response.status, bytes: (await response.arrayBuffer()).byteLength };
    })), urls);
    await fetches(game.pg);
    // Pin a small, unsplit released GLB: startup request order varies, and large
    // streamed models can be evicted while the second world is loading.
    const [glbPath] = server.marker.files.filter(([file]) => /\.glb$/.test(file)).sort((a, b) => a[1] - b[1])[0];
    const glb = '/' + glbPath + '?v=' + server.marker.assetsSha;
    await game.pg.evaluate(async url => { await (await fetch(url)).arrayBuffer(); }, glb);
    const second = server.requests.length;
    const page = await game.ctx.newPage(); await instrument(page, observed);
    await page.goto(game.pg.url(), { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => !!window.__hp?.teleport, undefined, { timeout: 180000 });
    await page.waitForFunction(() => window.__hp.world.lmProc.complete, undefined, { timeout: 180000 });
    await page.waitForFunction(async () => !(await import('./js/assets.js')).assetsBusy(), undefined, { timeout: 120000 });
    const responses = await fetches(page);
    await page.evaluate(async url => { await (await fetch(url)).arrayBuffer(); }, glb);
    const firstRequests = server.requests.slice(first, second), secondRequests = server.requests.slice(second);
    const result = { emulation: 'local; production unproven', urls, glb, responses, firstRequests, secondRequests, ...observed };
    json(path.join(out, 'cache.json'), result);
    for (const url of urls) {
      assert.equal(firstRequests.filter(r => r.url === url).length, 1, url);
      assert.equal(secondRequests.filter(r => r.url === url).length, 0, url);
    }
    assert.ok(secondRequests.some(r => r.url === glb && r.status === 304 && r.conditional), 'The pinned unsplit GLB must revalidate');
    console.log('Local cache emulation PASS: six audio URLs cached, GLB revalidated');
  } finally { if (game) await game.close(); else if (launchedBrowser) await launchedBrowser.close(); }
}

async function main() {
  const argv = process.argv.slice(2), mode = argv[0];
  const get = (name, fallback) => { const i = argv.indexOf('--' + name); return i < 0 ? fallback : argv[i + 1]; };
  if (mode === 'qa-build') return qaBuild({ commit: get('commit', 'HEAD'), out: get('out'), waive: get('waive') });
  assert.ok(['precheck', 'probe', 'run', 'quality', 'cache', 'fade'].includes(mode), 'Expected qa-build, precheck, probe, run, quality, cache or fade');
  assert.ok(!process.env.HPW_QA_EXTRA, 'Unset HPW_QA_EXTRA so the cathedral hash remains last');
  const out = path.resolve(get('out')); fs.mkdirSync(out, { recursive: true });
  const basePort = +get('base-port', 18261), fixPort = +get('fix-port', 18260);
  const servers = {}, results = [];
  try {
    if (['precheck', 'run', 'quality'].includes(mode)) servers.base = await serve(get('base-dist'), basePort, { precheck: mode === 'precheck' });
    if (mode !== 'precheck') servers.fix = await serve(get('fix-dist'), fixPort);
    if (mode === 'probe') for (const profile of profiles)
      results.push(await smokeOne(profile, 'fix', fixPort, out, profile.name + '-probe-fix'));
    if (mode === 'quality') for (const profile of profiles) for (const cathedral of [false, true]) for (const variant of ['base', 'fix'])
      results.push(await smokeOne(profile, variant, variant === 'base' ? basePort : fixPort, out,
        `${profile.name}-${cathedral ? 'cathedral' : 'spawn'}-${variant}`, cathedral, false, true));
    if (['precheck', 'run'].includes(mode)) for (const profile of profiles) {
      const order = mode === 'precheck' ? ['base'] : ['base', 'fix', 'fix', 'base', 'base', 'fix', 'fix', 'base'];
      for (let i = 0; i < order.length; i++) {
        const variant = order[i], name = `${profile.name}-${i + 1}-${variant}`;
        results.push(await smokeOne(profile, variant, variant === 'base' ? basePort : fixPort, out, name));
        if (mode === 'run' && i === 3) for (const shotVariant of ['base', 'fix'])
          results.push(await smokeOne(profile, shotVariant, shotVariant === 'base' ? basePort : fixPort, out, `${profile.name}-cathedral-${shotVariant}`, true));
        json(path.join(out, 'runs.json'), results);
      }
    }
    json(path.join(out, 'runs.json'), results);
    if (mode === 'fade') results.push(await smokeOne(profiles[1], 'fix', fixPort, out, 'pc-fade-proof', false, true));
    if (['run', 'cache'].includes(mode)) await cacheSmoke(fixPort, servers.fix, out);
  } finally {
    for (const [name, server] of Object.entries(servers)) { json(path.join(out, name + '-requests.json'), server.requests); await server.close(); }
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error); process.exitCode = 1; });
