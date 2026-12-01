import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {traceRows, genericChecks, scanTree} from '../../tools/qa/gdd_trace.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const fixture = fileURLToPath(new URL('./fixtures/nx182/tree/', import.meta.url));
const tool = path.join(repo, 'tools/qa/gdd_trace.mjs');
const statuses = new Set(['OK', 'MISSING_PRODUCER', 'NO_TEST']);
const blob = source => createHash('sha1').update(`blob ${Buffer.byteLength(source)}\0`).update(source).digest('hex');
const rows = () => JSON.parse(fs.readFileSync(path.join(fixture, 'docs/v2/gdd_trace_rows.json'), 'utf8'));
const put = (root, file, source) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
  fs.writeFileSync(path.join(root, file), source);
};
const temporary = t => {
  const root = fs.mkdtempSync(fileURLToPath(new URL('./fixtures/nx182/tmp-', import.meta.url)));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  return root;
};
const run = (args, options = {}) => spawnSync(process.execPath, [tool, ...args], {
  cwd: repo, encoding: 'utf8', timeout: 60000, maxBuffer: 8 * 1024 * 1024, ...options,
});
const check = (tree, id) => genericChecks(tree).find(row => row.id === id);

test('NX182: ctx.venues needs a real writer, and the pure checks do not mutate input', () => {
  const tree = scanTree(fixture), before = JSON.stringify(tree);
  const gap = check(tree, 'ctx.venues');
  assert.equal(gap.status, 'MISSING_PRODUCER');
  assert.ok(gap.reads.some(ref => ref.file === 'server/src/game/jobs4/port.js'));
  assert.deepEqual(gap.matches, []);
  const source = 'export const makeContext = () => ({venues: ["boc_xep"]});\n';
  const withWriter = structuredClone(tree);
  withWriter.files['server/src/context.js'] = {source, blob: blob(source), bytes: Buffer.byteLength(source)};
  assert.equal(check(withWriter, 'ctx.venues').status, 'OK');
  assert.equal(JSON.stringify(tree), before);
  assert.equal(check(tree, 'ctx.venues').status, 'MISSING_PRODUCER');
});

test('NX182: writer syntax distinguishes object keys, shorthand and assignment from reads', () => {
  for (const source of [
    'export const make = venues => ({venues});',
    'export function make(out) { out.venues = []; }',
    'export const make = () => ({"venues": []});',
  ]) {
    const tree = scanTree(fixture);
    tree.files['js/context.js'] = {source, blob: blob(source)};
    assert.equal(check(tree, 'ctx.venues').status, 'OK', source);
  }
  for (const source of [
    'export const read = ctx => ({venues: ctx.venues});',
    'export const read = ctx => { const {venues} = ctx; return venues; };',
    'export const read = ctx => ctx.venues === true;',
    'export const read = ctx => { ctx.venues = ctx.venues; };',
    'const words = "venues: []"; // out.venues = [];\n',
    'const pattern = /venues:|\\.venues =/;',
  ]) {
    const tree = scanTree(fixture);
    tree.files['js/reads.js'] = {source, blob: blob(source)};
    assert.equal(check(tree, 'ctx.venues').status, 'MISSING_PRODUCER', source);
  }
});

test('NX182: rows distinguish missing producers, missing tests and complete evidence with Git blobs', () => {
  const tree = scanTree(fixture), result = traceRows(rows(), tree);
  assert.equal(result.find(row => row.id === 'venues').status, 'MISSING_PRODUCER');
  assert.equal(result.find(row => row.id === 'no-test').status, 'NO_TEST');
  assert.equal(result.find(row => row.id === 'complete').status, 'OK');
  const complete = result.find(row => row.id === 'complete');
  for (const ref of [complete.consumer, complete.producer, complete.test]) {
    assert.equal(ref.matched, true);
    assert.equal(ref.blob, blob(tree.files[ref.file].source));
    assert.ok(ref.line >= 1);
  }
  const absent = structuredClone(rows().find(row => row.id === 'complete'));
  absent.producer.pattern = 'not_present_anywhere';
  assert.equal(traceRows([absent], tree)[0].status, 'MISSING_PRODUCER');
  absent.producer = {file: 'js/producer.js', pattern: 'produce'};
  absent.test.pattern = 'missing_test_pattern';
  assert.equal(traceRows([absent], tree)[0].status, 'NO_TEST');
  absent.producer.file = 'js/missing.js';
  assert.equal(traceRows([absent], tree)[0].status, 'MISSING_PRODUCER');
});

test('NX182: relUnlocks requires behaviour, including aliases, rather than word mentions or forwarding', () => {
  const tree = scanTree(fixture);
  assert.equal(check(tree, 'relUnlocks.meetings').status, 'MISSING_PRODUCER');
  assert.equal(check(tree, 'relUnlocks.title').status, 'MISSING_PRODUCER');
  assert.equal(check(tree, 'relUnlocks.personalStory').status, 'OK');
  const source = 'import {relUnlocks as flagsFor} from "./shared/v2/npc.js"; export const canMeet = n => flagsFor(n).meetings ? "open" : "closed";';
  tree.files['js/meeting.js'] = {source, blob: blob(source)};
  assert.equal(check(tree, 'relUnlocks.meetings').status, 'OK');
  assert.equal(check(tree, 'relUnlocks.title').status, 'MISSING_PRODUCER');
  const shadowed = 'import {relUnlocks} from "./shared/v2/npc.js"; export function fake(relUnlocks) { return relUnlocks(4).title ? 1 : 0; }';
  tree.files['js/shadow.js'] = {source: shadowed, blob: blob(shadowed)};
  assert.equal(check(tree, 'relUnlocks.title').status, 'MISSING_PRODUCER');
  const npc = tree.files['js/shared/v2/npc.js'];
  npc.source = 'export const relUnlocks = n => { const internal = {notAFlag: true}; return {meetings: n >= 3}; };';
  npc.blob = blob(npc.source);
  assert.deepEqual(genericChecks(tree).filter(row => row.kind === 'relationship_consumer').map(row => row.key), ['meetings']);
});

test('NX182: chapter systems require a source mention outside story content', () => {
  const tree = scanTree(fixture);
  assert.equal(check(tree, 'unlocks.systems.future_goal').status, 'MISSING_PRODUCER');
  const source = 'export const enable = () => "future_goal";';
  tree.files['js/goal.js'] = {source, blob: blob(source)};
  assert.equal(check(tree, 'unlocks.systems.future_goal').status, 'OK');
});

test('NX182: generic checks exclude tests, fixtures, dependencies and named generated source', () => {
  const tree = scanTree(fixture);
  const source = 'export const make = () => ({venues: []});';
  for (const file of ['tests/writer.test.mjs', 'server/src/fixtures/writer.js', 'js/node_modules/writer.js',
    'js/mapdata.js', 'js/buildings_real.js', 'js/herokit_data.js', 'js/nested/test/writer.js']) {
    tree.files[file] = {source, blob: blob(source)};
  }
  assert.equal(check(tree, 'ctx.venues').status, 'MISSING_PRODUCER');
});

test('NX182: scan bounds files, skips symlinks, and never follows an outside directory', t => {
  const root = temporary(t);
  put(root, 'js/large.js', ' '.repeat(1024 * 1024 + 1));
  put(root, 'js/small.js', 'export const small = true;');
  put(root, 'js/mapdata.js', 'export const generated = true;');
  try { fs.symlinkSync(path.join(fixture, 'js'), path.join(root, 'js/link'), 'dir'); }
  catch (error) { if (error.code !== 'EPERM') throw error; }
  const tree = scanTree(root);
  assert.ok(tree.files['js/small.js']);
  assert.equal(tree.files['js/large.js'], undefined);
  assert.equal(tree.files['js/mapdata.js'], undefined);
  assert.ok(tree.skipped.some(row => row.file === 'js/large.js' && row.reason === 'FILE_TOO_LARGE'));
  assert.ok(!Object.keys(tree.files).some(file => file.startsWith('js/link/')));
});

test('NX182: starting roots cannot traverse a symlinked ancestor', t => {
  const root = temporary(t);
  try { fs.symlinkSync(path.join(fixture, 'server'), path.join(root, 'server'), 'dir'); }
  catch (error) { if (error.code === 'EPERM') return t.skip('symlink privilege unavailable'); throw error; }
  const tree = scanTree(root);
  assert.deepEqual(Object.keys(tree.files), []);
  assert.ok(tree.skipped.some(row => row.file === 'server/src' && row.reason === 'SYMLINK_ANCESTOR'));
});

test('NX182: deterministic JSON and Markdown, custom root/rows, and strict exit codes', t => {
  const out = temporary(t), a = path.join(out, 'a.json'), b = path.join(out, 'b.json');
  const md = path.join(out, 'trace.md'), secondMd = path.join(out, 'second.md');
  const first = run(['--root', fixture, '--json', a, '--md', md]);
  const second = run(['--root', fixture, '--rows', 'docs/v2/gdd_trace_rows.json', '--json', b, '--md', secondMd]);
  assert.equal(first.status, 0, first.stderr);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(fs.readFileSync(a, 'utf8'), fs.readFileSync(b, 'utf8'));
  assert.equal(fs.readFileSync(md, 'utf8'), fs.readFileSync(secondMd, 'utf8'));
  const result = JSON.parse(fs.readFileSync(a, 'utf8'));
  assert.deepEqual(result.rows.map(row => row.id), [...result.rows.map(row => row.id)].sort());
  assert.deepEqual(result.genericChecks.map(row => row.id), [...result.genericChecks.map(row => row.id)].sort());
  assert.match(fs.readFileSync(md, 'utf8'), /## Generic checks/);
  assert.equal(run(['--root', fixture, '--strict']).status, 1);
  const empty = temporary(t);
  put(empty, 'rows.json', '[]');
  assert.equal(run(['--root', empty, '--rows', 'rows.json', '--strict']).status, 0);
  assert.equal(run(['--root', empty, '--rows', 'rows.json', '--unknown']).status, 2);
  const tree = scanTree(fixture), reversed = {...tree, files: Object.fromEntries(Object.entries(tree.files).reverse())};
  assert.deepEqual(genericChecks(tree), genericChecks(reversed));
  assert.deepEqual(traceRows(rows(), tree), traceRows(rows().reverse(), reversed));
});

test('NX182: strict fails for an isolated NO_TEST and passes with a matched test', t => {
  const root = temporary(t);
  put(root, 'js/source.js', 'export const produce = () => 1;');
  const row = {id: 'isolated', gdd: '§4', promise: 'Strict test witness',
    consumer: {file: 'js/source.js', symbol: 'produce'},
    producer: {file: 'js/source.js', pattern: 'produce'}, test: null};
  put(root, 'rows.json', JSON.stringify([row]));
  let result = run(['--root', root, '--rows', 'rows.json', '--strict']);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(JSON.parse(result.stdout).rows[0].status, 'NO_TEST');
  row.test = {file: 'tests/witness.mjs', pattern: 'produce'};
  put(root, 'tests/witness.mjs', 'export const produceIsTested = true;');
  put(root, 'rows.json', JSON.stringify([row]));
  result = run(['--root', root, '--rows', 'rows.json', '--strict']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).rows[0].status, 'OK');
});

test('NX182: importing the module performs no I/O, subprocesses, output or argument handling', () => {
  const guard = fileURLToPath(new URL('./fixtures/nx182/import_inert.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [guard, tool], {cwd: repo, encoding: 'utf8', timeout: 20000});
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, '');
});

test('NX182: Provides signatures and row validation are enforced', () => {
  const source = fs.readFileSync(tool, 'utf8');
  for (const pattern of [/export function traceRows\b/, /export function genericChecks\b/, /MISSING_PRODUCER/]) assert.match(source, pattern);
  assert.equal(typeof scanTree, 'function');
  assert.throws(() => traceRows([...rows(), rows()[0]], scanTree(fixture)), /duplicate/i);
  const bad = structuredClone(rows()[0]); bad.producer = {file: '../escape.js', pattern: 'x'};
  assert.throws(() => traceRows([bad], scanTree(fixture)), /path/i);
  bad.producer = {file: 'js/producer.js', pattern: '['};
  assert.throws(() => traceRows([bad], scanTree(fixture)), /pattern/i);
});

test('NX182: real repository run covers every authored row and all generic categories', t => {
  const out = temporary(t), json = path.join(out, 'repo.json'), md = path.join(out, 'repo.md');
  const result = run(['--json', json, '--md', md]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(fs.readFileSync(json, 'utf8'));
  const authored = JSON.parse(fs.readFileSync(path.join(repo, 'docs/v2/gdd_trace_rows.json'), 'utf8'));
  assert.deepEqual(report.rows.map(row => row.id), authored.map(row => row.id).sort());
  assert.ok(authored.length >= 6);
  for (const row of [...report.rows, ...report.genericChecks]) assert.ok(statuses.has(row.status), row.id);
  for (const kind of ['relationship_consumer', 'story_system', 'ctx_writer']) assert.ok(report.genericChecks.some(row => row.kind === kind));
  for (const section of ['§4', '§5', '§9.3', '§11', '§13', '§14']) assert.ok(authored.some(row => row.gdd === section), section);
  assert.match(fs.readFileSync(md, 'utf8'), /## Generic checks/);
  assert.match(fs.readFileSync(path.join(repo, 'docs/v2/GDD_TRACE.md'), 'utf8'), /venues/);
  // Repository gaps can close in later jobs; only fixtures pin missing behaviour.
});
