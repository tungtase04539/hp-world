// One loopback server, immutable local assets, one leased Apple GPU browser.
// Five independent BASE pairs and three candidate boots; no pixel masks.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { pipeline } from 'node:stream/promises';
import { createAssetFallback } from './mac/ring_env_probe.mjs';
import { acquireGpu, gpuChromeArgs } from './gpulock.mjs';
import { PW_URL } from './pw.mjs';
import { fromInterim } from '../../js/shared/v2/npc80/convert.js';
import { npcStateAt } from '../../js/shared/v2/npc_schedule.js';
import { gameTime, gameHourFloat, V2_CLOCK_EPOCH_MS, GAME_DAY_S } from '../../js/shared/v2/clock.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const ensure = (ok, reason) => { if (!ok) throw Error(reason); };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const BASE_PAIRS = 5, CANDIDATE_RUNS = 3;
const captureModes = [
  ...Array.from({ length: BASE_PAIRS * 2 }, (_, i) => 'base-' + String(i + 1).padStart(2, '0')),
  ...Array.from({ length: CANDIDATE_RUNS }, (_, i) => 'candidate-off-' + String(i + 1).padStart(2, '0')),
  'candidate-on',
];
const captureClocks = {
  'js/life2.js': { anchor: 'Math.sin(performance.now()*.0007+actor.x)*.12', replacement: 'Math.sin(actor.x)*.12' },
  // The v2 solo clock advances from performance.now even when Date.now and
  // simulation dt are pinned. Its needs HUD paints a continuously changing
  // conic-gradient fraction. The same clock moves distant transit buses.
  // Freeze this clock through its existing seam;
  // leave performance.now, timers, work queues and the entire HUD intact.
  'js/v2/world.js': { anchor: 'monotonic = () => performance.now()', replacement: 'monotonic = () => 0' },
  // Ambient speech advances subtitles independently of the simulation clock.
  // Pin its existing injected presentation clock, preserving the subtitle DOM
  // and its normal rendering; global timers and audio IO keep running.
  'js/audio_files.js': { anchor: 'this.clock = options.clock || (() => performance.now()/1000)', replacement: 'this.clock = options.clock || (() => 0)' },
};
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const git = args => execFileSync('git', args, { cwd: ROOT, timeout: 60000, maxBuffer: 64 * 1048576 });
const bounded = (promise, ms, label) => {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(Error(label + ' timeout')), ms); })]).finally(() => clearTimeout(timer));
};
const clean = value => String(value).replace(/https?:\/\/[^\s)]+/g, raw => { try { const u = new URL(raw); return u.origin + u.pathname; } catch { return '[url]'; } }).slice(0, 2000);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.css': 'text/css', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm' };

// Chrome screenshots are RGB/RGBA PNGs; compare decoded pixels, never PNG bytes.
export function pngPixels(bytes) {
  ensure(bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), 'PNG signature');
  const chunks = []; let width, height, channels;
  for (let at = 8; at < bytes.length;) {
    const size = bytes.readUInt32BE(at), type = bytes.toString('ascii', at + 4, at + 8), data = bytes.subarray(at + 8, at + 8 + size);
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); ensure(data[8] === 8 && [2, 6].includes(data[9]) && data[12] === 0, 'PNG RGB/RGBA8 required'); channels = data[9] === 6 ? 4 : 3; }
    if (type === 'IDAT') chunks.push(data); at += size + 12;
  }
  const packed = inflateSync(Buffer.concat(chunks)), stride = width * channels, output = Buffer.alloc(width * height * 4), rows = Buffer.alloc(stride * height);
  ensure(packed.length === (stride + 1) * height, 'PNG scanline size');
  const paeth = (a, b, c) => { const p = a + b - c, da = Math.abs(p - a), db = Math.abs(p - b), dc = Math.abs(p - c); return da <= db && da <= dc ? a : db <= dc ? b : c; };
  for (let y = 0; y < height; y++) {
    const filter = packed[y * (stride + 1)]; ensure(filter <= 4, 'PNG filter');
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? rows[y * stride + x - channels] : 0, b = y ? rows[(y - 1) * stride + x] : 0, c = y && x >= channels ? rows[(y - 1) * stride + x - channels] : 0;
      const delta = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : filter === 3 ? Math.floor((a + b) / 2) : paeth(a, b, c);
      rows[y * stride + x] = (packed[y * (stride + 1) + x + 1] + delta) & 255;
    }
  }
  for (let i = 0; i < width * height; i++) { rows.copy(output, i * 4, i * channels, i * channels + 3); output[i * 4 + 3] = channels === 4 ? rows[i * channels + 3] : 255; }
  return { width, height, pixels: output };
}
export function pixelDifference(a, b) {
  const x = pngPixels(a), y = pngPixels(b); ensure(x.width === y.width && x.height === y.height, 'same screenshot dimensions');
  let pixelsDiffering = 0, totalAbsolute = 0, maxDelta = 0;
  let minX = x.width, minY = x.height, maxX = -1, maxY = -1;
  for (let i = 0; i < x.pixels.length; i += 4) {
    let different = false;
    for (let c = 0; c < 4; c++) { const delta = Math.abs(x.pixels[i + c] - y.pixels[i + c]); different ||= delta > 0; totalAbsolute += delta; maxDelta = Math.max(maxDelta, delta); }
    if (different) {
      pixelsDiffering++; const px = i / 4 % x.width, py = Math.floor(i / 4 / x.width);
      minX = Math.min(minX, px); minY = Math.min(minY, py); maxX = Math.max(maxX, px); maxY = Math.max(maxY, py);
    }
  }
  return { pixelsDiffering, totalAbsolute, maxDelta, totalPixels: x.width * x.height,
    bounds: pixelsDiffering ? { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 } : null };
}

/** The floor contains only BASE measurements. Retain every pair and its bounds
 * so a single moving element can be traced without excluding any pixels.
 * Check every candidate boot against every BASE, including a noisy reference.
 */
export function measureBaseNoise(baselines) {
  ensure(baselines.length >= BASE_PAIRS * 2, 'at least five independent BASE pairs required');
  ensure(new Set(baselines.map(capture => capture.file)).size === baselines.length, 'distinct capture files required');
  const pairs = [];
  for (let i = 0; i < baselines.length; i++) for (let j = i + 1; j < baselines.length; j++) {
    pairs.push({ a: baselines[i].file, b: baselines[j].file, ...pixelDifference(baselines[i].png, baselines[j].png) });
  }
  return { baselineCaptures: baselines.length, independentBasePairs: Math.floor(baselines.length / 2),
    noisePairs: pairs.length, noise: maxima(pairs), pairs };
}
const maxima = differences => Object.fromEntries(['pixelsDiffering', 'totalAbsolute', 'maxDelta', 'totalPixels']
  .map(key => [key, Math.max(...differences.map(difference => difference[key]))]));

export function compareIdentityCaptures(baselines, candidates) {
  const measured = measureBaseNoise(baselines), { noise } = measured;
  ensure(candidates.length >= CANDIDATE_RUNS, 'at least three candidate runs required');
  ensure(new Set([...baselines, ...candidates].map(capture => capture.file)).size === baselines.length + candidates.length, 'distinct capture files required');
  const within = difference => difference.pixelsDiffering <= noise.pixelsDiffering
    && difference.totalAbsolute <= noise.totalAbsolute && difference.maxDelta <= noise.maxDelta;
  const runs = candidates.map(candidate => {
    const comparisons = baselines.map(base => ({ base: base.file, ...pixelDifference(base.png, candidate.png) }));
    return { file: candidate.file, comparisons, maximum: maxima(comparisons), pass: comparisons.every(within) };
  });
  return { ...measured, candidates: runs, candidate: maxima(runs.map(run => run.maximum)), pass: runs.every(run => run.pass) };
}

export function freezeCaptureClock(file, bytes, { diagnoseMotion = false } = {}) {
  const clock = captureClocks[file]; if (!clock) return null;
  const original = bytes.toString();
  ensure(original.split(clock.anchor).length === 2, file + ': capture-clock anchor changed');
  const frozen = !(diagnoseMotion && file !== 'js/life2.js');
  const replacement = frozen ? clock.replacement : clock.anchor;
  const body = Buffer.from(original.replace(clock.anchor, replacement));
  return { body, source: { file, ...clock, replacement, frozen, inputSha256: hash(bytes), servedSha256: hash(body) } };
}

async function assetDirectory(pin, out, supplied) {
  ensure(git(['cat-file', '-t', pin]).toString().trim() === 'commit', 'local ASSETS_SHA commit required');
  const refs = git(['for-each-ref', '--format=%(refname)', 'refs/heads/assets-storage', 'refs/heads/npcm*/storage']).toString().trim().split('\n').filter(Boolean);
  const ancestry = refs.map(ref => ({ ref, exit: spawnSync('git', ['merge-base', '--is-ancestor', pin, ref], { cwd: ROOT, timeout: 60000 }).status }));
  ensure(ancestry.some(r => r.exit === 0), 'ASSETS_SHA must be ancestor of local storage branch; no fetch');
  const exported = supplied ? path.resolve(supplied) : path.join(out, 'assets', pin);
  const complete = fs.existsSync(path.join(exported, '.complete')) && fs.readFileSync(path.join(exported, '.complete'), 'utf8').trim() === pin
    && ['assets', 'assets_lite'].every(name => fs.statSync(path.join(exported, name)).isDirectory());
  if (complete) return { directory: exported, pin, ancestry, source: 'complete job-local SHA export' };
  ensure(!supplied, 'supplied asset directory must be a complete SHA export');
  fs.mkdirSync(exported, { recursive: true });
  const signal = AbortSignal.timeout(900000);
  const archive = path.join(out, 'asset-export.tar'), stderr = fs.openSync(path.join(out, 'asset-export.log'), 'a');
  try {
    for (const [command, args] of [
      ['git', ['archive', '--format=tar', '--output=' + archive, pin, 'assets', 'assets_lite']],
      ['tar', ['-xf', archive, '-C', exported]],
    ]) {
      const child = spawn(command, args, { cwd: ROOT, stdio: ['ignore', 'ignore', stderr], signal,
        env: { ...process.env, GIT_NO_LAZY_FETCH: '1' } });
      await new Promise((resolve, reject) => { child.once('error', reject); child.once('exit', code => code === 0 ? resolve() : reject(Error(command + ' asset export exit ' + code))); });
    }
  } finally { fs.closeSync(stderr); }
  fs.rmSync(archive);
  fs.writeFileSync(path.join(exported, '.complete'), pin + '\n');
  return { directory: exported, pin, ancestry, source: 'single local git archive export' };
}

function viewsAt(now) {
  const index = json(path.join(ROOT, 'content/v2/npc_index.json')), anchors = json(path.join(ROOT, 'content/v2/npc80/anchors.json')), paths = json(path.join(ROOT, 'content/v2/npc80/paths.json'));
  return [1, 2, 5].map(row => {
    const entry = index.rows[row - 1], record = fromInterim(json(path.join(ROOT, entry.interimFile)), entry);
    const state = npcStateAt(record, anchors, paths, { ...gameTime(now), hourFloat: gameHourFloat(now) }, { raining: false });
    ensure(state.ok !== false && Number.isFinite(state.x) && Number.isFinite(state.z), 'K1 scheduled view required');
    return { name: 'K1-n' + String(row).padStart(2, '0'), id: record.id, x: state.x, z: state.z };
  });
}

/** A small isolated render also exercises the production JPEG/RLE decoder,
 * real GLTF/Meshopt geometry and the actual proxy shader on the leased GPU.
 * Synthetic mask page and clip tracks are QA data, not named-NPC art approval.
 */
async function proxyProbe(page) {
  return page.evaluate(async () => {
    const THREE = await import('/lib/three.module.js');
    const { createNpcmBridge } = await import('/js/npc80/npcm_bridge.js');
    const { GLTFLoader } = await import('/lib/jsm/loaders/GLTFLoader.js');
    const { MeshoptDecoder } = await import('/lib/jsm/libs/meshopt_decoder.module.js');
    const bodies = await (await fetch('/tests/npcm/fixtures/bridge/bodies.json')).json(), assets = await (await fetch('/tests/npcm/fixtures/bridge/assets.json')).json();
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#ff00ff'; ctx.fillRect(0, 0, 1024, 1024);
    const jpeg = new Uint8Array(await (await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .9))).arrayBuffer());
    const coverage = new Uint8Array(17 * 3); let remaining = 1024 * 1024;
    for (let i = 0; i < 17; i++) { const n = Math.min(remaining, 65535); coverage[i * 3] = n & 255; coverage[i * 3 + 1] = n >> 8; coverage[i * 3 + 2] = 255; remaining -= n; }
    const jpegLength = (jpeg.length + 3) & ~3;
    const description = { asset: { version: '2.0' }, buffers: [{ byteLength: jpegLength + coverage.length }],
      bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: jpeg.length }, { buffer: 0, byteOffset: jpegLength, byteLength: coverage.length }],
      images: [{ bufferView: 0, mimeType: 'image/jpeg' }], extras: { schema: 'npcm-texture/1',
        coverage: { encoding: 'rle-u8', origin: 'bottom-left', bufferView: 1, byteLength: 1024 * 1024 } } };
    const encoded = new TextEncoder().encode(JSON.stringify(description)), jsonLength = (encoded.length + 3) & ~3, binLength = (jpegLength + coverage.length + 3) & ~3;
    const bytes = new Uint8Array(28 + jsonLength + binLength), view = new DataView(bytes.buffer);
    for (const [at, value] of [[0, 0x46546c67], [4, 2], [8, bytes.length], [12, jsonLength], [16, 0x4e4f534a], [20 + jsonLength, binLength], [24 + jsonLength, 0x004e4942]]) view.setUint32(at, value, true);
    bytes.fill(32, 20, 20 + jsonLength); bytes.set(encoded, 20); bytes.set(jpeg, 28 + jsonLength); bytes.set(coverage, 28 + jsonLength + jpegLength);
    const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(n => n.toString(16).padStart(2, '0')).join('');
    assets.impostor[1] = { ...assets.impostor[1], bytes: bytes.length, sha256: digest };
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, .1, 200), renderer = new THREE.WebGLRenderer({ antialias: false });
    renderer.setSize(128, 128); renderer.setClearColor(0x000000); camera.position.set(0, 1, 0); camera.lookAt(0, 1, 75);
    const group = new THREE.Group(), mesh = new THREE.Mesh(new THREE.BoxGeometry(.5, 1, .2), new THREE.MeshBasicMaterial()); group.add(mesh); scene.add(group);
    const slot = { rig: { group, mesh }, npc80Record: { id: 'npc.n01_linh' } };
    const options = { npcm: true, npcmHoldFactory: () => ({ before() {}, apply() {} }),
      npcmFetch: async (url, init) => {
        const path = new URL(url).pathname;
        if (path.endsWith('/bodies.json')) return Response.json(bodies);
        if (path.endsWith('/assets.json')) return Response.json(assets);
        if (path === '/fixture/impostor') return new Response(bytes);
        if (path === '/fixture/tile') return new Response('NPCM7 tile');
        if (path === '/fixture/pack') return new Response('NPCM7 pack');
        return fetch(url, init);
      },
      npcmParse: async (bytes, context) => {
        if (context.kind === 'impostor') return undefined; // Exercise the real decoder.
        if (context.kind === 'texture') return new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
        if (context.kind === 'pack') return { scene: new THREE.Group(), animations: ['Idle', 'Walk', 'Run', 'Wave', 'Phone', 'Talk', 'SitDown', 'Sit', 'Stand'].map(name => new THREE.AnimationClip(name, 2,
          [new THREE.QuaternionKeyframeTrack('Hips.quaternion', [0, 2], [0, 0, 0, 1, 0, 0, 0, 1])])) };
        await MeshoptDecoder.ready; return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
      } };
    const bridge = createNpcmBridge({ game: { tier: 1, camera, renderer }, scene, slots: [slot], options });
    try {
      await bridge.ready; group.position.set(0, 0, 75);
      bridge.frame(slot, { x: 0, z: 75, face: 0 }, 'far', .1, .2, {}); await bridge.endFrame([slot]);
      renderer.render(scene, camera);
      const proxy = { ...renderer.info.render }, states = bridge.instances(), pixels = new Uint8Array(128 * 128 * 4);
      renderer.getContext().readPixels(0, 0, 128, 128, renderer.getContext().RGBA, renderer.getContext().UNSIGNED_BYTE, pixels);
      const colouredPixels = Array.from({ length: pixels.length / 4 }, (_, i) => pixels[i * 4] + pixels[i * 4 + 1] + pixels[i * 4 + 2]).filter(n => n > 0).length;
      group.position.z = 35; mesh.visible = true; bridge.frame(slot, { x: 0, z: 35, face: 0 }, 'mid', .1, .4, {}); await bridge.endFrame([slot]); renderer.render(scene, camera);
      const near = { ...renderer.info.render }, after = bridge.instances();
      bridge.dispose();
      return { proxy, states, colouredPixels, near, after, refs: bridge.info().registry.refs, sceneChildren: scene.children.length };
    } finally { bridge.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); renderer.dispose(); }
  });
}

export async function runIdentity({ base, out, assets, diagnoseMotion = false }) {
  ensure(/^[a-f0-9]{40}$/.test(base), '--base SHA required'); out = path.resolve(out); fs.mkdirSync(out, { recursive: true });
  const save = (name, data) => fs.writeFileSync(path.join(out, name), JSON.stringify(data, null, 2) + '\n');
  const now = V2_CLOCK_EPOCH_MS + 10 * GAME_DAY_S * 1000 / 24, views = viewsAt(now).filter(view => !diagnoseMotion || view.name === 'K1-n01');
  const modes = captureModes.filter(mode => !diagnoseMotion || mode.startsWith('base-'));
  const result = { schema: 'npcm-identity/2', diagnosticOnly: diagnoseMotion, base, candidate: git(['rev-parse', 'HEAD']).toString().trim(), startedAt: new Date().toISOString(),
    viewport: { width: 1280, height: 720 }, seed: 0x4e50434d, fixedNow: now, settleMs: 20000, minimumSettleFrames: 240,
    clocks: { perfstatic: true, simulationDelta: 0, reducedMotion: 'reduce', companionHeadSeconds: 0,
      v2WorldMonotonicMs: diagnoseMotion ? 'real' : 0, fileAudioSeconds: diagnoseMotion ? 'real' : 0,
      reason: diagnoseMotion ? 'diagnosis retains original solo and audio clocks; ineligible for A4' : 'fixed visual clocks in every capture arm; performance.now and scheduling remain real' }, visualClockSources: {},
    sourceHashes: Object.fromEntries(['js/npc80/index.js', 'js/npc80/npcm_bridge.js', 'tools/qa/npcm_identity.mjs', ...Object.keys(captureClocks)]
      .map(file => [file, hash(fs.readFileSync(path.join(ROOT, file)))])),
    baselineCaptures: BASE_PAIRS * 2, independentBasePairs: BASE_PAIRS, candidateRuns: diagnoseMotion ? 0 : CANDIDATE_RUNS,
    noisePolicy: 'componentwise maximum of all BASE pairs; every candidate must pass against every BASE; no masks or added tolerance',
    views, rows: [], runs: [], errors: [], serverErrors: [], lease: false, closed: false };
  let release, browser, server, variant = captureModes[0], captureArm; const baseCache = new Map(), requests = [];
  const onSignal = () => { void browser?.close().catch(() => {}); server?.closeAllConnections(); };
  process.once('SIGTERM', onSignal); process.once('SIGINT', onSignal);
  try {
    ensure(spawnSync('git', ['cat-file', '-e', base + ':js/npc80/index.js'], { cwd: ROOT, timeout: 60000 }).status === 0,
      'requested BASE source is not available locally: ' + base + '; do not substitute current HEAD');
    ensure(process.platform === 'darwin' && process.arch === 'arm64', 'native Apple Silicon host required');
    const assetsSource = fs.readFileSync(path.join(ROOT, 'js/assets.js'), 'utf8'), pin = assetsSource.match(/export const ASSETS_SHA\s*=\s*'([a-f0-9]{40})'/)?.[1];
    ensure(pin, 'one local ASSETS_SHA required'); result.assets = await assetDirectory(pin, out, assets);
    const partBytes = Number(fs.readFileSync(path.join(ROOT, 'js/glbparts.js'), 'utf8').match(/GLB_PART_BYTES\s*=\s*(\d+)/)?.[1] ?? 24000000);
    const assetPath = relative => [path.join(ROOT, relative), path.join(result.assets.directory, relative)].find(file => fs.existsSync(file) && fs.statSync(file).isFile());
    const fallback = createAssetFallback({ pin, partBytes, exists: relative => !!assetPath(relative), readBlob: relative => git(['show', pin + ':' + relative]) });
    server = http.createServer(async (req, res) => {
      let relative, code = 200, body;
      try {
        relative = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname).slice(1) || 'index.html';
        ensure(!relative.includes('\\') && !relative.includes('\0') && !relative.split('/').includes('..'), 'unsafe URL');
        res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', types[path.extname(relative)] ?? 'application/octet-stream');
        if (relative === '__npcm_proxy.html') body = Buffer.from('<!doctype html><link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>');
        else if (/^(assets|assets_lite)\//.test(relative)) {
          const file = assetPath(relative);
          if (file) { res.setHeader('Content-Length', fs.statSync(file).size); if (req.method === 'HEAD') res.end(); else await pipeline(fs.createReadStream(file), res); return; }
          const resolved = fallback.resolve('http://127.0.0.1/' + relative);
          if (resolved) { body = resolved.body; res.setHeader('Content-Type', resolved.contentType); }
        } else if (variant.startsWith('base')) {
          if (!baseCache.has(relative)) { try { baseCache.set(relative, git(['show', base + ':' + relative])); } catch { baseCache.set(relative, null); } }
          body = baseCache.get(relative);
        } else if (fs.existsSync(path.join(ROOT, relative)) && fs.statSync(path.join(ROOT, relative)).isFile()) body = fs.readFileSync(path.join(ROOT, relative));
        if (!body) { code = 404; res.writeHead(code); res.end(); return; }
        const frozen = freezeCaptureClock(relative, body, { diagnoseMotion });
        if (frozen) {
          (result.visualClockSources[captureArm] ??= {})[relative] = frozen.source;
          body = frozen.body;
        }
        res.setHeader('Content-Length', body.length); res.writeHead(code); res.end(req.method === 'HEAD' ? undefined : body);
      } catch (error) { code = 500; result.serverErrors.push({ arm: captureArm, path: relative, error: clean(error.message) }); if (!res.headersSent) res.writeHead(code); res.end(); }
      finally { requests.push({ arm: captureArm, variant, path: relative, code }); }
    });
    server.requestTimeout = 30000; server.headersTimeout = 15000; server.timeout = 60000;
    await bounded(new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); }), 10000, 'loopback server');
    const origin = 'http://127.0.0.1:' + server.address().port;
    release = await acquireGpu('NPCM7 flag-off identity', 600000); result.lease = true;
    const { chromium } = await import(PW_URL);
    const args = [...gpuChromeArgs(), '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--mute-audio',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
    ensure(!args.some(a => /d3d11|swiftshader/i.test(a)), 'Metal only');
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args, timeout: 120000 });
    result.browser = { version: browser.version(), args };
    const driver = await browser.newBrowserCDPSession(), system = await driver.send('SystemInfo.getInfo');
    result.browser.renderer = system.gpu?.auxAttributes?.glRenderer ?? '';
    ensure(/Apple/i.test(result.browser.renderer) && /Metal/i.test(result.browser.renderer)
      && !/swiftshader|software|d3d11/i.test(result.browser.renderer), 'actual Apple Metal GPU required');
    for (const tier of [3, 1]) {
      for (const mode of modes) {
        variant = mode; captureArm = `t${tier}-${mode}`;
        const run = { tier, mode, arm: captureArm, errors: [], views: [], startedAt: new Date().toISOString() }; result.runs.push(run);
        const context = await browser.newContext({ viewport: result.viewport, deviceScaleFactor: 1, serviceWorkers: 'block', reducedMotion: 'reduce' });
        try {
          await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort('blockedbyclient'));
          await context.addInitScript(({ seed, now }) => { let state = seed >>> 0; Math.random = () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; }; Date.now = () => now; }, { seed: result.seed, now });
          const page = await context.newPage(); page.setDefaultTimeout(30000);
          page.on('pageerror', error => run.errors.push({ kind: 'pageerror', message: clean(error.message) }));
          page.on('console', message => { if (message.type() === 'error') run.errors.push({ kind: 'console', message: clean(message.text()) }); });
          const url = origin + `/index.html?qa=1&qaTier=${tier}&time=10&timefreeze=1&weather=clear&v2=1&server=off&perfstatic=1` + (mode === 'candidate-on' ? '&npcm=1' : '');
          run.url = url;
          console.log(JSON.stringify({ stage: 'boot', tier, mode }));
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
          await page.waitForFunction(() => !!globalThis.__hp?.teleport, null, { timeout: 300000 });
          await page.evaluate(async () => {
            const { on } = await import('/js/gamehooks.js'); globalThis.__npcmIdentity = {};
            // NPC80 consumes the frame dt directly; use a zero simulation step in
            // both arms while keeping the real monotonic clock for content work.
            const { Timer } = await import('/lib/three.module.js'); Timer.prototype.getDelta = () => 0;
            on('frame', (_dt, _time, ctx) => { if (ctx?.scene === __hp.scene) { __npcmIdentity.ctx = ctx; __npcmIdentity.frames = (__npcmIdentity.frames ?? 0) + 1; } });
            __npcmIdentity.transitSnapshot = () => {
              const bus = __hp.scene.getObjectByName('v2transit-bus-far'); if (!bus?.isInstancedMesh) return [];
              if (!bus.geometry.boundingBox) bus.geometry.computeBoundingBox();
              const box = bus.geometry.boundingBox, rows = [];
              for (let i = 0; i < bus.count; i++) {
                const local = bus.matrixWorld.clone(); bus.getMatrixAt(i, local);
                const world = bus.matrixWorld.clone().multiply(local), points = [];
                for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
                  const p = __hp.camera.position.clone().set(x, y, z).applyMatrix4(world).project(__hp.camera);
                  points.push({ x: (p.x + 1) * innerWidth / 2, y: (1 - p.y) * innerHeight / 2 });
                }
                rows.push({ name: bus.name, instance: i, matrix: local.toArray(), position: __hp.camera.position.clone().setFromMatrixPosition(world).toArray(),
                  bounds: { left: Math.min(...points.map(p => p.x)), top: Math.min(...points.map(p => p.y)),
                    right: Math.max(...points.map(p => p.x)), bottom: Math.max(...points.map(p => p.y)) } });
              }
              return rows;
            };
          });
          const appearance = page.locator('#appearanceChoice [data-gender="male"]'); if (await appearance.count()) await appearance.click();
          await page.locator('#startBtn').click({ timeout: 300000 });
          await page.waitForFunction(() => document.getElementById('titleScreen')?.classList.contains('hidden') && !!__npcmIdentity.ctx, null, { timeout: 180000 });
          const originStart = page.locator('.v2-origin [data-origin-focus="start"]');
          await originStart.waitFor({ state: 'attached', timeout: 60000 }); await originStart.dispatchEvent('click');
          await page.waitForFunction(() => !document.querySelector('.v2-origin-layer'), null, { timeout: 30000 });
          await page.locator('#v2-story-scene:not([hidden])').waitFor({ state: 'attached', timeout: 30000 });
          await page.locator('#v2-story-scene > button').first().dispatchEvent('click');
          await page.waitForFunction(() => __npcmIdentity.ctx.npc80?.snapshot().status === 'ready', null, { timeout: 120000 });
          run.identity = await page.evaluate(() => { __hp.pinQuality(true); return { tier: __hp.tier, gpu: __hp.gpu }; });
          ensure(run.identity.tier === tier && /Apple/i.test(run.identity.gpu) && !/swiftshader|software|d3d11/i.test(run.identity.gpu), 'logged __hp tier/GPU required');
          for (const view of views) {
            await page.evaluate(view => {
              const hp = __hp; delete hp._aerialCam; hp.teleport(view.x - 3, view.z + 3, 0, .1, 12);
              hp.camera.position.set(view.x + 6, hp.world.groundHeight(view.x, view.z) + 3, view.z + 8);
              hp.camera.lookAt(view.x, hp.world.groundHeight(view.x, view.z) + 1.1, view.z); hp._aerialCam = hp.camera;
              __npcmIdentity.viewStart = __npcmIdentity.frames;
            }, view);
            await page.waitForTimeout(20000);
            await page.waitForFunction(minimum => __npcmIdentity.frames - __npcmIdentity.viewStart >= minimum, result.minimumSettleFrames, { timeout: 180000 });
            const state = await page.evaluate(id => {
              const hp = __hp, npcs = __npcmIdentity.ctx.npcs, inView = npcs.filter(slot => {
                if (!slot.npc80Record || !slot.rig.group.visible) return false;
                const position = slot.rig.group.position.clone(); position.y += 1; position.project(hp.camera);
                return Math.abs(position.x) <= 1 && Math.abs(position.y) <= 1 && Math.abs(position.z) <= 1;
              }).map(slot => slot.npc80Record.id);
              return { target: id, inView, settledFrames: __npcmIdentity.frames - __npcmIdentity.viewStart, npc80: __npcmIdentity.ctx.npc80.snapshot().stats, npcm: hp.npcm?.stats() ?? null,
                calls: hp.renderer.info.render.calls, triangles: hp.renderer.info.render.triangles, tier: hp.tier, gpu: hp.gpu,
                transitBuses: __npcmIdentity.transitSnapshot(),
                audioSubtitle: (() => { const node = document.getElementById('audioSubtitle'); return node ? {
                  text: node.textContent, hidden: node.hidden, bounds: node.getBoundingClientRect().toJSON(),
                } : null; })(),
                needs: [...document.querySelectorAll('.v2-need-ring')].map(node => ({ label: node.getAttribute('aria-label'),
                  fraction: getComputedStyle(node).getPropertyValue('--need-fraction').trim(), value: node.getAttribute('aria-valuenow'),
                  bounds: node.getBoundingClientRect().toJSON(), visible: node.checkVisibility() })) };
            }, view.id);
            ensure(state.inView.includes(view.id), mode + ': named target absent from ' + view.name);
            if (mode === 'candidate-on') ensure(state.npcm?.status === 'no-assets' && state.npcm.bound === 0
              && Object.values(state.npcm.fallback).reduce((a, b) => a + b, 0) === state.npc80.visible, 'all missing assets must fall back');
            const filename = `t${tier}-${mode}-${view.name}.png`;
            await page.screenshot({ path: path.join(out, filename), animations: 'disabled' });
            run.views.push({ name: view.name, file: filename, sha256: hash(fs.readFileSync(path.join(out, filename))), state });
            if (diagnoseMotion) {
              await page.waitForTimeout(5000);
              const later = filename.replace('.png', '-later.png');
              await page.screenshot({ path: path.join(out, later), animations: 'disabled' });
              run.views.at(-1).motion = { file: later, elapsedMs: 5000,
                transitBuses: await page.evaluate(() => __npcmIdentity.transitSnapshot()),
                ...pixelDifference(fs.readFileSync(path.join(out, filename)), fs.readFileSync(path.join(out, later))),
                needs: await page.locator('.v2-need-ring').evaluateAll(nodes => nodes.map(node => ({ label: node.getAttribute('aria-label'),
                  fraction: getComputedStyle(node).getPropertyValue('--need-fraction').trim(), value: node.getAttribute('aria-valuenow') }))) };
            }
            save('result.json', result); console.log(JSON.stringify({ stage: 'captured', tier, mode, view: view.name, inView: state.inView, npcm: state.npcm }));
          }
          ensure(run.errors.length === 0, captureArm + ' console/page errors');
        } catch (error) { run.failure = clean(error.message); throw error; }
        finally { await context.close(); save('result.json', result); }
      }
      for (const view of views) {
        const load = mode => { const file = `t${tier}-${mode}-${view.name}.png`; return { file, png: fs.readFileSync(path.join(out, file)) }; };
        const baselines = modes.filter(mode => mode.startsWith('base-')).map(load);
        result.rows.push({ tier, view: view.name, ...(diagnoseMotion ? measureBaseNoise(baselines) : compareIdentityCaptures(
          baselines, modes.filter(mode => mode.startsWith('candidate-off-')).map(load))) });
        save('result.json', result);
      }
    }
    for (const file of Object.keys(captureClocks)) {
      const clockSources = result.runs.map(run => result.visualClockSources[run.arm]?.[file]);
      ensure(clockSources.length === modes.length * 2 && clockSources.every(Boolean)
        && new Set(clockSources.map(row => row.inputSha256)).size === 1
        && new Set(clockSources.map(row => row.servedSha256)).size === 1, 'identical capture-clock fixture in every arm: ' + file);
    }
    ensure(result.serverErrors.length === 0, 'identity server errors');
    if (!diagnoseMotion) {
      variant = 'candidate-off-01'; captureArm = 'proxy';
      const context = await browser.newContext({ viewport: { width: 128, height: 128 }, serviceWorkers: 'block' });
      try {
        await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort('blockedbyclient'));
        const page = await context.newPage(), errors = [];
        page.on('pageerror', error => errors.push(clean(error.message))); page.on('console', message => { if (message.type() === 'error') errors.push(clean(message.text())); });
        await page.goto(origin + '/__npcm_proxy.html?qa=1&npcm=1'); result.proxy = await bounded(proxyProbe(page), 120000, 'real proxy render'); result.proxy.errors = errors;
        ensure(result.proxy.proxy.calls === 1 && result.proxy.proxy.triangles === 4 && result.proxy.colouredPixels > 0
          && result.proxy.near.calls === 1 && result.proxy.near.triangles === 1370 && result.proxy.refs === 0 && errors.length === 0, 'real four-triangle proxy / L1 return required');
      } finally { await context.close(); }
      ensure(result.rows.every(row => row.pass), 'candidate flag-off exceeds measured BASE noise');
      result.pass = true;
    } else { result.pass = null; result.diagnosticComplete = true; }
  } catch (error) { result.pass = false; result.errors.push(clean(error.stack ?? error)); }
  finally {
    await browser?.close().catch(error => result.errors.push(clean(error.message)));
    if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
    release?.(); result.closed = true; result.finishedAt = new Date().toISOString();
    process.removeListener('SIGTERM', onSignal); process.removeListener('SIGINT', onSignal);
    save('requests.json', requests); save('result.json', result);
  }
  console.log(JSON.stringify({ pass: result.pass, rows: result.rows.map(({ tier, view, noise, candidate, pass }) => ({ tier, view, noise, candidate, pass })),
    errors: result.errors, closed: result.closed }));
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), get = name => args[args.indexOf(name) + 1];
  runIdentity({ base: get('--base'), out: get('--out'), assets: args.includes('--assets') ? get('--assets') : undefined,
    diagnoseMotion: args.includes('--diagnose-motion') }).then(result => { process.exitCode = result.pass || result.diagnosticComplete ? 0 : 1; }, error => { console.error(clean(error.stack)); process.exitCode = 1; });
}
