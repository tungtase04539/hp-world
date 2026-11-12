import test from 'node:test';
import assert from 'node:assert/strict';
import { createLightGrid, irradianceFor } from '../js/gfx/light/lightgrid.js';
import { LAMP_TYPES, lampActivity } from '../js/gfx/light/lamps.js';

const origin = { x: 0, y: 0, z: 0 };
const lamp = (id, x, extra = {}) => ({ id, type: 'L_HPS_COBRA', x, y: 9.4, z: 0, seed: 0, ...extra });
const tick = (grid, realDt = 2) => grid.update({ playerPos: origin, night: 1, realDt });
function makeGrid(t, lamps, spill = []) {
  const grid = createLightGrid({ profile: 'T3', caps: { cpuOnly: true } });
  t.after(() => grid.dispose());
  grid.setSources({ lamps, spill });
  tick(grid);
  return grid;
}
function uniformStorage(grid) {
  return Object.entries(grid.uniforms).map(([name, uniform]) => ({
    name, uniform, value: uniform.value,
    vectors: Array.isArray(uniform.value) ? [...uniform.value] : [],
  }));
}
function assertStorage(grid, storage) {
  for (const { name, uniform, value, vectors } of storage) {
    assert.equal(grid.uniforms[name], uniform, name + ' uniform identity');
    assert.equal(uniform.value, value, name + ' value identity');
    for (let i = 0; i < vectors.length; i++) assert.equal(value[i], vectors[i], name + ' vector identity');
  }
}
function assertNearest(grid, ordered) {
  const { gfx4c_lampPos: positions, gfx4c_lampColor: colors, gfx4c_lampShape: shapes } = grid.uniforms;
  assert.equal(positions.value.length, 4);
  assert.equal(colors.value.length, 4);
  assert.equal(shapes.value.length, 4);
  for (let i = 0; i < 4; i++) {
    const source = ordered[i];
    if (!source) {
      assert.deepEqual(positions.value[i].toArray(), [0, 0, 0, 0], 'disabled position ' + i);
      assert.deepEqual(colors.value[i].toArray(), [0, 0, 0, 0], 'disabled color ' + i);
      assert.deepEqual(shapes.value[i].toArray(), [0, 180, 0, 1], 'disabled shape ' + i);
      continue;
    }
    const type = LAMP_TYPES[source.type];
    const color = source.color || (source.hps ? LAMP_TYPES.L_HPS_COBRA.color : type.color);
    const intensity = source.on === false ? 0 : (source.intensity ?? 1);
    assert.deepEqual(positions.value[i].toArray(), [source.x, source.y, source.z, 1], 'nearest position ' + i);
    assert.deepEqual(colors.value[i].toArray(), [...color.map(c => c * intensity * type.intensity0), 1], 'nearest color ' + i);
    const outer = type.cone?.outerDeg ?? 180;
    assert.deepEqual(shapes.value[i].toArray(), [type.cone?.innerDeg ?? outer * .7, outer, type.bat ?? 0, source.radius ?? type.radius ?? 2], 'nearest shape ' + i);
  }
}
function assertRows(t, grid, lamps, spill = []) {
  const reference = makeGrid(t, lamps, spill);
  assert.equal(grid.stats().staticSplats, reference.stats().staticSplats, 'current static row count');
  for (const point of [[0, 0, 0], [3, 0, 0], [0, 0, 2], [5, 1.5, 0, -1, 0, 0]]) {
    assert.deepEqual(grid.sample(...point), reference.sample(...point), 'current static sample at ' + point.join(','));
  }
}
function countedLamp(id, x, z = 0) {
  const reads = { x: 0, z: 0 };
  const source = lamp(id, x, { z });
  Object.defineProperties(source, {
    x: { enumerable: true, get() { reads.x++; return x; } },
    z: { enumerable: true, get() { reads.z++; return z; } },
  });
  return { source, reads };
}

for (const replace of ['splice', 'assignment']) {
  test('NX283 same-array ' + replace + ' refreshes static rows and T3 nearest lamps', t => {
    const lamps = [lamp('old', 10)];
    const grid = makeGrid(t, lamps), storage = uniformStorage(grid);
    const before = grid.sample(0, 0, 0), renders = grid.stats().staticRenders;
    assert.equal(grid.uniforms.gfx4c_lampPos.value[0].x, 10);
    const next = lamp('new', 3);
    if (replace === 'splice') lamps.splice(0, 1, next);
    else lamps[0] = next;
    grid.setSources({ lamps });
    tick(grid);
    assert.equal(grid.uniforms.gfx4c_lampPos.value[0].x, 3);
    assertNearest(grid, [next]);
    assert.equal(grid.stats().staticRenders, renders + 1);
    assert.notDeepEqual(grid.sample(0, 0, 0), before);
    assertRows(t, grid, lamps);
    assertStorage(grid, storage);
    lamps.length = 0;
    grid.setSources({ lamps });
    tick(grid);
    assertNearest(grid, []);
    assert.equal(grid.stats().staticSplats, 0);
    assert.deepEqual(grid.sample(0, 0, 0), [0, 0, 0]);
    assertStorage(grid, storage);
  });
}

test('NX283 append rebuilds the nearest four with stable id ties and unchanged storage', t => {
  const lamps = [lamp('old', 10)], grid = makeGrid(t, lamps), storage = uniformStorage(grid);
  const before = grid.sample(0, 0, 0);
  const b = lamp('b', 1), a = lamp('a', -1), c = lamp('c', 0, { z: 2 });
  const d = lamp('d', 0, { z: -3 }), e = lamp('e', 5);
  lamps.push(b, a, c, d, e);
  grid.setSources({ lamps });
  tick(grid);
  assertNearest(grid, [a, b, c, d]);
  assert.equal(grid.stats().staticSplats, 6);
  assert.notDeepEqual(grid.sample(0, 0, 0), before);
  assertRows(t, grid, lamps);
  const renders = grid.stats().staticRenders;
  for (let i = 0; i < 20; i++) tick(grid, .1);
  assert.equal(grid.stats().staticRenders, renders, 'stable frames do not redraw static rows');
  assertNearest(grid, [a, b, c, d]);
  assertStorage(grid, storage);
});

test('NX283 shrink removes former nearest rows and disables unused specular slots', t => {
  const lamps = Array.from({ length: 5 }, (_, i) => lamp('row-' + i, i + 1));
  const grid = makeGrid(t, lamps), before = grid.sample(0, 0, 0);
  lamps.splice(0, 4);
  grid.setSources({ lamps });
  tick(grid);
  assertNearest(grid, [lamps[0]]);
  assert.equal(grid.stats().staticSplats, 1);
  assert.notDeepEqual(grid.sample(0, 0, 0), before);
  assertRows(t, grid, lamps);
});

test('NX283 clear using the same array disables all four specular positions and static rows', t => {
  const lamps = Array.from({ length: 4 }, (_, i) => lamp('row-' + i, i + 1));
  const grid = makeGrid(t, lamps), storage = uniformStorage(grid);
  lamps.splice(0);
  grid.setSources({ lamps });
  tick(grid);
  assertNearest(grid, []);
  assert.equal(grid.stats().staticSplats, 0);
  assert.deepEqual(grid.sample(0, 0, 0), [0, 0, 0]);
  assertStorage(grid, storage);
});

test('NX283 coordinate, type and id mutation at reset moves a lamp across index cells', t => {
  const moving = lamp('far', 135), nearby = [10, 11, 12, 13].map(x => lamp('near-' + x, x));
  const lamps = [...nearby, moving], grid = makeGrid(t, lamps), before = grid.sample(0, 0, 0);
  assertNearest(grid, nearby);
  Object.assign(moving, { id: 'moved', type: 'L_LED_COBRA', x: 3, y: 7.5, z: 2 });
  grid.setSources({ lamps });
  tick(grid);
  assertNearest(grid, [moving, ...nearby.slice(0, 3)]);
  assert.notDeepEqual(grid.sample(0, 0, 0), before);
  assertRows(t, grid, lamps);
});

test('NX283 explicit lamp reset invalidates static rows even with an unchanged source hash', t => {
  const source = lamp('pole', 0, { type: 'L_POLE_ARM', y: 6.2, hps: false });
  const lamps = [source], grid = makeGrid(t, lamps), before = grid.sample(0, 0, 0);
  const renders = grid.stats().staticRenders;
  // The alternate source color is read by sourceRow but is absent from hashSources.
  source.hps = true;
  grid.setSources({ lamps });
  tick(grid);
  assert.equal(grid.stats().staticRenders, renders + 1, 'setter invalidates independently of the hash');
  assertNearest(grid, lamps);
  assert.notDeepEqual(grid.sample(0, 0, 0), before);
  assertRows(t, grid, lamps);
  grid.setSources({ lamps });
  tick(grid);
  assert.equal(grid.stats().staticRenders, renders + 2, 'an identical explicit reset still invalidates');
  assertRows(t, grid, lamps);
});

test('NX283 new-array reset clears old sources and borrows the new source objects', t => {
  const old = [lamp('old', 10)], grid = makeGrid(t, old), storage = uniformStorage(grid);
  const next = [lamp('next', 3, { intensity: .5, color: [1, .4, .2] })];
  grid.setSources({ lamps: next });
  tick(grid);
  assertNearest(grid, next);
  assertRows(t, grid, next);
  old[0].x = 1;
  old[0].color = [0, 1, 0];
  next[0].intensity = .75;
  next[0].color[1] = .6;
  tick(grid);
  assertNearest(grid, next);
  assertRows(t, grid, next);
  grid.setSources({ lamps: [] });
  tick(grid);
  assertNearest(grid, []);
  assert.deepEqual(grid.sample(0, 0, 0), [0, 0, 0]);
  assertStorage(grid, storage);
});

test('NX283 spill-only and empty setters keep the lamp index intact', t => {
  const { source, reads } = countedLamp('retained', 6);
  const lamps = [source], grid = makeGrid(t, lamps), storage = uniformStorage(grid);
  const before = grid.sample(0, 0, 2), beforeSetter = { ...reads };
  const spill = [{ id: 'opening', type: 'S_SHOP_TUBE', x: 0, y: 0, z: 0, dirX: 0, dirZ: 1, seed: 0 }];
  grid.setSources({ spill });
  assert.deepEqual(reads, beforeSetter, 'spill setter does not traverse lamp coordinates');
  tick(grid);
  assertNearest(grid, lamps);
  assert.equal(grid.stats().staticSplats, 2);
  assert.notDeepEqual(grid.sample(0, 0, 2), before);
  assertRows(t, grid, lamps, spill);
  const afterSpill = { ...reads };
  grid.setSources({ spill: [] });
  grid.setSources();
  grid.setSources({});
  assert.deepEqual(reads, afterSpill, 'clearing spill and empty setters leave the index intact');
  tick(grid);
  assertNearest(grid, lamps);
  assertRows(t, grid, lamps);
  const renders = grid.stats().staticRenders;
  grid.setSources({});
  tick(grid);
  assert.equal(grid.stats().staticRenders, renders);
  assertStorage(grid, storage);
});

test('NX283 activity warm-up updates borrowed colors without rebuilding the spatial index', t => {
  const near = [1, 2, 3, 4].map(x => lamp('near-' + x, x));
  // This source is outside both the static footprint and the nearest query's
  // visited cells. Its coordinates are read once by hashing, once per static
  // row refresh, and once more only if the whole index is constructed again.
  const { source, reads } = countedLamp('distant', 225, 225), lamps = [...near, source];
  const grid = createLightGrid({ profile: 'T3', caps: { cpuOnly: true } });
  t.after(() => grid.dispose());
  grid.setSources({ lamps });
  assert.deepEqual(reads, { x: 1, z: 1 }, 'explicit reset constructs the index once');
  tick(grid);
  const storage = uniformStorage(grid), initial = grid.sample(0, 0, 0);
  for (let seconds = 0; seconds <= 75; seconds++) {
    for (const row of lamps) Object.assign(row, lampActivity({ sunEl: -5, realSeconds: seconds, lamp: row }));
    const beforeReads = { ...reads }, beforeRenders = grid.stats().staticRenders;
    tick(grid, .1);
    const rowRefreshes = grid.stats().staticRenders - beforeRenders;
    assert.deepEqual(reads, { x: beforeReads.x + 1 + rowRefreshes, z: beforeReads.z + 1 + rowRefreshes }, 'no index rebuild at warm-up second ' + seconds);
    assertNearest(grid, near);
    assertStorage(grid, storage);
    if (seconds === 0) assert.notDeepEqual(grid.uniforms.gfx4c_lampColor.value[0].toArray().slice(0, 3), LAMP_TYPES.L_HPS_COBRA.color.map(c => c * LAMP_TYPES.L_HPS_COBRA.intensity0));
  }
  tick(grid);
  assertRows(t, grid, lamps);
  assert.deepEqual(grid.sample(0, 0, 0), initial, 'fully warmed borrowed sources restore the static sample');
  const renders = grid.stats().staticRenders;
  for (let i = 0; i < 20; i++) {
    const beforeReads = { ...reads };
    tick(grid, .1);
    assert.deepEqual(reads, { x: beforeReads.x + 1, z: beforeReads.z + 1 });
  }
  assert.equal(grid.stats().staticRenders, renders);
  near[0].on = false;
  tick(grid);
  assertNearest(grid, near);
  assertRows(t, grid, lamps);
  near[0].on = true;
  near[0].intensity = .5;
  near[0].color = [1, .5, .25];
  tick(grid);
  assertNearest(grid, near);
  assertRows(t, grid, lamps);
  assertStorage(grid, storage);
});

test('NX283 provided CPU grid and irradiance exports retain their behavior', t => {
  assert.equal(createLightGrid({ profile: 'T0' }), null);
  const grid = makeGrid(t, []);
  assert.equal(grid.info().profile, 'T3');
  assert.equal(grid.info().caps.cpuOnly, true);
  assert.equal(grid.info().format, 'RGBA16F');
  assert.deepEqual(grid.sample(0, 0, 0), [0, 0, 0]);
  const type = { headH: 2, intensity0: 8, cone: { omni: true } };
  assert.equal(irradianceFor(type, 0, 0, 0, 0, 1, 0), 2);
  assert.equal(irradianceFor(type, 0, 0, 0, 0, -1, 0), 0);
  assert.equal(irradianceFor(type, 0, 2, 0, 0, 1, 0), 0);
});
