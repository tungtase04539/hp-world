await import('./net/register.mjs');

const {default: test} = await import('node:test');
const assert = await import('node:assert/strict');
const fs = await import('node:fs');
const {createHash} = await import('node:crypto');
const sectors = JSON.parse(fs.readFileSync(new URL('../tools/data/ring/sectors.json', import.meta.url))).sectors;
const own = sectors.filter(s => s.ring === 'B' && s.world !== 'out' && s.rMin > 6000 && s.x >= 0 && s.z >= 0)
  .sort((a, b) => a.z - b.z || a.x - b.x).map(s => s.key);
const indexURL = new URL('../content/cityx/ring_b/se/sector.json', import.meta.url);
const driverURL = new URL('../tools/data/ring_b_se.mjs', import.meta.url);
const driver = await import(driverURL.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === driverURL.href) return {};
  throw error;
});
const readSector = () => {
  try { return JSON.parse(fs.readFileSync(indexURL)); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
};

test('R2d owns all 262 SE ring-B keys', () => {
  const sector = readSector();
  const missing = own.filter(k => !new Set(sector?.ownedKeys ?? []).has(k));
  assert.equal(missing.length, 0, 'R2d missing ' + missing.length + ' of 262 owned keys');
});

test('R2d OWN fingerprint and WORLD membership are frozen', () => {
  assert.equal(own.length, 262);
  assert.equal(new Set(own).size, 262);
  assert.equal(createHash('sha256').update(own.join('\n') + '\n').digest('hex'),
    '84c5978c7e12e0cb36d4532c0ebf7b1221c0be7f9aaea29d7646b0020d59f06a');
  assert.ok(own.every(key => sectors.find(s => s.key === key).world === 'in'));
});

test('R2d OWN is disjoint from every ring-A sector and completes SE ring B', () => {
  const ringA = ['nw', 'ne', 'sw', 'se'].map(q => JSON.parse(fs.readFileSync(
    new URL(`../content/cityx/ring_a/${q}/sector.json`, import.meta.url))));
  const owned = new Set(own);
  for (const sector of ringA) assert.deepEqual(sector.ownedKeys.filter(k => owned.has(k)), []);
  const r1d = ringA[3];
  const border = r1d.ownedKeys.filter(k => r1d.sourceRingByKey[k] === 'B');
  assert.equal(border.length, 13);
  const union = [...own, ...border].sort();
  const all = sectors.filter(s => s.ring === 'B' && s.world !== 'out' && s.x >= 0 && s.z >= 0).map(s => s.key).sort();
  assert.equal(all.length, 275);
  assert.deepEqual(union, all);
});

test('R2d entry point is callable', () => {
  assert.equal(typeof driver.buildRingBSector, 'function');
});

test('R2d rejects changed key fingerprints, foreign keys, duplicates and ordering', () => {
  assert.equal(typeof driver.verifyOwnedKeys, 'function');
  assert.doesNotThrow(() => driver.verifyOwnedKeys(own));
  assert.throws(() => driver.verifyOwnedKeys(own, '0'.repeat(64)), /key-sha drift/);
  for (const changed of [own.slice(1), [...own.slice(1), own[1]],
    ['-1,0', ...own.slice(1)], [...own].reverse()])
    assert.throws(() => driver.verifyOwnedKeys(changed), /key-sha drift/);
});

test('R2d shared CSV decoder rejects malformed geometry rows', async () => {
  const {parseRow} = await import('../tools/data/ring_buildings.mjs');
  const fields = Array(13).fill('');
  fields[0] = 'r2d-invalid-row';
  fields[12] = 'not-a-polygon';
  assert.equal(parseRow(fields), null);
  fields[12] = 'POLYGON ((106.7 20.8, 106.701 20.801))';
  assert.equal(parseRow(fields), null);
});

test('R2d refuses inventory checks and resume without a completed sector', async () => {
  // These paths are never opened: the stopped precondition rejects first.
  for (const option of [{check: 'unused'}, {resume: true}])
    await assert.rejects(driver.buildRingBSector({csv: 'unused', out: 'unused', ...option}),
      /upstream precondition blocked/);
});

test('R2d has no runtime or server import/fetch reference', () => {
  const hits = [];
  for (const folder of ['js', 'server']) {
    const root = new URL(`../${folder}/`, import.meta.url);
    for (const file of fs.readdirSync(root, {recursive: true})) {
      if (!/\.[cm]?js$/.test(file) || file.includes('node_modules')) continue;
      const text = fs.readFileSync(new URL(file, root), 'utf8');
      if (/content\/cityx\/ring_b(?:\/|\b)/.test(text)) hits.push(`${folder}/${file}`);
    }
  }
  assert.deepEqual(hits, []);
});
