import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {nearBuffer} from '../../tools/qa/cd12c/scope.mjs';

const roadIndices = [104, 406, 407, 590, 591, 592, 593];
const localizedExports = ['BRIDGE_WAYS', 'STREETS', 'INTERSECTIONS', 'MEDIANS'];
const sha256 = text => createHash('sha256').update(text).digest('hex');

// All inputs are explicit capture results or historical proof. No capture,
// filesystem access, mutation, or baseline refresh occurs in this checker.
export function assertRoadScope({historical, baseline, current, data, primitives, allowed, outsideBufferPin, outerPin}) {
  assert.deepEqual([...allowed], roadIndices, 'exact approved road indices');
  assert.equal(historical.captureCommit, outsideBufferPin.historicalRef, 'historical capture identity');
  assert.equal(baseline.buildingsFileSHA256, historical.buildingsFileSHA256, 'historical building-source provenance');
  assert.equal(outsideBufferPin.schema, 1, 'outside-buffer proof schema');
  assert.equal(outsideBufferPin.radiusM, 80, 'outside-buffer proof radius');

  assert.equal(data.ROADS_DT.length, baseline.entries.ROADS_DT.length, 'ROADS_DT length');
  assert.equal(current.entries.ROADS_DT.length, baseline.entries.ROADS_DT.length, 'ROADS_DT hash slots');
  assert.deepEqual(current.si, baseline.si, 'roadnet si must be retained even for retired entries');
  for (const [name, hash] of Object.entries(baseline.exports)) {
    if (name === 'ROADS_DT' || localizedExports.includes(name)) continue;
    assert.equal(current.exports[name], hash, `non-road export ${name}`);
  }
  for (let i = 0; i < data.ROADS_DT.length; i++) {
    if (!allowed.has(i)) assert.equal(current.entries.ROADS_DT[i], baseline.entries.ROADS_DT[i], `unapproved ROADS_DT[${i}]`);
  }
  for (const name of localizedExports) {
    assert.equal(current.entries[name].length, baseline.entries[name].length, `${name} length`);
    current.entries[name].forEach((hash, i) => {
      if (hash === baseline.entries[name][i]) return;
      const entry = data[name][i];
      const points = entry.pts || entry.p ||
        (Number.isFinite(entry.x) && Number.isFinite(entry.z) ? [[entry.x, entry.z]] : null) ||
        ((Array.isArray(entry) && typeof entry[0] === 'number') ? [entry] : entry);
      assert.ok(Array.isArray(points) && points.some(p => Array.isArray(p) && nearBuffer(p[0], p[1], 80)),
        `${name}[${i}] outside repaired ways`);
    });
  }

  for (const key of new Set([...Object.keys(current.tiles), ...Object.keys(baseline.tiles)])) {
    if (current.tiles[key] === baseline.tiles[key]) continue;
    const [x, z] = key.split(',').map(Number);
    let hit = false;
    for (let dx = 0; dx <= 450; dx += 15) for (let dz = 0; dz <= 450; dz += 15) {
      hit ||= nearBuffer(x * 450 + dx, z * 450 + dz, 95);
    }
    assert.ok(hit, `unexpected changed tile ${key}`);
  }

  const outer = {}, outside = {};
  for (const [key, rows] of Object.entries(primitives)) {
    outer[key] = rows.filter(row => row.points.some(([x, z]) => Math.hypot(x, z) > 1550))
      .map(row => row.hash).sort();
    // ANY outside vertex protects triangles crossing the 80 m boundary too.
    // Sorting a new hash array retains duplicates and leaves capture rows intact.
    const hashes = rows.filter(row => row.points.some(([x, z]) => !nearBuffer(x, z, 80)))
      .map(row => row.hash).sort();
    if (hashes.length) outside[key] = {count: hashes.length, sha256: sha256(JSON.stringify(hashes))};
  }
  assert.deepEqual(outer, outerPin, 'outer primitive pin beyond 1550 m');
  for (const key of new Set([...Object.keys(outside), ...Object.keys(outsideBufferPin.rows)])) {
    assert.deepEqual(outside[key], outsideBufferPin.rows[key], `outside 80 m primitive multiset ${key}`);
  }
  return {
    captureCommit: historical.captureCommit,
    historicalBuildingsFileSHA256: historical.buildingsFileSHA256,
    inputBuildingsFileSHA256: current.buildingsFileSHA256,
    outsideBuckets: Object.keys(outside).length,
    outsidePrimitives: Object.values(outside).reduce((n, row) => n + row.count, 0),
  };
}
