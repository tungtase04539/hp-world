import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { offGraph, moduleEdges } from '../../tools/qa/i1_offgraph.mjs';
import { pathHas } from './env_gate.mjs';

export const NX21_ISOLATION_VERSION = 1;
const repo = fileURLToPath(new URL('../../', import.meta.url));
const text = value => String(value).replace(/\r\n/g, '\n');
const sha = value => createHash('sha256').update(text(value)).digest('hex');
const portCode = file => file.startsWith('js/jobs4/port/') || file.startsWith('js/shared/v2/jobs/port/');
const check = (ok, code, detail) => assert.ok(ok, `${code}: ${detail}`);
const graphCache = new Map();

// Reuse the production parser for fixture/overlay dependency closure as well as
// the production default-entry graph. No independent import scanner lives here.
export function localModule(from, specifier) {
  if (specifier === 'three') return 'lib/three.module.js';
  if (specifier?.startsWith('three/addons/')) return 'lib/jsm/' + specifier.slice('three/addons/'.length);
  if (!specifier?.startsWith('.') && !specifier?.startsWith('/')) return null;
  const file = path.posix.normalize(specifier.startsWith('/') ? specifier.slice(1) : path.posix.join(path.posix.dirname(from), specifier)).split(/[?#]/)[0];
  return file.startsWith('../') ? null : file;
}

export function sourceClosure(readFile, seeds) {
  const sources = new Map(), pending = [...seeds];
  while (pending.length) {
    const file = pending.pop();
    if (sources.has(file)) continue;
    const source = text(readFile(file));
    sources.set(file, source);
    if (!/\.m?js$/.test(file)) continue;
    for (const edge of moduleEdges(source)) {
      const target = localModule(file, edge.specifier);
      if (target) pending.push(target);
    }
  }
  return sources;
}

function edgeWitness(graph, file) {
  const trail = [file], visited = new Set(trail);
  while (true) {
    const edge = graph.edges.find(e => !e.gated && e.target === trail[0] && !visited.has(e.file));
    if (!edge) break;
    trail.unshift(edge.file); visited.add(edge.file);
  }
  return trail.join(' -> ');
}

/** Current integration boundary, independent of Git and historical snapshots.
 * readFile receives a repo-relative POSIX path and must throw for missing files.
 * Both consumers call this entire check; overlays reach the fresh-process probe.
 */
export async function assertPortIsolation({ root = repo, readFile, consumer = 'direct' } = {}) {
  root = path.resolve(root instanceof URL ? fileURLToPath(root) : root);
  const cache = new Map();
  const read = file => {
    if (!cache.has(file)) cache.set(file, text(readFile ? readFile(file) : fs.readFileSync(path.join(root, file), 'utf8')));
    return cache.get(file);
  };
  // offGraph follows literal inline imports, but does not report opaque inline
  // edges. Parse those script bodies with the SAME production parser and refuse
  // them explicitly; an unknown expression could name any local port module.
  for (const script of read('index.html').matchAll(/<script\b[^>]*type=["']module["'][^>]*>([\s\S]*?)<\/script>/gi))
    for (const edge of moduleEdges(script[1])) if (edge.kind === 'unknown')
      check(false, 'NX21_UNKNOWN_EDGE', `index.html inline -> import(${edge.expression}) @${edge.at}; possible target js/jobs4/port/crane.js`);
  // Reuse a production proof only if EVERY source read by that proof is still
  // identical. Any live/guard edit reparses with offGraph. Never cache unknown
  // edges (whose conservative targets depend on the directory inventory).
  const proofs = graphCache.get(root) ?? [];
  const prior = proofs.find(proof => {
    try { return [...proof.reads].every(([file, source]) => read(file) === source); }
    catch { return false; } // Removed sources must take the missing-edge path.
  });
  const graph = prior ? prior.graph : offGraph(root, { readFile: read });
  // A deterministic failed proof is reusable too: BOTH consumers still assert
  // every offending edge below. Opaque/missing edges depend on files that were
  // not read, so those graphs always run the production checker again.
  if (!prior && !graph.unknown.length && !graph.missing.length)
    graphCache.set(root, [{ graph, reads: new Map(cache) }, ...proofs].slice(0, 4));
  for (const edge of graph.gated) check(edge.ok,
    edge.file === 'js/v2/registry.js' ? 'NX21_REGISTRY_GUARD' : 'NX21_GUARD',
    `${edge.file} -> ${edge.specifier}: ${edge.reason}`);
  for (const edge of graph.unknown) check(false, 'NX21_UNKNOWN_EDGE',
    `${edge.file} -> import(${edge.expression}) @${edge.at}; possible target js/jobs4/port/crane.js`);
  check(!graph.missing.length, 'NX21_MISSING_MODULE', graph.missing.join(', '));
  for (const file of graph.files.filter(portCode)) check(false, 'NX21_OFF_GRAPH', edgeWitness(graph, file));

  const producers = fs.readdirSync(path.join(root, 'js/jobs4/port'), { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.js')).map(entry => 'js/jobs4/port/' + entry.name).sort();
  check(producers.length > 0, 'NX21_PRODUCERS', 'js/jobs4/port has no producer modules');
  // boot.js and registration are instrumented host boundaries in the child;
  // every producer and its ordinary dependencies run their actual source.
  const boundaryRead = file => read(file);
  const seeds = ['js/v2/registry.js', ...producers];
  const pending = [...seeds], seen = new Set();
  const boundaries = new Set(['js/v2/integration/boot.js', 'js/phone/registry.js', 'js/assets.js']);
  while (pending.length) {
    const file = pending.pop();
    if (seen.has(file) || boundaries.has(file)) continue;
    seen.add(file);
    // offGraph already parsed the live vendor graph; the child's native ESM
    // loader follows vendor internals. Only project sources need this closure.
    if (file.startsWith('lib/')) continue;
    for (const edge of moduleEdges(boundaryRead(file))) {
      const target = localModule(file, edge.specifier);
      if (target && /\.m?js$/.test(target)) pending.push(target);
    }
  }
  for (const file of ['content/v2/jobs_port.json', 'content/v2/jobs.json']) read(file);
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'nx21-probe-'));
  try {
    const overlay = path.join(temporary, 'read.json');
    fs.writeFileSync(overlay, JSON.stringify({ root, producers, files: Object.fromEntries(cache) }));
    const env = { ...process.env, NX21_READ_OVERLAY: overlay };
    delete env.NODE_TEST_CONTEXT;
    const run = spawnSync(process.execPath, ['--import', fileURLToPath(new URL('../fixtures/nx21/register.mjs', import.meta.url)),
      fileURLToPath(new URL('../fixtures/nx21/probe.mjs', import.meta.url))], {
      cwd: root, env, encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL', maxBuffer: 2 * 1024 * 1024,
    });
    try { check(run.status === 0 && !run.error, 'NX21_PROBE', `${consumer}: ${run.error?.message ?? ''}\n${run.stdout}${run.stderr}`); }
    catch (error) { error.probeExitCode = run.status; error.probeSignal = run.signal; throw error; }
    const result = JSON.parse(run.stdout.trim());
    check(result.ok === true, 'NX21_PROBE', run.stdout);
    return Object.freeze({ version: NX21_ISOLATION_VERSION, consumer, graphFiles: graph.files.length,
      verifiedGuards: graph.gated.length, unknown: graph.unknown.length, missing: graph.missing.length, probeExitCode: run.status, ...result });
  } finally { fs.rmSync(temporary, { recursive: true, force: true }); }
}

// These are historical evidence, not current implementation pins. They identify
// the G3a delivery audited by G3c (docs/G3c_REPORT.md, 2a0d754a...).
export const HISTORICAL_DORMANT = Object.freeze({
  'js/shared/v2/jobs/port/common.js': 'a715cebee34e9fab7a436b9413f4a3623aa6076290a0b787fb2fc082db8c9c64',
  'js/shared/v2/jobs/port/design.js': 'a7fe5833de85c7223c17a5ecad751f4666fd7ff06667c211bdfed3ff33dd2b21',
  'js/jobs4/port/frame.js': '1bc0c9c46e71cef32536ca86977fc264d3bb20f1a64b3b59b1dddc50cf174cdd',
  'js/jobs4/port/props.js': 'e92fcaf757f054ec6890cb37ebb9f9a8b9cda5d189d99e3e67100d494d23fd17',
  'tools/qa/g3a_shots.mjs': 'b36142e9159fec90b505e1bad6b223a39c1e588224a863b21f6c0f389426c5fb',
  'tools/qa/g3a_stage.html': '7ef2e7a41d08a2f3c791ab5a1871df3e5c8399ad228b559dd7424c6324ccc2c4',
  'tools/v2/gen_g3_design.mjs': 'e439fe7e346b859735151aaf9596631cb48e59be681df8d228f9a5bfd7859445',
  'css/v2/port.css': '52956c05a90c69803289445ef562a3981cf4096b58029b16a6d2b9ca948be2fa',
  'content/v2/jobs_port.json': '153f2d0021df3cefc1435d6caa5e150ffc4bb0b74505e059d9cda17cdd856af5',
});
const ownedDormant = new Set([
  'js/jobs4/port/frame.js', 'js/jobs4/port/props.js', 'js/shared/v2/jobs/port/common.js', 'js/shared/v2/jobs/port/design.js',
  'css/v2/port.css', 'tools/v2/gen_g3_design.mjs', 'tools/qa/g3a_shots.mjs', 'tools/qa/g3a_stage.html',
  'tests/v2/g3a_common.test.mjs', 'tests/v2/g3a_design.test.mjs', 'tests/v2/g3a_frame.test.mjs',
  'tests/v2/g3a_isolation.test.mjs', 'tests/v2/g3a_props.test.mjs', 'tests/v2/g3a_stage.test.mjs',
]);
// Historical whole-executable equality has a declared source boundary, separate
// from the current port graph. Walk only these named source directories, never
// the repository root, assets, ignored dependencies or Git metadata. Source
// exports need no extra inventory file or Git installation.
const historicalDirectories = Object.freeze([
  'js', 'css', 'lib', 'tools', 'tests', 'server', 'phaseD', 'docs', 'qa', 'cam-nang', 'content', 'jobs-out',
]);
const historicalEntries = Object.freeze([
  'download.html', 'glbtest.html', 'index.html', 'netprobe.html', 'privacy.html', 'sw.js', 'terms.html',
]);
const executable = file => /\.(?:m?js|html|css)$/.test(file);

export function historicalExecutableChanges(root, original) {
  const inventory = directory => {
    const files = new Set(historicalEntries.filter(file => fs.existsSync(path.join(directory, file))));
    const walk = relative => {
      const absolute = path.join(directory, relative);
      if (!fs.existsSync(absolute)) return;
      check(fs.lstatSync(absolute).isDirectory(), 'NX21_HISTORY_INPUT', `NX21_HISTORICAL_ROOT: expected source directory ${relative}`);
      for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
        if (entry.name.toLowerCase() === 'node_modules' || entry.name === '.git') continue;
        const file = relative + '/' + entry.name;
        check(!entry.isSymbolicLink(), 'NX21_HISTORY_INPUT', `NX21_HISTORICAL_ROOT: source symlink ${file}`);
        if (entry.isDirectory()) walk(file);
        else if (entry.isFile() && executable(file)) files.add(file);
      }
    };
    historicalDirectories.forEach(walk);
    return files;
  };
  const candidate = inventory(root), historical = inventory(original);
  return [...new Set([...candidate, ...historical])].sort().filter(file => {
    if (!candidate.has(file) || !historical.has(file)) return true;
    return text(fs.readFileSync(path.join(root, file), 'utf8')) !== text(fs.readFileSync(path.join(original, file), 'utf8'));
  });
}

function git(root, args, inputName) {
  const run = spawnSync('git', args, { cwd: root, encoding: 'utf8', timeout: 10000, killSignal: 'SIGKILL', maxBuffer: 8 * 1024 * 1024 });
  check(run.status === 0 && !run.error, 'NX21_HISTORY_INPUT', `${inputName}: ${run.stderr || run.error?.message || args.join(' ')}`);
  return run.stdout;
}

/** Explicit historical audit. Never use envSkip for opt-in: strict mode changes
 * missing-environment skips, not whether history was requested. Bad explicit
 * inputs fail before either audit; a current checkout is not provenance.
 */
export function assertHistoricalPortIsolation({ root = repo, scope, env = process.env } = {}) {
  const hasGit = Object.hasOwn(env, 'HP_G3A_BASE'), hasRoot = Object.hasOwn(env, 'NX21_HISTORICAL_ROOT');
  if (!hasGit && !hasRoot) return null;
  check(!(hasGit && hasRoot), 'NX21_HISTORY_INPUT', 'HP_G3A_BASE conflicts with NX21_HISTORICAL_ROOT');
  root = path.resolve(root instanceof URL ? fileURLToPath(root) : root);
  const inputName = hasGit ? 'HP_G3A_BASE' : 'NX21_HISTORICAL_ROOT';
  const input = hasGit ? env.HP_G3A_BASE : env.NX21_HISTORICAL_ROOT;
  check(typeof input === 'string' && input.trim().length > 0, 'NX21_HISTORY_INPUT', `${inputName}: empty input`);
  let historicalRead, historicalFiles;
  if (hasGit) {
    check(!input.startsWith('-'), 'NX21_HISTORY_INPUT', 'HP_G3A_BASE: expected a Git commit');
    const commit = git(root, ['rev-parse', '--verify', input + '^{commit}'], inputName).trim();
    const head = git(root, ['rev-parse', '--verify', 'HEAD^{commit}'], inputName).trim();
    check(commit !== head, 'NX21_HISTORY_PROVENANCE', 'HP_G3A_BASE resolves to candidate HEAD');
    historicalRead = file => git(root, ['show', commit + ':' + file], inputName);
    historicalFiles = () => git(root, ['diff', '--no-ext-diff', '--no-renames', '--name-only', commit, '--', '*.js', '*.mjs', '*.html', '*.css'], inputName).trim().split('\n').filter(Boolean);
  } else {
    check(pathHas(input) && fs.statSync(input).isDirectory(), 'NX21_HISTORY_INPUT', `${inputName}: missing/not a directory: ${input}`);
    const original = fs.realpathSync(input);
    check(original !== fs.realpathSync(root), 'NX21_HISTORY_PROVENANCE', 'NX21_HISTORICAL_ROOT is the candidate tree');
    historicalRead = file => {
      try { return fs.readFileSync(path.join(original, file), 'utf8'); }
      catch (error) { throw Error(`NX21_HISTORY_INPUT: NX21_HISTORICAL_ROOT: ${file}: ${error.code}`); }
    };
    historicalFiles = () => historicalExecutableChanges(root, original);
  }
  for (const [file, expected] of Object.entries(HISTORICAL_DORMANT))
    check(sha(historicalRead(file)) === expected, 'NX21_HISTORY_PROVENANCE', `${inputName}: delivered G3a/G3c boundary ${file}; expected ${expected}`);
  if (scope === 'g3a') {
    const outside = historicalFiles().filter(file => !ownedDormant.has(file));
    assert.deepEqual(outside, [], `NX21_HISTORY_EXECUTABLES: ${inputName}: changed outside historical dormant allowlist`);
  } else if (scope === 'g3c') {
    for (const [file, expected] of Object.entries(HISTORICAL_DORMANT))
      check(sha(fs.readFileSync(path.join(root, file), 'utf8')) === expected, 'NX21_HISTORY_DORMANT', `${file}: differs from delivered historical G3a bytes (${inputName})`);
  } else throw Error('NX21_HISTORY_SCOPE: expected g3a or g3c');
  return Object.freeze({ inputName, scope, provenance: 'G3a delivery audited by G3c; nine original SHA-256 pins' });
}
