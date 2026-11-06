import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('G15a directed right lane, bounded joins and first-halt arc normalization', async () => {
  const { offsetDrivePath, pathMeasure, pathPoint, projectPath, normalizeDrivePath, insideBox } = await import('../../js/shared/v2/world/geo.js');
  const points = [[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]];
  const lane = offsetDrivePath(points, [3, 3, 3, 3], 2);
  assert.ok(Array.isArray(lane)); assert.deepEqual(lane[0], lane.at(-1));
  // Travelling east, right is south (+z); travelling south, right is west (-x).
  const pm = pathMeasure(lane);
  assert.ok(projectPath(pm, 50, 1.4).distanceM < 1e-8);
  assert.ok(projectPath(pm, 98.6, 50).distanceM < 1e-8);
  const normalized = normalizeDrivePath(lane, [{ stopId: 's0', halt: { x: 50, z: 1.4 } }, { stopId: 's1', halt: { x: 98.6, z: 50 } }]);
  assert.equal(normalized.halts[0].haltArcM, 0);
  assert.ok(normalized.halts.every(h => h.haltDistanceM <= 1));
  assert.deepEqual(pathPoint(pathMeasure(normalized.drivePath), 0), pathPoint(pathMeasure(normalized.drivePath), normalized.driveLengthM));
  assert.equal(normalizeDrivePath(lane, [{ stopId: 'bad', halt: { x: -30, z: -30 } }]).code, 'halt_off_drive_path');
  assert.equal(insideBox({ c: [2, 3], u: [1, 0], hu: 3, hn: 1 }, 5, 4), true);
  assert.equal(insideBox({ c: [2, 3], u: [1, 0], hu: 3, hn: 1 }, 5.000001, 4), false);
  const narrow = offsetDrivePath([[0, 0], [10, 0], [10.01, .001], [0, 0]], [2, 7, 2], 2);
  assert.ok(Array.isArray(narrow)); assert.ok(narrow.flat().every(Number.isFinite));
  assert.equal(pathMeasure([[0, 0], [0, 0]]).ok, false);
  assert.equal(offsetDrivePath(points, [3], 2).ok, false);
});

test('G15a generator rejects placement/junction violations with source ids before any write', async () => {
  const { junctionIssues, publishFiles, requestKeyProof } = await import('../../tools/v2/gen_world_rows.mjs');
  const graph = { nodes: [{ x: 0, z: 0, out: [0, 2, 4] }, { x: 10, z: 10, out: [1, 3] }] };
  assert.equal(junctionIssues([{ id: 'stop.k1.bad', halt: { x: 10, z: 0 } }], graph)[0].id, 'stop.k1.bad');
  assert.deepEqual(junctionIssues([{ id: 'stop.k1.edge', halt: { x: 22, z: 0 } }], graph), []);
  assert.equal(requestKeyProof([{ id: 'obj.tea_stall.k7.03', kind: 'tea_stall' }]).ok, true);
  assert.equal(requestKeyProof([{ id: 'a'.repeat(90), kind: 'tea_stall' }]).ok, false);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'g15a-publish-'));
  try {
    const outputs = new Map([['content/v2/world_v2.json', '{"streetSeed":"v2-street-events"}\n']]);
    assert.equal(publishFiles(outputs, { root, check: false, issues: [{ id: 'stop.k1.bad', code: 'junction_clearance' }] }).ok, false);
    assert.equal(fs.existsSync(path.join(root, 'content')), false);
    assert.equal(publishFiles(outputs, { root, check: false, issues: [] }).ok, true);
    const before = fs.readFileSync(path.join(root, 'content/v2/world_v2.json'));
    assert.equal(publishFiles(outputs, { root, check: false, issues: [] }).ok, true);
    assert.deepEqual(fs.readFileSync(path.join(root, 'content/v2/world_v2.json')), before);
    assert.equal(publishFiles(outputs, { root, check: true, issues: [] }).ok, true);
    const changed = new Map([['content/v2/world_v2.json', '{}\n']]);
    assert.equal(publishFiles(changed, { root, check: true, issues: [] }).code, 'generated_drift');
    assert.deepEqual(fs.readFileSync(path.join(root, 'content/v2/world_v2.json')), before);
    assert.equal(publishFiles(new Map([['js/main.js', 'bad']]), { root, check: false, issues: [] }).code, 'forbidden_output');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('G15a directed compiler matches osmWay to current osmId and rejects illegal/mismatched ways', async () => {
  const { compileDriveRoute } = await import('../../tools/v2/gen_world_rows.mjs');
  const line = [[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]];
  const edges = [10, 11, 12, 13].map(osmId => ({ osmId, hw: 3 }));
  const bg = { edge: de => edges[de >> 1], allowed: () => true, pts: de => line.slice(de >> 1, (de >> 1) + 2), from: de => de >> 1, to: de => ((de >> 1) + 1) % 4 };
  const route = { id: 'fixture', name: { vi: 'Tuyến thử', en: 'Fixture route' }, stops: ['s0', 's1'], path: line,
    ways: edges.map((e, i) => ({ osmWay: e.osmId, dir: 'a→b', from: line[i] })) };
  const solution = { seq: [0, 2, 4, 6], line, segE: [0, 2, 4, 6] };
  const stops = [{ id: 's0', halt: { x: 50, z: 1.4 } }, { id: 's1', halt: { x: 98.6, z: 50 } }];
  const before = JSON.stringify({ route, solution, stops });
  const result = compileDriveRoute(route, solution, bg, stops);
  assert.deepEqual(result.issues, []); assert.equal(result.route.halts[0].haltArcM, 0);
  assert.deepEqual(result.route.directedEdges.map(e => e.osmWay), [10, 11, 12, 13]);
  assert.equal(JSON.stringify({ route, solution, stops }), before);
  assert.ok(compileDriveRoute(route, solution, { ...bg, allowed: () => false }, stops).issues.some(i => i.code === 'illegal_direction'));
  const mismatch = structuredClone(route); mismatch.ways[0].osmWay = 99;
  assert.ok(compileDriveRoute(mismatch, solution, bg, stops).issues.some(i => i.code === 'directed_way_mismatch'));
});

test('G15a all shared world exports are frozen and import without live services', async () => {
  for (const name of ['geo', 'schedule', 'street', 'objects']) {
    const api = await import(`../../js/shared/v2/world/${name}.js`);
    for (const [key, value] of Object.entries(api)) if (value && ['object', 'function'].includes(typeof value)) assert.ok(Object.isFrozen(value), `${name}.${key}`);
  }
});

test('G15a generated bench flag is strict, preserves sixteen rows, seats and frozen identities', async () => {
  const { generatedBenches } = await import('../../tools/v2/gen_world_rows.mjs');
  const source = fs.readFileSync(new URL('../../js/shared/benches.js', import.meta.url), 'utf8');
  const stone = Array.from({ length: 44 }, (_, i) => ({ id: `obj.bench.k1.${i}`, kind: 'bench', zone: 'k1', x: 3000 + i * 25, z: 3000, yaw: i / 10 }));
  const tea = Array.from({ length: 22 }, (_, i) => ({ id: `obj.tea_stall.k2.${i}`, kind: 'tea_stall', zone: 'k2', x: 3000 + i * 60, z: 4000, yaw: i / 10 }));
  const fixtures = { new: { bench: stone, tea_stall: tea } };
  const generated = generatedBenches(source, fixtures);
  assert.equal(generatedBenches(generated, fixtures), generated);
  const legacyBlock = s => s.match(/export const BENCHES = Object\.freeze\(\[[\s\S]*?\]\.map\(\(b\) => Object\.freeze\(b\)\)\);/)[0];
  assert.equal(legacyBlock(generated), legacyBlock(source));
  const original = await import('../../js/shared/benches.js');
  const candidate = await import('data:text/javascript;base64,' + Buffer.from(generated).toString('base64'));
  assert.equal(candidate.activeBenches(), candidate.BENCHES);
  assert.equal(candidate.BENCHES_V2.length, 82);
  assert.deepEqual(candidate.BENCHES, original.BENCHES);
  assert.ok(Object.isFrozen(candidate.BENCHES_V2));
  for (let i = 0; i < 82; i++) {
    const b = candidate.BENCHES_V2[i]; assert.ok(Object.isFrozen(b) && Object.isFrozen(b.seats) && b.seats.every(Object.isFrozen));
    if (i < 16) assert.equal(b, candidate.BENCHES[i]);
  }
  for (let q = 0; q < 200; q++) {
    const b = original.BENCHES[q % 16], x = b.x + (q * 23 % 19 - 9) / 3, z = b.z + (q * 31 % 17 - 8) / 3, r = q % 7;
    assert.deepEqual(candidate.nearestBench(x, z, r), original.nearestBench(x, z, r));
    assert.deepEqual(candidate.benchSeatWorld(q % 16, q % 4), original.benchSeatWorld(q % 16, q % 4));
  }
  for (const args of [[-1, 0], [16, 0], [.5, 0], [NaN, 0], [0, null], [0, [Infinity, 0]], ['0', 0]]) assert.deepEqual(candidate.benchSeatWorld(...args), original.benchSeatWorld(...args));
  for (const value of [1, 'true', null, undefined, false]) { candidate.setBenchesV2(value); assert.equal(candidate.activeBenches().length, 16); }
  candidate.setBenchesV2(true); assert.equal(candidate.activeBenches().length, 82);
  const p = candidate.benchSeatWorld(16, 1); assert.deepEqual({ x: p.x, z: p.z }, { x: 3000, z: 3000 });
  assert.equal(candidate.nearestBench(p.x, p.z, .01).i, 16);
  candidate.setBenchesV2(false); assert.equal(candidate.benchSeatWorld(16, 0), null);
});
