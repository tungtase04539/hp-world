import test from 'node:test';
import assert from 'node:assert/strict';
import { createV2Kit } from '../../js/ui/v2kit.js';
import { createTransportFrame } from '../../js/jobs4/transport/frame.js';
import { mountXeOm } from '../../js/jobs4/transport/xe_om.js';
import { mountTaxi } from '../../js/jobs4/transport/taxi.js';
import { mountGiaoHang } from '../../js/jobs4/transport/giao_hang.js';
import { mountXeTai } from '../../js/jobs4/transport/xe_tai.js';
import { makeGiaoHangPlugin } from '../../js/shared/v2/jobs/transport/giao_hang.js';
import { makeXeTaiPlugin } from '../../js/shared/v2/jobs/transport/xe_tai.js';
import { loadTables } from './harness.mjs';
import { fakeDocument } from './g5aK_callers.test.mjs';

const tables = loadTables(), detail = loadTables(undefined, ['jobs_transport']).jobs_transport;
const jobs = ['xe_om', 'taxi', 'giao_hang', 'xe_tai'];
const slots = ['jobChip', 'leave', 'timer', 'quality', 'step', 'gaugeSide', 'hint', 'keycaps'];
const forbidden = ['remainingS', 'quality', 'header', 'body', 'footer', 'estimated', 'orientation', 'lang'];
function setup(jobId, lang = 'vi') {
  const doc = fakeDocument(); globalThis.document = doc;
  const host = doc.createElement('main'); doc.body.append(host); host.style.pointerEvents = 'auto';
  const actual = createV2Kit({ doc, tables, lang, tier: 1 }), calls = [], otherCalls = [], kinds = new WeakMap();
  // This forwarding spy is test-local. Every render and update uses REAL G14.
  const kit = { ...actual, ensureCss(...args) { assert.equal(args.length, 0); otherCalls.push('ensureCss'); return actual.ensureCss(); },
    glyph(id, options) { for (const key of forbidden) assert.equal(Object.hasOwn(options || {}, key), false, 'glyph:' + key); otherCalls.push('glyph'); return actual.glyph(id, options); }, render: Object.fromEntries(Object.entries(actual.render).map(([name, render]) => [name, props => {
    calls.push({ type: 'render', name, props }); const node = render(props); kinds.set(node, name); return node;
  }])), update(el, props) { calls.push({ type: 'update', name: kinds.get(el), props }); return actual.update(el, props); } };
  const released = { camera: 0, controls: 0, bounds: 0, scene: 0 }, actions = [], glyph = doc.createElement('svg');
  let contextActions, at = 0;
  const ports = { kit, table: detail, jobId, lang, jobGlyph: glyph, settings: { touch: false, tier: 1 },
    camera: { acquire: () => ({ apply() {}, release() { released.camera++; } }) },
    controls: { claimContextActions(a) { contextActions = a; return () => { released.controls++; contextActions = null; }; },
      onBoundsChange: () => () => released.bounds++, getDriveBounds({ width, height, leftHand }) {
        const w = height > width ? 164 : 212, y = height - 202;
        return { steering: { x: leftHand ? width - w - 20 : 20, y, width: w, height: 180 }, throttle: { x: leftHand ? 20 : width - w - 20, y: y - 5, width: w, height: 180 } };
      } },
    actions: { C1: () => actions.push('C1'), C2: () => actions.push('C2') }, onLeave: () => actions.push('leave'),
    clock: { now: () => at }, vehicle: { observe: () => ({ x: 0, z: 0, v: 0, h: 0 }) }, emit() {},
    scene: { acquire: () => ({ update() {}, dispose() { released.scene++; } }) } };
  return { doc, host, kit, calls, otherCalls, ports, released, actions, glyph, tick: n => { at = n; }, context: () => contextActions };
}
function assertKeys(calls) {
  for (const { name, props } of calls) {
    for (const key of forbidden) assert.equal(Object.hasOwn(props, key), false, `${name} must not receive ${key}`);
    const keys = Object.keys(props).sort();
    assert.deepEqual(keys, name === 'MiniGameFrame' ? ['bodyElement', 'footerElement', 'headerElement', 'title'] : name === 'ShiftTimer' ? ['remainingMs'] : ['value']);
  }
}
function assertWidgets(frame, timerText, qualityText) {
  assert.equal(frame.element.querySelectorAll('.v2k-shift-timer').length, 1);
  assert.equal(frame.element.querySelectorAll('.v2k-quality-meter').length, 1);
  assert.ok(frame.slot('timer').contains(frame.element.querySelector('.v2k-shift-timer')));
  assert.ok(frame.slot('quality').contains(frame.element.querySelector('.v2k-quality-meter')));
  assert.match(frame.slot('timer').textContent, timerText); assert.match(frame.slot('quality').textContent, qualityText);
  assert.equal(frame.element.querySelectorAll('[data-action="abandon"]').length, 0);
  assert.equal(frame.element.querySelectorAll('.v2k-mini-header')[0].querySelectorAll('.v2k-title').length, 1, 'only the QualityMeter title belongs inside the transport header');
  assert.equal(frame.element.children[0].children.length, 1, 'no kit-generated title/timer/meter beside the caller header');
  assert.equal(frame.element.children[0].children[0].className, 'g5t-layer');
}
for (const jobId of jobs) test(`G5aK real transport kit: ${jobId} values, stable slots, settings, root ownership and disposal`, () => {
  const s = setup(jobId), listeners = s.doc.listenerCount, previousFocus = s.doc.activeElement;
  const frame = createTransportFrame(s.host, s.ports);
  assert.doesNotThrow(() => frame.mount({ rank: 'hoc_viec', remainingS: 240, quality: 1.25 }));
  const root = frame.element; assert.ok(root.classList.contains('v2k-mini-game-frame')); assert.ok(root.classList.contains('g5t-frame'));
  const identity = Object.fromEntries(slots.map(k => [k, frame.slot(k)]));
  const layers = ['header', 'body', 'footer'].map(k => root.querySelector('.v2k-mini-' + k).children[0]);
  assertWidgets(frame, /04:00/, /1,25/);
  frame.update({ remainingS: 180, quality: 1 }); assertWidgets(frame, /03:00/, /1,00/);
  frame.update({ remainingS: -3 }); assert.match(frame.slot('timer').textContent, /00:00/);
  frame.update({ remainingS: NaN }); assert.match(frame.slot('timer').textContent, /—/);
  assert.equal(s.calls.filter(c => c.name === 'ShiftTimer').at(-1).props.remainingMs, null, 'invalid time explicitly clears merged props');
  for (const invalid of [Infinity, -Infinity, undefined, null]) {
    frame.update({ remainingS: 240 }); frame.update({ remainingS: invalid });
    assert.match(frame.slot('timer').textContent, /—/); assert.equal(s.calls.filter(c => c.name === 'ShiftTimer').at(-1).props.remainingMs, null);
  }
  frame.update({ remainingS: 179.2, step: '2 / 4', hint: 'Tới cổng' }); assert.match(frame.slot('timer').textContent, /03:00/);
  frame.update({ title: 'Ca cập nhật', remainingS: 59.01 }); assert.match(frame.slot('timer').textContent, /01:00/);
  for (const [width, height, touch, leftHand] of [[1280, 720, true, true], [390, 844, true, false], [844, 390, true, true], [1280, 720, false, false]]) {
    // Change input mode at a viewport supported by both layouts first.
    // A PC HUD deliberately refuses a 390px-high viewport.
    frame.resize({ width: 1280, height: 720 });
    frame.update({ settings: { touch, leftHand, night: true, reducedMotion: true } }); frame.resize({ width, height });
    assert.equal(frame.element, root); assert.equal(root.hidden, false);
    assert.ok(root.classList.contains('g5t-frame')); assert.equal(root.getAttribute('aria-label'), detail.transportDetails[jobId].name.vi);
    assert.deepEqual(Object.fromEntries(['theme', 'motion', 'hand', 'glass', 'input', 'layout'].map(k => [k, root.dataset[k]])), {
      theme: 'night', motion: 'reduced', hand: leftHand ? 'left' : 'right', glass: 'solid', input: touch ? 'touch' : 'keys', layout: touch ? height > width ? 'portrait' : 'landscape' : 'pc',
    });
    assert.equal(frame.slot('quality').dataset.orientation, touch ? 'horizontal' : 'vertical');
    for (const name of slots) assert.equal(frame.slot(name), identity[name]);
    for (const [i, name] of ['header', 'body', 'footer'].entries()) assert.equal(root.querySelector('.v2k-mini-' + name).children[0], layers[i]);
  }
  const label = frame.slot('quality').querySelectorAll('.g5t-estimate'); assert.equal(label.length, 1); assert.equal(label[0].textContent, 'Ước tính');
  assert.equal((frame.slot('quality').textContent.match(/Ước tính/g) || []).length, 1);
  assert.throws(() => frame.resize({ width: 120, height: 100 }), /transport_layout_no_space/);
  frame.update({ title: 'Ca ẩn' }); assert.equal(root.hidden, true, 'title repaint preserves a hidden frame');
  frame.resize({ width: 1280, height: 720 });
  const override = s.doc.createElement('button'); let disposedCaller = 0;
  override.dispose = s.glyph.dispose = () => disposedCaller++; frame.slot('hint', override);
  root.querySelector('[data-action="C1"]').click(); root.querySelector('[data-action="C2"]').click();
  frame.slot('leave').focus(); frame.slot('leave').click();
  assert.deepEqual(s.actions, ['C1', 'C2', 'leave']); assert.equal(s.doc.activeElement, previousFocus);
  assert.equal(s.host.children.length, 0); assert.equal(s.doc.listenerCount, listeners); assert.equal(s.host.style.pointerEvents, 'auto');
  assert.deepEqual(s.released, { camera: 1, controls: 1, bounds: 1, scene: 0 });
  assert.equal(s.glyph.parentNode, null); assert.equal(override.parentNode, null); assert.equal(disposedCaller, 0);
  const calls = s.calls.length;
  frame.dispose(); frame.update({ title: 'After', remainingS: 10 }); frame.resize({ width: 390, height: 844 }); frame.mount();
  assert.equal(s.calls.length, calls); assert.equal(s.host.children.length, 0); assert.equal(s.context(), null);
  assert.deepEqual(s.released, { camera: 1, controls: 1, bounds: 1, scene: 0 }); assert.deepEqual(s.otherCalls, ['ensureCss', 'glyph']); assertKeys(s.calls);
});
for (const jobId of jobs) test(`G5aK tick budget: ${jobId} ten seconds at 60 updates/s do not repaint unchanged HUD content`, () => {
  const s = setup(jobId), frame = createTransportFrame(s.host, s.ports); frame.mount({ remainingS: 240, quality: 1.25, hint: 'Giữ làn', step: '1 / 3' });
  const caps = frame.slot('keycaps'), firstCap = caps.children[0], count = caps.replaceCount;
  const texts = [frame.slot('step'), frame.slot('hint'), frame.slot('jobChip').querySelector('.g5t-title'), frame.slot('jobChip').querySelector('.g5t-rank'), frame.element.querySelector('[data-action="C1"]')];
  const writes = texts.map(el => el.textWrites); s.calls.length = 0;
  for (let i = 1; i <= 600; i++) frame.update({ remainingS: 240 - i / 60, quality: 1.25, hint: 'Giữ làn', step: '1 / 3' });
  const updates = Object.fromEntries(['ShiftTimer', 'QualityMeter', 'MiniGameFrame'].map(name => [name, s.calls.filter(c => c.type === 'update' && c.name === name).length]));
  assert.ok(updates.ShiftTimer > 0 && updates.ShiftTimer <= 11, JSON.stringify(updates));
  assert.equal(updates.QualityMeter, 0); assert.equal(updates.MiniGameFrame, 0);
  assert.equal(caps.replaceCount, count); assert.equal(caps.children[0], firstCap); assert.deepEqual(texts.map(el => el.textWrites), writes);
  assert.match(frame.slot('timer').textContent, /03:50/); assertKeys(s.calls);
  console.log(JSON.stringify({ jobId, ticks: 600, updates, keycapRebuilds: caps.replaceCount - count })); frame.dispose();
});
test('G5aK quality ownership: English estimate and orientation belong to the transport slot; overrides survive ticks', () => {
  const s = setup('taxi', 'en'), frame = createTransportFrame(s.host, s.ports); frame.mount({ remainingS: 240 });
  assert.equal(frame.slot('quality').querySelector('.g5t-estimate').textContent, 'Estimate');
  assert.equal((frame.slot('quality').textContent.match(/Estimate/g) || []).length, 1);
  const caps = s.doc.createElement('span'); frame.slot('keycaps', caps);
  frame.update({ settings: { touch: true, leftHand: true } }); frame.update({ quality: 1.25 });
  assert.equal(frame.slot('keycaps').children[0], caps); assert.equal(frame.slot('quality').dataset.orientation, 'horizontal');
  frame.update({ settings: { touch: false } }); assert.equal(frame.slot('quality').dataset.orientation, 'vertical');
  frame.dispose(); assert.equal(caps.parentNode, null); assertKeys(s.calls);
});
test('G5aK real kit rollback: a throwing contextual-action claim releases prior leases and caller glyph', () => {
  const s = setup('xe_om'), before = s.doc.listenerCount;
  s.ports.controls.claimContextActions = () => { throw Error('context_busy'); };
  const frame = createTransportFrame(s.host, s.ports); assert.throws(() => frame.mount(), /context_busy/);
  assert.equal(s.host.children.length, 0); assert.equal(s.doc.listenerCount, before); assert.equal(s.host.style.pointerEvents, 'auto');
  assert.equal(s.glyph.parentNode, null); assert.deepEqual(s.released, { camera: 1, controls: 0, bounds: 0, scene: 0 });
  frame.dispose(); frame.mount(); frame.update(); assert.equal(s.released.camera, 1);
});

// Minimum G5c/G5d harness ports: real mounts, tasks and kit; injected observation,
// clock, scene and resource leases. No host/G2/online or world authority claim.
function taskFor(jobId) {
  if (jobId === 'xe_om' || jobId === 'taxi') return { table: detail, task: { jobId, rank: 'hoc_viec', role: 'tai_xe', vehicleKind: jobId === 'taxi' ? 'car' : 'motorbike', rental: true,
    regularCustomer: false, passengerId: 'p1', initialObservation: { atMs: 0, x: 0, z: 0, v: 0, h: 0 }, weather: { rain: false },
    route: { points: [[0, 0], [0, 2000]], roadIds: [], distanceM: 2000 }, rideRoute: { points: [[0, 0], [0, 2000]], roadIds: [], distanceM: 2000 },
    pickup: { id: 'p', x: 0, z: 0 }, destination: { id: 'd', x: 0, z: 2000 }, potholes: [], etaS: 350, shiftSeconds: [240, 480], want: 'smooth', convoy: { size: 1, gapM: [6, 20] } } };
  const table = structuredClone(detail);
  table.roads.segments = [{ id: 90001, oneway: 0, selectable: true, componentIds: ['main', 'main'], points: [[0, 0], [0, 4000]] }];
  const anchor = (id, z) => ({ id, x: 0, z, zone: 'k1', selectable: true, name: { vi: id, en: id }, access: { roadId: 90001, segmentIndex: 0, t: z / 4000, x: 0, z, componentId: 'main', distanceM: 0 } });
  table.anchors.pickups = [anchor('pickup.fixture', 0)];
  table.anchors.fronts = [100, 230, 420, 850, 1200, 1700, 2100, 2500, 3000, 3500].map((z, i) => ({ ...anchor('f' + i, z), door: { x: 0, z }, address: { number: i + 1, fictional: true, label: { vi: 'Phố thử', en: 'Test street' } } }));
  const ctx = { jobs: loadTables(undefined, ['jobs']).jobs, weather: { rain: false }, vehicle: { kind: jobId === 'xe_tai' ? 'ba_gac' : 'bike' }, role: 'tai_xe',
    initialObservation: { atMs: 0, x: 0, z: 0, v: 0, h: 0 }, startAccess: table.anchors.pickups[0].access };
  if (jobId === 'xe_tai') ctx.port = { gate: { id: 'gate', x: 0, z: 0, h: 0 },
    bays: Array.from({ length: 6 }, (_, i) => ({ id: 'bay' + i, x: 0, z: 2000, h: 0, width: 3.2 })),
    docks: Array.from({ length: 2 }, (_, i) => ({ id: 'dock' + i, x: 0, z: 2000, h: 0, width: 2.6 })),
    loading: { id: 'load', x: 0, z: 0, h: 0, durationS: 8 }, route: { ok: true, points: [[0, 0], [0, 2000]], roadIds: [90001], distanceM: 2000 } };
  const task = (jobId === 'xe_tai' ? makeXeTaiPlugin(table) : makeGiaoHangPlugin(table)).makeTask(42, 'hoc_viec', ctx);
  assert.equal(task.jobId, jobId, JSON.stringify(task)); return { task, table };
}
for (const [jobId, mount] of Object.entries({ xe_om: mountXeOm, taxi: mountTaxi, giao_hang: mountGiaoHang, xe_tai: mountXeTai })) test(`G5aK real mount: ${jobId} mounts, updates three times and disposes with REAL G14`, async () => {
  const s = setup(jobId), before = s.doc.listenerCount;
  Object.assign(s.ports, taskFor(jobId));
  const api = await mount(s.host, s.ports);
  const expectedQuality = ['xe_om', 'taxi'].includes(jobId) ? '1,25' : '1,00';
  for (const at of [0, 503, 1009]) {
    s.tick(at); api.update(); assertWidgets(api.frame, at < 1000 ? /08:00/ : /07:59/, new RegExp(expectedQuality));
    assert.equal(api.frame.slot('quality').querySelector('.v2k-data').textContent, expectedQuality);
  }
  assert.match(api.frame.slot('timer').textContent, /07:59/);
  assert.equal(api.state.error, null); api.dispose(); api.dispose(); api.update();
  assert.equal(s.host.children.length, 0); assert.equal(s.doc.listenerCount, before); assert.equal(s.host.style.pointerEvents, 'auto');
  assert.deepEqual(s.released, { camera: 1, controls: 1, bounds: 1, scene: 1 }); assertKeys(s.calls);
});
