// tests/ds/shared_grid_quant.test.mjs — DeepSeek DS-1: unit tests for js/shared/grid.js and js/shared/quant.js.
// Expected values are written out by hand from the specs (ARCH §4.1 grid, §6.3 wire quantisation), NOT recomputed
// from the module under test, so any small behavioural change in either source file turns a test red.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CELL, ORIGIN, N, CELL_COUNT,
  cellX, cellZ, cellOf, cellCX, cellCZ, inGrid, cellBounds, cellCenter,
  neighbors, cellsInRange, areNeighbors, cellWithHysteresis, dist2,
} from '../../js/shared/grid.js';
import {
  POS_STEP, POS_MIN, POS_MAX, Y_STEP, Y_MAX, SPD_STEP, SPD_MAX, VEL_STEP,
  qPos, dqPos, qY, dqY, qYaw, dqYaw, qSpd, dqSpd, qVel, dqVel,
  packState, stateMode, stateFlags, angleDiff,
} from '../../js/shared/quant.js';

const close = (actual, expected, eps = 1e-9, msg) =>
  assert.ok(Math.abs(actual - expected) <= eps, msg ?? `${actual} != ${expected} (±${eps})`);

// ---------------------------------------------------------------------------------------------------------------------
// grid.js — constants
// ---------------------------------------------------------------------------------------------------------------------
test('grid constants: 128 m cells, origin -1600, 25 × 25 = 625', () => {
  assert.equal(CELL, 128);
  assert.equal(ORIGIN, -1600);
  assert.equal(N, 25);
  assert.equal(CELL_COUNT, 625);
});

// ---------------------------------------------------------------------------------------------------------------------
// grid.js — cellX / cellZ
// ---------------------------------------------------------------------------------------------------------------------
test('cellX/cellZ: floor division, half-open cells, clamped to 0..24', () => {
  assert.equal(cellX(-1600), 0);
  assert.equal(cellX(-1600.0001), 0, 'left of the grid clamps to 0');
  assert.equal(cellX(-1472.0001), 0);
  assert.equal(cellX(-1472), 1, 'an exact edge belongs to the next cell');
  assert.equal(cellX(-1344), 2);
  assert.equal(cellX(0), 12);
  assert.equal(cellX(63.999), 12);
  assert.equal(cellX(64), 13);
  assert.equal(cellX(1471.999), 23);
  assert.equal(cellX(1472), 24);
  assert.equal(cellX(1599.999), 24);
  assert.equal(cellX(1600), 24, 'right of the grid clamps to 24, never 25');
  assert.equal(cellX(1e9), 24);
  assert.equal(cellX(-1e9), 0);

  assert.equal(cellZ(-1600), 0);
  assert.equal(cellZ(-1472.0001), 0);
  assert.equal(cellZ(-1472), 1);
  assert.equal(cellZ(0), 12);
  assert.equal(cellZ(63.999), 12);
  assert.equal(cellZ(64), 13);
  assert.equal(cellZ(1599.999), 24);
  assert.equal(cellZ(1600), 24);
  assert.equal(cellZ(-1e9), 0);
});

// ---------------------------------------------------------------------------------------------------------------------
// grid.js — cellOf / cellCX / cellCZ
// ---------------------------------------------------------------------------------------------------------------------
test('cellOf packs cz into the high digits and cx into the low digits: cz*25 + cx', () => {
  assert.equal(cellOf(-1600, -1600), 0);
  assert.equal(cellOf(-1472, -1472), 26);
  assert.equal(cellOf(0, -1600), 12, 'x=cell 12, z=cell 0');
  assert.equal(cellOf(-1600, 0), 300, 'x=cell 0, z=cell 12');
  assert.equal(cellOf(0, 0), 312);
  assert.equal(cellOf(64, -64), 313);
  assert.equal(cellOf(1600, 1600), 624);
});

test('cellCX/cellCZ decode ids, and cz*N+cx round-trips all 625 cells', () => {
  assert.equal(cellCX(0), 0);
  assert.equal(cellCZ(0), 0);
  assert.equal(cellCX(24), 24);
  assert.equal(cellCZ(24), 0);
  assert.equal(cellCX(25), 0);
  assert.equal(cellCZ(25), 1);
  assert.equal(cellCX(312), 12);
  assert.equal(cellCZ(312), 12);
  assert.equal(cellCX(624), 24);
  assert.equal(cellCZ(624), 24);

  for (let id = 0; id < CELL_COUNT; id++) {
    const cx = cellCX(id);
    const cz = cellCZ(id);
    assert.ok(cx >= 0 && cx < N, `cx out of range for id ${id}: ${cx}`);
    assert.ok(cz >= 0 && cz < N, `cz out of range for id ${id}: ${cz}`);
    assert.equal(cz * N + cx, id, `decode/encode mismatch at ${id}`);
    // the centre of a cell must map back to that very cell
    assert.equal(cellOf(ORIGIN + (cx + 0.5) * CELL, ORIGIN + (cz + 0.5) * CELL), id);
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// grid.js — inGrid
// ---------------------------------------------------------------------------------------------------------------------
test('inGrid is half-open on the far edge and closed on the near edge', () => {
  assert.equal(inGrid(-1600, -1600), true);
  assert.equal(inGrid(0, 0), true);
  assert.equal(inGrid(1599.999, 1599.999), true);
  assert.equal(inGrid(1600, 0), false);
  assert.equal(inGrid(0, 1600), false);
  assert.equal(inGrid(1600, 1600), false);
  assert.equal(inGrid(-1600.0001, 0), false);
  assert.equal(inGrid(0, -1600.0001), false);
});

// ---------------------------------------------------------------------------------------------------------------------
// grid.js — cellBounds / cellCenter
// ---------------------------------------------------------------------------------------------------------------------
test('cellBounds returns [x0, z0, x1, z1] world metres and reuses the output array', () => {
  assert.deepEqual(cellBounds(0), [-1600, -1600, -1472, -1472]);
  assert.deepEqual(cellBounds(1), [-1472, -1600, -1344, -1472]);
  assert.deepEqual(cellBounds(24), [1472, -1600, 1600, -1472]);
  assert.deepEqual(cellBounds(25), [-1600, -1472, -1472, -1344]);
  assert.deepEqual(cellBounds(312), [-64, -64, 64, 64]);
  assert.deepEqual(cellBounds(624), [1472, 1472, 1600, 1600]);

  const out = [9, 9, 9, 9];
  const returned = cellBounds(25, out);
  assert.equal(returned, out, 'must write into the caller-provided array');
  assert.deepEqual(out, [-1600, -1472, -1472, -1344]);
});

test('cellCenter returns the middle of the cell and reuses the output array', () => {
  assert.deepEqual(cellCenter(0), [-1536, -1536]);
  assert.deepEqual(cellCenter(312), [0, 0]);
  assert.deepEqual(cellCenter(624), [1536, 1536]);

  const out = [9, 9];
  const returned = cellCenter(313, out);
  assert.equal(returned, out);
  assert.deepEqual(out, [128, 0]);
});

// ---------------------------------------------------------------------------------------------------------------------
// grid.js — neighbors
// ---------------------------------------------------------------------------------------------------------------------
test('neighbors: 3 × 3, self first, row-major at dz=-1,0,+1 and dx=-1,0,+1', () => {
  const out = new Array(9).fill(-1);

  let n = neighbors(312, out);
  assert.equal(n, 9);
  assert.deepEqual(out, [312, 286, 287, 288, 311, 313, 336, 337, 338]);

  n = neighbors(0, out); // top-left corner
  assert.equal(n, 4);
  assert.deepEqual(out.slice(0, n), [0, 1, 25, 26]);

  n = neighbors(624, out); // bottom-right corner
  assert.equal(n, 4);
  assert.deepEqual(out.slice(0, n), [624, 598, 599, 623]);

  n = neighbors(12, out); // top edge (z = 0)
  assert.equal(n, 6);
  assert.deepEqual(out.slice(0, n), [12, 11, 13, 36, 37, 38]);

  n = neighbors(300, out); // left edge (x = 0)
  assert.equal(n, 6);
  assert.deepEqual(out.slice(0, n), [300, 275, 276, 301, 325, 326]);
});

test('neighbors exhaustive: exact order, uniqueness and 4/6/9 count for all 625 cells', () => {
  const out = new Array(9).fill(-1);
  for (let id = 0; id < CELL_COUNT; id++) {
    const cx = cellCX(id);
    const cz = cellCZ(id);

    const expected = [id];
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dz === 0) continue;
        const x = cx + dx;
        const z = cz + dz;
        if (x >= 0 && x < N && z >= 0 && z < N) expected.push(z * N + x);
      }
    }

    const xChoices = (cx > 0 ? 1 : 0) + (cx < N - 1 ? 1 : 0) + 1;
    const zChoices = (cz > 0 ? 1 : 0) + (cz < N - 1 ? 1 : 0) + 1;

    const n = neighbors(id, out);
    assert.equal(n, xChoices * zChoices, `count at cell ${id}`);
    assert.equal(out[0], id, `self must be first at cell ${id}`);
    assert.deepEqual(out.slice(0, n), expected, `order at cell ${id}`);
    assert.equal(new Set(out.slice(0, n)).size, n, `duplicate at cell ${id}`);
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// grid.js — cellsInRange
// ---------------------------------------------------------------------------------------------------------------------
test('cellsInRange: a point is one cell; RADIUS 120 + 8 m hysteresis is 3 × 3', () => {
  const out = new Array(49).fill(-1);

  assert.equal(cellsInRange(0, 0, 0, out), 1);
  assert.equal(out[0], 312);

  assert.equal(cellsInRange(0, 0, 120, out), 9);
  assert.deepEqual(out.slice(0, 9), [286, 287, 288, 311, 312, 313, 336, 337, 338]);
  assert.equal(out.length, 49, 'must not resize the caller buffer');
});

test('cellsInRange: hysteresis widens across a cell edge; the default hyst is 8 m', () => {
  const out = new Array(49).fill(-1);

  // x = -64 is the left edge of cell x=12; with 8 m hysteresis cell x=11 is still touched.
  assert.equal(cellsInRange(-64, 0, 0, out), 2);
  assert.deepEqual(out.slice(0, 2), [311, 312]);

  assert.equal(cellsInRange(-64, 0, 0, out), 2, 'default hyst must be 8');
  assert.deepEqual(out.slice(0, 2), [311, 312]);

  assert.equal(cellsInRange(-64, 0, 0, out, 0), 1, 'hyst=0 must NOT widen');
  assert.deepEqual(out.slice(0, 1), [312]);
});

test('cellsInRange clamps at grid edges instead of wrapping', () => {
  const out = new Array(49).fill(-1);

  assert.equal(cellsInRange(-1600, -1600, 0, out, 8), 1);
  assert.deepEqual(out.slice(0, 1), [0]);

  assert.equal(cellsInRange(-1600, -1600, 120, out, 8), 4);
  assert.deepEqual(out.slice(0, 4), [0, 1, 25, 26]);

  assert.equal(cellsInRange(1600, 1600, 0, out, 8), 1);
  assert.deepEqual(out.slice(0, 1), [624]);

  assert.equal(cellsInRange(-1600, 0, 120, out, 8), 6);
  assert.deepEqual(out.slice(0, 6), [275, 276, 300, 301, 325, 326]);
});

test('cellsInRange caps a wide query at 7 × 7 around the centre cell', () => {
  const out = new Array(49).fill(-1);

  assert.equal(cellsInRange(0, 0, 1000, out, 8), 49);
  assert.equal(out[0], 234, 'z=9, x=9');
  assert.equal(out[48], 390, 'z=15, x=15');
  assert.equal(new Set(out.slice(0, 49)).size, 49);

  const expected = [];
  for (let z = 9; z <= 15; z++) for (let x = 9; x <= 15; x++) expected.push(z * N + x);
  assert.deepEqual(out.slice(0, 49), expected);
});

test('cellsInRange cap threshold is strictly > 6 cells (a 7-cell span is not narrowed)', () => {
  const out = new Array(49).fill(-1);

  // R = 377 + 8: x spans cells 10..16 (7 cells, left of centre), z spans 9..15. The guard is `> 6`, so x must
  // stay 10..16; a `>= 6` bug would narrow x to the centre's 9..15 and change the first id.
  assert.equal(cellsInRange(127, 0, 377, out, 8), 49);
  assert.equal(out[0], 9 * 25 + 10);
  assert.equal(out[48], 15 * 25 + 16);
});

test('cellsInRange caps x and z independently', () => {
  const out = new Array(49).fill(-1);

  // z near the top edge: z spans 0..4 (5 cells, below the cap); x spans 7..17 (11 cells) and is capped to 9..15.
  assert.equal(cellsInRange(0, -1600, 600, out, 8), 35);
  assert.equal(out[0], 0 * 25 + 9);
  assert.equal(out[34], 4 * 25 + 15);

  const expected = [];
  for (let z = 0; z <= 4; z++) for (let x = 9; x <= 15; x++) expected.push(z * N + x);
  assert.deepEqual(out.slice(0, 35), expected);
});

test('cellsInRange cap stays inside the grid at a corner', () => {
  const out = new Array(49).fill(-1);

  // R = 1008 reaches x -8..7 but the centre cell is 0, so the cap is clamped to x,z = 0..3.
  assert.equal(cellsInRange(-1600, -1600, 1000, out, 8), 16);
  assert.equal(out[0], 0);
  assert.equal(out[15], 3 * 25 + 3);

  const expected = [];
  for (let z = 0; z <= 3; z++) for (let x = 0; x <= 3; x++) expected.push(z * N + x);
  assert.deepEqual(out.slice(0, 16), expected);
});

// ---------------------------------------------------------------------------------------------------------------------
// grid.js — areNeighbors
// ---------------------------------------------------------------------------------------------------------------------
test('areNeighbors: true for self and the 8 surrounding cells, false at distance 2', () => {
  assert.equal(areNeighbors(312, 312), true, 'a cell is its own neighbour');
  assert.equal(areNeighbors(312, 311), true);
  assert.equal(areNeighbors(312, 313), true);
  assert.equal(areNeighbors(312, 287), true);
  assert.equal(areNeighbors(312, 337), true);
  assert.equal(areNeighbors(312, 286), true);
  assert.equal(areNeighbors(312, 338), true);

  assert.equal(areNeighbors(312, 314), false, 'dx = 2');
  assert.equal(areNeighbors(312, 289), false, 'dx = 2, dz = -1');
  assert.equal(areNeighbors(312, 362), false, 'dz = 2');
});

test('areNeighbors never wraps across grid rows', () => {
  assert.equal(areNeighbors(24, 25), false, 'x=24 → x=0 on the next row is NOT adjacent');
  assert.equal(areNeighbors(0, 24), false);
  assert.equal(areNeighbors(0, 1), true);
  assert.equal(areNeighbors(0, 25), true);
  assert.equal(areNeighbors(599, 600), false, 'row 23 x=24 vs row 24 x=0');
  assert.equal(areNeighbors(599, 624), true);
  assert.equal(areNeighbors(624, 623), true);
});

test('areNeighbors exhaustive (all 625² pairs) matches |Δcx| ≤ 1 and |Δcz| ≤ 1', () => {
  let bad = 0;
  let first = '';
  for (let a = 0; a < CELL_COUNT; a++) {
    for (let b = 0; b < CELL_COUNT; b++) {
      const expected = Math.abs(cellCX(a) - cellCX(b)) <= 1 && Math.abs(cellCZ(a) - cellCZ(b)) <= 1;
      if (areNeighbors(a, b) !== expected) {
        bad++;
        if (!first) first = `${a},${b}`;
      }
    }
  }
  assert.equal(bad, 0, `first mismatch at pair ${first}`);
});

// ---------------------------------------------------------------------------------------------------------------------
// grid.js — cellWithHysteresis
// ---------------------------------------------------------------------------------------------------------------------
test('cellWithHysteresis keeps prev inside [x0-h, x0+CELL+h) × [z0-h, z0+CELL+h)', () => {
  // prev = 311: cell x ∈ [-192, -64), z ∈ [-64, 64); hyst 8 → [-200, -56) × [-72, 72).
  assert.equal(cellWithHysteresis(311, -128, 0, 8), 311);
  assert.equal(cellWithHysteresis(311, -200, 0, 8), 311, 'lower bound inclusive');
  assert.equal(cellWithHysteresis(311, -200.0001, 0, 8), 310, 'just outside → recompute');
  assert.equal(cellWithHysteresis(311, -56.0001, 0, 8), 311, 'just inside upper bound');
  assert.equal(cellWithHysteresis(311, -56, 0, 8), 312, 'upper bound exclusive');
  assert.equal(cellWithHysteresis(311, -128, -72, 8), 311, 'lower z bound inclusive');
  assert.equal(cellWithHysteresis(311, -128, 72, 8), 336, 'upper z bound exclusive');

  // prev = 312: x ∈ [-64, 64), z ∈ [-64, 64)
  assert.equal(cellWithHysteresis(312, 71.999, 0, 8), 312);
  assert.equal(cellWithHysteresis(312, 72, 0, 8), 313, 'x upper bound exclusive');
  assert.equal(cellWithHysteresis(312, -72, 0, 8), 312);
  assert.equal(cellWithHysteresis(312, -72.001, 0, 8), 311);
  assert.equal(cellWithHysteresis(312, 0, 71.999, 8), 312);
  assert.equal(cellWithHysteresis(312, 0, 72, 8), 337, 'z upper bound exclusive');
});

test('cellWithHysteresis: invalid prev recomputes, and the default hyst is 8 m', () => {
  assert.equal(cellWithHysteresis(-1, 0, 0), 312);
  assert.equal(cellWithHysteresis(625, 0, 0), 312);
  assert.equal(cellWithHysteresis(1e9, 0, 0), 312);

  // -60 is 4 m outside cell 311 → kept with the default 8 m …
  assert.equal(cellWithHysteresis(311, -60, 0), 311);
  // … but with hyst=0 the point already belongs to cell 312.
  assert.equal(cellWithHysteresis(311, -60, 0, 0), 312);
});

test('cellWithHysteresis does not keep a stale cell after a large move', () => {
  assert.equal(cellWithHysteresis(0, 0, 0), 312);
  assert.equal(cellWithHysteresis(0, -1500, -1500), 0, 'still inside cell 0');
  assert.equal(cellWithHysteresis(0, -1500, -1400), 25, 'z moved to cell 12? no: cx=0, cz=1 → 25');
  assert.equal(cellWithHysteresis(624, -1600, -1600), 0);
  assert.equal(cellWithHysteresis(624, 1400, 1400), 598);
  assert.equal(cellWithHysteresis(312, 1600, 1600), 624);
});

// ---------------------------------------------------------------------------------------------------------------------
// grid.js — dist2
// ---------------------------------------------------------------------------------------------------------------------
test('dist2 returns squared distance without sqrt', () => {
  assert.equal(dist2(0, 0, 3, 4), 25);
  assert.equal(dist2(3, 4, 0, 0), 25);
  assert.equal(dist2(-3, -4, 0, 0), 25);
  assert.equal(dist2(5, 5, 5, 5), 0);
  assert.equal(dist2(1.5, -2.5, -1.5, 1.5), 25);
});

// ---------------------------------------------------------------------------------------------------------------------
// quant.js — constants
// ---------------------------------------------------------------------------------------------------------------------
test('quant constants: 5 cm position, 25 cm height, 2π/256 yaw, 0.125 speed, 0.25 velocity', () => {
  assert.equal(POS_STEP, 0.05);
  assert.equal(POS_MIN, -1638.4);
  close(POS_MAX, 1638.35, 1e-9);
  assert.equal(Y_STEP, 0.25);
  assert.equal(Y_MAX, 63.75);
  assert.equal(SPD_STEP, 0.125);
  assert.equal(SPD_MAX, 31.875);
  assert.equal(VEL_STEP, 0.25);
});

// ---------------------------------------------------------------------------------------------------------------------
// quant.js — position
// ---------------------------------------------------------------------------------------------------------------------
test('qPos: 5 cm step, clamp to [0,65535], NaN → 32768 (= 0 m)', () => {
  assert.equal(qPos(POS_MIN), 0);
  assert.ok(qPos(POS_MIN - 0.01) === 0, 'a hair below POS_MIN clamps to 0 (-0 tolerated)');
  assert.equal(qPos(-2000), 0);
  assert.equal(qPos(-1e9), 0);
  assert.equal(qPos(-Infinity), 0);

  assert.equal(qPos(POS_MIN + 0.02), 0, 'below half a step rounds down');
  assert.equal(qPos(POS_MIN + 0.03), 1, 'above half a step rounds up');
  assert.equal(qPos(POS_MIN + 0.05), 1);

  assert.equal(qPos(0), 32768);
  assert.equal(qPos(1638.3), 65534);
  assert.equal(qPos(1638.35), 65535);
  assert.equal(qPos(2000), 65535);
  assert.equal(qPos(1e9), 65535);
  assert.equal(qPos(Infinity), 65535);
  assert.equal(qPos(NaN), 32768, 'NaN must decode as 0 m, not wrap to an edge');
});

test('dqPos: centimetre rounding and exact end points', () => {
  assert.equal(dqPos(0), -1638.4);
  assert.equal(dqPos(1), -1638.35);
  assert.equal(dqPos(2), -1638.3);
  assert.equal(dqPos(20), -1637.4);
  assert.equal(dqPos(32768), 0);
  assert.equal(dqPos(65534), 1638.3);
  assert.equal(dqPos(65535), 1638.35);
  assert.equal(dqPos(qPos(NaN)), 0, 'NaN sentinel is 0 m');
});

test('qPos/dqPos round-trip is within half a step for in-range metres', () => {
  const metres = [-1638.4, -1500.03, -1024.5, -1.25, -0.01, 0, 0.01, 3.14159, 127.77, 512.5, 1000.01, 1638.35];
  for (const m of metres) {
    const back = dqPos(qPos(m));
    close(back, m, POS_STEP / 2 + 1e-9, `round-trip ${m} → ${back}`);
    close(back * 100, Math.round(back * 100), 1e-6, `dqPos must be centimetre-rounded: ${back}`);
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// quant.js — height
// ---------------------------------------------------------------------------------------------------------------------
test('qY: 25 cm step, clamped to [0,255], NaN → 0', () => {
  assert.equal(qY(NaN), 0);
  assert.equal(qY(-10), 0);
  assert.ok(qY(-0.125) === 0, '-0.5 step must not go negative (-0 tolerated)');
  assert.equal(qY(0), 0);
  assert.equal(qY(0.1249), 0);
  assert.equal(qY(0.125), 1, 'half a step rounds up');
  assert.equal(qY(0.375), 2, '1.5 steps round up');
  assert.equal(qY(63.75), 255);
  assert.equal(qY(63.875), 255);
  assert.equal(qY(1000), 255);
  assert.equal(qY(Infinity), 255);
});

test('dqY: exact multiples of 25 cm for all 256 codes', () => {
  assert.equal(dqY(0), 0);
  assert.equal(dqY(1), 0.25);
  assert.equal(dqY(17), 4.25);
  assert.equal(dqY(255), 63.75);
  for (let q = 0; q <= 255; q++) assert.equal(dqY(q), q / 4);
});

test('qY/dqY round-trip within half a step', () => {
  for (const m of [0, 0.1, 1.1, 2.9, 10.2, 31.6, 63.7]) {
    close(dqY(qY(m)), m, Y_STEP / 2 + 1e-12, `height ${m}`);
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// quant.js — yaw
// ---------------------------------------------------------------------------------------------------------------------
test('qYaw: 256 bins over a full turn, periodic, non-finite → 0', () => {
  assert.equal(qYaw(0), 0);
  assert.equal(qYaw(2 * Math.PI), 0);
  assert.equal(qYaw(-2 * Math.PI), 0);
  assert.equal(qYaw(4 * Math.PI), 0);

  assert.equal(qYaw(0.4 * (2 * Math.PI / 256)), 0);
  assert.equal(qYaw(0.6 * (2 * Math.PI / 256)), 1);
  assert.equal(qYaw(Math.PI / 2), 64);
  assert.equal(qYaw(-Math.PI / 2), 192);
  assert.equal(qYaw(Math.PI), 128);
  assert.equal(qYaw(-Math.PI), 128);
  assert.equal(qYaw(3 * Math.PI / 2), 192);

  for (const a of [0.1, 1.234, -2.5, 3.0]) {
    assert.equal(qYaw(a), qYaw(a + 2 * Math.PI), `period +2π at ${a}`);
    assert.equal(qYaw(a), qYaw(a - 2 * Math.PI), `period -2π at ${a}`);
  }

  assert.equal(qYaw(2 * Math.PI - 1e-9), 0, 'rounding up to 256 must wrap to 0, not clamp');
  assert.equal(qYaw(NaN), 0);
  assert.equal(qYaw(Infinity), 0);
  assert.equal(qYaw(-Infinity), 0);
});

test('dqYaw maps bins to [-π, π) with the half-open π boundary', () => {
  assert.equal(dqYaw(0), 0);
  close(dqYaw(1), 2 * Math.PI / 256);
  close(dqYaw(64), Math.PI / 2);
  close(dqYaw(192), -Math.PI / 2);
  assert.equal(dqYaw(128), -Math.PI, 'π folds to -π');
  close(dqYaw(255), -2 * Math.PI / 256);
  assert.equal(dqYaw(256), 0, 'the mask makes 256 equal 0');
  assert.equal(dqYaw(-1), dqYaw(255));

  for (let q = 0; q < 256; q++) {
    const a = dqYaw(q);
    assert.ok(a >= -Math.PI && a < Math.PI, `q=${q} out of [-π, π): ${a}`);
  }
});

test('qYaw/dqYaw round-trip is within half a bin (π encodes as -π)', () => {
  for (const a of [0, 0.01, -0.01, 0.7, -2.2, 3.0, -3.1, Math.PI / 2, -Math.PI / 2]) {
    const back = dqYaw(qYaw(a));
    const raw = Math.abs(back - a);
    const d = Math.min(raw, 2 * Math.PI - raw);
    assert.ok(d <= Math.PI / 256 + 1e-9, `yaw ${a} → ${back} (error ${d})`);
  }
  assert.equal(dqYaw(qYaw(Math.PI)), -Math.PI);
});

// ---------------------------------------------------------------------------------------------------------------------
// quant.js — speed and velocity
// ---------------------------------------------------------------------------------------------------------------------
test('qSpd: 0.125 m/s step, clamped to [0,255], NaN → 0', () => {
  assert.equal(qSpd(NaN), 0);
  assert.equal(qSpd(-1), 0);
  assert.equal(qSpd(0), 0);
  assert.equal(qSpd(0.0624), 0);
  assert.equal(qSpd(0.0625), 1, 'half a step rounds up');
  assert.equal(qSpd(0.1875), 2, '1.5 steps round up');
  assert.equal(qSpd(16), 128);
  assert.equal(qSpd(31.875), 255);
  assert.equal(qSpd(31.9375), 255);
  assert.equal(qSpd(1e9), 255);
  assert.equal(qSpd(Infinity), 255);
});

test('dqSpd: exact multiples of 0.125 m/s', () => {
  assert.equal(dqSpd(0), 0);
  assert.equal(dqSpd(1), 0.125);
  assert.equal(dqSpd(16), 2);
  assert.equal(dqSpd(128), 16);
  assert.equal(dqSpd(255), 31.875);
});

test('qSpd/dqSpd round-trip within half a step', () => {
  for (const v of [0, 0.02, 0.3, 3.0, 7.0, 16, 31.8]) {
    close(dqSpd(qSpd(v)), v, SPD_STEP / 2 + 1e-12, `speed ${v}`);
  }
});

test('qVel: signed 0.25 m/s step, clamped to [-128,127] (never wraps), NaN → 0', () => {
  assert.equal(qVel(NaN), 0);
  assert.equal(qVel(0), 0);
  assert.equal(qVel(0.125), 1, '0.5 step rounds up');
  assert.ok(qVel(-0.125) === 0, '-0.5 rounds to 0, not -1 (-0 tolerated)');
  assert.equal(qVel(-0.375), -1, '-1.5 rounds to -1');
  assert.equal(qVel(0.25), 1);
  assert.equal(qVel(-0.25), -1);
  assert.equal(qVel(31.75), 127);
  assert.equal(qVel(31.875), 127, '127.5 must clamp to 127');
  assert.equal(qVel(-32), -128);
  assert.equal(qVel(-32.125), -128, '-128.5 must clamp to -128');
  assert.equal(qVel(1e9), 127);
  assert.equal(qVel(-1e9), -128);
});

test('dqVel: exact signed multiples of 0.25 m/s', () => {
  assert.equal(dqVel(0), 0);
  assert.equal(dqVel(1), 0.25);
  assert.equal(dqVel(-1), -0.25);
  assert.equal(dqVel(64), 16);
  assert.equal(dqVel(127), 31.75);
  assert.equal(dqVel(-128), -32);
});

test('qVel/dqVel round-trip within half a step for in-range speeds', () => {
  for (const v of [-31.9, -30.1, -3.3, -0.2, 0, 0.2, 4.7, 12.3, 31.7]) {
    close(dqVel(qVel(v)), v, VEL_STEP / 2 + 1e-12, `velocity ${v}`);
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// quant.js — packed state (3 mode bits + 5 flag bits)
// ---------------------------------------------------------------------------------------------------------------------
test('packState/stateMode/stateFlags keep all 3 + 5 bits for every 8 × 32 combination', () => {
  for (let mode = 0; mode < 8; mode++) {
    for (let flags = 0; flags < 32; flags++) {
      const s = packState(mode, flags);
      assert.ok(Number.isInteger(s) && s >= 0 && s <= 255, `state byte out of range: ${s}`);
      assert.equal(s, mode | (flags << 3));
      assert.equal(stateMode(s), mode);
      assert.equal(stateFlags(s), flags);
    }
  }
});

test('packState masks its arguments instead of letting bits bleed', () => {
  assert.equal(packState(8, 0), 0);
  assert.equal(packState(15, 0), 7);
  assert.equal(packState(-1, 0), 7);
  assert.equal(packState(0, 32), 0);
  assert.equal(packState(0, 33), 8);
  assert.equal(packState(0, -1), 248);
  assert.equal(packState(7, 31), 255);
  assert.equal(packState(7, 255), 255);
});

test('stateMode/stateFlags split all 256 state bytes exactly, with mode in the low 3 bits', () => {
  for (let s = 0; s < 256; s++) {
    assert.equal(stateMode(s), s & 7);
    assert.equal(stateFlags(s), s >> 3);
    assert.equal(stateMode(s) + stateFlags(s) * 8, s);
  }
  assert.equal(stateMode(-1), 7);
  assert.equal(stateFlags(-1), 31);
  assert.equal(stateMode(255), 7);
  assert.equal(stateFlags(255), 31);
  assert.equal(stateFlags(248), 31);
  assert.equal(stateFlags(247), 30);
  assert.equal(stateMode(250), 2);
});

// ---------------------------------------------------------------------------------------------------------------------
// quant.js — angleDiff
// ---------------------------------------------------------------------------------------------------------------------
test('angleDiff returns the smallest signed difference in (-π, π]', () => {
  assert.equal(angleDiff(0, 0), 0);
  assert.ok(angleDiff(0.1, 0.1 + 2 * Math.PI) === 0, 'full turns cancel (-0 tolerated)');
  close(angleDiff(0.1, 0), 0.1);
  close(angleDiff(0, 0.1), -0.1);

  assert.equal(angleDiff(Math.PI, 0), Math.PI);
  assert.equal(angleDiff(-Math.PI, 0), Math.PI, 'the -π boundary folds to +π');
  assert.equal(angleDiff(0, Math.PI), Math.PI);
  assert.equal(angleDiff(0, -Math.PI), Math.PI);

  close(angleDiff(3 * Math.PI / 2, 0), -Math.PI / 2);
  close(angleDiff(0, 3 * Math.PI / 2), Math.PI / 2);
  close(angleDiff(4 * Math.PI + 0.1, 0), 0.1);
  close(angleDiff(0, 4 * Math.PI + 0.1), -0.1);
  close(angleDiff(Math.PI + 1e-12, 0), -Math.PI + 1e-12, 1e-9);
});

test('angleDiff stays in (-π, π] and is antisymmetric away from the boundary', () => {
  const samples = [-20, -7.5, -3.2, -2.9, -1, -0.001, 0, 0.001, 1, 2.9, 3.2, 7.5, 20];
  for (const a of samples) {
    assert.equal(angleDiff(a, a), 0, `angleDiff(${a},${a})`);
    for (const b of samples) {
      const d = angleDiff(a, b);
      assert.ok(d > -Math.PI && d <= Math.PI, `range for ${a},${b}: ${d}`);
      if (Math.abs(Math.abs(d) - Math.PI) > 1e-9) {
        close(angleDiff(b, a), -d, 1e-12, `antisymmetry for ${a},${b}`);
      }
    }
  }
});
