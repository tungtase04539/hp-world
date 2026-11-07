import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTables } from './harness.mjs';

// Only DOM ownership is simulated. The real transport adapter is under test;
// these checks do not stand in for G5g's future real createV2Kit integration.
class Element {
  constructor(doc, tag = 'div') {
    this.ownerDocument = doc; this.tagName = tag.toUpperCase(); this.children = [];
    this.style = {}; this.dataset = {}; this.attrs = {}; this.listeners = new Map(); this.parentNode = null;
    this.classList = { add() {} };
  }
  appendChild(el) { el.remove(); this.children.push(el); el.parentNode = this; return el; }
  append(...els) { els.forEach(el => this.appendChild(el)); }
  remove() { if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1); this.parentNode = null; }
  replaceChildren(...els) { [...this.children].forEach(el => el.remove()); this.append(...els); }
  contains(el) { return this === el || this.children.some(child => child.contains(el)); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn, options) { this.listeners.set(fn, { type, options }); }
  removeEventListener(type, fn) { this.listeners.delete(fn); }
  getBoundingClientRect() { return { width: 1280, height: 720 }; }
  focus() { this.ownerDocument.activeElement = this; }
}
function setup() {
  const doc = new Element(null, 'document'); doc.ownerDocument = doc; doc.createElement = tag => new Element(doc, tag);
  const host = new Element(doc), other = new Element(doc), glyph = new Element(doc, 'svg');
  const released = { camera: 0, controls: 0, bounds: 0 }, inputs = [];
  const ports = { jobId: 'xe_om', lang: 'en', settings: { touch: false }, jobGlyph: glyph,
    table: loadTables(undefined, ['jobs_transport']).jobs_transport,
    kit: { ensureCss() {}, update() {}, render: {
      MiniGameFrame: props => { const root = new Element(doc); root.append(props.headerElement, props.bodyElement, props.footerElement); return root; },
      QualityMeter: () => new Element(doc), ShiftTimer: () => new Element(doc),
    } },
    camera: { acquire: () => ({ apply() {}, release() { released.camera++; } }) },
    controls: { claimContextActions: () => () => released.controls++, onBoundsChange: () => () => released.bounds++ },
    actions: { C1: () => inputs.push('C1'), C2: () => inputs.push('C2') } };
  return { doc, host, other, glyph, ports, released, inputs };
}
const factory = async () => (await import('../../js/jobs4/transport/frame.js')).createTransportFrame;

test('G5a port: a controller-shaped kit fails explicitly and partial glyph ownership is rolled back', async () => {
  const create = await factory(), s = setup(); let fakeDispose = 0;
  s.ports.kit.render.MiniGameFrame = () => ({ dispose: () => fakeDispose++ });
  const frame = create(s.host, s.ports);
  assert.throws(() => frame.mount(), /transport_g14_slot_contract/);
  assert.equal(s.host.children.length, 0); assert.equal(s.doc.listeners.size, 0);
  assert.equal(s.glyph.parentNode, null); assert.equal(fakeDispose, 0);
  assert.doesNotThrow(() => { frame.dispose(); frame.mount(); frame.update({ quality: 1.2 }); });
});

test('G5a port: missing actual touch bounds fails and releases the camera and action claims', async () => {
  const create = await factory(), s = setup(); s.ports.settings.touch = true;
  const frame = create(s.host, s.ports);
  assert.throws(() => frame.mount(), /transport_drive_bounds_required/);
  assert.deepEqual(s.released, { camera: 1, controls: 1, bounds: 0 });
  assert.equal(s.host.children.length, 0); assert.equal(s.doc.listeners.size, 0);
  frame.dispose(); assert.equal(s.released.camera, 1);
});

test('G5a port: disposal tolerates a failing lease and preserves caller Elements moved to another host', async () => {
  const create = await factory(), s = setup();
  s.host.style.pointerEvents = 'auto';
  s.ports.camera.acquire = () => ({ apply() {}, release() { s.released.camera++; throw Error('host cleanup failure'); } });
  const frame = create(s.host, s.ports); frame.mount(); s.other.appendChild(s.glyph);
  assert.equal(s.host.style.pointerEvents, 'none');
  assert.doesNotThrow(() => frame.dispose()); frame.dispose();
  assert.deepEqual(s.released, { camera: 1, controls: 1, bounds: 1 });
  assert.equal(s.glyph.parentNode, s.other); assert.equal(s.host.children.length, 0); assert.equal(s.doc.listeners.size, 0);
  assert.equal(s.host.style.pointerEvents, 'auto');
});

test('G5a port: contextual keys intercept before global actions and caller hint content survives model updates', async () => {
  const create = await factory(), s = setup(), frame = create(s.host, s.ports);
  frame.mount({ rank: 'tho' });
  const [handler, metadata] = [...s.doc.listeners.entries()].find(([, row]) => row.type === 'keydown');
  assert.equal(metadata.options.capture, true);
  let prevented = 0;
  handler({ key: 'E', preventDefault() { prevented++; }, stopPropagation() {} });
  assert.deepEqual(s.inputs, ['C1']); assert.equal(prevented, 1);
  const hint = new Element(s.doc); frame.slot('hint', hint); frame.update({ quality: 1.2, hint: 'replacement model text' });
  assert.ok(frame.slot('hint').contains(hint));
  frame.dispose(); assert.equal(hint.parentNode, null);
});

test('G5a port: original D5 landscape control bounds leave eight pixels below the gauge', async () => {
  const create = await factory(), s = setup(); s.ports.settings.touch = true;
  s.host.getBoundingClientRect = () => ({ width: 844, height: 390 });
  const [steering, throttle] = s.ports.table.defaults.frame.touchReference.reserved.land.map(([x, y, width, height]) => ({ x, y, width, height }));
  s.ports.controls.getDriveBounds = () => ({ steering, throttle });
  const frame = create(s.host, s.ports); frame.mount();
  assert.equal(frame.element.hidden, false);
  const gauge = frame.layout.slots.gaugeSide, action = frame.layout.actions.C1;
  assert.ok(steering.y - gauge.y - gauge.height >= 8);
  assert.ok(throttle.y - action.y - action.height >= 12);
  frame.dispose();
});
