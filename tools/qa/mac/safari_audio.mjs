import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Native Safari only. Importing the module does no IO and starts no resources.
export const SAFARI_AUDIO_SCHEMA = 'safari-audio/1';
export const OWNED_FILES = Object.freeze([
  'tools/qa/mac/safari_audio.mjs',
  'tests/qa/nx222_safari_audio.test.mjs',
  'docs/qa/safari_audio_mac.json',
  'docs/NX222_REPORT.md',
]);
const LABELS = ['main', 'board', 'life2'];
const finite = value => typeof value === 'number' && Number.isFinite(value);
const latency = rows => {
  const values = rows.map(row => row.firstRunningMs).filter(value => finite(value) && value >= 0).sort((a, b) => a - b);
  const middle = Math.floor(values.length / 2);
  return { min: values.length ? values[0] : null,
    median: values.length ? (values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2) : null };
};

/** Pure analysis of the catalog inventory and recorded page observations.
 * Failures are observations, not admission failures: completeness is separate.
 */
export function analyzeSafariAudio(result) {
  const expected = Array.isArray(result?.expectedAssets) ? result.expectedAssets : [];
  const assets = Array.isArray(result?.assets) ? result.assets : [];
  const repeats = result?.repeats;
  const inventory = new Map(expected.map(row => [row?.path, row?.kind]));
  const validInventory = expected.length > 0 && inventory.size === expected.length &&
    expected.every(row => typeof row?.path === 'string' && typeof row?.kind === 'string');
  const assetsComplete = validInventory && assets.length === expected.length &&
    new Set(assets.map(row => row?.path)).size === expected.length && assets.every(row =>
      inventory.has(row?.path) && inventory.get(row.path) === row.kind && typeof row.ok === 'boolean' && finite(row.ms) && row.ms >= 0 &&
      (row.ok ? finite(row.durationS) && row.durationS > 0 && finite(row.sampleRate) && row.sampleRate > 0 :
        typeof row.error?.name === 'string' && typeof row.error?.message === 'string'));
  const failed = assets.filter(row => row?.ok === false);
  const observedAllDecodeOk = assetsComplete && assets.every(row => row.ok === true);
  const supportsOpus = result?.probe?.supportsOpus;
  const mismatch = supportsOpus === true && failed.length > 0 || supportsOpus === false && observedAllDecodeOk;
  const findings = [];
  if (mismatch) findings.push({ kind: 'opus-probe-mismatch', id: 'supportsOpus',
    detail: `supportsOpus=${supportsOpus}; decoded=${assets.filter(row => row?.ok === true).length}/${expected.length}; failed=${failed.length}` });
  for (const row of failed) findings.push({ kind: 'decode-fail', id: row.path,
    detail: `${row.error?.name ?? 'Error'}: ${row.error?.message ?? 'decode failed'}` });
  const contexts = {};
  let contextsComplete = Number.isSafeInteger(repeats) && repeats > 0;
  const states = new Set(['not-created', 'suspended', 'running', 'closed', 'interrupted']);
  for (const label of LABELS) {
    const rows = Array.isArray(result?.contexts?.[label]?.repeats) ? result.contexts[label].repeats : [];
    const valid = rows.length === repeats && new Set(rows.map(row => row?.repeat)).size === repeats && rows.every(row =>
      Number.isSafeInteger(row?.repeat) && row.repeat >= 1 && row.repeat <= repeats &&
      states.has(row.stateBeforeClick) && states.has(row.stateAfterHandler) && states.has(row.stateAt3000ms) &&
      finite(row.observedAtMs) && row.observedAtMs >= 3000 && typeof row.createdBeforeGesture === 'boolean' &&
      Number.isSafeInteger(row.contextCount) && row.contextCount >= 0 &&
      (row.firstRunningMs === null || finite(row.firstRunningMs) && row.firstRunningMs >= 0));
    contextsComplete &&= valid;
    const stuck = rows.filter(row => row?.stateAt3000ms && row.stateAt3000ms !== 'running');
    const early = rows.filter(row => row?.createdBeforeGesture === true);
    contexts[label] = { msToRunning: latency(rows), stuckCount: stuck.length, createdBeforeGestureCount: early.length };
    if (stuck.length) findings.push({ kind: 'unlock-stuck', id: label,
      detail: `${stuck.length}/${repeats} repeats not running at +3000 ms: ${stuck.map(row => `${row.repeat}=${row.stateAt3000ms}`).join(', ')}` });
    if (early.length) findings.push({ kind: 'created-before-gesture', id: label,
      detail: `Context constructed before the gesture in repeats ${early.map(row => row.repeat).join(', ')}` });
  }
  const live = Array.isArray(result?.liveContextsAtEnd) ? result.liveContextsAtEnd : [];
  const maxLive = live.length ? Math.max(...live.filter(Number.isSafeInteger), 0) : 0;
  if (maxLive > 1) findings.push({ kind: 'multi-context', id: 'all',
    detail: `Informational: ${maxLive} live contexts at the end (per repeat: ${live.join(', ')})` });
  const countsByKind = {};
  for (const row of expected) {
    const count = countsByKind[row.kind] ||= { total: 0, ok: 0, failed: 0 };
    count.total++;
    const actual = assets.find(asset => asset?.path === row.path);
    if (actual?.ok === true) count.ok++;
    if (actual?.ok === false) count.failed++;
  }
  return {
    complete: assetsComplete && contextsComplete && typeof supportsOpus === 'boolean' &&
      live.length === repeats && live.every(count => Number.isSafeInteger(count) && count >= 0),
    findings,
    summary: { expectedAssets: expected.length, assetRows: assets.length,
      decoded: assets.filter(row => row?.ok === true).length, decodeFailed: failed.length,
      observedAllDecodeOk, mismatch, countsByKind, contexts, maxLiveContexts: maxLive },
  };
}

// Serialized into the in-memory page. No module is imported before wrapping both
// realtime constructors; OfflineAudioContext is deliberately left untouched.
async function browserHarness() {
  const phase = new URLSearchParams(location.search).get('phase') || 'ab';
  const state = window.__nx222 = { phase, ready: false, done: false, error: null,
    handlerStartMs: null, canPlayType: [], probe: null, assets: [], contexts: [], contextRows: {},
    liveContextsAtEnd: null, errors: [], offlineContextsCreated: 0 };
  const instances = [];
  const now = () => performance.now();
  const errorRow = error => ({ name: error?.name || 'Error', message: String(error?.message || error) });
  const round = value => Math.round(value * 1000) / 1000;
  window.__nx222Owner = null;
  const wrappers = new Map();
  for (const key of ['AudioContext', 'webkitAudioContext']) {
    const Native = window[key];
    if (typeof Native !== 'function') continue;
    if (!wrappers.has(Native)) {
      class RecordingAudioContext extends Native {
        constructor(...args) {
          super(...args);
          const row = { id: state.contexts.length + 1, owner: window.__nx222Owner || 'unowned',
            constructedMs: round(now()), constructedState: this.state,
            createdBeforeGesture: state.handlerStartMs === null, firstRunningMs: null, statechanges: [] };
          const record = () => {
            const ms = now();
            row.statechanges.push({ ms: round(ms), state: this.state });
            if (this.state === 'running' && state.handlerStartMs !== null && row.firstRunningMs === null)
              row.firstRunningMs = round(Math.max(0, ms - state.handlerStartMs));
          };
          state.contexts.push(row); instances.push({ context: this, row });
          this.addEventListener('statechange', record);
          if (this.state === 'running' && state.handlerStartMs !== null)
            row.firstRunningMs = round(Math.max(0, now() - state.handlerStartMs));
        }
      }
      wrappers.set(Native, RecordingAudioContext);
    }
    window[key] = wrappers.get(Native);
  }
  window.addEventListener('error', event => state.errors.push(errorRow(event.error || event.message)));
  window.addEventListener('unhandledrejection', event => state.errors.push(errorRow(event.reason)));
  const bounded = (fn, ms) => {
    const controller = new AbortController();
    let timer;
    return Promise.race([
      Promise.resolve().then(() => fn(controller.signal)),
      new Promise((resolve, reject) => { timer = setTimeout(() => {
        controller.abort(); reject(new DOMException(`Operation exceeded ${ms} ms`, 'TimeoutError'));
      }, ms); }),
    ]).finally(() => clearTimeout(timer));
  };
  const ownedImport = async (owner, url) => {
    window.__nx222Owner = owner;
    try { return await bounded(() => import(url), 15000); }
    finally { window.__nx222Owner = null; }
  };
  const ownedCall = (owner, fn) => {
    window.__nx222Owner = owner;
    try { fn(); } catch (error) { state.errors.push({ owner, ...errorRow(error) }); }
    finally { window.__nx222Owner = null; }
  };
  const ownerState = label => {
    const group = instances.filter(item => item.row.owner === label);
    // Multiple contexts under one owner must all be running to report running.
    return group.find(item => item.context.state !== 'running')?.context.state || group[0]?.context.state || 'not-created';
  };
  try {
    if (phase === 'c') {
      const audio = await ownedImport('main', '/js/audio.js');
      const { createBoardSound } = await ownedImport('board', '/js/act3d/board-sound.js');
      const { createHobbySound } = await ownedImport('life2', '/js/life2_sound.js');
      const button = document.getElementById('unlock');
      button.addEventListener('click', event => {
        if (state.handlerStartMs !== null) return;
        state.trustedClick = event.isTrusted;
        state.handlerStartMs = now();
        const before = Object.fromEntries(['main', 'board', 'life2'].map(label => [label, ownerState(label)]));
        for (const item of instances) if (item.context.state === 'running') item.row.firstRunningMs = 0;
        // These three calls stay synchronous in the native click handler.
        ownedCall('main', () => audio.initAudio());
        ownedCall('board', () => createBoardSound(audio).play('sfx-chess-clack'));
        ownedCall('life2', () => createHobbySound().play('bite'));
        const after = Object.fromEntries(['main', 'board', 'life2'].map(label => [label, ownerState(label)]));
        state.handlerEndMs = now();
        button.disabled = true;
        const finish = () => {
          const elapsed = now() - state.handlerStartMs;
          if (elapsed < 3000) { setTimeout(finish, 3000 - elapsed); return; }
          for (const label of ['main', 'board', 'life2']) {
            const group = instances.filter(item => item.row.owner === label);
            const running = group.map(item => item.row.firstRunningMs).filter(value => value !== null);
            state.contextRows[label] = { stateBeforeClick: before[label], stateAfterHandler: after[label],
              firstRunningMs: running.length ? Math.min(...running) : null,
              stateAt3000ms: ownerState(label), observedAtMs: round(elapsed),
              createdBeforeGesture: group.some(item => item.row.createdBeforeGesture), contextCount: group.length };
          }
          state.liveContextsAtEnd = instances.filter(item => item.context.state !== 'closed').length;
          state.done = true;
          document.getElementById('status').textContent = 'Context observations complete';
        };
        setTimeout(finish, Math.max(0, 3000 - (now() - state.handlerStartMs)));
      }, { once: true });
      state.ready = true; button.disabled = false;
      document.getElementById('status').textContent = 'Ready for one native click';
      return;
    }
    const media = new Audio();
    state.canPlayType = ['audio/ogg; codecs=opus', 'audio/ogg'].map(type => ({ type, value: media.canPlayType(type) }));
    const { supportsOpus } = await ownedImport('probe', '/js/audio_files.js');
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Offline) throw new Error('OfflineAudioContext is unavailable');
    state.probe = { supportsOpus: await bounded(() => supportsOpus(new Offline(2, 1, 24000)), 15000) };
    const inventory = await bounded(async signal => {
      const response = await fetch('/__nx222/assets.json', { signal });
      if (!response.ok) throw new Error(`Inventory HTTP ${response.status}`);
      return response.json();
    }, 15000);
    let decoder = new Offline(2, 1, 24000);
    state.offlineContextsCreated = 1;
    for (const asset of inventory) {
      const start = now(), decoderId = state.offlineContextsCreated;
      let attemptedDecode = false;
      try {
        const buffer = await bounded(async signal => {
          const response = await fetch('/' + asset.path + '?v=' + asset.sha256, { signal });
          if (!response.ok) throw new Error(`Asset HTTP ${response.status}`);
          const bytes = await response.arrayBuffer();
          attemptedDecode = true;
          return decoder.decodeAudioData(bytes);
        }, 15000);
        state.assets.push({ path: asset.path, kind: asset.kind, ok: true,
          durationS: buffer.duration, sampleRate: buffer.sampleRate, ms: round(now() - start), decoderId });
      } catch (error) {
        state.assets.push({ path: asset.path, kind: asset.kind, ok: false, error: errorRow(error),
          durationS: null, sampleRate: null, ms: round(now() - start), decoderId });
        // Reuse the same 24 kHz decoder after every success; replace only after a throw.
        if (attemptedDecode) { decoder = new Offline(2, 1, 24000); state.offlineContextsCreated++; }
      }
      document.getElementById('status').textContent = `Decoded ${state.assets.length}/${inventory.length}`;
    }
    state.ready = true; state.done = true;
  } catch (error) {
    state.error = errorRow(error); state.done = true;
    document.getElementById('status').textContent = `${state.error.name}: ${state.error.message}`;
  }
}

export function harnessHTML() {
  return '<!doctype html><html lang="en"><meta charset="utf-8"><title>Native Safari audio probe</title>' +
    '<style>body{font:18px system-ui;margin:3rem}button{padding:1rem;font:inherit}</style>' +
    '<body><h1>Native Safari audio probe</h1><p id="status">Preparing audio observations</p>' +
    '<button id="unlock" type="button" disabled>Unlock three audio owners</button>' +
    '<script>(' + browserHarness.toString() + ')();</script></body></html>';
}

const MIME = Object.freeze({
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json', '.ktx2': 'image/ktx2', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.avif': 'image/avif', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.opus': 'audio/ogg; codecs=opus', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.bin': 'application/octet-stream',
});

function containedFile(root, relative) {
  if (typeof relative !== 'string' || relative.includes('\\') || relative.includes('\0') ||
      path.posix.isAbsolute(relative) || relative.split('/').includes('..')) throw new Error('Unsafe relative path');
  const realRoot = fs.realpathSync(root), target = fs.realpathSync(path.join(realRoot, relative));
  const inside = path.relative(realRoot, target);
  if (!inside || inside.startsWith('..' + path.sep) || path.isAbsolute(inside) || !fs.statSync(target).isFile())
    throw new Error('File escaped its root or is not regular');
  return target;
}

function git(root, args, timeout = 10000) {
  return execFileSync('git', args, { cwd: root, timeout, maxBuffer: 16 * 1024 * 1024 });
}

function verifyAssets(root, assetsDir, out, catalog, entries, check) {
  const verified = new Map(), rows = [];
  if (!/^[0-9a-f]{40}$/.test(catalog.storageSha)) throw new Error('Catalog storage SHA is invalid');
  for (const entry of entries) {
    check();
    const asset = entry.lite, errors = [];
    if (!asset || !/^assets_lite\/audio\/(voice|sfx|ambience)\/[a-zA-Z0-9_-]+\.ogg$/.test(asset.path) ||
        !/^[0-9a-f]{64}$/.test(asset.sha256) || !Number.isSafeInteger(asset.bytes) || asset.bytes <= 0)
      throw new Error(`Invalid lite metadata for ${entry.id}`);
    let data, source;
    for (const candidate of ['input', 'git']) {
      try {
        const bytes = candidate === 'input' ? fs.readFileSync(containedFile(assetsDir, asset.path.slice('assets_lite/audio/'.length))) :
          git(root, ['cat-file', 'blob', `${catalog.storageSha}:${asset.path}`], 5000);
        if (bytes.length !== asset.bytes || createHash('sha256').update(bytes).digest('hex') !== asset.sha256)
          throw new Error('Catalog byte count or SHA-256 mismatch');
        data = bytes; source = candidate; break;
      } catch (error) { errors.push({ source: candidate, error: String(error.message) }); }
    }
    rows.push({ path: asset.path, kind: entry.kind, bytes: asset.bytes, sha256: asset.sha256,
      ok: !!data, source: source || null, ...(errors.length ? { attempts: errors } : {}) });
    if (data) {
      const snapshot = path.join(out, 'verified-assets', asset.path);
      fs.mkdirSync(path.dirname(snapshot), { recursive: true });
      fs.writeFileSync(snapshot, data, { flag: 'wx', mode: 0o600 });
      // Serve the verified immutable bytes, so later input/symlink changes cannot substitute content.
      verified.set('/' + asset.path, data);
    }
  }
  fs.writeFileSync(path.join(out, 'asset-verification.json'), JSON.stringify(rows, null, 2) + '\n');
  if (rows.some(row => !row.ok)) throw new Error(`Missing or mismatched catalog assets: ${rows.filter(row => !row.ok).map(row => row.path).join(', ')}`);
  return verified;
}

async function listen(server, port, timeout = 10000) {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { server.close(); reject(new Error('Loopback listen timeout')); }, timeout);
    server.once('error', fail);
    function fail(error) { clearTimeout(timer); reject(error); }
    server.listen(port, '127.0.0.1', () => { clearTimeout(timer); server.removeListener('error', fail); resolve(); });
  });
  return server.address().port;
}

async function closeServer(server) {
  server.closeAllConnections();
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Loopback close timeout')), 5000);
    server.close(error => { clearTimeout(timer); error ? reject(error) : resolve(); });
  });
}

async function assetServer(root, out, verified, inventory, port) {
  const tracked = new Set(git(root, ['ls-files', '-z', '--', 'js', 'content']).toString().split('\0').filter(Boolean));
  const logPath = path.join(out, 'server-access.jsonl');
  fs.writeFileSync(logPath, '', { flag: 'wx' });
  const server = http.createServer((req, res) => {
    let pathname = '', source = 'denied';
    res.once('finish', () => fs.appendFileSync(logPath, JSON.stringify({
      method: req.method, path: req.url, status: res.statusCode, source,
    }) + '\n'));
    try {
      if (req.socket.remoteAddress !== '127.0.0.1' || req.headers.host !== `127.0.0.1:${server.address().port}`)
        throw new Error('Loopback host required');
      if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
      if (!req.url.startsWith('/') || req.url.startsWith('//')) throw new Error('Relative request required');
      pathname = decodeURIComponent(req.url.split('?')[0]);
      if (pathname.includes('\\') || pathname.includes('\0') || pathname.split('/').includes('..')) throw new Error('Unsafe request path');
      let data;
      if (pathname === '/__nx222/harness.html') { data = Buffer.from(harnessHTML()); source = 'harness'; }
      else if (pathname === '/__nx222/assets.json') { data = Buffer.from(JSON.stringify(inventory)); source = 'inventory'; }
      else if (verified.has(pathname)) { data = verified.get(pathname); source = 'verified-asset'; }
      else {
        const rel = pathname.slice(1);
        if (!/^(js|content)\//.test(rel) || !tracked.has(rel)) { res.writeHead(404).end(); return; }
        data = fs.readFileSync(containedFile(root, rel)); source = 'tracked-repo';
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(pathname)] || 'application/octet-stream',
        'Content-Length': data.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch (error) { res.writeHead(error.code === 'ENOENT' ? 404 : 403).end(); }
  });
  server.requestTimeout = 15000; server.headersTimeout = 10000; server.timeout = 15000;
  await listen(server, port);
  return server;
}

function options(argv) {
  const result = { repeats: 3, port: 0 };
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index], value = argv[index + 1];
    if (!['--out', '--assets', '--repeats', '--port'].includes(key) || value === undefined) throw new Error('Usage: --out <dir> --assets <dir> [--repeats 3] [--port 0]');
    result[key.slice(2)] = ['--repeats', '--port'].includes(key) ? Number(value) : path.resolve(value);
  }
  if (!result.out || !result.assets || !Number.isSafeInteger(result.repeats) || result.repeats < 1 || result.repeats > 100 ||
      !Number.isSafeInteger(result.port) || result.port < 0 || result.port > 65535) throw new Error('Invalid CLI options');
  return result;
}

// HTTP timeout and total deadline are independent. Every driver request is bounded.
async function driverAttempt({ out, baseURL, repeats, check, signal, record }) {
  const reserve = http.createServer();
  const port = await listen(reserve, 0);
  await closeServer(reserve);
  const driverLog = fs.createWriteStream(path.join(out, 'safaridriver.log'), { flags: 'wx' });
  let driver, exitPromise, exited = false, session, failed, value;
  let sessionDeleted = false, driverStopped = false;
  const call = async (method, route, body, timeout = 15000, cleanup = false) => {
    if (!cleanup) check();
    const combined = cleanup ? AbortSignal.timeout(timeout) : AbortSignal.any([signal, AbortSignal.timeout(timeout)]);
    let response;
    try {
      response = await fetch(`http://127.0.0.1:${port}${route}`, { method,
        ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), signal: combined });
      const data = await response.json();
      if (!response.ok || data.value?.error) {
        const error = new Error(`WebDriver ${method} ${route}: ${data.value?.error || response.status}: ${data.value?.message || ''}`);
        error.webdriverError = data.value?.error; throw error;
      }
      return data.value;
    } catch (error) { record('http-error', { method, route, error: String(error) }); throw error; }
  };
  const pause = ms => new Promise((resolve, reject) => {
    const abort = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve(); }, ms);
    if (signal.aborted) { clearTimeout(timer); reject(signal.reason); }
    else signal.addEventListener('abort', abort, { once: true });
  });
  const until = async (name, fn, timeout, interval = 200) => {
    const end = Date.now() + timeout;
    for (;;) {
      check();
      if (Date.now() >= end) throw new Error(`${name} timeout after ${timeout} ms`);
      if (exited) throw new Error(`Safari driver exited during ${name}`);
      const result = await fn();
      if (result) return result;
      await pause(Math.min(interval, Math.max(1, end - Date.now())));
    }
  };
  try {
    driver = spawn('/usr/bin/safaridriver', ['-p', String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
    exitPromise = new Promise(resolve => {
      driver.once('exit', (code, signal) => { exited = true; record('driver-exit', { code, signal }); resolve(); });
      driver.once('error', error => { exited = true; record('driver-error', { error: String(error) }); resolve(); });
    });
    driver.stdout.pipe(driverLog, { end: false }); driver.stderr.pipe(driverLog, { end: false });
    record('driver-start', { pid: driver.pid, port });
    await until('Safari driver readiness', async () => {
      try { return await call('GET', '/status', undefined, 2000); } catch { return null; }
    }, 20000);
    session = await call('POST', '/session', { capabilities: { alwaysMatch: {
      browserName: 'safari', 'safari:automaticInspection': false, 'safari:automaticProfiling': false,
    } } }, 90000);
    if (!session?.sessionId) throw new Error('Safari returned no session ID');
    record('session-create', { sessionId: session.sessionId, capabilities: session.capabilities });
    const prefix = '/session/' + session.sessionId;
    await call('POST', prefix + '/timeouts', { pageLoad: 60000, script: 10000, implicit: 0 });
    const snapshot = () => call('POST', prefix + '/execute/sync', { script: 'return window.__nx222 || null;', args: [] });
    await call('POST', prefix + '/url', { url: baseURL + '?phase=ab' }, 65000);
    let lastCount = -1;
    const ab = await until('Phase A+B', async () => {
      const page = await snapshot();
      if (page && page.assets.length !== lastCount) {
        lastCount = page.assets.length;
        fs.writeFileSync(path.join(out, 'phase-ab-progress.json'), JSON.stringify(page, null, 2) + '\n');
        record('decode-progress', { assets: lastCount });
      }
      if (page?.error) throw new Error(`Phase A+B: ${page.error.name}: ${page.error.message}`);
      return page?.done ? page : null;
    }, 20 * 60 * 1000, 250);
    fs.writeFileSync(path.join(out, 'phase-ab.json'), JSON.stringify(ab, null, 2) + '\n');
    const contexts = Object.fromEntries(LABELS.map(label => [label, { repeats: [] }]));
    const liveContextsAtEnd = [];
    for (let repeat = 1; repeat <= repeats; repeat++) {
      // Navigation creates a fresh document and fresh ESM/module-level contexts.
      await call('POST', prefix + '/url', { url: baseURL + '?phase=c&repeat=' + repeat }, 65000);
      await until(`Phase C ${repeat} imports`, async () => {
        const page = await snapshot();
        if (page?.error) throw new Error(`Phase C import: ${page.error.name}: ${page.error.message}`);
        return page?.ready;
      }, 60000);
      const element = await call('POST', prefix + '/element', { using: 'css selector', value: '#unlock' });
      const elementId = element?.['element-6066-11e4-a52e-4f735466cecf'];
      if (!elementId) throw new Error('Native unlock button missing');
      await call('POST', prefix + '/element/' + encodeURIComponent(elementId) + '/click', {});
      const page = await until(`Phase C ${repeat} observation`, async () => {
        const page = await snapshot();
        if (page?.error) throw new Error(`Phase C: ${page.error.name}: ${page.error.message}`);
        return page?.done ? page : null;
      }, 20000, 100);
      fs.writeFileSync(path.join(out, `phase-c-${repeat}.json`), JSON.stringify(page, null, 2) + '\n');
      if (page.trustedClick !== true) throw new Error('Safari did not report a trusted native click');
      for (const label of LABELS) {
        const row = page.contextRows[label];
        // WebDriver object serialization need not preserve the page's key order.
        contexts[label].repeats.push({ repeat, stateBeforeClick: row.stateBeforeClick,
          stateAfterHandler: row.stateAfterHandler, firstRunningMs: row.firstRunningMs,
          stateAt3000ms: row.stateAt3000ms, observedAtMs: row.observedAtMs,
          createdBeforeGesture: row.createdBeforeGesture, contextCount: row.contextCount });
      }
      liveContextsAtEnd.push(page.liveContextsAtEnd);
      record('context-repeat', { repeat, contexts: page.contextRows, liveContexts: page.liveContextsAtEnd });
    }
    value = { capabilities: session.capabilities,
      canPlayType: ab.canPlayType.map(row => ({ type: row.type, value: row.value })),
      probe: { supportsOpus: ab.probe.supportsOpus },
      assets: ab.assets.map(row => ({ path: row.path, kind: row.kind, ok: row.ok,
        ...(row.ok ? {} : { error: { name: row.error.name, message: row.error.message } }),
        durationS: row.durationS, sampleRate: row.sampleRate, ms: row.ms })), contexts, liveContextsAtEnd };
  } catch (error) { failed = error; }
  finally {
    if (session?.sessionId) {
      try { await call('DELETE', '/session/' + session.sessionId, undefined, 15000, true); sessionDeleted = true; }
      catch (error) {
        if (error.webdriverError === 'invalid session id') {
          sessionDeleted = true;
          record('session-already-closed', { sessionId: session.sessionId });
        } else failed = new Error(`Safari session cleanup failed: ${error.message}`, { cause: failed });
      }
    }
    if (driver && !exited) {
      driver.kill('SIGTERM');
      const waitForExit = ms => new Promise(resolve => {
        const timer = setTimeout(resolve, ms); exitPromise.then(() => { clearTimeout(timer); resolve(); });
      });
      await waitForExit(3000);
      if (!exited) { driver.kill('SIGKILL'); await waitForExit(3000); }
    }
    driverStopped = !driver || exited;
    try {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => { driverLog.destroy(); reject(new Error('Driver log close timeout')); }, 5000);
        driverLog.end(() => { clearTimeout(timer); resolve(); });
      });
    } catch (error) { failed = new Error(`Safari cleanup log failed: ${error.message}`, { cause: failed }); }
    record('driver-cleanup', { sessionDeleted, driverStopped });
    if (!driverStopped) failed = new Error('Owned Safari driver did not stop', { cause: failed });
  }
  if (failed) throw failed;
  return { ...value, cleanup: { sessionDeleted, driverStopped } };
}

export async function main(argv = process.argv.slice(2)) {
  const args = options(argv);
  if (process.platform !== 'darwin' || process.arch !== 'arm64') throw new Error('Native arm64 macOS Safari is required');
  const root = fileURLToPath(new URL('../../../', import.meta.url));
  fs.mkdirSync(args.out, { recursive: true });
  const events = path.join(args.out, 'events.jsonl');
  fs.writeFileSync(events, '', { flag: 'wx' });
  const started = Date.now(), controller = new AbortController();
  // Reserve cleanup time inside the 25-minute total budget.
  const deadline = started + 24 * 60 * 1000;
  const totalTimer = setTimeout(() => controller.abort(new Error('Safari audio total run deadline')), 24 * 60 * 1000);
  const abort = () => controller.abort(new Error('Safari audio run interrupted'));
  process.once('SIGTERM', abort); process.once('SIGINT', abort);
  const check = () => { controller.signal.throwIfAborted(); if (Date.now() >= deadline) throw new Error('Safari audio total run deadline'); };
  const record = (type, data = {}) => {
    fs.appendFileSync(events, JSON.stringify({ elapsedMs: Date.now() - started, type, ...data }) + '\n');
    if (['decode-progress', 'context-repeat', 'run-complete', 'run-error'].includes(type)) console.log(JSON.stringify({ type, ...data }));
  };
  let server;
  try {
    const sourceSha = git(root, ['rev-parse', 'HEAD']).toString().trim();
    const changed = git(root, ['diff', '--name-only', sourceSha, '--']).toString().trim().split('\n').filter(Boolean);
    const untracked = git(root, ['ls-files', '--others', '--exclude-standard']).toString().trim().split('\n').filter(Boolean);
    if ([...changed, ...untracked].some(file => !OWNED_FILES.includes(file))) throw new Error('Worktree changes outside OWNED_FILES');
    const { catalog } = await import(pathToFileURL(path.join(root, 'js/audio_catalog.js')).href);
    const { productionEnabled } = await import(pathToFileURL(path.join(root, 'js/audio_files.js')).href);
    const entries = catalog.entries.filter(entry => productionEnabled(entry.kind, entry.role));
    const expectedAssets = entries.map(entry => ({ path: entry.lite.path, kind: entry.kind }));
    const inventory = entries.map(entry => ({ path: entry.lite.path, kind: entry.kind, sha256: entry.lite.sha256 }));
    const verified = verifyAssets(root, args.assets, args.out, catalog, entries, check);
    server = await assetServer(root, args.out, verified, inventory, args.port);
    const baseURL = `http://127.0.0.1:${server.address().port}/__nx222/harness.html`;
    record('server-start', { host: '127.0.0.1', port: server.address().port, assets: entries.length });
    let measured;
    for (let attempt = 1; attempt <= 2; attempt++) {
      check();
      const out = path.join(args.out, 'attempt-' + attempt); fs.mkdirSync(out);
      try { measured = await driverAttempt({ out, baseURL, repeats: args.repeats, check, signal: controller.signal, record }); break; }
      catch (error) {
        fs.writeFileSync(path.join(out, 'failure.json'), JSON.stringify({ name: error.name, message: error.message }, null, 2) + '\n');
        record('attempt-error', { attempt, error: String(error) });
        // Remote Automation admission errors and failed cleanup must never be retried.
        const crashOrHang = /timeout|timed out|invalid session|disconnected|exited|fetch failed|no such window/i.test(error.message);
        if (attempt === 2 || !crashOrHang || /cleanup|did not stop|remote automation|allow remote|already paired/i.test(error.message)) throw error;
      }
    }
    const caps = measured.capabilities;
    if (!caps?.browserVersion || !/safari/i.test(caps.browserName || '') || !caps.platformName) throw new Error('Safari version/platform capabilities missing');
    const chip = os.cpus()[0]?.model;
    if (!chip) throw new Error('CPU model missing');
    const raw = { expectedAssets, repeats: args.repeats, probe: measured.probe, assets: measured.assets,
      contexts: measured.contexts, liveContextsAtEnd: measured.liveContextsAtEnd };
    const analysis = analyzeSafariAudio(raw);
    const result = {
      schema: SAFARI_AUDIO_SCHEMA,
      date: new Date().toISOString().slice(0, 10),
      label: `macOS Safari ${caps.browserVersion} on ${chip}, not iOS`,
      sourceSha,
      catalogStorageSha: catalog.storageSha,
      machine: `${chip} ${os.arch()}`,
      platform: caps.platformName,
      repeats: args.repeats,
      expectedAssets,
      canPlayType: measured.canPlayType,
      probe: { supportsOpus: measured.probe.supportsOpus, observedAllDecodeOk: analysis.summary.observedAllDecodeOk, mismatch: analysis.summary.mismatch },
      assets: measured.assets,
      contexts: Object.fromEntries(LABELS.map(label => [label, { repeats: measured.contexts[label].repeats,
        msToRunning: analysis.summary.contexts[label].msToRunning, stuckSuspended: analysis.summary.contexts[label].stuckCount > 0 }])),
      liveContextsAtEnd: measured.liveContextsAtEnd,
      complete: analysis.complete,
      findings: analysis.findings,
    };
    fs.writeFileSync(path.join(args.out, 'result.json'), JSON.stringify(result, null, 2) + '\n');
    fs.writeFileSync(path.join(args.out, 'analysis.json'), JSON.stringify(analysis, null, 2) + '\n');
    if (!analysis.complete) throw new Error('Measured Safari audio table is incomplete');
    // Publish only after confirming all owned browser resources were cleaned up.
    await closeServer(server); server = null;
    record('server-close');
    const target = path.join(root, 'docs/qa/safari_audio_mac.json');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, JSON.stringify(result, null, 2) + '\n');
    record('run-complete', { label: result.label, complete: analysis.complete, assets: result.assets.length, findings: result.findings });
    return result;
  } catch (error) {
    record('run-error', { error: String(error) });
    fs.writeFileSync(path.join(args.out, 'failure.json'), JSON.stringify({ name: error.name, message: error.message }, null, 2) + '\n');
    throw error;
  } finally {
    try { if (server) { await closeServer(server); record('server-close'); } }
    finally { clearTimeout(totalTimer); process.removeListener('SIGTERM', abort); process.removeListener('SIGINT', abort); }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(`Safari audio NO-GO: ${error.message}`); process.exitCode = 1; });
}
