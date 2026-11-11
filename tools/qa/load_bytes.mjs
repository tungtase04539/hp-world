#!/usr/bin/env node
// NX138: CPU-only cold transfer accounting. Importing this module starts nothing.
import { pathToFileURL } from 'node:url';

export const TRANSFER = 'uncompressed loopback bytes, not production brotli';
export const PROFILES = Object.freeze({ T1: 1, T2M: 2, T3: 3 });
export const BYTE_TYPES = Object.freeze(['JS', 'GLB', 'image', 'audio', 'font', 'JSON', 'CSS-HTML', 'other']);
const provenance = new Set(['sourceSha', 'captureId', 'timestamp']);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
function canonical(value, omitProvenance = false) {
  if (Array.isArray(value)) return value.map(item => canonical(item, omitProvenance));
  if (!object(value)) return value;
  return Object.fromEntries(Object.keys(value).sort().filter(key => !omitProvenance || !provenance.has(key))
    .map(key => [key, canonical(value[key], omitProvenance)]));
}

/** Pure verdict; the 5% default is an engineering margin, not an owner budget. */
export function checkLoadBytes(measurement, baseline, margin = 0.05) {
  const reasons = [];
  if (typeof margin !== 'number' || !Number.isFinite(margin) || margin < 0) reasons.push('margin must be finite and nonnegative');
  const measured = measurement?.profiles ?? measurement;
  const reference = baseline?.profiles ?? baseline;
  for (const profile of Object.keys(PROFILES)) {
    const actual = measured?.[profile]?.bytes, expected = reference?.[profile]?.bytes;
    const valid = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
    if (!valid(actual)) reasons.push(`${profile}: measurement bytes missing, nonfinite or negative`);
    if (!valid(expected)) reasons.push(`${profile}: baseline bytes missing, nonfinite or negative`);
    if (valid(actual) && valid(expected) && Number.isFinite(margin) && margin >= 0 && actual > expected + expected * margin)
      reasons.push(`${profile}: ${actual} bytes exceeds ${expected} + ${margin * 100}%`);
  }
  if (Object.hasOwn(measurement ?? {}, 'meta') && Object.hasOwn(baseline ?? {}, 'meta')) {
    if (!object(measurement.meta) || !object(baseline.meta)) reasons.push('capture metadata must be objects');
    else if (JSON.stringify(canonical(measurement.meta, true)) !== JSON.stringify(canonical(baseline.meta, true)))
      reasons.push('capture metadata differs (configuration, assets pin, browser or transfer definition)');
  }
  return { ok: reasons.length === 0, reasons };
}

function pathOf(url) { try { return new URL(url).pathname; } catch { return ''; } }
function byteType(row) {
  const pathname = pathOf(row.url).toLowerCase(), mime = (row.mimeType || '').toLowerCase();
  if (/\.(?:m?js)$/.test(pathname) || /javascript|ecmascript/.test(mime)) return 'JS';
  if (/\.glb(?:\.part\d+)?$/.test(pathname) || /model\/gltf-binary/.test(mime)) return 'GLB';
  if (/\.(?:png|jpe?g|webp|gif|avif|svg|ico|ktx2|basis)$/.test(pathname) || mime.startsWith('image/')) return 'image';
  if (/\.(?:mp3|ogg|opus|wav|m4a|aac|flac|webm)$/.test(pathname) || mime.startsWith('audio/')) return 'audio';
  if (/\.(?:woff2?|ttf|otf|eot)$/.test(pathname) || /font/.test(mime)) return 'font';
  if (/\.json$/.test(pathname) || /json/.test(mime)) return 'JSON';
  if (/\.(?:css|html?)$/.test(pathname) || /text\/(?:css|html)/.test(mime)) return 'CSS-HTML';
  return 'other';
}

/**
 * Pure replay of the same CDP journal used by --capture. Only dataReceived's
 * encodedDataLength at/before the marker timestamp contributes to bytes.
 * CDP request IDs are browser-wide; identical delivery through two sessions is
 * deduplicated. Redirects reuse an ID but get distinct sequential hop identities.
 */
export function accountLoadBytes(events) {
  const reasons = [], seen = new Set(), current = new Map(), hops = [], markers = [];
  let duplicates = 0;
  const fail = reason => { if (!reasons.includes(reason)) reasons.push(reason); };
  const finite = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  if (!Array.isArray(events)) return { ok: false, reasons: ['missing CDP accounting journal'] };
  const response = (row, value, timestamp, redirect = false) => {
    row.status = value.status; row.mimeType = value.mimeType || ''; row.responseAt = timestamp;
    row.fromDiskCache ||= value.fromDiskCache === true;
    row.fromServiceWorker ||= value.fromServiceWorker === true;
    row.fromPrefetchCache ||= value.fromPrefetchCache === true;
    row.contentLength = Number(value.headers?.['content-length'] ?? value.headers?.['Content-Length'] ?? NaN);
    row.responseEncodedDataLength = finite(value.encodedDataLength) ? value.encodedDataLength : null;
    if (redirect) { row.redirect = true; row.finishedAt = timestamp; }
  };
  for (const event of events) {
    const { method, params: p = {} } = event;
    if (!method?.startsWith('Network.')) continue;
    const identity = JSON.stringify([method, canonical(p)]);
    if (seen.has(identity)) { duplicates++; continue; }
    seen.add(identity);
    const id = p.requestId;
    if (typeof id !== 'string') { fail(`${method}: missing request ID`); continue; }
    let row = current.get(id);
    if (method === 'Network.requestWillBeSent') {
      if (!finite(p.timestamp) || typeof p.request?.url !== 'string') { fail(`${id}: invalid request timestamp/URL`); continue; }
      if (row && !p.redirectResponse) fail(`${id}: request ID reused without a redirect`);
      if (p.redirectResponse) {
        if (!row) fail(`${id}: redirect lacks its preceding hop`);
        else response(row, p.redirectResponse, p.timestamp, true);
      }
      const hop = row ? row.hop + 1 : 0;
      const wire = /^https?:\/\//.test(p.request.url);
      row = { id: `${id}#${hop}`, requestId: id, hop, session: event.session ?? 'page', url: p.request.url, wire,
        transferUnavailable: wire ? null : { value: null, reason: 'local blob/data resource; no loopback wire transfer (body already counted in its parent fetch)' },
        startedAt: p.timestamp, wallTime: p.wallTime ?? null, resourceType: p.type ?? null,
        chunks: [], fromDiskCache: false, fromServiceWorker: false, fromPrefetchCache: false, servedFromCache: false };
      current.set(id, row); hops.push(row);
      if (pathOf(row.url) === '/__nyd_cutoff') markers.push(row);
      continue;
    }
    if (!row) { fail(`${method}: orphan accounting for ${id}`); continue; }
    if (method === 'Network.dataReceived') {
      if (!finite(p.timestamp) || !finite(p.encodedDataLength) || !finite(p.dataLength)) fail(`${row.id}: invalid dataReceived accounting`);
      else row.chunks.push({ timestamp: p.timestamp, encodedDataLength: p.encodedDataLength, dataLength: p.dataLength });
    } else if (method === 'Network.responseReceived') {
      if (!finite(p.timestamp) || !object(p.response)) fail(`${row.id}: missing response accounting`);
      else response(row, p.response, p.timestamp);
    } else if (method === 'Network.requestServedFromCache') row.servedFromCache = true;
    else if (method === 'Network.loadingFinished') {
      if (!finite(p.timestamp) || (row.wire && !finite(p.encodedDataLength))) fail(`${row.id}: invalid loadingFinished accounting`);
      row.finishedAt = p.timestamp; row.loadingFinishedEncodedDataLength = finite(p.encodedDataLength) ? p.encodedDataLength : null;
    } else if (method === 'Network.loadingFailed') {
      row.failedAt = p.timestamp; row.failure = p.errorText || 'request failed';
    }
  }
  if (markers.length !== 1) fail(`expected one cutoff marker, found ${markers.length}`);
  const cutoff = markers[0]?.startedAt;
  if (!finite(cutoff)) fail('missing CDP cutoff timestamp');
  if (markers[0]?.status !== 204) fail('cutoff marker must return 204');
  const byType = Object.fromEntries(BYTE_TYPES.map(type => [type, 0]));
  let bytes = 0, responseTotal = 0, loadingFinishedTotal = 0, allDataTotal = 0, postCutoffBytes = 0, excludedMarkerBytes = 0;
  const inventory = hops.map(row => {
    const marker = pathOf(row.url) === '/__nyd_cutoff';
    const eligible = finite(cutoff) && row.startedAt <= cutoff && !marker && row.wire;
    const received = row.chunks.reduce((sum, chunk) => sum + chunk.encodedDataLength, 0);
    const counted = eligible ? row.chunks.filter(chunk => chunk.timestamp <= cutoff).reduce((sum, chunk) => sum + chunk.encodedDataLength, 0) : 0;
    const decoded = row.chunks.reduce((sum, chunk) => sum + chunk.dataLength, 0);
    if (row.fromDiskCache || row.fromServiceWorker || row.fromPrefetchCache || row.servedFromCache || row.status === 304) fail(`${row.id}: cached/service-worker response`);
    if (row.status >= 400) fail(`${row.id}: HTTP ${row.status} ${pathOf(row.url)}`);
    if (row.failure) fail(`${row.id}: ${row.failure} ${pathOf(row.url)}`);
    if (row.wire && !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(row.url).hostname)) fail(`${row.id}: non-loopback request`);
    if (eligible) {
      if (row.finishedAt <= cutoff && row.status === undefined) fail(`${row.id}: finished request lacks response accounting`);
      if (row.finishedAt <= cutoff && !row.redirect && (row.contentLength > 0 || decoded > 0) && received === 0)
        fail(`${row.id}: missing encoded body accounting`);
      if (row.finishedAt <= cutoff && row.status !== 204 && !row.redirect && !row.chunks.length && row.loadingFinishedEncodedDataLength > row.responseEncodedDataLength)
        fail(`${row.id}: completion has unaccounted bytes`);
      if (finite(row.responseEncodedDataLength)) responseTotal += row.responseEncodedDataLength;
      if (finite(row.loadingFinishedEncodedDataLength)) loadingFinishedTotal += row.loadingFinishedEncodedDataLength;
    }
    const type = byteType(row); byType[type] += counted; bytes += counted;
    if (marker) excludedMarkerBytes += received;
    else if (row.wire) { allDataTotal += received; postCutoffBytes += received - counted; }
    return { ...row, type, eligible, marker, bytes: counted, dataReceivedTotal: received, decodedDataTotal: decoded,
      postCutoffBytes: marker || !row.wire ? 0 : received - counted,
      completionMinusData: finite(row.loadingFinishedEncodedDataLength) ? row.loadingFinishedEncodedDataLength - received : null,
      partialAtCutoff: eligible && !(row.finishedAt <= cutoff), chunkCount: row.chunks.length, chunks: row.chunks };
  });
  if (!inventory.some(row => row.eligible)) fail('no accounted requests before cutoff');
  if (Object.values(byType).reduce((sum, value) => sum + value, 0) !== bytes) fail('type sum does not reconcile');
  return { ok: reasons.length === 0, reasons, transfer: TRANSFER, cutoff, bytes, byType, duplicates,
    reconciliation: { responseEncodedTotal: responseTotal, loadingFinishedEncodedTotal: loadingFinishedTotal,
      dataReceivedTotal: allDataTotal, postCutoffBytes, excludedMarkerBytes,
      note: 'Response/header and completion totals are diagnostics only; never added to dataReceived bytes.' }, inventory };
}

async function main() {
  const fs = await import('node:fs/promises'), sync = await import('node:fs'), path = await import('node:path');
  const { fileURLToPath } = await import('node:url'), { createHash, randomUUID } = await import('node:crypto');
  const { spawn, execFileSync } = await import('node:child_process'), { once } = await import('node:events');
  const argv = process.argv.slice(2), options = new Map();
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!['--capture', '--check', '--baseline', '--measurement', '--out', '--asset-cache', '--margin', '--help'].includes(key)) throw Error(`unknown option ${key}`);
    if (['--capture', '--check', '--help'].includes(key)) options.set(key, true);
    else { if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw Error(`missing value for ${key}`); options.set(key, argv[++i]); }
  }
  if (options.has('--help')) {
    console.log('load_bytes.mjs --capture --baseline FILE --out EXTERNAL_DIR [--asset-cache DIR]\nload_bytes.mjs --check --measurement FILE --baseline FILE [--margin 0.05]'); return;
  }
  if (options.has('--capture') === options.has('--check')) throw Error('choose exactly one of --capture or --check');
  const baselinePath = path.resolve(options.get('--baseline') || 'tools/qa/load_bytes_baseline.json');
  const readJSON = async filename => JSON.parse(await fs.readFile(filename, 'utf8'));
  if (options.has('--check')) {
    // Without --measurement the baseline is checked against itself: validates the table (null/invalid bytes fail closed).
    const baseline = await readJSON(baselinePath);
    const verdict = checkLoadBytes(options.has('--measurement') ? await readJSON(options.get('--measurement')) : baseline, baseline, options.has('--margin') ? Number(options.get('--margin')) : 0.05);
    console.log(JSON.stringify(verdict)); if (!verdict.ok) process.exitCode = 1; return;
  }
  if (options.has('--margin')) throw Error('--capture uses the fixed plan engineering margin of 0.05');
  const root = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
  const out = path.resolve(options.get('--out') || '');
  const inside = (parent, filename) => filename === parent || filename.startsWith(parent + path.sep);
  if (!options.has('--out') || inside(root, out)) throw Error('--out must be outside the checkout');
  await fs.mkdir(out, { recursive: true });
  if (sync.existsSync(baselinePath)) throw Error('baseline already exists; refusing to overwrite it');
  const json = (filename, value) => fs.writeFile(filename, JSON.stringify(value, null, 2) + '\n');
  const hash = value => createHash('sha256').update(value).digest('hex');
  const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', timeout: 30000, maxBuffer: 16 * 1024 * 1024 }).trim();
  const sourceSha = git(['rev-parse', 'HEAD']);
  // Serving modified runtime files would make sourceSha misleading. New QA files
  // and the report are outside the game input paths and are allowed.
  const runtimePaths = ['index.html', 'sw.js', 'js', 'css', 'server', 'lib', 'content', 'assets', 'assets_lite', 'packages'];
  if (git(['diff', '--name-only', sourceSha, '--', ...runtimePaths])) throw Error('game inputs differ from sourceSha');
  const assetSource = git(['show', `${sourceSha}:js/assets.js`]);
  const pins = [...assetSource.matchAll(/^export const ASSETS_SHA\s*=\s*['"]([0-9a-f]{40})['"]/gm)];
  if (pins.length !== 1) throw Error('dispatch source must have one assets pin');
  const assetsSha = pins[0][1]; git(['cat-file', '-e', `${assetsSha}^{commit}`]);
  let storageRef = null;
  for (const ref of ['refs/heads/assets-storage', 'refs/remotes/origin/assets-storage']) {
    try { git(['merge-base', '--is-ancestor', assetsSha, ref]); storageRef = ref; break; } catch { /* try existing second ref, never fetch */ }
  }
  if (!storageRef) throw Error('pinned assets commit is not in local assets-storage history');
  const totalDeadline = Date.now() + 5300 * 1000;
  const assetDeadline = Date.now() + 900 * 1000;
  const cacheParent = path.resolve(options.get('--asset-cache') || path.join(root, '../../asset-cache'));
  if (inside(root, cacheParent) || inside(out, cacheParent)) throw Error('asset cache must be external to checkout and evidence');
  await fs.mkdir(cacheParent, { recursive: true });
  const cache = path.join(cacheParent, assetsSha), lock = path.join(cacheParent, `.${assetsSha}.publish-lock`);
  const complete = async () => {
    try { return (await fs.readFile(path.join(cache, '.complete'), 'utf8')).trim() === assetsSha
      && (await fs.stat(path.join(cache, 'assets'))).isDirectory() && (await fs.stat(path.join(cache, 'assets_lite'))).isDirectory(); } catch { return false; }
  };
  let ownsLock = false, temporary = null, reusedCache = false;
  const nap = ms => new Promise(resolve => setTimeout(resolve, ms));
  const childDone = (child, deadline) => new Promise((resolve, reject) => {
    let stderr = '';
    child.stderr?.on('data', chunk => { if (stderr.length < 16000) stderr += chunk.toString().slice(0, 16000 - stderr.length); });
    const timer = setTimeout(() => { child.kill('SIGKILL'); reject(Error('setup child deadline exceeded')); }, Math.max(1, deadline - Date.now()));
    child.once('error', error => { clearTimeout(timer); reject(error); });
    child.once('close', code => { clearTimeout(timer); code === 0 ? resolve() : reject(Error(`setup child exit ${code}: ${stderr}`)); });
  });
  try {
    while (!ownsLock) {
      if (Date.now() >= assetDeadline) throw Error('asset publication deadline exceeded');
      try { await fs.mkdir(lock); ownsLock = true; } catch (error) { if (error.code !== 'EEXIST') throw error; else await nap(500); }
    }
    reusedCache = await complete();
    if (!reusedCache) {
      if (sync.existsSync(cache)) throw Error('incomplete asset cache exists; refusing to reuse/publish over it');
      temporary = path.join(cacheParent, `.${assetsSha}.tmp-${process.pid}-${randomUUID()}`);
      await fs.mkdir(temporary);
      const archive = spawn('git', ['archive', '--format=tar', assetsSha, '--', 'assets/', 'assets_lite/'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
      const extract = spawn('tar', ['-xf', '-', '-C', temporary], { cwd: root, stdio: ['pipe', 'ignore', 'pipe'] });
      archive.stdout.on('error', () => {}); extract.stdin.on('error', () => {}); archive.stdout.pipe(extract.stdin);
      try { await Promise.all([childDone(archive, assetDeadline), childDone(extract, assetDeadline)]); }
      catch (error) { archive.kill('SIGKILL'); extract.kill('SIGKILL'); throw error; }
      for (const directory of ['assets', 'assets_lite']) if (!(await fs.stat(path.join(temporary, directory))).isDirectory()) throw Error(`archive missing ${directory}`);
      await fs.writeFile(path.join(temporary, '.complete'), assetsSha + '\n', { flag: 'wx' });
      await fs.rename(temporary, cache); temporary = null;
    }
  } finally {
    if (temporary) await fs.rm(temporary, { recursive: true, force: true });
    if (ownsLock) await fs.rmdir(lock);
  }
  await fs.writeFile(path.join(out, 'asset-inventory.txt'), git(['ls-tree', '-r', '-l', assetsSha, '--', 'assets/', 'assets_lite/']) + '\n');
  const { default: os } = await import('node:os');
  const machine = { platform: os.platform(), release: os.release(), arch: os.arch(), cpu: os.cpus()[0]?.model ?? null, node: process.version };
  const chromePath = process.env.CHROME_PATH;
  if (process.platform === 'darwin' && !chromePath) throw Error('CHROME_PATH is required on darwin');
  const { PW_URL } = await import('./pw.mjs');
  const { chromium } = await import(path.isAbsolute(PW_URL) ? pathToFileURL(PW_URL).href : PW_URL);
  const flags = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-networking',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'];
  const routeFor = (profile, tier) => `/index.html?qa=1&gfx2=core&qaTier=${tier}&qaProfile=${profile}&v2=1&server=off&time=10:00&timefreeze=1&weather=clear`;
  const networkOptions = { maxTotalBufferSize: 32 * 1024 * 1024, maxResourceBufferSize: 8 * 1024 * 1024, enableDurableMessages: true };
  const config = { viewport: { width: 1280, height: 720 }, dpr: 1, locale: 'en-US', timezoneId: 'UTC', seed: 314159,
    isMobile: false, hasTouch: false, storage: 'fresh empty BrowserContext per capture', serviceWorkers: 'block', cacheDisabled: true,
    flags, networkOptions, weather: 'clear', time: '10:00', timefreeze: true, server: 'off', gfx2: 'core', v2: true,
    routes: Object.fromEntries(Object.entries(PROFILES).map(([profile, tier]) => [profile, routeFor(profile, tier)])),
    accounting: 'Network.dataReceived.encodedDataLength timestamp <= Network.requestWillBeSent(/__nyd_cutoff).timestamp',
    cutoff: 'title hidden + world-start observed + enabled v2 ready via frame context, then first subsequent frame',
    networkPolicy: 'loopback DNS guard; native requests without Fetch interception; non-loopback traffic fails accounting' };
  const configId = hash(JSON.stringify(canonical(config)));
  const { createServer } = await import('node:http');
  const access = sync.createWriteStream(path.join(out, 'server-access.ndjson'), { flags: 'wx' });
  const accessErrors = [], notFound = [], served = new Map(); let activeCapture = null;
  access.on('error', error => accessErrors.push(error.message));
  const mime = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm',
    '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.gif': 'image/gif',
    '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
    '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.css': 'text/css', '.html': 'text/html' };
  const containedFile = async (parent, relative) => {
    const filename = path.resolve(parent, relative);
    if (!inside(parent, filename)) return null;
    try { const real = await fs.realpath(filename); if (!inside(parent, real)) return null;
      const stat = await fs.stat(real); return stat.isFile() ? { filename: real, size: stat.size } : null;
    } catch (error) { if (['ENOENT', 'ENOTDIR'].includes(error.code)) return null; throw error; }
  };
  const server = createServer(async (request, response) => {
    let pathname = '', status = 500, source = null;
    const captureId = activeCapture, timestamp = new Date().toISOString();
    const log = () => {
      const row = { timestamp, finished: new Date().toISOString(), captureId, path: pathname, status, source };
      access.write(JSON.stringify(row) + '\n'); if (status === 404) notFound.push(row);
    };
    response.once('close', log);
    try {
      pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
      response.setHeader('Cache-Control', 'no-store'); response.setHeader('X-Content-Type-Options', 'nosniff');
      if (!['GET', 'HEAD'].includes(request.method)) { status = 405; response.writeHead(status).end(); return; }
      if (pathname === '/__nyd_cutoff') { status = 204; response.writeHead(status).end(); return; }
      const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
      // No dotfiles, repository metadata, traversal or paths outside public game inputs.
      if (relative.split(/[\\/]/).some(part => part === '..' || part.startsWith('.')) || relative.includes('\\')) { status = 403; response.writeHead(status).end(); return; }
      let file = await containedFile(root, relative); source = file ? 'worktree' : null;
      if (!file && /^(?:assets|assets_lite)\//.test(relative)) { file = await containedFile(cache, relative); if (file) source = 'pinned-assets'; }
      if (!file) { status = 404; response.writeHead(status).end(); return; }
      const type = mime[path.extname(relative).toLowerCase()] || (/\.glb\.part\d+$/.test(relative) ? 'model/gltf-binary' : 'application/octet-stream');
      status = 200; served.set(relative, { path: relative, source, bytes: file.size });
      response.writeHead(status, { 'Content-Type': type, 'Content-Length': file.size });
      if (request.method === 'HEAD') response.end();
      else { const stream = sync.createReadStream(file.filename); stream.on('error', () => response.destroy()); response.on('close', () => stream.destroy()); stream.pipe(response); }
    } catch { status = 500; if (!response.headersSent) response.writeHead(status); response.end(); }
  });
  server.requestTimeout = 120000; server.headersTimeout = 30000; server.timeout = 120000;
  let browser, interrupted = false;
  const stop = () => { interrupted = true; browser?.close().catch(() => {}); server.closeAllConnections(); server.close(); };
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
  const toolSha256 = hash(await fs.readFile(fileURLToPath(import.meta.url)));
  const result = { schema: 'NYD_LOAD_BYTES_V1', sourceSha, toolSha256, assetsSha, transfer: TRANSFER, config, configId, machine, captures: [] };
  try {
    server.listen(0, '127.0.0.1'); await once(server, 'listening');
    const origin = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ executablePath: chromePath, headless: true, args: flags, timeout: 60000 });
    const browserInfo = { name: 'Chromium', version: browser.version(), executablePath: chromePath ?? null, mode: 'CPU SwiftShader' };
    const meta = { assetsSha, transfer: TRANSFER, browser: browserInfo, config, configId };
    Object.assign(result, { browser: browserInfo, meta, origin });
    await json(path.join(out, 'setup.json'), { ...result, storageRef, cache, reusedCache, browserLifetimes: 1, gpuLease: false,
      limits: 'CPU software rendering; elapsed boot observations are not production timing, phone measurements or GPU/FPS claims.' });
    const safeEvent = (method, params) => {
      const p = { ...params };
      const headers = value => Object.fromEntries(Object.entries(value || {}).filter(([key]) => /^(content-type|content-length|content-encoding|cache-control)$/i.test(key)));
      if (p.request) { const { headers: omittedHeaders, postData, postDataEntries, ...request } = p.request; p.request = request; }
      if (p.response) { const { headers: h, requestHeaders, requestHeadersText, headersText, securityDetails, ...response } = p.response; p.response = { ...response, headers: headers(h) }; }
      if (p.redirectResponse) { const { headers: h, requestHeaders, requestHeadersText, headersText, securityDetails, ...response } = p.redirectResponse; p.redirectResponse = { ...response, headers: headers(h) }; }
      return { method, params: p };
    };
    async function capture(phase, profile, tier) {
      if (interrupted || Date.now() >= totalDeadline) throw Error('capture job deadline/interruption');
      const captureId = `${phase}-${profile}-${randomUUID()}`, directory = path.join(out, captureId);
      await fs.mkdir(directory); activeCapture = captureId;
      console.log(`CAPTURE ${captureId} ${sourceSha}`);
      const context = await browser.newContext({ viewport: config.viewport, deviceScaleFactor: config.dpr, locale: config.locale,
        timezoneId: config.timezoneId, isMobile: false, hasTouch: false, serviceWorkers: 'block' });
      context.setDefaultTimeout(120000); context.setDefaultNavigationTimeout(120000);
      const events = [], errors = [], workerSessions = [], protocolErrors = [];
      let journalBytes = 0, accepting = true, session, page, failure = null;
      const journal = sync.createWriteStream(path.join(directory, 'cdp.ndjson'), { flags: 'wx' });
      journal.on('error', error => protocolErrors.push(error.message));
      const record = (method, params, source = 'page') => {
        if (!accepting) return;
        const event = { ...safeEvent(method, params), session: source };
        const line = JSON.stringify(event) + '\n'; journalBytes += Buffer.byteLength(line);
        if (journalBytes > 48 * 1024 * 1024 || events.length >= 180000) { protocolErrors.push('CDP journal bound exceeded'); accepting = false; return; }
        events.push(event); journal.write(line);
      };
      const methods = ['Network.requestWillBeSent', 'Network.responseReceived', 'Network.dataReceived', 'Network.loadingFinished', 'Network.loadingFailed', 'Network.requestServedFromCache'];
      const pending = new Map(); let commandId = 0;
      const childSend = (id, method, params = {}) => new Promise((resolve, reject) => {
        const callId = ++commandId, key = `${id}:${callId}`;
        const timer = setTimeout(() => { pending.delete(key); reject(Error(`worker CDP deadline: ${method}`)); }, 30000);
        pending.set(key, { resolve, reject, timer });
        session.send('Target.sendMessageToTarget', { sessionId: id, message: JSON.stringify({ id: callId, method, params }) })
          .catch(error => { clearTimeout(timer); pending.delete(key); reject(error); });
      });
      try {
        await context.addInitScript(({ seed }) => {
          if (location.origin === 'null') return;
          let state = seed >>> 0;
          Math.random = () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; };
          const probe = { trace: [], frame: 0, worldStarted: false, v2Ready: false, armed: false, cutoff: false,
            initialStorage: { local: localStorage.length, session: sessionStorage.length }, observerInstalledAt: performance.now() };
          probe.log = (event, detail = {}) => { if (probe.trace.length < 200) probe.trace.push({ event, at: performance.now(), frame: probe.frame, ...detail }); };
          probe.titleHidden = () => { const title = document.getElementById('titleScreen'); return !!title && (title.hidden || getComputedStyle(title).display === 'none'); };
          probe.arm = () => {
            if (!probe.armed && probe.worldStarted && probe.v2Ready && probe.titleHidden()) {
              probe.armed = true; probe.armedAfterFrame = probe.frame;
              probe.log('predicates-ready', { titleHidden: true, worldStarted: true, v2Ready: true });
            }
          };
          const world = () => { probe.worldStarted = true; probe.log('world-started', { titleHidden: probe.titleHidden() }); probe.arm(); };
          window.addEventListener('hp3d:world-started', world);
          probe.disposeWorld = () => window.removeEventListener('hp3d:world-started', world);
          probe.log('observer-installed'); window.__nyd = probe;
        }, { seed: config.seed });
        page = await context.newPage();
        page.on('pageerror', error => errors.push({ type: 'pageerror', message: error.message.slice(0, 2000) }));
        page.on('console', message => { if (message.type() === 'error') errors.push({ type: 'console', message: message.text().slice(0, 2000) }); });
        session = await context.newCDPSession(page);
        for (const method of methods) session.on(method, params => record(method, params));
        session.on('Target.receivedMessageFromTarget', ({ sessionId, message }) => {
          const data = JSON.parse(message);
          if (data.id) {
            const key = `${sessionId}:${data.id}`, call = pending.get(key);
            if (call) { pending.delete(key); clearTimeout(call.timer); data.error ? call.reject(Error(JSON.stringify(data.error))) : call.resolve(data.result); }
          } else if (methods.includes(data.method)) record(data.method, data.params, sessionId);
        });
        session.on('Target.attachedToTarget', ({ sessionId, targetInfo }) => {
          const worker = { sessionId, type: targetInfo.type, url: targetInfo.url, networkEnabled: false, cacheDisabled: false };
          workerSessions.push(worker);
          (async () => {
            await childSend(sessionId, 'Network.enable', networkOptions); worker.networkEnabled = true;
            await childSend(sessionId, 'Network.setCacheDisabled', { cacheDisabled: true }); worker.cacheDisabled = true;
            await childSend(sessionId, 'Runtime.runIfWaitingForDebugger');
          })().catch(error => protocolErrors.push(error.message));
        });
        await session.send('Network.enable', networkOptions);
        await session.send('Network.setCacheDisabled', { cacheDisabled: true });
        await session.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: false });
        const url = origin + routeFor(profile, tier), navigationStarted = new Date().toISOString();
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
        await page.waitForFunction(() => !!window.__hp?.gfx?.pipeline?.describe, null, { timeout: Math.min(600000, totalDeadline - Date.now()) });
        await page.evaluate(async ({ profile, tier }) => {
          const probe = window.__nyd, { on } = await import('/js/gamehooks.js'), registry = await import('/js/v2/registry.js');
          probe.expected = { profile, tier };
          const before = { tier: window.__hp.tier, gpu: window.__hp.gpu, profile: window.__hp.gfx.pipeline.describe() };
          probe.log('hook-installed', before);
          if (before.tier !== tier || before.profile.profile !== profile) throw Error('actual tier/profile pairing differs before Start');
          if (!/SwiftShader/i.test(before.gpu)) throw Error('CPU capture requires the verbatim SwiftShader renderer');
          probe.off = on('frame', (dt, time, game) => {
            probe.frame++;
            if (probe.frame <= 8) probe.log('frame', { titleHidden: probe.titleHidden(), worldStarted: probe.worldStarted, v2Ready: probe.v2Ready });
            if (!probe.contextSeen) {
              probe.contextSeen = true;
              probe.log('frame-context', { scene: game?.scene?.isScene === true, camera: game?.camera?.isCamera === true, renderer: !!game?.renderer });
              registry.whenV2Ready(game).then(client => {
                if (client?.enabled !== true || registry.getV2Enabled() !== true) throw Error('enabled v2 readiness required');
                probe.v2Ready = true; probe.log('v2-ready', { enabled: client.enabled }); probe.arm();
              }).catch(error => { probe.error = String(error); probe.log('v2-failed', { reason: String(error) }); });
            }
            probe.arm();
            if (probe.armed && !probe.cutoff && probe.frame > probe.armedAfterFrame) {
              probe.cutoff = true; probe.cutoffFrame = probe.frame;
              probe.actual = { tier: window.__hp.tier, gpu: window.__hp.gpu, profile: window.__hp.gfx.pipeline.describe(),
                viewport: { width: innerWidth, height: innerHeight }, dpr: devicePixelRatio, locale: navigator.language, userAgent: navigator.userAgent };
              probe.log('cutoff-frame', { titleHidden: probe.titleHidden(), worldStarted: probe.worldStarted, v2Ready: probe.v2Ready, actual: probe.actual });
              probe.off();
              fetch('/__nyd_cutoff', { cache: 'no-store' }).then(response => {
                probe.markerStatus = response.status; probe.markerDone = true; probe.log('marker-response', { status: response.status });
              }).catch(error => { probe.error = String(error); });
            }
          });
          for (const dialog of document.querySelectorAll('dialog.demo-dialog[open]')) dialog.close();
          const appearance = document.querySelector('#appearanceChoice [data-gender="male"]'), start = document.getElementById('startBtn');
          if (!appearance || !start) throw Error('real appearance/Start controls missing');
          probe.log('controls-before', { titleHidden: probe.titleHidden(), worldStarted: probe.worldStarted });
          appearance.click(); start.click(); probe.log('controls-clicked', { appearance: 'male', start: true });
        }, { profile, tier });
        await page.waitForFunction(() => !!window.__nyd?.markerDone || !!window.__nyd?.error, null, { timeout: Math.min(600000, totalDeadline - Date.now()) });
        const predicate = await page.evaluate(() => {
          const { trace, frame, worldStarted, v2Ready, armedAfterFrame, cutoffFrame, markerStatus, actual, initialStorage, error } = window.__nyd;
          return { trace, frame, worldStarted, v2Ready, armedAfterFrame, cutoffFrame, markerStatus, actual, initialStorage, error: error ?? null };
        });
        await json(path.join(directory, 'predicates.json'), predicate);
        await page.screenshot({ path: path.join(directory, 'after-cutoff.png'), timeout: 60000 });
        await session.send('Runtime.evaluate', { expression: '0' });
        if (predicate.error || !predicate.worldStarted || !predicate.v2Ready || predicate.markerStatus !== 204
          || predicate.cutoffFrame !== predicate.armedAfterFrame + 1 || predicate.actual?.tier !== tier || predicate.actual?.profile?.profile !== profile
          || predicate.initialStorage.local !== 0 || predicate.initialStorage.session !== 0) throw Error('playable cutoff/pairing/cold predicates failed');
        accepting = false;
        const accounting = accountLoadBytes(events);
        const server404s = notFound.filter(row => row.captureId === captureId);
        const reasons = [...accounting.reasons, ...protocolErrors, ...server404s.map(row => `server 404 ${row.path}`), ...errors.map(row => `${row.type}: ${row.message}`)];
        const measurement = { schema: 'NYD_LOAD_BYTES_V1', captureId, phase, profile, tier, sourceSha, assetsSha, transfer: TRANSFER,
          configId, meta, machine, browser: browserInfo, timestamp: navigationStarted, url, actual: predicate.actual,
          bytes: reasons.length === 0 ? accounting.bytes : null, observedEncodedBytes: accounting.bytes,
          byType: accounting.byType, ok: reasons.length === 0, reasons,
          cutoff: accounting.cutoff, predicate, workerSessions, protocolErrors, errors, server404s, journalBytes };
        await json(path.join(directory, 'accounting.json'), accounting);
        await json(path.join(directory, 'measurement.json'), measurement);
        console.log(`MEASUREMENT ${profile} ${accounting.bytes} ${JSON.stringify(predicate.actual.gpu)} ok=${measurement.ok}`);
        return measurement;
      } catch (error) {
        failure = error;
        await json(path.join(directory, 'failure.json'), { captureId, sourceSha, assetsSha, reason: String(error), errors, protocolErrors, workerSessions, accounting: accountLoadBytes(events) });
        if (page) { await page.screenshot({ path: path.join(directory, 'failure.png'), timeout: 10000 }).catch(() => {}); }
        throw error;
      } finally {
        accepting = false;
        if (page && !failure) await page.evaluate(() => { window.__nyd?.off?.(); window.__nyd?.disposeWorld?.(); }).catch(() => {});
        for (const call of pending.values()) { clearTimeout(call.timer); call.reject(Error('owned context closing')); } pending.clear();
        await session?.detach().catch(() => {}); await context.close();
        journal.end(); await once(journal, 'finish'); activeCapture = null;
      }
    }
    const baselineProfiles = {};
    for (const [profile, tier] of Object.entries(PROFILES)) {
      const row = await capture('baseline', profile, tier); result.captures.push(row);
      baselineProfiles[profile] = { bytes: row.bytes, byType: row.byType, captureId: row.captureId,
        ...(row.ok ? {} : { reason: row.reasons.join('; '), observedEncodedBytes: row.observedEncodedBytes }) };
    }
    const baseline = { schema: 'NYD_LOAD_BYTES_V1', sourceSha, assetsSha, transfer: TRANSFER, profiles: baselineProfiles,
      config, configId, browser: browserInfo, meta, timestamp: new Date().toISOString(), machine,
      accountingOK: result.captures.every(row => row.ok), toolSha256,
      margin: 0.05, marginMeaning: 'plan engineering margin, not an owner budget' };
    await fs.writeFile(baselinePath, JSON.stringify(baseline, null, 2) + '\n', { flag: 'wx' });
    const baselineSha256 = hash(await fs.readFile(baselinePath)); result.baselineSha256 = baselineSha256;
    const validation = { schema: 'NYD_LOAD_BYTES_V1', sourceSha, assetsSha, transfer: TRANSFER, meta, profiles: {} };
    for (const [profile, tier] of Object.entries(PROFILES)) {
      if (hash(await fs.readFile(baselinePath)) !== baselineSha256) throw Error('baseline changed during validation');
      const row = await capture('validation', profile, tier); result.captures.push(row);
      validation.profiles[profile] = { bytes: row.bytes, byType: row.byType, captureId: row.captureId,
        ...(row.ok ? {} : { reason: row.reasons.join('; '), observedEncodedBytes: row.observedEncodedBytes }) };
    }
    await json(path.join(out, 'validation.json'), validation);
    result.baselineUnchanged = hash(await fs.readFile(baselinePath)) === baselineSha256;
    result.verdict = checkLoadBytes(validation, baseline);
    result.ok = result.baselineUnchanged && result.verdict.ok && result.captures.every(row => row.ok) && !accessErrors.length && !notFound.length;
    if (!result.ok) process.exitCode = 1;
    console.log(`LOAD_BYTES ${JSON.stringify({ ok: result.ok, baselineUnchanged: result.baselineUnchanged, verdict: result.verdict, baselineSha256 })}`);
  } catch (error) {
    result.ok = false; result.error = String(error); process.exitCode = 1; console.error(String(error));
  } finally {
    await browser?.close().catch(() => {});
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
    access.end(); await once(access, 'finish');
    process.removeListener('SIGINT', stop); process.removeListener('SIGTERM', stop);
    await json(path.join(out, 'served-inventory.json'), [...served.values()]);
    await json(path.join(out, 'summary.json'), { ...result, server404s: notFound, accessErrors, interrupted });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(String(error)); process.exitCode = 1; });
}
