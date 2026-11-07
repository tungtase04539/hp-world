import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadTables } from './harness.mjs';

class El {
  constructor(doc, tag = 'div') { this.ownerDocument = doc; this.tagName = tag.toUpperCase(); this.children = []; this.parentNode = null; this.style = { setProperty(k, v) { this[k] = v; } }; this.dataset = {}; this.attrs = {}; this.listeners = new Map(); this.className = ''; this.hidden = false; }
  appendChild(el) { el.remove(); this.children.push(el); el.parentNode = this; return el; }
  append(...els) { for (const el of els) this.appendChild(el); }
  remove() { if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1); this.parentNode = null; }
  replaceChildren(...els) { for (const el of [...this.children]) el.remove(); this.append(...els); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(k, fn) { if (!this.listeners.has(k)) this.listeners.set(k, new Set()); this.listeners.get(k).add(fn); }
  removeEventListener(k, fn) { this.listeners.get(k)?.delete(fn); }
  dispatchEvent(e) { for (const fn of this.listeners.get(e.type) || []) fn(e); }
  contains(el) { return this === el || this.children.some(c => c.contains(el)); }
  focus() { this.ownerDocument.activeElement = this; }
  getBoundingClientRect() { return { x: 0, y: 0, width: 390, height: 844 }; }
  get classList() { return { add: (...v) => { this.className = [...new Set([...this.className.split(' '), ...v])].filter(Boolean).join(' '); }, remove: (...v) => { this.className = this.className.split(' ').filter(x => !v.includes(x)).join(' '); } }; }
}
function setup() {
  const doc = new El(null, 'document'); doc.ownerDocument = doc; doc.createElement = tag => new El(doc, tag); doc.activeElement = new El(doc, 'button');
  const host = new El(doc); const calls = [], updates = [];
  const render = Object.fromEntries(['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].map(name => [name, props => {
    calls.push({ name, props }); const el = new El(doc); el.className = `v2k-${name}`;
    if (name === 'MiniGameFrame') { assert.ok(props.headerElement instanceof El); assert.ok(props.bodyElement instanceof El); assert.ok(props.footerElement instanceof El); el.append(props.headerElement, props.bodyElement, props.footerElement); }
    return el;
  }]));
  const kit = Object.freeze({ render: Object.freeze(render), update: (el, props) => { assert.ok(el instanceof El); updates.push({ el, props }); }, glyph: () => new El(doc, 'svg'), ensureCss: () => calls.push({ name: 'ensureCss' }) });
  const ownership = { camera: 0, controls: 0 }, cameras = [], actions = [];
  let bounds = { steering: { x: 12, y: 632, width: 180, height: 200 }, throttle: { x: 198, y: 632, width: 180, height: 200 } };
  const ports = { kit, table: loadTables(undefined, ['jobs_transport']).jobs_transport, jobId: 'xe_tai', lang: 'vi',
    settings: { touch: true, leftHand: false, reducedMotion: false, night: false, shiftsPlayed: 0 },
    controls: { getDriveBounds: () => bounds, claimContextActions() { ownership.controls++; return () => ownership.controls--; } },
    camera: { acquire() { ownership.camera++; return { apply: (desc, options) => cameras.push({ desc, options }), release: () => ownership.camera-- }; } },
    actions: { C1: () => actions.push('C1'), C2: () => actions.push('C2') }, onLeave: () => actions.push('leave') };
  return { doc, host, calls, updates, ownership, cameras, actions, ports, setBounds: b => { bounds = b; } };
}
const gap = (a, b) => Math.max(b.x - a.x - a.width, a.x - b.x - b.width, b.y - a.y - a.height, a.y - b.y - b.height);

test('G5a regression: actual frame mounts the G14 Element kit, updates slots and disposes ownership exactly once', async () => {
  const { createTransportFrame } = await import('../../js/jobs4/transport/frame.js');
  assert.ok(Object.isFrozen(createTransportFrame));
  const s = setup(), beforeFocus = s.doc.activeElement;
  const frame = createTransportFrame(s.host, s.ports);
  assert.equal(s.host.children.length, 0, 'explicit mount only');
  frame.mount({ title: { vi: 'Xe tải cảng', en: 'Port truck' }, remainingS: 250, quality: 1, step: '1 / 5', hint: 'Tới cổng', actions: { C1: { label: { vi: 'Đóng dấu', en: 'Stamp' } }, C2: { label: { vi: 'Camera lùi', en: 'Rear view' } } } });
  frame.mount(); assert.equal(s.host.children.length, 1);
  assert.deepEqual(s.calls.filter(x => x.name !== 'ensureCss').map(x => x.name).sort(), ['MiniGameFrame', 'QualityMeter', 'ShiftTimer']);
  for (const name of ['jobChip', 'leave', 'timer', 'quality', 'step', 'gaugeSide', 'hint', 'keycaps']) assert.ok(frame.slot(name) instanceof El, name);
  const gauge = new El(s.doc); frame.slot('gaugeSide', gauge); assert.ok(frame.slot('gaugeSide').contains(gauge));
  frame.update({ remainingS: 59, quality: 1.2 }); assert.ok(s.updates.some(u => u.props.remainingMs === 59000));
  assert.deepEqual(s.ownership, { camera: 1, controls: 1 });
  frame.slot('leave').focus();
  frame.slot('leave').dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} });
  assert.deepEqual(s.actions, ['leave']); assert.deepEqual(s.ownership, { camera: 0, controls: 0 });
  assert.equal(s.host.children.length, 0); assert.equal(s.doc.activeElement, beforeFocus);
  frame.dispose(); frame.resize({ width: 390, height: 844 }); frame.update({ quality: 1 }); frame.mount();
  assert.deepEqual(s.ownership, { camera: 0, controls: 0 });
  assert.equal([...s.doc.listeners.values()].reduce((n, v) => n + v.size, 0), 0);
});

test('G5a frame fits actual drive bounds in PC, portrait, landscape, safe area and left-hand modes', async () => {
  const { createTransportFrame } = await import('../../js/jobs4/transport/frame.js');
  for (const [width, height, touch, leftHand] of [[1280, 720, false, false], [390, 844, true, false], [844, 390, true, false], [390, 844, true, true], [844, 390, true, true]]) {
    const s = setup(); s.ports.settings = { ...s.ports.settings, touch, leftHand };
    const w = width === 390 ? 164 : 212, y = height - 202;
    const steering = { x: leftHand ? width - w - 20 : 20, y, width: w, height: 180 };
    const throttle = { x: leftHand ? 20 : width - w - 20, y: y - 5, width: w, height: 180 };
    s.setBounds({ steering, throttle });
    const frame = createTransportFrame(s.host, s.ports); frame.mount({ actions: { C1: { label: 'Đóng dấu' }, C2: { label: 'Camera' } } });
    const layout = frame.resize({ width, height, safeArea: { top: 14, bottom: 20, left: 18, right: 18 } });
    const { C1, C2 } = layout.actions;
    assert.ok(C1.width >= 48 && C1.height >= 48); assert.ok(C2.width >= 44 && C2.height >= 44);
    assert.ok(gap(C1, C2) >= 8);
    for (const r of Object.values(layout.slots).concat([C1, C2])) {
      if (r.hidden) continue;
      assert.ok(r.x >= 18 && r.y >= 14 && r.x + r.width <= width - 18 && r.y + r.height <= height - 20, JSON.stringify({ width, height, r }));
    }
    if (touch) for (const r of [C1, C2]) { assert.ok(gap(r, steering) >= 8); assert.ok(gap(r, throttle) >= 12); }
    const visible = Object.values(layout.slots).filter(r => !r.hidden).concat([C1, C2]);
    for (let i = 0; i < visible.length; i++) for (let k = i + 1; k < visible.length; k++) assert.ok(gap(visible[i], visible[k]) >= 8, JSON.stringify({ width, height, a: visible[i], b: visible[k] }));
    frame.dispose();
  }
});

test('G5a frame suppresses chat/modal/editable keys, injects camera fit/cut, remembers settings without storage', async () => {
  const { createTransportFrame } = await import('../../js/jobs4/transport/frame.js');
  const s = setup(); s.ports.jobId = 'taxi'; s.ports.settings = { touch: false, leftHand: true, reducedMotion: true, night: true, shiftsPlayed: 3, cameraId: 'cam.cockpit' };
  const frame = createTransportFrame(s.host, s.ports); frame.mount({ rank: 'tho', actions: { C1: { label: 'Đồng hồ' }, C2: { label: 'Góc nhìn' } } });
  assert.equal(frame.element.dataset.theme, 'night'); assert.equal(frame.element.dataset.motion, 'reduced'); assert.equal(frame.element.dataset.hand, 'left');
  assert.equal(s.cameras.at(-1).options.blendMs, 0); assert.equal(s.cameras.at(-1).desc.type, 'attached');
  assert.equal(frame.resize({ width: 1280, height: 720 }).slots.keycaps.hidden, true);
  const key = k => s.doc.dispatchEvent({ type: 'keydown', key: k, repeat: false, preventDefault() {}, stopPropagation() {} });
  key('T'); assert.deepEqual(s.actions, [], 'chat T is untouched');
  frame.update({ chatOpen: true }); key('E'); assert.deepEqual(s.actions, []);
  frame.update({ chatOpen: false, modalOpen: true }); key('E'); assert.deepEqual(s.actions, []);
  frame.update({ modalOpen: false, focused: false }); key('E'); assert.deepEqual(s.actions, []);
  frame.update({ focused: true }); s.doc.activeElement = new El(s.doc, 'input'); key('E'); assert.deepEqual(s.actions, []);
  s.doc.activeElement = s.host; key('E'); assert.deepEqual(s.actions, ['C1']);
  frame.setCamera('cam.door'); assert.equal(s.cameras.at(-1).options.blendMs, 0);
  frame.dispose();
  const source = fs.readFileSync(new URL('../../js/jobs4/transport/frame.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /localStorage|sessionStorage|Date\s*\.|Math\.random/);
});

test('G5a camera fit honours aspect and mount failure rolls back already acquired ownership', async () => {
  const { createTransportFrame } = await import('../../js/jobs4/transport/frame.js');
  const s = setup(); s.ports.table = structuredClone(s.ports.table);
  s.ports.table.defaults.frame.cameras['cam.door'].fit = [4, 2];
  const frame = createTransportFrame(s.host, s.ports); frame.mount();
  frame.resize({ width: 390, height: 844 }); frame.setCamera('cam.door');
  const { desc, options } = s.cameras.at(-1), fov = desc.fovV * Math.PI / 180;
  assert.ok(options.fitDistanceM >= 4 / (2 * Math.tan(fov / 2) * 390 / 844) * 1.08 - 1e-8);
  assert.ok(options.blendMs >= 300 && options.blendMs <= 400); frame.dispose();
  const broken = setup();
  broken.ports.controls.claimContextActions = () => { throw new Error('control_owner_busy'); };
  const failed = createTransportFrame(broken.host, broken.ports);
  assert.throws(() => failed.mount(), /control_owner_busy/);
  failed.dispose(); assert.deepEqual(broken.ownership, { camera: 0, controls: 0 });
  assert.equal(broken.host.children.length, 0);
  assert.equal([...broken.doc.listeners.values()].reduce((n, v) => n + v.size, 0), 0);
});

test('G5a flag-off parity: existing runtime bytes, imports, vehicle creation and ride lifecycle equal archive root', { skip: fs.existsSync(process.env.HPW_G5A_BASE || '/work/base') ? false : 'inputs absent (set HPW_G5A_BASE)' }, async () => {
  await import('../../js/shared/v2/jobs/transport/common.js');
  const base = (process.env.HPW_G5A_BASE || '/work/base').replace(/\/?$/, '/');
  const tracked = ['index.html', 'js/main.js', 'js/vehicles.js', 'js/shared/constants.js', 'js/ride.js', 'js/input.js', 'js/v2/registry.js', 'js/phone/apps.js'];
  for (const f of tracked) assert.deepEqual(fs.readFileSync(new URL(`../../${f}`, import.meta.url)), fs.readFileSync(`${base}${f}`), f);
  assert.doesNotMatch(fs.readFileSync(new URL('../../js/main.js', import.meta.url), 'utf8'), /(?:jobs4\/transport|jobs\/transport|vehicle_kit)/);
  const currentRide = await import('../../js/ride.js'), baseRide = await import(pathToFileURL(`${base}js/ride.js`));
  const a = currentRide.createRideState(), b = baseRide.createRideState();
  for (const event of [{ kind: 1, netId: 42, arg: 0, extra: 4 }, { kind: 5, netId: 7, arg: 1 }, { kind: 6, netId: 7 }, { kind: 4, netId: 42, extra: 0 }]) {
    assert.deepEqual(currentRide.applyRideEvent(a, event, 1000), baseRide.applyRideEvent(b, event, 1000)); assert.deepEqual(a, b);
  }
  const c = await import('../../js/shared/constants.js'), d = await import(pathToFileURL(`${base}js/shared/constants.js`));
  for (const name of ['SPEED', 'ACCEL', 'MODE_VMAX', 'SEATS', 'VMODE_KIND']) assert.deepEqual(c[name], d[name]);
  const { createVehicles: now } = await import('../../js/vehicles.js'), { createVehicles: old } = await import(pathToFileURL(`${base}js/vehicles.js`));
  const THREE = await import('three');
  const spawns = ['motorbike', 'bike', 'car', 'cyclo', 'boat'].map((type, i) => ({ type, x: i * 20, z: 0, heading: .2 }));
  const snapshot = create => {
    const scene = new THREE.Scene(), world = create(scene, () => 2, () => -2, spawns, null);
    for (const v of world.vehicles) world.update(v, 1 / 60, .5, .1, 1);
    const result = world.vehicles.map(v => {
      const meshes = [];
      v.mesh.traverse(m => { if (m.geometry) meshes.push({ name: m.name, vertices: m.geometry.getAttribute('position').count, index: m.geometry.index?.count ?? 0 }); });
      return { type: v.type, pos: v.pos.toArray(), vel: v.vel, heading: v.heading, speed: v.speed, accel: v.accel, meshes };
    });
    for (const v of [...world.vehicles]) world.remove(v);
    return result;
  };
  assert.deepEqual(snapshot(now), snapshot(old));
});
