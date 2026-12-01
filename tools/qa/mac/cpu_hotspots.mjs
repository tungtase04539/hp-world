#!/usr/bin/env node
/** Page-main-thread CPU sampling on native macOS. Importing is inert. */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { gzipSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HOTSPOT_SCHEMA = 'cpu-hotspots/1';
const median = values => {
  const a = [...values].sort((x, y) => x - y), m = Math.floor(a.length / 2);
  return a.length ? (a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2) : null;
};
const percentile = (values, p) => {
  const a = values.filter(Number.isFinite).sort((x, y) => x - y);
  return a.length ? a[Math.max(0, Math.ceil(a.length * p) - 1)] : null;
};

/** timeDeltas are microseconds charged to the corresponding sampled leaf.
 * Denominator is all sampled self time except (idle), including native/GC time.
 * Node IDs may differ or multiple nodes may describe the same function.
 */
export function selfTimes(profile) {
  if (!Array.isArray(profile?.nodes) || !Array.isArray(profile.samples) || !Array.isArray(profile.timeDeltas) ||
      profile.samples.length !== profile.timeDeltas.length) throw new TypeError('Profile samples/timeDeltas must have equal lengths');
  const nodes = new Map(profile.nodes.map(node => [node.id, node]));
  const functions = Object.create(null);
  let elapsedUs = 0;
  const normalization = { reordered: false, negativeDeltas: 0, negativeDeltaUs: 0 };
  const samples = profile.samples.map((id, i) => {
    const delta = profile.timeDeltas[i];
    if (!Number.isFinite(delta)) throw new TypeError('Invalid sample time delta');
    elapsedUs += delta;
    if (elapsedUs < 0) throw new TypeError('Sample time delta precedes profile start');
    if (delta < 0) { normalization.negativeDeltas++; normalization.negativeDeltaUs -= delta; }
    return { id, at: elapsedUs, delta };
  });
  if (normalization.negativeDeltas) {
    // Preserve cumulative sample timestamps and total elapsed time. Sorting
    // out-of-order timestamps yields nonnegative intervals without clamping,
    // dropping samples, or adding time. Raw cpuprofiles remain unchanged.
    if (samples.some(sample => sample.at > elapsedUs)) throw new TypeError('Sample time delta ends before a prior timestamp');
    samples.sort((a, b) => a.at - b.at);
    let previous = 0;
    for (const sample of samples) { sample.delta = sample.at - previous; previous = sample.at; }
    normalization.reordered = true;
  }
  let totalUs = 0, idleUs = 0;
  for (const sample of samples) {
    const node = nodes.get(sample.id), delta = sample.delta;
    if (!node?.callFrame) throw new TypeError(`Unknown sampled node ${sample.id}`);
    const frame = node.callFrame;
    const name = frame.functionName || '(anonymous)';
    if (name === '(idle)') { idleUs += delta; continue; }
    const url = frame.url || '', line = frame.lineNumber ?? -1, column = frame.columnNumber ?? -1;
    const key = `${url}:${line}:${column}:${name}`;
    const row = functions[key] ||= { key, url, line, column, name, selfMs: 0, share: 0 };
    row.selfMs += delta; totalUs += delta;
  }
  for (const row of Object.values(functions)) { row.share = totalUs ? row.selfMs / totalUs : 0; row.selfMs /= 1000; }
  return { totalMs: totalUs / 1000, idleMs: idleUs / 1000, functions, normalization };
}

/** Only local-origin or relative repo module/entry paths are attributable.
 * CDP lines/columns are zero based; displayed file lines are one based.
 */
export function repoLocation(url, line) {
  if (typeof url !== 'string' || !Number.isInteger(line) || line < 0) return null;
  let pathname;
  try {
    if (/^https?:\/\//i.test(url)) {
      const parsed = new URL(url);
      if (!['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname) || parsed.username || parsed.password) return null;
      pathname = decodeURIComponent(parsed.pathname).replace(/^\//, '');
    } else {
      if (/^[a-z][a-z\d+.-]*:/i.test(url) || url.startsWith('//')) return null;
      pathname = decodeURIComponent(url.split(/[?#]/)[0]).replace(/^\//, '');
    }
  } catch { return null; }
  if (!/^(?:(js|lib|tools|packages)\/|(?:index\.html|sw\.js)$)/.test(pathname) || /[\\\0]/.test(pathname) ||
      pathname.split('/').some(part => part === '..' || part === '.' || !part)) return null;
  return `${pathname}:${line + 1}`;
}

/** Intersection, never a pooled-profile threshold. CV is population SD/mean
 * of non-idle shares across runs (not SD of per-run self milliseconds).
 */
export function stableHotspots(runs, { minShare = 0.02 } = {}) {
  if (!Number.isFinite(minShare) || minShare < 0 || minShare > 1) throw new RangeError('minShare must be in [0,1]');
  if (!runs.length) return [];
  const times = runs.map(run => run.functions ? run : selfTimes(run));
  const rows = [];
  for (const first of Object.values(times[0].functions)) {
    const matches = times.map(run => run.functions[first.key]);
    if (matches.some(row => !row || !(row.share >= minShare)) || times.some(run => !run.totalMs)) continue;
    const shares = matches.map(row => row.share), selfMs = matches.map(row => row.selfMs);
    const mean = shares.reduce((a, b) => a + b, 0) / shares.length;
    rows.push({ ...first, location: repoLocation(first.url, first.line), shares, selfMs,
      minShare: Math.min(...shares), medianShare: median(shares), maxShare: Math.max(...shares),
      selfMsMedian: median(selfMs), cv: mean ? Math.sqrt(shares.reduce((n, v) => n + (v - mean) ** 2, 0) / shares.length) / mean : 0 });
  }
  return rows.sort((a, b) => b.medianShare - a.medianShare || a.key.localeCompare(b.key));
}

// First matching path wins. This is sampled self-time ownership, not inclusive
// render cost, not the scene draw split, and not budget CPU-ms allocations.
export const PATH_GROUPS = [
  { group: 'three/render', pattern: '^(lib/|.*(?:^|/)three(?:[./-]|$))' },
  { group: 'kits', pattern: '^js/(?:gfx/(?:kits|materials)/|(?:models_kit|herokit|fabric|buildings|kits)(?:[./_]))' },
  { group: 'street', pattern: '^js/(?:gfx/(?:street|ground)/|(?:street|roads|roadnet|ground|terrain|landuse|surfaces|props)(?:[./_]))' },
  { group: 'veg', pattern: '^js/(?:gfx/veg/|(?:trees|treemap|vegetation|flowerbeds|parks|grass)(?:[./_]))' },
  { group: 'landmarks', pattern: '^js/(?:lm/|gfx/landmarks/|(?:landmarks|bridge)(?:[./_]))' },
  { group: 'traffic_npc_actors', pattern: '^js/(?:gfx/(?:traffic|npc|actors)/|actors/|npc80/|(?:traffic|npc|npcs|npc4|actor|player|character|animation|n1|n2)(?:[./_]))' },
  { group: 'water_sky_hlod_cityx', pattern: '^js/(?:gfx/(?:water|sky|hlod|cityx)/|(?:water|sky|skymodel|daynight|weather|horizon|cityx|hlod)(?:[./_]))' },
  { group: 'post_ui', pattern: '^js/(?:gfx/(?:post|ui)/|ui/|ui3/|phone/|v2/phone/|(?:post|hud|uikit|ui|phone)(?:[./_]))' },
  { group: 'other', pattern: '.*' },
];
const groups = PATH_GROUPS.map(row => ({ ...row, re: new RegExp(row.pattern) }));
function subsystemShares(times) {
  const shares = Object.fromEntries(groups.map(({ group }) => [group, 0]));
  for (const row of Object.values(times.functions)) {
    const location = repoLocation(row.url, row.line), filename = location?.replace(/:\d+$/, '');
    const group = filename ? groups.find(rule => rule.re.test(filename)).group : 'other';
    shares[group] += row.share;
  }
  return shares;
}
export function runSpread(values) {
  const valid = values.filter(Number.isFinite);
  return { median: median(valid), min: valid.length ? Math.min(...valid) : null,
    max: valid.length ? Math.max(...valid) : null, runs: values, measuredRuns: valid.length };
}
export function metricDelta(defaultValues, dietValues) {
  const baseline = runSpread(defaultValues), diet = runSpread(dietValues);
  if (baseline.measuredRuns !== defaultValues.length || diet.measuredRuns !== dietValues.length || !baseline.measuredRuns || !diet.measuredRuns)
    return { baseline, diet, delta: null, percent: null, verdict: 'UNMEASURED' };
  const delta = diet.median - baseline.median;
  const paired = dietValues.map((value, i) => value - defaultValues[i]);
  // A median difference inside either state's observed min-max width is noise.
  const withinNoise = Math.abs(delta) <= Math.max(baseline.max - baseline.min, diet.max - diet.min);
  return { baseline, diet, delta, percent: baseline.median ? delta / baseline.median * 100 : null,
    paired: runSpread(paired), envelope: { min: diet.min - baseline.max, max: diet.max - baseline.min },
    verdict: withinNoise ? 'within noise' : 'outside observed spread' };
}
function aggregate(runs) {
  const metrics = {};
  for (const key of Object.keys(runs[0].metrics)) metrics[key] = Object.fromEntries(['median', 'p95'].map(stat =>
    [stat, runSpread(runs.map(run => run.metrics[key][stat]))]));
  const cpuShares = Object.fromEntries(groups.map(({ group }) => [group, runSpread(runs.map(run => run.cpuShares[group]))]));
  const split = {};
  for (const sys of new Set(runs.flatMap(run => Object.keys(run.subsystems)))) {
    split[sys] = {};
    for (const key of new Set(runs.flatMap(run => Object.keys(run.subsystems[sys] || {}))))
      split[sys][key] = runSpread(runs.map(run => run.subsystems[sys]?.[key] ?? null));
  }
  return { metrics, cpuShares, subsystems: split, hotspots: stableHotspots(runs.map(run => run.selfTimes)) };
}
const within = (base, target) => { const rel = path.relative(base, target); return rel === '' || rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel); };

async function main() {
  const argv = process.argv.slice(2), options = { runs: 3, seconds: 8 };
  if (argv.length === 1 && argv[0] === '--help') {
    console.log('node tools/qa/gpulock.mjs run --timeout-sec 5400 -- node tools/qa/mac/cpu_hotspots.mjs --out DIR [--runs 3] [--seconds 8]'); return;
  }
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i]?.slice(2), value = argv[i + 1];
    if (!argv[i]?.startsWith('--') || !['out', 'runs', 'seconds'].includes(key) || !value) throw Error('Expected --out DIR [--runs N] [--seconds N]');
    options[key] = key === 'out' ? value : Number(value);
  }
  if (!options.out || !Number.isInteger(options.runs) || options.runs < 1 || options.runs > 10 ||
      !Number.isFinite(options.seconds) || options.seconds < 1 || options.seconds > 60) throw Error('Invalid capture options');
  const root = fileURLToPath(new URL('../../../', import.meta.url)), out = path.resolve(options.out);
  if (within(root, out)) throw Error('--out must be outside the checkout');
  fs.mkdirSync(out, { recursive: true });
  if (fs.existsSync(path.join(out, 'cpu_hotspots_mac.json'))) throw Error('Refusing to overwrite a capture');
  const write = (name, value) => fs.writeFileSync(path.join(out, name), JSON.stringify(value, null, 2) + '\n');
  const event = (kind, detail = {}) => {
    const row = { at: new Date().toISOString(), kind, ...detail };
    fs.appendFileSync(path.join(out, 'events.jsonl'), JSON.stringify(row) + '\n');
    console.log(JSON.stringify(row));
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(Error('Capture deadline 5300s')), 5300000);
  const interrupt = () => controller.abort(Error('Capture interrupted'));
  process.once('SIGTERM', interrupt); process.once('SIGINT', interrupt);
  const bounded = async (promise, ms, label, cleanup = false) => {
    let deadline, abort;
    try {
      if (!cleanup) controller.signal.throwIfAborted();
      return await Promise.race([promise, new Promise((_, reject) => {
        deadline = setTimeout(() => reject(Error(`${label} exceeded ${ms}ms`)), ms);
        if (!cleanup) { abort = () => reject(controller.signal.reason); controller.signal.addEventListener('abort', abort, { once: true }); }
      })]);
    } finally { clearTimeout(deadline); if (abort) controller.signal.removeEventListener('abort', abort); }
  };
  const git = args => {
    const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', timeout: 30000, maxBuffer: 4 * 1024 * 1024 });
    if (result.error || result.status !== 0) throw Error(`git ${args[0]} failed: ${result.error?.message || result.stderr}`);
    return result.stdout.trim();
  };
  const result = { schema: HOTSPOT_SCHEMA, label: 'Apple M5 + 4x CPU throttle, not a phone',
    startedAt: new Date().toISOString(), status: 'RUNNING', sourceSha: git(['rev-parse', 'HEAD']),
    machine: { platform: process.platform, arch: process.arch, cpu: os.cpus()[0]?.model, memoryBytes: os.totalmem() },
    inheritedGpuLeaseSet: !!process.env.HPW_MAC_GPU_LEASE,
    viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, runs: options.runs, seconds: options.seconds,
    throttleRate: 4, samplingIntervalUs: 200, pageErrors: [], consoleErrors: [], blockedExternal: [], failedRequests: [],
    rules: { target: 'CDP page main thread; workers/GPU execution are outside CPU sample attribution',
      selfTime: 'timeDeltas/1000 charged to sampled node; identical url:line:col:name keys merged; only (idle) excluded from denominator',
      timestampNormalization: 'For negative deltas: reconstruct cumulative timestamps, stable-sort samples chronologically, then difference timestamps; preserve every sample and total elapsed time. Reject timestamps before start or after final sample.',
      stability: 'Share >=0.02 in EVERY separate boot; absent function is not stable; descending median share',
      cv: 'Population standard deviation / mean of run shares',
      metrics: 'Per-run frame samples plus stats.window; median and nearest-rank p95. Across runs: median and min-max, no pooled frames.',
      noise: 'within noise if absolute median delta <= min-max width of either state; paired deltas and conservative cross-run envelope retained',
      attribution: 'First matching repo path rule; all sampled self time, including unstable functions. Native/program/GC/unmapped -> other. No inclusive/call-stack reassignment.',
      split: 'Last real X0b subsystem calls/triangles, not milliseconds; no per-subsystem ms exists',
      unavailableGpu: 'null remains UNMEASURED when EXT_disjoint_timer_query_webgl2 is unavailable',
      perfVerdict: 'Informational budget comparison only; no phone or owner perf approval', pathGroups: PATH_GROUPS },
    states: {}, deltas: [] };
  let server, browser, context, page, cdp, previousTmpDir, runtime;
  const save = () => write('cpu_hotspots_mac.json', result);
  async function closeBrowser() {
    if (browser) await bounded(browser.close(), 20000, 'Browser close', true);
    browser = context = page = cdp = null;
  }
  try {
    save();
    if (process.platform !== 'darwin' || process.arch !== 'arm64') throw Error('Requires native arm64 macOS');
    if (!result.inheritedGpuLeaseSet) throw Error('Run under node tools/qa/gpulock.mjs run -- ...');
    if (!process.env.CHROME_PATH) throw Error('CHROME_PATH must name preinstalled Chrome');
    // Do not inspect lease identity/owner records: the CLI wrapper owns the lease.
    const probe = args => {
      const r = spawnSync('ioreg', args, { encoding: 'utf8', timeout: 10000, maxBuffer: 4 * 1024 * 1024 });
      if (r.error || r.status) throw Error('Display preflight failed');
      return r.stdout;
    };
    const session = probe(['-n', 'Root', '-d', '1', '-l']);
    const consoleUsers = session.match(/"IOConsoleUsers" = (.*)/)?.[1];
    const display = probe(['-r', '-c', 'IOMobileFramebuffer', '-d', '1', '-l']);
    const power = [...new Set([...display.matchAll(/"IOPowerManagement" = (\{[^\n]+\})/g)].map(m => m[1]))];
    result.displayPreflight = { unlocked: !!consoleUsers && /"IOConsoleLocked" = No/.test(session) && !/CGSSessionScreenIsLocked/.test(consoleUsers),
      displayAwake: power.some(state => /"CurrentPowerState"=1/.test(state)), displayPowerStates: power };
    event('display-preflight', result.displayPreflight); save();
    if (!result.displayPreflight.unlocked || !result.displayPreflight.displayAwake) throw Error('Headed capture needs an unlocked awake display');
    if (git(['diff', '--name-only', result.sourceSha, '--', 'js', 'lib', 'css', 'index.html', 'assets', 'assets_lite', 'content', 'packages', 'server', 'sw.js']))
      throw Error('Product inputs differ from source SHA');
    const pin = fs.readFileSync(path.join(root, 'js/assets.js'), 'utf8').match(/^export const ASSETS_SHA\s*=\s*['"]([a-f0-9]{40})['"]/m)?.[1];
    if (!pin) throw Error('Missing ASSETS_SHA');
    git(['rev-parse', '--verify', `${pin}^{commit}`]);
    const provenance = ['refs/heads/assets-storage', 'refs/remotes/origin/assets-storage'].some(ref =>
      spawnSync('git', ['merge-base', '--is-ancestor', pin, ref], { cwd: root, timeout: 30000, stdio: 'ignore' }).status === 0);
    if (!provenance) throw Error('Pinned asset commit lacks local assets-storage ancestry');
    // Per-pin cache under OUT: no shared cache mutation, no fetch/substitution.
    const cacheRoot = path.join(out, 'asset-cache'), cache = path.join(cacheRoot, pin);
    fs.mkdirSync(cacheRoot, { recursive: true });
    const complete = () => { try { return fs.readFileSync(path.join(cache, '.complete'), 'utf8').trim() === pin &&
      ['assets', 'assets_lite'].every(name => fs.statSync(path.join(cache, name)).isDirectory()); } catch { return false; } };
    if (!complete()) {
      if (fs.existsSync(cache)) throw Error('Incomplete asset cache; refusing replacement');
      const temp = fs.mkdtempSync(path.join(cacheRoot, `.${pin}-`));
      const tarFile = temp + '.tar', assetEnd = Date.now() + 900000, children = [];
      let diagnostic = '';
      const exits = [];
      const assetChild = (command, args) => {
        const child = spawn(command, args, { cwd: root, stdio: ['ignore', 'ignore', 'pipe'] }); children.push(child);
        child.stderr.on('data', chunk => { diagnostic = (diagnostic + chunk).slice(-2000); });
        const exit = new Promise((resolve, reject) => {
          child.once('error', reject); child.once('close', code => code === 0 ? resolve() : reject(Error(`Asset ${command} exit ${code}: ${diagnostic}`)));
        });
        exits.push(exit); return bounded(exit, Math.max(1, assetEnd - Date.now()), `Pinned asset ${command}`);
      };
      try {
        // BSD tar may close piped stdin before Node's pipeline finishes. A
        // finite archive file gives independently checked git/tar exit codes.
        await assetChild('git', ['archive', '--format=tar', `--output=${tarFile}`, pin, 'assets/', 'assets_lite/']);
        await assetChild('tar', ['-x', '-f', tarFile, '-C', temp]);
        if (!['assets', 'assets_lite'].every(name => fs.statSync(path.join(temp, name)).isDirectory())) throw Error('Missing asset tree');
        fs.writeFileSync(path.join(temp, '.complete'), pin + '\n'); fs.renameSync(temp, cache);
      } catch (error) {
        throw Error(`Pinned asset extraction failed: ${error.message}; ${diagnostic}`, { cause: error });
      } finally {
        for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
        await Promise.allSettled(exits);
        if (fs.existsSync(temp)) fs.rmSync(temp, { recursive: true, force: true });
        fs.rmSync(tarFile, { force: true });
      }
    }
    result.assets = { sha: pin, cache: 'asset-cache/' + pin, localPinnedCommit: true, substitution: false };
    event('assets-ready', result.assets);
    const mimes = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
      '.json': 'application/json', '.map': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary',
      '.gltf': 'model/gltf+json', '.ktx2': 'image/ktx2', '.basis': 'application/octet-stream', '.bin': 'application/octet-stream',
      '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
      '.gif': 'image/gif', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.hdr': 'image/vnd.radiance',
      '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
      '.aac': 'audio/aac', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff': 'font/woff', '.woff2': 'font/woff2',
      '.ttf': 'font/ttf', '.otf': 'font/otf', '.txt': 'text/plain', '.gz': 'application/gzip' };
    server = http.createServer(async (req, res) => {
      let pathname = '/';
      res.setHeader('Cache-Control', 'no-store');
      res.once('finish', () => fs.appendFileSync(path.join(out, 'access.jsonl'), JSON.stringify({ path: pathname, status: res.statusCode }) + '\n'));
      try {
        pathname = decodeURIComponent((req.url || '/').split('?')[0]);
        if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
        if (!pathname.startsWith('/') || /[\\\0]/.test(pathname) || pathname.split('/').some(part => part === '..' || part.startsWith('.'))) {
          res.writeHead(403).end(); return;
        }
        const rel = pathname === '/' ? 'index.html' : pathname.slice(1);
        let filename, stat;
        for (const base of [root, ...(/^(assets|assets_lite)\//.test(rel) ? [cache] : [])]) {
          const candidate = path.resolve(base, rel);
          if (!within(base, candidate)) continue;
          try {
            const real = await fs.promises.realpath(candidate);
            if (!within(base, real)) continue;
            const info = await fs.promises.stat(real);
            if (info.isFile()) { filename = real; stat = info; break; }
          } catch (e) { if (!['ENOENT', 'ENOTDIR'].includes(e.code)) throw e; }
        }
        if (!filename) { res.writeHead(404).end(); return; }
        res.writeHead(200, { 'Content-Type': mimes[path.extname(filename).toLowerCase()] || 'application/octet-stream', 'Content-Length': stat.size });
        if (req.method === 'HEAD') res.end(); else await pipeline(fs.createReadStream(filename), res);
      } catch { if (!res.headersSent) res.writeHead(500).end(); else res.destroy(); }
    });
    server.requestTimeout = 15000; server.headersTimeout = 10000; server.timeout = 30000;
    await bounded(new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); }), 10000, 'Local server');
    const origin = `http://127.0.0.1:${server.address().port}`;
    result.queries = { DEFAULT: '?qa=1&gfx2=core&qaTier=1&qaProfile=T1&v2=1&server=off&timefreeze=1&weather=clear&traffic=off&aq=0',
      DIETS_ON: '?qa=1&gfx2=core,diet&qaTier=1&qaProfile=T1&v2=1&server=off&timefreeze=1&weather=clear&traffic=off&aq=0&dietOnly=A&hz=lite2' };
    const { gpuChromeArgs } = await import('../gpulock.mjs');
    const { PW_URL } = await import('../pw.mjs');
    const { chromium } = await import(PW_URL);
    const { viewsFor } = await import('../gfx/diet_lib.mjs');
    const { startCpuProfile } = await import('../gfx/chrome_cdp.mjs');
    const { BUDGET, SHARES, SUBSYS_GROUP } = await import('../../../js/gfx/budget.js');
    result.budgetReference = { file: 'js/gfx/budget.js', profile: 'T1', informationalOnly: true, limits: BUDGET.T1, shares: SHARES.T1, subsystemGroups: SUBSYS_GROUP };
    result.chromeArgs = [...gpuChromeArgs(), '--ignore-gpu-blocklist', '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--no-first-run', '--no-default-browser-check'];
    if (!result.chromeArgs.includes('--use-angle=metal') || result.chromeArgs.some(arg => /swiftshader|d3d11/i.test(arg))) throw Error('Expected Metal GPU arguments');
    const views = viewsFor(root, 'std');
    const poses = [[0.55, 'cam_spawn'], [0.55, 'cam_street_low'], [0.55, 'game_1'], [0.55, 'game_3'], [0.88, 'cam_spawn'], [0.88, 'game_1']].map(([time, id]) => {
      const view = views.find(v => v.id === id); if (!view) throw Error(`Missing pose ${id}`);
      return { ...view, time, poseId: `${time === 0.55 ? 'day' : 'night'}_${id}` };
    });
    result.poses = poses;
    runtime = fs.mkdtempSync(path.join(out, 'runtime-')); previousTmpDir = process.env.TMPDIR; process.env.TMPDIR = runtime;
    fs.mkdirSync(path.join(out, 'raw'), { recursive: true });
    for (const state of ['DEFAULT', 'DIETS_ON']) {
      const stateResult = result.states[state] = { status: 'RUNNING', reason: null, boots: [], poses: poses.map(pose => ({ pose, runs: [] })) };
      for (let run = 1; run <= options.runs; run++) {
        event('boot', { state, run }); save();
        const boot = { run, query: result.queries[state], dietBuildLog: [], horizonJobs: [] }; stateResult.boots.push(boot);
        try {
          const launching = chromium.launch({ executablePath: process.env.CHROME_PATH, headless: false, args: result.chromeArgs, timeout: 120000 });
          launching.then(br => { if (controller.signal.aborted) return br.close(); }).catch(() => {});
          browser = await bounded(launching, 125000, 'Headed Chrome launch');
          boot.chromeVersion = browser.version(); result.chromeVersion = boot.chromeVersion;
          context = await browser.newContext({ viewport: result.viewport, deviceScaleFactor: 1, serviceWorkers: 'block' });
          await context.route('**/*', route => {
            const url = new URL(route.request().url());
            if (url.origin === origin || /^(data|blob):$/.test(url.protocol)) return route.continue();
            result.blockedExternal.push({ state, run, origin: url.origin, path: url.pathname });
            return route.abort('blockedbyclient');
          });
          await context.addInitScript(() => {
            window.__nx221HorizonJobs = [];
            const original = Worker.prototype.postMessage;
            Worker.prototype.postMessage = function (...args) {
              if (args[0]?.simplify && window.__nx221HorizonJobs.length < 100)
                window.__nx221HorizonJobs.push({ simplify: structuredClone(args[0].simplify) });
              return original.apply(this, args);
            };
          });
          page = await context.newPage(); page.setDefaultTimeout(30000);
          page.on('pageerror', error => { result.pageErrors.push({ state, run, message: error.message }); });
          page.on('console', message => {
            if (message.type() === 'error') result.consoleErrors.push({ state, run, text: message.text().slice(0, 2000) });
            if (/\[gfx\/diet\]/.test(message.text())) boot.dietBuildLog.push(message.text().slice(0, 12000));
          });
          page.on('requestfailed', request => result.failedRequests.push({ state, run, path: new URL(request.url()).pathname, error: request.failure()?.errorText }));
          page.on('crash', () => controller.abort(Error('Page crashed')));
          await page.bringToFront();
          await page.goto(origin + '/index.html' + result.queries[state], { waitUntil: 'domcontentloaded', timeout: 120000 });
          await page.waitForFunction(() => !!window.__hp?.teleport && !!window.__hp?.gfx?.stats, null, { timeout: 900000, polling: 1000 });
          await page.waitForFunction(() => !document.getElementById('startBtn')?.classList.contains('loading'), null, { timeout: 900000, polling: 1000 });
          await page.evaluate(() => {
            document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
            const solo = document.getElementById('mpSolo');
            (solo && !solo.disabled && getComputedStyle(solo).display !== 'none' ? solo : document.getElementById('startBtn'))?.click();
          });
          await page.waitForFunction(() => !document.getElementById('titleScreen') || document.getElementById('titleScreen').classList.contains('hidden'), null, { timeout: 300000, polling: 1000 });
          // Complete fresh v2 onboarding through existing controls, if present.
          const originStart = page.locator('.v2-origin [data-origin-focus="start"]');
          await originStart.waitFor({ state: 'attached', timeout: 30000 });
          await originStart.dispatchEvent('click');
          await page.waitForFunction(() => !document.querySelector('.v2-origin-layer'), null, { timeout: 30000 });
          await page.locator('#v2-story-scene:not([hidden])').waitFor({ state: 'attached', timeout: 30000 });
          await page.locator('#v2-story-scene > button').first().dispatchEvent('click');
          await page.waitForFunction(() => document.getElementById('v2-story-scene')?.hidden === true, null, { timeout: 10000 });
          await bounded(page.evaluate(async () => { await window.__hp.world.lmProc?.done; }), 900000, 'Procedural landmarks');
          if (state === 'DIETS_ON') {
            try { await page.waitForFunction(() => !!__hp.dietQA && __hp.diet?.on && __hp.diet?.classes?.A && !__hp.diet.pending, null, { timeout: 180000, polling: 500 }); }
            catch (error) { boot.dietWaitError = error.message; }
          }
          Object.assign(boot, await page.evaluate(() => {
            const hp = window.__hp, gl = hp.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
            return { tier: hp.tier, gpu: hp.gpu, renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
              diet: hp.diet ?? null, dietQA: !!hp.dietQA, horizonJobs: window.__nx221HorizonJobs,
              horizon: hp.horizonCity?.stats?.() ?? null, bootProfile: hp.bootProfile ?? null };
          }));
          if (boot.tier !== 1) throw Error(`Expected tier 1, observed ${boot.tier}`);
          if (!/Apple|Metal/i.test(boot.renderer) || /swiftshader|d3d11/i.test(boot.renderer)) throw Error(`Expected Apple/Metal renderer: ${boot.renderer}`);
          if (state === 'DEFAULT' && (boot.diet?.on || boot.dietQA)) throw Error('DEFAULT unexpectedly has a diet enabled');
          if (state === 'DIETS_ON' && !(boot.dietQA && boot.diet?.on && boot.diet?.classes?.A && !boot.diet.pending && !boot.diet.error &&
              boot.horizonJobs.some(job => JSON.stringify(job.simplify.rings) === '[1,2]'))) {
            stateResult.status = 'UNMEASURED'; stateResult.reason = 'Diet A or horizon lite2 activation could not be proven; see boots/build log/worker messages';
            event('state-unmeasured', { state, run, reason: stateResult.reason }); break;
          }
          await page.evaluate(() => { __hp.pinQuality(); });
          cdp = await context.newCDPSession(page);
          event('boot-ready', { state, run, tier: boot.tier, renderer: boot.renderer, dietQA: boot.dietQA }); save();
          for (const poseResult of stateResult.poses) {
            const pose = poseResult.pose;
            await page.evaluate(v => {
              const hp = window.__hp; hp.weather.force('clear', true); hp.setTime(v.time ?? 0.55); hp.camOcclusion(false); hp.traffic.setEnabled(false);
              if (hp.world.trees?.uniforms?.uWind) hp.world.trees.uniforms.uWind.value = 0;
              if (v.kind === 'aerial') hp.aerial(v.x, v.z, v.half || 400);
              else { hp.aerialOff(); hp.teleport(v.X ?? v.x, v.Z ?? v.z, v.kind === 'pano' ? -v.h * Math.PI / 180 : v.yaw, v.pitch ?? 0.02, v.dist ?? 0.1); }
              hp.player.group.visible = false;
            }, pose);
            const settle = await bounded(page.evaluate(() => new Promise(resolve => {
              let start, frames = 0, foreground = true;
              const step = timestamp => {
                start ??= timestamp; frames++; foreground &&= document.visibilityState === 'visible' && document.hasFocus();
                if (timestamp - start >= 3000) resolve({ elapsedMs: timestamp - start, frames, foreground });
                else requestAnimationFrame(step);
              };
              requestAnimationFrame(step);
            })), 30000, 'Real rAF settle');
            if (!settle.foreground || settle.frames < 2) throw Error('Settle was not foreground real rAF');
            await page.evaluate(() => { const s = __hp.gfx.stats; s.start(); s.split(true); if (!s.active) throw Error('Stats did not start'); });
            let stopProfile, profile, capture;
            try {
              await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
              const firstId = await page.evaluate(() => (__hp.gfx.stats.sample()?.id ?? -1) + 1);
              stopProfile = await startCpuProfile(cdp, { samplingInterval: 200 });
              const started = Date.now();
              await bounded(new Promise(resolve => setTimeout(resolve, options.seconds * 1000)), options.seconds * 1000 + 10000, 'Profile window');
              profile = await stopProfile(); stopProfile = null;
              capture = await page.evaluate(({ firstId, windowMs }) => {
                const hp = __hp, stats = hp.gfx.stats, last = stats.sample(), frames = [];
                for (let id = firstId; id <= (last?.id ?? -1); id++) { const row = stats.sample(id); if (row) frames.push(row); }
                return { window: stats.window(windowMs), frames, tier: hp.tier, gpu: hp.gpu, diagnostics: stats.diagnostics() };
              }, { firstId, windowMs: Date.now() - started + 100 });
            } finally {
              if (stopProfile) { try { profile = await stopProfile(); } catch {} }
              if (profile) fs.writeFileSync(path.join(out, 'raw', `${state}-run${run}-${pose.poseId}.cpuprofile.gz`), gzipSync(JSON.stringify(profile)));
              await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
              await page.evaluate(() => { __hp.gfx.stats.split(false); __hp.gfx.stats.stop(); });
            }
            const times = selfTimes(profile);
            if (!capture.frames.length || !times.totalMs || capture.tier !== 1 || !capture.window.subsystems) throw Error('Missing CPU frame/profile/split evidence');
            const metrics = {};
            for (const key of ['frameMs', 'cpuFrameMs', 'cpuRenderMs', 'gpuMs']) {
              const values = capture.frames.map(frame => frame[key]).filter(Number.isFinite);
              metrics[key] = { median: median(values), p95: percentile(values, 0.95), samples: values.length };
            }
            for (const [source, prefix] of [['calls', 'calls'], ['tris', 'tris']]) for (const part of ['main', 'shadow', 'post', 'other', 'total']) {
              const values = capture.frames.map(frame => frame[source][part]);
              metrics[`${prefix}.${part}`] = { median: median(values), p95: percentile(values, 0.95), samples: values.length };
            }
            const row = { run, tier: capture.tier, gpu: capture.gpu, renderer: boot.renderer, chromeVersion: boot.chromeVersion,
              query: result.queries[state], throttleRate: 4, restoredThrottleRate: 1, samplingIntervalUs: 200, settle,
              profileFile: `raw/${state}-run${run}-${pose.poseId}.cpuprofile.gz`, profileDurationMs: (profile.endTime - profile.startTime) / 1000,
              nonIdleMs: times.totalMs, idleMs: times.idleMs, timestampNormalization: times.normalization, metrics, window: capture.window,
              subsystems: capture.window.subsystems, splitFrameId: capture.window.splitFrameId, cpuShares: subsystemShares(times), selfTimes: times };
            poseResult.runs.push(row);
            write(`${state}-run${run}-${pose.poseId}.json`, row);
            event('measured', { state, run, pose: pose.poseId, frames: capture.frames.length, cpuFrameMs: metrics.cpuFrameMs, gpuMs: metrics.gpuMs }); save();
          }
        } finally { await closeBrowser(); }
        if (stateResult.status === 'UNMEASURED') break;
      }
      if (stateResult.status !== 'UNMEASURED') {
        for (const pose of stateResult.poses) {
          if (pose.runs.length !== options.runs) throw Error(`Incomplete ${state} ${pose.pose.poseId}`);
          Object.assign(pose, aggregate(pose.runs));
        }
        stateResult.status = 'MEASURED';
      }
      save();
    }
    if (result.states.DEFAULT.status !== 'MEASURED') throw Error('DEFAULT is not fully measured');
    if (result.states.DIETS_ON.status === 'MEASURED') for (let i = 0; i < poses.length; i++) {
      const a = result.states.DEFAULT.poses[i], b = result.states.DIETS_ON.poses[i];
      const metrics = {};
      for (const key of Object.keys(a.metrics)) metrics[key] = Object.fromEntries(['median', 'p95'].map(stat =>
        [stat, metricDelta(a.runs.map(r => r.metrics[key][stat]), b.runs.map(r => r.metrics[key][stat]))]));
      result.deltas.push({ poseId: poses[i].poseId, metrics });
    }
    if (result.pageErrors.length) throw Error(`Unexpected page errors: ${result.pageErrors.length}`);
    result.status = 'MEASURED';
  } catch (error) {
    result.status = 'FAILED'; result.error = error.stack || String(error); event('failure', { message: error.message });
    process.exitCode = 1;
  } finally {
    try { await closeBrowser(); } catch (error) { result.cleanupError = error.message; result.status = 'FAILED'; process.exitCode = 1; }
    if (server) { server.closeAllConnections(); await bounded(new Promise(resolve => server.close(resolve)), 5000, 'Server close', true).catch(error => { result.serverCloseError = error.message; }); }
    if (runtime) { if (previousTmpDir === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = previousTmpDir; fs.rmSync(runtime, { recursive: true, force: true }); }
    clearTimeout(timer); process.removeListener('SIGTERM', interrupt); process.removeListener('SIGINT', interrupt);
    result.finishedAt = new Date().toISOString();
    // Full self-time inventories stay in OUT row files; committed JSON keeps
    // only stable function rows and complete metric/group summaries.
    for (const state of Object.values(result.states)) for (const pose of state.poses) for (const run of pose.runs) delete run.selfTimes;
    save(); event('finished', { status: result.status });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
