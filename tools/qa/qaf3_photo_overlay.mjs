// QAF3: real G14 composition and injected port surfaces, without a world/GPU claim.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { inflateSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

async function fixture() {
  const { createV2Kit } = await import('/js/ui/v2kit.js');
  const { mountServiceJob } = await import('/js/jobs4/service/index.js');
  const { photoPlugin } = await import('/js/shared/v2/jobs/service/photo.js');
  const { scoreLog } = await import('/js/shared/v2/jobs_api.js');
  const { encodeShot, decodeShot, shotMetrics } = await import('/js/shared/v2/jobs/service/photo_geom.js');
  const tables = Object.fromEntries(await Promise.all(['jobs', 'economy', 'ranks'].map(async name => {
    const response = await fetch(`/content/v2/${name}.json`);
    if (!response.ok) throw Error(`table ${name}: ${response.status}`);
    return [name, await response.json()];
  })));
  const root = document.querySelector('#stage'), task = photoPlugin.makeTask(313, 'tho', { gameHour: 6.5 });
  const epoch = 1000000, listeners = new Set(), schedules = {}, observers = new Set();
  const originalAdd = EventTarget.prototype.addEventListener, originalRemove = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function (type, fn, opts) {
    if (this === root || this instanceof Node && root.contains(this) || this === window && type === 'hp-photo-shot') {
      const capture = typeof opts === 'boolean' ? opts : !!opts?.capture;
      if (![...listeners].some(r => r.target === this && r.type === type && r.fn === fn && r.capture === capture)) listeners.add({ target: this, type, fn, capture });
    }
    return originalAdd.call(this, type, fn, opts);
  };
  EventTarget.prototype.removeEventListener = function (type, fn, opts) {
    const capture = typeof opts === 'boolean' ? opts : !!opts?.capture;
    for (const row of listeners) if (row.target === this && row.type === type && row.fn === fn && row.capture === capture) listeners.delete(row);
    return originalRemove.call(this, type, fn, opts);
  };
  for (const [start, stop, repeats] of [['setTimeout', 'clearTimeout', false], ['setInterval', 'clearInterval', true], ['requestAnimationFrame', 'cancelAnimationFrame', false]]) {
    const request = window[start].bind(window), cancel = window[stop].bind(window), active = new Set();
    schedules[start] = active;
    window[start] = (callback, ...args) => {
      const id = request((...values) => { if (!repeats) active.delete(id); callback(...values); }, ...args);
      active.add(id); return id;
    };
    window[stop] = id => { active.delete(id); return cancel(id); };
  }
  for (const name of ['ResizeObserver', 'MutationObserver']) {
    const Original = window[name];
    window[name] = class extends Original {
      observe(...args) { observers.add(this); return super.observe(...args); }
      disconnect() { observers.delete(this); return super.disconnect(); }
    };
  }
  let now = 0, state, mounted, canvas, closed = false, unavailable = false, captureSequence = 0;
  let log = [], cameraLog = [], sceneLog = [], captures = [], finished = 0, cancelled = 0, live, surface, score = null, reads = 0;
  let stale = [];
  const colors = { bright: '#f4f4f4', dark: '#131313' };
  function paint() {
    if (!canvas) return;
    const context = canvas.getContext('2d'); context.fillStyle = colors[surface]; context.fillRect(0, 0, canvas.width, canvas.height);
  }
  const camera = {
    read() { reads++; return unavailable ? undefined : structuredClone(state); },
    setPose(patch) {
      if (closed) throw Error('closed camera');
      cameraLog.push(structuredClone(patch));
      state = { ...state, ...structuredClone(patch), position: { ...state.position, ...patch.position }, camera: { ...state.camera, ...patch.camera } };
    },
    enter() {
      live.camera++; const before = structuredClone(state); let dead = false;
      return { update() {}, dispose() { if (dead) return; dead = true; live.camera--; state = before; closed = true; } };
    },
    async capture() {
      if (closed) return;
      const snapshot = structuredClone(state), capturedAtMs = epoch + now, photoId = `qaf3-${++captureSequence}`;
      const width = canvas.width, height = canvas.height;
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob || closed) return;
      const detail = Object.freeze({ version: 1, capturedAtMs, width, height, photoId, ...snapshot, blob });
      captures.push({ capturedAtMs, width, height, photoId, camera: snapshot.camera, blobSize: blob.size });
      window.dispatchEvent(new CustomEvent('hp-photo-shot', { detail }));
    },
  };
  function mount({ fixtureSurface = 'bright', settings = {} } = {}) {
    mounted?.dispose();
    now = 0; state = structuredClone(task.view); closed = false; unavailable = false; captureSequence = 0;
    log = []; cameraLog = []; sceneLog = []; captures = []; finished = 0; cancelled = 0; reads = 0; score = null; surface = fixtureSurface;
    live = { camera: 0, scene: 0, assets: 0, sounds: 0 };
    const kit = createV2Kit({ doc: document, tables, tier: 1, lang: 'vi' });
    mounted = mountServiceJob({ enabled: true, jobId: task.jobId, root, task, kit, settings, tier: 1,
      clock: { now: () => now, captureToElapsedMs: ms => ms - epoch }, camera, input: { target: root },
      scene: {
        mount({ root: host }) {
          live.scene++; canvas = document.createElement('canvas'); canvas.className = 'qaf3-surface';
          canvas.setAttribute('aria-label', 'Bề mặt kiểm thử được tiêm qua cổng scene');
          canvas.width = root.clientWidth; canvas.height = root.clientHeight; host.append(canvas); paint();
          let dead = false;
          return { update() {}, dispose() { if (dead) return; dead = true; live.scene--; canvas.remove(); canvas = null; } };
        },
        set(model) { sceneLog.push(structuredClone(model)); },
      },
      assets: { acquire() { live.assets++; let dead = false; return () => { if (!dead) { dead = true; live.assets--; } }; } },
      sfx: { play() {}, stopAll() {} },
      runner: {
        record(event) { log.push(structuredClone(event)); },
        finish() { finished++; score = scoreLog(tables.jobs, photoPlugin, log, task); },
        cancel() { cancelled++; },
      },
    });
    stale = [...root.querySelectorAll('button,input,.g6-photo-viewfinder')];
    return task;
  }
  const resources = () => ({ listeners: listeners.size, observers: observers.size,
    schedules: Object.fromEntries(Object.entries(schedules).map(([key, value]) => [key, value.size])), live: { ...live } });
  function result() {
    return { log, cameraLog, sceneLog, captures, finished, cancelled, score, inspect: mounted.inspect(), reads, resources: resources() };
  }
  window.__qaf3 = {
    task, mount, result, resources,
    at(ms) { if (ms < now) throw Error('clock reversal'); now = ms; mounted.update(); },
    setPose(patch) { camera.setPose(patch); mounted.update(); },
    pose() { return structuredClone(state); },
    unavailable(value) { unavailable = value; mounted.update(); },
    surface(value) { surface = value; paint(); },
    update() { mounted.update(); },
    metrics() { return shotMetrics(task, { ...decodeShot(encodeShot({ ...state, width: root.clientWidth, height: root.clientHeight }, 1)), atMs: now }); },
    settings(value) { mounted.setSettings(value); },
    dispose() { mounted.dispose(); mounted.dispose(); return result(); },
    staleProbe() {
      const before = JSON.stringify(result()); mounted.update();
      for (const el of stale) for (const type of ['click', 'input', 'wheel', 'pointerdown', 'pointermove', 'pointerup']) el.dispatchEvent(new Event(type));
      root.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
      window.dispatchEvent(new CustomEvent('hp-photo-shot', { detail: {} }));
      return { unchanged: before === JSON.stringify(result()), guideNodes: root.querySelectorAll('.g6-photo-guides').length, children: root.children.length, resources: resources() };
    },
    ready: true,
  };
  mount();
}

const html = `<!doctype html><html lang="vi" data-theme="day" data-motion="reduced"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>QAF3 · kiểm khung ảnh</title><link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/fonts.css"><style>html,body,#stage{margin:0;width:100%;height:100%;overflow:hidden}.qaf3-surface{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}</style><main id="stage"></main><script type="module">(${fixture.toString()})().catch(error=>{console.error(error);window.__qaf3Error=String(error.stack||error)})</script></html>`;

// Chromium screenshots are RGB/RGBA PNG8. Decode pixels locally, with no package install.
function png(buffer) {
  assert.equal(buffer.subarray(1, 4).toString(), 'PNG');
  let width, height, channels; const chunks = [];
  for (let offset = 8; offset < buffer.length;) {
    const length = buffer.readUInt32BE(offset), type = buffer.toString('ascii', offset + 4, offset + 8), data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); assert.equal(data[8], 8); channels = { 2: 3, 6: 4 }[data[9]]; assert.ok(channels); assert.equal(data[12], 0); }
    if (type === 'IDAT') chunks.push(data);
    offset += length + 12;
  }
  const raw = inflateSync(Buffer.concat(chunks)), stride = width * channels, pixels = Buffer.alloc(height * stride);
  let offset = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[offset++]; assert.ok(filter <= 4);
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? pixels[y * stride + x - channels] : 0;
      const up = y ? pixels[(y - 1) * stride + x] : 0, diagonal = y && x >= channels ? pixels[(y - 1) * stride + x - channels] : 0;
      const p = left + up - diagonal, distances = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - diagonal)];
      const paeth = distances[0] <= distances[1] && distances[0] <= distances[2] ? left : distances[1] <= distances[2] ? up : diagonal;
      pixels[y * stride + x] = raw[offset++] + [0, left, up, Math.floor((left + up) / 2), paeth][filter];
    }
  }
  return { width, height, pixel(x, y) { const i = (Math.floor(y) * width + Math.floor(x)) * channels; return [...pixels.subarray(i, i + 3)]; } };
}
const luminance = rgb => rgb.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);

async function geometry(page) {
  return page.evaluate(() => {
    const rect = el => el.getBoundingClientRect().toJSON();
    const view = document.querySelector('.g6-photo-viewfinder'), vr = rect(view), guides = document.querySelector('.g6-photo-guides');
    const shown = el => getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0;
    const groups = ['.g6-photo-brief', '.g6-photo-placeholder', '.g6-photo-viewfinder', '.g6-photo-gauge', '.g6-photo-strip', '.g6-photo-poses', '.g6-photo-controls', '.g6-settings', '.g6-job-chip', '.g6-timer', '.g6-quality', '.g6-step', '.g6-leave', '.g6-feedback'];
    const panels = groups.flatMap(selector => [...document.querySelectorAll(selector)].filter(el => shown(el) && (el.textContent || el === view)).map(el => ({ selector, ...rect(el) })));
    const strokes = [];
    for (const el of document.querySelectorAll('.g6-photo-third')) {
      const r = rect(el), vertical = r.width < r.height;
      strokes.push({ name: el.className, x: r.x + r.width * (vertical ? .5 : .25), y: r.y + r.height * (vertical ? .25 : .5) });
    }
    for (const el of document.querySelectorAll('.g6-photo-corner')) {
      const r = rect(el), right = el.className.includes('-tr') || el.className.includes('-br'), bottom = el.className.includes('-bl') || el.className.includes('-br');
      strokes.push({ name: `${el.className}/horizontal`, x: r.x + r.width / 2, y: bottom ? r.bottom - 1 : r.y + 1 });
      strokes.push({ name: `${el.className}/vertical`, x: right ? r.right - 1 : r.x + 1, y: r.y + r.height / 2 });
    }
    const line = document.querySelector('.g6-photo-horizon'), lr = line && rect(line), transform = line && getComputedStyle(line).transform;
    if (line) strokes.push({ name: 'horizon', x: lr.x + lr.width / 2, y: lr.y + lr.height / 2 });
    const interior = [[.15, .2], [.48, .2], [.82, .2], [.15, .8], [.48, .8], [.82, .8]].map(([x, y]) => ({ x: vr.x + vr.width * x, y: vr.y + vr.height * y }));
    const hit = document.elementFromPoint(vr.x + vr.width * .5, vr.y + vr.height * .5);
    return { viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio }, view: vr, scene: rect(document.querySelector('.qaf3-surface')),
      background: getComputedStyle(view).backgroundColor, viewText: view.textContent, instructions: view.getAttribute('aria-label'),
      guideCount: guides?.children.length || 0, guidePointerEvents: guides && [...guides.querySelectorAll('*'), guides].map(el => getComputedStyle(el).pointerEvents),
      thirds: [...document.querySelectorAll('.g6-photo-third')].map(el => ({ className: el.className, ...rect(el) })),
      edges: [...document.querySelectorAll('.g6-photo-third,.g6-photo-horizon')].map(el => ({ name: el.className, color: getComputedStyle(el).backgroundColor, shadow: getComputedStyle(el).boxShadow }))
        .concat([...document.querySelectorAll('.g6-photo-corner')].flatMap(el => ['::before', '::after'].map(pseudo => ({ name: el.className + pseudo, color: getComputedStyle(el, pseudo).backgroundColor, shadow: getComputedStyle(el, pseudo).boxShadow })))),
      hitIsViewfinder: hit === view, panels, strokes, interior, horizon: lr && { rect: lr, transform, roll: line.style.getPropertyValue('--g6-photo-roll') },
      targets: [...document.querySelectorAll('#stage button,#stage input')].filter(shown).map(el => ({ action: el.dataset.serviceAction, disabled: el.disabled, ...rect(el) })),
      overflow: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight };
  });
}

function assertGeometry(g) {
  assert.ok(g.view.width > 0 && g.view.height > 0 && g.scene.width > 0 && g.scene.height > 0, 'positive guide and scene areas');
  assert.ok(g.view.x >= g.scene.x && g.view.y >= g.scene.y && g.view.right <= g.scene.right && g.view.bottom <= g.scene.bottom, 'guides lie over the supplied scene');
  assert.equal(g.background, 'rgba(0, 0, 0, 0)'); assert.equal(g.viewText, '');
  assert.equal(g.guideCount, 9); assert.equal(g.strokes.length, 13);
  for (const edge of g.edges) {
    assert.equal(edge.color, 'rgb(255, 255, 255)');
    assert.equal(edge.shadow, 'rgb(17, 17, 17) 0px 0px 0px 1px', `dual-tone 1px edge ${edge.name}`);
  }
  for (const [i, r] of g.thirds.entries()) {
    const vertical = i < 2, fraction = (i % 2 + 1) / 3;
    const actual = vertical ? (r.x - g.view.x) / g.view.width : (r.y - g.view.y) / g.view.height;
    assert.ok(Math.abs(actual - fraction) < .001, 'thirds use the scene area geometry');
  }
  const matrix = g.horizon.transform.match(/^matrix\(([^)]+)\)$/)?.[1].split(',').map(Number);
  assert.ok(matrix?.every(Number.isFinite), 'finite rendered horizon transform');
  const angle = Math.atan2(matrix[1], matrix[0]) * 180 / Math.PI;
  assert.ok(Math.abs(angle - Number.parseFloat(g.horizon.roll)) < .001, 'rendered horizon rotates with the pose');
  assert.ok(g.guidePointerEvents.every(v => v === 'none')); assert.equal(g.hitIsViewfinder, true);
  assert.equal(g.overflow, false);
  for (const r of [...g.targets, ...g.panels]) {
    assert.ok(r.x >= 0 && r.y >= 0 && r.right <= g.viewport.width && r.bottom <= g.viewport.height, `offscreen ${r.action || r.selector}`);
    if (r.action) assert.ok(r.width >= 44 && r.height >= 44, `small target ${r.action}`);
  }
  for (let i = 0; i < g.panels.length; i++) for (const b of g.panels.slice(i + 1)) {
    const a = g.panels[i], x = Math.min(a.right, b.right) - Math.max(a.x, b.x), y = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
    assert.ok(x <= .1 || y <= .1, `overlap ${a.selector} / ${b.selector}: ${x}x${y} ${JSON.stringify({ a, b })}`);
  }
}

function assertPixels(actual, underlying, g, surface) {
  const a = png(actual), b = png(underlying);
  const transparent = g.interior.map(p => ({ ...p, guide: a.pixel(p.x, p.y), scene: b.pixel(p.x, p.y) }));
  for (const row of transparent) {
    assert.deepEqual(row.scene, surface === 'bright' ? [244, 244, 244] : [19, 19, 19], 'the injected surface is actually visible');
    assert.deepEqual(row.guide, row.scene, 'transparent interior keeps supplied scene pixels');
  }
  const contrast = g.strokes.map(p => {
    const values = [], differences = [];
    for (let y = Math.floor(p.y) - 3; y <= Math.floor(p.y) + 3; y++) for (let x = Math.floor(p.x) - 3; x <= Math.floor(p.x) + 3; x++) {
      const rgb = a.pixel(x, y), scene = b.pixel(x, y), value = luminance(rgb), source = luminance(scene);
      if (rgb.some((v, i) => v !== scene[i])) values.push(value);
      differences.push(Math.abs(value - source));
    }
    const row = { ...p, light: Math.max(...values), dark: Math.min(...values), difference: Math.max(...differences) };
    assert.ok(row.light >= .85 && row.dark <= .05, `dual-tone edges missing: ${p.name} ${JSON.stringify(row)}`);
    assert.ok(row.difference >= .25, `low luminance contrast: ${p.name}`);
    return row;
  });
  return { transparent, contrast };
}

async function actions(page, context) {
  const task = await page.evaluate(() => __qaf3.task);
  await page.evaluate(ms => __qaf3.at(ms), task.poseCue.targetAtMs);
  await page.locator(`[data-service-action="pose-${task.brief.poseIndex}"]`).click();
  const view = await page.locator('.g6-photo-viewfinder').boundingBox(), x = view.x + 35, y = view.y + 35;
  const beforeDrag = await page.evaluate(() => __qaf3.result().cameraLog.length);
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 24, y + 8); await page.mouse.up();
  assert.ok(await page.evaluate(n => __qaf3.result().cameraLog.length > n, beforeDrag), 'real pointer drag reaches camera');
  const cdp = await context.newCDPSession(page);
  const touches = distance => [{ x: x + 70 - distance / 2, y: y + 15, id: 1 }, { x: x + 70 + distance / 2, y: y + 15, id: 2 }];
  const beforePinch = await page.evaluate(() => __qaf3.result().cameraLog.length);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touches(60) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touches(70) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touches(90) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach();
  assert.ok(await page.evaluate(n => __qaf3.result().cameraLog.length > n, beforePinch), 'real pinch reaches zoom');
  await page.mouse.move(x, y);
  const beforeWheel = await page.evaluate(() => __qaf3.result().cameraLog.length);
  await page.mouse.wheel(0, -120);
  await page.waitForFunction(n => __qaf3.result().cameraLog.length > n, beforeWheel);
  await page.locator('[data-service-action="zoom"]').focus(); await page.keyboard.press('Home'); await page.keyboard.press('ArrowRight');
  // W/A/S/D use the unchanged production camera controls as well.
  await page.locator('#stage').focus(); await page.keyboard.press('KeyW'); await page.keyboard.press('KeyD');
  await page.evaluate(() => __qaf3.at(2000));
  await page.locator('[data-service-action="camera"]').click();
  await page.waitForFunction(() => __qaf3.result().inspect.attempts === 1);
  const retained = await page.evaluate(() => __qaf3.result().inspect.retainedCaptures); assert.equal(retained, 1);
  const shotGeometry = await geometry(page);
  await page.evaluate(ms => __qaf3.at(ms), task.delivery.targetAtMs);
  await page.locator('[data-service-action="deliver"]').click();
  const result = await page.evaluate(() => __qaf3.result());
  assert.equal(result.finished, 1); assert.equal(result.score.valid, true, JSON.stringify(result.score));
  assert.equal(result.inspect.retainedCaptures, 0); assert.equal(result.inspect.listenerActive, false);
  const cleanup = await page.evaluate(() => { __qaf3.dispose(); return __qaf3.staleProbe(); });
  assert.equal(cleanup.unchanged, true); assert.equal(cleanup.guideNodes, 0); assert.equal(cleanup.children, 0);
  assert.deepEqual(cleanup.resources, { listeners: 0, observers: 0, schedules: { setTimeout: 0, setInterval: 0, requestAnimationFrame: 0 }, live: { camera: 0, scene: 0, assets: 0, sounds: 0 } });
  return { result, cleanup, shotGeometry };
}

async function main() {
  const args = process.argv.slice(2), option = (name, fallback) => { const index = args.indexOf(name); return index < 0 ? fallback : args[index + 1]; };
  const root = path.resolve(option('--root', '.')), out = path.resolve(option('--out', '/work/evidence/qaf3/browser')), baseline = args.includes('--baseline');
  fs.mkdirSync(out, { recursive: true });
  const summary = { pass: false, mode: baseline ? 'labelled dispatch-base reproduction' : 'candidate', boundary: 'Real createV2Kit/mountServiceJob; injected camera and flat scene surface ports. Software browser; no production scene or performance certification.', shots: [], errors: [], behaviors: [] };
  const save = () => fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 2)); save();
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/__qaf3.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(html); return; }
    const file = path.resolve(root, '.' + pathname);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    fs.readFile(file, (error, data) => { res.writeHead(error ? 404 : 200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(error ? 'missing' : data); });
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const pw = process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs';
    const { chromium } = await import(pw.startsWith('/') ? pathToFileURL(pw).href : pw);
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    for (const [width, height] of [[390, 844], [1280, 720]]) {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
      try {
        const page = await context.newPage(); page.setDefaultTimeout(20000);
        page.on('pageerror', error => { summary.errors.push({ width, type: 'pageerror', message: String(error) }); save(); });
        page.on('console', message => { if (message.type() === 'error') { summary.errors.push({ width, type: 'console', message: message.text() }); save(); } });
        page.on('requestfailed', request => { summary.errors.push({ width, type: 'requestfailed', url: request.url(), message: request.failure()?.errorText }); save(); });
        await page.goto(`http://127.0.0.1:${server.address().port}/__qaf3.html`);
        await page.waitForFunction(() => window.__qaf3?.ready || window.__qaf3Error);
        assert.equal(await page.evaluate(() => window.__qaf3Error), undefined);
        await page.evaluate(() => document.fonts.ready);
        for (const surface of ['bright', 'dark']) {
          await page.evaluate(value => __qaf3.mount({ fixtureSurface: value }), surface);
          let underlying;
          for (const [name, roll] of [['initial', 0], ['tilted', 17], ['updated', -23]]) {
            if (name !== 'initial') await page.evaluate(degrees => {
              const a = degrees * Math.PI / 360, view = __qaf3.task.view;
              __qaf3.setPose({ ...view, camera: { ...view.camera, qx: 0, qy: 0, qz: Math.sin(a), qw: Math.cos(a) } });
            }, roll);
            const g = await geometry(page), file = `${width}-${surface}-${name}.png`;
            const actual = await page.screenshot({ path: path.join(out, file), timeout: 60000 });
            const row = { file, surface, state: name, geometry: g }; summary.shots.push(row); save();
            if (!baseline) {
              assertGeometry(g);
              const metric = await page.evaluate(() => __qaf3.metrics());
              assert.ok(Math.abs(Math.abs(Number.parseFloat(g.horizon.roll)) - metric.horizonDeg) < .001, 'guide uses the existing horizon metric');
              if (roll) assert.ok(Math.abs(Number.parseFloat(g.horizon.roll) - roll) < .002, 'signed pose update');
              if (name === 'initial') {
                await page.locator('.g6-photo-viewfinder').evaluate(el => { el.style.visibility = 'hidden'; });
                underlying = await page.screenshot({ path: path.join(out, `${width}-${surface}-surface.png`) });
                await page.locator('.g6-photo-viewfinder').evaluate(el => { el.style.visibility = ''; });
              }
              row.pixels = assertPixels(actual, underlying, g, surface); save();
            }
          }
          if (!baseline) {
            await page.evaluate(() => __qaf3.unavailable(true));
            const fallback = await geometry(page); assert.equal(Number.parseFloat(fallback.horizon.roll), 0);
            summary.shots.at(-1).fallback = fallback.horizon;
            await page.evaluate(() => __qaf3.unavailable(false));
            await page.evaluate(() => __qaf3.settings({ leftHanded: true })); assertGeometry(await geometry(page));
          }
        }
        await page.evaluate(() => __qaf3.mount());
        const behavior = await actions(page, context); summary.behaviors.push({ width, height, ...behavior }); save();
        if (!baseline) assertGeometry(behavior.shotGeometry);
        await page.evaluate(() => __qaf3.mount());
        await page.locator('[data-service-action="cancel"]').click();
        const cancelled = await page.evaluate(() => { __qaf3.dispose(); return { result: __qaf3.result(), stale: __qaf3.staleProbe() }; });
        assert.equal(cancelled.result.cancelled, 1); assert.equal(cancelled.stale.unchanged, true); assert.equal(cancelled.stale.resources.listeners, 0);
        summary.behaviors.at(-1).cancelled = cancelled; save();
      } finally { await context.close(); }
    }
    const behaviorFile = path.join(out, 'behavior.json');
    // Geometry changes deliberately; camera writes, scene models, payloads and scores must not.
    const comparable = summary.behaviors.map(({ width, height, result }) => ({ width, height, log: result.log, cameraLog: result.cameraLog, sceneLog: result.sceneLog, captures: result.captures, score: result.score }));
    fs.writeFileSync(behaviorFile, JSON.stringify(comparable, null, 2));
    const before = path.resolve(option('--compare', path.join(out, '..', 'baseline', 'behavior.json')));
    if (!baseline && fs.existsSync(before)) { assert.deepEqual(comparable, JSON.parse(fs.readFileSync(before, 'utf8')), 'dispatch-base camera/shot/scene/scoring parity'); summary.baselineParity = { file: before, identical: true }; }
    assert.deepEqual(summary.errors, []);
    summary.pass = true;
  } catch (error) { summary.failure = String(error.stack || error); }
  finally {
    await browser?.close(); if (server.listening) await new Promise(resolve => server.close(resolve));
    save();
  }
  console.log(JSON.stringify({ out, pass: summary.pass, baselineParity: summary.baselineParity, shots: summary.shots.length, errors: summary.errors, failure: summary.failure }, null, 2));
  process.exitCode = summary.pass ? 0 : 1;
}

await main();
