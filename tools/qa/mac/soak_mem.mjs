#!/usr/bin/env node
/** NX139: one headed Metal lifetime, one warm route, then 61 unmodified readings.
 * Importing this module does no environment, browser, server or lease work.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { spawn, spawnSync } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SOURCE_SHA = process.env.NX139_SOURCE_SHA || (process.argv.find((a) => a.startsWith('--source-sha='))?.slice(13)) || '6156f82476de218774a3a04bb98bed17aa4e4237';
const METRICS = ['geometries', 'textures', 'heapBytes', 'programs'];
const DURATION_S = 1800, INTERVAL_S = 30, DRIFT_S = 2, SETTLED_S = 300;

function slope(rows, key) {
  if (rows.length < 2) return null;
  const meanX = rows.reduce((n, r) => n + r.elapsedS / 60, 0) / rows.length;
  const meanY = rows.reduce((n, r) => n + r[key], 0) / rows.length;
  let xy = 0, xx = 0;
  for (const r of rows) { const dx = r.elapsedS / 60 - meanX; xy += dx * (r[key] - meanY); xx += dx * dx; }
  return xx ? xy / xx : null;
}
const slopesOf = rows => Object.fromEntries(METRICS.map(key => [key, slope(rows, key)]));

/** Engineering trend detector, NOT an owner-approved memory ceiling.
 * All slopes use actual elapsed time: objects/min, or bytes/min for heapBytes.
 * Preserve all readings; additionally inspect t>=300s. A retained-growth signal
 * needs rising minima in all three settled thirds AND positive OLS slopes in
 * both settled halves. Count/byte quantization is 1, not a memory budget.
 * This rejects +1 geometry/30s, while flat, early plateau and stable cycles pass.
 * Same-anchor rows, when supplied, must identify a settled return to one anchor.
 */
export function analyzeSoak(samples) {
  const issues = [], leaks = [];
  const rules = { durationS: DURATION_S, intervalS: INTERVAL_S, expectedRows: 61, driftToleranceS: DRIFT_S,
    settledAfterS: SETTLED_S, floorWindows: 3, minimumFloorIncrease: 1,
    detection: 'Three rising settled window minima and positive slopes in both halves; same-anchor confirmation reported separately.',
    units: { geometries: 'objects/min', textures: 'objects/min', heapBytes: 'bytes/min', programs: 'objects/min' },
    memoryCeiling: null, memoryCeilingReason: 'No owner memory ceiling was supplied.' };
  if (!Array.isArray(samples)) return { ok: false, issues: ['samples must be an array'], leaks, slopes: {}, rules };
  if (samples.length !== 61) issues.push(`Expected 61 samples, received ${samples.length}`);
  const hostKeys = ['hostReadStartS', 'hostCoreReadEndS', 'hostReadEndS'];
  const hostTimed = samples.some(r => r && hostKeys.some(key => Object.hasOwn(r, key)));
  const acquisitionTimed = samples.some(r => r && Object.hasOwn(r, 'readEndS'));
  for (let i = 0; i < samples.length; i++) {
    const r = samples[i];
    if (!r || typeof r !== 'object') { issues.push(`sample ${i}: missing row`); continue; }
    if (!Number.isFinite(r.elapsedS) || r.elapsedS < 0 || Math.abs(r.elapsedS - i * INTERVAL_S) > DRIFT_S)
      issues.push(`sample ${i}: invalid elapsedS or drift exceeds 2s`);
    if (i && !(r.elapsedS > samples[i - 1]?.elapsedS)) issues.push(`sample ${i}: time must increase`);
    if (acquisitionTimed && (!Number.isFinite(r.readEndS) || r.readEndS < r.elapsedS || r.readEndS - i * INTERVAL_S > DRIFT_S))
      issues.push(`sample ${i}: acquisition did not finish within 2s`);
    // A timely renderer counter does not establish a timely CDP heap reading.
    // Host bounds include both receipts and the scheduled ownership scan.
    if (hostTimed && (hostKeys.some(key => !Number.isFinite(r[key])) ||
      Math.abs(r.hostReadStartS - i * INTERVAL_S) > DRIFT_S ||
      r.hostCoreReadEndS < r.hostReadStartS || r.hostReadEndS < r.hostCoreReadEndS ||
      r.hostReadEndS - i * INTERVAL_S > DRIFT_S))
      issues.push(`sample ${i}: incomplete, unordered or late host acquisition bounds`);
    for (const key of METRICS) if (!Number.isFinite(r[key]) || r[key] < 0 || !Number.isInteger(r[key]))
      issues.push(`sample ${i}: ${key} must be a finite nonnegative integer`);
  }
  if (samples.length && !(samples.at(-1)?.elapsedS >= DURATION_S)) issues.push('End precedes 1800s');
  if (issues.length) return { ok: false, issues, leaks, slopes: {}, rules, rows: samples.length };
  const settled = samples.filter(r => r.elapsedS >= SETTLED_S);
  const allSlopes = slopesOf(samples), settledSlopes = slopesOf(settled);
  const anchorTagged = samples.some(r => r.sameAnchor !== undefined);
  const anchorRows = settled.filter(r => r.sameAnchor === true);
  if (anchorTagged && (anchorRows.length < 4 || anchorRows.some(r => !r.anchorId) ||
    new Set(anchorRows.map(r => r.anchorId)).size !== 1)) issues.push('Incomplete settled same-anchor returns');
  const sameAnchorSlopes = anchorRows.length >= 4 ? slopesOf(anchorRows) : null;
  const windows = Array.from({ length: 3 }, (_, i) => settled.slice(Math.floor(i * settled.length / 3), Math.floor((i + 1) * settled.length / 3)));
  const details = {};
  for (const key of METRICS) {
    const floors = windows.map(rows => Math.min(...rows.map(r => r[key])));
    const half = Math.floor(settled.length / 2);
    const halves = [slope(settled.slice(0, half + 1), key), slope(settled.slice(half), key)];
    const persistent = floors[1] - floors[0] >= 1 && floors[2] - floors[1] >= 1 && halves.every(n => n > 1e-9);
    // Same-anchor returns isolate route residency. Sparse returns are diagnostic;
    // they never erase a persistent aggregate signal.
    const anchorDeltas = anchorRows.slice(1).map((r, i) => r[key] - anchorRows[i][key]);
    const anchorGrowth = anchorDeltas.length >= 3 && anchorDeltas.every(n => n >= 1);
    details[key] = { floors, halfSlopes: halves, persistent, sameAnchorDeltas: anchorDeltas, sameAnchorGrowth: anchorGrowth,
      first: samples[0][key], last: samples.at(-1)[key], warmupDelta: settled[0][key] - samples[0][key] };
    if (persistent || anchorGrowth) leaks.push({ metric: key, slope: settledSlopes[key], unit: rules.units[key],
      signal: persistent ? 'persistent settled floor growth' : 'repeated same-anchor growth', sameAnchorConfirmed: anchorGrowth });
  }
  return { ok: issues.length === 0 && leaks.length === 0, issues, leaks, slopes: allSlopes, settledSlopes, sameAnchorSlopes,
    sameAnchor: { available: sameAnchorSlopes !== null, reason: sameAnchorSlopes ? null : 'No complete same-anchor metadata supplied.',
      rows: anchorRows.length, anchorId: anchorRows[0]?.anchorId ?? null }, details, rules, rows: samples.length,
    durationS: samples.at(-1).elapsedS, maxDriftS: Math.max(...samples.map((r, i) => Math.abs(r.elapsedS - i * INTERVAL_S))) };
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.length === 1 && argv[0] === '--help') {
    console.log('node tools/qa/mac/soak_mem.mjs --out /external/evidence/capture'); return;
  }
  if (argv.length !== 2 || argv[0] !== '--out') throw new Error('Required: --out EXTERNAL_DIRECTORY');
  const root = fileURLToPath(new URL('../../../', import.meta.url));
  const out = path.resolve(argv[1]);
  const within = (base, target) => { const rel = path.relative(base, target); return rel === '' || (!rel.startsWith(`..${path.sep}`) && rel !== '..' && !path.isAbsolute(rel)); };
  if (within(root, out)) throw new Error('--out must be outside the checkout');
  fs.mkdirSync(out, { recursive: true });
  if (fs.existsSync(path.join(out, 'run.json'))) throw new Error('Refusing to overwrite an existing capture');
  const write = (name, value) => fs.writeFileSync(path.join(out, name), JSON.stringify(value, null, 2) + '\n');
  const cleanMessage = value => String(value).replace(/https?:\/\/[^\s)]+/g, u => { try { const v = new URL(u); return v.origin + v.pathname; } catch { return '[url]'; } }).slice(0, 1000);
  const errors = [], samples = [], accessFailures = [];
  let errorCount = 0, logBytes = 0, server, browser, context, page, cdp, driver, releaseGpu, access, browserOwner;
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(new Error('Capture deadline 5300s')), 5300000);
  const onSignal = () => controller.abort(new Error('Capture interrupted'));
  process.once('SIGTERM', onSignal); process.once('SIGINT', onSignal);
  const check = () => { if (controller.signal.aborted) throw controller.signal.reason; };
  const delay = ms => new Promise((resolve, reject) => {
    check(); const done = () => { controller.signal.removeEventListener('abort', abort); resolve(); };
    const timer = setTimeout(done, Math.max(0, ms));
    const abort = () => { clearTimeout(timer); reject(controller.signal.reason); };
    controller.signal.addEventListener('abort', abort, { once: true });
  });
  const bounded = async (promise, ms, label) => {
    check(); let timer, abort;
    try { return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} deadline ${ms}ms`)), ms);
      abort = () => reject(controller.signal.reason); controller.signal.addEventListener('abort', abort, { once: true });
    })]); } finally { clearTimeout(timer); controller.signal.removeEventListener('abort', abort); }
  };
  const git = (args, allowFailure = false) => {
    check(); const r = spawnSync('git', args, { cwd: root, encoding: 'utf8', timeout: 30000, maxBuffer: 8 * 1024 * 1024 });
    if (!allowFailure && (r.error || r.status !== 0)) throw new Error(`git ${args[0]} failed: ${cleanMessage(r.error?.message || r.stderr)}`);
    return r;
  };
  const event = (kind, data) => { const row = { at: new Date().toISOString(), kind, ...data }; fs.appendFileSync(path.join(out, 'events.jsonl'), JSON.stringify(row) + '\n'); };
  const recordError = (kind, message) => { errorCount++; if (errors.length < 200) errors.push({ at: new Date().toISOString(), kind, message: cleanMessage(message) }); };
  const run = { schema: 'NX139/1', sourceSha: SOURCE_SHA, startedAt: new Date().toISOString(), status: 'RUNNING',
    machine: { platform: os.platform(), arch: os.arch(), release: os.release(), cpu: os.cpus()[0]?.model ?? null, memoryBytes: os.totalmem() },
    browser: null, tier: null, gpu: null, effectiveProfile: null, configId: null, samples: 0,
    restrictions: { noReload: true, noForcedGC: true, noCacheClears: true, phoneMeasurement: false },
    unsupported: { ownerMemoryCeiling: { value: null, reason: 'No owner memory ceiling supplied.' } } };
  write('run.json', run);
  try {
    if (process.platform !== 'darwin' || process.arch !== 'arm64') throw new Error('Requires native arm64 macOS');
    if (!process.env.CHROME_PATH) throw new Error('CHROME_PATH is required on darwin');
    const probe = args => {
      const result = spawnSync('ioreg', args, { encoding: 'utf8', timeout: 10000, maxBuffer: 4 * 1024 * 1024 });
      if (result.error || result.status !== 0) throw new Error('HOST_ENV: display/session probe failed');
      return result.stdout;
    };
    const session = probe(['-n', 'Root', '-d', '1', '-l']);
    const consoleUsers = session.match(/"IOConsoleUsers" = (.*)/)?.[1];
    const display = probe(['-r', '-c', 'IOMobileFramebuffer', '-d', '1', '-l']);
    const displayPowerStates = [...new Set([...display.matchAll(/"IOPowerManagement" = (\{[^\n]+\})/g)].map(m => m[1]))];
    const hostPreflight = { at: new Date().toISOString(),
      unlocked: !!consoleUsers && /"IOConsoleLocked" = No/.test(session) && !/CGSSessionScreenIsLocked/.test(consoleUsers),
      screenLockKeyAbsent: !!consoleUsers && !/CGSSessionScreenIsLocked/.test(consoleUsers),
      displayAwake: displayPowerStates.some(state => /"CurrentPowerState"=1/.test(state)), displayPowerStates };
    write('host-preflight.json', hostPreflight); run.hostPreflight = hostPreflight;
    if (!hostPreflight.unlocked || !hostPreflight.displayAwake)
      throw new Error(`HOST_ENV: unlocked=${hostPreflight.unlocked} displayAwake=${hostPreflight.displayAwake}`);
    const measured = ['js', 'css', 'server', 'lib', 'content', 'assets', 'assets_lite', 'sw.js', 'index.html', 'packages'];
    if (git(['diff', '--name-only', SOURCE_SHA, '--', ...measured]).stdout.trim()) throw new Error('Measured game inputs differ from dispatch SHA');
    const source = git(['show', `${SOURCE_SHA}:js/assets.js`]).stdout;
    const pins = [...source.matchAll(/^export const ASSETS_SHA\s*=\s*['"]([a-f0-9]{40})['"]/gm)].map(m => m[1]);
    if (pins.length !== 1) throw new Error('Expected one pinned ASSETS_SHA');
    const pin = pins[0];
    const commit = git(['rev-parse', '--verify', `${pin}^{commit}`], true);
    const provenance = { pin, localCommit: commit.status === 0 ? commit.stdout.trim() : null, refs: [] };
    for (const ref of ['refs/heads/assets-storage', 'refs/remotes/origin/assets-storage']) {
      const r = git(['merge-base', '--is-ancestor', pin, ref], true);
      provenance.refs.push({ ref, exit: r.status, error: r.status === 0 ? null : cleanMessage(r.stderr) });
    }
    write('asset-provenance.json', provenance);
    if (!provenance.localCommit || !provenance.refs.some(r => r.exit === 0))
      throw new Error('ASSET_PROVENANCE: pinned commit must be local and an ancestor of a local assets-storage ref; no fetch or substitution permitted');
    run.assetsSha = pin;

    // Cache publication is per SHA, streamed, atomic, and has one 900s budget.
    const cacheRoot = path.join(process.env.HPW_WORK || '/Users/macstudio/hp-world-work', 'macq/asset-cache');
    const cache = path.join(cacheRoot, pin), publication = `${cache}.publish.lock`;
    const assetEnd = Date.now() + 900000;
    const complete = () => { try { return fs.readFileSync(path.join(cache, '.complete'), 'utf8').trim() === pin &&
      ['assets', 'assets_lite'].every(p => fs.statSync(path.join(cache, p)).isDirectory()); } catch { return false; } };
    fs.mkdirSync(cacheRoot, { recursive: true });
    let publishing = false, temp;
    try {
      while (!complete()) {
        check(); if (Date.now() >= assetEnd) throw new Error('Asset publication exceeded 900s');
        try { fs.mkdirSync(publication); publishing = true; break; }
        catch (e) { if (e.code !== 'EEXIST') throw e; await delay(250); }
      }
      if (publishing && !complete()) {
        if (fs.existsSync(cache)) throw new Error('Existing cache is incomplete; refusing to replace it');
        temp = fs.mkdtempSync(path.join(cacheRoot, `.${pin}-${process.pid}-`));
        const archive = spawn('git', ['archive', pin, 'assets/', 'assets_lite/'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
        const extract = spawn('tar', ['-x', '-f', '-', '-C', temp], { stdio: ['pipe', 'ignore', 'pipe'] });
        let diagnostic = '';
        for (const child of [archive, extract]) child.stderr.on('data', b => { diagnostic = (diagnostic + b.toString()).slice(-4000); });
        const children = [archive, extract];
        const kill = () => { for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM'); };
        const timer = setTimeout(kill, Math.max(1, assetEnd - Date.now()));
        controller.signal.addEventListener('abort', kill, { once: true });
        const exits = children.map(child => new Promise((resolve, reject) => { child.once('error', reject); child.once('close', code => code === 0 ? resolve() : reject(new Error(`Asset stream exit ${code}: ${diagnostic}`))); }));
        try { await bounded(Promise.all([pipeline(archive.stdout, extract.stdin), ...exits]), Math.max(1, assetEnd - Date.now()), 'Asset stream'); }
        finally {
          clearTimeout(timer); controller.signal.removeEventListener('abort', kill); kill();
          const escalation = setTimeout(() => { for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL'); }, 3000);
          try { await Promise.allSettled(exits); } finally { clearTimeout(escalation); }
        }
        check(); if (Date.now() >= assetEnd) throw new Error('Asset extraction exceeded 900s');
        if (!['assets', 'assets_lite'].every(p => fs.statSync(path.join(temp, p)).isDirectory())) throw new Error('Both asset trees are required');
        fs.writeFileSync(path.join(temp, '.complete'), pin + '\n'); fs.renameSync(temp, cache); temp = null;
      }
    } finally { if (temp) fs.rmSync(temp, { recursive: true, force: true }); if (publishing) fs.rmdirSync(publication); }
    event('assets', { pin, cache, complete: complete() });

    const { acquireGpu, gpuChromeArgs } = await import('../gpulock.mjs');
    const { PW_URL } = await import('../pw.mjs');
    const { chromium } = await import(PW_URL);
    const incoming = JSON.parse(process.env.HPW_MAC_GPU_LEASE || 'null');
    const lockRoot = path.resolve(process.env.HPW_MAC_LOCK_ROOT || path.join(process.env.HPW_WORK || '/Users/macstudio/hp-world-work', '.locks'));
    const slots = ['', '-2', '-3'].map(s => path.join(lockRoot, `apple-gpu.lock${s}`));
    const ownSlot = slots.find(s => incoming?.dir && within(s, path.resolve(incoming.dir)) && path.relative(s, path.resolve(incoming.dir)).split(path.sep).every(p => !p || p === 'child'));
    if (!ownSlot) throw new Error('An inherited Apple GPU lease is required');
    const incomingOwner = JSON.parse(fs.readFileSync(path.join(incoming.dir, 'owner.json'), 'utf8'));
    if (incomingOwner.pid !== incoming.pid || incomingOwner.token !== incoming.token) throw new Error('Inherited GPU lease no longer matches its owner');
    process.kill(incoming.pid, 0);
    const acquiring = acquireGpu('NX139 streaming memory soak', 180000);
    acquiring.then(release => { if (controller.signal.aborted) release(); }).catch(() => {});
    releaseGpu = await bounded(acquiring, 185000, 'GPU lease');
    if (!within(ownSlot, releaseGpu.lockDir || releaseGpu.lease?.dir || '')) throw new Error('GPU lease was not inherited from the own slot');
    const chromeArgs = [...gpuChromeArgs(), '--ignore-gpu-blocklist', '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--no-first-run', '--no-default-browser-check'];
    if (!chromeArgs.includes('--use-angle=metal') || chromeArgs.some(a => /swiftshader|d3d11/i.test(a))) throw new Error('Metal GPU arguments are required');
    const contention = () => {
      const observed = slots.filter(s => s !== ownSlot).map(slot => {
        try {
          const name = path.join(slot, 'owner.json');
          if (fs.statSync(name).size > 65536) throw new Error('owner state too large');
          const owner = JSON.parse(fs.readFileSync(name, 'utf8'));
          if (!Number.isSafeInteger(owner.pid) || owner.pid < 1 || typeof owner.token !== 'string' || !owner.token || owner.token.length > 128) throw new Error('invalid owner state');
          const pids = [...new Set([owner.pid, ...(Array.isArray(owner.pids) ? owner.pids : [])])].filter(p => Number.isSafeInteger(p) && p > 0);
          let unknown = false;
          const livePids = pids.filter(pid => { try { process.kill(pid, 0); return true; } catch (e) { if (e.code !== 'ESRCH') unknown = true; return false; } });
          // These are non-authentication lease identifiers explicitly requested by NX139.
          return { slot: path.basename(slot), state: livePids.length ? 'live' : unknown ? 'unknown' : 'observed-nonlive', pid: owner.pid, token: owner.token, pids, livePids };
        } catch (e) { return { slot: path.basename(slot), state: 'unknown', reason: e.code || cleanMessage(e.message), pid: null, token: null, pids: [], livePids: [] }; }
      });
      return { gpuContention: observed.some(r => r.state === 'live') ? true : observed.some(r => r.state === 'unknown') ? null : false,
        excludedOwnSlot: path.basename(ownSlot), observed, interpretation: 'Missing/unreadable is unknown; timing is not isolated. Memory readings are retained.' };
    };

    const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.map': 'application/json', '.wasm': 'application/wasm',
      '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.ktx2': 'image/ktx2', '.bin': 'application/octet-stream', '.gz': 'application/gzip',
      '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif',
      '.avif': 'image/avif', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
      '.mp4': 'video/mp4', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.txt': 'text/plain; charset=utf-8' };
    access = fs.createWriteStream(path.join(out, 'access.jsonl'), { flags: 'wx' });
    access.on('error', e => controller.abort(e));
    server = http.createServer(async (req, res) => {
      let urlPath = '/', status = 500;
      res.setHeader('Cache-Control', 'no-store');
      let logged = false;
      const log = () => {
        if (logged) return; logged = true;
        const row = { at: new Date().toISOString(), path: urlPath, status: res.statusCode };
        const line = JSON.stringify(row) + '\n'; logBytes += Buffer.byteLength(line);
        if (logBytes > 32 * 1024 * 1024) controller.abort(new Error('Access log exceeded bound'));
        else access.write(line);
        if (row.status >= 400 && accessFailures.length < 500) accessFailures.push(row);
      };
      res.once('finish', log); res.once('close', log);
      try {
        urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        if (!urlPath.startsWith('/') || /[\\\0]/.test(urlPath) || urlPath.split('/').includes('..')) { status = 403; throw new Error('invalid path'); }
        const relative = urlPath === '/' ? 'index.html' : urlPath.slice(1);
        if (!['GET', 'HEAD'].includes(req.method)) { status = 405; throw new Error('method'); }
        let filename;
        const bases = [root, ...(/^(assets|assets_lite)\//.test(relative) ? [cache] : [])];
        for (const base of bases) {
          const candidate = path.resolve(base, relative); if (!within(base, candidate)) { status = 403; throw new Error('path containment'); }
          try { const real = await fs.promises.realpath(candidate); if (!within(await fs.promises.realpath(base), real)) { status = 403; throw new Error('symlink containment'); }
            if ((await fs.promises.stat(real)).isFile()) { filename = real; break; }
          } catch (e) { if (!['ENOENT', 'ENOTDIR'].includes(e.code)) throw e; }
        }
        if (!filename) { status = 404; throw new Error('missing'); }
        const stat = await fs.promises.stat(filename);
        res.writeHead(200, { 'Content-Type': mime[path.extname(filename).toLowerCase()] || 'application/octet-stream', 'Content-Length': stat.size });
        if (req.method === 'HEAD') res.end(); else await pipeline(fs.createReadStream(filename), res);
      } catch { if (!res.headersSent) { res.writeHead(status); res.end(); } else res.destroy(); }
    });
    server.requestTimeout = 15000; server.headersTimeout = 10000; server.timeout = 30000;
    await bounded(new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); }), 10000, 'Static server');
    const port = server.address().port;
    const url = `http://127.0.0.1:${port}/index.html?qa=1&gfx2=core&qaTier=1&qaProfile=T1&v2=1&cityx=1&server=off&time=10:00&timefreeze=1&weather=clear`;
    const launch = chromium.launch({ executablePath: process.env.CHROME_PATH, headless: false, args: chromeArgs, timeout: 120000 });
    // A signal while launch is pending must also close a late successful launch.
    launch.then(br => { if (controller.signal.aborted) return br.close(); }).catch(() => {});
    browser = await bounded(launch, 125000, 'Chromium launch');
    driver = await browser.newBrowserCDPSession();
    const processInfo = await bounded(driver.send('SystemInfo.getProcessInfo'), 10000, 'Owned browser PID');
    const browserPid = processInfo.processInfo.find(p => p.type === 'browser')?.id;
    if (!Number.isSafeInteger(browserPid) || browserPid <= 0) throw new Error('Cannot identify owned Chromium PID');
    const browserStart = spawnSync('ps', ['-p', String(browserPid), '-o', 'lstart='], { encoding: 'utf8', timeout: 5000 });
    if (browserStart.status !== 0 || !browserStart.stdout.trim()) throw new Error('Cannot identify owned Chromium start time');
    browserOwner = { pid: browserPid, start: browserStart.stdout.trim() }; releaseGpu.track?.(browserPid);
    run.browser = { version: browser.version(), renderer: null, devices: null, args: chromeArgs, owner: browserOwner };
    const seed = 0x139;
    context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    await context.route('**/*', route => {
      const requestURL = new URL(route.request().url());
      return requestURL.origin === new URL(url).origin ? route.continue() : route.abort('blockedbyclient');
    });
    await context.addInitScript(value => { let state = value >>> 0; Math.random = () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; }; }, seed);
    page = await context.newPage(); page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(120000);
    page.on('pageerror', e => recordError('pageerror', e.message));
    page.on('console', m => { if (m.type() === 'error') recordError('console', m.text()); });
    page.on('crash', () => controller.abort(new Error('Page crashed')));
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => !!window.__hp?.teleport && !!window.__hp?.cityx, null, { timeout: 300000 });
    await bounded(page.evaluate(async () => {
      const { on } = await import('/js/gamehooks.js');
      window.__nx139 = { offContext: null, ctx: null, active: null, offCamera: null };
      __nx139.offContext = on('frame', (_dt, _time, ctx) => { if (ctx?.scene === __hp.scene) { __nx139.ctx = ctx; __nx139.offContext(); } });
    }), 30000, 'Frame context subscription');
    await page.locator('#appearanceChoice [data-gender="male"]').click();
    await page.locator('#startBtn').click();
    await page.waitForFunction(() => document.getElementById('titleScreen')?.classList.contains('hidden') && !!window.__nx139?.ctx, null, { timeout: 180000 });
    const readiness = await bounded(page.evaluate(async () => {
      const { whenV2Ready, getV2Enabled } = await import('/js/v2/registry.js');
      const ready = await whenV2Ready(__nx139.ctx);
      if (!getV2Enabled() || ready?.enabled !== true) throw new Error('Enabled v2 readiness failed');
      if (!__hp.cityx || __hp.cityxError || !__hp.cityx.stats().ready) throw new Error(`CITYX not loaded: ${__hp.cityxError || 'not ready'}`);
      const config = __hp.gfx.pipeline.describe();
      if (__hp.tier !== 1 || config.profile !== 'T1') throw new Error('Expected actual tier 1/profile T1');
      __hp.pinQuality(true); __hp.gfx.stats.split(false);
      __hp.gfx.stats.start({ cap: () => __hp.gfx.pipeline.describe().frameCap });
      return { enabled: true, cityx: __hp.cityx.stats(), tier: __hp.tier, gpu: __hp.gpu, pipeline: config };
    }), 180000, 'Enabled v2 readiness');
    Object.assign(run, { tier: readiness.tier, gpu: readiness.gpu, effectiveProfile: readiness.pipeline, readiness });
    // Fresh enabled-v2 sessions open an origin picker after Start. Complete its
    // real control before warming, then close the introductory scene through
    // its existing Close control. No storage or game state is fabricated.
    const originStart = page.locator('.v2-origin [data-origin-focus="start"]');
    await originStart.waitFor({ state: 'attached', timeout: 30000 });
    if (!await originStart.isEnabled()) throw new Error('Origin Start control is disabled');
    // The pinned picker can put its footer outside this viewport. Dispatch the
    // control's click handler rather than changing layout or gameplay sources.
    await originStart.dispatchEvent('click');
    await page.waitForFunction(() => !document.querySelector('.v2-origin-layer'), null, { timeout: 30000 });
    await page.locator('#v2-story-scene:not([hidden])').waitFor({ state: 'attached', timeout: 30000 });
    await page.locator('#v2-story-scene > button').first().dispatchEvent('click');
    await page.waitForFunction(() => document.getElementById('v2-story-scene')?.hidden === true, null, { timeout: 10000 });
    readiness.onboarding = await bounded(page.evaluate(async () => {
      const { solo } = await import('/js/v2/registry.js');
      const origin = solo('origin')?.state()?.origin;
      if (origin !== 'sinh_vien' || document.querySelector('.v2-origin-layer')) throw new Error('Origin selection failed');
      return { appearance: 'male', origin, titleHidden: document.getElementById('titleScreen')?.classList.contains('hidden'),
        originControl: 'click event on existing Start control; footer outside viewport', introClosed: true };
    }), 10000, 'Onboarding verification');
    event('onboarding', readiness.onboarding);
    const system = await bounded(driver.send('SystemInfo.getInfo'), 10000, 'GPU identity after game context');
    const renderer = system.gpu?.auxAttributes?.glRenderer || '';
    Object.assign(run.browser, { renderer, devices: system.gpu?.devices ?? [] });
    if (!/Metal/i.test(renderer) || /swiftshader|llvmpipe|software/i.test(renderer)) throw new Error(`Hardware Metal renderer required: ${renderer}`);
    if (!/Apple/i.test(readiness.gpu) || /software|swiftshader/i.test(readiness.gpu)) throw new Error('Actual __hp.gpu must identify Apple hardware');

    // Use authored navigation segments, not guessed coordinates or high cameras.
    const extra = ['4,0', '5,1', '6,2'].map((key, i) => {
      const filename = `content/cityx/${key.replace(',', '_')}.json.gz`;
      const raw = fs.readFileSync(path.join(root, filename)), data = JSON.parse(zlib.gunzipSync(raw));
      const [tx, tz] = key.split(',').map(Number);
      const candidates = data.nav.map((n, index) => ({ x: (n[0] + n[2]) / 2, z: (n[1] + n[3]) / 2,
        yaw: Math.atan2(n[2] - n[0], n[3] - n[1]), height: 1.6, pitch: 0, index }))
        .filter(p => Math.floor(p.x / 450) === tx && Math.floor(p.z / 450) === tz)
        .sort((a, b) => Math.hypot(a.x - (tx + .5) * 450, a.z - (tz + .5) * 450) - Math.hypot(b.x - (tx + .5) * 450, b.z - (tz + .5) * 450) || a.index - b.index);
      if (!candidates.length) throw new Error(`Missing authored navigation in ${key}`);
      return { id: `X${i + 1}`, kind: 'cityx', ...candidates[0], source: `${filename}:nav[${candidates[0].index}]`,
        sourceHash: crypto.createHash('sha256').update(raw).digest('hex'), tile: key };
    });
    const route = await bounded(page.evaluate(async extra => {
      const { resolveRoute } = await import('/js/gfx/bench_route.js');
      const { CITYX_BOUNDS } = await import('/js/cityx_policy.js');
      const { groundHeight } = await import('/js/terrain.js');
      const core = resolveRoute().filter(s => /^C[1-7]$/.test(s.id)).map(s => ({ id: s.id, kind: s.anchor.kind, ...s.cameras.walk,
        source: 'js/gfx/bench_route.js:25-38 resolveRoute().cameras.walk', anchor: s.anchor }));
      for (const p of extra) {
        if (p.x <= CITYX_BOUNDS.minX || p.x >= CITYX_BOUNDS.maxX || p.z <= CITYX_BOUNDS.minZ || p.z >= CITYX_BOUNDS.maxZ ||
          Math.hypot(p.x - core[0].x, p.z - core[0].z) < 900) throw new Error('CITYX route must be in bounds and >=900m from start');
      }
      const route = [...core.slice(0, 2), ...extra, ...core.slice(2)];
      __nx139.offCamera = (await import('/js/gamehooks.js')).on('camera', () => {
        const c = __nx139.active; if (!c) return;
        const y = groundHeight(c.x, c.z) + c.height;
        __hp.camera.position.set(c.x, y, c.z); __hp.camera.lookAt(c.x + Math.sin(c.yaw), y, c.z + Math.cos(c.yaw));
      });
      return { anchors: route, bounds: CITYX_BOUNDS, dwellS: 30, loopS: 300,
        conditions: { time: '10:00', frozen: true, weather: 'clear' }, cameraSource: 'walk; groundHeight + authored height; gamehooks camera hook' };
    }, extra), 30000, 'Route setup');
    const config = { viewport: { width: 1280, height: 720 }, dpr: 1, flags: new URL(url).search.slice(1), storage: 'fresh empty browser context; no clears',
      seed, weather: 'clear', time: '10:00 frozen', onboarding: readiness.onboarding, route, pipeline: readiness.pipeline, browserArgs: chromeArgs };
    run.configId = crypto.createHash('sha256').update(JSON.stringify(config)).digest('hex'); run.config = config;
    write('route.json', route); write('run.json', run);
    const move = async anchor => {
      const movement = await bounded(page.evaluate(c => {
        __nx139.active = c; __hp.teleport(c.x, c.z, c.yaw, c.pitch, .1); __nx139.movedAtMs = performance.now();
        return { browserMovedAtMs: __nx139.movedAtMs, position: { x: __hp.pState.pos.x, y: __hp.pState.pos.y, z: __hp.pState.pos.z } };
      }, anchor), 10000, 'Route teleport');
      event('teleport', { anchorId: anchor.id, ...movement });
    };
    const position = () => page.evaluate(() => ({ x: __hp.pState.pos.x, y: __hp.pState.pos.y, z: __hp.pState.pos.z,
      camera: __hp.camera.position.toArray(), cityx: __hp.cityx.stats(), cityxError: __hp.cityxError ?? null,
      top: __nx139.active?.kind === 'cityx' ? __hp.cityx.topAt(__hp.pState.pos.x, __hp.pState.pos.z) : __hp.footprints.topAt(__hp.pState.pos.x, __hp.pState.pos.z) }));
    for (const anchor of [...route.anchors, route.anchors[0]]) {
      await move(anchor); await delay(30000);
      const state = await bounded(position(), 10000, 'Warm streaming state');
      // Keep the actual failed observation as well as successful checkpoints.
      // A compound guard alone cannot distinguish collision drift from a loader error.
      event('warm-observation', { anchorId: anchor.id, requested: anchor, state });
      if (Math.hypot(state.x - anchor.x, state.z - anchor.z) > 2 || state.cityxError || state.cityx.error ||
        state.cityx.errors?.length || state.cityx.fatal || state.cityx.disabled || !state.cityx.ready)
        throw new Error(`Invalid warm route position or CITYX state at ${anchor.id}`);
      if (anchor.kind === 'cityx' && (!state.cityx.keys.includes(anchor.tile) || state.top > state.y + 1)) throw new Error(`CITYX waypoint not loaded/navigable: ${anchor.id}`);
      event('warm-anchor', { anchorId: anchor.id, requested: anchor, state });
      if (anchor.id === 'X2') await page.screenshot({ path: path.join(out, 'warm-cityx.png'), timeout: 20000 });
    }
    cdp = await context.newCDPSession(page); await bounded(cdp.send('Performance.enable'), 10000, 'CDP metrics');
    // t=0 follows one complete warm route and 30s at the identical C1 anchor.
    const zeroBrowser = await bounded(page.evaluate(() => performance.now()), 10000, 'Sample epoch');
    const zero = performance.now(); run.zeroAt = new Date().toISOString(); run.zeroBrowserMs = zeroBrowser;
    for (let i = 0; i <= 60; i++) {
      await delay(zero + i * 30000 - performance.now()); check();
      const index = i % route.anchors.length, anchor = route.anchors[index];
      const readStart = performance.now();
      const [reading, metrics] = await bounded(Promise.all([
        page.evaluate(() => {
          const h = __hp, started = performance.now();
          const memory = { ...h.renderer.info.memory }, programs = h.renderer.info.programs.length;
          return { browserReadAtMs: started, geometries: memory.geometries, textures: memory.textures, programs,
            dwellS: (started - __nx139.movedAtMs) / 1000,
            tier: h.tier, gpu: h.gpu, pipeline: h.gfx.pipeline.describe(), position: { x: h.pState.pos.x, y: h.pState.pos.y, z: h.pState.pos.z },
            camera: h.camera.position.toArray(), cityx: h.cityx.stats(), cityxError: h.cityxError ?? null,
            stats: h.gfx.stats.window(30000), statsLatest: h.gfx.stats.sample() };
        }), cdp.send('Performance.getMetrics')
      ]), 15000, 'Scheduled sample');
      const coreReadEnd = performance.now(), observed = contention();
      // Heap/counters precede transient allocations made by the ownership scan.
      const ownership = await bounded(page.evaluate(async () => {
          const h = __hp, started = performance.now();
          const { subsystemOf, tagRoots } = await import('/js/gfx/subsys.js');
          tagRoots(h.scene, h);
          const resources = new Map();
          const add = (kind, resource, owner) => {
            if (!resource?.uuid) return;
            const key = `${kind}:${resource.uuid}`;
            if (!resources.has(key)) resources.set(key, { kind, owners: new Set() });
            resources.get(key).owners.add(owner === 'other' ? 'unattributed' : owner);
          };
          const textures = (v, owner, seen = new Set(), depth = 0) => {
            if (!v || typeof v !== 'object' || seen.has(v) || depth > 6) return; seen.add(v);
            if (v.isTexture) { add('textures', v, owner); return; }
            if (ArrayBuffer.isView(v) || v.isObject3D) return;
            for (const value of Object.values(v)) textures(value, owner, seen, depth + 1);
          };
          h.scene.traverse(o => {
            const owner = subsystemOf(o); add('geometries', o.geometry, owner);
            const list = [o.material, o.customDepthMaterial, o.customDistanceMaterial].flat().filter(Boolean);
            for (const m of list) { add('materials', m, owner); textures(m, owner); }
            add('textures', o.skeleton?.boneTexture, owner);
          });
          add('textures', h.scene.background, 'unattributed'); add('textures', h.scene.environment, 'unattributed');
          const buckets = { unattributed: { geometries: 0, textures: 0, materials: 0 } }, sharedOwners = {};
          for (const r of resources.values()) {
            const owner = r.owners.size === 1 ? [...r.owners][0] : 'shared';
            buckets[owner] ||= { geometries: 0, textures: 0, materials: 0 }; buckets[owner][r.kind]++;
            if (owner === 'shared') { const key = [...r.owners].sort().join('+'); sharedOwners[key] = (sharedOwners[key] || 0) + 1; }
          }
          const ended = performance.now();
          return { buckets, sharedOwners, resourceCount: resources.size, browserScanAtMs: started, browserScanEndMs: ended, scanMs: ended - started,
            scope: 'Scene-reachable UUIDs, globally deduplicated; shared UUIDs counted once; renderer-only pools/programs are not inferred.' };
      }), 15000, 'Scheduled ownership scan');
      const readEnd = performance.now();
      const heap = metrics.metrics.find(m => m.name === 'JSHeapUsedSize');
      const elapsedS = (reading.browserReadAtMs - zeroBrowser) / 1000;
      // Both actual browser timestamp and host receipt bounds are retained. No
      // synthetic timestamp or interpolation can hide a stalled renderer/driver.
      const row = { ...reading, ownership, heapBytes: heap?.value ?? null, elapsedS, scheduledS: i * 30,
        driftS: elapsedS - i * 30, readEndS: (ownership.browserScanEndMs - zeroBrowser) / 1000,
        hostReadStartS: (readStart - zero) / 1000, hostCoreReadEndS: (coreReadEnd - zero) / 1000, hostReadEndS: (readEnd - zero) / 1000,
        readDurationMs: readEnd - readStart, heapCdpTimestamp: metrics.metrics.find(m => m.name === 'Timestamp')?.value ?? null,
        heapSource: 'CDP Performance.getMetrics.JSHeapUsedSize; no forced GC', index: i, sourceSha: SOURCE_SHA,
        machine: run.machine, browser: run.browser, configId: run.configId, effectiveProfile: reading.pipeline,
        anchorId: anchor.id, sameAnchor: index === 0, routeIndex: index, loop: Math.floor(i / route.anchors.length),
        expectedPosition: { x: anchor.x, z: anchor.z }, errors: { count: errorCount, retained: errors.length }, ...observed };
      samples.push(row); fs.appendFileSync(path.join(out, 'samples.jsonl'), JSON.stringify(row) + '\n');
      run.samples = samples.length; write('run.json', run);
      if (reading.tier !== 1 || reading.pipeline.profile !== 'T1' || !reading.gpu || reading.cityxError || reading.cityx.error ||
        reading.cityx.errors?.length || reading.cityx.fatal || reading.cityx.disabled || !reading.cityx.ready)
        recordError('sample-state', `Unexpected tier/profile/GPU/CITYX at sample ${i}`);
      if (Math.hypot(reading.position.x - anchor.x, reading.position.z - anchor.z) > 2) recordError('route-position', `Position drift at sample ${i}`);
      if (anchor.kind === 'cityx' && !reading.cityx.keys.includes(anchor.tile)) recordError('streaming-state', `CITYX tile ${anchor.tile} missing at sample ${i}`);
      if (i % 10 === 0) await page.screenshot({ path: path.join(out, `milestone-${String(i * 30).padStart(4, '0')}.png`), timeout: 20000 });
      console.log(`NX139_SAMPLE index=${i} elapsedS=${row.elapsedS.toFixed(3)} driftS=${row.driftS.toFixed(3)} anchor=${anchor.id} contention=${row.gpuContention}`);
      if (i < 60) await move(route.anchors[(index + 1) % route.anchors.length]);
    }
    const analysis = analyzeSoak(samples);
    write('analysis.json', analysis);
    run.status = analysis.ok && errorCount === 0 && accessFailures.length === 0 ? 'GO' : 'NO-GO';
    run.reason = run.status === 'GO' ? null : 'Leak signal, invalid samples, runtime errors or HTTP errors; inspect retained evidence.';
    run.analysis = analysis;
  } catch (e) {
    run.status = 'NO-GO'; run.reason = cleanMessage(e.message); event('failure', { reason: run.reason });
  } finally {
    // Cleanup owns only this context, browser, HTTP listener and nested lease.
    const cleanup = async (action, ms, label) => {
      let timer;
      try { await Promise.race([action(), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} cleanup timeout`)), ms); })]); }
      catch (e) { recordError('cleanup', e.message); run.status = 'NO-GO'; run.reason ||= cleanMessage(e.message); }
      finally { clearTimeout(timer); }
    };
    if (page && !page.isClosed()) await cleanup(() => page.evaluate(() => { window.__nx139?.offContext?.(); window.__nx139?.offCamera?.(); window.__hp?.gfx?.stats?.stop(); }), 3000, 'Observers');
    if (cdp) await cleanup(() => cdp.detach(), 3000, 'Page CDP');
    if (driver) await cleanup(() => driver.detach(), 3000, 'Browser CDP');
    if (context) await cleanup(() => context.close(), 5000, 'Context');
    if (browser) await cleanup(() => browser.close(), 10000, 'Browser');
    if (browserOwner) {
      const ownedAlive = () => {
        const r = spawnSync('ps', ['-p', String(browserOwner.pid), '-o', 'lstart='], { encoding: 'utf8', timeout: 5000 });
        return r.status === 0 && r.stdout.trim() === browserOwner.start;
      };
      if (ownedAlive()) {
        recordError('cleanup', 'Browser close did not reap the owned Chromium PID'); run.status = 'NO-GO'; run.reason ||= 'Owned browser cleanup required signals';
        const signalOwned = signal => { try { process.kill(browserOwner.pid, signal); } catch (e) { if (e.code !== 'ESRCH') recordError('cleanup', e.message); } };
        signalOwned('SIGTERM'); await new Promise(r => setTimeout(r, 1000));
        if (ownedAlive()) signalOwned('SIGKILL');
        const until = Date.now() + 5000;
        while (ownedAlive() && Date.now() < until) await new Promise(r => setTimeout(r, 100));
        run.browserReaped = !ownedAlive();
      }
    }
    if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
    if (access) await new Promise(resolve => access.end(resolve));
    releaseGpu?.(); clearTimeout(deadline); process.removeListener('SIGTERM', onSignal); process.removeListener('SIGINT', onSignal);
    run.endedAt = new Date().toISOString(); run.samples = samples.length; run.errorCount = errorCount;
    if (!run.analysis) { run.analysis = analyzeSoak(samples); write('analysis.json', run.analysis); }
    if (!samples.length) run.unsupported.runtimeMeasurements = { value: null, reason: run.reason || 'No samples captured' };
    write('errors.json', { count: errorCount, retained: errors, truncated: errorCount > errors.length });
    write('http-errors.json', accessFailures); write('run.json', run);
    console.log(`NX139 status=${run.status} samples=${samples.length} reason=${run.reason || 'none'}`);
    if (run.status !== 'GO') process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
