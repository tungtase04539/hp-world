import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Native Safari only. Importing this module does no IO, environment inspection,
// lease acquisition, server work, or browser work. The analyzers also run on Linux.
const BASE_SHA = 'a240d000a5c1c6a82e3d403c1ed4917a7cdb2189';
const ERROR_TYPES = new Set(['error', 'unhandledrejection', 'console.error',
  'worker-error', 'worker-message-error', 'shader-compile', 'shader-link', 'program-error']);
const PROFILE_TIERS = Object.freeze({ T0: 0, T1: 1, T2M: 2, T2: 2, T3: 3 });
const SEED = 1210314159;
const VIEWPORT = Object.freeze({ width: 1280, height: 720 });
const OWNED_FILES = new Set(['tools/qa/mac/webkit_matrix.mjs', 'tests/qa/nx121_webkit.test.mjs', 'docs/NX121_REPORT.md']);

export function validateSourceChanges(baseIsAncestor, changed) {
  if (baseIsAncestor !== true) return ['Dispatch base is not an ancestor of checkout HEAD'];
  if (!Array.isArray(changed) || changed.some(file => typeof file !== 'string')) return ['Changed-file inventory unavailable'];
  return changed.filter(file => !OWNED_FILES.has(file)).map(file => `Measured input differs from dispatch base: ${file}`);
}

/** Unknown desktop state cannot admit a headed performance capture. */
export function validateDesktopState(state) {
  const problems = [];
  if (state?.screenLockKeyPresent !== false || state?.consoleLocked !== false)
    problems.push('console locked or lock state unavailable');
  if (state?.displayError !== 0 || !Array.isArray(state?.displays) ||
      !state.displays.some(display => display?.online === true && display.active === true && display.asleep === false))
    problems.push('no confirmed awake active display');
  return problems;
}

/** Only an identical explicit eventId denotes one event seen by two observers.
 * Neither message equality, stack equality, nor object identity deduplicates events.
 * First-observer details and every subsequent observation remain available.
 */
export function collectWebKitErrors(events) {
  if (!Array.isArray(events)) throw new TypeError('events must be an array');
  const rows = [], byId = new Map();
  for (const event of events) {
    if (!event || typeof event !== 'object' || Array.isArray(event)) continue;
    if (!ERROR_TYPES.has(event.type) && event.level !== 'error') continue;
    if (['shader-compile', 'shader-link'].includes(event.type) && event.failed === false) continue;
    const id = typeof event.eventId === 'string' && event.eventId.length || typeof event.eventId === 'number' && Number.isFinite(event.eventId) ? event.eventId : null;
    const observation = { ...event };
    if (id !== null && byId.has(id)) {
      byId.get(id).observations.push(observation);
      continue;
    }
    const row = { ...event, observations: [observation] };
    rows.push(row);
    if (id !== null) byId.set(id, row);
  }
  return rows;
}

export function buildCaseURL(port, { profile = 'T1', v2 = 1, drive = false } = {}) {
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) throw new Error('Invalid loopback port');
  if (v2 !== 0 && v2 !== 1) throw new Error('v2 must be 0 or 1');
  const lite = profile === 'LITE';
  if (!lite && !Object.hasOwn(PROFILE_TIERS, profile)) throw new Error('Invalid profile');
  if (lite && !drive) throw new Error('LITE is a drive case');
  const tier = lite ? 1 : PROFILE_TIERS[profile];
  return `http://127.0.0.1:${port}/index.html?qa=1&gfx2=${lite ? '0' : 'core'}&qaTier=${tier}` +
    (lite ? '' : `&qaProfile=${profile}`) + `&v2=${v2}&server=off&time=10:00&timefreeze=1&weather=clear` +
    (drive ? '&quality=lite' : '');
}

export function validatePair(expected, actual) {
  const problems = [], wantedTier = expected.profile === 'LITE' ? 1 : PROFILE_TIERS[expected.profile];
  if (actual?.tier !== wantedTier) problems.push(`tier ${actual?.tier} != ${wantedTier}`);
  if (actual?.profile !== (expected.profile === 'LITE' ? null : expected.profile)) problems.push('effective profile mismatch');
  if (expected.profile === 'LITE' && actual?.core !== false) problems.push('LITE core must be disabled');
  if (expected.profile !== 'LITE' && actual?.core !== true) problems.push('profile core must be enabled');
  if (!/apple/i.test(actual?.gpu || '') || /swiftshader|llvmpipe|softpipe|software|microsoft basic/i.test(actual?.gpu || ''))
    problems.push('native Apple GPU not proven');
  return problems;
}

/** Liveness is tri-state. Missing owners and EPERM observations are unknown.
 * All three mandated sibling slots are read even when the inherited slot is >3.
 */
export function classifyContention(observations, ownDir) {
  const siblings = observations.filter(row => row.dir !== ownDir);
  const live = siblings.some(row => row.state === 'live');
  return { gpuContention: live ? 'contended' : siblings.length && siblings.every(row => row.state === 'dead') ? 'uncontended' : 'unknown',
    observations: siblings.map(row => ({ ...row })) };
}

// The native runner can reserve a higher slot than the compatibility module's
// default. Preserve that inherited slot when importing gpulock; never reserve a
// second independent slot just because the child's environment omitted the count.
export function inheritedSlotCount(dir, configured) {
  const slot = String(dir).replace(/(?:\/child)+$/, '').match(/\/apple-gpu\.lock(?:-(\d+))?$/);
  if (!slot) throw new Error('Invalid inherited Apple GPU slot path');
  const index = +(slot[1] || 1), count = Math.max(3, Number(configured) || 3, index);
  if (!Number.isSafeInteger(count) || count > 16 || index < 1) throw new Error('Invalid inherited Apple GPU slot count');
  return count;
}

/** Pure decision used inside the serialized reaper, after the token re-read. */
export function canReclaimSafari(observed, current, states) {
  if (!observed || !current || !Number.isSafeInteger(current.pid) || current.pid <= 0 ||
      typeof current.token !== 'string' || !current.token ||
      observed.pid !== current.pid || observed.token !== current.token ||
      current.pids !== undefined && !Array.isArray(current.pids)) return false;
  const pids = [current.pid, ...(current.pids || [])];
  if (!pids.every(pid => Number.isSafeInteger(pid) && pid > 0 && states?.pids?.[pid] === 'dead')) return false;
  return states?.children === 'dead';
}

export function requestPath(raw) {
  const rawPath = String(raw).split('?')[0];
  let decoded;
  try { decoded = decodeURIComponent(rawPath); } catch { throw new Error('Malformed request path'); }
  if (!decoded.startsWith('/') || /[\\\0]/.test(decoded) || decoded.split('/').some(s => s === '..' || s === '.'))
    throw new Error('Unsafe request path');
  return decoded.replace(/^\/+/, '') || 'index.html';
}

function observePage(options) {
  const events = [], identities = new WeakMap(), restores = [], workers = new Set();
  let sequence = 0, overflow = 0;
  const text = value => {
    try { return typeof value === 'string' ? value : value instanceof Error ? `${value.name}: ${value.message}\n${value.stack || ''}` : JSON.stringify(value); }
    catch { return String(value); }
  };
  const identity = (value, observer) => {
    if (value && (typeof value === 'object' || typeof value === 'function')) {
      const previous = identities.get(value);
      if (previous && !previous.observers.has(observer)) { previous.observers.add(observer); return previous.id; }
      // Reusing an Error for a second throw/log is another event. Correlate only
      // different observers of its current occurrence, within this microtask turn.
      const current = { id: `${options.runId}:${++sequence}`, observers: new Set([observer]) };
      identities.set(value, current);
      queueMicrotask(() => { if (identities.get(value) === current) identities.delete(value); });
      return current.id;
    }
    return `${options.runId}:${++sequence}`;
  };
  const emit = (type, details, object) => {
    if (events.length >= 4096) { overflow++; return; }
    events.push({ eventId: identity(object, details.observer || type), type, scope: options.scope, browser: 'Safari',
      at: performance.now(), ...details });
  };
  const listen = (object, name, fn) => {
    object.addEventListener(name, fn);
    restores.push(() => object.removeEventListener(name, fn));
  };
  listen(window, 'error', event => emit('error', { observer: 'window.error', message: event.error?.message || event.message || text(event.error),
    stack: event.error?.stack || null, filename: event.filename || null, line: event.lineno || null, column: event.colno || null }, event.error || event));
  listen(window, 'unhandledrejection', event => emit('unhandledrejection', { observer: 'window.unhandledrejection',
    message: text(event.reason), stack: event.reason?.stack || null }, event.reason || event));
  const originalError = console.error;
  console.error = function (...args) {
    emit('console.error', { observer: 'console.error', message: args.map(text).join(' ') }, args.find(value => value instanceof Error));
    return Reflect.apply(originalError, this, args);
  };
  restores.push(() => { console.error = originalError; });
  if (window.Worker) {
    const NativeWorker = window.Worker;
    class ObservedWorker extends NativeWorker {
      constructor(...args) {
        super(...args); workers.add(this);
        listen(this, 'error', event => emit('worker-error', { observer: 'Worker.error', message: event.message,
          filename: event.filename || null, line: event.lineno || null, workerURL: String(args[0]) }, event.error || event));
        listen(this, 'message', event => {
          const data = event.data;
          if (data && (data.type === 'error' || data.ok === false && data.error))
            emit('worker-message-error', { observer: 'Worker.message', message: text(data.error || data.message || data), workerURL: String(args[0]) }, data);
        });
      }
    }
    window.Worker = ObservedWorker;
    restores.push(() => { window.Worker = NativeWorker; });
  }
  const patched = new Set();
  for (const Constructor of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!Constructor) continue;
    const proto = Constructor.prototype;
    for (const [method, parameter, type, info] of [
      ['compileShader', 'COMPILE_STATUS', 'shader-compile', 'getShaderInfoLog'],
      ['linkProgram', 'LINK_STATUS', 'shader-link', 'getProgramInfoLog'],
    ]) {
      const original = Object.getOwnPropertyDescriptor(proto, method)?.value;
      if (typeof original !== 'function' || patched.has(original)) continue;
      patched.add(original);
      proto[method] = function (object) {
        const result = Reflect.apply(original, this, arguments);
        const valid = type === 'shader-compile' ? this.getShaderParameter(object, this[parameter]) : this.getProgramParameter(object, this[parameter]);
        const diagnostic = this[info](object);
        if (valid === false && !this.isContextLost()) emit(type, { observer: `WebGL.${method}`, failed: true,
          message: diagnostic || `${method} failed without a diagnostic`,
          shaderSource: type === 'shader-compile' ? this.getShaderSource(object) : null });
        else if (diagnostic) emit('shader-diagnostic', { observer: `WebGL.${method}`, level: 'warning', failed: false, message: diagnostic });
        return result;
      };
      restores.push(() => { proto[method] = original; });
    }
  }
  if (options.scope === 'game') {
    const originalRandom = Math.random;
    let seed = options.seed >>> 0;
    Math.random = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
    restores.push(() => { Math.random = originalRandom; });
  }
  window.__nx121Observers = {
    options, emit,
    drain() { return { events: events.splice(0), overflow }; },
    stop() { for (const restore of restores.reverse()) restore(); for (const worker of workers) worker.terminate(); workers.clear(); },
  };
}

export function overlayHTML(html, options) {
  if (!/<head(?:\s[^>]*)?>/i.test(html)) throw new Error('Overlay requires an HTML head');
  const script = `\n<script data-nx121-observers>(${observePage.toString()})(${JSON.stringify(options).replaceAll('<', '\\u003c')});</script>`;
  return html.replace(/<head(?:\s[^>]*)?>/i, head => head + script);
}

/** Strict acceptance analyzer. Completion counts never come from a CLI success code. */
export function assessMatrix(matrix) {
  const failures = [], claims = [];
  const fail = message => failures.push(message);
  if (matrix?.sourceSha !== BASE_SHA) fail('matrix source SHA is not dispatch base');
  if (validateDesktopState(matrix?.desktop).length) fail('awake unlocked desktop not proven');
  if (matrix?.machine?.platform !== 'darwin' || matrix?.machine?.arch !== 'arm64' || matrix?.browser?.name !== 'safari' || matrix?.browser?.native !== true ||
      !matrix?.browser?.capabilities?.browserVersion) fail('native machine/browser metadata missing');
  for (const [name, count] of [['throw', 1], ['clean', 0]]) {
    const fixture = matrix?.fixtures?.[name];
    if (!fixture?.nativeWebKit || !fixture?.source || !Array.isArray(fixture?.rawEvents) || !/AppleWebKit.*Safari/.test(fixture.userAgent || '')) { fail(`native ${name} fixture missing`); continue; }
    const errors = collectWebKitErrors(fixture.rawEvents);
    if (errors.length !== count || name === 'throw' && errors[0]?.message !== 'NX121_WEBKIT_ONLY') fail(`${name} fixture error count/message`);
    if (fixture.overflow) fail(`${name} fixture overflow`);
  }
  const expected = ['T0', 'T1', 'T2M', 'T2', 'T3', 'LITE-v2-0', 'LITE-v2-1', 'T1-v2-0', 'T1-v2-1'];
  if (!Array.isArray(matrix?.runs) || matrix.runs.length !== 9 || expected.some(id => matrix.runs.filter(run => run?.id === id).length !== 1)) fail('nine unique matrix runs required');
  let driveSamples = 0;
  for (const run of Array.isArray(matrix?.runs) ? matrix.runs : []) {
    if (!run || typeof run !== 'object') { fail('invalid run metadata'); continue; }
    if (run.sourceSha !== BASE_SHA || !Array.isArray(run.attempts) || run.attempts.length < 1 || run.attempts.length > 2) fail(`${run.id}: run metadata/attempt count`);
    const attempts = Array.isArray(run.attempts) ? run.attempts : [], primary = attempts[0];
    if (!primary?.complete) { fail(`${run.id}: incomplete primary run`); continue; }
    const pairProblems = validatePair(run, primary.actual);
    if (pairProblems.length) fail(`${run.id}: ${pairProblems.join('; ')}`);
    if (!primary.ready?.titleHidden || !primary.ready?.frameContext || run.v2 === 1 && primary.ready?.v2Enabled !== true) fail(`${run.id}: game readiness missing`);
    if (run.v2 === 1 && (primary.ready?.entry?.ready !== true || primary.ready.entry.origin !== 'sinh_vien' ||
        !primary.ready.entry.uiClosed || !primary.ready.entry.storyClosed)) fail(`${run.id}: origin/story readiness missing`);
    if (!Array.isArray(primary.samples) || !primary.samples.length) { fail(`${run.id}: samples missing`); continue; }
    const storage = primary.storage;
    if (!storage || storage.localStorageKeys !== 0 || storage.sessionStorageKeys !== 0 || storage.remainingDatabases !== 0 ||
        !Array.isArray(storage.cacheKeys) || storage.cacheKeys.length || storage.serviceWorkers !== 0) fail(`${run.id}: fresh storage not proven`);
    if (run.drive) {
      driveSamples += primary.samples?.length || 0;
      const schedule = primary.samples?.map(row => row.scheduledSeconds);
      if (JSON.stringify(schedule) !== JSON.stringify(Array.from({ length: 11 }, (_, i) => i * 60))) fail(`${run.id}: drive sample schedule/gap`);
      if (!(primary.drive?.distanceMeters > 1) || !primary.drive?.mounted) fail(`${run.id}: real drive unproven`);
      if (primary.durationMs < 600000) fail(`${run.id}: drive shorter than 600 seconds`);
    } else if (!Array.isArray(primary.route) || primary.route.length !== 7 || primary.samples.length !== 7 || primary.route.some((row, i) => row.id !== `C${i + 1}` ||
        ![row.camera?.x, row.camera?.z, row.camera?.yaw, row.groundY].every(Number.isFinite) || row.camera?.height !== 1.6 ||
        Math.abs(row.dwellSeconds - 180 / 7) > .001 || row.conditionsUsed?.time !== '10:00' || row.conditionsUsed?.weather !== 'clear') || primary.durationMs < 180000)
      fail(`${run.id}: C1-C7 180 second route incomplete`);
    for (const attempt of attempts) {
      if (!attempt || typeof attempt !== 'object') { fail(`${run.id}: invalid attempt metadata`); continue; }
      if (validatePair(run, attempt.actual).length) fail(`${run.id}: attempt tier/profile invalid`);
      if (attempt.failure) fail(`${run.id}: ${attempt.failure}`);
      if (!Array.isArray(attempt.rawEvents)) fail(`${run.id}: raw errors missing`);
      else if (collectWebKitErrors(attempt.rawEvents).length) fail(`${run.id}: JS/worker/shader errors`);
      if (attempt.overflow) fail(`${run.id}: bounded buffer overflow`);
      const observations = Array.isArray(attempt.contention) ? attempt.contention : [];
      const contended = observations.some(row => row?.gpuContention === 'contended');
      if (attempt === primary && contended && run.attempts.length !== 2) fail(`${run.id}: contended frame trace requires one rerun`);
      if (!Array.isArray(attempt.contention) || !attempt.contention.length) fail(`${run.id}: contention trace missing`);
      if (!attempt.statsCrossCheck?.n || !(attempt.statsCrossCheck?.frameP50 > 0) || !(attempt.statsCrossCheck?.frameP95 > 0)) fail(`${run.id}: existing stats cross-check missing`);
      if (!attempt.complete || !(attempt.frameCount > 0) || !attempt.traceFile || !(attempt.frameP50 > 0) || !(attempt.frameP95 >= attempt.frameP50)) fail(`${run.id}: complete frame trace missing`);
      if (observations.length && observations.every(row => row?.gpuContention === 'uncontended')) claims.push({ run: run.id, attempt: attempt.index, uncontended: true });
      if (!Array.isArray(attempt.samples)) fail(`${run.id}: sample rows invalid`);
      for (const row of Array.isArray(attempt.samples) ? attempt.samples : []) {
        if (!row || typeof row !== 'object') { fail(`${run.id}: invalid sample metadata`); continue; }
        if (row.sourceSha !== BASE_SHA || !row.configId || !matrix.configs?.[row.configId] || !row.machine || !row.browser || !row.screenshot) fail(`${run.id}: sample provenance/screenshot missing`);
        const config = matrix.configs?.[row.configId];
        if (config?.sourceSha !== BASE_SHA || config?.seed !== SEED || config?.weather !== 'clear' || config?.time !== '10:00' || config?.timefreeze !== true ||
            config?.dpr !== matrix.dpr || config?.viewport?.width !== VIEWPORT.width || config?.viewport?.height !== VIEWPORT.height || !config?.storage || !config?.route)
          fail(`${run.id}: configuration metadata invalid`);
        try { const url = new URL(config?.url); if (config.url !== buildCaseURL(+url.port, run)) fail(`${run.id}: URL gates invalid`); } catch { fail(`${run.id}: URL gates invalid`); }
        if (validatePair(run, row).length) fail(`${run.id}: sample tier/profile changed`);
        if (row.heapBytes !== null || !row.heapReason || row.webContentRSS?.unit !== 'KiB' || row.webContentRSS?.metric !== 'RSS' || !row.webContentRSS?.provenance) fail(`${run.id}: heap/RSS capability metadata invalid`);
        if (!Array.isArray(row.webContentRSS?.rows) || !row.webContentRSS.rows.length && !row.webContentRSS.reason ||
            row.webContentRSS.rows.some(process => !process || !Number.isSafeInteger(process.pid) || process.pid <= 0 ||
              (process.rssKiB === null ? !process.reason : !(Number.isFinite(process.rssKiB) && process.rssKiB >= 0)))) fail(`${run.id}: RSS null/provenance invalid`);
        if (!row.position || ![row.position.x, row.position.y, row.position.z].every(Number.isFinite)) fail(`${run.id}: position missing`);
        if (!['contended', 'unknown', 'uncontended'].includes(row.gpuContention) || !Array.isArray(row.gpuObservations)) fail(`${run.id}: contention observation missing`);
        if (!Array.isArray(row.errors) || row.errors.length || !row.renderer?.render || !row.renderer?.memory || !Array.isArray(row.renderer?.programs) ||
            !Number.isFinite(row.renderer.render.calls)) fail(`${run.id}: renderer/error metadata invalid`);
        if (run.profile === 'LITE') {
          if (row.effective !== null || row.effectiveScale !== null || row.effectiveCap !== 60 || !/core disabled/i.test(row.statsCapReason || '')) fail(`${run.id}: disabled-core metadata invalid`);
        } else if (row.effective?.profile !== run.profile || !(row.effective?.scale > 0) || !(row.effective?.frameCap > 0) || row.stats?.cap !== row.effective.frameCap) fail(`${run.id}: effective pipeline/stats cap invalid`);
        if (!row.foreground || row.viewport?.width !== VIEWPORT.width || row.viewport?.height !== VIEWPORT.height || row.dpr !== matrix.dpr) fail(`${run.id}: viewport/DPR/foreground invalid`);
        if (validateDesktopState(row.desktop).length) fail(`${run.id}: awake unlocked sample not proven`);
        if (run.v2 === 1 && (row.entry?.ready !== true || row.entry.origin !== 'sinh_vien' || !row.entry.uiClosed || !row.entry.storyClosed))
          fail(`${run.id}: blocking entry UI in sample`);
        if (run.drive && Math.abs(row.scheduleLagMs) > 2000) fail(`${run.id}: scheduled sample late`);
      }
    }
  }
  if (driveSamples !== 44) fail(`drive sample count ${driveSamples} != 44`);
  if (!matrix?.nyda?.completed) fail('NYDa completion not proven');
  if (!matrix?.cleanup?.sessionDeleted || !matrix?.cleanup?.driverStopped || !matrix?.cleanup?.safariLockReleased || !matrix?.cleanup?.serverClosed || !matrix?.cleanup?.gpuReleased) fail('owned cleanup incomplete');
  if (matrix?.fatal) fail(matrix.fatal);
  return { ok: failures.length === 0, failures: [...new Set(failures)], uncontendedPerformanceClaims: failures.length ? [] : claims };
}

// Host operations below are invoked only by main(); string fixtures/parsers stay pure.
const pause = (ms, signal) => new Promise((resolve, reject) => {
  if (signal?.aborted) { reject(signal.reason); return; }
  const finish = () => { signal?.removeEventListener('abort', abort); resolve(); };
  const timer = setTimeout(finish, ms);
  const abort = () => { clearTimeout(timer); signal.removeEventListener('abort', abort); reject(signal.reason); };
  signal?.addEventListener('abort', abort, { once: true });
});
const jsonFile = file => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const sameOwner = (a, b) => a && b && a.pid === b.pid && a.token === b.token;
function pidState(pid) {
  if (!Number.isSafeInteger(pid) || pid <= 0) return 'unknown';
  try { process.kill(pid, 0); return 'live'; } catch (error) { return error.code === 'ESRCH' ? 'dead' : 'unknown'; }
}
function childrenState(dir) {
  let child = path.join(dir, 'child');
  for (let depth = 0; depth < 32; depth++, child = path.join(child, 'child')) {
    try { fs.lstatSync(child); } catch (error) { return error.code === 'ENOENT' ? 'dead' : 'unknown'; }
    const owner = jsonFile(path.join(child, 'owner.json'));
    if (!owner) return 'unknown';
    const states = [owner.pid, ...(owner.pids || [])].map(pidState);
    if (states.includes('live')) return 'live';
    if (states.includes('unknown')) return 'unknown';
  }
  return 'unknown';
}
function ownerStates(dir, owner) {
  if (owner?.pids !== undefined && !Array.isArray(owner.pids)) return { pids: {}, children: 'unknown' };
  return { pids: Object.fromEntries([owner?.pid, ...(owner?.pids || [])].map(pid => [pid, pidState(pid)])), children: childrenState(dir) };
}

function desktopState() {
  try {
  // Persist only the lock booleans and display state, never the IORegistry dump.
  const registry = execFileSync('/usr/sbin/ioreg', ['-n', 'Root', '-d1', '-a'], { encoding: 'utf8', timeout: 5000, maxBuffer: 2 * 1048576 });
  const flag = /<key>IOConsoleLocked<\/key>\s*<(true|false)\s*\/>/.exec(registry)?.[1];
  const display = JSON.parse(execFileSync('/usr/bin/python3', ['-c', `import ctypes,json
cg=ctypes.CDLL('/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics')
ids=(ctypes.c_uint32*16)(); count=ctypes.c_uint32()
rc=cg.CGGetOnlineDisplayList(16,ids,ctypes.byref(count))
print(json.dumps({'displayError':rc,'displays':[{'id':ids[i],'asleep':bool(cg.CGDisplayIsAsleep(ids[i])),'active':bool(cg.CGDisplayIsActive(ids[i])),'online':bool(cg.CGDisplayIsOnline(ids[i]))} for i in range(count.value)]}))`], { encoding: 'utf8', timeout: 5000, maxBuffer: 65536 }));
  return { at: new Date().toISOString(), screenLockKeyPresent: /<key>CGSSessionScreenIsLocked<\/key>/.test(registry),
    consoleLocked: flag === undefined ? null : flag === 'true', ...display,
    provenance: 'ioreg console flags; CoreGraphics CGGetOnlineDisplayList/CGDisplayIsAsleep/CGDisplayIsActive/CGDisplayIsOnline' };
  } catch (error) {
    return { at: new Date().toISOString(), screenLockKeyPresent: null, consoleLocked: null, displayError: null, displays: [], reason: error.message };
  }
}

async function takeDirectoryLock(dir, who, timeoutMs, log, signal) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    signal?.throwIfAborted();
    try {
      fs.mkdirSync(dir);
      const lease = { dir, pid: process.pid, token: crypto.randomUUID(), pids: [], who, at: new Date().toISOString() };
      fs.writeFileSync(path.join(dir, 'owner.json'), JSON.stringify(lease), { mode: 0o600 });
      log('lock-acquired', { dir, ...lease });
      let released = false;
      const release = () => {
        if (released) return true;
        if (release.preventRelease) { log('lock-retained', { dir, reason: 'owned session DELETE not confirmed' }); return false; }
        if (lease.pids.some(pid => pidState(pid) !== 'dead') || childrenState(dir) !== 'dead') {
          log('lock-retained', { dir, reason: 'tracked driver/child alive or unknown' }); return false;
        }
        if (!sameOwner(jsonFile(path.join(dir, 'owner.json')), lease)) { log('lock-not-owned', { dir }); return false; }
        fs.rmSync(dir, { recursive: true, force: true }); released = true;
        log('lock-released', { dir, pid: lease.pid, token: lease.token });
        process.removeListener('exit', release);
        return true;
      };
      release.track = pid => {
        if (!sameOwner(jsonFile(path.join(dir, 'owner.json')), lease)) throw new Error('Lock ownership changed');
        lease.pids.push(pid);
        fs.writeFileSync(path.join(dir, 'owner.json'), JSON.stringify(lease), { mode: 0o600 });
        log('lock-track-driver', { dir, pid, token: lease.token });
      };
      release.lease = lease;
      process.once('exit', release);
      return release;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const observed = jsonFile(path.join(dir, 'owner.json'));
      if (canReclaimSafari(observed, observed, ownerStates(dir, observed))) {
        const reaper = `${dir}.reap`;
        try {
          fs.mkdirSync(reaper);
          try {
            const current = jsonFile(path.join(dir, 'owner.json'));
            if (canReclaimSafari(observed, current, ownerStates(dir, current))) {
              fs.rmSync(dir, { recursive: true, force: true }); log('lock-reclaimed-dead', { dir, owner: current });
            }
          } finally { fs.rmdirSync(reaper); }
          continue;
        } catch (reaperError) { if (!['EEXIST', 'ENOENT'].includes(reaperError.code)) throw reaperError; }
      }
      if (Date.now() >= deadline) throw new Error(`Lock timeout (never reclaimed by age): ${dir}`);
      await pause(250, signal);
    }
  }
}

function git(root, args, timeout = 30000) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', timeout, maxBuffer: 8 * 1024 * 1024 }).trim();
}
async function assetsCache(root, work, log, signal) {
  const setupDeadline = Date.now() + 900000;
  const source = git(root, ['show', `${BASE_SHA}:js/assets.js`]);
  const sha = source.match(/^export const ASSETS_SHA\s*=\s*['"]([0-9a-f]{40})['"]/m)?.[1];
  if (!sha) throw new Error('No single dispatch ASSETS_SHA');
  git(root, ['cat-file', '-e', `${sha}^{commit}`]);
  const reference = ['refs/heads/assets-storage', 'refs/remotes/origin/assets-storage'].find(ref => {
    try { git(root, ['rev-parse', '--verify', ref]); git(root, ['merge-base', '--is-ancestor', sha, ref]); return true; } catch { return false; }
  });
  if (!reference) throw new Error('Pinned asset commit lacks local assets-storage ancestry');
  const cacheRoot = path.join(work, 'macq', 'asset-cache'), target = path.join(cacheRoot, sha);
  fs.mkdirSync(cacheRoot, { recursive: true });
  const complete = () => { try { return fs.readFileSync(path.join(target, '.complete'), 'utf8').trim() === sha && fs.statSync(path.join(target, 'assets')).isDirectory() && fs.statSync(path.join(target, 'assets_lite')).isDirectory(); } catch { return false; } };
  if (complete()) { log('assets-reused', { sha, reference, target }); return { sha, reference, path: target, reused: true }; }
  const release = await takeDirectoryLock(`${target}.lock`, 'NX121 asset publication', Math.max(1, setupDeadline - Date.now()), log, signal);
  let temp;
  try {
    if (complete()) return { sha, reference, path: target, reused: true };
    if (fs.existsSync(target)) throw new Error('Existing asset cache is incomplete; refusing replacement');
    temp = `${target}.tmp-${process.pid}-${crypto.randomUUID()}`; fs.mkdirSync(temp);
    log('assets-export-start', { sha, reference, target, temp });
    const archive = spawn('git', ['-C', root, 'archive', '--format=tar', sha, 'assets/', 'assets_lite/'], { stdio: ['ignore', 'pipe', 'pipe'] });
    const extract = spawn('/usr/bin/tar', ['-xf', '-', '-C', temp], { stdio: ['pipe', 'ignore', 'pipe'] });
    let stderr = '';
    for (const child of [archive, extract]) child.stderr.on('data', data => { stderr = (stderr + data).slice(-8192); });
    const stop = () => { for (const child of [archive, extract]) { try { child.kill('SIGKILL'); } catch {} } };
    const timer = setTimeout(stop, Math.max(1, setupDeadline - Date.now())); signal.addEventListener('abort', stop, { once: true });
    const finished = child => new Promise((resolve, reject) => { child.once('error', reject); child.once('close', (code, sig) => code === 0 ? resolve() : reject(new Error(`Asset archive/extract exit=${code} signal=${sig}: ${stderr}`))); });
    try { await Promise.all([finished(archive), finished(extract), pipeline(archive.stdout, extract.stdin)]); signal.throwIfAborted(); }
    finally { clearTimeout(timer); signal.removeEventListener('abort', stop); stop(); }
    for (const dir of ['assets', 'assets_lite']) if (!fs.statSync(path.join(temp, dir)).isDirectory()) throw new Error(`Archive missing ${dir}`);
    fs.writeFileSync(path.join(temp, '.complete'), `${sha}\n`);
    fs.renameSync(temp, target); temp = null;
    log('assets-export-complete', { sha, target }); return { sha, reference, path: target, reused: false };
  } finally { if (temp) fs.rmSync(temp, { recursive: true, force: true }); release(); }
}

const MIME = Object.freeze({ '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.ktx2': 'image/ktx2',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.gif': 'image/gif', '.avif': 'image/avif', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
  '.flac': 'audio/flac', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf' });
export function webKitFixture(throwing) { return '<!doctype html><html><head><meta charset="utf-8"><title>NX121 native fixture</title></head><body><p>NX121 fixture</p><script>' +
  `window.__fixtureNative = /AppleWebKit/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Edg\\//.test(navigator.userAgent);\n` +
  (throwing ? 'if (window.__fixtureNative) setTimeout(() => { throw new Error("NX121_WEBKIT_ONLY"); }, 0);\n' : '') + 'window.__fixtureLoaded = true;</script></body></html>'; }

async function overlayServer(root, cache, out, getRun, log) {
  const accessFd = fs.openSync(path.join(out, 'http-access.jsonl'), 'a');
  const safeFile = (base, rel) => {
    const file = path.resolve(base, rel), relative = path.relative(base, file);
    if (!relative || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) throw new Error('Outside static root');
    const resolved = fs.realpathSync(file);
    if (!resolved.startsWith(fs.realpathSync(base) + path.sep) || !fs.statSync(resolved).isFile()) throw new Error('Outside static root or not a file');
    return resolved;
  };
  const server = http.createServer((req, res) => {
    const started = new Date().toISOString(); let rel = '', provenance = null;
    res.setHeader('Cache-Control', 'no-store');
    res.on('finish', () => fs.writeSync(accessFd, JSON.stringify({ at: started, path: req.url, status: res.statusCode, provenance }) + '\n'));
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
      rel = requestPath(req.url);
      const run = getRun();
      let body;
      if (rel === '__nx121/throw.html' || rel === '__nx121/clean.html') {
        body = overlayHTML(webKitFixture(rel.includes('throw')), { scope: 'fixture', runId: rel, seed: SEED }); provenance = 'self-made native fixture';
      } else if (rel === '__nx121/reset.html') { body = '<!doctype html><html><head><title>NX121 storage reset</title></head><body></body></html>'; provenance = 'owned storage reset'; }
      if (body !== undefined) { res.setHeader('Content-Type', MIME['.html']); res.end(req.method === 'HEAD' ? undefined : body); return; }
      let file;
      try { file = safeFile(root, rel); provenance = 'dispatch worktree'; }
      catch (error) {
        if (!/^(assets|assets_lite)\//.test(rel)) throw error;
        file = safeFile(cache, rel); provenance = 'pinned asset cache';
      }
      res.setHeader('Content-Type', MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
      if (rel === 'index.html') {
        body = overlayHTML(fs.readFileSync(file, 'utf8'), { scope: 'game', runId: run, seed: SEED });
        res.end(req.method === 'HEAD' ? undefined : body);
      } else if (req.method === 'HEAD') res.end();
      else { const stream = fs.createReadStream(file); stream.on('error', () => res.destroy()); stream.pipe(res); }
    } catch (error) { res.statusCode = /Unsafe|Malformed|Outside/.test(error.message) ? 400 : 404; res.end('Unavailable'); }
  });
  server.requestTimeout = 30000; server.headersTimeout = 10000;
  await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('Static server listen deadline')), 10000); server.once('error', reject); server.listen(0, '127.0.0.1', () => { clearTimeout(timer); resolve(); }); });
  log('server-listening', { host: '127.0.0.1', port: server.address().port });
  return { port: server.address().port, close: () => new Promise(resolve => { server.closeAllConnections(); server.close(() => { fs.closeSync(accessFd); log('server-closed', {}); resolve(); }); }) };
}

async function nativeCompletion(work, log, signal) {
  const receiptPath = path.join(work, 'macq', 'jobs', 'NYDa', 'result.json');
  const logPath = process.env.HPW_HOSTQ_LOG || path.join(work, 'phaseD', 'final_gate.log');
  const deadline = Date.now() + 1200000;
  for (;;) {
    const receipt = jsonFile(receiptPath);
    let marker = null; try { marker = fs.readFileSync(logPath, 'utf8').split(/\r?\n/).find(line => /^HOSTQ_DONE NYDa\s/.test(line)) || null; } catch {}
    if (receipt?.id === 'NYDa' && typeof receipt.rc === 'number' && receipt.at || marker) {
      const row = { completed: true, marker, logPath, receiptPath, id: receipt?.id || 'NYDa', rc: receipt?.rc ?? null,
        resultSha: receipt?.resultSha ?? null, at: receipt?.at ?? null,
        provenance: marker ? 'HOSTQ_DONE NYDa' : 'native runner final result; dispatcher REQUIRES_LOG marker is not mirrored on this host' };
      log('nyda-complete', row); return row;
    }
    if (Date.now() >= deadline) throw new Error('NYDa has not completed; Safari admission refused');
    await pause(1000, signal);
  }
}

export function parseWebContentProcesses(output) {
  return String(output).split('\n').map(line => line.trim().match(/^(\d+)\s+(\d+)\s+(.+)$/))
    .filter(match => match && +match[1] > 0 && /(?:WebKit\.WebContent|Safari Web Content)/i.test(match[3]))
    .map(match => ({ pid: +match[1], ppid: +match[2], executable: match[3] }));
}
function webContentPids() {
  // WebContent's XPC executable path exceeds ps's default terminal width. Keep
  // comm last and request unlimited width; never inspect process arguments.
  return parseWebContentProcesses(execFileSync('/bin/ps', ['-ww', '-axo', 'pid=,ppid=,comm='], { encoding: 'utf8', timeout: 5000, maxBuffer: 2 * 1024 * 1024 }));
}
function rssSnapshot(baseline) {
  const result = { metric: 'RSS', unit: 'KiB', provenance: 'macOS ps -o rss= -p <WebContent PID>; per-process resident pages, includes shared memory; not JS heap or GPU memory',
    attribution: 'WebDriver has no page-to-WebContent PID API; candidates include unrelated WebContent processes', rows: [], reason: null };
  try {
    for (const processInfo of webContentPids()) {
      let rssKiB = null, reason = null;
      try { const raw = execFileSync('/bin/ps', ['-o', 'rss=', '-p', String(processInfo.pid)], { encoding: 'utf8', timeout: 5000 }).trim(); if (/^\d+$/.test(raw)) rssKiB = +raw; else reason = 'ps returned no RSS'; }
      catch { reason = 'WebContent exited or ps unavailable'; }
      result.rows.push({ ...processInfo, rssKiB, reason, firstObservedAfterSession: !baseline.has(processInfo.pid) });
    }
    if (!result.rows.length) result.reason = 'No WebContent PID observable';
  } catch (error) { result.reason = error.message; }
  return result;
}
function contentionSnapshot(lockRoot, inherited) {
  const own = inherited.dir?.replace(/(?:\/child)+$/, '');
  const count = inheritedSlotCount(inherited.dir, process.env.HPW_MAC_GPU_SLOTS);
  const observations = Array.from({ length: count }, (_, i) => {
    const dir = path.join(lockRoot, `apple-gpu.lock${i ? '-' + (i + 1) : ''}`), owner = jsonFile(path.join(dir, 'owner.json'));
    if (!owner?.token || !Number.isSafeInteger(owner?.pid)) return { dir, state: 'unknown', pid: owner?.pid ?? null, token: owner?.token ?? null, reason: 'missing/unreadable/invalid owner.json' };
    const pids = [owner.pid, ...(owner.pids || [])], states = pids.map(pid => ({ pid, state: pidState(pid) })), child = childrenState(dir);
    return { dir, pid: owner.pid, token: owner.token, pids: states, children: child,
      state: states.some(p => p.state === 'live') || child === 'live' ? 'live' : states.every(p => p.state === 'dead') && child === 'dead' ? 'dead' : 'unknown' };
  });
  return { at: new Date().toISOString(), ...classifyContention(observations, own) };
}

async function installPageRuntime(options) {
  const hp = window.__hp, observers = window.__nx121Observers;
  if (!hp?.teleport || !hp?.renderer || !hp?.gfx?.stats || !observers) throw new Error('Missing game/observer/stat modules');
  const hooks = await import('/js/gamehooks.js');
  const { resolveRoute } = await import('/js/gfx/bench_route.js');
  const { groundHeight } = await import('/js/terrain.js');
  const { STREETS, ROADS_DT } = await import('/js/mapdata.js');
  const route = resolveRoute().filter(row => /^C[1-7]$/.test(row.id));
  const state = { ctx: null, frames: [], overflow: 0, frameCount: 0, runStart: null, complete: false,
    route: [], timers: [], camera: null, driving: false, distanceMeters: 0, lastPosition: null, pathIndex: 1, lastMoved: performance.now(), programSeen: new Set(), entryActions: [] };
  const core = options.profile !== 'LITE';
  const describe = () => core ? hp.gfx.pipeline?.describe() : null;
  const actual = () => ({ tier: hp.tier, gpu: hp.gpu, core: hp.gfx.flags?.on === true || !!hp.gfx.pipeline,
    profile: describe()?.profile ?? null, effective: describe(), statsCapReason: core ? 'pipeline.describe().frameCap callback' : 'core disabled; non-battery LITE uses existing 60 FPS default' });
  const coords = value => value ? { x: value.x, y: value.y, z: value.z } : null;
  const driveStreet = STREETS.filter(row => (row.name || row.n) === 'Phố Cầu Đất' && row.pts?.length > 1);
  const roads = driveStreet.length ? driveStreet : ROADS_DT.filter(row => (row.name || row.n) === 'Phố Cầu Đất' && row.pts?.length > 1);
  let longest = null;
  for (const road of roads) for (let i = 1; i < road.pts.length; i++) {
    const a = road.pts[i - 1], b = road.pts[i], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!longest || length > longest.length) longest = { a, b, length };
  }
  const drivePath = longest ? [.15, .85].map(t => ({ x: longest.a[0] + (longest.b[0] - longest.a[0]) * t, z: longest.a[1] + (longest.b[1] - longest.a[1]) * t })) : [];
  const offFrame = hooks.on('frame', (_dt, _time, ctx) => {
    state.ctx = ctx;
    const now = performance.now();
    if (state.runStart !== null && now - state.runStart <= options.durationMs) {
      if (state.frames.length < 24000) state.frames.push([now, state.sceneId || null]); else state.overflow++;
      state.frameCount++;
    }
    if (state.driving) {
      const position = hp.pState.pos, vehicle = hp.vehicle();
      if (!vehicle) { state.driveLostMount = true; return; }
      if (state.lastPosition) {
        const distance = Math.hypot(position.x - state.lastPosition.x, position.z - state.lastPosition.z);
        state.distanceMeters += distance; if (distance > .01) state.lastMoved = now;
      }
      state.lastPosition = coords(position);
      let target = drivePath[state.pathIndex];
      if (Math.hypot(position.x - target.x, position.z - target.z) < 12) { state.pathIndex = 1 - state.pathIndex; target = drivePath[state.pathIndex]; }
      const desired = Math.atan2(target.x - position.x, target.z - position.z);
      const angle = Math.atan2(Math.sin(desired - vehicle.heading), Math.cos(desired - vehicle.heading));
      hp.input.right = Math.max(-1, Math.min(1, -angle * 1.3));
      hp.input.forward = now - state.lastMoved > 8000 ? -.4 : Math.abs(angle) > 1.1 ? .18 : .45;
      if (now - state.lastMoved > 14000) { state.lastMoved = now; state.pathIndex = 1 - state.pathIndex; state.recoveries = (state.recoveries || 0) + 1; }
    }
  });
  const offCamera = hooks.on('camera', () => {
    if (!state.camera) return;
    const c = state.camera, y = groundHeight(c.x, c.z) + c.height;
    hp.camera.position.set(c.x, y, c.z);
    hp.camera.lookAt(c.x + Math.sin(c.yaw) * Math.cos(c.pitch), y - Math.sin(c.pitch), c.z + Math.cos(c.yaw) * Math.cos(c.pitch));
    hp.camera.updateMatrixWorld();
  });
  const stats = hp.gfx.stats;
  const entryState = () => {
    if (options.v2 !== 1) return { ready: true, origin: null, reason: 'v2 disabled; no v2 origin/story UI' };
    const origin = state.ctx?.v2Origin?.state?.()?.origin ?? null;
    const picker = document.querySelector('.v2-origin-layer .v2-origin');
    const story = document.getElementById('v2-story-scene');
    const uiClosed = !picker || picker.getClientRects().length === 0;
    const storyClosed = state.originStoryObserved === true && story?.hidden === true;
    return { ready: origin === 'sinh_vien' && uiClosed && storyClosed, origin, uiClosed, storyClosed,
      actions: [...state.entryActions], reason: 'existing origin card/Start and chapter close controls; no seeded progress or chapter completion' };
  };
  const snapshot = () => {
    for (const program of hp.renderer.info.programs || []) {
      if (program.diagnostics?.runnable === false && !state.programSeen.has(program.id)) {
        state.programSeen.add(program.id);
        observers.emit('program-error', { observer: 'renderer.info.programs', message: program.diagnostics.programLog || 'Program is not runnable', diagnostics: program.diagnostics });
      }
    }
    const info = hp.renderer.info, effective = describe();
    return { ...actual(), at: performance.now(), elapsedMs: state.runStart === null ? null : performance.now() - state.runStart,
      position: coords(hp.pState?.pos), cameraPosition: coords(hp.camera.position), renderer: { render: { ...info.render }, memory: { ...info.memory },
        programs: (info.programs || []).map(p => ({ id: p.id, usedTimes: p.usedTimes, name: p.name, diagnostics: p.diagnostics || null })) },
      stats: stats.active ? stats.window(5000) : null, statsSample: stats.sample(), statsDiagnostics: stats.diagnostics(),
      heapBytes: null, heapReason: 'Native Safari does not provide performance.memory; no JavaScript heap measurement', heapCapability: typeof performance.memory !== 'undefined',
      foreground: document.visibilityState === 'visible' && document.hasFocus(), visibility: document.visibilityState,
      viewport: { width: innerWidth, height: innerHeight }, dpr: devicePixelRatio, userAgent: navigator.userAgent,
      hours: hp.dayNight?.hours ?? null, weather: hp.weather?.current ?? null,
      mounted: !!hp.vehicle(), velocity: hp.vehicle()?.vel ?? null,
      entry: entryState(), frameCount: state.frameCount, effectiveScale: effective?.scale ?? null, effectiveCap: effective?.frameCap ?? 60 };
  };
  window.__nx121 = {
    state, actual, snapshot,
    ready: async () => {
      if (!state.ctx) return { ready: false };
      const titleHidden = document.getElementById('titleScreen')?.classList.contains('hidden') === true;
      if (!titleHidden) return { ready: false, titleHidden: false };
      if (options.v2 === 1) {
        const { whenV2Ready, getV2Enabled } = await import('/js/v2/registry.js');
        if (!getV2Enabled()) return { ready: false, titleHidden, frameContext: true, v2Enabled: false };
        const client = await whenV2Ready(state.ctx);
        if (client.enabled !== true) throw new Error('Enabled-v2 readiness did not resolve successfully');
        const picker = document.querySelector('.v2-origin-layer .v2-origin');
        if (picker?.getClientRects().length) {
          const card = picker.querySelector('[data-origin="sinh_vien"]');
          const start = picker.querySelector('.v2-origin-footer > button');
          if (!state.originSelected && card && !card.disabled) { card.click(); state.originSelected = true; state.entryActions.push('origin.sinh_vien'); }
          if (!state.originSubmitted && start && !start.disabled) { start.click(); state.originSubmitted = true; state.entryActions.push('origin.Start'); }
        }
        const story = document.getElementById('v2-story-scene');
        if (story && !story.hidden && story.getClientRects().length) {
          state.originStoryObserved = true;
          story.querySelector(':scope > button:first-child')?.click();
          state.entryActions.push('ch0.close');
        }
        if (!entryState().ready) return { ready: false, titleHidden, frameContext: true, v2Enabled: true, entry: entryState() };
      }
      return { ready: true, titleHidden, frameContext: !!state.ctx, v2Enabled: options.v2 === 1, ...snapshot() };
    },
    begin() {
      if (state.runStart !== null) throw new Error('Run already started');
      if (options.drive) {
        if (drivePath.length !== 2) throw new Error('Resolved drive street missing');
        hp.teleport(drivePath[0].x, drivePath[0].z, 0, .22, 7);
        hp.pState.yaw = Math.atan2(drivePath[1].x - drivePath[0].x, drivePath[1].z - drivePath[0].z);
        const mounted = state.ctx.callMoto();
        if (mounted?.ok !== true || !hp.vehicle()) throw new Error('Official motorbike action failed');
      }
      stats.start({ capacity: 16384, cap: core ? () => hp.gfx.pipeline.describe().frameCap : () => 60 });
      state.runStart = performance.now();
      const finish = () => { state.complete = true; state.driving = false; hp.input.forward = 0; hp.input.right = 0; };
      if (options.drive) {
        state.driving = true; state.sceneId = 'drive-C2'; state.lastPosition = coords(hp.pState.pos);
      } else {
        route.forEach((row, index) => {
          const change = () => {
            const c = row.cameras.walk;
            hp.teleport(c.x, c.z, c.yaw, c.pitch, .1);
            state.camera = c; state.sceneId = row.id;
            state.route.push({ id: row.id, anchor: row.anchor, camera: c, groundY: groundHeight(c.x, c.z), scheduledSeconds: index * 180 / 7,
              dwellSeconds: 180 / 7, actualSeconds: (performance.now() - state.runStart) / 1000, conditionsUsed: { time: '10:00', weather: 'clear', timefreeze: true } });
          };
          if (index === 0) change(); else state.timers.push(setTimeout(change, index * 180000 / 7));
        });
      }
      state.timers.push(setTimeout(finish, Math.max(0, options.durationMs - (performance.now() - state.runStart))));
      return { startedAt: state.runStart, route: route.map(row => ({ id: row.id, camera: row.cameras.walk, anchor: row.anchor, dwellSeconds: 180 / 7 })), drivePath };
    },
    drain() { const observed = observers.drain(); return { ...snapshot(), frames: state.frames.splice(0), ...observed, overflow: state.overflow + observed.overflow,
      route: state.route, complete: state.complete, drive: { mounted: !!hp.vehicle(), distanceMeters: state.distanceMeters, lostMount: !!state.driveLostMount, recoveries: state.recoveries || 0, path: drivePath } }; },
    stop() { state.driving = false; hp.input.forward = 0; hp.input.right = 0; for (const timer of state.timers) clearTimeout(timer); offFrame(); offCamera(); stats.stop(); observers.stop(); },
  };
  return actual();
}

export function pageRuntimeSource() { return installPageRuntime.toString(); }

async function reservePort() {
  const reservation = http.createServer();
  await new Promise((resolve, reject) => { reservation.once('error', reject); reservation.listen(0, '127.0.0.1', resolve); });
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve)); return port;
}
function percentile(values, quantile) { const sorted = values.filter(v => Number.isFinite(v) && v > 0).sort((a, b) => a - b); return sorted.length ? sorted[Math.max(0, Math.ceil(sorted.length * quantile) - 1)] : null; }

export async function main(argv = process.argv.slice(2)) {
  const i = argv.indexOf('--out');
  if (i < 0 || !argv[i + 1]) throw new Error('Usage: node tools/qa/mac/webkit_matrix.mjs --out <external evidence directory> [--prepare-only]');
  const root = path.resolve(fileURLToPath(new URL('../../../', import.meta.url))), out = path.resolve(argv[i + 1]);
  if (out === root || out.startsWith(root + path.sep)) throw new Error('Evidence must be outside checkout');
  fs.mkdirSync(out, { recursive: true });
  const eventsPath = path.join(out, 'lifecycle.jsonl');
  const checkBudget = (extra = 0) => {
    const names = fs.readdirSync(out), bytes = names.reduce((total, name) => total + fs.statSync(path.join(out, name)).size, 0);
    if (names.length >= 300 || bytes + extra > 480 * 1048576) throw new Error('Evidence budget reached (capture limited to 300 files / 480 MiB; reserve for checks/report)');
  };
  const append = (fd, value) => { const data = JSON.stringify(value) + '\n'; checkBudget(Buffer.byteLength(data)); fs.writeSync(fd, data); };
  // Lifecycle receipts are small and retain reserved space even when data reaches
  // its budget. Logging must never interrupt driver/session/lease cleanup.
  const log = (event, details) => { const row = { at: new Date().toISOString(), event, ...details }; const data = JSON.stringify(row) + '\n';
    try { fs.appendFileSync(eventsPath, data); } catch (error) { console.error(`NX121 lifecycle-write-failed ${error.message}`); }
    console.log(`NX121 ${event} ${JSON.stringify(details)}`); };
  const write = (file, value) => { const target = path.join(out, file), temp = target + '.tmp', data = JSON.stringify(value, null, 2) + '\n';
    checkBudget(Buffer.byteLength(data)); fs.writeFileSync(temp, data); fs.renameSync(temp, target); };
  const matrix = { sourceSha: BASE_SHA, startedAt: new Date().toISOString(), machine: { platform: os.platform(), arch: os.arch(), release: os.release(), model: os.cpus()[0]?.model || null },
    browser: null, fixtures: {}, runs: [], configs: {}, cleanup: {} };
  matrix.collectorSha256 = crypto.createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex');
  const controller = new AbortController(), signal = controller.signal;
  const watchdog = setTimeout(() => controller.abort(new Error('Bounded native capture watchdog (8800 seconds)')), 8800000);
  const budgetWatchdog = setInterval(() => { try { checkBudget(); } catch (error) { controller.abort(error); } }, 1000);
  const onSignal = () => controller.abort(new Error('Capture interrupted by signal'));
  process.once('SIGTERM', onSignal); process.once('SIGINT', onSignal);
  let releaseGpu, releaseSafari, server, driver, driverDone, session, driverPort, awake, awakeDone, activeRun = 'setup', finalizing;
  const inherited = (() => { try { return JSON.parse(process.env.HPW_MAC_GPU_LEASE || 'null'); } catch { return null; } })();
  const lockRoot = process.env.HPW_MAC_LOCK_ROOT;
  const work = process.env.HPW_MAC_WORK || process.env.HPW_WORK || path.resolve(root, '../../..');
  const call = async (method, suffix, body, ms = 15000, cleanup = false) => {
    const response = await fetch(`http://127.0.0.1:${driverPort}${suffix}`, { method, headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body), signal: cleanup ? AbortSignal.timeout(ms) : AbortSignal.any([signal, AbortSignal.timeout(ms)]) });
    const json = await response.json();
    if (!response.ok || json.value?.error) throw new Error(`Safari WebDriver ${suffix}: ${JSON.stringify(json.value)}`);
    return json.value;
  };
  const execute = (script, args = [], ms = 15000) => call('POST', `/session/${session.sessionId}/execute/sync`, { script, args }, ms);
  const asyncExecute = async (body, args = [], ms = 30000) => {
    const script = `const done=arguments[arguments.length-1];const input=arguments[0];Promise.resolve().then(async()=>{${body}}).then(value=>done({ok:true,value}),error=>done({ok:false,error:String(error),stack:error.stack||null}));`;
    const result = await call('POST', `/session/${session.sessionId}/execute/async`, { script, args: [args] }, ms + 5000);
    if (!result?.ok) throw new Error(`Safari page command: ${result?.error}\n${result?.stack || ''}`);
    return result.value;
  };
  const killOwnedSync = child => {
    if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
    try { process.kill(child.pid, 'SIGKILL'); } catch {}
    try { execFileSync('/bin/sleep', ['0.1'], { timeout: 1000 }); } catch {}
  };
  const exitCleanup = () => {
    // exit cannot await: bounded loopback DELETE, then only our driver PID. The
    // lock's own exit hook runs later and refuses release if the driver is alive.
    if (session?.sessionId && driverPort) {
      try {
        const deleted = JSON.parse(execFileSync('/usr/bin/curl', ['--silent', '--fail', '--max-time', '3', '-X', 'DELETE', `http://127.0.0.1:${driverPort}/session/${session.sessionId}`], { timeout: 4000, encoding: 'utf8', maxBuffer: 65536 }));
        if (Object.hasOwn(deleted, 'value') && !deleted.value?.error) { if (releaseSafari) releaseSafari.preventRelease = false; session = null; }
      } catch {}
    }
    killOwnedSync(driver); killOwnedSync(awake);
    releaseSafari?.(); releaseGpu?.();
  };
  process.once('exit', exitCleanup);
  const cleanup = async () => {
    if (finalizing) return finalizing;
    finalizing = (async () => {
      if (session?.sessionId) {
        try { await call('POST', `/session/${session.sessionId}/execute/sync`, { script: 'window.__nx121?.stop(); return true;', args: [] }, 5000, true); } catch {}
        try { await call('DELETE', `/session/${session.sessionId}`, undefined, 15000, true); matrix.cleanup.sessionDeleted = true; log('session-deleted', { sessionId: session.sessionId }); if (releaseSafari) releaseSafari.preventRelease = false; session = null; }
        catch (error) { matrix.cleanup.sessionDeleteError = error.message; log('session-delete-failed', { message: error.message }); }
      } else { matrix.cleanup.sessionDeleted = true; matrix.cleanup.sessionReason = 'No owned session allocated'; }
      if (driver) {
        try { driver.kill('SIGTERM'); } catch {}
        await Promise.race([driverDone, pause(2500)]);
        if (pidState(driver.pid) !== 'dead') { try { driver.kill('SIGKILL'); } catch {} await Promise.race([driverDone, pause(2000)]); }
        matrix.cleanup.driverStopped = pidState(driver.pid) === 'dead'; log('driver-stopped', { pid: driver.pid, stopped: matrix.cleanup.driverStopped });
      } else matrix.cleanup.driverStopped = true;
      if (awake) { try { awake.kill('SIGTERM'); } catch {} await Promise.race([awakeDone, pause(2000)]); if (pidState(awake.pid) !== 'dead') killOwnedSync(awake); }
      matrix.cleanup.safariLockReleased = releaseSafari ? releaseSafari() : true;
      if (server) { await server.close(); matrix.cleanup.serverClosed = true; server = null; } else matrix.cleanup.serverClosed = true;
      if (releaseGpu) {
        const dir = releaseGpu.lockDir || releaseGpu.lease?.dir;
        releaseGpu(); matrix.cleanup.gpuReleased = !!dir && !fs.existsSync(dir);
        log('gpu-lease-released', { dir, released: matrix.cleanup.gpuReleased, inheritedParentRetained: true });
      } else matrix.cleanup.gpuReleased = true;
    })();
    return finalizing;
  };
  try {
    if (process.platform !== 'darwin' || process.arch !== 'arm64') throw new Error('Native arm64 macOS required');
    matrix.dispatchHead = git(root, ['rev-parse', 'HEAD']);
    let baseIsAncestor = false; try { git(root, ['merge-base', '--is-ancestor', BASE_SHA, 'HEAD']); baseIsAncestor = true; } catch {}
    const changed = [...new Set([git(root, ['diff', '--name-only', BASE_SHA]), git(root, ['ls-files', '--others', '--exclude-standard'])]
      .flatMap(value => value.split(/\r?\n/)).filter(Boolean))];
    const sourceProblems = validateSourceChanges(baseIsAncestor, changed);
    if (sourceProblems.length) throw new Error(sourceProblems.join('; '));
    git(root, ['diff', '--exit-code', BASE_SHA, '--', 'js', 'css', 'server', 'lib', 'content', 'assets', 'assets_lite', 'sw.js', 'index.html']);
    write('BASE_SHA.json', { sourceSha: BASE_SHA });
    matrix.desktop = desktopState(); log('desktop-preflight', matrix.desktop);
    const desktopProblems = validateDesktopState(matrix.desktop);
    if (desktopProblems.length) throw new Error(`HOST_ENV ${desktopProblems.join('; ')}`);
    matrix.assets = await assetsCache(root, work, log, signal); write('preflight.json', { sourceSha: BASE_SHA, assets: matrix.assets, machine: matrix.machine });
    if (argv.includes('--prepare-only')) { log('prepare-only-complete', matrix.assets); return { prepared: true, assets: matrix.assets }; }
    for (const name of ['throw', 'clean']) fs.writeFileSync(path.join(out, `fixture-${name}.html`), overlayHTML(webKitFixture(name === 'throw'), { scope: 'fixture', runId: `__nx121/${name}.html`, seed: SEED }));
    if (!lockRoot || !inherited || !inherited.dir?.startsWith(path.resolve(lockRoot) + path.sep) || !sameOwner(jsonFile(path.join(inherited.dir, 'owner.json')), inherited) || pidState(inherited.pid) !== 'live') throw new Error('Valid inherited Apple GPU lease required');
    matrix.nyda = await nativeCompletion(work, log, signal);
    process.env.HPW_MAC_GPU_SLOTS = String(inheritedSlotCount(inherited.dir, process.env.HPW_MAC_GPU_SLOTS));
    const { acquireGpu, gpuChromeArgs } = await import('../gpulock.mjs');
    const metalArgs = gpuChromeArgs();
    matrix.gpuLease = { inherited: { dir: inherited.dir, pid: inherited.pid, token: inherited.token }, args: metalArgs,
      reason: 'Native Safari uses WebKit system GPU; gpuChromeArgs() records the shared Metal policy; no Chromium launched' };
    releaseGpu = await acquireGpu('NX121 native WebKit matrix', 60000);
    matrix.gpuLease.owned = { dir: releaseGpu.lease.dir, pid: releaseGpu.lease.pid, token: releaseGpu.lease.token };
    log('gpu-lease-acquired', { ...matrix.gpuLease.owned, inheritedDir: inherited.dir });
    releaseSafari = await takeDirectoryLock(path.join(lockRoot, 'safari.lock'), 'NX121 native WebKit matrix', 1200000, log, signal);
    const baselinePids = new Set(webContentPids().map(row => row.pid));
    server = await overlayServer(root, matrix.assets.path, out, () => activeRun, log);
    driverPort = await reservePort();
    const driverFd = fs.openSync(path.join(out, 'safaridriver.log'), 'a');
    driver = spawn('/usr/bin/safaridriver', ['-p', String(driverPort)], { stdio: ['ignore', driverFd, driverFd] });
    driverDone = new Promise(resolve => { driver.once('error', error => { log('driver-error', { message: error.message }); resolve(); }); driver.once('close', () => { fs.closeSync(driverFd); resolve(); }); });
    releaseSafari.track(driver.pid); releaseGpu.track?.(driver.pid); log('driver-started', { pid: driver.pid, port: driverPort });
    let ready = false;
    for (let n = 0; n < 80; n++) { try { await call('GET', '/status', undefined, 1000); ready = true; break; } catch { signal.throwIfAborted(); } await pause(250, signal); }
    if (!ready) throw new Error('Native safaridriver not ready');
    const sessionDeadline = Date.now() + 1200000;
    for (;;) {
      try {
        session = await call('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari', 'safari:automaticInspection': false, 'safari:automaticProfiling': false } } }, 90000);
        break;
      } catch (error) {
        if (!/already paired with another WebDriver session/.test(error.message) || Date.now() >= sessionDeadline) throw error;
        log('session-admission-wait', { reason: 'Safari is paired with an unowned session; no quit or DELETE of that session', remainingMs: sessionDeadline - Date.now() });
        await pause(Math.min(30000, sessionDeadline - Date.now()), signal);
      }
    }
    if (!session?.sessionId) throw new Error('Safari returned no sessionId');
    releaseSafari.preventRelease = true;
    matrix.browser = { name: 'safari', native: true, capabilities: session.capabilities, sessionId: session.sessionId };
    log('session-created', matrix.browser);
    await call('POST', `/session/${session.sessionId}/timeouts`, { pageLoad: 120000, script: 30000, implicit: 0 });
    awake = spawn('/usr/bin/caffeinate', ['-d', '-i', '-u', '-t', '8800'], { stdio: 'ignore' });
    awakeDone = new Promise(resolve => { awake.once('error', resolve); awake.once('close', resolve); });
    log('awake-owned', { pid: awake.pid });
    const navigate = url => call('POST', `/session/${session.sessionId}/url`, { url }, 125000);
    const focus = async () => {
      await call('POST', `/session/${session.sessionId}/window`, { handle: await call('GET', `/session/${session.sessionId}/window`) });
      return execute('window.focus(); return {visible:document.visibilityState,focus:document.hasFocus()};');
    };
    const viewport = async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        const size = await execute('return {iw:innerWidth,ih:innerHeight,ow:outerWidth,oh:outerHeight,dpr:devicePixelRatio};');
        if (size.iw === VIEWPORT.width && size.ih === VIEWPORT.height) return size;
        await call('POST', `/session/${session.sessionId}/window/rect`, { x: 10, y: 40, width: VIEWPORT.width + Math.max(0, size.ow - size.iw), height: VIEWPORT.height + Math.max(0, size.oh - size.ih) });
      }
      const size = await execute('return {iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio};');
      if (size.iw !== VIEWPORT.width || size.ih !== VIEWPORT.height) throw new Error(`Fixed viewport unavailable: ${JSON.stringify(size)}`);
      return size;
    };
    const screenshot = async file => {
      const png = await call('GET', `/session/${session.sessionId}/screenshot`, undefined, 30000);
      const data = Buffer.from(png, 'base64'); checkBudget(data.length);
      fs.writeFileSync(path.join(out, file), data); return file;
    };
    for (const name of ['throw', 'clean']) {
      activeRun = `fixture-${name}`; const source = webKitFixture(name === 'throw');
      fs.writeFileSync(path.join(out, `fixture-${name}.html`), overlayHTML(source, { scope: 'fixture', runId: `__nx121/${name}.html`, seed: SEED }));
      await navigate(`http://127.0.0.1:${server.port}/__nx121/${name}.html`); await focus();
      const size = await viewport(); matrix.dpr ??= size.dpr;
      await pause(1000, signal);
      const fixture = await execute('return {nativeWebKit:window.__fixtureNative,loaded:window.__fixtureLoaded,userAgent:navigator.userAgent,...window.__nx121Observers.drain()};');
      matrix.fixtures[name] = { ...fixture, source, rawEvents: fixture.events, sourceSha: BASE_SHA, screenshot: await screenshot(`fixture-${name}.png`) };
      write(`fixture-${name}.json`, matrix.fixtures[name]);
      const errors = collectWebKitErrors(fixture.events); log('fixture-verdict', { name, errors: errors.length, nativeWebKit: fixture.nativeWebKit });
      if (!fixture.nativeWebKit || errors.length !== (name === 'throw' ? 1 : 0)) throw new Error(`Native ${name} fixture failed`);
      await execute('window.__nx121Observers.stop(); return true;');
    }
    const resetStorage = async () => {
      try { await execute('window.__nx121?.stop(); return true;'); } catch {}
      await navigate(`http://127.0.0.1:${server.port}/__nx121/reset.html`);
      const reset = await asyncExecute(`
        localStorage.clear(); sessionStorage.clear();
        if (!indexedDB.databases) throw new Error('Cannot enumerate owned IndexedDB storage');
        const databases = await indexedDB.databases();
        await Promise.all(databases.map(db => new Promise((resolve,reject) => { const request=indexedDB.deleteDatabase(db.name);request.onsuccess=resolve;request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error('Owned IndexedDB delete blocked')); })));
        for (const key of await caches.keys()) await caches.delete(key);
        for (const registration of await navigator.serviceWorker.getRegistrations()) await registration.unregister();
        return {localStorageKeys:localStorage.length,sessionStorageKeys:sessionStorage.length,deletedDatabases:databases.map(db=>db.name),remainingDatabases:(await indexedDB.databases()).length,cacheKeys:await caches.keys(),serviceWorkers:(await navigator.serviceWorker.getRegistrations()).length};`);
      await call('DELETE', `/session/${session.sessionId}/cookie`);
      if (reset.localStorageKeys || reset.sessionStorageKeys || reset.remainingDatabases || reset.cacheKeys.length || reset.serviceWorkers) throw new Error('Fresh owned storage reset failed');
      return reset;
    };
    const runDefinitions = [...Object.keys(PROFILE_TIERS).map(profile => ({ id: profile, profile, v2: 1, drive: false })),
      ...['LITE', 'T1'].flatMap(profile => [0, 1].map(v2 => ({ id: `${profile}-v2-${v2}`, profile, v2, drive: true })))];
    for (const definition of runDefinitions) {
      signal.throwIfAborted();
      const run = { ...definition, sourceSha: BASE_SHA, machine: matrix.machine, browser: matrix.browser, attempts: [] }; matrix.runs.push(run);
      for (let index = 0; index < 2; index++) {
        activeRun = `${run.id}-attempt-${index}`;
        const durationMs = run.drive ? 600000 : 180000;
        const attempt = { index, sourceSha: BASE_SHA, startedAt: new Date().toISOString(), complete: false, samples: [], rawEvents: [], contention: [],
          traceFile: `${activeRun}-trace.jsonl`, reason: index ? 'one rerun of contended frame measurement; primary drive memory schedule retained separately' : 'primary' };
        run.attempts.push(attempt);
        const traceFd = fs.openSync(path.join(out, attempt.traceFile), 'a');
        const frameGaps = []; let previousFrame = null, nodeStart, nextSample = 0, previousScene = null;
        try {
          attempt.storage = await resetStorage();
          const url = buildCaseURL(server.port, run);
          const config = { sourceSha: BASE_SHA, assetsSha: matrix.assets.sha, viewport: VIEWPORT, dpr: matrix.dpr, seed: SEED, url, flags: { qa: 1, gfx2: run.profile === 'LITE' ? '0' : 'core', v2: run.v2 },
            storage: 'fresh owned loopback origin: local/session/IndexedDB/cache/cookies/SW cleared', weather: 'clear', time: '10:00', timefreeze: true,
            route: run.drive ? 'C2 resolved street motorbike ping-pong via official callMoto; no drive teleports' : 'resolveRoute C1-C7 walk; 180/7 seconds each',
            nativeSafari: true, appearance: 'male via existing choice button and Start', timing: 'gamehooks.on(frame) performance.now after frame limiter; existing gfx.stats cross-check' };
          const configId = crypto.createHash('sha256').update(JSON.stringify(config)).digest('hex').slice(0, 20);
          matrix.configs[configId] = config; attempt.configId = configId;
          log('boot-start', { run: run.id, index, url, configId });
          await navigate(url); await focus(); await viewport();
          const bootDeadline = Date.now() + 180000;
          while (!(await execute('return !!(window.__hp?.teleport && window.__hp?.gfx?.stats);'))) { if (Date.now() > bootDeadline) throw new Error('Game boot readiness timeout'); await pause(500, signal); }
          attempt.actual = await asyncExecute(`return await (${pageRuntimeSource()})(input);`, { profile: run.profile, v2: run.v2, drive: run.drive, durationMs });
          const errors = validatePair(run, attempt.actual); if (errors.length) throw new Error(`Invalid profile pair: ${errors.join('; ')}`);
          await execute(`for(const dialog of document.querySelectorAll('dialog.demo-dialog[open]'))dialog.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();return true;`);
          while (Date.now() <= bootDeadline) {
            attempt.ready = await asyncExecute('return await window.__nx121.ready();');
            if (attempt.ready.ready) break;
            await pause(250, signal);
          }
          if (!attempt.ready?.ready) throw new Error('Title/frame-context/v2 readiness timeout');
          if (attempt.ready.dpr !== matrix.dpr || !attempt.ready.foreground) throw new Error('Fixed native DPR/foreground not available');
          attempt.start = await execute('return window.__nx121.begin();');
          nodeStart = performance.now();
          let final = null;
          while (true) {
            signal.throwIfAborted(); await focus();
            const data = await execute('return window.__nx121.drain();', [], 30000);
            const contention = contentionSnapshot(lockRoot, inherited);
            attempt.contention.push(contention); attempt.rawEvents.push(...data.events); attempt.overflow = data.overflow;
            for (const [stamp] of data.frames) { if (previousFrame !== null) frameGaps.push(stamp - previousFrame); previousFrame = stamp; }
            const { frames, events, ...snapshot } = data;
            append(traceFd, { sourceSha: BASE_SHA, configId, machine: matrix.machine, browser: matrix.browser.name,
              capturedAt: new Date().toISOString(), ...snapshot, ...contention, frames, events });
            if (!data.foreground || data.viewport?.width !== VIEWPORT.width || data.viewport?.height !== VIEWPORT.height || data.dpr !== matrix.dpr)
              throw new Error('HOST_ENV native foreground/viewport/DPR changed during measurement');
            const elapsed = data.elapsedMs;
            const isDriveSample = run.drive && index === 0 && nextSample <= 600 && elapsed >= nextSample * 1000;
            const scene = data.route?.at(-1)?.id;
            const isRouteSample = !run.drive && scene && scene !== previousScene;
            if (isDriveSample || isRouteSample) {
              const desktop = desktopState(), problems = validateDesktopState(desktop);
              if (problems.length) throw new Error(`HOST_ENV ${problems.join('; ')}`);
              const scheduledSeconds = isDriveSample ? nextSample : data.route.at(-1).scheduledSeconds;
              const file = `${run.id}-a${index}-${run.drive ? 't' + scheduledSeconds : scene}.png`;
              const row = { ...snapshot, sourceSha: BASE_SHA, configId, machine: matrix.machine, browser: matrix.browser, scheduledSeconds,
                scheduleLagMs: elapsed - scheduledSeconds * 1000, errors: collectWebKitErrors(attempt.rawEvents),
                desktop, gpuContention: contention.gpuContention, gpuObservations: contention.observations, webContentRSS: rssSnapshot(baselinePids),
                screenshot: await screenshot(file), screenshotAt: new Date().toISOString() };
              attempt.samples.push(row); if (isDriveSample) nextSample += 60; previousScene = scene;
              log('sample', { run: run.id, index, scheduledSeconds, elapsedMs: elapsed, tier: row.tier, profile: row.profile, frames: data.frameCount, contention: contention.gpuContention, errors: row.errors.length });
              write('matrix.json', matrix);
            }
            final = data;
            if (elapsed >= durationMs && data.complete === true && (!run.drive || index !== 0 || nextSample > 600)) break;
            const nextBoundary = run.drive && index === 0 ? Math.min(nextSample * 1000, durationMs) : durationMs;
            const wait = Math.max(20, Math.min(5000, nextBoundary - elapsed));
            await pause(wait, signal);
            if (performance.now() - nodeStart > durationMs + 30000) throw new Error('Measurement/sample deadline exceeded');
          }
          attempt.durationMs = final.elapsedMs; attempt.route = final.route; attempt.drive = final.drive;
          attempt.frameCount = final.frameCount; attempt.frameP50 = percentile(frameGaps, .5); attempt.frameP95 = percentile(frameGaps, .95);
          attempt.statsCrossCheck = final.stats; attempt.complete = final.complete === true;
          attempt.performanceLabel = attempt.contention.some(row => row.gpuContention === 'contended') ? 'contended; no uncontended performance claim' :
            attempt.contention.some(row => row.gpuContention === 'unknown') ? 'unknown sibling owner state; no uncontended performance claim' : 'uncontended observations';
          log('run-complete', { run: run.id, index, durationMs: attempt.durationMs, samples: attempt.samples.length, frameCount: attempt.frameCount,
            frameP50: attempt.frameP50, frameP95: attempt.frameP95, performanceLabel: attempt.performanceLabel, errors: collectWebKitErrors(attempt.rawEvents).length });
          await execute('window.__nx121.stop(); return true;');
        } catch (error) {
          attempt.failure = error.message;
          try { const data = await execute('return window.__nx121 ? window.__nx121.drain() : window.__nx121Observers?.drain();'); if (data) { attempt.rawEvents.push(...(data.events || [])); append(traceFd, { failure: error.message, ...data }); } } catch {}
          if (!signal.aborted) {
            try { attempt.failureScreenshot = await screenshot(`${activeRun}-failure.png`); } catch (captureError) { attempt.failureScreenshotReason = captureError.message; }
            try { attempt.failureProbe = await execute('return {url:location.href,titleHidden:document.getElementById("titleScreen")?.classList.contains("hidden"),bootText:document.getElementById("bootTxt")?.textContent,hasGame:!!window.__hp,visibility:document.visibilityState};'); } catch {}
          }
          log('run-failed', { run: run.id, index, message: error.message });
          if (/^HOST_ENV\b/.test(error.message)) throw error;
          signal.throwIfAborted();
        } finally { fs.closeSync(traceFd); attempt.endedAt = new Date().toISOString(); write('matrix.json', matrix); }
        if (!attempt.complete || index === 1 || !attempt.contention.some(row => row.gpuContention === 'contended')) break;
        log('contention-rerun', { run: run.id, nextAttempt: 1 });
      }
    }
  } catch (error) { matrix.fatal = error.message; log('capture-failed', { message: error.message }); }
  finally {
    await cleanup(); clearTimeout(watchdog); clearInterval(budgetWatchdog); process.removeListener('SIGTERM', onSignal); process.removeListener('SIGINT', onSignal);
    process.removeListener('exit', exitCleanup);
    matrix.endedAt = new Date().toISOString(); matrix.verdict = assessMatrix(matrix); write('matrix.json', matrix); write('verdict.json', matrix.verdict);
    log('verdict', matrix.verdict);
  }
  return matrix;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(result => { process.exitCode = result.prepared || result.verdict?.ok ? 0 : 1; })
    .catch(error => { console.error(error.stack || String(error)); process.exitCode = 1; });
}
