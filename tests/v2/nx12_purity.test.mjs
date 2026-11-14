import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const entry = 'js/shared/v2/nx12_entry.js';
const legacy = 'js/legacy/nx12_legacy.js';
const fixture = name => fs.readFileSync(new URL(`./fixtures/nx12/${name}`, import.meta.url), 'utf8');
async function check(files, entries = [entry]) {
  const { checkPurity } = await import('../../tools/v2/purity_check.mjs');
  return checkPurity({ entries, readSource: file => {
    if (!Object.hasOwn(files, file)) throw Object.assign(new Error(`Missing synthetic source ${file}`), { code: 'ENOENT' });
    return files[file];
  } });
}
function rejected(result, rule, file, root = entry) {
  assert.equal(result.ok, false, JSON.stringify(result));
  const hit = result.violations.find(v => v.rule === rule && (!file || v.file === file));
  assert.ok(hit, JSON.stringify(result.violations, null, 2));
  assert.ok(Number.isInteger(hit.line) && hit.line > 0);
  assert.ok(Number.isInteger(hit.column) && hit.column > 0);
  assert.ok(Array.isArray(hit.chain) && hit.chain[0] === root, JSON.stringify(hit));
  return hit;
}
function accepted(result) { assert.deepEqual(result, { ok: true, violations: [] }); }

// Keep checker imports inside their cases: this regression must also run on
// immutable BASE with only this test and its synthetic fixtures overlaid.
test('NX12 base purity regression', () => {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const child = spawnSync(process.execPath, [
    '--test', '--test-reporter=tap', '--test-name-pattern=shared modules stay pure',
    'tests/v2/contracts.test.mjs',
  ], {
    cwd: fileURLToPath(new URL('../../', import.meta.url)), env,
    encoding: 'utf8', timeout: 60_000, maxBuffer: 4 * 1024 * 1024,
  });
  const tap = child.stdout + child.stderr;
  assert.ifError(child.error);
  assert.match(tap, /(?:ok|not ok) \d+ - shared modules stay pure, frozen exports and no live imports/);
  assert.match(tap, /# tests [1-9]\d*/);
  assert.equal(child.status, 0, tap);
  assert.match(tap, /# pass [1-9]\d*/);
});

for (const name of ['local_window.js', 'shadowing.js', 'text_dates.js']) {
  test(`NX12 positive lexical binding: ${name}`, async () => {
    accepted(await check({ [entry]: fixture(name) }));
  });
}

test('NX12 ambient references, aliases and positions', async t => {
  const { negativeCases } = await import('./fixtures/nx12/negative_cases.mjs');
  for (const [name, source, rule] of negativeCases) await t.test(name, async () => {
    rejected(await check({ [entry]: source }), rule, entry);
  });
});

test('NX12 local binding mutation exposes ambient window', async () => {
  const original = fixture('local_window.js');
  accepted(await check({ [entry]: original }));
  const mutated = original.replace('  const window = interval(event);\n', '');
  assert.notEqual(mutated, original);
  const hit = rejected(await check({ [entry]: mutated }), 'ambient-reference', entry);
  assert.equal(hit.line, 3);
  assert.equal(hit.column, 10);
});

test('NX12 pure cycles, duplicate paths, shadowed imports and namespace selection', async () => {
  const a = 'js/legacy/cycle_a.js', b = 'js/legacy/cycle_b.js';
  accepted(await check({
    [entry]: "import {a} from '../../legacy/cycle_a.js'; import {a as again} from '../../legacy/./cycle_a.js'; export const f = () => a(2) + again(1);",
    [a]: fixture('cycle_a.js'), [b]: fixture('cycle_b.js'),
  }, [entry, 'js/shared/v2/./nx12_entry.js', entry]));
  accepted(await check({
    [entry]: "import {data as window} from '../../legacy/nx12_legacy.js'; import * as ns from '../../legacy/./nx12_legacy.js'; export const f = () => [window.value, ns['data']];",
    [legacy]: fixture('legacy.js'),
  }));
  accepted(await check({
    [entry]: "import * as ns from '../../legacy/nx12_legacy.js'; const alias = ns; const {data} = alias; export const value = data;",
    [legacy]: fixture('legacy.js'),
  }));
  accepted(await check({
    [entry]: "import * as ns from '../../legacy/nx12_legacy.js'; const alias = ns; export const value = alias.data;",
    [legacy]: fixture('legacy.js'),
  }));
  const left = 'js/legacy/left.js', right = 'js/legacy/right.js';
  accepted(await check({
    [entry]: "export * as ns from '../../legacy/left.js';",
    [left]: "export * as other from './right.js'; export const n = 1;",
    [right]: "export * as other from './left.js'; export const n = 2;",
  }));
  accepted(await check({
    [entry]: "export {default as value} from '../../legacy/left.js';",
    [left]: "import * as ns from './right.js'; export default ns.default;",
    [right]: "import * as ns from './left.js'; export default ns.default;",
  }));
  accepted(await check({
    [entry]: "export {data} from '../../legacy/data';",
    'js/legacy/data/index.js': 'export const data = 7;',
  }));
});

test('NX12 unused legacy helper is deferred but consumed exports are roots', async t => {
  const source = fixture('legacy.js');
  accepted(await check({ [entry]: "import {data} from '../../legacy/nx12_legacy.js'; export const value = data;", [legacy]: source }));
  accepted(await check({ [entry]: "export {data} from '../../legacy/nx12_legacy.js';", [legacy]: source }));
  const uses = [
    ['imported value', "import {unusedClock} from '../../legacy/nx12_legacy.js'; export const value = unusedClock;"],
    ['unused import in entry', "import {unusedClock} from '../../legacy/nx12_legacy.js'; export const value = 1;"],
    ['called helper', "import {unusedClock} from '../../legacy/nx12_legacy.js'; export const value = unusedClock();"],
    ['re-export helper', "export {unusedClock} from '../../legacy/nx12_legacy.js';"],
    ['re-export all', "export * from '../../legacy/nx12_legacy.js';"],
    ['namespace export', "export * as legacy from '../../legacy/nx12_legacy.js';"],
    ['unknown namespace key', "import * as ns from '../../legacy/nx12_legacy.js'; export const f = key => ns[key];"],
    ['namespace escape', "import * as ns from '../../legacy/nx12_legacy.js'; export const value = ns;"],
    ['namespace alias', "import * as ns from '../../legacy/nx12_legacy.js'; const alias = ns; export const f = key => alias[key];"],
    ['namespace destructuring', "import * as ns from '../../legacy/nx12_legacy.js'; const {unusedClock} = ns; export const value = unusedClock;"],
    ['namespace rest', "import * as ns from '../../legacy/nx12_legacy.js'; const {...rest} = ns; export const value = rest;"],
  ];
  for (const [name, code] of uses) await t.test(name, async () => {
    const hit = rejected(await check({ [entry]: code, [legacy]: source }), 'ambient-clock', legacy);
    assert.ok(hit.chain.some(v => v.includes(`${legacy}::export unusedClock`)), JSON.stringify(hit));
    assert.ok(hit.chain.some(v => v.includes('binding unusedClock')), JSON.stringify(hit));
  });
  await t.test('legacy explicitly made an entry checks all its bodies', async () => {
    rejected(await check({ [entry]: "import {data} from '../../legacy/nx12_legacy.js';", [legacy]: source }, [entry, legacy]), 'ambient-clock', legacy, legacy);
  });
});

test('NX12 eager effects, getters, callbacks, classes and dependency mutation', async t => {
  const entrySource = "import {data} from '../../legacy/nx12_legacy.js'; export const value = data;";
  const cases = [
    ['eager sample', 'export const data = Date.now();'],
    ['eager unused initializer', 'export const data = 1; const unused = Date.now();'],
    ['eager invoked helper', 'export const data = 1; function helper() { return Date.now(); } helper();'],
    ['eager IIFE', 'export const data = 1; (() => Date.now())();'],
    ['eager callback', 'export const data = 1; [1].map(() => Date.now());'],
    ['eager object method', 'export const data = 1; const box = { run() { return Date.now(); } }; box.run();'],
    ['eager getter', 'export const data = 1; const box = { get time() { return Date.now(); } }; box.time;'],
    ['eager static field', 'export const data = 1; class Box { static time = Date.now(); }'],
    ['eager static block', 'export const data = 1; class Box { static { Date.now(); } }'],
    ['eager anonymous constructor', 'export const data = 1; new (class { constructor() { Date.now(); } })();'],
    ['eager anonymous instance field', 'export const data = 1; new (class { stamp = Date.now(); })();'],
    ['eager spread invokes getter', 'export const data = 1; const object = { get stamp() { return Date.now(); } }; const copy = {...object};'],
    ['eager spread invokes iterator', 'export const data = 1; const object = { *[Symbol.iterator]() { yield Date.now(); } }; const copy = [...object];'],
    ['consumed object method', 'export const data = { method() { return Date.now(); } };'],
    ['export mutation', 'export const data = {}; function unused() { data.time = Date.now(); }'],
    ['export alias mutation', 'export const data = {}; const alias = data; function unused() { alias.time = Date.now(); }'],
    ['wrapped alias mutation', 'export const data = {}; const alias = Object.freeze(data); function unused() { alias.time = Date.now(); }'],
    ['nested alias mutation', 'export const data = {nested: {}}; const alias = data.nested; function unused() { alias.time = Date.now(); }'],
    ['mutating array method', 'export const data = []; function unused() { data.push(() => Date.now()); }'],
    ['write depends on local clock value', 'export const data = {}; function unused() { const stamp = Date.now(); data.time = stamp; }'],
    ['write depends on parameter default', 'export const data = {}; function unused(stamp = Date.now()) { data.time = stamp; }'],
    ['write through call parameter', 'export const data = {}; function mutate(target) { target.time = Date.now(); } function unused() { mutate(data); }'],
    ['computed mutating method', 'export const data = {}; function unused(method) { data[method](Date.now()); }'],
    ['computed delete mutation', 'export const data = {}; function unused() { delete data[Date.now()]; }'],
    ['loop target mutation', 'export const data = {}; function unused() { for (data.time of [Date.now()]) {} }'],
  ];
  for (const [name, source] of cases) await t.test(name, async () => {
    rejected(await check({ [entry]: entrySource, [legacy]: source }), 'ambient-clock', legacy);
  });
  await t.test('safe dependency replaced with ambient access', async () => {
    const files = { [entry]: entrySource, [legacy]: 'export const data = 7;' };
    accepted(await check(files));
    files[legacy] = 'export const data = document.title;';
    rejected(await check(files), 'ambient-reference', legacy);
  });
  await t.test('unused function defaults and unused method bodies are deferred', async () => {
    accepted(await check({ [entry]: entrySource, [legacy]: 'export const data = 1; export const unused = Object.freeze((clock = Date.now) => clock()); const other = { run() { return Date.now(); } }; class Box { method() { return Date.now(); } }' }));
  });
});

test('NX12 transitive exports, cycles and imported data writes retain chains', async t => {
  const bridge = 'js/legacy/bridge.js';
  await t.test('safe named re-export through cycle', async () => {
    accepted(await check({ [entry]: "import {data} from '../../legacy/bridge.js'; export const value = data;", [bridge]: "export {data} from './nx12_legacy.js';", [legacy]: "import './bridge.js'; export const data = 7; export const unused = () => Date.now();" }));
  });
  await t.test('transitive local and imported binding dependency', async () => {
    const hit = rejected(await check({
      [entry]: "export {run} from '../../legacy/bridge.js';",
      [bridge]: "import {unusedClock} from './nx12_legacy.js'; const read = unusedClock; export function run() { return read; }",
      [legacy]: fixture('legacy.js'),
    }), 'ambient-clock', legacy);
    assert.ok(hit.chain.some(v => v.includes(bridge)), JSON.stringify(hit));
    assert.ok(hit.chain.some(v => v.includes('binding read')), JSON.stringify(hit));
  });
  await t.test('consumed export mutated through an import alias', async () => {
    rejected(await check({
      [entry]: "export {data} from '../../legacy/bridge.js';",
      [bridge]: "import {data as local} from './nx12_legacy.js'; export {local as data}; function unused() { local.time = Date.now(); }",
      [legacy]: 'export const data = {};',
    }), 'ambient-clock', bridge);
  });
  await t.test('consumed export mutated through a namespace property', async () => {
    rejected(await check({
      [entry]: "export {data} from '../../legacy/bridge.js';",
      [bridge]: "import * as ns from './nx12_legacy.js'; export {data} from './nx12_legacy.js'; function unused() { ns.data.time = Date.now(); }",
      [legacy]: 'export const data = {};',
    }), 'ambient-clock', bridge);
  });
  await t.test('consumed export mutated through destructured namespace alias', async () => {
    rejected(await check({
      [entry]: "export {data} from '../../legacy/bridge.js';",
      [bridge]: "import * as ns from './nx12_legacy.js'; const {data: local} = ns; export {data} from './nx12_legacy.js'; function unused() { local.time = Date.now(); }",
      [legacy]: 'export const data = {};',
    }), 'ambient-clock', bridge);
  });
  await t.test('consumed export mutated through escaped namespace', async () => {
    rejected(await check({
      [entry]: "export {data} from '../../legacy/bridge.js';",
      [bridge]: "import * as ns from './nx12_legacy.js'; export {data} from './nx12_legacy.js'; function mutate(root) { root.data.time = Date.now(); } function unused() { mutate(ns); }",
      [legacy]: 'export const data = {};',
    }), 'ambient-clock', bridge);
  });
  await t.test('default export value is consumed', async () => {
    rejected(await check({ [entry]: "import f from '../../legacy/nx12_legacy.js'; export const value = f;", [legacy]: 'export default () => Date.now();' }), 'ambient-clock', legacy);
  });
  await t.test('literal star export name is distinct from a namespace', async () => {
    rejected(await check({
      [entry]: "import {'*' as clock} from '../../legacy/nx12_legacy.js'; export const value = clock;",
      [legacy]: "const clock = () => Date.now(); export {clock as '*'};",
    }), 'ambient-clock', legacy);
  });
});

test('NX12 static dependency failures never skip modules', async t => {
  const cases = [
    ['node import', "import x from 'node:fs';", {}, 'unsupported-dependency'],
    ['bare import', "import x from 'library';", {}, 'unsupported-dependency'],
    ['URL import', "export * from 'https://invalid.example/code.js';", {}, 'unsupported-dependency'],
    ['outside js', "import '../../../other.js';", {}, 'dependency-boundary'],
    ['query import', "import './other.js?flag=1';", {}, 'unsupported-dependency'],
    ['encoded traversal', "import './%2e%2e/%2e%2e/%2e%2e/outside.js';", {}, 'unsupported-dependency'],
    ['non JS', "import './other.json';", {}, 'unsupported-dependency'],
    ['missing target', "import './missing.js';", {}, 'missing-dependency'],
    ['ambiguous target', "import './choice';", { 'js/shared/v2/choice.js': 'export const n=1;', 'js/shared/v2/choice.mjs': 'export const n=2;' }, 'ambiguous-dependency'],
    ['missing export', "import {absent} from '../../legacy/nx12_legacy.js';", { [legacy]: 'export const data=1;' }, 'missing-export'],
    ['missing re-export', "export {absent} from '../../legacy/nx12_legacy.js';", { [legacy]: 'export const data=1;' }, 'missing-export'],
    ['ambiguous export', "import {data} from '../../legacy/bridge.js';", { 'js/legacy/bridge.js': "export * from './one.js'; export * from './two.js';", 'js/legacy/one.js': 'export const data=1;', 'js/legacy/two.js': 'export const data=2;' }, 'ambiguous-export'],
    ['parse failure in unused dependency', "import '../../legacy/nx12_legacy.js';", { [legacy]: 'export const =;' }, 'parse'],
  ];
  for (const [name, source, deps, rule] of cases) await t.test(name, async () => rejected(await check({ [entry]: source, ...deps }), rule));
  await t.test('read failure is diagnostic', async () => {
    const { checkPurity } = await import('../../tools/v2/purity_check.mjs');
    rejected(checkPurity({ entries: [entry], readSource: () => { throw new Error('synthetic unreadable'); } }), 'read', entry);
  });
});

test('NX12 actual shared v2 tree is checked without source execution', async () => {
  const { checkPurity } = await import('../../tools/v2/purity_check.mjs');
  const root = new URL('../../', import.meta.url), entries = [], read = new Set();
  function scan(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      if (e.isDirectory()) scan(new URL(e.name + '/', dir));
      else if (e.isFile() && /\.(?:js|mjs)$/.test(e.name)) entries.push(fileURLToPath(new URL(e.name, dir)).slice(fileURLToPath(root).length).replace(/\\/g,'/'));
    }
  }
  scan(new URL('js/shared/v2/', root));
  // RGCLEAN3b task 5 requires canonical content JSON and UiText imports.
  // Preserve the checker and every synthetic negative control; allow only the
  // exact import-boundary/conservative registry diagnostics from that required
  // path, accepting their removal as the tree/checker advances.
  // The RGCLEAN3b VM case executes the real graph without ambient services.
  const result=checkPurity({ entries, readSource: file => { read.add(file); return fs.readFileSync(new URL(file, root), 'utf8'); } });
  const entryChain=['js/shared/v2/jobs/service/fish_catch.js','js/shared/v2/jobs/service/fishing.js'];
  const uiChain=[...entryChain,'js/shared/v2/jobs/service/fishing.js::binding SERVICE_CONTENT',
    'js/shared/v2/jobs/service/fishing.js::binding contentTable','js/shared/ui_text.js::export contentTable',
    'js/shared/ui_text.js::binding contentTable','js/shared/ui_text.js::binding freezeNode',
    'js/shared/ui_text.js::binding registered','js/shared/ui_text.js::binding contentText',
    'js/shared/ui_text.js::binding mint','js/shared/ui_text.js::binding uiWrap','js/shared/ui_text.js::binding s',
    'js/shared/ui_text.js::binding textOf','js/shared/ui_text.js::binding s','js/shared/ui_text.js::binding clusters',
    'js/shared/ui_text.js::binding segmenter'];
  const allowedViolations=[
    {file:'js/shared/v2/jobs/service/fishing.js',line:9,column:1,rule:'dependency-boundary',message:'Dependency leaves repository js/: ../../../../../content/v2/jobs_service.json',chain:entryChain},
    ...['Intl','Intl.Segmenter'].map(message=>({file:'js/shared/ui_text.js',line:193,column:21,rule:'ambient-reference',message,chain:uiChain})),
  ];
  const slash=value=>value.replace(/\\/g,'/');
  for(const diagnostic of result.violations){
    const violation={...diagnostic,file:slash(diagnostic.file),message:slash(diagnostic.message),chain:diagnostic.chain.map(slash)};
    const allowed=allowedViolations.find(v=>v.file===violation.file&&v.rule===violation.rule&&v.message===violation.message);
    assert.deepEqual(violation,allowed,'unexpected shared-v2 purity violation');
  }
  assert.equal(result.ok,result.violations.length===0);
  assert.ok(read.has('js/shared/life2.js'));
  assert.ok(read.has('js/hobby/kite_sim.js'));
  assert.ok(entries.every(e => read.has(e)));
});

test('NX12 checker import has no source IO or checked-code execution', () => {
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
  const code = `
    import fs from 'node:fs';
    const {default: vm} = await import('node:vm');
    await import('./tools/gfx/patch_audit.mjs');
    const checker = fs.readFileSync('./tools/v2/purity_check.mjs', 'utf8').replace(
      "'../gfx/patch_audit.mjs'", JSON.stringify(new URL('./tools/gfx/patch_audit.mjs', import.meta.url).href));
    fs.readFileSync = () => { throw new Error('unexpected source IO'); };
    globalThis.fetch = () => { throw new Error('unexpected network'); };
    globalThis.eval = vm.runInNewContext = () => { throw new Error('unexpected eval'); };
    const {checkPurity} = await import('data:text/javascript;base64,' + Buffer.from(checker).toString('base64'));
    const result = checkPurity({entries: ['${entry}'], readSource: () => 'throw new Error("must not execute"); export const n = 1;'});
    if (!result.ok) throw new Error(JSON.stringify(result));
    console.log('NX12 import and lexical-only check ran');
  `;
  const child = spawnSync(process.execPath, ['--input-type=module', '--eval', code], {
    cwd: fileURLToPath(new URL('../../', import.meta.url)), env, encoding: 'utf8', timeout: 15_000,
  });
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stdout + child.stderr);
  assert.match(child.stdout, /NX12 import and lexical-only check ran/);
});
