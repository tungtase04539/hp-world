import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(process.env.F1_MAP_INDEX || new URL('../js/map2/index.js', import.meta.url), 'utf8');
const region = (start, end) => source.slice(source.indexOf(start), source.indexOf(end));

function pinsHarness() {
  const stored = new Map();
  const state = { pins: [], visited: new Set(), style: 'clean', night: false, northUp: false, arrows: true, fog: true };
  let accent = '#a12030', note = 'Góc phố';
  const context = vm.createContext({
    state, saveKey: 'map-pins', local: vi => vi, prompt: () => note,
    localStorage: { getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value) },
    validPoint: p => Number.isFinite(p?.x) && Number.isFinite(p?.z),
    palette: () => ({ accent }), refreshPins() {}, drawLarge() {},
  });
  const api = vm.runInContext(
    region('function save()', 'const pos =') + '\n' +
    region('function addPin(', 'export function initMinimap(') + '\n({ save, load, addPin })', context);
  return { state, stored, ...api, accent: value => { accent = value; }, note: value => { note = value; } };
}

test('new pins keep the automatic colour through save/reload; legacy custom colours survive', () => {
  const h = pinsHarness();
  h.state.pins.push({ id: 'legacy', x: 10, z: 20, color: '#123456', note: 'Ghim cũ' });
  h.accent('#0072b2'); // Red–green palette active when this pin is created.
  h.addPin({ x: 20.4, z: 30.6 });
  assert.equal(h.state.pins[1].color, '', 'creating a pin must not freeze the current accent');
  assert.equal(h.state.pins[1].x, 20);
  assert.equal(h.state.pins[1].z, 31);
  assert.equal(JSON.parse(h.stored.get('map-pins')).pins[1].color, '');

  h.state.pins = [];
  h.accent('#c04080'); // Reload under the blue–yellow palette.
  h.load();
  assert.equal(h.state.pins[0].color, '#123456', 'existing explicit hex colours retain their meaning');
  assert.equal(h.state.pins[1].color, '', 'automatic colour must survive a reload in another palette');
  h.note(null);
  h.addPin({ x: 40, z: 50 });
  assert.equal(h.state.pins.length, 2, 'cancelling the note dialog does not create a pin');
});

test('production pin drawing follows live palette changes while preserving explicit stored colours', () => {
  const h = pinsHarness();
  h.addPin({ x: 0, z: 0 });
  h.state.pins.push({ id: 'legacy', x: 10, z: 10, color: '#123456', note: '' });
  Object.assign(h.state, { fog: false, layers: {}, custom: new Map(), points: new Map() });
  const painted = [];
  let accent = '#a12030';
  const ctx = vm.createContext({
    state: h.state, updateFilterFade() {}, createLabelPlacer: () => ({}), portraitLabelExclusions: () => [],
    worldToScreen: (x, z) => [x, z], drawFog() {}, drawRoute() {}, drawLabels() {}, mapLabel() {},
    quests: { discovered: new Set() }, LANDMARKS: [], NPC_DATA: [],
    pos: () => ({ x: 0, z: 0, yaw: 0 }), palette: () => ({ accent }), sem: n => ({ accent })[n],
    point: (_o, _x, _y, color) => painted.push(color),
  });
  const draw = vm.runInContext(region('function drawDynamic(', 'function drawCanvas(') + ';drawDynamic', ctx);
  const canvas = { save() {}, translate() {}, rotate() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {}, restore() {} };
  for (const color of ['#a12030', '#0072b2', '#c04080', '#a12030']) {
    accent = color;
    painted.length = 0;
    draw(canvas, 390, 540, 0, 0, 420, 0, true, false);
    assert.deepEqual(painted, [color, '#123456']);
  }
});
