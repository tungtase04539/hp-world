await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FIX = path.join(ROOT, 'tests/doson/fixtures/m1a');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'm1a-doson-'));
test.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
const read = file => fs.readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
async function load(file) {
  const url = pathToFileURL(path.join(ROOT, file));
  try { return await import(url.href); }
  catch (error) {
    // Only absence of this requested new module is a base-red condition.
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === url.href) return {};
    throw error;
  }
}
let generated;
async function fixture() {
  return generated ??= (async () => {
    const mod = await load('tools/data/doson_osm.mjs');
    const osm = mod.extractDoson?.({ roads: path.join(FIX, 'roads.json'), coast: path.join(FIX, 'coast.json') });
    const csv = path.join(temporary, 'buildings-crlf.csv');
    fs.writeFileSync(csv, read(path.join(FIX, 'buildings.csv')).replaceAll('\n', '\r\n'));
    const args = { osm, csv, out: path.join(temporary, 'first') };
    const manifest = await (await load('tools/gen_doson.mjs')).generateDoson?.(args);
    const cells = manifest?.cells.map(row => ({ row, packed: fs.readFileSync(path.join(args.out, row.file)),
      data: JSON.parse(gunzipSync(fs.readFileSync(path.join(args.out, row.file)))) }));
    return { args, manifest, cells };
  })();
}
function arrays(mesh) {
  return Object.fromEntries(Object.entries(mesh).map(([name, a]) => {
    assert.ok(['Float32Array', 'Uint32Array'].includes(a.type));
    const bytes = Uint8Array.from(Buffer.from(a.data, 'base64'));
    return [name, { size: a.size, array: new globalThis[a.type](bytes.buffer) }];
  }));
}

test('M1a ĐT.353 starts at the r=10 km cut point', async () => {
  const { manifest } = await fixture();
  const p = manifest?.corridorStart;
  const d = Math.hypot(p?.[0] - 4780, p?.[1] - 8792);
  assert.ok(d < 0.5, 'M1a corridor start off cut point by ' + d + ' m');
});

test('M1a every emitted vertex is outside the 10 km circle; ground uses ring samples', async () => {
  const { cells } = await fixture();
  assert.ok(cells?.length > 0);
  const { groundHeightNoDeck } = await import('../../js/terrain.js');
  let count = 0, masked = 0;
  for (const { data, row } of cells) {
    for (const mesh of Object.values(data.meshes)) {
      const p = arrays(mesh).position.array;
      for (let i = 0; i < p.length; i += 3) {
        assert.ok(Math.hypot(p[i], p[i + 2]) >= 10000 - .01, row.key);
        count++;
      }
    }
    for (const record of data.buildings) for (const p of record[0]) assert.ok(Math.hypot(...p) >= 10000 - .01);
    assert.deepEqual([data.ground.step, data.ground.n], [15, 30]);
    const cm = Buffer.from(data.ground.cm, 'base64');
    assert.equal(cm.length, 1800);
    let land = false;
    for (let j = 0; j < 30; j++) for (let i = 0; i < 30; i++) {
      const x = row.x + 7.5 + i * 15, z = row.z + 7.5 + j * 15, h = cm.readInt16LE((j * 30 + i) * 2);
      if (Math.hypot(x, z) < 10000) { assert.equal(h, -32768); masked++; }
      else {
        assert.equal(h, Math.max(-32767, Math.min(32767, Math.round(groundHeightNoDeck(x, z) * 100))));
        land ||= h >= 25;
      }
    }
    assert.ok(land, row.key);
  }
  assert.ok(count > 1000);
  assert.ok(masked > 0);
});

test('M1a keys, cells, seam ownership and costs match the frozen 450 m grid', async () => {
  const { manifest, cells } = await fixture();
  assert.equal(manifest?.schema, 'hp.doson/1');
  assert.equal(manifest.tile, 450);
  assert.deepEqual(manifest.cut, [4780, 8792]);
  assert.equal(manifest.rCut, 10000);
  const sectors = new Set(json(path.join(ROOT, 'tools/data/ring/sectors.json')).sectors.map(s => s.key));
  const seam = [];
  const d9 = json(path.join(ROOT, 'docs/v2/design/D9/data/corridor.json'));
  for (const { row, packed, data } of cells) {
    assert.equal(row.key, `${Math.floor(row.x / 450)},${Math.floor(row.z / 450)}`);
    assert.equal(row.size, 450);
    assert.equal(row.file, `cells/${row.key}.json.gz`);
    assert.equal(row.bytes, packed.length);
    assert.equal(row.sha256, digest(packed));
    assert.equal(row.seam, sectors.has(row.key));
    if (row.seam) seam.push(row.key);
    const center = [row.x + 225, row.z + 225];
    const boxDistance = p => Math.hypot(Math.max(row.x - p[0], 0, p[0] - row.x - 450), Math.max(row.z - p[1], 0, p[1] - row.z - 450));
    assert.ok(d9.path50.some(p => boxDistance(p) <= 301) || d9.path50.some(p => p[2] >= 8000 && Math.hypot(p[0] - center[0], p[1] - center[1]) <= 1500));
    assert.equal(data.schema, 'hp.doson.cell/1');
    const triangles = Object.values(data.meshes).reduce((n, mesh) => n + arrays(mesh).position.array.length / 9, 0);
    assert.equal(row.cost.triangles, triangles);
    assert.ok(row.cost.calls <= 3);
    assert.ok(row.cost.bytes > 0);
  }
  assert.ok(seam.includes('10,19'));
  assert.deepEqual(manifest.seam.cells, seam);
  assert.equal(manifest.seam.owner, 'M1d');
  assert.ok(manifest.seam.pendingStubM > 7 && manifest.seam.pendingStubM < 10);
});

test('M1a building rejection reasons are exact and input names never reach output', async () => {
  const { manifest, cells, args } = await fixture();
  assert.deepEqual(manifest?.buildings.rejected, { radius: 1, carriageway: 1, width: 1, water: 1, outsideCell: 0, invalid: 0 });
  assert.equal(manifest.buildings.accepted, 20);
  const records = cells.flatMap(c => c.data.buildings);
  assert.equal(records.length, 20);
  assert.ok(!read(path.join(args.out, 'manifest.json')).includes('M1A_PRIVATE_LABEL'));
  for (const { packed, data } of cells) {
    assert.ok(!gunzipSync(packed).includes(Buffer.from('M1A_PRIVATE_LABEL')));
    for (const r of data.buildings) { assert.equal(r.length, 6); assert.ok(r[4] > 0); assert.ok(Number.isInteger(r[1])); }
  }
  const { hash32 } = await import('../../tools/bgeom.mjs');
  assert.equal(records.find(r => r[1] === hash32('accepted-0'))[4], 1240);
  assert.equal(records.find(r => r[1] === hash32('accepted-1'))[4], 720);
  const mix = json(path.join(ROOT, 'docs/v2/design/D9/data/corridor.json')).sections[0].familyMix;
  for (const [family, fraction] of Object.entries(mix)) assert.ok(Math.abs(records.filter(r => r[2] === family).length / records.length - fraction) <= .1, family);
});

test('M1a two runs produce identical manifests and gzip bytes', async () => {
  const { manifest, cells, args } = await fixture();
  assert.ok(manifest);
  const out = path.join(temporary, 'second');
  const second = await (await load('tools/gen_doson.mjs')).generateDoson({ ...args, out });
  assert.deepEqual(second, manifest);
  assert.equal(read(path.join(args.out, 'manifest.json')), read(path.join(out, 'manifest.json')));
  for (const { row, packed } of cells) assert.equal(digest(fs.readFileSync(path.join(out, row.file))), digest(packed));
});

test('M1a cells decode through the unmodified cityx worker', async () => {
  const { cells } = await fixture();
  assert.ok(cells?.length);
  const source = read(path.join(ROOT, 'js/cityx_worker.js'));
  for (const { packed, data, row } of cells) {
    const messages = [];
    const self = { Float32Array, Uint32Array, postMessage: m => messages.push(m) };
    const context = vm.createContext({ self, fetch: async () => new Response(packed), Response, Blob, Uint8Array,
      TextDecoder, AbortController, DecompressionStream, atob });
    vm.runInContext(source, context);
    await self.onmessage({ data: { id: row.key, url: 'fixture' } });
    const decoded = messages.find(m => m.tile)?.tile;
    assert.ok(decoded, messages.find(m => m.error)?.error);
    assert.equal(decoded.buildings.length, data.buildings.length);
    for (const [name, mesh] of Object.entries(decoded.meshes)) {
      assert.ok(mesh.position.array instanceof Float32Array);
      assert.equal(mesh.position.size, 3);
      assert.ok(mesh.position.array.length > 0, name + ': empty worker bounds');
      assert.ok(Number.isFinite(decoded.bounds[name].radius));
    }
  }
});

test('M1a extraction retains only the whitelist, real AOI/apron geometry and sorted ids', async () => {
  const mod = await load('tools/data/doson_osm.mjs');
  assert.equal(typeof mod.extractDoson, 'function');
  assert.ok(Object.isFrozen(mod.DOSON_AOI));
  assert.ok(Object.isFrozen(mod.DOSON_CUT));
  assert.ok(Object.isFrozen(mod.DOSON_CUT.pos));
  const roads = json(path.join(FIX, 'roads.json')), coast = json(path.join(FIX, 'coast.json'));
  const osm = mod.extractDoson({ roads, coast });
  assert.equal(osm.schema, 'hp.doson.osm/1');
  assert.deepEqual(osm.roads.map(r => r.id), [11, 12, 13]);
  assert.ok(!JSON.stringify(osm).includes('M1A_PRIVATE_LABEL'));
  for (const r of osm.roads) {
    assert.deepEqual(Object.keys(r).sort(), ['id', 'c', 'lanes', 'oneway', 'bridge', 'layer', 'pts'].sort());
    for (const [x, z] of r.pts) {
      assert.ok(Math.abs(x * 10 - Math.round(x * 10)) < 1e-7);
      assert.ok(Math.hypot(x, z) >= 9900 - .1);
    }
  }
  assert.deepEqual(mod.toXZ(106.68182, 20.85750), [0, 0]);
  assert.equal(osm.sources.length, 2);
  assert.ok(osm.sources.every(s => /^[a-f0-9]{64}$/.test(s.sha256) && s.timestamp_osm_base));
});

test('M1a dual carriageways keep section separation and replace matched OSM ribbons', async () => {
  const { manifest } = await fixture();
  assert.ok(manifest?.corridor);
  const samples = manifest.corridor.samples;
  assert.ok(samples.length > 220);
  for (const s of [200, 1500, 7800, 8100, 10900]) {
    const p = samples.find(p => Math.abs(p.s - s) < .01);
    assert.ok(p, 'missing sample ' + s);
    assert.ok(Math.abs(Math.hypot(p.carriageways[0][0] - p.carriageways[1][0], p.carriageways[0][1] - p.carriageways[1][1]) - (s < 8000 ? 19.5 : 11.5)) < .05);
  }
  assert.ok(manifest.corridor.replacedWayIds.includes(11));
  assert.ok(manifest.corridor.replacedWayIds.includes(12));
  assert.ok(manifest.corridor.fallbackM > 0);
});

test('M1a modules remain offline tooling with no live entrypoint references', async () => {
  const { manifest } = await fixture();
  assert.ok(manifest);
  const { compileRules, selectFiles } = await import('../../tools/build_pages.mjs');
  const rules = compileRules(json(path.join(ROOT, 'tools/pages_manifest.json')));
  const fresh = ['tools/gen_doson.mjs', 'tools/data/doson_osm.mjs', 'tools/data/doson/osm.json.gz', 'tools/data/doson/SOURCE.json'];
  assert.deepEqual(selectFiles(fresh, rules), { files: [], refused: [] });
  const paths = [];
  const runtimeAllow = new Set(['js/doson.js', 'js/doson_loader.js'].map(p => path.join(ROOT, p)));
  function visit(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) visit(p); else if (e.name.endsWith('.js') && !runtimeAllow.has(p)) paths.push(p); } }
  visit(path.join(ROOT, 'js'));
  paths.push(path.join(ROOT, 'index.html'));
  for (const p of paths) assert.doesNotMatch(read(p), /gen_doson|doson_osm|content\/doson/);
});

test('M1a extractor clips crossing segments, supplements highways and rejects invalid coordinates', async () => {
  const mod = await load('tools/data/doson_osm.mjs');
  assert.ok(mod.extractDoson);
  const geo = ([x, z]) => ({ lon: 106.68182 + x / (111320 * Math.cos(20.85750 * Math.PI / 180)), lat: 20.85750 - z / 110574 });
  const roads = { elements: [{ type: 'way', id: 101, tags: { highway: 'primary' }, geometry: [[3000, 9500], [8000, 7000]].map(geo) }] };
  const hw = { elements: [{ type: 'way', id: 102, tags: { highway: 'residential', name: 'M1A_PRIVATE_LABEL' }, geometry: [[4700, 9100], [4800, 9100]].map(geo) }] };
  const result = mod.extractDoson({ roads, coast: { elements: [] }, hw });
  assert.deepEqual(result.roads.map(r => r.id), [101, 101, 102]);
  assert.ok(result.roads.every(r => r.pts.every(p => Math.hypot(...p) >= 9900 && p[0] >= 3000 && p[0] <= 15500 && p[1] >= 7000 && p[1] <= 22500)));
  assert.ok(!JSON.stringify(result).includes('M1A_PRIVATE_LABEL'));
  assert.equal(result.sources.length, 3);
  roads.elements[0].geometry[0].lon = NaN;
  assert.throws(() => mod.extractDoson({ roads, coast: { elements: [] } }), /Non-finite/);
});

function command(args) {
  return spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: 30000 });
}
test('M1a imports have no CLI side effects; CLI extraction and check verify actual bytes', async () => {
  const imports = command(['--input-type=module', '-e', `await import(${JSON.stringify(pathToFileURL(path.join(ROOT, 'tools/data/doson_osm.mjs')).href)}); await import(${JSON.stringify(pathToFileURL(path.join(ROOT, 'tools/gen_doson.mjs')).href)});`]);
  assert.equal(imports.status, 0, imports.stderr);
  assert.equal(imports.stdout, '');
  const output = path.join(temporary, 'extract/osm.json.gz');
  const args = ['tools/data/doson_osm.mjs', '--roads', path.join(FIX, 'roads.json'), '--coast', path.join(FIX, 'coast.json')];
  const extraction = command([...args, '--out', output]);
  assert.equal(extraction.status, 0, extraction.stderr);
  const mod = await load('tools/data/doson_osm.mjs');
  assert.deepEqual(mod.readDosonOsm(output), mod.extractDoson({ roads: path.join(FIX, 'roads.json'), coast: path.join(FIX, 'coast.json') }));
  for (const check of [['tools/data/doson_osm.mjs', '--check', output], [...args, '--check', output]]) {
    const result = command(check); assert.equal(result.status, 0, result.stderr); assert.match(result.stdout, /DOSON_OSM_CHECK OK/);
  }
  const source = json(path.join(path.dirname(output), 'SOURCE.json'));
  assert.equal(source.output.sha256, digest(fs.readFileSync(output)));
  fs.appendFileSync(output, Buffer.from('corrupt'));
  assert.notEqual(command(['tools/data/doson_osm.mjs', '--check', output]).status, 0);
});

function rectangleWkt(x, z, w = 8, d = 10) {
  const points = [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2], [x - w / 2, z - d / 2]];
  return 'POLYGON ((' + points.map(([xx, zz]) => (106.68182 + xx / (111320 * Math.cos(20.85750 * Math.PI / 180))) + ' ' + (20.85750 - zz / 110574)).join(',') + '))';
}
test('M1a coastal family ids retain their exact D9 base and walls face outward', async () => {
  const { args } = await fixture();
  const file = path.join(temporary, 'coastal.csv');
  fs.writeFileSync(file, 'id,height,wkt,num_floors\n' + Array.from({ length: 6 }, (_, i) => `coastal-${i},,"${rectangleWkt(11260 + i % 3 * 40, 15800 + Math.floor(i / 3) * 40)}",`).join('\n') + '\n');
  const manifest = await (await load('tools/gen_doson.mjs')).generateDoson({ ...args, csv: file, out: path.join(temporary, 'coastal') });
  assert.equal(manifest.buildings.accepted, 6);
  const kits = json(path.join(ROOT, 'docs/v2/design/D9/data/kits_coastal.json'));
  assert.ok(Object.keys(manifest.buildings.familyBases).length >= 1);
  for (const [family, base] of Object.entries(manifest.buildings.familyBases)) assert.equal(base, kits.subKits[family].base);
  let walls = 0;
  for (const row of manifest.cells) {
    const data = JSON.parse(gunzipSync(fs.readFileSync(path.join(temporary, 'coastal', row.file))));
    for (const rec of data.buildings) assert.equal(rec[3], 'ds_s6_seaside');
    if (!data.meshes.buildings) continue;
    const a = arrays(data.meshes.buildings), p = a.position.array, n = a.normal.array;
    for (let i = 0; i < p.length; i += 9) if (Math.abs(n[i + 1]) < .01) {
      const cx = (p[i] + p[i + 3] + p[i + 6]) / 3, cz = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
      const rec = data.buildings.reduce((a, b) => {
        const center = r => r[0].reduce((p, q) => [p[0] + q[0] / r[0].length, p[1] + q[1] / r[0].length], [0, 0]);
        return Math.hypot(cx - center(a)[0], cz - center(a)[1]) < Math.hypot(cx - center(b)[0], cz - center(b)[1]) ? a : b;
      });
      const center = rec[0].reduce((p, q) => [p[0] + q[0] / rec[0].length, p[1] + q[1] / rec[0].length], [0, 0]);
      assert.ok((cx - center[0]) * n[i] + (cz - center[1]) * n[i + 2] > 0);
      walls++;
    }
  }
  assert.equal(walls, 6 * 8);
});

test('M1a carriageway overlap measures union area at duplicate road ribbons', async () => {
  const { args } = await fixture();
  const osm = structuredClone(args.osm);
  for (const id of [201, 202]) osm.roads.push({ id, c: 't', lanes: 2, oneway: 0, bridge: false, layer: 0, pts: [[4700, 9111.1], [4800, 9111.1]] });
  const csv = path.join(temporary, 'union.csv');
  fs.writeFileSync(csv, 'wkt,id\n"' + rectangleWkt(4740, 9120, 3, 10) + '",overlap-union\n');
  const manifest = await (await load('tools/gen_doson.mjs')).generateDoson({ ...args, osm, csv, out: path.join(temporary, 'union') });
  // Each coincident ribbon overlaps 3 × 0.1 = 0.3 m²; summing would reject 0.6.
  assert.equal(manifest.buildings.accepted, 1);
  assert.equal(manifest.buildings.rejected.carriageway, 0);
});

test('M1a missing second carriageway is explicit and an output path inside repo is rejected', async () => {
  const { args } = await fixture();
  const generateDoson = (await load('tools/gen_doson.mjs')).generateDoson;
  for (const missing of [11, 12]) {
    const osm = structuredClone(args.osm); osm.roads = osm.roads.filter(r => r.id !== missing);
    const manifest = await generateDoson({ ...args, osm, csv: null, out: path.join(temporary, 'single-' + missing) });
    assert.ok(manifest.corridor.fallbackM > 0);
    assert.ok(manifest.corridor.singleM > 0);
    assert.ok(manifest.corridor.samples.every(s => s.sourceIds.length < 2));
    assert.equal(manifest.buildings.accepted, 0);
    assert.deepEqual(manifest.corridorStart, [4780, 8792]);
    const sample = manifest.corridor.samples.find(s => s.s === 200);
    assert.ok(Math.min(...sample.carriageways.map(p => Math.hypot(p[0] - 4909, p[1] - 8940))) < 5, 'fallback stays beside path50 whichever way survives');
  }
  await assert.rejects(generateDoson({ ...args, out: path.join(ROOT, 'content/doson') }), /outside the repository/);
});

test('M1b real Overpass out-body highways resolve node references for every fetched class', async () => {
  const { extractDoson } = await load('tools/data/doson_osm.mjs');
  const classes = { motorway: 'p', motorway_link: 'p', trunk: 'p', trunk_link: 'p', primary: 'p', primary_link: 'p', secondary: 's', secondary_link: 's', tertiary: 't', tertiary_link: 't', residential: 'r', unclassified: 'r', living_street: 'r', service: 'r', track: 'r', pedestrian: 'w', footway: 'w', path: 'w' };
  const point = (id, x) => ({ type: 'node', id, lon: 106.68182 + x / (111320 * Math.cos(20.85750 * Math.PI / 180)), lat: 20.85750 - 12000 / 110574 });
  const hw = { elements: [point(9001, 6000), point(9002, 6100), ...Object.keys(classes).map((highway, i) => ({ type: 'way', id: 9100 + i, nodes: [9001, 9002], tags: { highway, name: 'M1B_PRIVATE_LABEL' } }))] };
  const result = extractDoson({ roads: { elements: [] }, coast: { elements: [] }, hw });
  assert.equal(result.roads.length, Object.keys(classes).length, 'M1b out-body ways must not silently disappear');
  for (const [i, c] of Object.values(classes).entries()) {
    assert.equal(result.roads[i].c, c);
    assert.deepEqual(result.roads[i].pts, [[6000, 12000], [6100, 12000]]);
  }
  assert.ok(!JSON.stringify(result).includes('M1B_PRIVATE_LABEL'));
  hw.elements[2].nodes.push(999999);
  assert.throws(() => extractDoson({ roads: { elements: [] }, coast: { elements: [] }, hw }), /Missing OSM node/);
});

test('M1b CLI supplements the committed normalized base without the absent raw M1a extracts', async () => {
  const base = path.join(temporary, 'supplement-base/osm.json.gz');
  assert.equal(command(['tools/data/doson_osm.mjs', '--roads', path.join(FIX, 'roads.json'), '--coast', path.join(FIX, 'coast.json'), '--out', base]).status, 0);
  const hw = path.join(temporary, 'town.json');
  fs.writeFileSync(hw, JSON.stringify({ elements: [{ type: 'way', id: 9901, tags: { highway: 'service' }, geometry: [{ lon: 106.75, lat: 20.74 }, { lon: 106.751, lat: 20.74 }] }] }));
  const out = path.join(temporary, 'supplement-out/osm.json.gz');
  const args = ['tools/data/doson_osm.mjs', '--base', base, '--hw', hw];
  const made = command([...args, '--out', out]);
  assert.equal(made.status, 0, made.stderr);
  const { readDosonOsm } = await load('tools/data/doson_osm.mjs');
  const prior = readDosonOsm(base), next = readDosonOsm(out);
  assert.deepEqual(next.coast, prior.coast);
  assert.deepEqual(next.roads.filter(row => row.id !== 9901), prior.roads);
  assert.equal(next.roads.find(row => row.id === 9901).c, 'r');
  for (const source of prior.sources) assert.deepEqual(next.sources.find(row => row.path === source.path), source);
  assert.equal(next.sources.find(row => row.path === 'osm/town.json').sha256, digest(fs.readFileSync(hw)));
  const checked = command([...args, '--check', out]);
  assert.equal(checked.status, 0, checked.stderr);
  assert.match(checked.stdout, /DOSON_OSM_CHECK OK/);
});

test('M1b generated numeric buffers cannot masquerade as brand text in cell JSON', async () => {
  const { cells } = await fixture();
  const { brandHits } = await import('../../tools/ci_brand_grep.mjs');
  let checked = 0;
  for (const { packed, data } of cells) {
    const text = gunzipSync(packed).toString('utf8');
    assert.deepEqual(brandHits(text), [], 'M1b binary buffer produced a brand token in ' + data.key);
    for (const mesh of Object.values(data.meshes)) for (const attribute of Object.values(mesh)) {
      const decoded = Buffer.from(attribute.data, 'base64');
      assert.equal(decoded.toString('base64'), attribute.data);
      checked++;
    }
  }
  assert.ok(checked > 0);
});
