import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const ownedTests = ['tests/e3c1_pinned.test.mjs', 'tests/e3c1_strips.test.mjs', 'tests/e3c1_contract.test.mjs'];

// Deliberately independent of the new helper/fixtures: overlaying only this
// test on BASE must fail for the old private inputs, not a missing new module.
test('NX13 default regression needs no private mounts', { timeout: 100_000 }, () => {
  const env = { ...process.env };
  delete env.E3C1_ROOT;
  delete env.NODE_TEST_CONTEXT; // A nested --test must actually run its tests.
  const child = spawnSync(process.execPath, [
    '--import', './tests/net/register.mjs', '--test', '--test-concurrency=1',
    '--test-reporter=tap', ...ownedTests,
  ], { cwd: root, env, encoding: 'utf8', timeout: 90_000, killSignal: 'SIGKILL', maxBuffer: 8 * 1024 * 1024 });
  const tap = child.stdout || '', detail = tap + (child.stderr || '');
  assert.ifError(child.error);
  assert.equal(child.signal, null, detail);
  assert.ok(Number(tap.match(/^# tests (\d+)$/m)?.[1]) >= 10, detail);
  for (const name of ['E3c1 explicit shapes sampler', 'E3c1 exact strip', 'E3c1 Provides']) assert.ok(tap.includes(name), detail);
  assert.match(tap, /^# skipped 0$/m);
  assert.match(tap, /^# todo 0$/m);
  assert.equal(child.status, 0, detail);
});

test('NX13 checked-in inputs retain approved LF hashes and provenance', async () => {
  const read = (p) => readFileSync(path.join(root, p), 'utf8').replaceAll('\r\n', '\n');
  const fixture = (p) => read('tests/fixtures/nx13/' + p);
  const hash = (s) => createHash('sha256').update(s, 'utf8').digest('hex');
  const provenance = JSON.parse(fixture('provenance.json'));
  assert.equal(provenance.schema, 'nx13-fixture-provenance/1');
  assert.equal(provenance.manifestSha256, 'e4e09748c1edc8f51be8fec58c901570c17016efca13a5b3971e35ea4d7bf4c9');
  const hashes = {
    'contracts.json': '71a6971af9c1b7630cf96b90ab33f3b06a57c9b89981fcd8759f2448dbcb9e20',
    'slices.json': 'c820459bbb68171b5017fc6f7058560e6fa120e0a8d63f1f9a1474ce22a63203',
  };
  for (const [name, sha] of Object.entries(hashes)) {
    assert.equal(hash(fixture(name)), sha, `approved fixture ${name}`);
    assert.equal(provenance.rawInputFiles.find((f) => f.name === name).sha256, sha);
  }
  const { canonicalLF, e3c1Slice } = await import('./helpers/nx13_e3c1.mjs');
  const saved = JSON.parse(fixture('slices.json'));
  assert.equal(saved.schema, 'nx13-approved-slices/1');
  assert.equal(saved.sourceRevision, '300f0e0f24be64a01473503cf4f086ef0e3829d7');
  assert.equal(saved.slices.length, 4);
  for (const s of saved.slices) {
    assert.equal(hash(canonicalLF(s.text)), s.sha256LF, `approved slice hash ${s.id}`);
    assert.equal(hash(canonicalLF(s.text.replaceAll('\n', '\r\n'))), s.sha256LF, `CRLF slice hash ${s.id}`);
  }
  // The extractor implements start-inclusive/end-exclusive and line-end rules;
  // delimiter-adjacent blank lines are not part of the pinned text.
  assert.equal(e3c1Slice('before\r\nSTART\r\na \r\n\r\nEND\r\n', { start: 'START', end: 'END' }), 'START\na\n');
  assert.equal(e3c1Slice('a\r\nb \r\nc\r\n', { start: 'b ', end: 'line-end' }), 'b\n');
  assert.equal(e3c1Slice('no marker\n', { start: 'START', end: 'END' }), '');
});

test('NX13 default sources use repository inputs without historical commands', () => {
  for (const p of [...ownedTests, 'tests/helpers/nx13_e3c1.mjs']) {
    const source = readFileSync(path.join(root, p), 'utf8');
    assert.doesNotMatch(source, /\/work\/(?:base-ro|attach|evidence)\//, p);
    assert.doesNotMatch(source, /node:child_process|\bexecFile|\bspawnSync|\bgit\s+(?:show|archive|worktree)/, p);
  }
});
