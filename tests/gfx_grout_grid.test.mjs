import test from 'node:test';
import assert from 'node:assert/strict';
import { groutGridMetrics, groutGridPass, GROUT_MAX_PX } from '../tools/gfx/grout_grid.mjs';
import { halfOffset, quiltSeams } from '../tools/gfx/make_seamless.mjs';

const size = 1024, mod = (v, n) => (v % n + n) % n;
function grid({ xs = [0, 256, 512, 768], ys = [0, 256, 512, 768], erase = () => false } = {}) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const joint = xs.some(u => mod(x - u, size) < 2 && !erase(x, y)) || ys.some(v => mod(y - v, size) < 2);
    const value = joint ? 50 : 160 + (x * 7 + y * 13) % 12;
    data.set([value, value, value, 255], (y * size + x) * 4);
  }
  return { w: size, h: size, data, hasAlpha: false };
}
test('grout projection checks every circular pitch and every line, including offset edges', () => {
  assert.equal(GROUT_MAX_PX, 2);
  for (const image of [grid(), halfOffset(grid(), 29, 47)]) {
    const result = groutGridMetrics(image);
    assert.equal(result.pass, true, JSON.stringify(result.axes.map(({ projection, ...a }) => a)));
    assert.equal(groutGridPass(result), true);
    assert.ok(result.axes.every(a => a.positions.length === 4 && a.joints.every(j => j.checked > 0)));
  }
});
test('unequal slabs, a double-height row, missing grids and dead joints fail independently', () => {
  for (const bad of [grid({ xs: [0, 248, 512, 768] }), grid({ ys: [0, 256, 512] }), grid({ xs: [], ys: [] })]) {
    assert.equal(groutGridMetrics(bad).pass, false);
  }
  // Full-line projection remains regular: continuity must find these breaks.
  for (const erase of [(_x, y) => y > 320 && y < 448, (_x, y) => y < 48 || y > 976]) {
    const m = groutGridMetrics(grid({ erase: (x, y) => x >= 256 && x < 258 && erase(x, y) }));
    assert.equal(m.axes[0].periodic, true);
    assert.equal(m.axes[0].continuous, false);
    assert.equal(m.pass, false);
  }
  const optional = groutGridMetrics(grid({ xs: [], ys: [] }), { required: false });
  assert.equal(optional.applicable, false); assert.equal(optional.pass, null);
  assert.equal(groutGridPass(optional, { required: false }), true);
  assert.equal(groutGridPass(optional), false);
});
test('stored green flags cannot hide a failed numeric pitch or continuity measurement', () => {
  const valid = groutGridMetrics(grid());
  for (const change of [
    m => m.axes[0].gaps[0] += 3,
    m => m.axes[0].joints[0].maxMissingRun = 3,
    m => m.axes[0].joints[0].maxDeviation = 3,
    m => m.axes[0].joints[0].edgeDeviation = 3,
    m => m.axes[0].joints.pop(),
    m => m.intersections[0].contrast = 5,
    m => m.maxPx = 3,
  ]) { const m = structuredClone(valid); change(m); assert.equal(groutGridPass(m), false); }
});
test('grout quilting preserves joint phase and constrains both cuts to slab interiors', () => {
  const source = grid(), periods = [0, 1].map(() => ({ repeats: 4, snapped: 256 }));
  const fixed = quiltSeams(source, { band: 96, mortarWeight: 0, groutPeriods: periods });
  assert.equal(groutGridMetrics(fixed.image).pass, true);
  for (const cut of fixed.cuts) {
    assert.equal((cut.axis ? cut.donor.dy : cut.donor.dx) % 256, 0);
    assert.equal(cut.axis ? cut.donor.dx : cut.donor.dy, 0);
    assert.match(cut.constraint, /inside slab interiors/);
    for (const p of [...cut.left, ...cut.right]) assert.ok(Math.min(mod(p, 256), 256 - mod(p, 256)) > cut.clearance);
  }
  assert.throws(() => quiltSeams(source, { groutPeriods: [{ repeats: 3, snapped: 256 }, periods[1]], band: 96 }), /whole pitches/);
});
