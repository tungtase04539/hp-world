import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ROADS_DT } from '../../js/mapdata.js';
import { loadTables } from './harness.mjs';
import {resolveNx20Inputs} from '../helpers/nx20_inputs.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const source = resolveNx20Inputs('g5a', {override:process.env.HPW_G5A_ATTACH});
after(source.dispose);
const input = source.dir;
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const table = () => loadTables(undefined, ['jobs_transport']).jobs_transport;
const jobs = ['xe_om', 'giao_hang', 'taxi', 'xe_tai'];
function run(args) {
  const r = spawnSync(process.execPath, ['tools/v2/gen_g5_data.mjs', '--input', input, ...args], { cwd: root, encoding: 'utf8', timeout:30000 });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  return r;
}
const pointKey = p => p.join(',');
function segmentDistance(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
}

test('G5a regression: generator --check verifies the actual generated owner G5 table without writing', () => {
  run(['--out-root', root, '--check']);
  const output = path.join(root, 'content/v2/jobs_transport.json');
  const before = fs.readFileSync(output), stat = fs.statSync(output);
  run(['--out-root', root, '--check']);
  run(['--out-root', root, '--check']);
  assert.deepEqual(fs.readFileSync(output), before);
  assert.equal(fs.statSync(output).mtimeMs, stat.mtimeMs);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g5a-data-'));
  try {
    run(['--out-root', dir]);
    assert.equal(hash(fs.readFileSync(path.join(dir, 'content/v2/jobs_transport.json'))), hash(before));
    fs.appendFileSync(path.join(dir, 'content/v2/jobs_transport.json'), ' ');
    const bad = spawnSync(process.execPath, ['tools/v2/gen_g5_data.mjs', '--input', input, '--out-root', dir, '--check'], { cwd: root, encoding: 'utf8', timeout:30000 });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /stale/);
    assert.ok(fs.readFileSync(path.join(dir, 'content/v2/jobs_transport.json'), 'utf8').endsWith(' '));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('G5a table owns exactly four jobs, all 23 patched stops and 120 source door frames', () => {
  const t = table();
  assert.equal(t.version, 1); assert.equal(t.owner, 'G5');
  assert.deepEqual(Object.keys(t.rowOwners).sort(), [...jobs].sort());
  assert.ok(Object.values(t.rowOwners).every(x => x === 'G5'));
  assert.deepEqual(Object.keys(t.transportDetails).sort(), [...jobs].sort());
  for (const field of ['schema', 'anchors', 'roads', 'defaults', 'provenance']) assert.ok(t[field]);
  const stops = read(`${input}/d7/data/transit.json`).stops;
  const fronts = read(`${input}/d7/data/fronts.json`).fronts;
  assert.equal(t.anchors.stops.length, 23); assert.equal(t.anchors.fronts.length, 120);
  assert.deepEqual(t.anchors.stops.map(s => s.id).sort(), stops.map(s => s.id).sort());
  assert.ok(!JSON.stringify(t.anchors).includes('viet_tiep'));
  const all = [...t.anchors.stops, ...t.anchors.fronts, ...t.anchors.pickups];
  assert.equal(new Set(all.map(a => a.id)).size, 147);
  const roadIds = new Set(t.roads.segments.map(r => r.id));
  for (const a of all) {
    assert.ok(Number.isFinite(a.x) && Number.isFinite(a.z), a.id);
    assert.ok(t.anchors.zones.some(z => z.lotZone === a.zone), a.id);
    assert.ok(a.source.path && a.source.id, a.id);
    assert.ok(roadIds.has(a.access.roadId), a.id);
    assert.ok(Number.isFinite(a.access.distanceM));
    if (a.selectable) assert.equal(a.access.componentId, t.roads.selectionComponent);
  }
  for (const f of t.anchors.fronts) {
    const s = fronts.find(a => a.id === f.id);
    for (const k of ['door', 'wallA', 'wallB', 'u', 'n', 'span', 'yaw', 'doorZone', 'doorRects']) assert.deepEqual(f[k], s[k], `${f.id}.${k}`);
    assert.equal(f.x, s.door.x); assert.equal(f.z, s.door.z);
    assert.equal(f.address.fictional, true);
    assert.ok(Number.isSafeInteger(f.address.number) && f.address.number > 0);
    assert.ok(f.address.label.vi && f.address.label.en);
    assert.equal(f.street, s.street);
  }
  const addresses = t.anchors.fronts.map(f => `${f.street}:${f.address.number}`);
  assert.equal(new Set(addresses).size, 120);
  for (const a of t.anchors.pickups) {
    const s = stops.find(s => s.id === a.source.stopId);
    assert.ok(s); assert.equal(a.x, s.halt.x); assert.equal(a.z, s.halt.z);
    assert.ok(a.source.landmark && a.name.vi && a.name.en);
  }
});

test('G5a directed road simplification preserves endpoints, every shared junction and <=1 m error', async () => {
  const t = table(), roads = t.roads.segments;
  assert.equal(roads.length, ROADS_DT.length);
  assert.ok(Buffer.byteLength(JSON.stringify(t.roads)) <= 400 * 1024);
  const text = fs.readFileSync(path.join(root, 'content/v2/jobs_transport.json'), 'utf8');
  assert.ok(Buffer.byteLength(text.split('"roads": ')[1].split(',\n  "defaults"')[0]) <= 400 * 1024);
  const seen = new Map();
  for (const r of ROADS_DT) for (const p of r.pts) seen.set(pointKey(p), (seen.get(pointKey(p)) || 0) + 1);
  for (const s of ROADS_DT) {
    const r = roads.find(r => r.id === s.id);
    assert.ok([-1, 0, 1].includes(r.oneway));
    assert.equal(r.oneway, s.traffic?.oneway ?? 0);
    assert.deepEqual(r.points[0], s.pts[0]); assert.deepEqual(r.points.at(-1), s.pts.at(-1));
    const kept = new Set(r.points.map(pointKey));
    for (const p of s.pts) {
      assert.ok(Math.min(...r.points.slice(1).map((b, i) => segmentDistance(p, r.points[i], b))) <= 1 + 1e-9);
      if (seen.get(pointKey(p)) > 1) assert.ok(kept.has(pointKey(p)), `lost junction ${s.id}:${p}`);
    }
    assert.equal(r.componentIds.length, r.points.length);
    if (r.selectable) assert.ok(r.componentIds.every(c => c === t.roads.selectionComponent));
  }
  const forward = new Map(), reverse = new Map();
  function edge(a, b) {
    const x = pointKey(a), y = pointKey(b);
    if (!forward.has(x)) forward.set(x, new Set()); if (!forward.has(y)) forward.set(y, new Set());
    if (!reverse.has(x)) reverse.set(x, new Set()); if (!reverse.has(y)) reverse.set(y, new Set());
    forward.get(x).add(y); reverse.get(y).add(x);
  }
  for (const r of roads.filter(r => r.selectable)) for (let i = 1; i < r.points.length; i++) {
    if (r.oneway !== -1) edge(r.points[i - 1], r.points[i]);
    if (r.oneway !== 1) edge(r.points[i], r.points[i - 1]);
  }
  for (const graph of [forward, reverse]) {
    const visited = new Set(), queue = [[...graph.keys()][0]];
    for (let i = 0; i < queue.length; i++) { const key = queue[i]; if (visited.has(key)) continue; visited.add(key); queue.push(...graph.get(key)); }
    assert.equal(visited.size, graph.size, 'selected roads must be strongly connected without relying on excluded roads');
  }
  const { simplifyRoads } = await import('../../tools/v2/gen_g5_data.mjs');
  const synthetic = simplifyRoads([{ id: 1, c: 't', pts: [[0, 0], [1, .1], [2, 0]], traffic: { oneway: -1 } },
    { id: 2, c: 't', pts: [[1, .1], [1, 2]], traffic: { oneway: 0 } }]);
  assert.equal(synthetic.segments[0].oneway, -1);
  assert.deepEqual(synthetic.segments[0].points[1], [1, .1]);
});

test('G5a provenance verifies every attachment hash, map blob, four layout parses, defaults and D5 extraction', () => {
  const t = table(), d5 = read(`${input}/d5/data/minigames.json`);
  for (const [p, h] of Object.entries(t.provenance.inputs)) assert.equal(h, hash(fs.readFileSync(`${input}/${p}`)), p);
  const map = fs.readFileSync(path.join(root, 'js/mapdata.js'));
  assert.equal(t.provenance.map.sha256, hash(map));
  assert.equal(t.provenance.map.blob, crypto.createHash('sha1').update(`blob ${map.length}\0`).update(map).digest('hex'));
  assert.equal(t.provenance.noibo, read(`${input}/PROVENANCE.json`).noibo);
  const supplied = read(`${input}/defaults.json`);
  for (const [k, v] of Object.entries(supplied)) assert.deepEqual(t.defaults[k], v, k);
  for (const id of jobs) {
    const j = t.transportDetails[id], s = d5.jobs.find(j => j.id === id);
    assert.equal(j.gauges.length, s.gauges.length);
    assert.deepEqual(Object.keys(j.props).sort(), [...s.props].sort());
    assert.deepEqual(j.budget, read(`${input}/d5/data/budgets.json`).jobs[id]);
    assert.equal(j.layout.viewBox.length, 4);
    assert.ok(j.layout.elementCount > 20);
    assert.equal(j.layout.sha256, hash(fs.readFileSync(`${input}/d5/assets/layouts/${id}.svg`)));
    assert.ok(j.name.vi && j.name.en);
    for (const rank of ['hoc_viec', 'tho', 'tho_ca', 'chu']) assert.ok(j.ranks[rank].description.vi && j.ranks[rank].description.en);
    assert.ok(j.sounds.every(s => typeof s.existing === 'boolean'));
  }
  assert.equal(t.transportDetails.taxi.controls.pc.find(c => c.actionId === 'primary').key, 'E');
  assert.equal(t.defaults.vehicles.small_truck.vmax, 13.89);
  for (const row of t.provenance.defaults) {
    const value = row.path.slice(2).split('.').reduce((v, k) => v[k], t);
    assert.deepEqual(value, row.value, row.path); assert.ok(row.source && row.status);
  }
});
