// NX137. Importing this file performs no environment, filesystem, GPU or browser work.
import { pathToFileURL } from 'node:url';

const TOLERANCE = Object.freeze({
  rateRelative: 0.05, medianRelative: 0.10, medianSlackMs: 0.25,
  p95Factor: 1.25, p95SlackMs: 0.5, binWidthMs: 0.5, overflowMs: 100,
  floorEpsilon: 1e-6, continuityMaxGapMs: 1500, demotionHoldMs: 10000,
});
const percentile = (sorted, p) => sorted.length ? sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)] : null;
function intervalSummary(input) {
  const values = input.filter(x => Number.isFinite(x) && x > 0), sorted = values.slice().sort((a, b) => a - b);
  const durationMs = values.reduce((sum, x) => sum + x, 0), bins = new Map();
  let overflow = 0;
  for (const value of values) {
    if (value >= TOLERANCE.overflowMs) { overflow++; continue; }
    const index = Math.floor(value / TOLERANCE.binWidthMs);
    bins.set(index, (bins.get(index) || 0) + 1);
  }
  return {
    count: input.length, validCount: values.length, durationMs,
    observedFps: durationMs > 0 && Number.isFinite(durationMs) ? values.length * 1000 / durationMs : null,
    p50Ms: percentile(sorted, .5), p95Ms: percentile(sorted, .95),
    minMs: sorted[0] ?? null, maxMs: sorted.at(-1) ?? null,
    histogram: { binWidthMs: TOLERANCE.binWidthMs, bounds: '[loMs, hiMs)',
      bins: [...bins].sort(([a], [b]) => a - b).map(([i, count]) => ({ loMs: i * .5, hiMs: (i + 1) * .5, count })),
      overflow: { loMs: TOLERANCE.overflowMs, count: overflow } },
  };
}

/** Engineering checks, not an owner performance budget. Times are real frame-hook deltas.
 * A fresh settings event must fall between the last old-cap observation and the
 * first new-cap observation (inclusive); a later event cannot excuse a change.
 * Ten seconds at floor means consecutive observations, at most 1.5 s apart,
 * all overBudget===true and cpuBound===false. Unknown CPU state breaks proof.
 */
export function analyzePacing(input = {}) {
  const { intervalsMs, requestedFps, effectiveCap, battery = false, scaleSamples = [] } = input || {};
  const reasons = [], violations = [];
  const fail = (code, detail = {}) => { if (!reasons.includes(code)) reasons.push(code); violations.push({ code, ...detail }); };
  const requested = requestedFps === 'auto' ? 'auto' :
    [30, 60, 120, '30', '60', '120'].includes(requestedFps) ? Number(requestedFps) : null;
  const capValid = [30, 60, 120].includes(effectiveCap);
  if (requested === null) fail('invalid_requested_fps');
  if (!capValid) fail('invalid_effective_cap');
  if (typeof battery !== 'boolean') fail('invalid_battery');
  if (requested !== null && capValid && typeof battery === 'boolean') {
    const allowed = battery || requested === 30 ? [30] : requested === 120 ? [60, 120] : [60];
    if (!allowed.includes(effectiveCap)) fail('requested_effective_cap_mismatch');
  }
  const intervals = Array.isArray(intervalsMs) ? intervalsMs : [];
  if (!Array.isArray(intervalsMs) || !intervals.length) fail('empty_or_invalid_trace');
  const invalidIndices = [];
  for (let i = 0; i < intervals.length; i++) if (!Number.isFinite(intervals[i]) || intervals[i] <= 0) {
    if (invalidIndices.length < 16) invalidIndices.push(i);
  }
  if (invalidIndices.length) fail('non_finite_or_non_positive_interval', { indices: invalidIndices });
  const summary = intervalSummary(intervals), targetMs = capValid ? 1000 / effectiveCap : null;
  if (!Number.isFinite(summary.durationMs)) fail('invalid_duration');
  if (targetMs !== null && summary.validCount && Number.isFinite(summary.durationMs)) {
    if (Math.abs(summary.observedFps / effectiveCap - 1) > TOLERANCE.rateRelative) fail('cadence_rate_outside_tolerance');
    if (Math.abs(summary.p50Ms - targetMs) > targetMs * TOLERANCE.medianRelative + TOLERANCE.medianSlackMs) fail('cadence_p50_outside_tolerance');
    if (summary.p95Ms > targetMs * TOLERANCE.p95Factor + TOLERANCE.p95SlackMs) fail('cadence_p95_outside_tolerance');
  }
  const cadenceOk = reasons.length === 0;
  if (!Array.isArray(scaleSamples)) fail('invalid_scale_samples');
  const samples = Array.isArray(scaleSamples) ? scaleSamples : [];
  // Same-time event rows are equivalent regardless of their array position.
  const events = [...new Set(samples.filter(s => s && Number.isFinite(s.tMs) && s.settingsEvent === true).map(s => s.tMs))].sort((a, b) => a - b);
  let previous = null, since = null, consumedEvent = -Infinity, capChanges = 0, demotions = 0;
  for (let index = 0; index < samples.length; index++) {
    const s = samples[index];
    const valid = s && Number.isFinite(s.tMs) && s.tMs >= 0 &&
      Number.isFinite(s.scale) && Number.isFinite(s.floor) && s.floor > 0 && s.scale <= 1 + TOLERANCE.floorEpsilon &&
      s.scale >= s.floor - TOLERANCE.floorEpsilon && [30, 60, 120].includes(s.cap) &&
      ['T0', 'T1', 'T2M', 'T2', 'T3'].includes(s.profile) && typeof s.settingsEvent === 'boolean' &&
      typeof s.overBudget === 'boolean' && (typeof s.cpuBound === 'boolean' || s.cpuBound === null);
    if (!valid) { fail('invalid_scale_sample', { index }); since = null; previous = null; continue; }
    if (previous && s.tMs < previous.tMs) {
      fail('scale_time_out_of_order', { index, tMs: s.tMs }); since = null; previous = s; continue;
    }
    if (previous && s.cap !== previous.cap) {
      capChanges++;
      const event = events.findLast(t => t >= previous.tMs && t <= s.tMs && t > consumedEvent);
      if (event === undefined) fail('cap_change_without_settings_event', { index, tMs: s.tMs, from: previous.cap, to: s.cap });
      else consumedEvent = event;
    }
    if (previous && s.tMs - previous.tMs > TOLERANCE.continuityMaxGapMs) since = null;
    const exhausted = s.scale <= s.floor + TOLERANCE.floorEpsilon && s.overBudget === true && s.cpuBound === false;
    if (!exhausted) since = null;
    else if (since === null && s.profile === 'T2M') since = s.tMs;
    if (previous?.profile === 'T2M' && s.profile === 'T1') {
      demotions++;
      if (since === null || s.tMs - since < TOLERANCE.demotionHoldMs)
        fail('t2m_demotion_before_continuous_floor_hold', { index, tMs: s.tMs, sinceMs: since, requiredMs: TOLERANCE.demotionHoldMs });
    }
    if (s.profile !== 'T2M') since = null;
    previous = s;
  }
  return { ok: reasons.length === 0, reasons, violations, cadenceOk,
    policyOk: !violations.some(v => /scale_|cap_change_|t2m_/.test(v.code)),
    requestedFps: requested, effectiveCap: capValid ? effectiveCap : null, battery,
    targetMs, tolerance: { ...TOLERANCE }, ...summary,
    scale: { count: samples.length, capChanges, demotions } };
}

/** Pure preflight verdict. Online-but-asleep is not an active display. */
export function classifyDisplay({ systemProfiler, raf = null } = {}) {
  const adapters = Array.isArray(systemProfiler?.SPDisplaysDataType) ? systemProfiler.SPDisplaysDataType : [];
  const displays = adapters.flatMap(gpu =>
    (Array.isArray(gpu?.spdisplays_ndrvs) ? gpu.spdisplays_ndrvs : []).filter(d => d && typeof d === 'object').map(d => ({ name: d._name ?? null,
      online: d.spdisplays_online === 'spdisplays_yes', asleep: d.spdisplays_asleep === 'spdisplays_yes' ? true : d.spdisplays_asleep === 'spdisplays_no' ? false : null,
      active: d.spdisplays_online === 'spdisplays_yes' && d.spdisplays_asleep !== 'spdisplays_yes',
      main: d.spdisplays_main === 'spdisplays_yes',
      resolution: d._spdisplays_resolution ?? d.spdisplays_resolution ?? null,
      hz: Number((d._spdisplays_resolution ?? d.spdisplays_resolution ?? '').match(/@\s*([\d.]+)\s*Hz/i)?.[1]) || null })));
  const active = displays.filter(d => d.active), reasons = [];
  if (!active.length) reasons.push('no_active_display');
  const result = { ok: false, reasons, displays, activeCount: active.length, refreshHz: null, mode: null,
    display120: 'UNMEASURED_HARDWARE', raf: raf ? intervalSummary(Array.isArray(raf.intervalsMs) ? raf.intervalsMs : []) : null };
  if (!raf) { result.reasons.push('headed_foreground_raf_unmeasured'); return result; }
  const selected = active.find(d => d.main) ?? (active.length === 1 ? active[0] : null);
  if (!selected) reasons.push('active_main_display_unresolved');
  if (raf.foreground !== true || !Number.isFinite(raf.durationMs) || raf.durationMs < 10000 ||
      !result.raf.validCount || result.raf.validCount !== result.raf.count || result.raf.durationMs < 9500 ||
      // Intervals span the same real-time probe; an inconsistent declared
      // duration cannot turn fabricated coverage into a refresh measurement.
      result.raf.durationMs > raf.durationMs + 1 || raf.durationMs - result.raf.durationMs > 500)
    reasons.push('invalid_foreground_raf_probe');
  const hz = result.raf.p50Ms > 0 ? 1000 / result.raf.p50Ms : null;
  if (selected?.hz >= 119 && hz >= 119 && result.raf.observedFps >= 119) result.mode = 'high_refresh';
  else if (selected?.hz >= 59 && selected.hz <= 61 && hz >= 57 && hz <= 63 && result.raf.observedFps >= 57 && result.raf.observedFps <= 63) result.mode = 'active_60_hz';
  else reasons.push('display_refresh_not_in_task_lanes');
  result.ok = reasons.length === 0;
  if (result.ok) { result.refreshHz = hz; if (result.mode === 'high_refresh') result.display120 = 'MEASURED_HARDWARE'; }
  return result;
}

/** Observations come from a read-only adapter. A missing owner is UNKNOWN, never idle. */
export function analyzeGpuContention({ slots = [], ownSlot = null } = {}) {
  slots = Array.isArray(slots) ? slots.filter(s => s && typeof s === 'object') : [];
  const names = ['apple-gpu.lock', 'apple-gpu.lock-2', 'apple-gpu.lock-3'];
  const siblings = slots.filter(s => s.slot !== ownSlot);
  const unknown = !names.includes(ownSlot) || slots.length !== 3 || new Set(slots.map(s => s.slot)).size !== 3 ||
    !names.every(name => slots.some(s => s.slot === name)) || siblings.length !== 2 || siblings.some(s => s.state !== 'idle' && s.state !== 'busy');
  const busy = siblings.some(s => s.state === 'busy');
  return { gpuContention: busy ? true : unknown ? null : false,
    state: busy ? 'contended' : unknown ? 'unknown' : 'uncontended', ownSlot, slots };
}

async function main(argv) {
  // All optional modules and all environment/lock/server work stay behind the CLI guard.
  const [fs, path, os, crypto, http, child, stream, url] = await Promise.all([
    import('node:fs'), import('node:path'), import('node:os'), import('node:crypto'),
    import('node:http'), import('node:child_process'), import('node:stream/promises'), import('node:url'),
  ]);
  // Keep the display awake for exactly this capture process. In particular,
  // wake it BEFORE system_profiler; online/asleep is not display proof.
  // The re-exec preserves NODE_OPTIONS and any inherited GPU lease.
  if (process.platform === 'darwin' && process.env.HPW_NX137_CAFFEINATED !== '1') {
    const awake = child.spawn('caffeinate', ['-du', '--', process.execPath, url.fileURLToPath(import.meta.url), ...argv], {
      // Leave 45 seconds after main's 5350-second abort for owned cleanup,
      // still inside the caller's mandatory 5400-second process deadline.
      stdio: 'inherit', env: { ...process.env, HPW_NX137_CAFFEINATED: '1' }, timeout: 5395000,
    });
    const stop = () => awake.kill('SIGTERM');
    process.once('SIGTERM', stop); process.once('SIGINT', stop);
    try {
      process.exitCode = await new Promise((resolve, reject) => {
        awake.once('error', reject); awake.once('exit', (code, signal) => resolve(code ?? (signal ? 1 : 0)));
      });
    } finally { process.removeListener('SIGTERM', stop); process.removeListener('SIGINT', stop); }
    return;
  }
  const SOURCE_SHA = process.env.BASE_SHA || 'd6907c0f8c7302489bfb5d95f3998767e18681ac';
  const root = path.resolve(url.fileURLToPath(new URL('../../../', import.meta.url)));
  const allowed = ['tools/qa/mac/frame_pacing.mjs', 'tests/qa/nx137_pacing.test.mjs', 'docs/NX137_REPORT.md'];
  if (argv.length !== 2 || argv[0] !== '--out' || !argv[1]) throw Error('Usage: node tools/qa/mac/frame_pacing.mjs --out <external-evidence-directory>');
  const out = path.resolve(argv[1]), within = (base, file) => file === base || file.startsWith(base + path.sep);
  if (within(root, out)) throw Error('--out must be outside the checkout');
  fs.mkdirSync(out, { recursive: true });
  if (fs.readdirSync(out).length) throw Error('--out must be a new or empty directory; retained attempts are never overwritten');
  const startedAt = Date.now(), controller = new AbortController();
  const interrupt = () => controller.abort(Error('capture interrupted'));
  process.once('SIGTERM', interrupt); process.once('SIGINT', interrupt);
  const hardTimer = setTimeout(() => controller.abort(Error('capture deadline: 5350 seconds')), 5350000);
  let fileCount = 0, evidenceBytes = 0;
  const MAX_BYTES = 480 * 1024 * 1024, openLogs = new Set();
  function writeJSON(name, data) {
    const file = path.join(out, name), text = JSON.stringify(data, null, 2) + '\n';
    if (++fileCount > 380 || evidenceBytes + Buffer.byteLength(text) > MAX_BYTES) throw Error('evidence budget exceeded');
    evidenceBytes += Buffer.byteLength(text); fs.writeFileSync(file, text);
  }
  function jsonLog(name, maxBytes = 16 * 1024 * 1024) {
    if (++fileCount > 380) throw Error('evidence file budget exceeded');
    const fd = fs.openSync(path.join(out, name), 'wx'); let size = 0, closed = false;
    const log = { write(value) {
      if (closed) throw Error('log already closed');
      const line = JSON.stringify(value) + '\n', bytes = Buffer.byteLength(line);
      if (size + bytes > maxBytes || evidenceBytes + bytes > MAX_BYTES) { controller.abort(Error('evidence log budget exceeded')); throw Error('evidence log budget exceeded'); }
      fs.writeSync(fd, line); size += bytes; evidenceBytes += bytes;
    }, close() { if (!closed) { fs.closeSync(fd); closed = true; openLogs.delete(log); } } };
    openLogs.add(log); return log;
  }
  const checkAbort = () => { if (controller.signal.aborted) throw controller.signal.reason; };
  const delay = ms => new Promise((resolve, reject) => {
    checkAbort(); const onAbort = () => { clearTimeout(timer); reject(controller.signal.reason); };
    const timer = setTimeout(() => { controller.signal.removeEventListener('abort', onAbort); resolve(); }, ms);
    controller.signal.addEventListener('abort', onAbort, { once: true });
  });
  async function deadline(promise, ms, label, cleanup = false) {
    if (!cleanup) checkAbort(); let timer, onAbort;
    try { return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error(`${label}: deadline ${ms} ms`)), ms);
      if (!cleanup) { onAbort = () => reject(controller.signal.reason); controller.signal.addEventListener('abort', onAbort, { once: true }); }
    })]); } finally { clearTimeout(timer); if (onAbort) controller.signal.removeEventListener('abort', onAbort); }
  }
  function command(file, args, timeout = 30000, maxBuffer = 4 * 1024 * 1024) {
    checkAbort();
    const r = child.spawnSync(file, args, { cwd: root, encoding: 'utf8', timeout, maxBuffer, env: process.env, windowsHide: true });
    return { command: [file, ...args], exit: r.status, signal: r.signal, error: r.error?.message ?? null, stdout: r.stdout || '', stderr: r.stderr || '' };
  }
  const git = args => { const r = command('git', args); if (r.exit !== 0) throw Error(`git ${args[0]} failed: ${r.stderr.trim()}`); return r.stdout.trim(); };
  const seed = 0x4e583137, viewport = { width: 1280, height: 720 }, deviceScaleFactor = 1;
  const antiThrottle = ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
  const settings = [{ fps: 'auto', battery: false }, { fps: '30', battery: false }, { fps: '60', battery: false },
    { fps: '120', battery: false }, { fps: '60', battery: true }];
  const plan = [1, 3].flatMap(tier => settings.map(s => ({ id: `T${tier}-fps${s.fps}-battery${s.battery}`, tier, profile: `T${tier}`, ...s,
    effectiveCap: s.battery || s.fps === '30' ? 30 : s.fps === '120' && tier === 3 ? 120 : 60,
    warmMs: 30000, measureMs: 120000, display120: s.fps === '120' ? 'UNMEASURED_HARDWARE' : 'N/A', status: 'UNMEASURED', attempts: [] })));
  const result = { schema: 'nx137.frame-pacing/1', sourceSha: SOURCE_SHA, startedAt: new Date(startedAt).toISOString(),
    toolSha256: crypto.createHash('sha256').update(fs.readFileSync(url.fileURLToPath(import.meta.url))).digest('hex'),
    machine: { platform: process.platform, arch: process.arch, release: os.release(), cpu: os.cpus()[0]?.model ?? null, memoryBytes: os.totalmem() },
    ownerBudget: null, tolerance: { ...TOLERANCE }, cases: plan,
    load: [1, 3].map(tier => ({ tier, status: 'UNMEASURED', attempts: [], adaptation: { status: 'UNMEASURED', reason: 'Load launch not started.' },
      governor: { status: 'N/A', reason: 'Only T2M can demote; T1/T3 demotion is N/A by policy.' } })), reasons: [], open: [], ok: false,
    browserLifetimes: [], runnerGpuPreflight: 'Separate native runner preflight; not an NX137 display/cadence measurement.' };
  let browser = null, server = null, releaseGpu = null, access = null, serverErrors = [], serverFailures = 0;
  let contentionWaitMs = 0, waitLog = null, launchArgs = [], ownSlot = null, lockRoot = null, browserVersion = null;
  let runtimeTemp = null, previousTmpDir = null;
  const addReason = reason => { if (!result.reasons.includes(reason)) result.reasons.push(reason); };
  function readLeaseSnapshot(dir) {
    const relative = path.relative(lockRoot, dir).split(path.sep);
    if (!['apple-gpu.lock', 'apple-gpu.lock-2', 'apple-gpu.lock-3'].includes(relative[0]) || relative.slice(1).some(p => p !== 'child'))
      throw Error('owner path outside the GPU slot tree');
    let current = lockRoot;
    for (const part of relative) { current = path.join(current, part); if (!fs.lstatSync(current).isDirectory()) throw Error('linked or invalid GPU owner directory'); }
    const ownerFile = path.join(dir, 'owner.json');
    const fd = fs.openSync(ownerFile, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
    try {
      const stat = fs.fstatSync(fd);
      if (!stat.isFile() || stat.size > 65536) throw Error('invalid or oversize owner state');
      const text = fs.readFileSync(fd, 'utf8'); return { text, owner: JSON.parse(text) };
    } finally { fs.closeSync(fd); }
  }
  function readContention() {
    const slots = ['apple-gpu.lock', 'apple-gpu.lock-2', 'apple-gpu.lock-3'].map(slot => {
      if (slot === ownSlot) return { slot, state: 'own_excluded' };
      try {
        const snapshot = readLeaseSnapshot(path.join(lockRoot, slot)), { owner } = snapshot;
        if (!Number.isSafeInteger(owner.pid) || owner.pid <= 0 || typeof owner.token !== 'string' || !owner.token || owner.token.length > 256 ||
          (owner.pids !== undefined && (!Array.isArray(owner.pids) || owner.pids.length > 128))) throw Error('invalid owner state');
        const pids = [...new Set([owner.pid, ...(owner.pids || [])])];
        if (pids.some(pid => !Number.isSafeInteger(pid) || pid <= 0)) throw Error('invalid owner pids');
        const observed = pids.map(pid => {
          try { process.kill(pid, 0); return { pid, alive: true }; }
          catch (e) { return { pid, alive: e.code === 'ESRCH' ? false : e.code === 'EPERM' ? true : null, error: e.code }; }
        });
        if (readLeaseSnapshot(path.join(lockRoot, slot)).text !== snapshot.text) throw Error('owner changed during observation');
        return { slot, state: observed.some(p => p.alive) ? 'busy' : observed.some(p => p.alive === null) ? 'unknown' : 'idle',
          pid: owner.pid, pids, token: owner.token, observed };
      } catch (error) { return { slot, state: 'unknown', reason: error.code || error.message }; }
    });
    return { at: new Date().toISOString(), ...analyzeGpuContention({ slots, ownSlot }) };
  }
  async function waitUncontended(label) {
    for (;;) {
      checkAbort();
      if (contentionWaitMs >= 900000) throw Error('GPU contended: 15 minute total contention/unknown wait exhausted');
      const state = readContention(); waitLog.write({ label, sourceSha: SOURCE_SHA, ...state });
      if (state.gpuContention === false) return;
      if (contentionWaitMs >= 900000) throw Error('GPU contended: 15 minute total contention/unknown wait exhausted');
      const before = Date.now(); await delay(Math.min(1000, 900000 - contentionWaitMs)); contentionWaitMs += Date.now() - before;
    }
  }
  async function assetsCache(pin) {
    const work = path.resolve(process.env.HPW_WORK || path.resolve(root, '../../..'));
    const cacheRoot = path.join(work, 'macq', 'asset-cache'), final = path.join(cacheRoot, pin), publish = final + '.publish';
    if (within(root, cacheRoot) || within(out, cacheRoot)) throw Error('asset cache must be outside checkout/evidence');
    const complete = () => { try { return fs.readFileSync(path.join(final, '.complete'), 'utf8').trim() === pin &&
      fs.statSync(path.join(final, 'assets')).isDirectory() && fs.statSync(path.join(final, 'assets_lite')).isDirectory(); } catch { return false; } };
    const until = Date.now() + 900000; fs.mkdirSync(cacheRoot, { recursive: true });
    for (;;) {
      if (complete()) return { path: final, reused: true, sha: pin };
      if (fs.existsSync(final)) throw Error('incomplete/mismatched asset cache; not reused or removed');
      try { fs.mkdirSync(publish); break; } catch (e) { if (e.code !== 'EEXIST') throw e; }
      if (Date.now() >= until) throw Error('asset cache publication deadline');
      await delay(1000);
    }
    const temporary = final + `.tmp-${process.pid}-${crypto.randomUUID()}`;
    let archive, extract;
    try {
      if (complete()) return { path: final, reused: true, sha: pin };
      fs.mkdirSync(temporary);
      archive = child.spawn('git', ['archive', '--format=tar', pin, 'assets/', 'assets_lite/'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: process.env });
      extract = child.spawn('tar', ['-xf', '-', '-C', temporary], { cwd: root, stdio: ['pipe', 'ignore', 'pipe'], env: process.env });
      let stderr = '';
      for (const p of [archive, extract]) p.stderr.on('data', data => { stderr = (stderr + data).slice(-4096); });
      const finished = p => new Promise((resolve, reject) => { p.once('error', reject); p.once('exit', code => code === 0 ? resolve() : reject(Error(`asset export exit ${code}: ${stderr}`))); });
      await deadline(Promise.all([finished(archive), finished(extract), stream.pipeline(archive.stdout, extract.stdin)]), Math.max(1, until - Date.now()), 'asset export');
      fs.writeFileSync(path.join(temporary, '.complete'), pin + '\n', { flag: 'wx' });
      fs.renameSync(temporary, final);
      return { path: final, reused: false, sha: pin };
    } finally {
      for (const p of [archive, extract]) if (p && p.exitCode === null && p.signalCode === null) {
        p.kill('SIGKILL');
        await deadline(new Promise(resolve => { if (p.exitCode !== null || p.signalCode !== null) resolve(); else p.once('exit', resolve); }), 2000, 'asset child cleanup', true).catch(() => {});
      }
      if (fs.existsSync(temporary)) fs.rmSync(temporary, { recursive: true, force: true });
      fs.rmdirSync(publish);
    }
  }
  async function staticServer(cache) {
    const mimes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
      '.ktx2': 'image/ktx2', '.basis': 'application/octet-stream', '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
      '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.hdr': 'image/vnd.radiance',
      '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac',
      '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.txt': 'text/plain; charset=utf-8' };
    access = jsonLog('access.jsonl', 32 * 1024 * 1024);
    const instance = http.createServer(async (req, res) => {
      let requestPath = '/', file = null, stat = null;
      res.setHeader('Cache-Control', 'no-store');
      res.on('finish', () => {
        try { access.write({ at: new Date().toISOString(), path: requestPath, status: res.statusCode }); } catch { /* abort already requested */ }
        if (res.statusCode >= 400) { serverFailures++; if (serverErrors.length < 100) serverErrors.push({ path: requestPath, status: res.statusCode }); }
      });
      try {
        requestPath = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
        if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
        if (requestPath.includes('\0') || requestPath.includes('\\') || requestPath.split('/').some(s => s === '..' || s.startsWith('.'))) {
          res.writeHead(403); res.end(); return;
        }
        const rel = requestPath === '/' ? 'index.html' : requestPath.slice(1);
        for (const base of [root, ...(/^(assets|assets_lite)\//.test(rel) ? [cache] : [])]) {
          const candidate = path.resolve(base, rel);
          if (!within(base, candidate)) continue;
          try {
            const real = await fs.promises.realpath(candidate);
            if (!within(base, real)) continue;
            const candidateStat = await fs.promises.stat(real);
            if (candidateStat.isFile()) { file = real; stat = candidateStat; break; }
          } catch (e) { if (!['ENOENT', 'ENOTDIR'].includes(e.code)) throw e; }
        }
        if (!file) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': mimes[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': stat.size });
        if (req.method === 'HEAD') { res.end(); return; }
        await stream.pipeline(fs.createReadStream(file), res);
      } catch { if (!res.headersSent) { res.writeHead(500); res.end(); } else res.destroy(); }
    });
    instance.requestTimeout = 15000; instance.headersTimeout = 10000; instance.keepAliveTimeout = 1000;
    try { await deadline(new Promise((resolve, reject) => { instance.once('error', reject); instance.listen(0, '127.0.0.1', resolve); }), 10000, 'static server listen'); }
    catch (error) { instance.close(); instance.closeAllConnections(); throw error; }
    return instance;
  }
  function gameURL(tier) {
    return `http://127.0.0.1:${server.address().port}/index.html?qa=1&gfx2=core&qaTier=${tier}&qaProfile=T${tier}&v2=1&server=off&time=10:00&timefreeze=1&weather=clear`;
  }
  async function launch(chromium, load) {
    const args = [...launchArgs, ...(load ? ['--disable-blink-features=AutomationControlled'] : [])];
    const lifetime = { kind: load ? 'adaptive-load' : 'deterministic-and-display-probe', startedAt: new Date().toISOString(), flags: args, headless: false };
    result.browserLifetimes.push(lifetime);
    const owned = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: false, args, timeout: 45000 });
    browserVersion = owned.version(); lifetime.version = browserVersion;
    return owned;
  }
  async function closeBrowser() {
    if (!browser) return;
    await deadline(browser.close(), 20000, 'owned browser close', true);
    browser = null;
    result.browserLifetimes.at(-1).closedAt = new Date().toISOString();
  }
  async function contextFor(load) {
    const context = await deadline(browser.newContext({ ...(load ? { viewport: null } : { viewport, deviceScaleFactor }),
      serviceWorkers: 'block', acceptDownloads: false }), 15000, 'new context');
    context.setDefaultTimeout(15000); context.setDefaultNavigationTimeout(120000);
    await deadline(context.addInitScript(({ seed, load, viewport }) => {
      let state = seed >>> 0;
      Math.random = () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; };
      window.__nx137Settings = [];
      window.addEventListener('hp-graphics-change', event => {
        const row = { tMs: performance.now(), fps: event.detail?.fps ?? null, battery: event.detail?.battery ?? null };
        if (window.__nx137Settings.length < 128) window.__nx137Settings.push(row);
        else window.__nx137EventOverflow = true;
        // This listener precedes main.js. Preserve the real event time and read
        // the result after all synchronous settings listeners finish.
        queueMicrotask(() => {
          const gfx = window.__hp?.gfx;
          row.after = gfx?.pipeline?.describe ? { ...gfx.pipeline.describe(), floor: gfx.dynres.floor, overBudget: gfx.dynres.overBudget, cpuBound: null } : null;
          row.afterMs = performance.now();
        });
      });
      try { localStorage.setItem('hp3d.graphics.v1', JSON.stringify({ quality: 'auto', view: 'auto', shadows: true, npc: 'normal', weather: true, fps: 'auto', battery: false, data: false })); } catch { /* about:blank */ }
      window.__nx137Config = { seed, load, viewport };
    }, { seed, load, viewport }), 15000, 'context initialization');
    const errors = [], recordError = data => { if (errors.length < 128) errors.push(data); else controller.abort(Error('browser error buffer overflow')); };
    await deadline(context.route('**/*', route => {
      const request = new URL(route.request().url());
      if (request.protocol === 'http:' && request.hostname === '127.0.0.1' && Number(request.port) === server.address().port) return route.continue();
      if (['data:', 'blob:'].includes(request.protocol)) return route.continue();
      recordError({ type: 'external_request_blocked', path: request.pathname }); return route.abort('blockedbyclient');
    }), 15000, 'local-only request routing');
    if (typeof context.routeWebSocket === 'function') await deadline(context.routeWebSocket('**/*', socket => {
      recordError({ type: 'unexpected_websocket' }); socket.close();
    }), 15000, 'websocket blocking');
    const page = await deadline(context.newPage(), 15000, 'new page');
    const safeError = text => String(text).replace(/(https?:\/\/[^\s?#]+)[?#][^\s]*/g, '$1').slice(0, 1200);
    page.on('pageerror', error => recordError({ type: 'pageerror', message: safeError(error.message) }));
    page.on('console', message => { if (message.type() === 'error') recordError({ type: 'console', message: safeError(message.text()) }); });
    page.on('requestfailed', request => recordError({ type: 'requestfailed', path: new URL(request.url()).pathname, error: request.failure()?.errorText ?? null }));
    return { context, page, errors };
  }
  async function startGame(page, tier, load) {
    await deadline(page.bringToFront(), 15000, 'foreground game');
    await page.goto(gameURL(tier), { waitUntil: 'domcontentloaded', timeout: 120000 });
    const webdriver = await deadline(page.evaluate(() => navigator.webdriver), 15000, 'webdriver assertion');
    if (webdriver !== !load) throw Error(`navigator.webdriver must equal ${!load}`);
    await page.waitForFunction(() => window.__hp?.gfx?.pipeline?.describe && window.__hp?.hooks?.on, null, { timeout: 180000 });
    // Actual appearance and Start controls, without hiding the title or bypassing startGame.
    await page.locator('#appearanceChoice [data-gender="male"]').click();
    await page.locator('#startBtn').click({ timeout: 120000 });
    await page.waitForFunction(() => document.getElementById('titleScreen')?.classList.contains('hidden'), null, { timeout: 120000 });
    const ready = await deadline(page.evaluate(async () => {
      const hooks = await import('/js/gamehooks.js'), registry = await import('/js/v2/registry.js');
      const gameCtx = await new Promise((resolve, reject) => {
        let off; const timeout = setTimeout(() => { off?.(); reject(Error('frame-hook game context deadline')); }, 20000);
        off = hooks.on('frame', (_dt, _time, ctx) => { clearTimeout(timeout); off(); resolve(ctx); });
      });
      const ready = await registry.whenV2Ready(gameCtx);
      if (ready?.enabled !== true) throw Error('enabled-v2 readiness required');
      window.__nx137GameCtx = gameCtx;
      return { enabled: ready.enabled, webdriver: navigator.webdriver, tier: window.__hp.tier, gpu: window.__hp.gpu,
        describe: window.__hp.gfx.pipeline.describe(), foreground: document.visibilityState === 'visible' && document.hasFocus(),
        devicePixelRatio, viewport: { width: innerWidth, height: innerHeight } };
    }), 45000, 'frame context and v2 readiness');
    if (ready.tier !== tier || ready.describe.profile !== `T${tier}`) throw Error('actual tier/profile mismatch');
    if (typeof ready.gpu !== 'string' || !ready.gpu || /swiftshader|llvmpipe|software|d3d11/i.test(ready.gpu)) throw Error('real Metal GPU required');
    if (!ready.foreground || (!load && ready.devicePixelRatio !== deviceScaleFactor)) throw Error('foreground/DPR mismatch');
    return ready;
  }
  async function installCollector(page, setting) {
    return deadline(page.evaluate(async setting => {
      const hooks = await import('/js/gamehooks.js'), route = await import('/js/gfx/bench_route.js');
      const { groundHeight } = await import('/js/terrain.js');
      const graphics = await import('/js/graphics_settings.js');
      const hp = window.__hp, cameras = route.resolveRoute().filter(s => /^C[1-7]$/.test(s.id)).map(s => ({ id: s.id, anchor: s.anchor, walk: s.cameras.walk }));
      if (cameras.length !== 7) throw Error('C1-C7 route required');
      const frameTimes = [], rafTimes = [], routeEvents = [], transitions = [], state = { start: null, phase: 'warm', frames: 0, overflow: false };
      let rafHandle, nextRoute = 0, routeOrigin = null, cameraPose = null;
      let previousPolicy = hp.gfx.pipeline.describe();
      transitions.push({ tMs: performance.now(), scale: previousPolicy.scale, floor: hp.gfx.dynres.floor, cap: previousPolicy.frameCap,
        profile: previousPolicy.profile, settingsEvent: false, overBudget: hp.gfx.dynres.overBudget, cpuBound: null });
      const schedule = cameras.map((camera, i) => ({ ...camera, atMs: i * 120000 / 7, dwellMs: 120000 / 7 }));
      function move(camera, phase, atMs) {
        // Same world-eye placement as the existing bench, using its route data.
        // Keep this dispatch's time/weather URL unchanged throughout the route.
        const c = camera.walk, y = groundHeight(c.x, c.z) + c.height;
        if (hp.teleport(c.x, c.z, c.yaw, c.pitch, .1) === false) throw Error('route teleport rejected');
        cameraPose = () => {
          hp.camera.position.set(c.x, y, c.z);
          hp.camera.lookAt(c.x + Math.sin(c.yaw) * Math.cos(c.pitch), y - Math.sin(c.pitch), c.z + Math.cos(c.yaw) * Math.cos(c.pitch));
          hp.camera.updateMatrixWorld();
        };
        cameraPose();
        routeEvents.push({ phase, atMs, id: camera.id, requested: camera.walk, actualEye: hp.camera.position.toArray(),
          actualPlayer: hp.pState.pos.toArray(), yaw: hp.camYaw(), teleportPitch: c.pitch, teleportDistance: .1 });
      }
      const offCamera = hooks.on('camera', () => cameraPose?.());
      move(cameras[0], 'warm', 0);
      const off = hooks.on('frame', () => {
        const now = performance.now(); state.frames++;
        const describe = hp.gfx.pipeline.describe();
        if (describe.frameCap !== previousPolicy.frameCap || describe.profile !== previousPolicy.profile) {
          if (transitions.length < 128) transitions.push({ tMs: now, scale: describe.scale, floor: hp.gfx.dynres.floor,
            cap: describe.frameCap, profile: describe.profile, settingsEvent: false, overBudget: hp.gfx.dynres.overBudget, cpuBound: null });
          else state.overflow = true;
          previousPolicy = describe;
        }
        if (state.phase === 'measure' || state.phase === 'load') {
          if (frameTimes.length < 40000) frameTimes.push(now); else state.overflow = true;
          if (state.phase === 'measure') while (nextRoute < schedule.length && now - routeOrigin >= schedule[nextRoute].atMs) move(schedule[nextRoute++], 'measure', now - routeOrigin);
        }
      });
      function observeRaf() {
        if (state.phase === 'stopped') return;
        state.foreground = (state.foreground ?? true) && document.visibilityState === 'visible' && document.hasFocus();
        if (state.phase === 'measure' || state.phase === 'load') { if (rafTimes.length < 64000) rafTimes.push(performance.now()); else state.overflow = true; }
        rafHandle = requestAnimationFrame(observeRaf);
      }
      rafHandle = requestAnimationFrame(observeRaf);
      hp.gfx.stats.start({ cap: () => hp.gfx.pipeline.describe().frameCap, capacity: 32768 });
      graphics.saveGraphicsSettings({ ...graphics.loadGraphicsSettings(), ...setting });
      window.__nx137Collector = { state, schedule, frameTimes, rafTimes, routeEvents, transitions,
        measure() {
          state.phase = 'measure'; state.start = performance.now(); routeOrigin = state.start; nextRoute = 1;
          frameTimes.length = 0; rafTimes.length = 0; move(schedule[0], 'measure', 0);
          return state.start;
        },
        load() { state.phase = 'load'; state.start = performance.now(); frameTimes.length = 0; rafTimes.length = 0; return state.start; },
        stop() { state.phase = 'stopped'; off(); offCamera(); cancelAnimationFrame(rafHandle); hp.gfx.stats.stop(); },
      };
      return { cameras, schedule, describe: hp.gfx.pipeline.describe(), settingsEvents: window.__nx137Settings.slice(),
        dynresPinned: hp.gfx.dynres.pinned };
    }, setting), 20000, 'install frame collector');
  }
  async function sample(page, metadata, since) {
    const observation = await deadline(page.evaluate(() => {
      const hp = window.__hp, gfx = hp.gfx, describe = gfx.pipeline.describe(), dynres = gfx.dynres;
      return { tMs: performance.now(), tier: hp.tier, gpu: hp.gpu, profile: describe.profile, cap: describe.frameCap,
        scale: describe.scale, floor: dynres.floor, describe, settingsEvent: false, settingsEvents: window.__nx137Settings.slice(),
        overBudget: dynres.overBudget, cpuBound: null, cpuBoundReason: 'Public dynres.cpuBound is a cumulative counter, not the current boolean flag.',
        cpuBoundCount: dynres.cpuBound, dynres: { pinned: dynres.pinned, range: dynres.range, history: dynres.history(128) },
        governor: { profile: gfx.governor.profile, demoted: gfx.governor.demoted, overBudgetAtFloor: gfx.governor.overBudgetAtFloor },
        eventOverflow: window.__nx137EventOverflow === true,
        foreground: document.visibilityState === 'visible' && document.hasFocus(), webdriver: navigator.webdriver,
        viewport: { width: innerWidth, height: innerHeight }, devicePixelRatio,
        stats: gfx.stats.window(1000), statsDiagnostics: gfx.stats.diagnostics(),
        frames: window.__nx137Collector?.state.frames ?? null };
    }), 15000, 'one-second game sample');
    return { ...metadata, ...observation, elapsedMs: observation.tMs - since, ...readContention() };
  }
  function orderedScaleSamples(samples, transitions = []) {
    const events = [...new Map(samples.flatMap(s => s.settingsEvents).map(e => [e.tMs, e])).values()];
    const ordered = samples.map(s => ({ tMs: s.tMs, scale: s.scale, floor: s.floor, cap: s.cap, profile: s.profile,
      settingsEvent: false, overBudget: s.overBudget, cpuBound: s.cpuBound }));
    for (const event of events) {
      if (!event.after) continue;
      const after = event.after;
      ordered.push({ tMs: event.tMs, scale: after.scale, floor: after.floor, cap: after.frameCap, profile: after.profile,
        settingsEvent: true, overBudget: after.overBudget, cpuBound: after.cpuBound });
    }
    return [...ordered, ...transitions].sort((a, b) => a.tMs - b.tMs);
  }
  async function observeFor(page, metadata, durationMs, phase, samples) {
    const origin = await deadline(page.evaluate(() => performance.now()), 15000, 'observation origin'), nodeStart = Date.now();
    let index = 0, lastAt = nodeStart, previousContention = false;
    while (Date.now() - nodeStart < durationMs) {
      checkAbort(); const next = await sample(page, { ...metadata, phase }, origin); samples.push(next);
      const at = Date.now();
      if (next.gpuContention !== false || previousContention !== false) contentionWaitMs += at - lastAt;
      lastAt = at; previousContention = next.gpuContention;
      if (contentionWaitMs >= 900000) throw Error('GPU contended: 15 minute total contention/unknown wait exhausted');
      if (samples.length > 400) throw Error('sample buffer exceeded');
      index++; const wait = Math.min(nodeStart + durationMs, nodeStart + index * 1000) - Date.now();
      if (wait > 0) await delay(wait);
    }
    samples.push(await sample(page, { ...metadata, phase }, origin));
    return { nodeDurationMs: Date.now() - nodeStart, browserDurationMs: samples.at(-1).tMs - origin };
  }
  const differences = times => times.slice(1).map((at, i) => at - times[i]);
  function stateProblems(samples, tier, load, expectedDpr = deviceScaleFactor) {
    const reasons = [];
    if (samples.some(s => !s.foreground)) reasons.push('foreground lost');
    if (samples.some(s => s.webdriver !== !load)) reasons.push('webdriver mode changed');
    if (samples.some(s => s.tier !== tier || s.profile !== `T${tier}`)) reasons.push('actual tier/profile changed');
    if (samples.some(s => s.stats.cap !== s.cap)) reasons.push('stats/pipeline cap mismatch');
    if (samples.some(s => s.devicePixelRatio !== expectedDpr)) reasons.push('DPR changed');
    if (samples.some(s => s.eventOverflow)) reasons.push('settings event buffer overflow');
    if (load && samples.some(s => s.dynres.pinned)) reasons.push('adaptive controller unexpectedly pinned');
    if (!load && samples.some(s => !s.dynres.pinned)) reasons.push('deterministic controller not fixed by webdriver');
    return reasons;
  }
  async function runCase(row, attempt, display) {
    const { context, page, errors } = await contextFor(false), samples = [], file = `${row.id}-attempt${attempt}.json`;
    const config = { sourceSha: SOURCE_SHA, tier: row.tier, profile: row.profile, viewport, deviceScaleFactor, seed,
      flags: launchArgs, storage: 'fresh context; graphics defaults; actual appearance choice', weather: 'clear', time: '10:00', timefreeze: true,
      route: 'bench_route.resolveRoute C1-C7 walk; 120000/7 ms dwells', settings: { fps: row.fps, battery: row.battery } };
    const configId = crypto.createHash('sha256').update(JSON.stringify(config)).digest('hex');
    const capture = { sourceSha: SOURCE_SHA, configId, config, machine: result.machine, browser: browserVersion, errors, samples,
      requestedFps: row.fps, effectiveCap: null, displayLimitHz: display.refreshHz,
      display120: row.fps === '120' ? display.display120 : 'N/A',
      cadence120: { ok: null, reason: row.fps === '120' && display.mode === 'active_60_hz' ? 'display120:UNMEASURED_HARDWARE' : 'policy cap is not 120' }, reasons: [], ok: false };
    const beforeFailures = serverFailures;
    try {
      capture.ready = await startGame(page, row.tier, false);
      capture.route = await installCollector(page, { fps: row.fps, battery: row.battery });
      capture.effectiveCap = capture.route.describe.frameCap;
      if (capture.effectiveCap !== row.effectiveCap) throw Error('effective frameCap differs from dispatch policy');
      if (!capture.route.settingsEvents.some(e => e.fps === row.fps && e.battery === row.battery)) throw Error('saveGraphicsSettings event not observed');
      const metadata = { sourceSha: SOURCE_SHA, configId, machine: result.machine, browser: browserVersion, requestedFps: row.fps,
        effectiveCap: row.effectiveCap, displayLimitHz: display.refreshHz };
      capture.warm = await observeFor(page, metadata, 30000, 'warm', samples);
      capture.measureStartMs = await deadline(page.evaluate(() => window.__nx137Collector.measure()), 15000, 'start measurement');
      capture.measure = await observeFor(page, metadata, 120000, 'measure', samples);
      capture.raw = await deadline(page.evaluate(() => {
        const c = window.__nx137Collector, stats = window.__hp.gfx.stats;
        const out = { frameTimesMs: c.frameTimes, rafTimesMs: c.rafTimes, routeEvents: c.routeEvents, transitions: c.transitions, overflow: c.state.overflow, foreground: c.state.foreground,
          endMs: performance.now(), stats: stats.window(130000), diagnostics: stats.diagnostics() };
        c.stop(); return out;
      }), 20000, 'drain frame trace');
      const intervalsMs = differences(capture.raw.frameTimesMs), rafIntervalsMs = differences(capture.raw.rafTimesMs);
      const scaleSamples = orderedScaleSamples(samples, capture.raw.transitions);
      capture.analysis = analyzePacing({ intervalsMs, requestedFps: row.fps, effectiveCap: row.effectiveCap, battery: row.battery, scaleSamples });
      capture.raf = intervalSummary(rafIntervalsMs);
      capture.reasons.push(...stateProblems(samples, row.tier, false));
      if (!capture.raw.foreground) capture.reasons.push('foreground lost during independent rAF');
      if (samples.some(s => s.cap !== row.effectiveCap)) capture.reasons.push('effective cap changed during case');
      if (capture.raw.overflow || capture.analysis.durationMs < 119000 || capture.measure.browserDurationMs < 120000) capture.reasons.push('incomplete 120 second frame trace');
      if (capture.raf.durationMs < 119000 || capture.raf.validCount !== capture.raf.count) capture.reasons.push('incomplete independent rAF trace');
      if (capture.raw.routeEvents.filter(e => e.phase === 'measure').length !== 7) capture.reasons.push('incomplete route');
      const frameCount = capture.raw.diagnostics.sequence;
      capture.statsCrossCheck = { renderedFrames: frameCount, hookFrames: capture.raw.frameTimesMs.length,
        note: 'Stats sequence includes warm-up. Per-second sequence deltas are compared with frame-hook deltas.', ok: true };
      for (let i = 1; i < samples.length; i++) {
        if (Math.abs((samples[i].statsDiagnostics.sequence - samples[i - 1].statsDiagnostics.sequence) - (samples[i].frames - samples[i - 1].frames)) > 2)
          capture.statsCrossCheck.ok = false;
      }
      if (!capture.statsCrossCheck.ok) capture.reasons.push('stats/frame-hook count mismatch');
      const hardwareLimited = row.effectiveCap === 120 && display.mode === 'active_60_hz';
      if (hardwareLimited) {
        // The policy cap stays 120. This diagnostic is explicitly about the 60 Hz display limit.
        capture.displayLimitedAnalysis = analyzePacing({ intervalsMs, requestedFps: 120, effectiveCap: 60, battery: false, scaleSamples });
        capture.cadence120 = { ok: null, reason: 'display120:UNMEASURED_HARDWARE' };
        if (!capture.displayLimitedAnalysis.ok) capture.reasons.push(...capture.displayLimitedAnalysis.reasons);
        if (!capture.analysis.policyOk) capture.reasons.push('scale/cap event policy violation');
      } else {
        if (!capture.analysis.ok) capture.reasons.push(...capture.analysis.reasons);
        if (row.effectiveCap === 120) capture.cadence120 = { ok: capture.analysis.ok, reason: null };
      }
    } catch (error) { capture.captureError = error.message; capture.reasons.push(error.message); }
    finally {
      if (!capture.raw) {
        capture.partial = await deadline(page.evaluate(() => {
          const c = window.__nx137Collector;
          return c ? { frameTimesMs: c.frameTimes, rafTimesMs: c.rafTimes, routeEvents: c.routeEvents, transitions: c.transitions, phase: c.state.phase } : null;
        }).catch(() => null), 5000, 'partial trace retention', true).catch(() => null);
      }
      await deadline(page.evaluate(() => window.__nx137Collector?.stop()).catch(() => {}), 5000, 'collector cleanup', true).catch(() => {});
      let closeError = null;
      try { await deadline(context.close(), 15000, 'case context close', true); }
      catch (error) { closeError = error; capture.reasons.push(`context cleanup: ${error.message}`); }
      capture.uncontended = samples.length > 0 && samples.every(s => s.gpuContention === false);
      if (!capture.uncontended) capture.reasons.push('GPU contended or unknown');
      if (errors.length || serverFailures > beforeFailures) capture.reasons.push('browser/request/HTTP errors');
      capture.retryForContention = samples.some(s => s.gpuContention !== false) && !capture.captureError && !errors.length && serverFailures === beforeFailures;
      capture.ok = capture.reasons.length === 0;
      writeJSON(file, capture); row.attempts.push({ file, ok: capture.ok, uncontended: capture.uncontended, reasons: capture.reasons });
      if (closeError) throw closeError;
    }
    return capture;
  }
  async function loadCase(tier, display, attempt) {
    const { context, page, errors } = await contextFor(true), samples = [];
    const capture = { file: `load-T${tier}-attempt${attempt}.json`, sourceSha: SOURCE_SHA, tier, profile: `T${tier}`, browser: browserVersion, machine: result.machine, errors, samples,
      governor: { status: 'N/A', reason: 'Only T2M can demote; this dispatch measures T1 and T3.' },
      adaptation: { status: 'UNMEASURED', reason: null }, reasons: [], restored: false, ok: false };
    let cdp, windowId, bounds, enlargedAt = null, resizeWatchdog = null, restorePromise = null;
    const beforeFailures = serverFailures;
    function restoreWindow() {
      if (!cdp || !bounds) return Promise.resolve();
      if (restorePromise) return restorePromise;
      restorePromise = (async () => {
        await deadline(cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }), 2000, 'normalize window', true);
        const normal = { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height };
        await deadline(cdp.send('Browser.setWindowBounds', { windowId, bounds: normal }), 2000, 'restore window bounds', true);
        if (bounds.windowState !== 'normal') await deadline(cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: bounds.windowState } }), 2000, 'restore window state', true);
        capture.restoredBounds = await deadline(cdp.send('Browser.getWindowBounds', { windowId }), 2000, 'verify restored bounds', true);
        capture.restored = Object.entries(bounds).every(([key, value]) => capture.restoredBounds.bounds[key] === value);
        if (enlargedAt !== null) capture.enlargedDurationMs = Date.now() - enlargedAt;
        if (capture.enlargedDurationMs > 60000) capture.reasons.push('resize exceeded 60 seconds');
      })().catch(error => { capture.reasons.push(`restore: ${error.message}`); });
      return restorePromise;
    }
    try {
      cdp = await deadline(context.newCDPSession(page), 10000, 'load CDP session');
      ({ windowId, bounds } = await deadline(cdp.send('Browser.getWindowForTarget'), 5000, 'load native window'));
      capture.originalBounds = bounds;
      await deadline(cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }), 5000, 'normalize initial window');
      await deadline(cdp.send('Browser.setWindowBounds', { windowId, bounds: { width: viewport.width, height: viewport.height } }), 5000, 'initial native window size');
      capture.ready = await startGame(page, tier, true);
      capture.route = await installCollector(page, { fps: '60', battery: false });
      if (await deadline(page.evaluate(() => navigator.webdriver), 10000, 'load webdriver assertion') !== false) throw Error('load must use navigator.webdriver===false');
      if (capture.route.dynresPinned) throw Error('load controller is pinned');
      const config = { sourceSha: SOURCE_SHA, tier, profile: `T${tier}`, viewport: capture.ready.viewport, deviceScaleFactor: capture.ready.devicePixelRatio, seed,
        flags: [...launchArgs, '--disable-blink-features=AutomationControlled'], storage: 'fresh defaults; actual appearance',
        weather: 'clear', time: '10:00', timefreeze: true, route: 'C1 walk', resize: { width: 2560, height: 1440, durationMs: 45000, watchdogMs: 50000 } };
      const configId = crypto.createHash('sha256').update(JSON.stringify(config)).digest('hex');
      capture.config = config; capture.configId = configId;
      const metadata = { sourceSha: SOURCE_SHA, configId, machine: result.machine, browser: browserVersion, requestedFps: 60,
        effectiveCap: capture.route.describe.frameCap, displayLimitHz: display.refreshHz };
      capture.frameStartMs = await deadline(page.evaluate(() => window.__nx137Collector.load()), 10000, 'load frame collection');
      await observeFor(page, metadata, 5000, 'baseline', samples);
      enlargedAt = Date.now();
      // The independent native-window watchdog also restores on a stalled
      // renderer/sample. Normal load ends at 45 s, leaving restoration margin.
      resizeWatchdog = setTimeout(() => { capture.resizeWatchdogFired = true; void restoreWindow(); }, 50000);
      await deadline(cdp.send('Browser.setWindowBounds', { windowId, bounds: { width: 2560, height: 1440 } }), 3000, 'enlarge native window');
      capture.enlargedBounds = await deadline(cdp.send('Browser.getWindowBounds', { windowId }), 3000, 'read enlarged window');
      capture.loadDuration = await observeFor(page, metadata, 45000, 'resized-load', samples);
      if (capture.loadDuration.browserDurationMs < 45000) capture.reasons.push('incomplete load observations');
      if (!samples.some(s => s.phase === 'resized-load' && (s.viewport.width > capture.ready.viewport.width || s.viewport.height > capture.ready.viewport.height)))
        capture.reasons.push('native resize did not enlarge the drawing viewport');
    } catch (error) { capture.captureError = error.message; capture.reasons.push(error.message); }
    finally {
      // Native window bounds are restored even after a readiness/sample failure.
      clearTimeout(resizeWatchdog); await restoreWindow();
      capture.raw = await deadline(page.evaluate(() => {
        const c = window.__nx137Collector;
        if (!c) return null;
        const trace = { frameTimesMs: c.frameTimes, rafTimesMs: c.rafTimes, transitions: c.transitions, routeEvents: c.routeEvents, overflow: c.state.overflow, foreground: c.state.foreground };
        c.stop(); return trace;
      }).catch(() => null), 5000, 'load trace retention', true).catch(() => null);
      await deadline(page.evaluate(() => window.__nx137Collector?.stop()).catch(() => {}), 5000, 'load collector cleanup', true).catch(() => {});
      let closeError = null;
      try { await deadline(context.close(), 15000, 'load context close', true); }
      catch (error) { closeError = error; capture.reasons.push(`context cleanup: ${error.message}`); }
      capture.reasons.push(...stateProblems(samples, tier, true, capture.ready?.devicePixelRatio));
      if (!capture.restored) capture.reasons.push('window restoration unverified');
      capture.uncontended = samples.length > 0 && samples.every(s => s.gpuContention === false);
      if (!capture.uncontended) capture.reasons.push('GPU contended or unknown');
      if (errors.length || serverFailures > beforeFailures) capture.reasons.push('browser/request/HTTP errors');
      const policy = analyzePacing({ intervalsMs: differences(capture.raw?.frameTimesMs || []), requestedFps: 60, effectiveCap: 60, battery: false,
        scaleSamples: orderedScaleSamples(samples, capture.raw?.transitions) });
      // Only state/event policy is judged for load; its cadence is not a controlled pacing run.
      capture.policy = { ok: policy.policyOk, violations: policy.violations.filter(v => /scale_|cap_change_|t2m_/.test(v.code)) };
      capture.frameTimingDiagnostic = policy;
      if (!capture.raw?.frameTimesMs.length || capture.raw.overflow) capture.reasons.push('missing/overflowed load frame trace');
      if (!capture.raw?.foreground) capture.reasons.push('foreground lost during independent load rAF');
      if (!capture.policy.ok) capture.reasons.push('load state policy violation; TODO GQ4/GQ5 owner reproduction');
      const moved = new Set(samples.map(s => s.scale)).size > 1;
      capture.adaptation = !capture.loadDuration ? { status: 'UNMEASURED', reason: 'Load did not complete.' } :
        { status: moved ? 'EXERCISED' : 'NOT_EXERCISED', reason: moved ? null : 'Scale never moved; neither PASS nor FAIL.' };
      capture.retryForContention = samples.some(s => s.gpuContention !== false) && !capture.captureError && !errors.length && serverFailures === beforeFailures;
      capture.ok = capture.reasons.length === 0;
      writeJSON(capture.file, capture);
      if (closeError) throw closeError;
    }
    return capture;
  }
  try {
    const changed = git(['diff', '--name-only', SOURCE_SHA]).split('\n').filter(Boolean);
    const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean);
    if ([...changed, ...untracked].some(p => !allowed.includes(p))) throw Error('dispatch inputs changed outside owned allowlist');
    result.inputCheck = { sourceSha: SOURCE_SHA, head: git(['rev-parse', 'HEAD']), changed, untracked };
    result.displayAwake = { wrapper: 'caffeinate -du --', heldFor: 'capture process lifetime', systemSettingsChanged: false };
    const source = git(['show', `${SOURCE_SHA}:js/assets.js`]), matches = [...source.matchAll(/^export const ASSETS_SHA\s*=\s*['"]([0-9a-f]{40})['"]/gm)];
    if (matches.length !== 1) throw Error('missing/ambiguous dispatch ASSETS_SHA');
    const pin = matches[0][1], commit = command('git', ['rev-parse', '--verify', `${pin}^{commit}`]);
    const refs = ['refs/heads/assets-storage', 'refs/remotes/origin/assets-storage'].map(ref => {
      const present = command('git', ['show-ref', '--verify', ref]);
      const ancestor = present.exit === 0 ? command('git', ['merge-base', '--is-ancestor', pin, ref]) : null;
      return { ref, present, ancestor };
    });
    result.assets = { pin, commit, refs, verified: commit.exit === 0 && refs.some(r => r.ancestor?.exit === 0) };
    writeJSON('asset-preflight.json', result.assets);
    const displayStarted = Date.now(), profiler = command('system_profiler', ['SPDisplaysDataType', '-json'], 60000);
    writeJSON('system-profiler.json', profiler);
    let systemProfiler = null;
    if (profiler.exit === 0) { try { systemProfiler = JSON.parse(profiler.stdout); } catch { addReason('invalid system_profiler JSON'); } }
    else addReason('system_profiler failed or exceeded 60 second deadline');
    result.display = classifyDisplay({ systemProfiler });
    writeJSON('display-preflight.json', { sourceSha: SOURCE_SHA, elapsedMs: Date.now() - displayStarted, ...result.display });
    if (!result.assets.verified) addReason('pinned asset ancestry unavailable: neither permitted assets-storage ref proves the local pin');
    if (!result.display.activeCount) addReason('no active display');
    if (result.reasons.length) throw Error('early preflight gate: browser capture not started');
    if (process.platform !== 'darwin' || process.arch !== 'arm64') throw Error('native arm64 macOS capture required');
    if (!process.env.CHROME_PATH) throw Error('CHROME_PATH is required on darwin');
    if (!process.env.HPW_MAC_LOCK_ROOT) throw Error('HPW_MAC_LOCK_ROOT required for sibling lease observations');
    lockRoot = path.resolve(process.env.HPW_MAC_LOCK_ROOT);
    result.assetCache = await assetsCache(pin);
    // Asset setup can take up to 15 minutes. Re-read the actual display just
    // before the bounded display preflight, rather than reusing stale setup data.
    const preflightStart = Date.now(), activeProfiler = command('system_profiler', ['SPDisplaysDataType', '-json'], 60000);
    writeJSON('system-profiler-active.json', activeProfiler);
    if (activeProfiler.exit !== 0) throw Error('active system_profiler failed or exceeded 60 second deadline');
    systemProfiler = JSON.parse(activeProfiler.stdout);
    if (!classifyDisplay({ systemProfiler }).activeCount) throw Error('no active display before headed preflight');
    // Browser profiles/download scratch are owned temporary state, outside both
    // checkout and evidence. Preserve NODE_OPTIONS and restore TMPDIR on exit.
    const nativeOut = path.join(path.resolve(process.env.HPW_WORK || path.resolve(root, '../../..')), 'jobs-out', process.env.HPW_JOB_TAG || 'NYDdc');
    fs.mkdirSync(nativeOut, { recursive: true }); runtimeTemp = fs.mkdtempSync(path.join(nativeOut, 'runtime-'));
    previousTmpDir = process.env.TMPDIR; process.env.TMPDIR = runtimeTemp;
    const { acquireGpu, gpuChromeArgs } = await import('../gpulock.mjs');
    const { PW_URL } = await import('../pw.mjs');
    const { createRequire } = await import('node:module');
    const dependency = createRequire(import.meta.url).resolve(PW_URL.startsWith('file:') ? url.fileURLToPath(PW_URL) : PW_URL);
    result.dependencies = { playwright: { resolved: dependency, source: 'PW_URL; preinstalled require.resolve only' } };
    const { chromium } = await import(PW_URL);
    launchArgs = [...gpuChromeArgs(), '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader=false', ...antiThrottle];
    if (!launchArgs.includes('--use-angle=metal')) throw Error('gpuChromeArgs() did not supply Metal');
    const inherited = JSON.parse(process.env.HPW_MAC_GPU_LEASE || 'null');
    if (!inherited || typeof inherited.dir !== 'string') throw Error('inherited Mac GPU lease required');
    const parent = readLeaseSnapshot(inherited.dir).owner;
    if (!Number.isSafeInteger(parent.pid) || parent.pid <= 0 || parent.pid !== inherited.pid || typeof parent.token !== 'string' || !parent.token || parent.token !== inherited.token)
      throw Error('inherited GPU owner does not match its current lease');
    try { process.kill(parent.pid, 0); } catch { throw Error('inherited GPU owner is not verifiably alive'); }
    releaseGpu = await acquireGpu('NX137 frame pacing', 60000);
    const ownDir = releaseGpu.lease?.dir ?? releaseGpu.lockDir;
    if (ownDir !== path.join(inherited.dir, 'child')) throw Error('GPU acquisition did not reenter the inherited own lease');
    ownSlot = ['apple-gpu.lock', 'apple-gpu.lock-2', 'apple-gpu.lock-3'].find(slot => ownDir && within(path.join(lockRoot, slot), ownDir));
    if (!ownSlot) throw Error('cannot identify inherited own GPU slot');
    result.flags = launchArgs; waitLog = jsonLog('contention-waits.jsonl');
    server = await staticServer(result.assetCache.path);
    browser = await launch(chromium, false);
    const probeContext = await deadline(browser.newContext({ viewport, deviceScaleFactor, serviceWorkers: 'block' }), 15000, 'probe context');
    try {
      const page = await deadline(probeContext.newPage(), 15000, 'probe page');
      await deadline(page.bringToFront(), 10000, 'foreground probe');
      await page.setContent('<!doctype html><title>NX137 timing probe</title><p>Foreground display timing probe</p>', { timeout: 10000 });
      const observations = [];
      const probe = deadline(page.evaluate(() => new Promise(resolve => {
        const times = [], start = performance.now(); let foreground = true;
        function tick() {
          const now = performance.now(); times.push(now); foreground &&= document.visibilityState === 'visible' && document.hasFocus();
          if (now - start >= 10000 || times.length >= 64000) resolve({ times, durationMs: now - start, foreground }); else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      })), 20000, 'headed foreground 10 second rAF probe');
      let done = false; probe.finally(() => { done = true; }).catch(() => {});
      while (!done) { observations.push({ sourceSha: SOURCE_SHA, ...readContention() }); await delay(1000); }
      const raw = await probe, raf = { ...raw, intervalsMs: differences(raw.times) };
      result.display = classifyDisplay({ systemProfiler, raf });
      result.display.preflightElapsedMs = Date.now() - preflightStart;
      if (result.display.preflightElapsedMs > 600000) throw Error('display preflight exceeded ten minutes');
      writeJSON('foreground-raf-probe.json', { sourceSha: SOURCE_SHA, browser: browserVersion, machine: result.machine, flags: launchArgs, raw: raf, observations, verdict: result.display });
      if (!result.display.ok) throw Error(`display preflight: ${result.display.reasons.join(', ')}`);
    } finally { await deadline(probeContext.close(), 15000, 'probe context close', true); }
    if (result.display.mode === 'active_60_hz') result.open.push('120 Hz hardware capture: display120:UNMEASURED_HARDWARE');
    for (const row of plan) {
      let attempt = 0;
      for (;;) {
        await waitUncontended(row.id);
        console.log(`NX137 case ${row.id} attempt ${attempt + 1}`);
        const capture = await runCase(row, ++attempt, result.display);
        if (contentionWaitMs >= 900000) throw Error('GPU contended: total wait/contended observations exceeded 15 minutes');
        if (capture.retryForContention) continue;
        row.status = capture.ok ? 'PASS' : 'FAIL';
        row.display120 = row.fps === '120' ? result.display.display120 : 'N/A';
        row.cadence120 = capture.cadence120;
        if (!capture.ok) addReason(`${row.id}: ${capture.reasons.join('; ')}`);
        break;
      }
    }
    await closeBrowser();
    browser = await launch(chromium, true);
    for (const tier of [1, 3]) {
      const row = result.load.find(row => row.tier === tier); let attempt = 0;
      for (;;) {
        await waitUncontended(`load-T${tier}`);
        const capture = await loadCase(tier, result.display, ++attempt);
        row.attempts.push({ file: capture.file, ok: capture.ok, uncontended: capture.uncontended, reasons: capture.reasons });
        if (contentionWaitMs >= 900000) throw Error('GPU contended: total wait/contended observations exceeded 15 minutes');
        if (capture.retryForContention) continue;
        Object.assign(row, { status: capture.ok ? 'PASS' : 'FAIL', ok: capture.ok, adaptation: capture.adaptation });
        if (!capture.ok) addReason(`load-T${tier}: ${capture.reasons.join('; ')}`);
        break;
      }
    }
  } catch (error) { addReason(error.message); }
  finally {
    // Close only resources created here. Other GPU owners and their leases are read-only.
    try { await closeBrowser(); } catch (error) { addReason(`browser cleanup: ${error.message}`); }
    if (server) {
      try { await deadline(new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }), 10000, 'static server close', true); }
      catch (error) { addReason(`server cleanup: ${error.message}`); }
    }
    try { releaseGpu?.(); } catch (error) { addReason(`GPU lease cleanup: ${error.message}`); }
    if (runtimeTemp) {
      if (previousTmpDir === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = previousTmpDir;
      if (!browser) { try { fs.rmSync(runtimeTemp, { recursive: true, force: true }); } catch (error) { addReason(`owned temporary profile cleanup: ${error.message}`); } }
      else addReason('owned browser cleanup incomplete; owned temporary profile retained');
    }
    for (const log of [...openLogs]) log.close();
    clearTimeout(hardTimer); process.removeListener('SIGTERM', interrupt); process.removeListener('SIGINT', interrupt);
    result.contentionWaitMs = contentionWaitMs;
    result.http = server ? { failures: serverFailures, firstErrors: serverErrors, authoritativeLog: 'access.jsonl' } :
      { failures: null, firstErrors: [], authoritativeLog: null, reason: 'static server not started' };
    result.finishedAt = new Date().toISOString(); result.elapsedMs = Date.now() - startedAt;
    result.ok = result.reasons.length === 0 && plan.every(row => row.status === 'PASS') && result.load.length === 2 && result.load.every(row => row.ok);
    result.status = result.ok ? 'GO' : 'NO-GO';
    if (!result.ok) for (const row of plan) if (row.status === 'UNMEASURED') row.reason = result.reasons.join('; ');
    if (!result.ok) for (const row of result.load) if (row.status === 'UNMEASURED') row.reason = result.reasons.join('; ');
    writeJSON('summary.json', result);
    console.log(`NX137 ${result.status}: ${result.ok ? 'capture complete' : result.reasons.join('; ')}`);
    process.exitCode = result.ok ? 0 : 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2)).catch(error => { console.error(`NX137: ${error.message}`); process.exitCode = 1; });
}
