await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const os = await import('node:os');
const path = await import('node:path');
const {spawnSync} = await import('node:child_process');
const {createHash} = await import('node:crypto');
const {fileURLToPath} = await import('node:url');
const {LM, EXTRAS} = await import('../js/mapdata.js');
const {groundHeightNoDeck} = await import('../js/terrain.js');
const root = fileURLToPath(new URL('../', import.meta.url));
const terrainURL = new URL('../js/doson_coast_terrain.js', import.meta.url);
const buildURL = new URL('../tools/doson/coast_build.mjs', import.meta.url);
// A missing feature is red; syntax errors and missing transitive inputs must surface.
const ownedImport = url => import(url.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === url.href) return {};
  throw error;
});
const t = await ownedImport(terrainURL);
const builder = await ownedImport(buildURL);
const read = relative => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const source = read('../docs/v2/design/D9/data/coast.json');
const fixture = name => read('./fixtures/doson_coast/' + name + '.json');
const khu2 = source.beaches.find(b => b.id === 'ds_beach_khu2');
const unit = s => {const n = Math.hypot(s[2], s[3]); return [s[2] / n, s[3] / n];};
const at = (s, offset) => {const n = unit(s); return [s[0] + n[0] * offset, s[1] + n[1] * offset];};
const near = (actual, expected, epsilon = .2) => assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= epsilon, `${actual} ≈ ${expected}`);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const derive = data => builder.buildCoast(data);
const model = data => t.createCoastTerrain(derive(data).shore);
function temporary(context) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doson-coast-'));
  context.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  return dir;
}

test('M2a OSM coastline sits at y +1.0', () => {
  for (const s of khu2.coastline) {
    const h = t.coastHeight?.(s[0], s[1], 0) ?? NaN;
    assert.ok(Math.abs(h - 1) <= .3, 'M2a coastline height ' + h);
  }
});

test('M2a every supplied real OSM sample has a 15–35 m seaward waterline', () => {
  const errors = [];
  for (const b of source.beaches) for (const s of b.coastline) {
    near(t.coastHeight(...s.slice(0, 2), 9), 1, .3);
    const h15 = t.coastHeight(...at(s, 15), 9), h35 = t.coastHeight(...at(s, 35), 9);
    if (!(h15 > 0 && h35 <= 0)) errors.push(`${b.id} ${s.slice(0, 2)}: h15=${h15}, h35=${h35}`);
    if (!t.coastBand(...at(s, 25)).inBand) errors.push(`${b.id} ${s.slice(0, 2)}: 25 m point outside band`);
  }
  assert.deepEqual(errors, [], errors.join('\n'));
});

test('M2a empty khu3_a remains explicit N/A without invented shoreline', () => {
  const row = derive(source).shore.beaches.find(b => b.id === 'ds_beach_khu3_a');
  assert.deepEqual(row.coastline, []);
  assert.equal(row.status, 'no-coastline');
  assert.match(row.reason, /167/);
  assert.deepEqual(row.backLine, []);
  assert.equal(t.coastBand(...source.beaches.find(b => b.id === row.id).centre).inBand, false);
});

test('M2a LM.doson stays inside khu1_a and other landmarks stay unchanged', () => {
  const band = t.coastBand(...LM.doson);
  assert.equal(band.inBand, true);
  assert.equal(band.beachId, 'ds_beach_khu1_a');
  for (const point of [LM.hondau, EXTRAS.baodai]) {
    assert.equal(t.coastBand(...point).inBand, false);
    const base = groundHeightNoDeck(...point);
    near(t.coastHeight(...point, base), base, .01);
  }
});

test('M2a 200 seeded inland points outside the band preserve core heights', () => {
  let seed = 1311, checked = 0;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  for (let i = 0; i < 2000 && checked < 200; i++) {
    const x = 8500 + random() * 3500, z = 15000 + random() * 4800;
    if (t.coastBand(x, z).inBand) continue;
    const base = groundHeightNoDeck(x, z);
    if (base < 1) continue; // Seeded dry inland ground, including the old terrain hills.
    near(t.coastHeight(x, z, base), base, .01); checked++;
  }
  assert.equal(checked, 200);
});

test('M2a profile spots retain promenade, toe, dry sand and offshore heights', () => {
  for (const [profile, widthM, points] of [
    ['bp_seawall_narrow', 10, [[-12, 4], [0, 4], [2.8, 1.6], [10, 1], [114, -2], [394, -5]]],
    ['bp_wide_groynes', 40, [[-10, 4], [0, 4], [2.8, 2], [2.8 + 37.2 * 37.2 / 49.2, 1.4], [40, 1], [168, -2]]],
    ['bp_cove', 20, [[-6, 6], [0, 3.5], [8, 2], [20, 1], [100, -2.5]]],
    ['bp_natural', 36, [[-40, 3], [0, 2.6], [36 * 35 / (35 + .1 / .036), 1.1], [36, 1], [36 + 200 - (35 + .1 / .036), -2.5]]],
  ]) {
    const data = fixture('straight'); Object.assign(data.beaches[0], {profile, widthM});
    const query = model(data);
    for (const [fromBack, height] of points) near(query.coastHeight(100 + fromBack - widthM, 200, 10), height);
  }
  const built = derive(source);
  assert.deepEqual(built.headlands.profile.pts, source.profiles.rocky_headland.pts);
});

test('M2a smooth inland blend and seaward limits return to the supplied base', () => {
  const q = model(fixture('straight'));
  // 40 m dry sand, 10 m promenade, then 25 m blend.
  near(q.coastHeight(25, 200, 12), 12, .00001);
  near(q.coastHeight(25.001, 200, 12), 12, .0001);
  near(q.coastHeight(50, 200, 12), 4, .00001);
  near(q.coastHeight(49.999, 200, 12), 4, .0001);
  const limit = derive(fixture('straight')).shore.beaches[0].offshoreM;
  assert.equal(q.coastBand(100 + limit + .01, 200).inBand, false);
  assert.equal(q.coastHeight(100 + limit + .01, 200, 7), 7);
});

test('M2a pure decorator passes null, yRef, invalid inputs and outside values through', () => {
  const calls = [], wrapped = t.coastGroundAt((...args) => {calls.push(args); return null;});
  assert.equal(wrapped(...LM.doson, 18), null);
  assert.deepEqual(calls, [[...LM.doson, 18]]);
  assert.equal(t.coastHeight(...LM.doson, null), null);
  assert.equal(t.coastHeight(NaN, 0, 7), 7);
  assert.equal(t.coastHeight(0, Infinity, 7), 7);
  assert.equal(t.coastHeight(0, 0, undefined), undefined);
  const q = t.coastGroundAt(groundHeightNoDeck);
  near(q(...LM.doson, 18), t.coastHeight(...LM.doson, groundHeightNoDeck(...LM.doson)), .00001);
});

test('M2a coast water uses sea y 0 and has no water outside its own band', () => {
  const s = khu2.coastline[10];
  assert.equal(t.isCoastWater(...s.slice(0, 2)), false);
  assert.equal(t.isCoastWater(...at(s, 35)), true);
  assert.equal(t.isCoastWater(...LM.hondau), false);
});

test('M2a small real excerpt preserves OSM samples, normals and width', () => {
  const data = fixture('khu2_excerpt'), row = derive(data).shore.beaches[0], q = model(data);
  assert.deepEqual(row.coastline, data.beaches[0].coastline);
  assert.equal(row.widthM, 40); assert.equal(row.blendM, 25);
  for (const s of row.coastline) {
    near(q.coastHeight(...s.slice(0, 2), 20), 1, .3);
    assert.equal(row.backLine[row.coastline.indexOf(s)].length, 2);
  }
});

for (const [name, pattern] of [['bad_width', /widthM/], ['bad_normal', /normal/], ['bad_profile', /profiles.*pts/]]) {
  test('M2a rejects broken fixture ' + name, () => assert.throws(() => derive(fixture(name)), pattern));
}

test('M2a deterministic builder sorts inputs and hashes every payload', context => {
  const out = temporary(context), input = derive(source), reversed = structuredClone(source);
  reversed.beaches.reverse(); reversed.coastWays.reverse();
  assert.deepEqual(derive(reversed), input);
  const cli = (...args) => spawnSync(process.execPath, [fileURLToPath(buildURL), ...args], {cwd: root, encoding: 'utf8', timeout: 120000});
  let run = cli('--out', out); assert.equal(run.status, 0, run.stderr);
  const before = fs.readFileSync(path.join(out, 'manifest.json'));
  const manifest = JSON.parse(before);
  assert.equal(manifest.schema, 'hp.doson.coast-terrain/1');
  for (const f of manifest.files) assert.equal(sha(fs.readFileSync(path.join(out, f.file))), f.sha256, f.file);
  run = cli('--out', out); assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(fs.readFileSync(path.join(out, 'manifest.json')), before);
  run = cli('--out', out, '--check'); assert.equal(run.status, 0, run.stderr);
  fs.appendFileSync(path.join(out, 'shore.json'), ' ');
  run = cli('--out', out, '--check'); assert.notEqual(run.status, 0);
  assert.match(run.stderr, /shore.json/);
});

test('M2a 8 m sea floor contains real distances, profile depths and never goes below -15', async () => {
  const seaFloor = await builder.buildSeaFloor(derive(source).shore);
  assert.equal(seaFloor.stepM, 8);
  assert.ok(seaFloor.cells.length > 0);
  assert.ok(seaFloor.cells.some(c => c[2] > 3000));
  for (const [index, height, distance, beach] of seaFloor.cells) {
    assert.ok([index, height, distance].every(Number.isFinite));
    assert.ok(Number.isInteger(index) && index >= 0 && index < seaFloor.width * seaFloor.height);
    assert.ok(height >= -15 && height < 0);
    assert.ok(source.beaches.some(b => b.id === seaFloor.beachIds[beach]));
  }
});

test('M2a seawall faces have matching collider segments, no parapet in terrain', () => {
  const {shore, walls} = derive(source);
  assert.ok(walls.segments.length > 0);
  for (const b of shore.beaches.filter(b => b.profile === 'bp_seawall_narrow' || b.profile === 'bp_wide_groynes')) {
    const segments = walls.segments.filter(w => w.beachId === b.id);
    assert.ok(segments.length > 0, b.id);
    for (const w of segments) {
      assert.equal(w.collider, true); assert.ok(w.topY - w.bottomY > 1.5);
      assert.equal(w.topY, 4); assert.ok(w.bottomY >= 1.6 && w.bottomY <= 2);
    }
    assert.ok(b.knots.every(p => p[1] <= 4), b.id);
  }
});

test('M2a BFS detects synthetic leaks, holes and an uncovered cliff', async () => {
  const {auditCoast} = await ownedImport(new URL('../tools/doson/coast_bfs.mjs', import.meta.url));
  const config = {bounds: {minX: -3200, maxX: 3200, minZ: -16, maxZ: 16}, step: 8,
    shore: {beaches: [{id: 'fixture', coastline: [[0, 0, 1, 0]], widthM: 40, inlandM: 50}]}, walls: {segments: []}};
  const clean = auditCoast({...config, heightAt: x => x < 0 ? 2 : -2});
  assert.equal(clean.leaks.length, 0); assert.equal(clean.holes.length, 0);
  const leak = auditCoast({...config, heightAt: () => -2});
  assert.ok(leak.leaks.length > 0); assert.ok(leak.seedCount > 0);
  const hole = auditCoast({...config, heightAt: x => x > 3000 ? NaN : x < 0 ? 2 : -2});
  assert.ok(hole.holes.length > 0);
  const cliff = auditCoast({...config, heightAt: x => x < 0 ? 4 : -2});
  assert.ok(cliff.cliffs.length > 0);
});


test('M2a rocky headland preserves the unscaled D9 source profile', () => {
  const data = fixture('straight'); data.beaches[0].profile = 'rocky_headland';
  const built = derive(data), b = built.shore.beaches[0], q = t.createCoastTerrain(built.shore);
  for (const [distance, height] of data.profiles.rocky_headland.pts)
    near(q.coastHeight(100 + distance - b.sourceCoastOffsetM, 200, 10), height, .002);
});

test('M2a a well formed synthetic shore has zero leaks, holes and unguarded steps', async () => {
  const {auditCoast} = await import('../tools/doson/coast_bfs.mjs');
  const built = derive(fixture('straight')), q = t.createCoastTerrain(built.shore);
  const result = auditCoast({bounds: {minX: -3200, maxX: 3600, minZ: 160, maxZ: 240}, step: 8,
    shore: built.shore, walls: built.walls, heightAt: (x, z) => q.coastHeight(x, z, x < 100 ? 2 : -4)});
  assert.ok(result.seedCount > 0);
  assert.deepEqual(result.leaks, []); assert.deepEqual(result.holes, []); assert.deepEqual(result.cliffs, []);
});

test('M2a profile heights are correct at every real seawall sample', async () => {
  const {shoreTable} = await import('../tools/doson/coast_bfs.mjs');
  const rows = shoreTable(derive(source).shore, (x, z) => t.coastHeight(x, z, groundHeightNoDeck(x, z)));
  for (const row of rows.filter(b => b.profile.startsWith('bp_seawall') || b.profile === 'bp_wide_groynes'))
    assert.deepEqual(row.profileFailures, [], row.id);
});
