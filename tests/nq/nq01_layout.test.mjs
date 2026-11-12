await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
const { ownModule } = await import('./fixtures/nq01/rooms.test.mjs');
const { cells } = await import('./fixtures/nq01/rooms.test.mjs');
const { validateCell } = await import('../../js/nq/contract.js');
const mod = await ownModule('layout');
function grid(cell = cells.nq_lop_hoc, opts) { assert.equal(typeof mod.createWalkGrid, 'function'); return mod.createWalkGrid(cell, opts); }

test('NQ01 fixtures satisfy the shared cell contract', () => {
  for (const cell of Object.values(cells)) assert.deepEqual(validateCell(cell), { ok: true, errors: [] });
});
test('NQ01 BFS reaches every pointsOut in both fictional cells', () => {
  let reached = 0;
  for (const cell of Object.values(cells)) {
    if (!mod.createWalkGrid) continue;
    const g = grid(cell), entry = mod.entryPoint(cell);
    for (const point of cell.pointsOut) { assert.ok(g.reachable(entry, point), cell.id + ':' + point.id); reached++; }
  }
  assert.equal(reached, Object.values(cells).reduce((n, cell) => n + cell.pointsOut.length, 0));
});
test('NQ01 grid freezes its public data, honours options and preserves the input', () => {
  const cell = structuredClone(cells.nq_hanh_lang), before = JSON.stringify(cell), g = grid(cell);
  assert.ok(Object.isFrozen(g)); assert.ok(Object.isFrozen(g.blocked));
  assert.equal(g.cols, 40); assert.equal(g.rows, 24); assert.equal(g.blocked.length, 960);
  assert.equal(grid(cell, { step: 0.5, radius: 0.1 }).cols, 20);
  assert.equal(g.canWalk(0.2, 1), false); assert.equal(g.canWalk({ x: 1, z: 1 }), true);
  assert.equal(g.canWalk(3.8, 2.5), false); assert.equal(g.canWalk(3.6, 2.5), true);
  assert.equal(g.canWalk(NaN, 1), false); assert.equal(g.canWalk(-1, 1), false);
  assert.equal(g.canWalk(cell.W + 1, 1), false); assert.equal(JSON.stringify(cell), before);
  for (const options of [{ step: 0 }, { step: NaN }, { radius: -1 }]) assert.throws(() => grid(cell, options), TypeError);
});
test('NQ01 zone and decor stay walkable, rotated solids use their footprint', () => {
  const cell = structuredClone(cells.nq_hanh_lang);
  for (const kind of ['zone', 'decor']) { cell.rects[0].o.kind = kind; assert.equal(grid(cell).canWalk(5, 2.5), true); }
  cell.rects[0].o = { rot: 90 };
  assert.equal(grid(cell).canWalk(5, 1.5), false);
  assert.equal(grid(cell).canWalk(3.8, 2.5), true);
});
test('NQ01 apron is refused, gradual steps reach the platform and respect all directions', () => {
  const g = grid();
  assert.equal(g.heightAt(8, 1), 0.8); assert.equal(g.heightAt(6.75, 3), 0.4);
  assert.equal(g.canStep({ x: 8, z: 2.1 }, { x: 8, z: 1.9 }), false);
  assert.equal(g.canStep({ x: 6.75, z: 2.1 }, { x: 6.75, z: 1.9 }), true);
  assert.equal(g.reachable({ x: 3, z: 5 }, { x: 8, z: 1 }), true);
  assert.equal(g.canStep({ x: 3, z: 2.5 }, { x: 7, z: 2.5 }), false, 'no jump through a solid');
  const cell = structuredClone(cells.nq_lop_hoc), steps = cell.rects.find(r => r.o.kind === 'steps');
  for (const dir of ['+x', '-x', '+z', '-z']) {
    steps.o.dir = dir; const r = grid(cell), low = dir.endsWith('x') ? { x: 6.15, z: 3 } : { x: 6.75, z: 2.2 };
    const high = dir.endsWith('x') ? { x: 7.35, z: 3 } : { x: 6.75, z: 3.8 };
    const sign = dir.startsWith('+') ? 1 : -1;
    assert.ok((r.heightAt(high) - r.heightAt(low)) * sign > 0.5, dir);
  }
});
test('NQ01 nearest walkable is deterministic and bounded', () => {
  const g = grid(cells.nq_hanh_lang), p = { x: 5, z: 2.5 };
  assert.equal(g.nearestWalkable(p, 0.1), null);
  const near = g.nearestWalkable(p, 2);
  assert.ok(g.canWalk(near)); assert.ok(Math.hypot(near.x - p.x, near.z - p.z) <= 2);
  assert.deepEqual(g.nearestWalkable(p, 2), near);
  assert.deepEqual(g.nearestWalkable({ x: 1, z: 1 }), { x: 1, z: 1, y: 0 });
});
test('NQ01 reciprocal entry stays within one metre of the link and moves inward', () => {
  assert.equal(typeof mod.entryPoint, 'function');
  const cell = cells.nq_lop_hoc, p = mod.entryPoint(cell, 'nq_hanh_lang');
  assert.ok(grid(cell).canWalk(p)); assert.ok(Math.hypot(p.x - 0.5, p.z - 4) < 1);
  assert.ok(Math.abs(p.x - 1.1) < 1e-8); assert.equal(p.yaw, 90);
  const exit = mod.entryPoint(cells.nq_hanh_lang);
  assert.ok(Math.abs(exit.z - 4.9) < 1e-8);
  const outward = structuredClone(cell); outward.pointsOut[0].yaw = -90;
  const safe = mod.entryPoint(outward, 'nq_hanh_lang');
  assert.ok(Math.abs(safe.x - 1.1) < 1e-8, 'a door facing outside still enters inward');
  assert.ok(grid(outward).canWalk(safe));
});
test('NQ01 link validation catches unknown targets, missing reciprocals and blocked approaches', () => {
  assert.equal(typeof mod.validateLinks, 'function');
  assert.deepEqual(mod.validateLinks(cells), []);
  let data = structuredClone(cells); data.nq_hanh_lang.pointsOut[1].o.to = 'nq_missing';
  assert.ok(mod.validateLinks(data).some(error => /unknown/.test(error)));
  data = structuredClone(cells); data.nq_lop_hoc.pointsOut.shift();
  assert.ok(mod.validateLinks(data).some(error => /reciprocal/.test(error)));
  data = structuredClone(cells); data.nq_lop_hoc.seats[0].o.approach = { x: 6, z: 4.2 };
  assert.ok(mod.validateLinks(data).some(error => /seat_a.*approach/.test(error)));
  data = structuredClone(cells); data.nq_hanh_lang.pointsOut[1].x = 5; data.nq_hanh_lang.pointsOut[1].z = 2.5;
  assert.ok(mod.validateLinks(data).some(error => /hall_class.*unreachable/.test(error)));
});
