// NX138: cold transfer accounting. Importing this module never starts host work.
import { pathToFileURL } from 'node:url';

export const TRANSFER = 'uncompressed loopback bytes, not production brotli';
export const PROFILE_TIERS = Object.freeze({ T1: 1, T2M: 2, T3: 3 });
export const BYTE_TYPES = Object.freeze(['JS', 'GLB', 'image', 'audio', 'font', 'JSON', 'CSS-HTML', 'other']);
const DISPATCH_SHA = '58ad35e25933aaa0a07ae35e5ba5813775c85fd2';
const MARKER = '/__nyd_cutoff';
const volatile = new Set(['sourceSha', 'captureId', 'timestamp']);
const canonical = (value, omitted = volatile) => {
  if (Array.isArray(value)) return value.map(v => canonical(v, omitted));
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort()
    .filter(key => !omitted.has(key)).map(key => [key, canonical(value[key], omitted)]));
  return value;
};
const validBytes = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** Pure relative engineering gate; metadata is optional on either side. */
export function checkLoadBytes(measurement, baseline, margin = 0.05) {
  const reasons = [];
  if (!validBytes(margin)) reasons.push('margin must be finite and nonnegative');
  const measured = measurement?.profiles ?? measurement;
  const reference = baseline?.profiles ?? baseline;
  for (const profile of Object.keys(PROFILE_TIERS)) {
    const actual = measured?.[profile]?.bytes, prior = reference?.[profile]?.bytes;
    if (!validBytes(actual)) reasons.push(`${profile}: missing, nonfinite or negative measurement bytes`);
    if (!validBytes(prior)) reasons.push(`${profile}: missing, nonfinite or negative baseline bytes`);
    if (validBytes(actual) && validBytes(prior) && validBytes(margin) && actual > prior + prior * margin)
      reasons.push(`${profile}: ${actual} bytes exceeds ${prior} + ${margin * 100}%`);
  }
  if (measurement?.meta != null && baseline?.meta != null &&
      JSON.stringify(canonical(measurement.meta)) !== JSON.stringify(canonical(baseline.meta)))
    reasons.push('capture metadata differs (configuration/assets/browser/transfer)');
  return { ok: reasons.length === 0, reasons };
}

export function byteType(url = '', mime = '', resource = '') {
  const pathname = String(url).split(/[?#]/)[0].toLowerCase();
  if (/\.(?:m?js|wasm)$/.test(pathname) || /javascript|wasm/.test(mime) || resource === 'Script') return 'JS';
  if (/\.glb$/.test(pathname) || /model\/gltf-binary/.test(mime)) return 'GLB';
  if (/\.(?:png|jpe?g|webp|avif|gif|svg|ico|ktx2?)$/.test(pathname) || /^image\//.test(mime) || resource === 'Image') return 'image';
  if (/\.(?:ogg|opus|mp3|wav|m4a|aac|flac)$/.test(pathname) || /^audio\//.test(mime)) return 'audio';
  if (/\.(?:woff2?|ttf|otf)$/.test(pathname) || /font/.test(mime) || resource === 'Font') return 'font';
  if (/\.json$/.test(pathname) || /json/.test(mime)) return 'JSON';
  if (/\.(?:css|html?)$/.test(pathname) || /text\/(?:css|html)/.test(mime) || ['Document', 'Stylesheet'].includes(resource)) return 'CSS-HTML';
  return 'other';
}

/** The same pure predicate reducer runs in the browser and the Node fixtures. */
export function playableStep(previous = {}, event) {
  const state = { frames: 0, worldStarted: false, titleHidden: false, ready: false,
    contextSeen: false, armedFrame: null, cutoffFrame: null, error: null, ...previous };
  if (event.kind === 'world') state.worldStarted = true;
  if (event.kind === 'title') state.titleHidden = event.hidden === true;
  if (event.kind === 'ready') {
    state.ready = event.enabled === true;
    if (!state.ready) state.error = 'whenV2Ready did not resolve with enabled=true';
  }
  if (event.kind === 'rejected') state.error = event.reason || 'whenV2Ready rejected';
  if (event.kind === 'frame') {
    state.frames++;
    state.contextSeen ||= event.context === true;
    if (state.armedFrame !== null && state.frames > state.armedFrame &&
        state.worldStarted && state.titleHidden && state.ready && event.context === true && !state.error && state.cutoffFrame === null)
      state.cutoffFrame = state.frames;
  }
  if (state.armedFrame === null && state.worldStarted && state.titleHidden && state.ready && state.contextSeen && !state.error)
    state.armedFrame = state.frames;
  return state;
}

/** Retain accounting CDP fields verbatim, without headers, cookies or bodies. */
export function accountingEvent(method, params, sessionId = 'page') {
  const fields = ['requestId', 'timestamp', 'wallTime', 'type', 'dataLength', 'encodedDataLength',
    'errorText', 'canceled', 'blockedReason'];
  const p = Object.fromEntries(fields.filter(key => params[key] !== undefined).map(key => [key, params[key]]));
  if (params.request) p.request = { url: params.request.url, method: params.request.method };
  if (params.targetInfo) p.targetInfo = Object.fromEntries(['targetId', 'type', 'url'].map(key => [key, params.targetInfo[key]]));
  if (params.waitingForDebugger !== undefined) p.waitingForDebugger = params.waitingForDebugger;
  for (const key of ['response', 'redirectResponse']) if (params[key]) {
    const r = params[key];
    p[key] = Object.fromEntries(['url', 'status', 'mimeType', 'encodedDataLength', 'fromDiskCache',
      'fromServiceWorker', 'fromPrefetchCache', 'protocol'].filter(k => r[k] !== undefined).map(k => [k, r[k]]));
  }
  return { method, sessionId, params: p };
}

/**
 * Sole byte-accounting path, shared by fixtures and capture. Each redirect hop
 * has its own identity. Only dataReceived contributes to bytes; response and
 * loadingFinished counters remain separate, including their post-cutoff values.
 */
export function accountLoadEvents(events, requestedCutoff) {
  const reasons = [], seen = new Set(), current = new Map(), inventory = [];
  const loadEventStates = new Map();
  const markers = [];
  let duplicates = 0;
  const unique = [];
  for (const event of events) {
    const identity = JSON.stringify(canonical(event, new Set()));
    if (seen.has(identity)) { duplicates++; continue; }
    seen.add(identity); unique.push(event);
    if (event.method === 'Network.requestWillBeSent' && isMarker(event.params?.request?.url)) markers.push(event.params);
  }
  const cutoff = requestedCutoff ?? markers[0]?.timestamp;
  if (!validBytes(cutoff)) reasons.push('missing or invalid CDP cutoff timestamp');
  if (markers.length !== 1) reasons.push(`expected one cutoff marker, observed ${markers.length}`);
  if (markers.length === 1 && markers[0].timestamp !== cutoff) reasons.push('cutoff differs from marker requestWillBeSent timestamp');
  const captureOrigin = httpOrigin(markers[0]?.request?.url);
  if (!captureOrigin) reasons.push('cutoff marker must identify an HTTP(S) capture origin');
  const generatedRows = { data: 0, blob: 0, bytes: 0, cached: 0, fromServiceWorker: 0 };
  const byType = Object.fromEntries(BYTE_TYPES.map(type => [type, 0]));
  const totals = { dataReceived: 0, postCutoffDataReceived: 0, response: 0, responseAfterCutoff: 0,
    loadingFinished: 0, loadingFinishedAfterCutoff: 0, excludedMarker: 0 };
  function observeLoadEvent(row, method, timestamp) {
    const state = loadEventStates.get(row);
    if (state.terminal && ['Network.requestWillBeSent', 'Network.responseReceived', 'Network.dataReceived',
      'Network.loadingFinished', 'Network.loadingFailed'].includes(method))
      reasons.push(`${row.id}: ${method} after terminal state ${state.terminal}`);
    if (method !== 'Network.requestServedFromCache' && !validBytes(timestamp))
      reasons.push(`${row.id}: ${method} missing/invalid timestamp`);
    if (validBytes(timestamp)) {
      if (timestamp < row.start) reasons.push(`${row.id}: event timestamp precedes redirect hop/request`);
      if (timestamp < state.lastTimestamp) reasons.push(`${row.id}: event timestamp moves backward within request/redirect hop`);
      state.lastTimestamp = Math.max(state.lastTimestamp ?? timestamp, timestamp);
    }
    return state;
  }
  function response(row, value, timestamp) {
    const state = loadEventStates.get(row);
    state.response = true;
    row.status = value.status; row.mime = value.mimeType ?? ''; row.responseAt = timestamp;
    row.responseEncoded = row.generated && value.encodedDataLength === -1 ? null : value.encodedDataLength ?? null;
    if (timestamp <= cutoff) row.responseEncodedAtCutoff = row.responseEncoded;
    row.cached ||= !!(value.fromDiskCache || value.fromPrefetchCache);
    row.fromServiceWorker ||= value.fromServiceWorker === true;
    if (!Number.isInteger(row.status) || row.status < 100 || row.status > 599) reasons.push(`${row.id}: missing/invalid response status`);
    if (!validBytes(row.responseEncoded) && !(row.generated && value.encodedDataLength === -1))
      reasons.push(`${row.id}: missing/invalid response encodedDataLength`);
  }
  for (const { method, sessionId = 'page', params: p = {} } of unique) {
    if (!method?.startsWith('Network.')) continue;
    if (!p.requestId) { reasons.push(`${method}: missing request identity`); continue; }
    const requestKey = `${sessionId}:${p.requestId}`;
    let row = current.get(requestKey);
    // Chromium can emit a worker entry's request/response in its parent
    // session, then body/finish in the attached worker session. Only an
    // unambiguous existing request can supply that handoff; independent
    // requests that happen to share an ID retain their session identities.
    if (!row && method !== 'Network.requestWillBeSent') {
      const candidates = inventory.filter(candidate => candidate.requestId === p.requestId && !candidate.redirected);
      if (candidates.length === 1) {
        const candidate = candidates[0], state = loadEventStates.get(candidate);
        if (state.terminal) reasons.push(`${requestKey}: ${method} handoff rejected after terminal state ${state.terminal} (${candidate.id})`);
        else {
          row = candidate; current.set(requestKey, row);
          if (!row.sessions.includes(sessionId)) row.sessions.push(sessionId);
        }
      } else if (candidates.length > 1) reasons.push(`${requestKey}: ${method} ambiguous session handoff`);
      else if (inventory.some(candidate => candidate.requestId === p.requestId && candidate.redirected)) {
        reasons.push(`${requestKey}: ${method} handoff rejected after terminal state redirected`);
      }
    }
    if (method === 'Network.requestWillBeSent') {
      if (row) observeLoadEvent(row, method, p.timestamp);
      if (row && !p.redirectResponse) reasons.push(`${row.id}: request id reused without redirectResponse`);
      if (p.redirectResponse) {
        if (!row) reasons.push(`${p.requestId}: redirect without prior hop`);
        else {
          response(row, p.redirectResponse, p.timestamp);
          loadEventStates.get(row).terminal ??= 'redirected';
          row.redirected = true; row.end = p.timestamp;
        }
      }
      const hop = row ? row.hop + 1 : 0;
      row = { id: `${requestKey}#${hop}`, requestId: p.requestId, sessionId, hop, url: p.request?.url ?? '',
        method: p.request?.method ?? null, sessions: [sessionId], generated: /^(?:blob|data):/.test(p.request?.url ?? ''),
        start: p.timestamp, resource: p.type ?? '', excluded: isMarker(p.request?.url),
        bytes: 0, postCutoffBytes: 0, dataEvents: 0, decodedDataLength: 0,
        cached: false, fromServiceWorker: false, finished: false, failed: null, redirected: false };
      current.set(requestKey, row); inventory.push(row);
      loadEventStates.set(row, { response: false, bodyBeforeResponse: false, terminal: null, lastTimestamp: undefined });
      if (row.generated) row.unsupportedReason = 'generated URL has no HTTP transfer; CDP may report unavailable totals as -1';
      if (!row.url || !row.method) reasons.push(`${row.id}: missing request URL/method`);
    } else if (!row) { reasons.push(`${p.requestId}: ${method} has no requestWillBeSent`); continue; }
    const state = observeLoadEvent(row, method, p.timestamp);
    if (method === 'Network.responseReceived') response(row, p.response ?? {}, p.timestamp);
    if (method === 'Network.requestServedFromCache') row.cached = true;
    if (method === 'Network.dataReceived') {
      // Redirect bodies can precede response observations, reconciled by the
      // next request's redirectResponse. Defer this check until the hop closes;
      // an ordinary response cannot repair an earlier body on a non-redirect.
      if (!state.response) state.bodyBeforeResponse = true;
      if (!validBytes(p.encodedDataLength) || !validBytes(p.dataLength)) {
        reasons.push(`${row.id}: missing/invalid dataReceived byte accounting`); continue;
      }
      row.dataEvents++; row.decodedDataLength += p.dataLength;
      if (row.generated && p.encodedDataLength !== 0) reasons.push(`${row.id}: generated URL reported unexpected encoded transfer bytes`);
      if (row.excluded) totals.excludedMarker += p.encodedDataLength;
      else if (p.timestamp <= cutoff) { row.bytes += p.encodedDataLength; totals.dataReceived += p.encodedDataLength; }
      else { row.postCutoffBytes += p.encodedDataLength; totals.postCutoffDataReceived += p.encodedDataLength; }
    }
    if (method === 'Network.loadingFinished') {
      if (!state.response) reasons.push(`${row.id}: Network.loadingFinished before response accounting`);
      if (row.finished) reasons.push(`${row.id}: multiple distinct loadingFinished events`);
      state.terminal ??= 'finished';
      row.finished = true; row.end = p.timestamp;
      row.loadingFinishedEncoded = row.generated && p.encodedDataLength === -1 ? null : p.encodedDataLength;
      if (!validBytes(row.loadingFinishedEncoded) && !(row.generated && p.encodedDataLength === -1))
        reasons.push(`${row.id}: missing/invalid loadingFinished accounting`);
    }
    if (method === 'Network.loadingFailed') {
      state.terminal ??= 'failed';
      row.failed = p.errorText || (p.blockedReason ? `blocked: ${p.blockedReason}` : 'request failed'); row.end = p.timestamp;
    }
  }
  for (const row of inventory) {
    const state = loadEventStates.get(row);
    if (state.bodyBeforeResponse && !row.redirected) reasons.push(`${row.id}: Network.dataReceived before response accounting`);
    row.type = byteType(row.url, row.mime, row.resource);
    row.captureHttp = captureOrigin !== null && httpOrigin(row.url) === captureOrigin;
    row.partialAtCutoff = row.start <= cutoff && !(row.end <= cutoff);
    if (row.excluded) continue;
    if (row.generated) {
      generatedRows[row.url.startsWith('data:') ? 'data' : 'blob']++;
      generatedRows.bytes += row.bytes + row.postCutoffBytes;
      generatedRows.cached += Number(row.cached);
      generatedRows.fromServiceWorker += Number(row.fromServiceWorker);
    }
    byType[row.type] += row.bytes;
    // A redirectResponse can repeat/update responseReceived for the same hop.
    // Reconcile each hop once instead of counting both observations as transfers.
    const responseBefore = validBytes(row.responseEncodedAtCutoff) ? row.responseEncodedAtCutoff : 0;
    const responseFinal = validBytes(row.responseEncoded) ? row.responseEncoded : 0;
    totals.response += responseBefore;
    totals.responseAfterCutoff += Math.max(0, responseFinal - responseBefore);
    if (validBytes(row.loadingFinishedEncoded)) totals[row.end <= cutoff ? 'loadingFinished' : 'loadingFinishedAfterCutoff'] += row.loadingFinishedEncoded;
    if (row.captureHttp && row.cached) reasons.push(`${row.id}: cached response`);
    if (row.captureHttp && row.fromServiceWorker) reasons.push(`${row.id}: fromServiceWorker response`);
    if (row.status >= 400) reasons.push(`${row.id}: HTTP ${row.status}`);
    if (row.failed) reasons.push(`${row.id}: ${row.failed}`);
    if (row.dataEvents && row.status === undefined) reasons.push(`${row.id}: body data without response accounting`);
    if (row.finished && row.status === undefined) reasons.push(`${row.id}: finished without response accounting`);
    if (row.finished && !row.dataEvents && row.loadingFinishedEncoded > 0 &&
        row.loadingFinishedEncoded !== row.responseEncoded && ![204, 205].includes(row.status))
      reasons.push(`${row.id}: finished transfer has no dataReceived accounting`);
  }
  if (!inventory.some(row => !row.excluded && row.start <= cutoff && row.dataEvents > 0)) reasons.push('no accounted body data before cutoff');
  const marker = inventory.find(row => row.excluded);
  if (marker?.status !== 204 || !marker.finished || marker.failed || marker.cached || marker.fromServiceWorker)
    reasons.push('cutoff marker must finish with uncached non-SW HTTP 204');
  if (![...Object.values(totals), ...Object.values(byType)].every(validBytes)) reasons.push('nonfinite aggregate byte accounting');
  return { ok: reasons.length === 0, reasons: [...new Set(reasons)], cutoff, bytes: totals.dataReceived,
    byType, totals, duplicates, captureOrigin, generatedRows, inventory };
}

function httpOrigin(url) {
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.origin : null;
  } catch { return null; }
}

function isMarker(url) {
  try { return new URL(url).pathname === MARKER; } catch { return false; }
}

async function deadline(work, ms, label, onTimeout = () => {}) {
  let timer;
  try { return await Promise.race([work, new Promise((_, reject) => {
    timer = setTimeout(() => { onTimeout(); reject(new Error(`${label}: deadline ${ms} ms`)); }, ms);
  })]); } finally { clearTimeout(timer); }
}

/** All filesystem, environment, subprocess, server and Playwright work is here. */
export async function main(argv = process.argv.slice(2)) {
  const fs = await import('node:fs/promises');
  const { createWriteStream, createReadStream } = await import('node:fs');
  const path = await import('node:path');
  const os = await import('node:os');
  const { createHash, randomUUID } = await import('node:crypto');
  const { execFileSync, spawn } = await import('node:child_process');
  const { pipeline } = await import('node:stream/promises');
  const { createGzip } = await import('node:zlib');
  const { createServer } = await import('node:http');
  const flags = new Set(), options = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (['--capture', '--validate', '--check', '--help'].includes(arg)) flags.add(arg);
    else if (['--baseline', '--measurement', '--out', '--source-sha', '--asset-cache'].includes(arg) && argv[i + 1] && !argv[i + 1].startsWith('--')) options[arg] = argv[++i];
    else throw new Error(`unknown or incomplete argument: ${arg}`);
  }
  if (flags.has('--help')) {
    console.log('load_bytes.mjs --capture|--validate --baseline FILE --out EXTERNAL_DIR | --check --measurement FILE --baseline FILE');
    return 0;
  }
  if (['--capture', '--validate', '--check'].filter(flag => flags.has(flag)).length !== 1)
    throw new Error('choose exactly one of --capture, --validate or --check');
  const validateOnly = flags.has('--validate');
  const root = process.cwd(), baselinePath = path.resolve(options['--baseline'] || 'tools/qa/load_bytes_baseline.json');
  const readJSON = async filename => JSON.parse(await fs.readFile(filename, 'utf8'));
  if (flags.has('--check')) {
    if (!options['--measurement']) throw new Error('--check requires --measurement FILE');
    const verdict = checkLoadBytes(await readJSON(path.resolve(options['--measurement'])), await readJSON(baselinePath));
    console.log(JSON.stringify(verdict)); return verdict.ok ? 0 : 1;
  }
  if (!options['--out']) throw new Error('capture/validation requires an external --out directory');
  const out = path.resolve(options['--out']);
  const contains = (parent, child) => child === parent || child.startsWith(parent + path.sep);
  if (contains(root, out)) throw new Error('capture evidence must be outside the checkout');
  await fs.mkdir(out, { recursive: true });
  const json = (file, value) => fs.writeFile(path.join(out, file), JSON.stringify(value, null, 2) + '\n');
  const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', timeout: 30000,
    maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const sourceSha = git(['rev-parse', '--verify', `${options['--source-sha'] || DISPATCH_SHA}^{commit}`]);
  const gamePaths = ['js', 'css', 'server', 'lib', 'content', 'assets', 'assets_lite', 'sw.js', 'index.html', 'packages', 'package.json', 'package-lock.json'];
  if (git(['diff', '--name-only', sourceSha, '--', ...gamePaths])) throw new Error('measured game inputs differ from sourceSha');
  const pinSource = git(['show', `${sourceSha}:js/assets.js`]);
  const pins = [...pinSource.matchAll(/^export const ASSETS_SHA\s*=\s*['"]([a-f0-9]{40})['"]/gm)];
  if (pins.length !== 1) throw new Error('expected one dispatch ASSETS_SHA');
  const assetsSha = pins[0][1];
  const setup = { sourceSha, assetsSha, timestamp: new Date().toISOString(), transfer: TRANSFER,
    machine: { platform: process.platform, arch: process.arch, release: os.release(), model: os.cpus()[0]?.model ?? null },
    assetRefs: [], browserLaunched: false, browser: null, config: null,
    actual: { tier: null, gpu: null, effectiveProfile: null, reason: 'setup has not launched a browser; actual values belong to validated samples' } };
  try {
    git(['cat-file', '-e', `${assetsSha}^{commit}`]);
    for (const ref of ['refs/heads/assets-storage', 'refs/remotes/origin/assets-storage']) {
      try { git(['rev-parse', '--verify', ref]); git(['merge-base', '--is-ancestor', assetsSha, ref]); setup.assetRefs.push(ref); } catch { /* existing refs only */ }
    }
    if (!setup.assetRefs.length) throw new Error('ASSETS_SHA has no verified ancestor relationship to an existing assets-storage or origin/assets-storage ref');
  } catch (error) {
    setup.error = error.message; await json('setup.json', setup); throw error;
  }
  let originalBaseline = null;
  try { originalBaseline = await fs.readFile(baselinePath, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  if (validateOnly) {
    if (originalBaseline === null || !checkLoadBytes(JSON.parse(originalBaseline), JSON.parse(originalBaseline)).ok)
      throw new Error('--validate requires an existing measured baseline');
  } else if (originalBaseline !== null) {
    const prior = JSON.parse(originalBaseline);
    if (prior.status !== 'UNMEASURED' || Object.keys(PROFILE_TIERS).some(p => prior.profiles?.[p]?.bytes !== null))
      throw new Error('refusing to overwrite an existing measured baseline; validate it with --check');
  }
  const cacheRoot = path.resolve(options['--asset-cache'] || path.join(root, '..', '..', 'asset-cache'));
  if (contains(root, cacheRoot) || contains(out, cacheRoot)) throw new Error('asset cache must be outside checkout and evidence');
  await fs.mkdir(cacheRoot, { recursive: true });
  const cache = path.join(cacheRoot, assetsSha), lock = cache + '.publish-lock';
  const setupEnds = Date.now() + 900000;
  const complete = async () => { try { return (await fs.readFile(path.join(cache, '.complete'), 'utf8')).trim() === assetsSha; } catch { return false; } };
  let ownLock = false, temp;
  if (!(await complete())) {
    try {
      while (!ownLock) {
        if (Date.now() >= setupEnds) throw new Error('asset publication lock deadline');
        try { await fs.mkdir(lock); ownLock = true; } catch (e) {
          if (e.code !== 'EEXIST') throw e;
          await new Promise(resolve => setTimeout(resolve, 250));
        }
      }
      if (!(await complete())) {
        try { await fs.lstat(cache); throw new Error('incomplete asset cache exists; refusing to reuse or remove another publication'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
        temp = await fs.mkdtemp(path.join(cacheRoot, `.${assetsSha}-${process.pid}-`));
        const archive = spawn('git', ['archive', '--format=tar', assetsSha, 'assets/', 'assets_lite/'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
        const unpack = spawn('tar', ['-xf', '-', '-C', temp], { stdio: ['pipe', 'ignore', 'pipe'] });
        const children = [archive, unpack];
        const done = children.map(child => new Promise((resolve, reject) => {
          let diagnostic = '';
          child.stderr.on('data', chunk => { diagnostic = (diagnostic + chunk).slice(-4000); });
          child.once('error', reject); child.once('exit', code => code === 0 ? resolve() : reject(new Error(`asset export exited ${code}: ${diagnostic}`)));
        }));
        try { await deadline(Promise.all([...done, pipeline(archive.stdout, unpack.stdin)]), Math.max(1, setupEnds - Date.now()), 'asset export', () => children.forEach(c => c.kill('SIGKILL'))); }
        finally { children.forEach(c => { if (c.exitCode === null) c.kill('SIGKILL'); }); }
        await fs.writeFile(path.join(temp, '.complete'), assetsSha + '\n', { flag: 'wx' });
        await fs.rename(temp, cache); temp = null;
      }
    } finally {
      if (temp) await fs.rm(temp, { recursive: true, force: true });
      if (ownLock) await fs.rmdir(lock);
    }
  }
  if (process.platform === 'darwin' && !process.env.CHROME_PATH) throw new Error('CHROME_PATH is required on darwin');
  const { PW_URL } = await import('./pw.mjs');
  const { chromium } = await import(PW_URL.startsWith('/') ? pathToFileURL(PW_URL).href : PW_URL);
  const chromeArgs = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
  const config = { id: 'NYD_CPU_COLD_V4', headless: true, viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1,
    locale: 'en-US', seed: 138, serviceWorkers: 'block', cacheDisabled: true, storage: 'fresh BrowserContext per capture',
    chromeArgs, route: '/index.html?qa=1&gfx2=core&qaTier=<tier>&qaProfile=<profile>&v2=1&server=off&time=10:00&timefreeze=1&weather=clear',
    weather: 'clear', time: '10:00', timefreeze: true, profileTiers: PROFILE_TIERS, appearance: 'male',
    cutoff: 'world-started + title hidden + enabled whenV2Ready(frame gameCtx), first subsequent frame requestWillBeSent marker',
    network: 'browser-level flat CDP autoAttachRelated before navigation; native Network.setBlockedURLs allows only the capture origin and generated blob/data URLs; worktree first, pinned full/lite cache fallback, no substitution',
    blockedURLPatterns: ['allow <capture-origin>/*', 'allow blob:*', 'allow data:*', 'block *://*:*/*'],
    cpuTiming: 'diagnostic only; no GPU, FPS, production or phone claim' };
  const mime = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm',
    '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
    '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
    '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.css': 'text/css', '.html': 'text/html' };
  const access = [], accessStream = createWriteStream(path.join(out, 'access.jsonl'), { flags: 'wx' });
  let activeCapture = null, browser, server, debugSocket, receiveCdp, stopping = false, commandId = 0;
  const cdpCommands = new Map();
  const cdpSend = (method, params = {}, sessionId) => {
    const id = ++commandId;
    const result = new Promise((resolve, reject) => {
      cdpCommands.set(id, { resolve, reject });
      try { debugSocket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })); }
      catch (error) { cdpCommands.delete(id); reject(error); }
    });
    return deadline(result, 10000, `CDP ${method}`).finally(() => cdpCommands.delete(id));
  };
  const serverErrors = [];
  const stop = () => { stopping = true; if (browser) browser.close().catch(() => {}); };
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
  try {
    const roots = [await fs.realpath(root), await fs.realpath(cache)];
    server = createServer(async (request, response) => {
      const entry = { timestamp: new Date().toISOString(), captureId: activeCapture, path: request.url?.split('?')[0], status: null };
      response.once('finish', () => {
        entry.status = response.statusCode;
        accessStream.write(JSON.stringify(entry) + '\n');
        if (access.length >= 100000 || accessStream.writableLength > 2 * 1024 * 1024) {
          // Backpressure is bounded by aborting the job before it can grow indefinitely.
          serverErrors.push('access-log bound/backpressure exceeded'); stopping = true;
          browser?.close().catch(() => {}); return;
        }
        access.push(entry);
      });
      response.setHeader('Cache-Control', 'no-store');
      try {
        const decoded = decodeURIComponent(request.url.split('?')[0]);
        if (decoded.includes('\\') || decoded.includes('\0') || decoded.split('/').some(p => p.startsWith('.') && p !== '')) throw new Error('path containment');
        if (decoded === MARKER) { response.writeHead(204); response.end(); return; }
        const relative = decoded.replace(/^\/+/, '') || 'index.html';
        const candidates = [path.resolve(root, relative)];
        if (/^assets(?:_lite)?\//.test(relative)) candidates.push(path.resolve(cache, relative));
        for (let i = 0; i < candidates.length; i++) {
          let real, stat;
          try { real = await fs.realpath(candidates[i]); stat = await fs.stat(real); } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') continue; throw e; }
          const allowedRoot = i === 0 ? roots[0] : roots[1];
          if (!contains(allowedRoot, real) || !stat.isFile()) throw new Error('path containment');
          response.writeHead(200, { 'Content-Type': mime[path.extname(real).toLowerCase()] || 'application/octet-stream', 'Content-Length': stat.size });
          await pipeline(createReadStream(real), response); return;
        }
        response.writeHead(404); response.end();
      } catch (error) {
        if (!response.headersSent) response.writeHead(403);
        response.end(); serverErrors.push(error.message);
      }
    });
    server.requestTimeout = 120000; server.headersTimeout = 30000;
    await deadline(new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); }), 10000, 'loopback server startup');
    const origin = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: config.headless, args: chromeArgs, timeout: 60000 });
    // A separate browser-level observer can pause worker targets before their
    // initial response. Page-level nested sessions attach too late in Chromium.
    const control = await deadline(browser.newBrowserCDPSession(), 10000, 'browser CDP control');
    try {
      const { arguments: launchArguments } = await deadline(control.send('Browser.getBrowserCommandLine'), 10000, 'owned browser command line');
      const profileDirectory = launchArguments.find(arg => arg.startsWith('--user-data-dir='))?.slice('--user-data-dir='.length);
      if (!profileDirectory) throw new Error('owned Chromium profile directory unavailable');
      const [port, endpoint] = (await fs.readFile(path.join(profileDirectory, 'DevToolsActivePort'), 'utf8')).trim().split('\n');
      if (!/^\d+$/.test(port) || !/^\/devtools\/browser\/[a-zA-Z0-9-]+$/.test(endpoint)) throw new Error('invalid owned loopback CDP endpoint');
      debugSocket = new WebSocket(`ws://127.0.0.1:${port}${endpoint}`);
      await deadline(new Promise((resolve, reject) => {
        debugSocket.addEventListener('open', resolve, { once: true });
        debugSocket.addEventListener('error', () => reject(new Error('loopback CDP connection failed')), { once: true });
      }), 10000, 'loopback CDP connection');
      debugSocket.addEventListener('message', ({ data }) => {
        try {
          const value = JSON.parse(data);
          if (value.id && cdpCommands.has(value.id)) {
            const pending = cdpCommands.get(value.id);
            if (value.error) pending.reject(new Error(value.error.message)); else pending.resolve(value.result);
          } else receiveCdp?.(value);
        } catch (error) { serverErrors.push(`CDP observer: ${error.message}`); }
      });
      debugSocket.addEventListener('close', () => {
        for (const pending of cdpCommands.values()) pending.reject(new Error('CDP connection closed'));
        if (activeCapture && !stopping) serverErrors.push('CDP connection closed during capture');
      });
    } finally { await deadline(control.detach(), 10000, 'browser control detach'); }
    setup.browserLaunched = true; setup.config = config; setup.browser = { name: 'Chromium', version: browser.version() };
    await json('setup.json', setup);
    const meta = { assetsSha, transfer: TRANSFER, config, browser: setup.browser };
    const snapshots = [];
    async function capture(profile, phase) {
      if (stopping) throw new Error('capture interrupted');
      const captureId = `${phase}-${profile}-${randomUUID()}`;
      activeCapture = captureId;
      const ctx = await browser.newContext({ viewport: config.viewport, deviceScaleFactor: config.deviceScaleFactor,
        locale: config.locale, serviceWorkers: 'block' });
      ctx.setDefaultTimeout(120000);
      const pg = await ctx.newPage(), events = [], errors = [];
      const raw = createWriteStream(path.join(out, `${captureId}.cdp.jsonl.gz`), { flags: 'wx' });
      const gzip = createGzip(); const saved = pipeline(gzip, raw); saved.catch(() => {});
      let eventBytes = 0, recorderError;
      const observerSessions = new Set(), attachments = new Set(), networkSetup = [];
      try {
        return await deadline((async () => {
          pg.on('pageerror', e => errors.push(e.message));
          await ctx.addInitScript(seed => {
            let state = seed >>> 0;
            Math.random = () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; };
            window.__nydWorld = { observed: false, at: null };
            window.addEventListener('hp3d:world-started', () => {
              window.__nydWorld.observed = true; window.__nydWorld.at = performance.now();
              window.__nydWorld.update?.();
            }, { once: true });
          }, config.seed);
          await ctx.addInitScript({ content: `window.__nydStep = ${playableStep.toString()};` });
          const methods = ['Network.requestWillBeSent', 'Network.responseReceived', 'Network.dataReceived',
            'Network.loadingFinished', 'Network.loadingFailed', 'Network.requestServedFromCache'];
          const record = (method, params, source = 'page') => {
              const event = accountingEvent(method, params, source), line = JSON.stringify(event) + '\n';
              eventBytes += Buffer.byteLength(line);
              if (events.length >= 200000 || eventBytes > 48 * 1024 * 1024 || gzip.writableLength > 4 * 1024 * 1024) {
                recorderError ||= 'bounded CDP recording exceeded capacity/backpressure'; return;
              }
              gzip.write(line);
              events.push(event);
          };
          const control = await ctx.newCDPSession(pg);
          let targetInfo;
          try { ({ targetInfo } = await control.send('Target.getTargetInfo')); } finally { await control.detach(); }
          let pageReadyResolve, pageReadyReject;
          const pageReady = new Promise((resolve, reject) => { pageReadyResolve = resolve; pageReadyReject = reject; });
          pageReady.catch(() => {});
          receiveCdp = value => {
            if (methods.includes(value.method) && observerSessions.has(value.sessionId)) record(value.method, value.params, value.sessionId);
            if (value.method !== 'Target.attachedToTarget') return;
            const { sessionId, targetInfo: target, waitingForDebugger } = value.params;
            observerSessions.add(sessionId);
            record(value.method, { targetInfo: target, waitingForDebugger }, sessionId);
            const attachment = (async () => {
              if (!['page', 'worker', 'shared_worker'].includes(target.type) || (target.type === 'page' && target.targetId !== targetInfo.targetId))
                throw new Error(`unexpected attached target ${target.type}`);
              await cdpSend('Network.enable', {}, sessionId);
              await cdpSend('Network.setCacheDisabled', { cacheDisabled: true }, sessionId);
              // Native blocking leaves allowed requests on Chromium's normal
              // loader path. Fetch interception can stall them behind a busy
              // software-rendered main thread and trigger client timeouts.
              await cdpSend('Network.setBlockedURLs', { urlPatterns: [
                { urlPattern: `${origin}/*`, block: false },
                { urlPattern: 'blob:*', block: false }, { urlPattern: 'data:*', block: false },
                { urlPattern: '*://*:*/*', block: true },
              ] }, sessionId);
              networkSetup.push({ sessionId, targetId: target.targetId, type: target.type,
                networkEnabled: true, cacheDisabled: true, nativeLoopbackPolicy: true, waitingForDebugger });
              await cdpSend('Runtime.runIfWaitingForDebugger', {}, sessionId);
              if (target.targetId === targetInfo.targetId) pageReadyResolve();
            })();
            attachments.add(attachment);
            attachment.catch(error => { recorderError ||= `target accounting unavailable: ${error.message}`; pageReadyReject(error); })
              .finally(() => attachments.delete(attachment));
          };
          await cdpSend('Target.autoAttachRelated', { targetId: targetInfo.targetId, waitForDebuggerOnStart: true });
          await deadline(pageReady, 10000, 'page Network domains before navigation');
          const url = `${origin}/index.html?qa=1&gfx2=core&qaTier=${PROFILE_TIERS[profile]}&qaProfile=${profile}&v2=1&server=off&time=10:00&timefreeze=1&weather=clear`;
          await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
          await pg.waitForFunction(() => !!window.__hp?.gfx?.pipeline?.describe, null, { timeout: 480000 });
          // Functions are passed through Playwright, never injected into HTML.
          await pg.evaluate(async () => {
            const step = window.__nydStep;
            const { on } = await import('/js/gamehooks.js');
            const { whenV2Ready } = await import('/js/v2/registry.js');
            let state = {}, readyPending = false;
            const trace = [], record = event => {
              const next = step(state, event);
              if (event.kind !== 'frame' || next.armedFrame !== state.armedFrame || next.cutoffFrame !== state.cutoffFrame || !state.contextSeen)
                trace.push({ at: performance.now(), event, state: next });
              state = next;
              window.__nydPredicate = { state, trace };
            };
            const title = () => {
              const element = document.getElementById('titleScreen');
              return !!element && (element.hidden || element.classList.contains('hidden') || getComputedStyle(element).display === 'none');
            };
            window.__nydWorld.update = () => { record({ kind: 'title', hidden: title() }); record({ kind: 'world' }); };
            if (window.__nydWorld.observed) window.__nydWorld.update();
            window.__nydOff = on('frame', (_dt, _time, gameCtx) => {
              if (state.cutoffFrame !== null && state.cutoffFrame !== undefined) return;
              const context = !!(gameCtx?.scene?.isScene && gameCtx?.camera?.isCamera && gameCtx?.renderer);
              if (context && !readyPending) {
                readyPending = true;
                whenV2Ready(gameCtx).then(value => record({ kind: 'ready', enabled: value?.enabled === true }),
                  error => record({ kind: 'rejected', reason: String(error) }));
              }
              if (title() !== !!state.titleHidden) record({ kind: 'title', hidden: title() });
              record({ kind: 'frame', context });
              if (state.cutoffFrame !== null) {
                window.__nydActual = { tier: window.__hp.tier, gpu: window.__hp.gpu,
                  effectiveProfile: window.__hp.gfx.pipeline.describe().profile };
                fetch('/__nyd_cutoff', { cache: 'no-store' }).then(response => {
                  window.__nydMarkerStatus = response.status;
                }, error => { window.__nydMarkerError = String(error); });
              }
            });
          });
          await pg.evaluate(() => {
            for (const dialog of document.querySelectorAll('dialog.demo-dialog[open]')) dialog.close();
            const appearance = document.querySelector('#appearanceChoice [data-gender="male"]');
            const start = document.getElementById('startBtn');
            if (!appearance || !start) throw new Error('real appearance/Start controls missing');
            appearance.click(); start.click();
          });
          await pg.waitForFunction(() => window.__nydPredicate?.state.error || window.__nydMarkerError || window.__nydMarkerStatus === 204,
            null, { timeout: 480000 });
          const predicate = await pg.evaluate(() => ({ ...window.__nydPredicate, world: { observed: window.__nydWorld.observed, at: window.__nydWorld.at },
            actual: window.__nydActual ?? null, markerStatus: window.__nydMarkerStatus ?? null, markerError: window.__nydMarkerError ?? null }));
          await pg.screenshot({ path: path.join(out, `${captureId}.png`), timeout: 30000 });
          // End the observation window before calculating and serializing it.
          // Otherwise asynchronous evidence writes can append later completion
          // events to the raw archive after its reconciliation was calculated.
          receiveCdp = null;
          const accountedEventCount = events.length;
          const accounting = accountLoadEvents(events);
          const accessRows = access.filter(row => row.captureId === captureId);
          const actual = predicate.actual;
          console.log(JSON.stringify({ captureId, sourceSha, profile, actual, transfer: TRANSFER }));
          const reasons = [...accounting.reasons, ...errors, ...serverErrors];
          if (recorderError) reasons.push(recorderError);
          if (predicate.state?.error || predicate.markerError || predicate.markerStatus !== 204 || !predicate.state?.cutoffFrame)
            reasons.push('playable predicate did not succeed');
          if (actual?.tier !== PROFILE_TIERS[profile] || actual?.effectiveProfile !== profile || typeof actual?.gpu !== 'string' || !/swiftshader|software/i.test(actual.gpu))
            reasons.push('actual tier/profile/software renderer pairing failed');
          if (accessRows.some(row => row.status >= 400)) reasons.push('authoritative server access log contains failed status');
          const networkCounts = new Map();
          for (const row of accounting.inventory) {
            const pathname = new URL(row.url).pathname;
            networkCounts.set(pathname, (networkCounts.get(pathname) || 0) + 1);
          }
          for (const row of accessRows) {
            const count = networkCounts.get(row.path) || 0;
            if (!count) reasons.push(`missing CDP request accounting for server path ${row.path}`);
            else networkCounts.set(row.path, count - 1);
          }
          const sample = { schema: 'NYD_LOAD_BYTES_V1', sourceSha, assetsSha, transfer: TRANSFER, captureId,
            timestamp: new Date().toISOString(), phase, profile, configId: config.id, machine: setup.machine, browser: setup.browser,
            config, meta, actual, bytes: accounting.bytes, byType: accounting.byType, cutoff: accounting.cutoff,
            predicate, networkSetup, accountedEventCount, accounting, accessRows, ok: reasons.length === 0, reasons: [...new Set(reasons)] };
          await json(`${captureId}.json`, sample);
          if (!sample.ok) throw new Error(`capture ${captureId} failed: ${sample.reasons.join('; ')}`);
          return sample;
        })(), 720000, `capture ${captureId}`, () => { ctx.close().catch(() => {}); });
      } catch (error) {
        receiveCdp = null;
        let predicate = null;
        try { predicate = await deadline(pg.evaluate(() => window.__nydPredicate ?? null), 3000, 'failure predicate'); } catch { /* page may already be closed */ }
        await json(`${captureId}.failure.json`, { schema: 'NYD_LOAD_BYTES_V1', sourceSha, assetsSha, transfer: TRANSFER,
          captureId, phase, profile, timestamp: new Date().toISOString(), machine: setup.machine, browser: setup.browser, config, meta,
          actual: null, unsupportedReason: 'capture failed before a validated sample was returned',
          error: error.message, recorderError: recorderError ?? null, predicate, networkSetup,
          accountedEventCount: events.length, accounting: accountLoadEvents(events) });
        throw error;
      } finally {
        receiveCdp = null;
        await Promise.allSettled([...attachments]);
        await Promise.allSettled([...observerSessions].map(sessionId => cdpSend('Target.detachFromTarget', { sessionId })));
        gzip.end();
        const cleanup = await Promise.allSettled([deadline(saved, 10000, 'CDP evidence flush'), deadline(ctx.close(), 20000, 'context close')]);
        activeCapture = null;
        for (const result of cleanup) if (result.status === 'rejected') throw result.reason;
      }
    }
    if (!validateOnly) for (const profile of Object.keys(PROFILE_TIERS)) snapshots.push(await capture(profile, 'baseline'));
    const snapshot = samples => ({ schema: 'NYD_LOAD_BYTES_V1', sourceSha, assetsSha, transfer: TRANSFER,
      timestamp: new Date().toISOString(), config, browser: setup.browser, machine: setup.machine, meta,
      profiles: Object.fromEntries(samples.map(s => [s.profile, { bytes: s.bytes, byType: s.byType, captureId: s.captureId }])) });
    const baseline = validateOnly ? JSON.parse(originalBaseline) : snapshot(snapshots);
    const baselineText = validateOnly ? originalBaseline : JSON.stringify(baseline, null, 2) + '\n';
    // Initialize once. A tracked UNMEASURED sentinel may be filled, never a measured table.
    if (validateOnly) {
      if (await fs.readFile(baselinePath, 'utf8') !== originalBaseline) throw new Error('baseline changed before validation');
    } else if (originalBaseline === null) await fs.writeFile(baselinePath, baselineText, { flag: 'wx' });
    else {
      if (await fs.readFile(baselinePath, 'utf8') !== originalBaseline) throw new Error('baseline changed during capture');
      const pending = path.join(out, `baseline-pending-${process.pid}.json`);
      try { await fs.writeFile(pending, baselineText, { flag: 'wx' }); await fs.rename(pending, baselinePath); }
      finally { await fs.rm(pending, { force: true }); }
    }
    const baselineHash = createHash('sha256').update(await fs.readFile(baselinePath)).digest('hex');
    await json('baseline.json', baseline);
    const validationSamples = [];
    for (const profile of Object.keys(PROFILE_TIERS)) validationSamples.push(await capture(profile, 'validation'));
    const validation = snapshot(validationSamples), verdict = checkLoadBytes(validation, await readJSON(baselinePath));
    const afterHash = createHash('sha256').update(await fs.readFile(baselinePath)).digest('hex');
    if (afterHash !== baselineHash) { verdict.ok = false; verdict.reasons.push('baseline changed during validation'); }
    await json('validation.json', validation);
    await json('verdict.json', { ...verdict, baselineHash, afterHash, captureIds: [...snapshots, ...validationSamples].map(s => s.captureId), margin: 0.05 });
    console.log(JSON.stringify(verdict)); return verdict.ok ? 0 : 1;
  } finally {
    process.removeListener('SIGINT', stop); process.removeListener('SIGTERM', stop);
    const cleanup = [];
    receiveCdp = null;
    if (debugSocket && debugSocket.readyState !== WebSocket.CLOSED) {
      const closed = new Promise(resolve => debugSocket.addEventListener('close', resolve, { once: true }));
      debugSocket.close(); cleanup.push(deadline(closed, 5000, 'CDP socket close'));
    }
    if (browser) cleanup.push(deadline(browser.close(), 20000, 'browser close'));
    if (server) { server.closeAllConnections(); cleanup.push(deadline(new Promise(resolve => server.close(resolve)), 10000, 'server close')); }
    cleanup.push(deadline(new Promise((resolve, reject) => { accessStream.once('finish', resolve); accessStream.once('error', reject); accessStream.end(); }), 10000, 'access log flush'));
    const results = await Promise.allSettled(cleanup);
    const failed = results.filter(result => result.status === 'rejected');
    if (failed.length) throw new Error(`owned resource cleanup failed: ${failed.map(result => result.reason.message).join('; ')}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(code => { process.exitCode = code; }, error => { console.error(error.message); process.exitCode = 1; });
}
