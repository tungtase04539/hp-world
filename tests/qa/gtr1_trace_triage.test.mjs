import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import * as gdd from '../../tools/qa/gdd_trace.mjs';

const treeOf = sources => ({files: Object.fromEntries(Object.entries(sources).map(([file, source]) =>
  [file, {source, blob: `blob-${file}`, bytes: Buffer.byteLength(source)}]))});
const teaWitness = {
  check: 'unlocks.systems.bench_tea',
  producer: {file: 'js/tea.js', pattern: 'export function benchRest'},
  test: {file: 'tests/tea.test.mjs', pattern: 'benchRest'},
  reason: 'Bench recovery exists independently of chapter notices',
};
const teaTree = () => treeOf({
  'content/v2/story/ch1.json': JSON.stringify({unlocks: {systems: ['bench_tea']}}),
  'content/v2/story/unlock_copy.json': JSON.stringify({systems: {bench_tea: {vi: 'Nghỉ ghế', en: 'Bench rest'}}}),
  'js/v2/story_book.js': 'export const notices = chapter => chapter?.unlocks?.systems;',
  'js/tea.js': 'export function benchRest(){}',
  'tests/tea.test.mjs': 'benchRest',
});
const teaCheck = (tree, witnesses = [teaWitness]) => gdd.genericChecks(tree, {witnesses})
  .find(row => row.id === teaWitness.check);
const contextWitness = {
  check: 'ctx.banned',
  producer: {file: 'server/src/gate.js', pattern: "row\\?\\.status === 'active'"},
  test: {file: 'server/test/gate.test.js', pattern: 'rejectInactive'},
  reason: 'Account status supplies the authoritative admission gate',
};
const contextTree = () => treeOf({
  'server/src/game/jobs4/work.js': 'export const allowed = ctx => !ctx.banned;',
  'server/src/gate.js': "export const active = row => row?.status === 'active';",
  'server/test/gate.test.js': 'rejectInactive',
});

test('GTR1 informational unlock with copy and witness is OK', () => {
  const tree = teaTree(), witnesses = [teaWitness];
  const row = gdd.genericChecks(tree, {witnesses}).find(r => r.id === 'unlocks.systems.bench_tea');
  assert.equal(row?.status, 'OK', 'GTR1 informational unlock status ' + row?.status);
  assert.deepEqual(row.matches, [{file: 'js/tea.js', blob: 'blob-js/tea.js', line: 1}]);
  assert.equal(row.reason, 'Witness: ' + teaWitness.reason);
  assert.equal(row.witness.producer.matched, true);
  assert.equal(row.witness.test.matched, true);
});

test('GTR1 informational unlock requires bilingual copy and a non-test reader', () => {
  for (const copy of [null, {}, {systems: {}}, {systems: {bench_tea: {vi: '', en: 'Rest'}}},
    {systems: {bench_tea: {vi: 'Nghỉ', en: '  '}}}, {systems: {bench_tea: {vi: 1, en: 'Rest'}}}]) {
    const tree = teaTree();
    if (copy === null) delete tree.files['content/v2/story/unlock_copy.json'];
    else tree.files['content/v2/story/unlock_copy.json'].source = JSON.stringify(copy);
    const row = teaCheck(tree);
    assert.equal(row.status, 'MISSING_PRODUCER');
    assert.equal(row.reason, 'Informational unlock lacks copy or reader');
    assert.equal(row.witness, undefined);
    assert.deepEqual(row.matches, []);
  }
  const malformed = teaTree();
  malformed.files['content/v2/story/unlock_copy.json'].source = '{';
  assert.equal(teaCheck(malformed).reason, 'Informational unlock lacks copy or reader');
  for (const file of ['tests/reader.test.mjs', 'js/fixtures/reader.js', 'js/mapdata.js']) {
    const tree = teaTree();
    tree.files[file] = tree.files['js/v2/story_book.js'];
    delete tree.files['js/v2/story_book.js'];
    assert.equal(teaCheck(tree).reason, 'Informational unlock lacks copy or reader');
  }
});

test('GTR1 context witness requires matching producer and test references', () => {
  const tree = contextTree(), before = JSON.stringify(tree);
  const row = gdd.genericChecks(tree, {witnesses: [contextWitness]}).find(r => r.id === contextWitness.check);
  assert.equal(row.status, 'OK');
  assert.deepEqual(row.matches, [{file: 'server/src/gate.js', blob: 'blob-server/src/gate.js', line: 1}]);
  assert.equal(row.witness.test.file, contextWitness.test.file);
  assert.equal(JSON.stringify(tree), before);
  for (const part of ['producer', 'test']) {
    for (const missing of ['file', 'pattern']) {
      const candidate = structuredClone(contextWitness), partial = contextTree();
      if (missing === 'file') delete partial.files[candidate[part].file];
      else candidate[part].pattern = 'absentMarker';
      const gap = gdd.genericChecks(partial, {witnesses: [candidate]}).find(r => r.id === candidate.check);
      assert.equal(gap.status, 'MISSING_PRODUCER');
      assert.equal(gap.reason, 'Witness absent: ' + candidate[part].file);
      assert.equal(gap.witness, undefined);
      assert.deepEqual(gap.matches, []);
    }
  }
});

test('GTR1 witness checks add no parse attempts and accept the manifest envelope', () => {
  const tree = teaTree(), parsed = [], released = [], input = JSON.stringify(tree);
  const expected = gdd.genericChecks(tree, {onParse: file => parsed.push(file), onRelease: file => released.push(file)});
  const witnessedParses = [], witnessedReleases = [];
  const actual = gdd.genericChecks(tree, {witnesses: {format: 1, witnesses: [teaWitness], gaps: []},
    onParse: file => witnessedParses.push(file), onRelease: file => witnessedReleases.push(file)});
  assert.equal(expected.find(row => row.id === teaWitness.check).status, 'MISSING_PRODUCER');
  assert.equal(actual.find(row => row.id === teaWitness.check).status, 'OK');
  assert.deepEqual(witnessedParses, parsed);
  assert.deepEqual(witnessedReleases, released);
  assert.equal(JSON.stringify(tree), input);
});

test('GTR1 absent witnesses preserve the original checks and an existing match stays untouched', () => {
  const tree = teaTree();
  assert.deepEqual(gdd.genericChecks(tree), gdd.genericChecks(tree, {}));
  assert.deepEqual(gdd.genericChecks(tree, {witnesses: []}), gdd.genericChecks(tree));
  assert.deepEqual(gdd.genericChecks(tree, {witnesses: {format: 1, witnesses: []}}), gdd.genericChecks(tree));
  tree.files['js/tea.js'].source = 'export const bench_tea = true;';
  const original = gdd.genericChecks(tree);
  assert.deepEqual(gdd.genericChecks(tree, {witnesses: [teaWitness]}), original);
});

test('GTR1 stale witnesses cover absent checks and superseded evidence without throwing', () => {
  assert.equal(typeof gdd.staleWitnesses, 'function');
  const witnesses = [teaWitness, contextWitness, {...teaWitness, check: 'absent.check'}];
  const checks = [{id: teaWitness.check, status: 'OK'}, {id: contextWitness.check, status: 'MISSING_PRODUCER'}];
  const before = JSON.stringify({checks, witnesses});
  assert.deepEqual(gdd.staleWitnesses(checks, witnesses).map(row => row.check), ['absent.check', teaWitness.check]);
  assert.equal(JSON.stringify({checks, witnesses}), before);
  checks[0].witness = {producer: {}, test: {}};
  assert.deepEqual(gdd.staleWitnesses(checks, {witnesses}).map(row => row.check), ['absent.check']);
  for (const value of [undefined, null, {}, 'invalid', [null, {}],
    new Proxy({}, {get() { throw Error('unreadable'); }}),
    [Object.defineProperty({}, 'id', {get() { throw Error('unreadable'); }})]]) {
    assert.doesNotThrow(() => gdd.staleWitnesses(value, value));
  }
  assert.deepEqual(gdd.staleWitnesses(undefined, [teaWitness]), [teaWitness]);
});

test('GTR1 Markdown lists every gap owner, witness match and stale entry', () => {
  assert.equal(typeof gdd.traceMarkdown, 'function');
  const checks = gdd.genericChecks(teaTree(), {witnesses: [teaWitness]});
  const empty = {id: 'unlisted_gap', gdd: '§14', promise: 'Missing feature', status: 'MISSING_PRODUCER',
    consumer: null, producer: null, test: null};
  const report = {sourceSha: null, gdd: null,
    rows: [empty, {...empty, id: 'tested_gap', status: 'NO_TEST'}],
    genericChecks: [...checks, {id: 'ctx.future', kind: 'ctx_writer', status: 'MISSING_PRODUCER', reads: [], matches: [], reason: 'Missing'}],
    gaps: [{id: 'tested_gap', owner: 'NX999', note: 'Test coverage pending'}],
    staleWitnesses: [{...teaWitness, check: 'obsolete.check'}], scan: {files: 0, bytes: 0, skipped: []}};
  const md = gdd.traceMarkdown(report);
  assert.match(md, /## Gap owners/);
  assert.match(md, /\| unlisted_gap \| MISSING_PRODUCER \| UNOWNED \|/);
  assert.match(md, /\| tested_gap \| NO_TEST \| NX999 \|/);
  assert.match(md, /\| ctx\.future \| MISSING_PRODUCER \| UNOWNED \|/);
  assert.match(md, /\| unlocks\.systems\.bench_tea .*js\/tea\.js:1/);
  assert.match(md, /## Stale witnesses/);
  assert.match(md, /obsolete\.check/);
  report.staleWitnesses = [];
  assert.match(gdd.traceMarkdown(report), /## Stale witnesses\n\nnone/);
});

test('GTR1 committed manifest uses portable references and short original notes', () => {
  const url = new URL('../../docs/v2/gdd_trace_witnesses.json', import.meta.url);
  assert.ok(fs.existsSync(url), 'witness manifest required');
  const manifest = JSON.parse(fs.readFileSync(url, 'utf8'));
  assert.deepEqual(Object.keys(manifest).sort(), ['format', 'gaps', 'witnesses']);
  assert.equal(manifest.format, 1);
  assert.ok(Array.isArray(manifest.witnesses));
  assert.ok(Array.isArray(manifest.gaps));
  assert.equal(new Set(manifest.witnesses.map(w => w.check)).size, manifest.witnesses.length);
  assert.equal(new Set(manifest.gaps.map(g => g.id)).size, manifest.gaps.length);
  const short = value => assert.ok(typeof value === 'string' && value.trim() && value.split(/\s+/).length <= 15, value);
  for (const witness of manifest.witnesses) {
    assert.deepEqual(Object.keys(witness).sort(), ['check', 'producer', 'reason', 'test']);
    assert.match(witness.check, /^(ctx|relUnlocks|unlocks\.systems)\.[a-zA-Z0-9_]+$/);
    short(witness.reason);
    for (const ref of [witness.producer, witness.test]) {
      assert.deepEqual(Object.keys(ref).sort(), ['file', 'pattern']);
      assert.ok(ref.file && !path.posix.isAbsolute(ref.file) && !path.win32.isAbsolute(ref.file)
        && !ref.file.includes('\\') && !ref.file.includes('\0')
        && ref.file.split('/').every(part => part && part !== '.' && part !== '..'), ref.file);
      assert.ok(typeof ref.pattern === 'string' && ref.pattern.length > 0);
      assert.doesNotThrow(() => new RegExp(ref.pattern));
    }
    assert.match(witness.producer.file, /^(js\/|server\/src\/)/);
    assert.match(witness.test.file, /^(tests\/|server\/test\/)/);
  }
  for (const gap of manifest.gaps) {
    assert.deepEqual(Object.keys(gap).sort(), ['id', 'note', 'owner']);
    assert.ok(typeof gap.id === 'string' && gap.id.length > 0);
    assert.match(gap.owner, /^(?:NX\d+|SEV[a-d]|UNOWNED)$/);
    short(gap.note);
  }
  const words = text => text.normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const windows = tokens => tokens.slice(0, Math.max(0, tokens.length - 8)).map((_, i) => tokens.slice(i, i + 9).join(' '));
  const strings = value => typeof value === 'string' ? [value]
    : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
  const original = gunzipSync(fs.readFileSync(new URL('../../tests/fixtures/nx20/g5a/GDD.md.gz', import.meta.url)),
    {maxOutputLength: 1024 * 1024}).toString('utf8');
  const forbidden = new Set(windows(words(original)));
  for (const row of [...manifest.witnesses, ...manifest.gaps]) {
    assert.ok(!windows(words(strings(row).join(' '))).some(window => forbidden.has(window)), 'Nine-word GDD overlap');
  }
});
