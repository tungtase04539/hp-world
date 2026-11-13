await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {default: fs} = await import('node:fs');
const {createHash} = await import('node:crypto');
const {default: path} = await import('node:path');
const {default: os} = await import('node:os');
const {gunzipSync} = await import('node:zlib');

const root = new URL('../', import.meta.url);
const read = relative => JSON.parse(fs.readFileSync(new URL(relative, root), 'utf8'));
const sectors = read('tools/data/ring/sectors.json').sectors;
const own = sectors.filter(s => s.ring === 'B' && s.world !== 'out' && s.rMin > 6000 && s.x >= 0 && s.z < 0)
  .sort((a, b) => a.z - b.z || a.x - b.x).map(s => s.key);
const sectorPath = new URL('content/cityx/ring_b/ne/sector.json', root);
const sector = fs.existsSync(sectorPath) ? JSON.parse(fs.readFileSync(sectorPath, 'utf8')) : null;

test('R2b owns all 183 NE ring-B keys', () => {
  const missing = own.filter(k => !new Set(sector?.ownedKeys ?? []).has(k));
  assert.equal(missing.length, 0, 'R2b missing ' + missing.length + ' of 183 owned keys');
});

test('R2b ownership is pinned and disjoint from every ring-A owner', () => {
  assert.equal(own.length, 183);
  assert.equal(createHash('sha256').update(own.join('\n') + '\n').digest('hex'),
    'ca5ba2d62cf2ab6841c984e3b6ccc646b1f42149c66623d2fae38cb76fc1ab41');
  const ringADir = new URL('content/cityx/ring_a/', root);
  for (const quadrant of fs.readdirSync(ringADir, {withFileTypes: true}).filter(e => e.isDirectory())) {
    const file = new URL(quadrant.name + '/sector.json', ringADir);
    if (!fs.existsSync(file)) continue;
    const ringA = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.deepEqual(ringA.ownedKeys.filter(k => own.includes(k)), [], quadrant.name + ' overlaps R2b');
  }
  assert.equal(sectors.filter(s => own.includes(s.key) && s.world === 'in').length, 166);
  assert.equal(sectors.filter(s => own.includes(s.key) && s.world === 'partial').length, 17);
  const ringA = read('content/cityx/ring_a/ne/sector.json');
  const border = ringA.ownedKeys.filter(k => ringA.sourceRingByKey[k] === 'B');
  const union = new Set([...own, ...border]);
  assert.equal(union.size, 196);
  assert.deepEqual(sectors.filter(s => s.ring === 'B' && s.world !== 'out' && s.x >= 0 && s.z < 0)
    .map(s => s.key).filter(k => !union.has(k)), []);
});

// TASK 1 requires an upstream reproducer instead of a forked surface generator.
// An empty full square still needs ground. The accepted shared COST path builds
// a valid building document but currently supplies no terrain or road meshes.
test('R2b full-square surface capability is required from owner XB8c1', async t => {
  const {resolveRingRegion} = await import('../tools/gfx/ring_regions.mjs');
  const {measureCell} = await import('../tools/gfx/ring_lib/cell.mjs');
  const {validateCityxGfx, decodeCityxDocument} = await import('../tools/gfx/cityx_schema.mjs');
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'r2b-surface-'));
  t.after(() => fs.rmSync(scratch, {recursive: true, force: true}));
  const key = '0,-15';
  assert.ok(own.includes(key));
  const base = resolveRingRegion({ring: 'B', ringData: new URL('tools/data/ring/', root).pathname});
  const region = {...base, owns([x, z]) { return `${Math.floor(x / 450)},${Math.floor(z / 450)}` === key; },
    ownership() { return 'ring-b'; }};
  assert.equal(region.owns([225, -6525]), true);
  assert.ok(region.roads.length > 0 && region.alleys.length > 0);
  await measureCell({key, rows: [], region, out: scratch, retain: true});
  const manifest = JSON.parse(fs.readFileSync(path.join(scratch, 'manifest.json'), 'utf8'));
  const checked = validateCityxGfx(manifest, {dir: scratch, deep: true});
  assert.deepEqual(checked.errors, []);
  assert.equal(manifest.tiles.length, 1);
  assert.equal(manifest.tiles[0].key, key);
  const doc = decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(path.join(scratch, manifest.tiles[0].file)))));
  assert.ok(doc.meshes.ground,
    'XB8c1 missing full-square ground for owned ring-B cell 0,-15; shared measureCell emitted meshes=' + JSON.stringify(Object.keys(doc.meshes)));
});

test('R2b seam height evidence is required from owner R1b', () => {
  const ringA = read('content/cityx/ring_a/ne/sector.json');
  const seams = read('content/cityx/ring_a/ne/seams.json');
  const ports = seams.ports.filter(p => ringA.ownedKeys.includes(p.fromKey) && own.includes(p.toKey));
  assert.ok(ports.length > 0);
  const missing = ports.filter(p => !(p.point.length === 3 && p.point.every(Number.isFinite)) &&
    !Number.isFinite(p.height) && !Number.isFinite(p.y));
  assert.equal(missing.length, 0,
    'R1b missing recorded seam height for ' + missing.length + '/' + ports.length + ' ports facing R2b; first=' + missing[0]?.id);
});
