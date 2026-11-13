import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NX21_ISOLATION_VERSION, assertPortIsolation, historicalExecutableChanges } from '../helpers/nx21_port_isolation.mjs';
import { assertG3aIsolation, auditG3aHistory } from './g3a_isolation.test.mjs';
import { assertG3cIsolation, auditG3cHistory } from './g3c_isolation.test.mjs';
import { sourceExport } from '../fixtures/nx21/source_export.mjs';
import { STRICT } from '../helpers/env_gate.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const consumers = ['tests/v2/g3a_isolation.test.mjs', 'tests/v2/g3c_isolation.test.mjs'];
const cleanEnv = () => {
  const env = { ...process.env };
  delete env.HP_G3A_BASE;
  delete env.NX21_HISTORICAL_ROOT;
  // A nested `node --test` must start a runner, not inherit child-v8 mode.
  delete env.NODE_TEST_CONTEXT;
  return env;
};
const matrix = [];
function record(row) {
  matrix.push(row);
  if (process.env.NX21_MATRIX_OUT) fs.writeFileSync(process.env.NX21_MATRIX_OUT, JSON.stringify(matrix, null, 2) + '\n');
}
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
const replace = (file, from, to) => {
  const source = read(file); assert.ok(source.includes(from), 'mutation anchor missing: ' + file + ' ' + from);
  return source.replace(from, to);
};
const runConsumers = (cwd, env = cleanEnv()) => spawnSync(process.execPath,
  ['--import', './tests/net/register.mjs', '--test', '--test-reporter=tap', '--test-concurrency=1', ...consumers],
  { cwd, env, encoding: 'utf8', timeout: 45000, killSignal: 'SIGKILL', maxBuffer: 2 * 1024 * 1024 });

test('NX21 ordinary G3a/G3c consumers need no historical revision', { timeout: 60000 }, () => {
  const run = runConsumers(root);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /G3a/);
  assert.match(run.stdout, /G3c/);
  assert.match(run.stdout, /# skipped 0/);
  record({ case: 'ordinary-consumers', strict: Number(STRICT), exitCode: run.status, pass: true });
});

test('NX21 shared executable isolation contract is version 1', () => {
  assert.equal(NX21_ISOLATION_VERSION, 1);
  assert.equal(typeof assertPortIsolation, 'function');
});

test('NX21 mutations and positive controls execute through BOTH old consumers', { timeout: 120000 }, async t => {
  const main = 'js/main.js', registry = 'js/v2/registry.js', props = 'js/jobs4/port/props.js', frame = 'js/jobs4/port/frame.js';
  const guard = 'if(registry.enabled()&&contextMissing(gameCtx).length===0&&!ready.has(gameCtx)){';
  const design = JSON.parse(read('content/v2/jobs_port.json')); design.budgets.classes.outdoor.calls.T0 = 0;
  const cases = [
    { id: 'unguarded-transitive', error: /NX21_OFF_GRAPH:.*js\/nx21_edge.js -> js\/jobs4\/port\/crane.js/s,
      overlay: { [main]: read(main) + "\nimport './nx21_edge.js';\n", 'js/nx21_edge.js': "import './jobs4/port/crane.js';\n" } },
    { id: 'unguarded-shared-crane', error: /NX21_OFF_GRAPH:.*js\/main.js -> js\/shared\/v2\/jobs\/port\/crane.js/s,
      overlay: { [main]: read(main) + "\nimport './shared/v2/jobs/port/crane.js';\n" } },
    { id: 'registry-guard-removed', error: /NX21_REGISTRY_GUARD: js\/v2\/registry.js -> .\/integration\/boot.js/,
      overlay: { [registry]: replace(registry, guard, 'if(contextMissing(gameCtx).length===0&&!ready.has(gameCtx)){') } },
    { id: 'registry-flag-defeated', error: /NX21_REGISTRY_OFF/,
      overlay: { [registry]: replace(registry, "return v2Requested(search);", "return v2Requested(search)||true;") } },
    { id: 'eager-registration', error: /NX21_EAGER_IMPORT:[\s\S]*registration.registerPhoneApp[\s\S]*js\/jobs4\/port\/props.js/,
      overlay: { [props]: read(props) + "\nimport {registerPhoneApp} from '../../phone/registry.js';\nregisterPhoneApp({id:'nx21_port',title:'Cảng'});\n" } },
    { id: 'eager-mount', error: /NX21_EAGER_IMPORT:[\s\S]*DOM.create/,
      overlay: { [frame]: read(frame) + '\ncreatePortFrame({...globalThis.__nx21Host,enabled:true});\n' } },
    { id: 'frame-slot', error: /NX21_FRAME_SLOTS:[\s\S]*missing stage/,
      overlay: { [frame]: replace(frame, "make('stage')", "make('invalid-stage')") } },
    { id: 'frame-api-removal', error: /NX21_PRODUCER_IMPORT:[\s\S]*createPortFrame/,
      overlay: { [frame]: replace(frame, 'export const createPortFrame', 'export const removedPortFrame') } },
    { id: 'frame-layout', error: /NX21_FRAME_SLOTS:[\s\S]*frame layout/,
      overlay: { [frame]: replace(frame, "width >= 1000 ? 'pc' : width > height ? 'land' : 'port'", "'invalid-layout'") } },
    { id: 'design-cap', error: /NX21_DESIGN_DATA:[\s\S]*caps\/layouts/,
      overlay: { 'js/shared/v2/jobs/port/design.js': "import {freezeData} from '../../econ.js';\nexport const PORT_DESIGN=freezeData(" + JSON.stringify(design) + ');\n' } },
    { id: 'producer-cap-breach', error: /NX21_CAP_CENSUS/,
      overlay: { [props]: replace(props, "root.name = 'port-common';", "root.name = 'port-common'; root.add(new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial()));") } },
    { id: 'unknown-live-edge', error: /NX21_UNKNOWN_EDGE: js\/main.js/,
      overlay: { [main]: read(main) + "\nvoid import('./jobs4/'+globalThis.nx21Name);\n" } },
    { id: 'unknown-inline-entry-edge', error: /NX21_UNKNOWN_EDGE: index.html inline/,
      overlay: { 'index.html': read('index.html') + '<script type="module">void import("./js/jobs4/"+globalThis.nx21Name);</script>' } },
    { id: 'missing-live-module', error: /NX21_MISSING_MODULE: js\/nx21_missing.js/,
      overlay: { [main]: read(main) + "\nimport './nx21_missing.js';\n" } },
    { id: 'guarded-enabled-only-import', overlay: { 'js/v2/integration/jobs.js': read('js/v2/integration/jobs.js') + "\nimport '../../jobs4/port/crane.js';\n" } },
    { id: 'innocuous-props-implementation', overlay: { [props]: replace(props, 'const finite = Number.isFinite;', 'const finite = value => Number.isFinite(value);') } },
    { id: 'crane-layout-bounds', error: /NX21_CRANE_BOUNDS/,
      overlay: { 'js/jobs4/port/crane_props.js': replace('js/jobs4/port/crane_props.js',
        "const structure=batch([...frame,...moving],gantry,'crane-frame','metal.steel_painted',kind);",
        "const structure=batch([...frame,...moving],gantry,'crane-frame','metal.steel_painted',kind); structure?.geometry.translate(10000,0,0);") } },
    { id: 'CRLF-text', overlay: Object.fromEntries(['index.html', registry, props, frame, 'content/v2/jobs_port.json']
      .map(file => [file, read(file).replace(/\n/g, '\r\n')])) },
  ];
  for (const scenario of cases) for (const [name, consume] of [['G3a', assertG3aIsolation], ['G3c', assertG3cIsolation]]) {
    await t.test(scenario.id + ' / ' + name, { timeout: 20000 }, async () => {
      let failure, result;
      try { result = await consume({ root, readFile: file => Object.hasOwn(scenario.overlay, file) ? scenario.overlay[file] : read(file) }); }
      catch (error) { failure = error; }
      const row = { case: scenario.id, consumer: name, strict: Number(STRICT), exitCode: failure ? 1 : 0, exitCodeKind: 'isolation assertion',
        probeExitCode: failure?.probeExitCode ?? result?.probeExitCode ?? null,
        expectedExitCode: scenario.error ? 1 : 0, contract: failure?.message.match(/NX21_[A-Z_]+/g) ?? [], detail: failure?.message ?? result };
      record(row);
      if (scenario.error) { assert.ok(failure, scenario.id + ' was accepted'); assert.match(failure.message, scenario.error); }
      else { assert.ifError(failure); assert.equal(result.consumer, name); assert.equal(result.importEffects, 0); }
    });
  }
});

test('NX21 source export has no Git, tags, ancestors or git executable', { timeout: 60000 }, () => {
  const exported = sourceExport(root);
  try {
    assert.equal(fs.existsSync(path.join(exported.directory, '.git')), false);
    const env = cleanEnv(); env.PATH = '';
    const run = runConsumers(exported.directory, env);
    assert.equal(run.status, 0, run.stdout + run.stderr); assert.match(run.stdout, /# tests 4/); assert.match(run.stdout, /# skipped 0/);
    record({ case: 'no-git-source-export', strict: Number(STRICT), exitCode: run.status, pass: true, files: exported.files, bytes: exported.bytes });
  } finally { exported.dispose(); }
});

test('NX21 historical opt-in precedes environment gating; bad explicit inputs always throw', () => {
  const missing = path.join(os.tmpdir(), 'nx21-missing-' + process.pid), directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nx21-history-'));
  const cases = [
    { id: 'missing-git-ref', input: { HP_G3A_BASE: 'nx21-revision-that-does-not-exist' }, error: /HP_G3A_BASE/ },
    { id: 'empty-git-ref', input: { HP_G3A_BASE: '' }, error: /HP_G3A_BASE: empty/ },
    { id: 'missing-historical-root', input: { NX21_HISTORICAL_ROOT: missing }, error: /NX21_HISTORICAL_ROOT/ },
    { id: 'bad-historical-root', input: { NX21_HISTORICAL_ROOT: directory }, error: /NX21_HISTORICAL_ROOT/ },
    { id: 'conflicting-history-inputs', input: { HP_G3A_BASE: 'HEAD', NX21_HISTORICAL_ROOT: directory }, error: /HP_G3A_BASE conflicts with NX21_HISTORICAL_ROOT/ },
    // In a source export HEAD itself is unavailable. Both cases must fail with
    // the explicit input name; the source-root self-comparison below needs no Git.
    { id: 'candidate-is-not-history-git', input: { HP_G3A_BASE: 'HEAD' }, error: /HP_G3A_BASE/ },
    { id: 'candidate-is-not-history-root', input: { NX21_HISTORICAL_ROOT: root }, error: /NX21_HISTORICAL_ROOT is the candidate tree/ },
  ];
  try {
    for (const strict of ['0', '1']) for (const [name, audit] of [['G3a', auditG3aHistory], ['G3c', auditG3cHistory]]) {
      assert.equal(audit({ root, env: { HP_TEST_STRICT: strict } }), null, 'unrequested history must not run in strict mode');
      for (const scenario of cases) {
        assert.throws(() => audit({ root, env: { ...scenario.input, HP_TEST_STRICT: strict } }), scenario.error);
        record({ case: scenario.id, consumer: name, strict: Number(strict), exitCode: 1, expectedExitCode: 1, contract: scenario.error.source });
      }
    }
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test('NX21 historical source comparison needs neither Git nor an invented inventory', () => {
  // These are scanner unit fixtures, not a claimed historical G3a snapshot.
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nx21-compare-'));
  const candidate = path.join(directory, 'candidate'), historical = path.join(directory, 'historical');
  const put = (tree, file, source) => {
    fs.mkdirSync(path.dirname(path.join(tree, file)), { recursive: true });
    fs.writeFileSync(path.join(tree, file), source);
  };
  try {
    for (const tree of [candidate, historical]) { put(tree, 'index.html', '<html></html>\n'); put(tree, 'js/main.js', 'export const value=1;\n'); }
    put(candidate, 'js/main.js', 'export const value=1;\r\n');
    put(candidate, 'server/node_modules/ignored/index.js', 'ignored dependency');
    assert.deepEqual(historicalExecutableChanges(candidate, historical), []);
    put(candidate, 'js/main.js', 'export const value=2;\n');
    put(candidate, 'tools/new.mjs', 'export const added=true;\n');
    put(historical, 'css/deleted.css', 'body{}\n');
    assert.deepEqual(historicalExecutableChanges(candidate, historical), ['css/deleted.css', 'js/main.js', 'tools/new.mjs']);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test('NX21 writes its complete executable proof matrix', () => {
  assert.ok(matrix.some(row => row.case === 'no-git-source-export'));
  assert.equal(matrix.filter(row => row.case === 'unguarded-transitive').length, 2);
  if (process.env.NX21_MATRIX_OUT) fs.writeFileSync(process.env.NX21_MATRIX_OUT, JSON.stringify(matrix, null, 2) + '\n');
});
