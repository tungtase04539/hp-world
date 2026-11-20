// ROADCLEAR3 A: exact seam-source undo keeps this older road-scope oracle and all its negative controls intact.
import test from 'node:test';
import assert from 'node:assert/strict';
import {runRoadScopeChild} from '../helpers/nx37_road_scope.mjs';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';

const root = fileURLToPath(new URL('../../', import.meta.url));

// The existing consumer owns an explicit runner and awaits its worker teardown.
// Its original assertions and complete three-test inventory remain mandatory.
test('NX37 behavioral: existing E3 capture accepts legitimate current inputs', {timeout: 110_000}, async t => {
  const scratch = fs.mkdtempSync(path.join(process.env.NX79_SESSION || os.tmpdir(), 'nx37-scratch-'));
  const clean = () => fs.rmSync(scratch, {recursive: true, force: true});
  process.once('exit', clean);
  let lifetime;
  try {
    const result = await runRoadScopeChild({signal: t.signal,
      args: [fileURLToPath(new URL('./fixtures/nx79/capture-controller.mjs', import.meta.url)),
        '--import', './tests/net/register.mjs', '--test', '--test-concurrency=1', '--test-reporter=tap',
        'tests/net/traffic_cd12c_mapdata_scope.test.mjs'],
      env: {TMPDIR: scratch, TMP: scratch, TEMP: scratch}, onResult: row => {
        const {stdout, stderr, ...owned} = row;
        lifetime = {...owned, scratch, peakRSSKiB: Math.max(0, ...row.workers.map(worker => worker.peakRSSKiB || 0)) || null};
        t.diagnostic('NX37_CHILD ' + JSON.stringify(lifetime));
      }});
    assert.ifError(result.error);
    assert.equal(result.status, 0, `existing production-capture scope test failed:\n${result.stdout}\n${result.stderr}`);
    assert.match(result.stdout, /# tests 3\b/);
    assert.match(result.stdout, /# skipped 0\b/);
  } catch (error) {
    t.diagnostic('NX37_CHILD_FAILURE ' + JSON.stringify({code: lifetime?.code ?? null, signal: lifetime?.signal ?? null,
      peakRSSKiB: lifetime?.peakRSSKiB ?? null, scratch, error: error.message}));
    throw error;
  } finally {
    process.removeListener('exit', clean);
    clean();
  }
});

const json = relative => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url)));
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fileHash = relative => createHash('sha256').update(fs.readFileSync(new URL(relative, import.meta.url))).digest('hex');
const approved = [104, 406, 407, 590, 591, 592, 593];
let captured;
async function actual() {
  captured ??= (async () => {
    const [{capture, tileHashes}, {primitiveTable, nearBuffer}, {assertRoadScope}] = await Promise.all([
      import('../../tools/qa/roadclear/roadclear3_legacy_capture.mjs'),
      import('../../tools/qa/cd12c/scope.mjs'),
      import('../helpers/nx37_road_scope.mjs'),
    ]);
    const result = await capture(root);
    const args = {
      historical: json('../fixtures/nx37/historical_road_snapshot.json'),
      baseline: json('./traffic_cd12c_base_tables.json'),
      current: result.tables, data: result.data, primitives: primitiveTable(result.net),
      allowed: new Set(approved),
      outsideBufferPin: json('../fixtures/nx37/outside_buffer_pin.json'),
      outerPin: json('./traffic_cd12c_outer_mesh.json'),
    };
    return {args, net: result.net, capture, tileHashes, primitiveTable, nearBuffer, check: assertRoadScope};
  })();
  return captured;
}

test('NX37 Provides: exported synchronous assertRoadScope is called by the existing capture test', async () => {
  const source = fs.readFileSync(new URL('../helpers/nx37_road_scope.mjs', import.meta.url), 'utf8');
  assert.match(source, /^export function assertRoadScope\b/m);
  const existing = fs.readFileSync(new URL('./traffic_cd12c_mapdata_scope.test.mjs', import.meta.url), 'utf8');
  assert.match(existing, /^import \{assertRoadScope\} from '\.\.\/helpers\/nx37_road_scope\.mjs';/m);
  assert.match(existing, /^ assertRoadScope\(\{historical,baseline:base,current,data,primitives,allowed,outsideBufferPin,outerPin:pin\}\);/m);
  assert.match(existing, /const allowed=new Set\(\[104,406,407,590,591,592,593\]\)/m);
  const f = await actual();
  const before = hash(f.args);
  const result = f.check(f.args);
  assert.equal(result instanceof Promise, false);
  assert.equal(hash(f.args), before, 'checker must leave all capture and proof inputs intact');
  assert.deepEqual([...f.args.allowed], approved, 'checker must leave the supplied allowlist intact');
  assert.equal(result.outsideBuckets, 123);
  assert.equal(result.outsidePrimitives, 149440);
});

test('NX37 provenance: original fixtures and attached historical proof remain byte-identical', async () => {
  const f = await actual();
  const historical = f.args.historical;
  const facts = json('../fixtures/nx37/facts.json');
  const manifest = json('../fixtures/nx37/MANIFEST.json');
  assert.equal(historical.captureCommit, '208ebdba1b7b14196051df58a61ba14e4840ae87');
  assert.equal(facts.historicalRef, historical.captureCommit);
  assert.equal(fileHash('./traffic_cd12c_base_tables.json'), historical.baselineFixtureSHA256);
  assert.equal(fileHash('./traffic_cd12c_outer_mesh.json'), historical.outerFixtureSHA256);
  assert.equal(historical.baselineFixtureSHA256, facts.baselineFixtureSha256);
  assert.equal(historical.outerFixtureSHA256, facts.outerFixtureSha256);
  assert.equal(historical.buildingsFileSHA256, '4d801ecb848dd35c142fd503611ba21bbe20bc013bea0406d3b016e8789f69d2');
  assert.equal(f.args.baseline.buildingsFileSHA256, historical.buildingsFileSHA256);
  assert.equal(facts.sourceFiles['js/buildings_real.js'], historical.buildingsFileSHA256);
  assert.equal(Object.keys(facts.sourceFiles).length, 23);
  assert.deepEqual(facts.historicalCaptureComparedToCommittedFixture, {differences: [], allFieldsMatch: true});
  for (const [name, pin] of Object.entries(manifest.files)) {
    const bytes = fs.readFileSync(new URL('../fixtures/nx37/' + name, import.meta.url));
    assert.equal(bytes.length, pin.bytes, name);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), pin.sha256, name);
  }
  assert.equal(historical.outsideBufferFixtureSHA256, manifest.files['outside_buffer_pin.json'].sha256);
  assert.equal(Object.keys(f.args.outsideBufferPin.rows).length, facts.primitiveKeys);
  assert.equal(Object.values(f.args.outsideBufferPin.rows).reduce((n, row) => n + row.count, 0), facts.outsidePrimitiveCount);
});

test('NX37 capture: unchanged actual input is deterministic twice', async () => {
  const f = await actual();
  const repeat = await f.capture(root);
  assert.deepEqual(repeat.tables, f.args.current);
  const primitives = f.primitiveTable(repeat.net);
  assert.equal(hash(primitives), hash(f.args.primitives));
  assert.deepEqual(f.check({...f.args, current: repeat.tables, data: repeat.data, primitives}), f.check(f.args));
});

function reject(f, changes, invariant, t) {
  assert.throws(() => f.check({...f.args, ...changes}), invariant);
  t.diagnostic(`Rejected by ${invariant.source}`);
}

test('NX37 control: only external building-source hash changes and passes', async () => {
  const f = await actual();
  const current = {...f.args.current, buildingsFileSHA256: hash('independent house writer')};
  const result = f.check({...f.args, current});
  assert.equal(result.inputBuildingsFileSHA256, current.buildingsFileSHA256);
  assert.equal(result.historicalBuildingsFileSHA256, f.args.baseline.buildingsFileSHA256);
});

function replaceRoad(f, index) {
  const roads = [...f.args.data.ROADS_DT];
  const old = roads[index];
  assert.ok(old.pts?.length > 1, `real road geometry at ${index}`);
  roads[index] = {...old, pts: old.pts.map(([x, z, ...rest]) => [x + 0.25, z, ...rest])};
  const entries = [...f.args.current.entries.ROADS_DT];
  entries[index] = hash(roads[index]);
  return {data: {...f.args.data, ROADS_DT: roads}, current: {
    ...f.args.current, entries: {...f.args.current.entries, ROADS_DT: entries},
    exports: {...f.args.current.exports, ROADS_DT: hash(roads)},
  }};
}

test('NX37 control: moving an unapproved road fails at its original index', async t => {
  const f = await actual();
  reject(f, replaceRoad(f, 0), /unapproved ROADS_DT\[0\]/, t);
});
test('NX37 control: dropping an unapproved road fails the original array length', async t => {
  const f = await actual();
  reject(f, {data: {...f.args.data, ROADS_DT: f.args.data.ROADS_DT.slice(1)}}, /ROADS_DT length/, t);
});
test('NX37 control: unchanged length cannot hide a shifted unapproved road slot', async t => {
  const f = await actual();
  const entries = [...f.args.current.entries.ROADS_DT];
  [entries[0], entries[1]] = [entries[1], entries[0]];
  reject(f, {current: {...f.args.current, entries: {...f.args.current.entries, ROADS_DT: entries}}}, /unapproved ROADS_DT\[0\]/, t);
});
test('NX37 control: all 7 and only 7 road indices are permitted', async t => {
  const f = await actual();
  for (const index of approved) {
    const entries = [...f.args.current.entries.ROADS_DT];
    entries[index] = hash({approvedRoad: index});
    f.check({...f.args, current: {...f.args.current, entries: {...f.args.current.entries, ROADS_DT: entries}}});
  }
  reject(f, {allowed: new Set([...approved, 0])}, /exact approved road indices/, t);
});
for (const index of [0, 406, 407]) test(`NX37 control: si mapping at slot ${index} cannot change or retire`, async t => {
  const f = await actual();
  const si = [...f.args.current.si];
  si[index] = null;
  reject(f, {current: {...f.args.current, si}}, /roadnet si must be retained even for retired entries/, t);
});
test('NX37 control: retired si slots cannot be dropped', async t => {
  const f = await actual();
  const si = [...f.args.current.si];
  si.splice(406, 1);
  reject(f, {current: {...f.args.current, si}}, /roadnet si must be retained even for retired entries/, t);
});
test('NX37 control: every original non-road export stays pinned', async t => {
  const f = await actual();
  const excluded = ['ROADS_DT', 'BRIDGE_WAYS', 'STREETS', 'INTERSECTIONS', 'MEDIANS'];
  for (const name of Object.keys(f.args.baseline.exports).filter(name => !excluded.includes(name))) {
    reject(f, {current: {...f.args.current, exports: {...f.args.current.exports, [name]: hash('changed ' + name)}}}, /non-road export/, t);
  }
});

for (const name of ['BRIDGE_WAYS', 'STREETS', 'INTERSECTIONS', 'MEDIANS']) {
  test(`NX37 control: ${name} changes still need the original 80 m geometric explanation`, async t => {
    const f = await actual();
    assert.ok(f.args.data[name].length > 0);
    const entries = [...f.args.current.entries[name]];
    const data = [...f.args.data[name]];
    const old = data[0];
    if (old.pts) data[0] = {...old, pts: old.pts.map(([x, z, ...rest]) => [x + 10000, z + 10000, ...rest])};
    else if (Number.isFinite(old.x)) data[0] = {...old, x: old.x + 10000, z: old.z + 10000};
    else if (typeof old[0] === 'number') data[0] = [old[0] + 10000, old[1] + 10000, ...old.slice(2)];
    else data[0] = old.map(([x, z, ...rest]) => [x + 10000, z + 10000, ...rest]);
    entries[0] = hash(data[0]);
    reject(f, {data: {...f.args.data, [name]: data}, current: {
      ...f.args.current, entries: {...f.args.current.entries, [name]: entries},
      exports: {...f.args.current.exports, [name]: hash(data)},
    }}, new RegExp(name + '\\[0\\] outside repaired ways'), t);
    reject(f, {current: {...f.args.current, entries: {...f.args.current.entries, [name]: entries.slice(1)}}}, new RegExp(name + ' length'), t);
  });
}

function tileTouches(f, key) {
  const [x, z] = key.split('/')[0].split(',').map(Number);
  for (let dx = 0; dx <= 450; dx += 15) for (let dz = 0; dz <= 450; dz += 15) {
    if (f.nearBuffer(x * 450 + dx, z * 450 + dz, 95)) return true;
  }
  return false;
}
function select(f, kind, predicate) {
  for (const [key, rows] of Object.entries(f.args.primitives)) {
    if (!key.endsWith('/' + kind) || !tileTouches(f, key)) continue;
    const index = rows.findIndex(row => predicate(row.points));
    if (index >= 0) return {key, index, row: rows[index]};
  }
  assert.fail(`no actual ${kind} triangle satisfies the control geometry`);
}
function editGeometry(f, selected, edit) {
  const [tileKey, kind] = selected.key.split('/');
  const tile = {...f.net.tiles.get(tileKey)};
  const geometry = {...tile[kind]};
  const ids = Array.from(geometry.index.subarray(selected.index * 3, selected.index * 3 + 3));
  edit(geometry, ids, selected.index);
  tile[kind] = geometry;
  const oneTile = {tiles: new Map([[tileKey, tile]])};
  const bucket = f.primitiveTable(oneTile);
  return {
    primitives: {...f.args.primitives, ...bucket},
    current: {...f.args.current, tiles: {...f.args.current.tiles, ...f.tileHashes(oneTile)}},
  };
}
const sizes = {position: 3, normal: 3, uv: 2, aSurf: 4, aZeb: 2};
function appendTriangle(geometry, ids, unique) {
  if (!unique) {
    geometry.index = new geometry.index.constructor([...geometry.index, ...ids]);
    return;
  }
  const vertexCount = geometry.position.length / 3;
  for (const [name, values] of Object.entries(geometry)) {
    if (name === 'index') continue;
    const size = sizes[name];
    assert.ok(size, `attribute size for ${name}`);
    const copy = new values.constructor(values.length + size * 3);
    copy.set(values);
    ids.forEach((id, i) => copy.set(values.subarray(id * size, (id + 1) * size), values.length + i * size));
    if (name === 'uv') copy[values.length] += 0.125;
    geometry[name] = copy;
  }
  geometry.index = new geometry.index.constructor([...geometry.index, vertexCount, vertexCount + 1, vertexCount + 2]);
}

for (const kind of ['roads', 'sidewalk']) {
  for (const operation of ['move', 'attribute', 'add', 'remove', 'duplicate']) {
    test(`NX37 primitive: ${kind} ${operation} outside 80 m inside a touching tile fails`, async t => {
      const f = await actual();
      const selected = select(f, kind, points =>
        points.every(([x, z]) => Math.hypot(x, z) < 1500 && f.nearBuffer(x, z, 95)) &&
        points.some(([x, z]) => !f.nearBuffer(x, z, 80)) &&
        points.some(([x, z]) => f.nearBuffer(x, z, 80)));
      const changes = editGeometry(f, selected, (geometry, ids, index) => {
        if (operation === 'move') {
          geometry.position = geometry.position.slice();
          const outside = ids.find(id => !f.nearBuffer(geometry.position[id * 3], geometry.position[id * 3 + 2], 80));
          geometry.position[outside * 3] += 0.25;
        } else if (operation === 'attribute') {
          geometry.normal = geometry.normal.slice();
          geometry.normal[ids[0] * 3] += 0.125;
        } else if (operation === 'add') appendTriangle(geometry, ids, true);
        else if (operation === 'duplicate') appendTriangle(geometry, ids, false);
        else geometry.index = new geometry.index.constructor([
          ...geometry.index.subarray(0, index * 3), ...geometry.index.subarray(index * 3 + 3),
        ]);
      });
      reject(f, changes, /outside 80 m primitive multiset/, t);
      t.diagnostic(`${selected.key} triangle ${selected.index}; mixed inside/outside vertices, all within 95 m before mutation`);
    });
  }
  test(`NX37 primitive: ${kind} genuine local attribute change passes`, async () => {
    const f = await actual();
    const selected = select(f, kind, points => points.every(([x, z]) => Math.hypot(x, z) < 1500 && f.nearBuffer(x, z, 80)));
    const changes = editGeometry(f, selected, (geometry, ids) => {
      // Add fresh vertices so neighbouring outside triangles remain untouched.
      appendTriangle(geometry, ids, true);
      geometry.index = new geometry.index.constructor([
        ...geometry.index.subarray(0, selected.index * 3),
        ...geometry.index.subarray(selected.index * 3 + 3),
      ]);
    });
    assert.notEqual(changes.primitives[selected.key].at(-1).hash, selected.row.hash);
    assert.equal(changes.primitives[selected.key].length, f.args.primitives[selected.key].length);
    f.check({...f.args, ...changes});
  });
  for (const attribute of ['uv', 'aSurf', 'aZeb', 'position']) {
    test(`NX37 primitive: ${kind} exact ${attribute} attribute outside 80 m fails`, async t => {
      const f = await actual();
      const selected = select(f, kind, points =>
        points.every(([x, z]) => Math.hypot(x, z) < 1500 && f.nearBuffer(x, z, 95)) &&
        points.some(([x, z]) => !f.nearBuffer(x, z, 80)));
      const changes = editGeometry(f, selected, (geometry, ids) => {
        geometry[attribute] = geometry[attribute].slice();
        // A vertical-only position change leaves the XZ scope classification
        // intact; even a 1 mm attribute difference must alter the full hash.
        const offset = ids[0] * sizes[attribute] + (attribute === 'position' ? 1 : 0);
        geometry[attribute][offset] += attribute === 'position' ? 0.001 : 1;
      });
      reject(f, changes, /outside 80 m primitive multiset/, t);
    });
  }
}

test('NX37 primitive: full attribute hashes catch equal-count duplicate substitution', async t => {
  const f = await actual();
  const selected = select(f, 'roads', points => points.every(([x, z]) => Math.hypot(x, z) < 1500 && !f.nearBuffer(x, z, 80)));
  const rows = f.args.primitives[selected.key];
  const other = rows.find(row => row.hash !== selected.row.hash && row.points.every(([x, z]) => Math.hypot(x, z) < 1500 && !f.nearBuffer(x, z, 80)));
  assert.ok(other);
  const replaced = [...rows];
  replaced[selected.index] = other;
  reject(f, {primitives: {...f.args.primitives, [selected.key]: replaced}}, /outside 80 m primitive multiset/, t);
});

test('NX37 primitive: missing and newly nonempty buckets use the union of proof keys', async t => {
  const f = await actual();
  // Small derived fixture isolates the 80 m key-union rule from the independent
  // outer pin. Both source rows come unchanged from the actual capture.
  const choices = Object.entries(f.args.primitives).flatMap(([key, rows]) => {
    const row = rows.find(row => row.points.every(([x, z]) => Math.hypot(x, z) < 1500) &&
      row.points.some(([x, z]) => !f.nearBuffer(x, z, 80)));
    return row ? [{key, row}] : [];
  });
  const [a, b] = choices;
  assert.ok(a && b && a.key !== b.key);
  const outsideBufferPin = {...f.args.outsideBufferPin, rows: {
    [a.key]: {count: 1, sha256: hash([a.row.hash])},
  }};
  const outerPin = {[a.key]: [], [b.key]: []};
  const primitives = {[a.key]: [a.row], [b.key]: []};
  const fixture = {...f.args, primitives, outsideBufferPin, outerPin};
  f.check(fixture);
  assert.throws(() => f.check({...fixture, primitives: {...primitives, [a.key]: []}}), /outside 80 m primitive multiset/);
  assert.throws(() => f.check({...fixture, primitives: {...primitives, [b.key]: [b.row]}}), /outside 80 m primitive multiset/);
  t.diagnostic('Rejected by outside 80 m primitive multiset for missing and new nonempty buckets');
});

test('NX37 primitive: changed attribute beyond 1550 m fails the original outer pin', async t => {
  const f = await actual();
  const [key, rows] = Object.entries(f.args.primitives).find(([, rows]) => rows.some(row => row.points.some(([x, z]) => Math.hypot(x, z) > 1550)));
  const index = rows.findIndex(row => row.points.some(([x, z]) => Math.hypot(x, z) > 1550));
  const changes = editGeometry(f, {key, index}, (geometry, ids) => {
    geometry.normal = geometry.normal.slice();
    geometry.normal[ids[0] * 3] += 0.125;
  });
  reject(f, changes, /outer primitive pin beyond 1550 m/, t);
});

test('NX37 tile: changed and removed distant tiles fail the original 95 m sampling envelope', async t => {
  const f = await actual();
  const key = Object.keys(f.args.current.tiles).find(key => !tileTouches(f, key));
  assert.ok(key, 'actual tile outside the sampling envelope');
  const tiles = {...f.args.current.tiles, [key]: hash('changed distant tile')};
  reject(f, {current: {...f.args.current, tiles}}, /unexpected changed tile/, t);
  delete tiles[key];
  reject(f, {current: {...f.args.current, tiles}}, /unexpected changed tile/, t);
  reject(f, {current: {...f.args.current, tiles: {...f.args.current.tiles, '100,100': hash('new distant tile')}}}, /unexpected changed tile/, t);
});
