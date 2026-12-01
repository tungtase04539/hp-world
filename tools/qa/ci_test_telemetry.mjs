// Artifact inspection only. The launcher has an injected execution port and no transport.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const CI_TEST_TELEMETRY_VERSION = 'ci-test-telemetry/1';
const REPO = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const BOUNDS = Object.freeze({ maxBytes: 64 << 20, maxFileBytes: 8 << 20, maxFiles: 10000,
  maxRecords: 20000, maxLineBytes: 2 << 20, maxDepth: 4 });
const SHA = /^[a-f0-9]{40}$/, IMAGE = /^sha256:[a-f0-9]{64}$/;
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const fail = message => { throw new Error(`CI telemetry: ${message}`); };
const own = (o, k) => Object.hasOwn(o, k);
const object = o => o !== null && typeof o === 'object' && !Array.isArray(o);
const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
const finite = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;

function safeRelative(value) {
  if (typeof value !== 'string' || !value || value.length > 1024 ||
      !/^[A-Za-z0-9_./#-]+$/.test(value) || path.isAbsolute(value) ||
      value.split('/').some(p => !p || p === '.' || p === '..')) fail('unsafe relative path/target');
  return value;
}
function absolute(value) {
  if (typeof value !== 'string' || !value || value.includes('\0')) fail('unsafe path traversal');
  // Canonicalize separators before checking components, but do not resolve away '..'.
  // Artifact/command identities remain POSIX relative paths (safeRelative above).
  const native = path.sep === '\\' ? value.replace(/\\/g, '/') : value;
  if (native.includes('\\') || native.split('/').some(p => p === '..')) fail('unsafe path traversal');
  if (path.sep === '\\' && (/^\/\/[?.](?:\/|$)/.test(native) ||
      /^[A-Za-z]:(?!\/)/.test(native) || native.replace(/^[A-Za-z]:/, '').includes(':') ||
      native.split('/').some(p => p && p !== '.' && /[. ]$/.test(p)))) fail('unsafe Windows path');
  return path.resolve(value);
}
function noLinks(target, missing = false) {
  const parsed = path.parse(target); let at = parsed.root;
  for (const part of target.slice(parsed.root.length).split(path.sep).filter(Boolean)) {
    at = path.join(at, part);
    let st;
    try { st = fs.lstatSync(at); } catch (e) { if (missing && e.code === 'ENOENT') return; throw e; }
    if (st.isSymbolicLink()) fail('links are refused');
  }
}
function boundedRead(target, maxBytes) {
  noLinks(target);
  const fd = fs.openSync(target, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) fail('plain file required');
    if (stat.size > maxBytes) fail('file byte bound exceeded');
    const buf = Buffer.alloc(stat.size + 1); let size = 0, n;
    while ((n = fs.readSync(fd, buf, size, buf.length - size, null)) > 0) {
      size += n; if (size > stat.size) fail('file changed while reading');
    }
    if (size !== stat.size) fail('truncated file while reading');
    return buf.subarray(0, size);
  } finally { fs.closeSync(fd); }
}
function json(text, label) {
  try { return JSON.parse(text); } catch { fail(`malformed or truncated JSON record: ${label}`); }
}
function limitsFor(overrides = {}) {
  if (!object(overrides)) fail('limits must be an object');
  for (const [key, value] of Object.entries(overrides)) {
    if (!own(BOUNDS, key) || !integer(value, 1, BOUNDS[key])) fail('invalid bound override');
  }
  return { ...BOUNDS, ...overrides };
}
function inventory(root, limits) {
  noLinks(root);
  if (!fs.lstatSync(root).isDirectory()) fail('one-run directory required');
  const files = new Map(), excluded = []; let total = 0, visited = 0;
  const walk = (dir, rel = '', depth = 0) => {
    if (depth > limits.maxDepth) fail('directory depth bound exceeded');
    // opendir avoids allocating an unbounded directory listing before checking the limit.
    const handle = fs.opendirSync(dir);
    try {
      let ent;
      while ((ent = handle.readSync())) {
        if (++visited > limits.maxFiles) fail('file count bound exceeded');
        const name = rel ? `${rel}/${ent.name}` : ent.name, target = path.join(dir, ent.name);
        const st = fs.lstatSync(target);
        if (st.isSymbolicLink() || (!st.isDirectory() && !st.isFile())) fail('link/special artifact refused');
        if (ent.name === 'raw.log.gz' || /^(?:rerun|bisect)/i.test(ent.name)) { excluded.push(name); continue; }
        safeRelative(name);
        if (st.isDirectory()) {
          if (!/^(?:j|f)(?:\/|$)/.test(name)) fail('unexpected artifact directory');
          walk(target, name, depth + 1); continue;
        }
        if (!/^(?:summary\.json|plan\.json|results\.ndjson|container\.log|DONE|j\/(?:[\w-]+\/)?\d+\.xml|f\/(?:[\w-]+\/)?\d+\.log)$/.test(name)) fail('unexpected artifact file');
        if (st.size > limits.maxFileBytes || total + st.size > limits.maxBytes) fail('artifact byte bound exceeded');
        const bytes = boundedRead(target, Math.min(limits.maxFileBytes, limits.maxBytes - total));
        total += bytes.length;
        files.set(name, { path: name, sha256: hash(bytes), bytes: bytes.length, text: bytes.toString('utf8') });
      }
    } finally { handle.closeSync(); }
  };
  walk(root);
  return { files, excluded, bytes: total };
}

function refuseAmbientRunner() {
  if (process.argv.some(a => a === '--runner' || a.startsWith('--runner=')) ||
      /(?:^|[\\/])noibo_ci\.mjs$/.test(process.argv[1] || '')) fail('unsafe ambient runner argv');
}
async function trustedHelpers() {
  // The tracked runner dispatches --runner at import time. Check immediately before import,
  // even when its module would already be cached. Never import a live host copy.
  refuseAmbientRunner();
  return import('../../phaseD/noibo_ci.mjs');
}
function identityValue(value, label) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || !/^[A-Za-z0-9._-]{1,80}$/.test(value)) fail(`invalid ${label} identity`);
  return value;
}
function documentIdentity(summary, plan) {
  if (!object(summary) || !object(plan) || !SHA.test(summary.sha) || summary.sha !== plan.sha) fail('conflicting source identity');
  const run = identityValue(summary.runId ?? plan.runId, 'run');
  const attempt = identityValue(summary.attempt ?? plan.attempt, 'attempt');
  if ((summary.runId != null && plan.runId != null && summary.runId !== plan.runId) ||
      (summary.attempt != null && plan.attempt != null && summary.attempt !== plan.attempt)) fail('conflicting run/attempt identity');
  for (const d of [summary, plan]) if (d.sourceSha != null && d.sourceSha !== summary.sha) fail('conflicting source identity');
  return { sourceSha: summary.sha, runId: run, attempt };
}
function checkSource(row, scope) {
  if (!object(row)) fail('invalid identity record');
  for (const field of ['sha', 'sourceSha']) if (row[field] != null && row[field] !== scope.sourceSha) fail('source identity conflict');
  if (row.runId != null && row.runId !== scope.runId) fail('run identity conflict');
}
function trustedEntry(e, buildPlan) {
  safeRelative(e.file);
  const matches = buildPlan([e.file]).filter(p => p.group === e.group && p.id === e.id);
  if (matches.length !== 1 || !integer(e.n, 0, 1000000)) fail('invalid plan identity');
  const p = matches[0];
  if (e.cwd !== p.cwd || e.rel !== p.rel || !same(e.args, p.args) ||
      (e.strict != null && typeof e.strict !== 'boolean')) fail('untrusted plan command/cwd');
  const argv = ['node', ...p.args, '--test', '--test-concurrency=1', p.rel];
  const command = `${p.cwd === '/w' ? '' : `cd ${p.cwd.slice(3)} && `}${e.strict ? 'HP_TEST_STRICT=1 ' : ''}node ${p.args.length ? p.args.join(' ') + ' ' : ''}--test --test-concurrency=1 ${p.rel}`;
  return { id: e.id, cwd: p.cwd, argv, strict: e.strict === true, sha256: hash(JSON.stringify([p.cwd, argv, e.strict === true])), command };
}
function xmlState(text, parseJunit) {
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(text)) fail('XML entity declarations refused');
  // Only XML syntax is checked here; the trusted Node-JUnit parser extracts test fields.
  // An interrupted reporter is an incomplete evidence stream, never a complete record.
  const stack = []; let at = 0;
  const token = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<\/?[A-Za-z_][\w:.-]*(?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*\s*\/?>/g;
  let m;
  while ((m = token.exec(text))) {
    if (text.slice(at, m.index).includes('<')) fail('malformed XML evidence');
    at = token.lastIndex; const t = m[0];
    if (t.startsWith('<?') || t.startsWith('<!')) continue;
    const name = /^<\/?([\w:.-]+)/.exec(t)[1];
    if (t.startsWith('</')) { if (stack.pop() !== name) fail('malformed XML closing identity'); }
    else if (!t.endsWith('/>')) stack.push(name);
  }
  if (text.slice(at).includes('<')) fail('malformed or truncated XML token');
  const parsed = parseJunit(text);
  return { ...parsed, complete: parsed.complete && stack.length === 0 };
}
function memoryMeasure(m) {
  if (!object(m) || !finite(m.value) || !Number.isSafeInteger(m.value)) fail('invalid memory measurement');
  let scope, bytes;
  if (m.source === 'gnu-time-maxrss' && m.unit === 'KiB') { scope = 'child-maximum-rss'; bytes = m.value * 1024; }
  else if (m.source === 'cgroup-memory.peak' && m.unit === 'bytes') {
    if (m.freshContainer !== true) fail('cgroup peak requires a whole fresh container');
    scope = 'whole-fresh-container'; bytes = m.value;
  } else if (m.source === 'process-tree-sample' && m.unit === 'bytes') { scope = 'sampled-process-tree-total'; bytes = m.value; }
  else fail('unknown peak source or raw unit');
  if (!Number.isSafeInteger(bytes)) fail('memory byte bound exceeded');
  return { ...m, bytes, scope };
}
function configFromLog(text, scope) {
  const configs = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith('{')) continue;
    let d; try { d = JSON.parse(line); } catch { continue; }
    if (d.type !== 'container-config') continue;
    checkSource(d, scope);
    if (d.sourceSha !== scope.sourceSha || !integer(d.cpus, 1, 256) ||
        !integer(d.memoryLimitBytes, 1, 2 ** 50) || (d.imageId != null && !IMAGE.test(d.imageId))) fail('invalid exact container configuration');
    configs.push(d);
  }
  if (configs.some(d => !same(d, configs[0]))) fail('conflicting container configuration');
  return configs[0] || null;
}
function resultRecord(r) {
  if (r.code != null && !integer(r.code, 0, 255)) fail('invalid result code');
  if (r.signal != null && (typeof r.signal !== 'string' || !/^SIG[A-Z0-9]+$/.test(r.signal))) fail('invalid result signal');
  if (r.timedOut != null && typeof r.timedOut !== 'boolean') fail('invalid deadline outcome');
  if (r.ms != null && !finite(r.ms)) fail('invalid result duration');
}
const compact = r => Object.fromEntries(['status', 'ms', 'code', 'signal', 'timedOut', 'tests', 'pass', 'fail', 'skipped', 'todo', 'cancelled', 'why', 'failures', 'memory', 'oomKilled'].filter(k => own(r, k)).map(k => [k, r[k]]));

export async function readCiTestTelemetry(options = {}) {
  refuseAmbientRunner();
  const root = absolute(options.artifacts), limits = limitsFor(options.limits);
  const { files, excluded, bytes } = inventory(root, limits);
  const required = name => { if (!files.has(name)) fail(`missing required artifact ${name}`); return files.get(name).text; };
  const summary = json(required('summary.json'), 'summary.json'), plan = json(required('plan.json'), 'plan.json');
  const scope = documentIdentity(summary, plan);
  if (!Array.isArray(plan.entries) || !Array.isArray(summary.entries)) fail('plan/summary entries required');
  let records = plan.entries.length + summary.entries.length;
  if (records > limits.maxRecords) fail('record count bound exceeded');
  const resultText = files.get('results.ndjson')?.text || '';
  if (resultText && !resultText.endsWith('\n')) fail('truncated NDJSON record (missing terminal newline)');
  const results = [];
  for (const line of resultText.split('\n')) {
    if (!line) continue;
    if (Buffer.byteLength(line) > limits.maxLineBytes || ++records > limits.maxRecords) fail('record/line bound exceeded');
    const r = json(line, 'results.ndjson'); resultRecord(r); results.push(r);
  }
  for (const f of files.values()) for (const line of f.text.split('\n')) {
    if (Buffer.byteLength(line) > limits.maxLineBytes) fail('line byte bound exceeded');
  }
  const { buildPlan, parseJunit, parseTap, classifyResourceOutcome } = await trustedHelpers();
  const states = [], byNumber = new Map(), seen = new Set();
  for (const e of plan.entries) {
    checkSource(e, scope);
    const attempt = identityValue(e.attempt ?? scope.attempt, 'attempt');
    if (scope.attempt !== null && attempt !== scope.attempt) fail('plan attempt identity conflict');
    const commandIdentity = trustedEntry(e, buildPlan);
    const identity = JSON.stringify([scope.sourceSha, scope.runId, root, attempt, e.n, e.file, e.group, e.id]);
    if (seen.has(identity)) fail('duplicate plan identity'); seen.add(identity);
    const state = { e, attempt, identity, commandIdentity, summaries: [], results: [] };
    states.push(state);
    const bucket = byNumber.get(e.n) || []; bucket.push(state); byNumber.set(e.n, bucket);
  }
  function join(r, label) {
    checkSource(r, scope);
    if (!integer(r.n, 0, 1000000) || (r.id == null && (r.file == null || r.group == null))) fail(`${label} join identity required`);
    const candidates = (byNumber.get(r.n) || []).filter(s =>
      (r.id == null || r.id === s.e.id) && (r.file == null || r.file === s.e.file) &&
      (r.group == null || r.group === s.e.group) && (r.attempt == null ? s.attempt === scope.attempt : r.attempt === s.attempt));
    if (candidates.length !== 1) fail(`${label} conflicting or ambiguous join identity/attempt`);
    return candidates[0];
  }
  for (const s of summary.entries) {
    resultRecord(s); const state = join(s, 'summary');
    if (s.cmd != null && s.cmd !== state.commandIdentity.command) fail('artifact command differs from trusted plan');
    state.summaries.push(s);
  }
  for (const r of results) join(r, 'result').results.push(r);
  const exactConfig = configFromLog(files.get('container.log')?.text || '', scope);
  if (exactConfig?.imageId && summary.imageId != null && exactConfig.imageId !== summary.imageId) fail('image identity conflict');
  if (summary.conc != null && !integer(summary.conc, 1, 1024)) fail('invalid summary concurrency');
  if (summary.seconds != null && !finite(summary.seconds)) fail('invalid summary seconds');
  if (summary.at != null && (typeof summary.at !== 'string' || !Number.isFinite(Date.parse(summary.at)))) fail('invalid summary run timestamp');
  if (summary.imageId != null && !IMAGE.test(summary.imageId)) fail('invalid summary image identity');
  const artifactList = [...files.values()].sort((a, b) => a.path.localeCompare(b.path)).map(({ text, ...p }) => p);
  const artifactSha256 = hash(JSON.stringify(artifactList));
  const rawOwners = new Map();
  function rawPath(s, kind) {
    const explicit = s.e[kind === 'j' ? 'junit' : 'log'];
    if (explicit != null) {
      safeRelative(explicit);
      if (!new RegExp(`^${kind}/(?:[\\w-]+/)?${s.e.n}\\.${kind === 'j' ? 'xml' : 'log'}$`).test(explicit)) fail('raw evidence identity path conflict');
      return explicit;
    }
    // The historical layout is safe only when n identifies one plan entry in this run.
    return byNumber.get(s.e.n).length === 1 ? `${kind}/${s.e.n}.${kind === 'j' ? 'xml' : 'log'}` : null;
  }
  const rows = states.map(s => {
    const missingEvidence = [], contradictions = [], raw = [], measurements = [];
    const names = ['plan.json', 'summary.json', 'results.ndjson', 'container.log', 'DONE'];
    for (const kind of ['j', 'f']) {
      const name = rawPath(s, kind);
      if (!name) { missingEvidence.push(`${kind}:ambiguous-without-explicit-path`); continue; }
      if (!files.has(name)) { missingEvidence.push(name); continue; }
      if (rawOwners.has(name)) fail('raw evidence shared across join identities'); rawOwners.set(name, s.identity);
      names.push(name); const text = files.get(name).text;
      if (kind === 'j') {
        const parsed = xmlState(text, parseJunit);
        for (const f of parsed.failures) if (f.file && f.file.replace(/^\/w\//, '').replace(/:\d+(?::\d+)?$/, '') !== s.e.file) fail('JUnit file identity conflict');
        raw.push({ path: name, kind: 'junit', ...parsed });
      } else {
        const parsed = parseTap(text); raw.push({ path: name, kind: 'tap', ...parsed });
        for (const m of text.matchAll(/^\s*Maximum resident set size \(kbytes\):\s*(\d+)\s*$/gm)) measurements.push({ ...memoryMeasure({ source: 'gnu-time-maxrss', value: Number(m[1]), unit: 'KiB' }), path: name });
      }
    }
    for (const r of s.results) if (r.memory != null) measurements.push({ ...memoryMeasure(r.memory), path: 'results.ndjson' });
    const summaryRow = s.summaries[0], result = s.results[0];
    if (s.summaries.length > 1) contradictions.push('multiple summary observations for one identity');
    if (s.results.length > 1) contradictions.push('multiple result observations for one identity');
    for (const r of [...s.summaries, ...s.results]) for (const key of ['code', 'signal', 'ms', 'timedOut']) {
      const values = [...s.summaries, ...s.results].filter(o => own(o, key)).map(o => o[key]);
      if (own(r, key) && values.some(v => !same(v, r[key])) && !contradictions.includes(`${key} differs`)) contradictions.push(`${key} differs`);
    }
    const failures = [...s.summaries.flatMap(r => r.failures || []), ...raw.flatMap(r => r.failures)];
    if (!failures.every(object)) fail('invalid failure evidence record');
    const timedOut = [...s.results, ...s.summaries].some(r => r.timedOut === true);
    const oomKilled = s.results.some(r => r.oomKilled === true) || exactConfig?.oomKilled === true;
    let resourceOutcome = classifyResourceOutcome({ result: result ? { ...result, timedOut } : null, failures, container: { oomKilled } });
    if (!resourceOutcome && result?.signal) resourceOutcome = { kind: 'SIGNAL', source: 'outer-signal', confidence: 'confirmed' };
    if (!resourceOutcome && result?.code === 137) resourceOutcome = { kind: 'OOM', source: 'exit-code-137', confidence: 'suspected' };
    const incomplete = !result || !summaryRow || !files.has('DONE') || summary.cancelled === true || summary.complete === false ||
      ['cancelled', 'incomplete', 'running'].includes(summary.status) || raw.some(r => !r.complete && (r.kind === 'junit' || r.tests !== null)) ||
      [...s.summaries, ...raw].some(r => (r.cancelled || 0) > 0) || contradictions.length > 0;
    const rawFail = failures.length > 0 || raw.some(r => (r.fail || 0) > 0);
    if (summaryRow?.status === 'pass' && (result?.code !== 0 || result?.signal || rawFail)) contradictions.push('reported pass contradicts outcome evidence');
    let failureCategory;
    if (timedOut && result) failureCategory = 'deadline';
    else if (resourceOutcome?.kind === 'OOM') failureCategory = resourceOutcome.confidence === 'confirmed' ? 'oom-confirmed' : 'oom-suspected';
    else if (resourceOutcome?.kind === 'SIGNAL') failureCategory = 'signal-kill';
    else if (incomplete || contradictions.length) failureCategory = 'incomplete';
    else if (summaryRow.status === 'skip' || summaryRow.status === 'skipped') failureCategory = 'skipped';
    else if (result.code === 0 && summaryRow.status === 'pass' && !rawFail) failureCategory = 'pass';
    else if (result.code != null && (result.code !== 0 || rawFail || summaryRow.status === 'fail')) failureCategory = 'assertion';
    else failureCategory = 'incomplete';
    const provenance = names.filter(n => files.has(n)).map(n => {
      const { text, ...p } = files.get(n); return p;
    });
    const { command, ...commandIdentity } = s.commandIdentity;
    return { file: s.e.file, sourceSha: scope.sourceSha, runId: scope.runId, attempt: s.attempt, n: s.e.n, group: s.e.group,
      identity: s.identity, status: failureCategory === 'pass' ? 'pass' : failureCategory === 'skipped' ? 'skipped' : failureCategory === 'incomplete' ? 'incomplete' : 'fail',
      failureCategory, durationMs: result?.ms ?? summaryRow?.ms ?? null,
      peakRssBytes: measurements[0]?.bytes ?? null, peakSource: measurements[0]?.source ?? 'UNMEASURED', measurements,
      commandIdentity, artifactSha256: hash(JSON.stringify(provenance)), runConcurrency: summary.conc ?? null,
      runSeconds: summary.seconds ?? null, runAt: summary.at ?? null, imageId: summary.imageId ?? null,
      cpus: exactConfig?.cpus ?? null, memoryLimitBytes: exactConfig?.memoryLimitBytes ?? null,
      timedOut: result ? timedOut : null, signal: result?.signal ?? null, code: result?.code ?? null, resourceOutcome,
      incompleteEvidence: incomplete, contradictions, missingEvidence, provenance,
      observations: { summaries: s.summaries.map(compact), results: s.results.map(compact), raw } };
  });
  const counts = {};
  for (const row of rows) counts[row.failureCategory] = (counts[row.failureCategory] || 0) + 1;
  return { version: CI_TEST_TELEMETRY_VERSION, ...scope, artifactSha256, artifacts: artifactList,
    limits, bytesRead: bytes, excluded, counts, rows, rerunsExecuted: 0 };
}

function exactKeys(o, keys, label) {
  if (!object(o) || Object.keys(o).some(k => !keys.includes(k))) fail(`unexpected ${label} fields`);
}
function validateConfig(c) {
  exactKeys(c, ['imageId', 'cpus', 'memoryLimitBytes'], 'configuration');
  if (!IMAGE.test(c.imageId) || !integer(c.cpus, 1, 256) || !integer(c.memoryLimitBytes, 1, 2 ** 50)) fail('exact image/CPU/memory configuration required');
  return { imageId: c.imageId, cpus: c.cpus, memoryLimitBytes: c.memoryLimitBytes };
}
function git(repo, args) {
  return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', timeout: 20000, maxBuffer: 16 << 20, windowsHide: true });
}
export async function validateTargetedReruns(manifest, options = {}) {
  refuseAmbientRunner();
  exactKeys(manifest, ['sourceSha', 'config', 'attempts'], 'manifest');
  if (!SHA.test(manifest.sourceSha) || !SHA.test(options.sourceSha) || manifest.sourceSha !== options.sourceSha) fail('wrong pinned full source SHA');
  const config = validateConfig(manifest.config), expected = validateConfig(options.config);
  if (!same(config, expected)) fail('wrong pinned image/CPU/memory configuration');
  if (!Array.isArray(manifest.attempts) || !integer(manifest.attempts.length, 1, 20)) fail('targeted execution budget is 1..20');
  const repo = absolute(options.repo ?? REPO); noLinks(repo);
  if (git(repo, ['rev-parse', `${manifest.sourceSha}^{commit}`]).trim() !== manifest.sourceSha) fail('pinned commit unavailable');
  // The helper used for command validation must be the tracked helper at this pin.
  const pinnedHelper = git(repo, ['show', `${manifest.sourceSha}:phaseD/noibo_ci.mjs`]);
  if (hash(pinnedHelper) !== hash(boundedRead(path.join(REPO, 'phaseD/noibo_ci.mjs'), 1 << 20))) fail('trusted buildPlan differs from pinned source');
  const tracked = new Set();
  for (const row of git(repo, ['ls-tree', '-r', '-z', '--full-tree', manifest.sourceSha]).split('\0')) {
    const m = /^(100644|100755) blob [a-f0-9]{40}\t(.+)$/.exec(row);
    if (m && /\.test\.(?:mjs|cjs|js)$/.test(m[2]) && !/(?:^|\/)(?:node_modules|fixtures)\//.test(m[2])) tracked.add(m[2]);
  }
  const { buildPlan } = await trustedHelpers();
  const seen = new Set(), files = new Set(), attempts = [];
  for (const a of manifest.attempts) {
    exactKeys(a, ['attempt', 'file', 'group', 'deadlineMs', 'cwd', 'argv'], 'attempt');
    const attempt = identityValue(a.attempt, 'attempt');
    if (!attempt || seen.has(attempt)) fail('duplicate or missing attempt identity'); seen.add(attempt);
    safeRelative(a.file);
    if (!tracked.has(a.file)) fail('target must be an exact tracked test file at the pin');
    if (!integer(a.deadlineMs, 1, 1800000)) fail('bounded integer deadline required');
    const p = buildPlan([a.file]).find(p => p.group === a.group);
    if (!p || p.group === 'other' || a.cwd !== p.cwd || !same(a.argv, ['node', ...p.args, '--test', '--test-concurrency=1', p.rel])) fail('untrusted targeted argv/cwd/group or whole-suite command');
    files.add(a.file); attempts.push({ ...a, argv: [...a.argv] });
  }
  if (files.size >= tracked.size) fail('whole-suite plans are refused');
  return { version: CI_TEST_TELEMETRY_VERSION, sourceSha: manifest.sourceSha, config, attempts };
}

function atomicJson(target, value) {
  noLinks(target, true);
  const dir = path.dirname(target), temp = path.join(dir, `.nx153-${crypto.randomUUID()}.tmp`);
  const fd = fs.openSync(temp, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o600);
  try { fs.writeFileSync(fd, JSON.stringify(value, null, 2) + '\n'); fs.fsyncSync(fd); }
  finally { fs.closeSync(fd); }
  try {
    fs.renameSync(temp, target);
    // Node cannot open/fsync a directory on Windows. The file is still flushed
    // before its atomic rename; never suppress a POSIX directory flush failure.
    if (path.sep !== '\\') {
      const directory = fs.openSync(dir, fs.constants.O_RDONLY);
      try { fs.fsyncSync(directory); } finally { fs.closeSync(directory); }
    }
  } finally { fs.rmSync(temp, { force: true }); }
}
function ledgerTransaction(target, plan, change) {
  noLinks(target, true); noLinks(path.dirname(target));
  const lock = `${target}.lock`;
  try { fs.mkdirSync(lock, { mode: 0o700 }); } catch (e) { if (e.code === 'EEXIST') fail('reservation ledger lock busy; stale locks fail closed'); throw e; }
  try {
    let ledger;
    if (fs.existsSync(target)) {
      ledger = json(boundedRead(target, 128 << 10).toString('utf8'), 'reservation ledger');
      if (!object(ledger) || ledger.version !== CI_TEST_TELEMETRY_VERSION || ledger.sourceSha !== plan.sourceSha ||
          !same(ledger.config, plan.config) || !Array.isArray(ledger.reservations) || ledger.reservations.length > 20 ||
          ledger.total !== ledger.reservations.length) fail('invalid ledger/configuration; no credit restored');
      const ids = new Set();
      for (const r of ledger.reservations) {
        if (!object(r) || !identityValue(r.attempt, 'ledger attempt') || ids.has(r.attempt) ||
            !/^[a-f0-9]{64}$/.test(r.requestSha256) || !['reserved', 'completed', 'failed-start'].includes(r.state)) fail('corrupt ledger reservation');
        ids.add(r.attempt);
      }
    } else ledger = { version: CI_TEST_TELEMETRY_VERSION, sourceSha: plan.sourceSha, config: plan.config, total: 0, reservations: [] };
    change(ledger); ledger.total = ledger.reservations.length;
    atomicJson(target, ledger);
  } finally { fs.rmdirSync(lock); }
}

export async function launchTargetedRerun(manifest, options = {}) {
  if (typeof options.exec !== 'function') fail('an injected exec port is required; no default transport');
  const plan = await validateTargetedReruns(manifest, options);
  const job = plan.attempts.find(a => a.attempt === options.attempt);
  if (!job) fail('attempt is not in validated manifest');
  const ledgerPath = absolute(options.ledgerPath);
  const requestSha256 = hash(JSON.stringify([plan.sourceSha, plan.config, job]));
  ledgerTransaction(ledgerPath, plan, ledger => {
    if (ledger.reservations.some(r => r.attempt === job.attempt)) fail('duplicate attempt already reserved; relaunch refused');
    if (ledger.reservations.length >= 20) fail('20 execution budget exhausted before exec');
    ledger.reservations.push({ attempt: job.attempt, requestSha256, state: 'reserved' });
  });
  // The durable reservation is written before yielding to the injected port. A crash,
  // failed start or completion-update failure cannot remove it or recover its credit.
  let outcome;
  try { outcome = await options.exec(structuredClone({ ...job, sourceSha: plan.sourceSha, config: plan.config })); }
  catch (e) {
    ledgerTransaction(ledgerPath, plan, ledger => {
      const reservation = ledger.reservations.find(r => r.attempt === job.attempt && r.requestSha256 === requestSha256);
      if (!reservation) fail('reservation disappeared'); reservation.state = 'failed-start';
    });
    throw e;
  }
  ledgerTransaction(ledgerPath, plan, ledger => {
    const reservation = ledger.reservations.find(r => r.attempt === job.attempt && r.requestSha256 === requestSha256);
    if (!reservation) fail('reservation disappeared'); reservation.state = 'completed';
  });
  return { attempt: job.attempt, reserved: true, outcome };
}

function cliArgs(argv) {
  const values = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!['--artifacts', '--out', '--validate-reruns'].includes(argv[i]) || own(values, argv[i]) ||
        typeof argv[i + 1] !== 'string' || argv[i + 1].startsWith('--')) fail('invalid CLI argv');
    absolute(argv[i + 1]); values[argv[i]] = argv[i + 1];
  }
  const keys = Object.keys(values).sort().join(',');
  if (keys !== '--artifacts,--out' && keys !== '--validate-reruns') fail('CLI requires --artifacts DIR --out DIR, or --validate-reruns FILE');
  return values;
}
async function main(argv) {
  let args;
  // Complete argv validation precedes any artifact IO, Git, or lazy helper import.
  try { args = cliArgs(argv); refuseAmbientRunner(); }
  catch (e) { console.error(e.message); process.exitCode = 2; return; }
  try {
    if (args['--validate-reruns']) {
      const manifest = json(boundedRead(absolute(args['--validate-reruns']), 128 << 10).toString('utf8'), 'rerun manifest');
      const sourceSha = git(REPO, ['rev-parse', 'HEAD']).trim();
      const plan = await validateTargetedReruns(manifest, { repo: REPO, sourceSha, config: manifest.config });
      console.log(JSON.stringify({ ...plan, rerunsExecuted: 0 }, null, 2)); return;
    }
    const input = absolute(args['--artifacts']), out = absolute(args['--out']);
    const contains = (parent, child) => {
      const rel = path.relative(parent, child);
      return !rel || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
    };
    if (contains(input, out) || contains(out, input)) fail('output must be separate from input');
    noLinks(out, true);
    if (fs.existsSync(out) && (!fs.lstatSync(out).isDirectory() || fs.readdirSync(out).length)) fail('owned output directory must be empty');
    const telemetry = await readCiTestTelemetry({ artifacts: input });
    fs.mkdirSync(out, { recursive: true, mode: 0o700 });
    atomicJson(path.join(out, 'telemetry.json'), telemetry);
    console.log(`NX153_TELEMETRY_EVIDENCE: ${JSON.stringify({ sourceSha: telemetry.sourceSha, artifactSha256: telemetry.artifactSha256,
      rows: telemetry.rows.length, counts: telemetry.counts, unmeasured: telemetry.rows.filter(r => r.peakSource === 'UNMEASURED').length, rerunsExecuted: 0 })}`);
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) await main(process.argv.slice(2));
