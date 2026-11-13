// TSPORTFU: stable graph traversal, diagnostic reasons and CLI bytes in disposable repos.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const moduleURL = new URL('../../tools/ci/test_select.mjs', import.meta.url);
const { buildGraph, reach, selectTests, modesOf } = await import(moduleURL.href);
const CLI = fileURLToPath(moduleURL);
const roots = [];
const cacheFile = root => path.join(os.tmpdir(), 'hp_test_select',
  createHash('sha1').update(path.resolve(root).replace(/\\/g, '/').toLowerCase()).digest('hex').slice(0, 16) + '.json');
after(() => {
  for (const root of roots) {
    fs.rmSync(cacheFile(root), { force: true });
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function fixture(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tsportfu-'));
  roots.push(root);
  for (const [file, source] of Object.entries(files)) {
    const dest = path.join(root, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, source);
  }
  return root;
}
function cleanEnv() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  delete env.PW_PATH;
  delete env.CHROME_PATH;
  for (const key of Object.keys(env)) if (key.startsWith('HPW_')) delete env[key];
  return env;
}
function cli(root, sources, noCache = true) {
  const result = spawnSync(process.execPath, [CLI, '--root', root, '--files', sources.join(','), '--json',
    ...(noCache ? ['--no-cache'] : [])], {
    cwd: root, env: cleanEnv(), encoding: 'utf8', windowsHide: true,
    timeout: 60000, killSignal: 'SIGKILL', maxBuffer: 4 << 20,
  });
  assert.equal(result.status, 0, result.error?.message || result.stderr);
  return { stdout: result.stdout, json: JSON.parse(result.stdout) };
}
const selectedFiles = result => result.selected.map(row => row.file);
const touch = (root, file, seconds) => {
  const date = new Date(Date.now() + seconds * 1000);
  fs.utimesSync(path.join(root, file), date, date);
};
function smallFixture() {
  return fixture({
    'js/c.js': 'export const c = 1;\n',
    'js/a.js': "import './c.js';\n",
    'js/b.js': "import './c.js';\n",
    'tests/sub/t.test.mjs': "import '../../js/a.js';\nimport '../../js/b.js';\n",
    'js/p1.js': 'export const p1 = 1;\n',
    'js/p2.js': 'export const p2 = 2;\n',
    'js/p3.js': 'export const p3 = 3;\n',
    'tests/sub/u1.test.mjs': "import '../../js/p1.js';\n",
    'tests/sub/u2.test.mjs': "import '../../js/p2.js';\n",
    'tests/sub/u3.test.mjs': "import '../../js/p3.js';\n",
  });
}
function wideFixture() {
  const files = {
    'js/c.js': 'export const c = 1;\n',
    'tests/sub/diamond_a.test.mjs': "import '../../js/m07.js';\nimport '../../js/m00.js';\nimport '../../js/m11.js';\n",
    'tests/sub/diamond_b.test.mjs': "import '../../js/m19.js';\nimport '../../js/m03.js';\nimport '../../js/m12.js';\n",
    'tests/sub/diamond_c.test.mjs': "import '../../js/m18.js';\nimport '../../js/m05.js';\nimport '../../js/m09.js';\n",
    'tests/sub/scanner.test.mjs': "import fs from 'node:fs';\nfs.readdirSync('js');\n",
    'tools/scan.mjs': "import fs from 'node:fs';\nexport const scan = () => fs.readdirSync('js');\n",
    'tools/launch_scan.mjs': "import { spawnSync } from 'node:child_process';\nspawnSync(process.execPath, ['tools/scan.mjs']);\n",
    'tests/sub/run_scan.test.mjs': "import { spawnSync } from 'node:child_process';\nspawnSync(process.execPath, ['tools/launch_scan.mjs']);\n",
    'tests/sub/import_scan.test.mjs': "import { scan } from '../../tools/scan.mjs';\nexport { scan };\n",
    'tests/sub/repo_scan.test.mjs': "import { spawnSync } from 'node:child_process';\nspawnSync('git', ['ls-files']);\n",
    'tests/sub/m07_m11.test.mjs': 'export {};\n',
  };
  for (let i = 0; i < 20; i++) files[`js/m${String(i).padStart(2, '0')}.js`] = "import './c.js';\n";
  for (let i = 0; i < 16; i++) files[`tests/sub/u${String(i).padStart(2, '0')}.test.mjs`] = 'export {};\n';
  return fixture(files);
}
const WIDE_C = [
  'tests/sub/diamond_a.test.mjs',
  'tests/sub/diamond_b.test.mjs',
  'tests/sub/diamond_c.test.mjs',
  'tests/sub/repo_scan.test.mjs',
  'tests/sub/run_scan.test.mjs',
  'tests/sub/scanner.test.mjs',
];
const WIDE_M07_M11 = [
  'tests/sub/diamond_a.test.mjs',
  'tests/sub/m07_m11.test.mjs',
  'tests/sub/repo_scan.test.mjs',
  'tests/sub/run_scan.test.mjs',
  'tests/sub/scanner.test.mjs',
];

test('TSPORTFU selector reason is independent of read order and cache state', async () => {
  const root = smallFixture();
  const results = [];
  results.push(selectTests(await buildGraph(root, { cache: false }), ['js/c.js']));
  results.push(selectTests(await buildGraph(root, { cache: true }), ['js/c.js']));
  touch(root, 'js/a.js', 10);
  results.push(selectTests(await buildGraph(root, { cache: true }), ['js/c.js']));
  touch(root, 'js/b.js', 20);
  results.push(selectTests(await buildGraph(root, { cache: true }), ['js/c.js']));
  const expected = 'dep: tests/sub/t.test.mjs -> js/a.js -> js/c.js';
  // Only a is reparsed here: legacy inserts the cached b before a, deterministically.
  assert.equal(results[2].selected.find(row => row.file === 'tests/sub/t.test.mjs').reason,
    expected, 'TSPORTFU reason depends on read order');
  for (const result of results) {
    assert.deepEqual(result, results[0], 'TSPORTFU reason depends on read order');
    assert.equal(result.selected[0].reason, expected, 'TSPORTFU reason depends on read order');
    assert.equal(result.full, false);
  }
});

test('TSPORTFU --json is byte-stable for the same input', async () => {
  const root = wideFixture();
  const g = await buildGraph(root, { cache: false });
  assert.ok(g.any.size > 0, 'fixture exercises any edges');
  assert.ok(g.edges.get('tools/scan.mjs').some(edge => edge.k === 'scan'));
  assert.ok(g.edges.get('tools/launch_scan.mjs').some(edge => edge.k === 'run'));
  assert.deepEqual(g.edges.get('tests/sub/diamond_a.test.mjs').filter(edge => edge.k === 'import').map(edge => edge.t),
    ['js/m07.js', 'js/m00.js', 'js/m11.js'], 'per-file import order is preserved');
  const runs = Array.from({ length: 5 }, () => cli(root, ['js/c.js']));
  const withoutGraphMs = stdout => {
    assert.match(stdout, /"graphMs": \d+/);
    return stdout.replace(/"graphMs": \d+/, '"graphMs": 0');
  };
  for (const run of runs) assert.equal(withoutGraphMs(run.stdout), withoutGraphMs(runs[0].stdout));
  const fields = ({ changed, selected, full, total, selectedBeforeFull }) =>
    JSON.stringify({ changed, selected, full, total, selectedBeforeFull });
  assert.equal(runs[0].json.full, false);
  await buildGraph(root, { cache: true });
  for (const [file, seconds] of [['js/m00.js', 10], ['js/m03.js', 20]]) {
    touch(root, file, seconds);
    assert.equal(fields(cli(root, ['js/c.js'], false).json), fields(runs[0].json));
  }
});

test('TSPORTFU sources order does not change reasons', async () => {
  const root = wideFixture();
  const sources = ['js/c.js', 'js/m07.js'];
  const forward = cli(root, sources).json;
  const backward = cli(root, [...sources].reverse()).json;
  assert.deepEqual(forward.selected, backward.selected);
  assert.deepEqual(forward.changed, sources, 'reported changed retains input order');
  assert.deepEqual(backward.changed, [...sources].reverse());
  const g = await buildGraph(root, { cache: false });
  const chain = (via, key) => {
    const result = [];
    while (key != null) { result.push(key); key = via.get(key); }
    return result;
  };
  const a = reach(g, sources), b = reach(g, [...sources].reverse());
  for (const { file } of forward.selected) for (const mode of modesOf(file, g)) {
    const key = mode + file;
    assert.equal(a.has(key), b.has(key));
    if (a.has(key)) assert.deepEqual(chain(a, key), chain(b, key), file);
  }
  assert.deepEqual([...reach(g, [...sources, sources[0]])], [...a], 'duplicate sources are ignored');
  const stems = ['js/m07.js', 'js/m11.js'];
  const s1 = cli(root, stems).json, s2 = cli(root, [...stems].reverse()).json;
  assert.deepEqual(s1.selected, s2.selected);
  assert.equal(s1.selected.find(row => row.file === 'tests/sub/m07_m11.test.mjs').reason,
    "name: 'm07' (js/m07.js)");
  const globals = ['tools/ci/test_select.mjs', 'package.json'];
  assert.equal(selectTests(g, globals).full, selectTests(g, [...globals].reverse()).full);
});

test('TSPORTFU selection set unchanged', async () => {
  const small = await buildGraph(smallFixture(), { cache: false });
  assert.deepEqual(selectedFiles(selectTests(small, ['js/c.js'])), ['tests/sub/t.test.mjs']);
  const root = wideFixture();
  const g = await buildGraph(root, { cache: false });
  for (const [sources, expected] of [
    [['js/c.js'], WIDE_C],
    [['js/c.js', 'js/m07.js'], [
      'tests/sub/diamond_a.test.mjs', 'tests/sub/diamond_b.test.mjs', 'tests/sub/diamond_c.test.mjs',
      'tests/sub/m07_m11.test.mjs', 'tests/sub/repo_scan.test.mjs',
      'tests/sub/run_scan.test.mjs', 'tests/sub/scanner.test.mjs',
    ]],
    [['js/m07.js', 'js/m11.js'], WIDE_M07_M11],
  ]) {
    const result = selectTests(g, sources);
    assert.equal(result.full, false);
    assert.deepEqual(selectedFiles(result), expected);
    assert.deepEqual(selectedFiles(cli(root, sources).json), expected);
  }
});
