await import('./net/register.mjs');
const {test} = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const {readFileSync} = await import('node:fs');
const {execFileSync} = await import('node:child_process');
const {createEntryManifestReplay} = await import('./fixtures/entry1or/manifest_replay.mjs');

// Identical test/seam bytes can read the pinned base without changing checkout.
const ref = process.env.REL2FIX1_SOURCE_REF;
const read = file => ref
  ? execFileSync('git', ['show', ref + ':' + file], {encoding: 'utf8', timeout: 30000})
  : readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const source = read('tests/entry1_release.test.mjs');
const manifest = JSON.parse(read('tools/pages_manifest.json'));
const replay = text => createEntryManifestReplay(text, {readFile: read});

test('REL2FIX1 the live authentication oracle survives a display-title change', () => {
  replay(source)(manifest);
  const renamed = source.replace(/test\('[^'\n]+', function entryAuthenticationPolicy/, "test('Renamed release policy', function entryAuthenticationPolicy");
  assert.notEqual(renamed, source, 'rename only the title of the actual oracle');
  replay(renamed)(manifest);
});

test('REL2FIX1 the replay seam refuses a missing or duplicated authentication callback', () => {
  const marker = 'function entryAuthenticationPolicy';
  assert.ok(source.includes(marker));
  assert.throws(() => replay(source.replace(marker, 'function unrelatedPolicy')), {code: 'ERR_ASSERTION'});
  assert.throws(() => replay(source + "\ntest('duplicate', function entryAuthenticationPolicy() {});\n"), {code: 'ERR_ASSERTION'});
});

test('REL2FIX1 net-mode copy keeps its exact row and order alongside the auth policy', () => {
  const check = replay(source);
  check(manifest);
  const index = manifest.include.findIndex(row => row.glob === 'content/shuttle/copy_b.json');
  assert.ok(index > 0);
  for (const mutate of [
    m => m.include.splice(index, 1),
    m => m.include.splice(index, 0, structuredClone(m.include[index])),
    m => { m.include[index].glob = 'content/shuttle/**'; },
    m => { m.include[index].why += ' unreviewed'; },
    m => m.include.unshift(...m.include.splice(index, 1)),
    m => { m.unreviewedPolicy = true; },
    m => { m.authenticationAllowed.find(row => row.path === 'js/entry_v2.js').tokens[0].maxHits++; },
  ]) {
    const candidate = structuredClone(manifest);
    mutate(candidate);
    assert.throws(() => check(candidate), {code: 'ERR_ASSERTION'});
  }
});
