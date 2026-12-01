import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash, randomUUID} from 'node:crypto';
import {execFileSync, spawn} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parseArgs, isDeepStrictEqual as equal} from 'node:util';
import {BUDGET, evaluate, provisionalProfileFromTier} from '../../js/gfx/budget.js';
import {measureView, heapPair} from './v2defbr4_capture.mjs';

const entry = fileURLToPath(import.meta.url);
const kit = path.resolve(path.dirname(entry), '../..');
const tiers = [0, 1, 3];
const viewIds = ['cam_spawn', 'pano_001_h270', 'pano_014_h180', 'cam_high_lake', 'cam_street_low', 'game_6'];
const metrics = ['callsTotal', 'callsMain', 'triangles', 'programs', 'textures', 'geometries'];
const gcCommands = ['Runtime.getHeapUsage', 'HeapProfiler.enable', 'HeapProfiler.collectGarbage', 'Runtime.getHeapUsage'];
const finite = n => Number.isFinite(n) && n >= 0;
const object = o => !!o && typeof o === 'object' && !Array.isArray(o);
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const writeOnce = (file, value) => fs.writeFileSync(file, JSON.stringify(value) + '\n', {flag: 'wx'});
const sha256 = data => createHash('sha256').update(data).digest('hex');
const iso = () => new Date().toISOString();
const assert = (ok, message) => { if (!ok) throw Error(message); };
const successfulExit = r => r.exit === 0 && r.code === 0 && r.signal === null && r.timedOut === false && !r.spawnError;

export function createPlan(matrixTiers = tiers) {
  const catalog = read(path.join(kit, 'tools/qa/views_std.json'));
  const views = viewIds.map(id => {
    const match = catalog.filter(v => v.id === id);
    assert(match.length === 1, 'R4 view ' + id);
    return match[0];
  });
  const matrix = [];
  for (const tier of matrixTiers) {
    for (const [tree, variant, query, repeats] of [
      ['H', 'default', '', 3], ['H', 'on', '&v2=1', 3], ['FLIP', 'default', '', 1], ['FLIP', 'off', '&v2=0', 1],
    ]) {
      for (let repeat = 1; repeat <= repeats; repeat++) {
        const name = `${tree === 'H' ? 'HEAD' : tree}_T${tier}_${variant}${repeats > 1 ? '_r' + repeat : ''}`;
        matrix.push({name, tree, tier, variant, query, repeat});
      }
    }
  }
  const server = ['solo', 'online-v2', 'online-off', 'unreachable', 'online-off_T3', 'unreachable_HEAD'].map(name => ({
    name, tree: name === 'unreachable_HEAD' ? 'H' : 'FLIP', tier: name === 'online-off_T3' ? 3 : 0, query: '',
  }));
  return {
    matrix, server, progress: [{name: 'progress', steps: ['HEAD_control_1', 'L0_HEAD_control_2', 'L1_FLIP', 'L2_FLIP_v2_0']}],
    public: [{name: 'public', project: 'phocang', tiers: [1, 0], controls: ['FLIP_T1_default', 'FLIP_T0_default']}],
    views, seed: 314159, viewport: {width: 640, height: 360}, deviceScaleFactor: 1, metrics,
    entry: '/index.html', query: 'qa=1&qaTier={tier}&perfstatic=1&timefreeze=1&time=13.2&weather=clear&traffic=off&aq=0&seed=314159',
    budgets: {viewMs: 90000, stableRenders: 3, stableSpanMs: 1000, maxUnsettledRetries: 1,
      envelope: {rangeFactor: 1, medianFactor: 0.01, minimum: 2}, calls: 10, trianglesOffFactor: 0.05,
      programsOverBase: Object.fromEntries(matrixTiers.map(t => [t, BUDGET[provisionalProfileFromTier(t)].programsOverBase])),
      t0HeapBytes: 64 * 1024 * 1024, horizonDelta: 0, childMs: {matrix: 900000, server: 1200000, progress: 600000, public: 600000}},
  };
}

const stampCache = new Map();
function fileStamp(file) {
  // Re-read changed bytes even if the length and mtime were preserved. This
  // avoids reading the entire immutable asset pack again between every boot.
  const stat = fs.statSync(file, {bigint: true});
  const version = [stat.dev, stat.ino, stat.size, stat.ctimeNs, stat.mtimeNs].join('/');
  const cached = stampCache.get(file);
  if (cached?.version === version) return cached.stamp;
  const hash = createHash('sha256'), buffer = Buffer.allocUnsafe(128 * 1024);
  const fd = fs.openSync(file, 'r');
  let bytes = 0, n;
  try {
    assert(fs.fstatSync(fd).isFile(), 'expected file ' + file);
    while ((n = fs.readSync(fd, buffer)) > 0) {
      bytes += n;
      hash.update(buffer.subarray(0, n));
    }
  } finally { fs.closeSync(fd); }
  const stamp = {file, bytes, sha256: hash.digest('hex')};
  stampCache.set(file, {version, stamp});
  return stamp;
}

function inside(dir, file) {
  const rel = path.relative(dir, file);
  return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
}

function treeStamp(root, declaration, out) {
  assert(/^[\da-f]{40}$/.test(declaration?.sha), 'full source commit SHA required for ' + root);
  const required = new Set(['index.html', 'js/v2/flag.js', ...(declaration.files ?? [])]);
  let files = required;
  if (declaration.kind === 'git') {
    const git = args => execFileSync('git', ['-C', root, ...args], {encoding: 'utf8', maxBuffer: 16 * 1024 * 1024});
    assert(fs.realpathSync(git(['rev-parse', '--show-toplevel']).trim()) === root, 'expected git root ' + root);
    assert(git(['rev-parse', 'HEAD']).trim() === declaration.sha, 'source commit changed in ' + root);
    // HEAD identifies clean tracked bytes. Include the actual dirty FLIP patch and any local inputs.
    const paths = ['--', '.', ...(inside(root, out) ? [':(exclude)' + path.relative(root, out)] : [])];
    const dirty = git(['diff', '--no-renames', '--name-only', '-z', 'HEAD', ...paths]);
    const untracked = git(['ls-files', '--others', '--exclude-standard', '-z', ...paths]);
    files = new Set([...files, ...(dirty + untracked).split('\0').filter(Boolean)]);
  } else {
    assert(declaration.kind === 'artifact' && declaration.files?.includes('index.html'), 'artifact file inventory required');
  }
  const inventory = [...files].sort().map(rel => {
    const file = path.resolve(root, rel);
    assert(!path.isAbsolute(rel) && inside(root, file), 'invalid tree input ' + rel);
    if (!fs.existsSync(file) && declaration.kind === 'git' && !required.has(rel)) return {file, deleted: true};
    return fileStamp(file);
  });
  return {root, kind: declaration.kind, sha: declaration.sha, inventory};
}

function freeze(options) {
  const provenance = read(options.provenance);
  assert(['fixture', 'candidate'].includes(provenance.purpose), 'provenance.purpose must be fixture or candidate');
  const files = [entry, options.adapter, options.provenance, ...[
    'tools/qa/v2defbr4_capture.mjs', 'tools/qa/views_std.json', 'tools/qa/gfx/diet_lib.mjs',
    'tools/qa/gfx/diet_classify.mjs', 'js/gfx/subsys.js', 'js/gfx/budget.js',
  ].map(f => path.join(kit, f)), ...(provenance.files ?? []).map(f => path.resolve(path.dirname(options.provenance), f))];
  for (const inventory of provenance.inventories ?? []) {
    const list = path.resolve(path.dirname(options.provenance), inventory.list);
    files.push(list);
    for (const rel of read(list)) {
      const file = path.resolve(inventory.root, rel);
      assert(!path.isAbsolute(rel) && inside(inventory.root, file), 'invalid inventory path ' + rel);
      files.push(file);
    }
  }
  const plan = createPlan(options.matrixTier === undefined ? tiers : [options.matrixTier]);
  const manifest = {version: 1, node: {executable: process.execPath, version: process.version}, options, provenance,
    childArgv: [process.execPath, entry, '--child', '{attemptDirectory}/input.json'],
    files: [...new Set(files)].sort().map(fileStamp), trees: {
      H: treeStamp(options.head, provenance.trees?.H, options.out),
      FLIP: treeStamp(options.flip, provenance.trees?.FLIP, options.out),
    }, plan};
  return {manifest, fingerprint: sha256(JSON.stringify(manifest))};
}

// An adapter acquires resources with defer(label, close) immediately after acquisition.
// Both normal completion and parent cancellation drain the same stack exactly once.
async function worker(inputFile) {
  const input = read(inputFile), {dir, id, job, plan} = input;
  assert(fs.realpathSync(process.cwd()) === dir, 'attempt cwd mismatch');
  const stack = [], cleanup = [], abort = new AbortController();
  let draining, phase = 'open', currentView, status = 'complete', error, session;
  const drain = async () => {
    while (stack.length) {
      const {label, close} = stack.pop();
      try { await close(); cleanup.push({label, closed: true}); }
      catch (e) { cleanup.push({label, closed: false, error: String(e)}); }
    }
  };
  const close = () => draining ??= drain();
  const cancel = () => { abort.abort(); void close(); };
  const defer = (label, fn) => {
    if (abort.signal.aborted) return Promise.resolve().then(fn).then(() => { throw Error('cancelled during ' + label); });
    stack.push({label, close: fn});
  };
  process.once('message', cancel);
  process.once('disconnect', cancel);
  const api = {defer, signal: abort.signal};
  try {
    const adapter = await import(pathToFileURL(input.adapter));
    if (input.suite === 'matrix') {
      session = await adapter.openMatrix(input, api);
      writeOnce(path.join(dir, 'entry.json'), {id, data: session.boot});
      for (const [index, view] of plan.views.entries()) {
        currentView = view.id;
        abort.signal.throwIfAborted();
        phase = 'beforeView';
        await session.beforeView?.(view);
        phase = 'measureView';
        const row = await measureView(session.pg, view, {
          ...(input.purpose === 'fixture' ? session.simulation : {}), tier: job.tier,
          timeoutMs: plan.budgets.viewMs, expectedHorizon: 'enabled',
        });
        phase = 'sample';
        if (job.tier !== 0) {
          const cdp = await session.pg.context().newCDPSession(session.pg);
          try { row.heap = (await cdp.send('Runtime.getHeapUsage')).usedSize; }
          finally { await cdp.detach(); }
        }
        const memory = await session.pg.evaluate(() => {
          const r = window.__hp.renderer;
          return {textures: r.info.memory.textures, geometries: r.info.memory.geometries,
            renderMP: r.domElement.width * r.domElement.height / 1e6};
        });
        writeOnce(path.join(dir, view.id + '.json'), {id, index, view, ...row, ...memory});
        if (session.afterView) writeOnce(path.join(dir, view.id + '.diagnostics.json'), {id, data: await session.afterView(view)});
      }
      phase = 'finish';
      await session.finish?.();
    } else {
      phase = input.suite;
      const result = await adapter.runAux(input, api);
      writeOnce(path.join(dir, 'aux.json'), {id, result});
    }
  } catch (e) {
    error = {phase, view: currentView, code: e.code, message: String(e)};
    status = phase === 'measureView' && e.code === 'UNSETTLED' ? 'UNSETTLED' : 'failed';
  } finally {
    await close();
    if (abort.signal.aborted || cleanup.some(c => !c.closed) || status === 'UNSETTLED' && process.exitCode) status = 'failed';
    if (session) writeOnce(path.join(dir, 'boot.json'), {id, data: session.boot});
    writeOnce(path.join(dir, 'outcome.json'), {id, status, error, cleanup, at: iso()});
    if (status !== 'complete' && !process.exitCode) process.exitCode = 1;
    process.removeListener('message', cancel);
    process.removeListener('disconnect', cancel);
    if (process.connected) process.disconnect();
  }
}

function processOwner(pid) {
  if (process.platform === 'linux') {
    const stat = fs.readFileSync('/proc/' + pid + '/stat', 'utf8');
    return {parent: Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1]), cwd: fs.realpathSync('/proc/' + pid + '/cwd')};
  }
  const ps = execFileSync('ps', ['-p', String(pid), '-o', 'ppid='], {encoding: 'utf8'});
  const listing = execFileSync('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'], {encoding: 'utf8'});
  return {parent: Number(ps.trim()), cwd: listing.split('\n').find(line => line.startsWith('n'))?.slice(1)};
}

async function supervise(input, inputFile) {
  const {dir, id, childMs} = input, start = Date.now();
  const scratch = fs.mkdtempSync(path.join(input.provenance.settings?.scratch ?? os.tmpdir(), 'v2r5-child-'));
  const log = fs.openSync(path.join(dir, 'child.log'), 'wx');
  const argv = [process.execPath, entry, '--child', inputFile], signals = [];
  const timers = [];
  let timedOut = false, spawnError;
  try {
    const child = spawn(argv[0], argv.slice(1), {cwd: dir, stdio: ['ignore', log, log, 'ipc'],
      env: {...process.env, TMPDIR: scratch, TMP: scratch, TEMP: scratch}});
    const signalOwned = signal => {
      if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
      const audit = {signal, pid: child.pid, at: iso()};
      signals.push(audit);
      try {
        Object.assign(audit, processOwner(child.pid));
        if (audit.parent === process.pid && audit.cwd === dir && inside(input.out, dir)) audit.sent = child.kill(signal);
        else audit.refused = true;
      } catch (e) { audit.error = String(e); }
    };
    timers.push(setTimeout(() => {
      timedOut = true;
      if (child.connected) child.send({abort: true}, () => {});
      timers.push(setTimeout(() => signalOwned('SIGTERM'), 3000));
      timers.push(setTimeout(() => signalOwned('SIGKILL'), 6000));
    }, Math.max(1, childMs - (Date.now() - start))));
    child.on('error', e => { spawnError = String(e); });
    const [code, signal] = await new Promise(resolve => child.once('close', (...args) => resolve(args)));
    timedOut ||= Date.now() - start > childMs;
    return {id, runId: input.runId, fingerprint: input.fingerprint, name: input.job.name, attempt: input.attempt,
      argv, cwd: dir, scratch, pid: child.pid, supervisorPid: process.pid, started: new Date(start).toISOString(),
      closed: iso(), elapsedMs: Date.now() - start, code, signal, timedOut, exit: timedOut ? 124 : code, spawnError, signals};
  } finally {
    timers.forEach(clearTimeout);
    fs.closeSync(log);
    fs.rmSync(scratch, {recursive: true, force: true});
  }
}

function checkedRow(row, job, view, gpu, file) {
  const {tier} = job, {residency: s, drawTrace: trace, heapGc: gc} = row;
  const sig = s?.signature, horizon = s?.horizon;
  const samples = Array.isArray(s?.observations) ? s.observations.slice(-3) : [];
  const counts = {callsTotal: row.fullPipeline?.calls, callsMain: row.calls, triangles: row.fullPipeline?.triangles,
    programs: row.programs, textures: row.textures, geometries: row.geometries};
  const problems = [];
  if (!equal(row.view, view)) problems.push('VIEW');
  if (row.tier !== tier || s?.tier !== tier) problems.push('TIER');
  if (!/SwiftShader/i.test(gpu ?? '') || row.gpu !== gpu || s?.gpu !== gpu) problems.push('GPU');
  if (!metrics.every(k => finite(counts[k])) || !finite(row.renderMP)) problems.push('METRICS');
  if (s?.settled !== true || horizon?.settled !== true || !finite(horizon.resident) ||
      !sig?.horizon?.ready || sig.horizon.enabled !== true || sig.horizon.pending !== 0 ||
      sig.horizon.resident !== horizon.resident || !object(sig.lod) || !Array.isArray(sig.visible) ||
      !Array.isArray(sig.cachedProgramKeys) || samples.length !== 3 ||
      !samples.every(p => p?.ready === true && finite(p.at) && equal(p.signature, sig)) ||
      samples[2].at - samples[0].at < 1000) problems.push('SETTLED_SIGNATURE');
  const keys = row.usedProgramKeys;
  if (!Array.isArray(keys) || !keys.length || new Set(keys).size !== counts.programs ||
      !equal(keys, sig?.usedProgramKeys) || !equal(keys, trace?.usedProgramKeys) ||
      !equal(trace?.rawPassSets, sig?.rawPassSets) ||
      !['main', 'shadow', 'post'].every(p => Array.isArray(trace?.rawPassSets?.[p])) ||
      !equal([...new Set(Object.values(trace.rawPassSets).flat())].sort(), keys)) problems.push('DRAW_TRACE');
  if (tier === 0) {
    if (gc?.method !== 'HeapProfiler.collectGarbage' || gc.acknowledged !== true || !object(gc.ack) ||
        gc.signatureUnchanged !== true || !equal(gc.commands, gcCommands) || !finite(gc.gcAt) ||
        !finite(gc.preBytes) || !finite(gc.postBytes) || gc.preUsage?.usedSize !== gc.preBytes ||
        gc.postUsage?.usedSize !== gc.postBytes || gc.tier !== tier || gc.gpu !== gpu) problems.push('T0_GC_UNAVAILABLE');
  } else if (!finite(row.heap)) problems.push('HEAP_UNAVAILABLE');
  return {view: view.id, raw: file, tier: row.tier, gpu: row.gpu, counts, renderMP: row.renderMP,
    signatureSha256: sig ? sha256(JSON.stringify(sig)) : null, horizon,
    heap: tier === 0 ? gc?.postBytes : row.heap, heapGc: gc, problems};
}

function checkBoot(boot, job, plan) {
  const issues = [];
  if (boot?.tier !== job.tier) issues.push('TIER');
  if (typeof boot?.gpu !== 'string' || !/SwiftShader/i.test(boot.gpu)) issues.push('GPU');
  const state = boot?.state;
  const enabled = job.tree === 'H' ? job.variant === 'on' : job.variant === 'default';
  if (state?.getV2Enabled !== enabled || state.gameCtxV2 !== enabled ||
      !Array.isArray(state.features) || !Array.isArray(state.phoneAppIds)) issues.push('STATE');
  let url;
  try { url = new URL(boot?.url); } catch {}
  if (boot?.gameplayVisible?.blocking !== false || url?.pathname !== plan.entry ||
      url?.search !== '?' + plan.query.replace('{tier}', job.tier) + job.query) issues.push('NATIVE_ENTRY');
  if (!Array.isArray(boot?.errors) || !Array.isArray(boot?.consoleErrors)) issues.push('ERROR_CENSUS');
  if (!Array.isArray(boot?.network) || !boot.network.length || !boot.network.every(r => typeof r?.method === 'string' && r.method.length &&
      typeof r.path === 'string' && r.path.startsWith('/') && ['entry', ...viewIds].includes(r.view))) issues.push('REQUEST_CENSUS');
  if (!['bootMs', 'responseBodyBytes', 'transferBytes', 'v2ContentBytes'].every(k => finite(boot?.[k]))) issues.push('BOOT_METRICS');
  return issues;
}

// The supervisor owns exit.json. The child owns outcome.json and raw measurements.
// Exclusive consumption also prevents a second reader/process from spending this exit on another arm.
export function consumeAttempt(input) {
  const {dir, id, job, plan} = input, receipt = path.join(dir, 'exit.json'), exit = read(receipt);
  for (const [key, value] of Object.entries({id, runId: input.runId, fingerprint: input.fingerprint, cwd: dir,
    name: job.name, attempt: input.attempt})) assert(exit[key] === value, 'RECEIPT_BINDING ' + key);
  writeOnce(path.join(dir, 'consumed.json'), {id, receipt, at: iso()});
  const issues = [], rows = [];
  const loadRaw = filename => {
    const file = path.join(dir, filename);
    try {
      const raw = read(file);
      assert(raw?.id === id, 'wrong attempt');
      return raw;
    } catch (e) { issues.push(filename + ' ' + String(e)); }
  };
  const outcome = loadRaw('outcome.json');
  const closed = Array.isArray(outcome?.cleanup) && outcome.cleanup.every(c => c?.closed === true);
  let data, rawFile = input.suite === 'matrix' ? 'boot.json' : 'aux.json';
  if (input.suite === 'matrix') {
    data = loadRaw('boot.json')?.data;
    if (!data) { rawFile = 'entry.json'; data = loadRaw(rawFile)?.data; }
    issues.push(...checkBoot(data, job, plan));
    for (const [index, view] of plan.views.entries()) {
      const file = path.join(dir, view.id + '.json');
      if (!fs.existsSync(file)) continue;
      const raw = loadRaw(view.id + '.json');
      if (raw) {
        const row = checkedRow(raw, job, view, data?.gpu, file);
        if (raw.index !== index) row.problems.push('VIEW_ORDER');
        rows.push(row);
        issues.push(...row.problems.map(p => view.id + ' ' + p));
      }
    }
  } else {
    data = loadRaw('aux.json')?.result;
    if (!object(data) || typeof data.pass !== 'boolean') issues.push('AUX_RESULT');
  }
  const partial = rows.length < plan.views.length;
  const retryable = input.suite === 'matrix' && partial && !issues.length && closed &&
    exit.exit === 1 && exit.code === 1 && !exit.signal && !exit.timedOut && !exit.spawnError &&
    outcome?.status === 'UNSETTLED' && outcome.error?.phase === 'measureView' &&
    outcome.error.code === 'UNSETTLED' && outcome.error.view === plan.views[rows.length].id &&
    rows.every((r, i) => r.view === plan.views[i].id);
  if (input.suite === 'matrix' && partial) issues.push('VIEW_COVERAGE');
  if (!successfulExit(exit)) issues.push('CHILD_EXIT');
  if (!closed || outcome.status !== 'complete') issues.push('CHILD_OUTCOME');
  return {name: job.name, id, attempt: input.attempt, valid: !issues.length, retryable, issues, rows,
    receipt, exit, outcome: path.join(dir, 'outcome.json'), raw: path.join(dir, rawFile), data};
}

function envelope(values) {
  const min = Math.min(...values), max = Math.max(...values), median = [...values].sort((a, b) => a - b)[1];
  const d = Math.max(max - min, median * .01, 2);
  return {values, min, max, median, d, low: min - d, high: max + d};
}

function multiset(values) {
  const counts = Object.create(null);
  for (const key of values) counts[key] = (counts[key] ?? 0) + 1;
  return counts;
}

function networkProof(controls, candidate, groups, scope) {
  const counts = b => {
    const url = new URL(b.data.url);
    return multiset(b.data.network.filter(r => !scope || r.view === scope).map(r => {
      // Normalize only the planned entry navigation; all other searches survive.
      const entry = r.kind === 'document' && r.view === 'entry' && r.path === url.pathname + url.search;
      return r.method + ' ' + (entry ? url.pathname : r.path);
    }));
  };
  const witnesses = new Map();
  for (const group of groups) {
    const lists = group.map(counts);
    for (const key of new Set(lists.flatMap(Object.keys))) {
      for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) {
        const a = lists[i][key] ?? 0, b = lists[j][key] ?? 0;
        if (a === b) continue;
        if (!witnesses.has(key)) witnesses.set(key, []);
        witnesses.get(key).push({pair: [group[i].id, group[j].id], counts: [a, b]});
      }
    }
  }
  const fixed = p => /^\/assets[^/]*\/audio\/voice\//.test(p) || /^\/assets\/fonts\//.test(p) ||
    /^\/assets[^/]*\/horizon\/.*\.bin\.gz(?:\?|$)/.test(p) || /^\/assets\/brand\/ui3-out\/hero-.*\.webp(?:\?|$)/.test(p);
  const control = counts(controls[0]), actual = counts(candidate), differences = [], excluded = [];
  for (const key of new Set([...Object.keys(control), ...Object.keys(actual), ...witnesses.keys()])) {
    const row = {key, control: control[key] ?? 0, candidate: actual[key] ?? 0};
    // SVG <use> belongs to the shared HUD. Chromium can issue this GET when
    // a symbol is painted in any phase. Keep its full-boot request proof.
    if (scope && key === 'GET /assets/ui3/icons.svg') excluded.push({...row, reason: 'shared UI sprite counted over the whole boot'});
    else if (fixed(key.slice(key.indexOf(' ') + 1))) excluded.push({...row, reason: 'R4 fixed exclusion'});
    else if (witnesses.has(key)) excluded.push({...row, witnesses: witnesses.get(key)});
    else if (row.control !== row.candidate) differences.push(row);
  }
  return {pass: !differences.length, counts: {control, candidate: actual}, differences, excluded};
}

function parityRows(plan, controls, candidate, groups) {
  const rows = plan.views.map(({id}, i) => {
    const sample = candidate.rows[i], bounds = {}, checks = {};
    for (const key of metrics) {
      const bound = bounds[key] = envelope(controls.map(b => b.rows[i].counts[key]));
      checks[key] = sample.counts[key] >= bound.low && sample.counts[key] <= bound.high;
    }
    const network = networkProof(controls, candidate, groups, id);
    return {view: id, raw: sample.raw, controls: controls.map(b => b.rows[i].raw), values: sample.counts, bounds, checks, network,
      pass: Object.values(checks).every(Boolean) && network.pass};
  });
  const stateEqual = controls.every(b => equal(b.data.state, candidate.data.state));
  const newErrors = {};
  for (const field of ['errors', 'consoleErrors']) {
    const lists = controls.map(b => multiset(b.data[field]));
    newErrors[field] = Object.entries(multiset(candidate.data[field])).filter(([k, n]) => n > Math.max(...lists.map(l => l[k] ?? 0)));
  }
  const network = networkProof(controls, candidate, groups), entryNetwork = networkProof(controls, candidate, groups, 'entry');
  return {rows, network, entryNetwork, stateEqual, newErrors, pass: rows.every(r => r.pass) && network.pass &&
    entryNetwork.pass && stateEqual && Object.values(newErrors).every(e => !e.length)};
}

function costRows(plan, tier, controls, on, off) {
  const profile = provisionalProfileFromTier(tier);
  const rows = plan.views.map(({id}, i) => {
    const a = on.rows[i], b = off.rows[i], noises = {}, delta = {};
    for (const k of metrics) {
      noises[k] = envelope(controls.map(c => c.rows[i].counts[k]));
      delta[k] = a.counts[k] - b.counts[k];
    }
    const evalRow = r => evaluate(profile, {n: 1, callsP95: {total: r.counts.callsTotal, main: r.counts.callsMain},
      trisP95: {total: r.counts.triangles}, programs: r.counts.programs, programsBase: b.counts.programs, renderMP: r.renderMP});
    const reports = {on: evalRow(a), off: evalRow(b)};
    const programs = reports.on.rows.find(r => r.key === 'programsOverBase');
    const limits = {callsTotal: 10 + noises.callsTotal.d, callsMain: 10 + noises.callsMain.d,
      triangles: .05 * b.counts.triangles + noises.triangles.d, programsOverBase: programs?.limit};
    const heap = tier === 0 ? heapPair(a.heapGc, b.heapGc) : {onBytes: a.heap, offBytes: b.heap, deltaBytes: a.heap - b.heap, limitBytes: null};
    const checks = {callsTotal: delta.callsTotal <= limits.callsTotal, callsMain: delta.callsMain <= limits.callsMain,
      triangles: delta.triangles <= limits.triangles, programsOverBase: programs?.ok === true,
      horizon: a.horizon.resident === b.horizon.resident && a.horizon.state === b.horizon.state && a.horizon.enabled === b.horizon.enabled,
      heap: tier !== 0 || heap.pass};
    return {view: id, raw: {on: a.raw, off: b.raw, controls: controls.map(c => c.rows[i].raw)}, delta, noises, limits, heap,
      evaluate: reports, checks, pass: Object.values(checks).every(Boolean)};
  });
  const boot = {};
  for (const key of ['bootMs', 'requests', 'responseBodyBytes', 'transferBytes', 'v2ContentBytes']) {
    const get = b => key === 'requests' ? b.data.network.length : b.data[key];
    boot[key] = {on: get(on), off: get(off), delta: get(on) - get(off)};
  }
  return {rows, boot, pass: rows.every(r => r.pass)};
}

export function assessMatrix(plan, attempts) {
  const ids = new Set(), expected = new Set(plan.matrix.map(j => j.name));
  const epoch = attempts[0]?.exit;
  for (const a of attempts) {
    assert(!ids.has(a.id) && expected.has(a.name), 'duplicate receipt or unknown boot ' + a.name);
    assert(a.exit?.id === a.id && a.exit.name === a.name && a.exit.runId === epoch.runId &&
      a.exit.fingerprint === epoch.fingerprint && a.receipt === path.join(a.exit.cwd, 'exit.json'), 'RECEIPT_BINDING');
    ids.add(a.id);
  }
  const boots = new Map();
  for (const job of plan.matrix) {
    const history = attempts.filter(a => a.name === job.name);
    const allowed = history.length === 1 || history.length === 2 && history[0].retryable;
    const last = history.at(-1);
    boots.set(job.name, {...last, name: job.name, valid: !!(allowed && last?.valid && successfulExit(last.exit) && history.every((a, i) => a.attempt === i + 1)),
      attempts: history.map(a => a.receipt)});
  }
  const gates = [];
  for (const tier of new Set(plan.matrix.map(job => job.tier))) {
    const controls = variant => [1, 2, 3].map(i => boots.get(`HEAD_T${tier}_${variant}_r${i}`));
    const base = controls('default'), enabled = controls('on'), on = boots.get(`FLIP_T${tier}_default`), off = boots.get(`FLIP_T${tier}_off`);
    for (const [gate, required] of [['G1', [...base, off]], ['G2', [...enabled, on]], ['COST', [...base, on, off]]]) {
      const invalid = required.filter(b => !b.valid).map(b => b.name);
      const gpuMismatch = !invalid.length && new Set(required.map(b => b.data.gpu)).size !== 1;
      const validCapture = !invalid.length && !gpuMismatch;
      let result = {rows: plan.views.map(v => ({view: v.id, pass: false, reason: 'INVALID_PAIRED_CAPTURE'})), pass: false};
      if (validCapture) {
        const groups = [base, enabled].filter(g => g.every(b => b.valid && b.data.gpu === required[0].data.gpu));
        result = gate === 'COST' ? costRows(plan, tier, base, on, off) :
          parityRows(plan, required.slice(0, 3), required[3], groups);
      }
      gates.push({tier, gate, validCapture, invalid, gpuMismatch, requires: required.map(b => b.name), ...result});
    }
  }
  const validBoots = [...boots.values()].filter(b => b.valid).length;
  return {validBoots, plannedBoots: plan.matrix.length, validCapture: validBoots === plan.matrix.length && gates.every(g => g.validCapture),
    boots: [...boots.values()].map(({data, ...b}) => b), gates, pass: gates.every(g => g.pass)};
}

function parse(argv) {
  const [suite, ...args] = argv;
  assert(['plan', 'matrix', 'server', 'progress', 'public'].includes(suite),
    'use plan|matrix|server|progress|public --head DIR --flip DIR --out DIR --adapter FILE --provenance FILE [--child-ms MS] [--matrix-tier 0..3]');
  const {values} = parseArgs({args, options: Object.fromEntries(
    ['head', 'flip', 'out', 'adapter', 'provenance', 'child-ms', 'matrix-tier'].map(k => [k, {type: 'string'}]))});
  const options = {suite, argv};
  for (const k of ['head', 'flip', 'out', 'adapter', 'provenance']) {
    assert(values[k], '--' + k + ' required');
    if (k === 'out') fs.mkdirSync(values.out, {recursive: true});
    options[k] = fs.realpathSync(values[k]);
  }
  assert(options.head !== options.flip && ![options.head, options.flip].includes(options.out), 'distinct H, FLIP and OUT required');
  if (values['matrix-tier'] !== undefined) {
    assert((suite === 'plan' || suite === 'matrix') && /^[0-3]$/.test(values['matrix-tier']),
      '--matrix-tier requires plan or matrix and one tier from 0 to 3');
    options.matrixTier = Number(values['matrix-tier']);
  }
  if (values['child-ms'] !== undefined) {
    options.childMs = Number(values['child-ms']);
    assert(Number.isSafeInteger(options.childMs) && options.childMs > 0 && options.childMs < 2 ** 31, 'invalid child budget');
  }
  return options;
}

async function run(options) {
  const {manifest, fingerprint} = freeze(options), {plan, provenance} = manifest;
  const runId = fingerprint.slice(0, 12) + '-' + randomUUID();
  const root = path.join(options.out, runId), attempts = [];
  fs.mkdirSync(root);
  writeOnce(path.join(root, 'manifest.json'), {runId, fingerprint, frozen: iso(), ...manifest});
  writeOnce(path.join(root, 'plan.json'), plan);
  console.log(JSON.stringify({runId, root, fingerprint, suite: options.suite}));
  if (options.suite === 'plan') return 0;

  let drift;
  const unchanged = () => {
    try {
      const next = freeze(options).fingerprint;
      if (next === fingerprint) return true;
      drift = {fingerprint, observed: next};
    } catch (e) { drift = {fingerprint, error: String(e)}; }
    return false;
  };
  for (const job of plan[options.suite]) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      if (!unchanged()) break;
      const dir = path.join(root, job.name + '-a' + attempt);
      fs.mkdirSync(dir);
      const input = {id: randomUUID(), runId, fingerprint, attempt, suite: options.suite, job, plan, dir,
        kit, head: options.head, flip: options.flip, out: options.out, adapter: options.adapter,
        root: job.tree === 'H' ? options.head : options.flip, purpose: provenance.purpose, provenance,
        childMs: options.childMs ?? plan.budgets.childMs[options.suite]};
      const inputFile = path.join(dir, 'input.json');
      writeOnce(inputFile, input);
      const receipt = await supervise(input, inputFile);
      writeOnce(path.join(dir, 'exit.json'), receipt);
      const result = consumeAttempt(input);
      attempts.push(result);
      if (!unchanged() || !result.retryable) break;
    }
    if (drift) break;
  }
  writeOnce(path.join(root, 'attempts.json'), attempts.map(({data, ...a}) => a));
  let results;
  if (options.suite === 'matrix') results = assessMatrix(plan, attempts);
  else {
    const validCapture = attempts.length === plan[options.suite].length && attempts.every(a => a.valid);
    const rows = attempts.map(a => ({name: a.name, receipt: a.receipt, raw: a.raw, valid: a.valid, pass: a.valid && a.data.pass}));
    let verdict = {pass: rows.every(r => r.pass)};
    if (!drift && validCapture && options.suite === 'server') {
      const adapter = await import(pathToFileURL(options.adapter));
      if (adapter.assessServer) verdict = await adapter.assessServer(attempts.map(a => a.data));
    }
    results = {validCapture, rows, verdict, pass: validCapture && verdict.pass === true};
  }
  if (!drift) unchanged();
  writeOnce(path.join(root, 'results.json'), {runId, fingerprint, suite: options.suite, purpose: provenance.purpose,
    ...results, ...(drift ? {drift, superseded: true, validCapture: false, pass: false} : {})});
  if (drift) return 75;
  return results.pass ? 0 : 1;
}

// A freeze change starts all arms in a fresh Node process (including module caches).
// Old epochs and their exit receipts stay in OUT, including the interrupted arm.
async function main(argv) {
  if (argv[0] === '--child') return worker(argv[1]);
  if (argv[0] === '--epoch') return run(parse(argv.slice(1)));
  let code;
  do {
    const child = spawn(process.execPath, [entry, '--epoch', ...argv], {stdio: 'inherit'});
    code = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('close', status => resolve(status ?? 1));
    });
  } while (code === 75);
  return code;
}

if (process.argv[1] && path.resolve(process.argv[1]) === entry) {
  // Resolve this module before loading an adapter that may import the runner API.
  main(process.argv.slice(2)).then(status => {
    if (status !== undefined) process.exitCode = status;
  }).catch(e => { console.error(e.stack); process.exitCode = 1; });
}
