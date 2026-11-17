await import('../net/register.mjs');
const {test} = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs');
const {createEntryManifestReplay} = await import('../fixtures/entry1or/manifest_replay.mjs');
const {compileRules, selectFiles} = await import('../../tools/build_pages.mjs');

const root = new URL('../../', import.meta.url);
const manifestFile = 'tools/pages_manifest.json';
const manifest = JSON.parse(fs.readFileSync(new URL(manifestFile, root), 'utf8'));
const source = fs.readFileSync(new URL('tests/entry1_release.test.mjs', root), 'utf8');
const checkManifest = createEntryManifestReplay(source);
const replay = (candidate = manifest) => checkManifest(candidate);

test('CIFIX127 ENTRY1OR accepts the approved merged manifest and Pages still ships the sibling copy', () => {
  replay();
  const copy = ['content/shuttle/copy.json', 'content/shuttle/copy_c.json', 'content/match4v4/quick.json'];
  for (const file of copy) assert.ok(fs.existsSync(new URL(file, root)), file);
  const selected = selectFiles([...copy, 'content/unapproved_entry.json'], compileRules(manifest));
  assert.deepEqual(selected.files.slice().sort(), copy.slice().sort());
});

for (const glob of ['content/shuttle/copy.json', 'content/shuttle/copy_c.json', 'content/match4v4/*.json']) {
  test(`CIFIX127 ENTRY1OR rejects missing, duplicate, broadened, changed or moved ${glob}`, () => {
    replay();
    const index = manifest.include.findIndex(row => row.glob === glob);
    assert.ok(index > 0, 'the approved include has its established position');
    const changes = {
      missing: candidate => candidate.include.splice(index, 1),
      duplicate: candidate => candidate.include.splice(index, 0, structuredClone(candidate.include[index])),
      broadened: candidate => { candidate.include[index].glob = glob.replace(/[^/]+$/, '**'); },
      reason: candidate => { candidate.include[index].why += ' unreviewed'; },
      extraField: candidate => { candidate.include[index].unreviewed = true; },
      moved: candidate => candidate.include.unshift(...candidate.include.splice(index, 1)),
    };
    for (const [name, change] of Object.entries(changes)) {
      const candidate = structuredClone(manifest);
      change(candidate);
      assert.notDeepEqual(candidate, manifest, name + ' changes the actual input');
      assert.throws(() => replay(candidate), {code: 'ERR_ASSERTION'}, name);
    }
  });
}

test('CIFIX127 ENTRY1OR retains every other include and manifest policy assertion', () => {
  replay();
  for (const change of [
    candidate => candidate.include.push({glob: 'content/unapproved_entry.json', why: 'unreviewed'}),
    candidate => candidate.include.shift(),
    candidate => { candidate.include[0].why += ' unreviewed'; },
    candidate => candidate.include.reverse(),
    candidate => candidate.deny.push('js/**'),
  ]) {
    const candidate = structuredClone(manifest);
    change(candidate);
    assert.throws(() => replay(candidate), {code: 'ERR_ASSERTION'});
  }
});

test('CIFIX127 ENTRY1OR retains exact auth phrases, path uniqueness, approval and measured bounds', () => {
  replay();
  for (const change of [
    candidate => candidate.authenticationAllowed.push(structuredClone(candidate.authenticationAllowed[0])),
    candidate => { candidate._authenticationAllowedDoc += ' unreviewed'; },
    candidate => { candidate.authenticationAllowed.find(row => row.path === 'js/entry_v2.js').tokens[0].text = 'entry-google'; },
    candidate => { candidate.authenticationAllowed.find(row => row.path === 'js/entry_v2.js').tokens[0].maxHits++; },
    candidate => { candidate.authenticationAllowed.find(row => row.path === 'js/entry_v2.js').tokens[0].maxHits--; },
  ]) {
    const candidate = structuredClone(manifest);
    change(candidate);
    assert.throws(() => replay(candidate), {code: 'ERR_ASSERTION'});
  }
});
