import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { remainingSpans } from '../tools/qa/e3c/e3c1_math.mjs';
import { checkE3c1Contracts, e3c1Slice } from './helpers/nx13_e3c1.mjs';

const root = path.resolve(process.env.E3C1_ROOT || '.');
const readSource = (p) => fs.readFileSync(path.join(root, p), 'utf8').replaceAll('\r\n', '\n');
const A = await import(pathToFileURL(path.join(root, 'js/anchorwalls.js')));
const cases = JSON.parse(readSource('tests/fixtures/nx13/geometry-cases.json'));
const approved = JSON.parse(readSource('tests/fixtures/nx13/slices.json'));
const wallFixture = approved.slices.find((s) => s.id === 'world-anchor-wall-run-regression');
const world = readSource('js/world.js');
const near = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-9, `${message}: ${a} vs ${b}`);

function assertStripSpans(api) {
  for (const { name, polys, expected } of cases.strip) {
    assert.deepEqual(api.cbStripSpans(0, 10, 0.3, polys), expected, `strip ${name}`);
    assert.deepEqual(remainingSpans(0, 10, 0.3, polys), expected, `independent reference ${name}`);
  }
}

test('E3c1 exact strip empty/enclosure/corner/tangent/overlap/concave', () => assertStripSpans(A));

test('E3c1 slivers, reversed polygon and rotated runtime-local strips', () => {
  for (const c of cases.strip.filter((c) => ['sliver', 'reversed'].includes(c.name))) assert.deepEqual(A.cbStripSpans(0, 10, 0.3, c.polys), c.expected);
  const angle = 0.73, c = Math.cos(angle), s = Math.sin(angle);
  const P = [[2, -1], [4, -1], [4, 1], [2, 1]];
  const rotated = P.map(([x, z]) => [100 + x * c + z * s, 50 - x * s + z * c]);
  const local = rotated.map(([x, z]) => [(x - 100) * c - (z - 50) * s, (x - 100) * s + (z - 50) * c]);
  const spans = A.cbStripSpans(0, 10, 0.3, [local]);
  assert.equal(spans.length, 2);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) assert.ok(Math.abs(spans[i][j] - [[0, 2], [4, 10]][i][j]) < 1e-12, 'rotated retained spans');
});

function mergedSpans(pieces) {
  const result = [];
  for (const p of [...pieces].sort((a, b) => a.s0 - b.s0)) {
    if (result.length && Math.abs(result.at(-1)[1] - p.s0) < 1e-9) result.at(-1)[1] = p.s1;
    else result.push([p.s0, p.s1]);
  }
  return result;
}

function assertGateGaps(api) {
  for (const { name, gates, expected } of cases.gate) {
    const pieces = api.cbWallPieces([], gates).filter((p) => p.name === 'cb_wall_dbp');
    const actual = mergedSpans(pieces);
    assert.equal(actual.length, expected.length, `gate ${name}: retained span count`);
    for (let i = 0; i < actual.length; i++) for (let j = 0; j < 2; j++) near(actual[i][j], expected[i][j], `gate ${name}`);
    for (const p of pieces) {
      near(p.L, p.s1 - p.s0, 'piece length');
      near(p.ax, 500 + p.s0, 'gate piece start'); near(p.bx, 500 + p.s1, 'gate piece end');
      near(p.az, -461, 'gate z'); near(p.bz, -461, 'gate z');
    }
    for (const [lo, hi] of expected) {
      if (lo > 0) assert.ok(pieces.some((p) => p.gateStart && Math.abs(p.s0 - lo) < 1e-9), 'gateStart retained');
      if (hi < 144) assert.ok(pieces.some((p) => p.gateEnd && Math.abs(p.s1 - hi) < 1e-9), 'gateEnd retained');
    }
  }
  // A gate at a real corner must cut both adjacent runs, in cumulative metres.
  const corner = Math.hypot(2.6, 72), length = corner + Math.hypot(3, 80) + Math.hypot(1.2, 52);
  const around = mergedSpans(api.cbWallPieces([], [[484, -540, 0, 8, 4]]).filter((p) => p.name === 'cb_wall_ltt'));
  assert.equal(around.length, 2, 'corner gate retained span count');
  for (const [i, j, expected] of [[0, 0, 0], [0, 1, corner - 5.02], [1, 0, corner + 5.02], [1, 1, length]]) near(around[i][j], expected, 'corner gate');
}

test('E3c1 gate gap coverage remains passing', () => assertGateGaps(A));

function assertWallContract(source) {
  const result = checkE3c1Contracts({ readSource: (p) => p === 'js/world.js' ? source : readSource(p) });
  const rows = result.rows.filter((r) => r.invariant.startsWith('walls.'));
  assert.ok(rows.length >= 4);
  for (const r of rows) assert.equal(r.pass, true, `${r.invariant}: ${r.reason}`);
}

// Execute ONLY the current cbWallRun slice against small geometry/scene doubles.
// This protects creation and collider behavior, not rendering or scene QA.
function assertWallBehavior(source) {
  const objects = [], colliders = [], clear = [];
  class BoxGeometry {
    constructor(...dims) { this.dims = dims; }
    translate() {} dispose() {}
  }
  class Mesh {
    constructor(geometry) { this.geometry = geometry; this.rotation = {}; this.position = { set: (...v) => { this.xyz = v; } }; }
  }
  const scene = { add: (mesh) => objects.push(mesh) };
  const run = new Function('THREE', 'cbFitFence', 'cbWallPieces', 'ROADS_DT', 'RB_PARCEL_DATA', 'cbOK', 'groundHeight', 'cbWallMat', 'scene', 'mat', 'addCollider', 'FEATURED_CLEAR', 'mergeGeometries',
    e3c1Slice(source, wallFixture) + '\nreturn cbWallRun;')(
    { Mesh, BoxGeometry }, A.cbFitFence, A.cbWallPieces, [], { RB_PARCELS: { gates: cases.wallRun.gates } },
    () => true, () => 0, () => null, scene, () => null, (...v) => colliders.push(v), clear, () => ({}));
  run(A.CB_WALLS.cb_wall_dbp, null, 'cb_wall_dbp');
  const expectedPieces = A.cbWallPieces([], cases.wallRun.gates).filter((p) => p.name === 'cb_wall_dbp');
  for (const [height, thickness, label] of [[2.6, 0.4, 'wall'], [0.55, 0.62, 'plinth'], [0.16, 0.58, 'cap']]) {
    const strips = objects.filter((o) => o.geometry.dims?.[1] === height);
    assert.equal(strips.length, expectedPieces.length, `${label} retained for every gate-cut piece`);
    near(strips.reduce((n, o) => n + o.geometry.dims[0], 0), cases.wallRun.retainedLength, `${label} retained length`);
    strips.forEach((o, i) => {
      const p = expectedPieces[i]; near(o.geometry.dims[0], p.L, `${label} width`);
      near(o.geometry.dims[2], thickness, `${label} thickness`);
      near(o.xyz[0], (p.ax + p.bx) / 2, `${label} x`); near(o.xyz[2], -461, `${label} z`);
    });
  }
  assert.equal(colliders.length, cases.wallRun.colliderXs.length, 'collider loop count');
  colliders.forEach(([x, z, radius], i) => { near(x, cases.wallRun.colliderXs[i], 'collider loop x'); near(z, -461, 'collider loop z'); assert.equal(radius, 3.2, 'collider radius'); });
  assert.equal(clear.length, colliders.length);
  clear.forEach(([x, z, r], i) => { near(x, colliders[i][0], 'FEATURED_CLEAR x'); near(z, colliders[i][1], 'FEATURED_CLEAR z'); assert.equal(r, 8); });
}

test('E3c1 unconditional creation / approved regression-only wall run / collider loop', () => {
  assertWallContract(world);
  assertWallBehavior(world);
});

test('E3c1 gate regression rejects a lost opening', () => {
  const body = A.cbWallPieces.toString(), before = 'if (gate[4] !== 4) continue;';
  assert.ok(body.includes(before));
  const mutated = new Function('CB_WALLS', 'cbFitFence', `return (${body.replace(before, 'if (true) continue;')});`)(A.CB_WALLS, A.cbFitFence);
  assert.throws(() => assertGateGaps({ cbWallPieces: mutated }), /gate opening across subdivision/);
});

test('E3c1 strip regression rejects a lost retained span', () => {
  const body = A.cbStripSpans.toString(), before = 'if (x1 - at >= 0.30)';
  assert.ok(body.includes(before));
  const mutated = new Function(`return (${body.replace(before, 'if (false)')});`)();
  assert.throws(() => assertStripSpans({ cbStripSpans: mutated }), /strip empty/);
});

for (const [name, before, after, reason] of [
  ['retained cap', 'scene.add(cap);', '', /cap retained/],
  ['collider radius', 'addCollider(px,pz,3.2)', 'addCollider(px,pz,3.3)', /collider radius/],
  ['collider loop', 'd+=14', 'd+=4', /collider loop count/],
]) test(`E3c1 wall regression rejects changed ${name}`, () => {
  const run = e3c1Slice(world, wallFixture);
  assert.ok(run.includes(before));
  const mutant = world.replace(run, run.replace(before, after));
  assert.throws(() => assertWallBehavior(mutant), reason);
  assert.throws(() => assertWallContract(mutant), /walls\.(collider-loop|regression-only)/);
});
