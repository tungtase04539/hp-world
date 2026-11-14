await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const path = await import('node:path');
const {ROOT, nqPack, workspace, readJson, writeJson} = await import('./helpers.mjs');
const {validate} = await import('../../tools/schoolpack/validate.mjs');
const {createNqUniform} = await import('../../js/nq/role/uniform.js');
const {NQ_LOOK_STORAGE, readSavedNqLook} = await import('../../js/shared/nq_looks.js');

const id = 'thpt_ngo_quyen', packFile = `content/schoolpacks/${id}/pack.json`;
const sharedFile = 'js/shared/nq_looks.js';
const uniformPath = '/legacy/storageKeys/uniform';

test('CIFIX88 the validated schoolpack key round-trips through D1 and D2 storage', t => {
  const key = nqPack().legacy.storageKeys.uniform;
  assert.equal(key, 'hp3d.nq.uniform.v1');
  assert.equal(NQ_LOOK_STORAGE, key);
  const values = new Map([[key, JSON.stringify({on: false})]]), reads = [], writes = [];
  const storage = {
    getItem(k) { reads.push(k); return values.get(k) ?? null; },
    setItem(k, value) { writes.push(k); values.set(k, value); },
  };
  const rig = {gender: 'female', n1SelectedReady: true, n1Loading: false, setCostumeOverride: () => true};
  const control = createNqUniform({rig, storage, getRole: () => 'student',
    getPlayer: () => ({x: 100000, z: 100000, mounted: true}), inSchool: () => false});
  t.after(() => control.dispose());
  assert.equal(control.preference(), false);
  control.setPreference(false);
  assert.deepEqual(JSON.parse(values.get(key)), {on: false});
  control.setLook('hs_bow');
  assert.deepEqual(JSON.parse(values.get(key)), {on: true, look: 'hs_bow'});
  assert.deepEqual(readSavedNqLook(storage), {on: true, look: 'hs_bow'});
  assert.equal(control.isWorn(), true);
  assert.deepEqual(reads, [key, key]);
  assert.deepEqual(writes, [key, key]);
  const result = validate({id});
  assert.deepEqual(result.issues.filter(issue => !issue.warning), [],
    'the canonical storage key used by both live consumers must validate');
});

test('CIFIX88 validator reads the shared key and rejects drift in either source or pack', () => {
  const root = workspace(), full = path.join(root, sharedFile);
  fs.mkdirSync(path.dirname(full), {recursive: true});
  const source = fs.readFileSync(path.join(ROOT, sharedFile), 'utf8');
  fs.writeFileSync(full, source);
  const check = () => validate({root, id}).issues.filter(issue => !issue.warning);
  assert.deepEqual(check(), [], 'a pack workspace with the canonical shared module must validate');
  const expected = [{file: packFile, path: uniformPath, code: 'legacy_drift', warning: false}];
  // The old consumer can still contain the frozen key: it must not mask drift
  // in the shared declaration that the live D1/D2 consumers now use.
  const oldConsumer = path.join(root, 'js/nq/role/uniform.js');
  fs.mkdirSync(path.dirname(oldConsumer), {recursive: true});
  fs.writeFileSync(oldConsumer, "const key = 'hp3d.nq.uniform.v1';\n");
  for (const key of ['hp3d.nq.uniform.v2', 'hp3d.nq.other.v1', '']) {
    fs.writeFileSync(full, source.replace(NQ_LOOK_STORAGE, key));
    assert.deepEqual(check(), expected, `shared key ${JSON.stringify(key)} must be refused`);
  }
  fs.writeFileSync(full, source);
  const pack = readJson(path.join(root, packFile));
  pack.legacy.storageKeys.uniform = 'hp3d.nq.uniform.v2';
  writeJson(path.join(root, packFile), pack);
  assert.deepEqual(check(), expected, 'changing only the pack key must still be refused');
});
