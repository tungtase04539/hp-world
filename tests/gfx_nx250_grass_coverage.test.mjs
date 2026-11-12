import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createGrass, createLawnSampler, grassBudget} from '../js/gfx/veg/grass.js';

const fixtureBytes = readFileSync(new URL('./fixtures/nx250/grass_coverage.json', import.meta.url));
const fixture = JSON.parse(fixtureBytes);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const matrixBytes = array => Buffer.from(array.buffer, array.byteOffset, array.byteLength);
const envelope = radius => radius + Math.SQRT2 * 4 + 0.05;
const cellOf = (x, z) => [Math.floor(x / 8), Math.floor(z / 8)];

function rowsOf(array) {
  const bytes = matrixBytes(array), rows = [];
  for (let k = 0; k < array.length; k += 16) {
    rows.push({x: array[k + 12], z: array[k + 14], bytes: bytes.subarray(k * 4, (k + 16) * 4)});
  }
  return rows;
}

function visibleSummary(rows, row) {
  const sorted = [...rows].sort((a, b) => Buffer.compare(a.bytes, b.bytes));
  const hash = createHash('sha256'), counts = [];
  const [cx, cz] = row.cell;
  // The only visibility oracle is the existing shader's distance support.
  for (const dz of fixture.recipes.offsets) for (const dx of fixture.recipes.offsets) {
    const x = cx * 8 + dx, z = cz * 8 + dz;
    const visible = sorted.filter(m => Math.hypot(m.x - x, m.z - z) < row.radius);
    const digest = sha(Buffer.concat(visible.map(m => m.bytes)));
    counts.push(visible.length);
    hash.update(JSON.stringify([x, z, visible.length, digest]) + '\n');
  }
  return {counts, sha256: hash.digest('hex')};
}

function deterministicSampler(kind, calls) {
  if (kind === 'dense') return () => { calls.roots++; return true; };
  assert.equal(kind, 'sparse');
  const hasCell = (x, z) => ((Math.floor(x / 8) - Math.floor(z / 8)) % 5 + 5) % 5 !== 0;
  const sample = (x, z) => {
    calls.roots++;
    return hasCell(x, z) && ((Math.imul(Math.floor(x * 5), 31) ^ Math.imul(Math.floor(z * 7), 17)) >>> 0) % 11 < 3;
  };
  sample.cellHasLawn = (x, z) => { calls.cells++; return hasCell(x, z); };
  return sample;
}

const runs = new Map();
async function capturedRuns() {
  if (runs.size) return runs;
  for (const profile of fixture.recipes.profiles) {
    for (const kind of fixture.recipes.samplers) {
      const calls = {roots: 0, cells: 0};
      const sample = kind === 'real' ? await createLawnSampler() : deterministicSampler(kind, calls);
      const grass = createGrass({profile, sample, groundHeight: () => fixture.recipes.groundHeight});
      try {
        for (const row of fixture.cases.filter(r => r.profile === profile && r.sampler === kind)) {
          const changed = grass.update(...row.camera);
          const array = grass.mesh.instanceMatrix.array.slice(0, grass.mesh.count * 16);
          const version = grass.mesh.instanceMatrix.version, stats = grass.stats();
          for (const dz of fixture.recipes.offsets) for (const dx of fixture.recipes.offsets) {
            assert.equal(grass.update(row.cell[0] * 8 + dx, row.cell[1] * 8 + dz), false, row.id);
          }
          assert.equal(grass.mesh.instanceMatrix.version, version, 'no upload within a cell');
          assert.deepEqual(grass.stats(), stats, 'no rebuild or eviction within a cell');
          runs.set(row.id, {array, rows: rowsOf(array), stats, changed, calls: {...calls}});
        }
      } finally { grass.dispose(); }
    }
  }
  return runs;
}

test('NX250 original fixture is compact and protects generation, sampling, material and texture sources', () => {
  assert.ok(fixtureBytes.length <= 64 * 1024);
  assert.match(fixture.source.gitSha, /^[0-9a-f]{40}$/);
  assert.match(fixture.source.sha256, /^[0-9a-f]{64}$/);
  const source = readFileSync(new URL('../js/gfx/veg/grass.js', import.meta.url), 'utf8');
  // Permit only the Promise-preserving public adapter needed by the export
  // contract; the original sampler implementation and all other prefix bytes
  // must still match the capture from the original module.
  const originalPrefix = source.replace(
    'export function createLawnSampler(options={}){return buildLawnSampler(options);}\nasync function buildLawnSampler(',
    'export async function createLawnSampler(');
  assert.equal(sha(originalPrefix.slice(0, originalPrefix.indexOf(' function update(x,z)'))), fixture.source.beforeUpdateSha256);
  assert.equal(sha(source.slice(source.indexOf(' mesh.count=count;'))), fixture.source.afterCompactionSha256);
  assert.equal(fixture.recipes.offsets.length, 9);
  assert.equal(fixture.recipes.offsets[0], 0);
  assert.ok(fixture.recipes.offsets.at(-1) > 7.99 && fixture.recipes.offsets.at(-1) < 8);
  assert.deepEqual(fixture.capTruncatedPoses, []);
  for (const profile of ['T3', 'T2']) {
    const dense = fixture.cases.filter(r => r.profile === profile && r.sampler === 'dense');
    assert.ok(dense.every(r => r.base.instances === dense[0].base.instances));
    assert.ok(dense[0].base.instances < grassBudget(profile).instances, 'full dense candidate set cannot hit the cap');
  }
});

for (const profile of ['T3', 'T2']) {
  test(`NX250 ${profile} dense origin removes at least 15 percent of total instances`, async () => {
    const row = fixture.cases.find(r => r.profile === profile && r.sampler === 'dense' && r.teleport === 'origin');
    const actual = (await capturedRuns()).get(row.id);
    assert.ok(actual.stats.instances * 100 <= row.base.instances * 85,
      `${profile}: at least 15% fewer instances required; original=${row.base.instances}, final=${actual.stats.instances}`);
    assert.equal(actual.stats.triangles, 4 * actual.stats.instances);
  });
}

test('NX250 original visible matrix multisets survive every 9 by 9 cell pose and real lawn pose', async () => {
  const actual = await capturedRuns();
  for (const row of fixture.cases) {
    const summary = visibleSummary(actual.get(row.id).rows, row);
    assert.deepEqual(summary.counts, row.visible.counts, row.id);
    assert.equal(summary.sha256, row.visible.sha256, `${row.id}: sorted, full 16-float visible matrices`);
  }
});

test('NX250 compaction keeps the original ordered matrix bytes and the continuous cell envelope', async () => {
  const actual = await capturedRuns();
  for (const row of fixture.cases) {
    const run = actual.get(row.id), limit = envelope(row.radius);
    assert.equal(run.rows.length, row.retained.instances, row.id);
    // This digest was captured from the original matrices filtered in order.
    // It certifies membership and every byte, without a copied grass generator.
    assert.equal(sha(matrixBytes(run.array)), row.retained.orderedSha256, `${row.id}: original retained sequence`);
    assert.equal(row.base.instances - run.rows.length, row.removed.instances, row.id);
    assert.ok(row.removed.instances > 0);
    assert.ok(row.removed.minCentreDistance > limit, `${row.id}: every removed root is outside the envelope`);
    assert.ok(row.removed.minCentreDistance - Math.SQRT2 * 4 > row.radius + 0.05,
      `${row.id}: triangle inequality covers every continuous position in the cell`);
    for (const m of run.rows) {
      assert.ok(Math.hypot(m.x - (row.cell[0] * 8 + 4), m.z - (row.cell[1] * 8 + 4)) <= limit,
        `${row.id}: classify stored Float32 root coordinates`);
    }
    for (const witness of row.witnesses) {
      const retained = run.rows.some(m => m.bytes.toString('hex') === witness.matrixHex);
      assert.equal(retained, witness.retained, `${row.id}: ${witness.kind}`);
    }
    assert.equal(run.stats.cachedCells, row.base.cachedCells, `${row.id}: candidate cells and eviction`);
    assert.equal(run.stats.rebuilds, row.base.rebuilds, row.id);
    assert.equal(run.stats.triangles, run.rows.length * 4);
    assert.equal(run.changed, true, row.id);
    assert.deepEqual(run.calls, row.base.sampleCalls, `${row.id}: original sampling and cell pruning`);
  }
  for (const profile of ['T3', 'T2']) {
    const real = fixture.cases.find(r => r.profile === profile && r.sampler === 'real');
    if (profile === 'T3') assert.ok(actual.get(real.id).stats.instances >= 2000, 'existing real-lawn minimum');
  }
});

test('NX250 exact edge witnesses keep the 0.05 metre guard and roots visible from the far side of a cell', async () => {
  const actual = await capturedRuns();
  for (const profile of ['T3', 'T2']) {
    const row = fixture.cases.find(r => r.profile === profile && r.sampler === 'dense' && r.teleport === 'origin');
    for (const kind of ['guard', 'far-edge', 'first-removed']) {
      const witness = row.witnesses.find(w => w.kind === kind);
      assert.ok(witness, `${profile}: ${kind} fixture`);
      const bytes = Buffer.from(witness.matrixHex, 'hex');
      const values = Array.from({length: 16}, (_, i) => bytes.readFloatLE(i * 4));
      const d = Math.hypot(values[12] - 4, values[14] - 4);
      if (kind === 'guard') assert.ok(d > row.radius + Math.SQRT2 * 4 && d <= envelope(row.radius));
      if (kind === 'first-removed') assert.ok(d > envelope(row.radius));
      if (kind === 'far-edge') {
        assert.ok(Math.hypot(values[12], values[14]) >= row.radius, 'invisible at rebuild position');
        assert.ok(Math.hypot(values[12] - witness.visibleAt[0], values[14] - witness.visibleAt[1]) < row.radius,
          'visible elsewhere in the same cell');
      }
      assert.equal(actual.get(row.id).rows.some(m => m.bytes.equals(bytes)), witness.retained);
    }
  }
});

test('NX250 one rebuild per floored cell, negative boundaries, mesh contract and profile defaults', async () => {
  const source = readFileSync(new URL('../js/gfx/veg/grass.js', import.meta.url), 'utf8');
  for (const pattern of ['export function createGrass\\(', 'export function createLawnSampler\\(', 'export function grassBudget\\(']) {
    assert.match(source, new RegExp(pattern, 'm'));
  }
  assert.equal(createLawnSampler.length, 0, 'optional sampler options stay compatible');
  const invalidSampler = createLawnSampler(null);
  assert.ok(invalidSampler instanceof Promise, 'sampler errors still reject asynchronously');
  await assert.rejects(invalidSampler, TypeError);
  for (const profile of ['T3', 'T2']) {
    const grass = createGrass({profile, sample: () => true, groundHeight: () => 2});
    try {
      let previous, rebuilds = 0;
      for (const position of [[0, 0], [7.999999, 7.999999], [8, 0], [8.000001, 0], [-0.000001, -0.000001], [-8, -8], [-8.000001, -8], [-16, -8], [0, 0]]) {
        const cell = cellOf(...position), changed = !previous || cell.some((v, i) => v !== previous[i]);
        grass.mesh.castShadow = true;
        assert.equal(grass.update(...position), changed);
        if (changed) rebuilds++;
        assert.equal(grass.stats().rebuilds, rebuilds);
        assert.equal(grass.mesh.castShadow, false);
        assert.deepEqual(grass.mesh.boundingSphere.center.toArray(), [cell[0] * 8 + 4, 2.2, cell[1] * 8 + 4]);
        previous = cell;
      }
      assert.ok(grass.mesh.isInstancedMesh);
      assert.equal(grass.mesh.name, 'gfx2_grass');
      assert.deepEqual(grass.mesh.userData, {gfxSys: 'veg', noCull: true, noMerge: true});
      assert.equal(grass.mesh.receiveShadow, false);
      assert.equal(grass.mesh.frustumCulled, true);
      assert.equal(grass.mesh.boundingSphere.radius, grassBudget(profile).radius + 20);
      assert.equal(grass.mesh.geometry.index.count / 3, 4);
      assert.equal(grass.mesh.instanceMatrix.count, grassBudget(profile).instances);
      const shader = {uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <normal_fragment_begin>\n#include <alphatest_fragment>'};
      grass.mesh.material.onBeforeCompile(shader);
      assert.equal(sha(shader.vertexShader), fixture.render[profile].vertexSha256);
      assert.equal(sha(shader.fragmentShader), fixture.render[profile].fragmentSha256);
      assert.equal(sha(grass.mesh.material.map.image.data), fixture.render[profile].textureSha256);
      assert.equal(grass.mesh.material.customProgramCacheKey(), fixture.render[profile].programKey);
      assert.deepEqual(Object.keys(shader.uniforms), ['uGrassDry']);
    } finally { grass.dispose(); }
  }
  assert.deepEqual(grassBudget('T3'), {instances: 27000, triangles: 108000, radius: 30, density: 289 / 64});
  assert.deepEqual(grassBudget('T2'), {instances: 12000, triangles: 48000, radius: 22, density: 169 / 64});
  for (const profile of ['T2M', 'T1', 'T0', 'unknown']) {
    const grass = createGrass({profile, sample: () => true});
    assert.equal(grass.mesh, null);
    grass.update(-1, 8);
    assert.deepEqual(grass.stats(), {instances: 0, triangles: 0, rebuilds: 0});
    assert.equal(grassBudget(profile).instances, 0);
  }
  const empty = createGrass();
  try { empty.update(0, 0); assert.equal(empty.mesh.count, 0); } finally { empty.dispose(); }
});
