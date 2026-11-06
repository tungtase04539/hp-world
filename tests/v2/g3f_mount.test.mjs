import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { mountShipShift } from '../../js/jobs4/port/ship_shift.js';
import { makeShipShift, applyShipShiftAction, publicShipState, SHIP_ROLES } from '../../js/shared/v2/jobs/port/ship_shift.js';
import { PORT_DESIGN } from '../../js/shared/v2/jobs/port/design.js';
import { loadTables } from './harness.mjs';
const tables = loadTables();
function environment(role = 'ra_hieu', profile = 'T1') {
  const counts = { listeners: 0, input: 0, camera: 0, release: 0, restore: 0, cancelled: 0, subscribe: 0, unsubscribe: 0, actions: [] };
  class Target extends EventTarget {
    addEventListener(...a) { counts.listeners++; super.addEventListener(...a); }
    removeEventListener(...a) { counts.listeners--; super.removeEventListener(...a); }
  }
  class El extends Target {
    constructor(tag, doc) { super(); this.tagName = tag; this.ownerDocument = doc; this.children = []; this.dataset = {}; this.style = { setProperty() {} }; this.attrs = {}; this.className = ''; this.textContent = ''; this.hidden = false; this.value = '0';
      this.classList = { add: (...names) => { this.className += ' ' + names.join(' '); }, remove() {} }; }
    append(...nodes) { for (const n of nodes) { n.remove(); this.children.push(n); n.parentNode = this; } }
    prepend(...nodes) { for (const n of nodes.reverse()) { n.remove(); this.children.unshift(n); n.parentNode = this; } }
    replaceChildren(...nodes) { for (const n of [...this.children]) n.remove(); this.append(...nodes); }
    remove() { if (this.parentNode) { this.parentNode.children = this.parentNode.children.filter(n => n !== this); this.parentNode = null; } }
    setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k]; }
    getBoundingClientRect() { return { x: 0, y: 0, left: 0, top: 0, right: 640, bottom: 480, width: 640, height: 480 }; }
    setPointerCapture() {} releasePointerCapture() {} focus() {} click() { this.dispatchEvent(new Event('click')); }
    closest(s) { return s === '[data-action="leave"]' && this.dataset.action === 'leave' ? this : this.parentNode?.closest(s); }
    querySelector(s) { return this.querySelectorAll(s)[0] ?? null; }
    querySelectorAll(s) {
      const matches = e => s.split(',').some(selector => {
        const m = selector.match(/^\[data-([a-z-]+)="(.*?)"\]$/);
        if (m) return e.dataset[m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase())] === m[2];
        return e.tagName === selector;
      });
      return this.children.flatMap(c => [...(matches(c) ? [c] : []), ...c.querySelectorAll(s)]);
    }
  }
  const win = new Target(); win.matchMedia = () => Object.assign(new Target(), { matches: true });
  const doc = Object.assign(new Target(), { defaultView: win, documentElement: { dataset: {} } }); doc.createElement = tag => new El(tag, doc); doc.createElementNS = (_ns, tag) => new El(tag, doc); doc.head = doc.createElement('head');
  const root = doc.createElement('main'), scene = new THREE.Scene(); let nowMs = 200, sequence = 0;
  const rank = role === 'lai_cau' ? 'tho' : role === 'xe_tai' ? 'tho_ca' : 'hoc_viec';
  let privateState = makeShipShift(73, { tables, shiftId: 'mount_call', members: [{ role, accountId: 'local', rank }] });
  privateState = applyShipShiftAction(privateState, { op: 'start', shiftId: privateState.shiftId, revision: 0, reqId: 'start' }, { accountId: 'local', nowMs: 0 }).state;
  const state = publicShipState(privateState, 'local');
  const kit = { render: { ShiftTimer: () => doc.createElement('span'), QualityMeter: () => doc.createElement('span'),
    MiniGameFrame: ({ header, body }) => { const el = doc.createElement('section'); el.append(header, body); return el; } },
    update(_el, props) { if (Number.isFinite(props.remainingS)) counts.remainingS = props.remainingS; }, ensureCss() {} };
  let subscriber;
  const transport = { state: async () => ({ state }), action: async body => { counts.actions.push(body); return { state, replay: false }; },
    submit: async body => { counts.submit = body; return { state, replay: false }; }, cancel: async () => { counts.cancelled++; return { state, replay: false }; },
    subscribe(fn) { subscriber = fn; counts.subscribe++; return () => { counts.unsubscribe++; }; } };
  const input = { acquire({ onDisconnect }) { counts.input++; counts.disconnect = onDisconnect; return { release() { counts.release++; } }; } };
  const camera = { acquire() { counts.camera++; return { release() { counts.restore++; } }; }, setView(view) { counts.view = view; } };
  return { counts, doc, win, root, kit, scene, input, camera, transport, profile, clock: { nowMs: () => nowMs }, state, accountId: 'local', requestId: () => `mount_${++sequence}`,
    setNow: t => { nowMs = t; }, push: state => subscriber?.({ state }) };
}
const event = (type, data = {}) => Object.assign(new Event(type, { cancelable: true }), data);

test('G3f disabled constructors have zero DOM/clock/transport effects', () => {
  const poison = new Proxy({}, { get() { throw Error('disabled access'); } });
  const m = mountShipShift({ enabled: false, root: poison, transport: poison, clock: poison });
  m.update(); m.resize(); m.dispose(); m.dispose(); assert.equal(m.root, null);
});

test('G3f working camera follows the active bay and fits the actual stage aspect on resize', () => {
  const env = environment('xe_tai'), m = mountShipShift({ ...env, enabled: true }), stage = m.root.querySelector('[data-port-slot="stage"]');
  env.setNow(2000);
  stage.getBoundingClientRect = () => ({ width: 1200, height: 380 });
  m.resize({ width: 1280, height: 720 }); m.update();
  const wide = env.counts.view;
  stage.getBoundingClientRect = () => ({ width: 366, height: 394 });
  m.resize({ width: 390, height: 844 }); m.update();
  const portrait = env.counts.view;
  assert.ok(wide.fov < portrait.fov); assert.ok(wide.target[1] < portrait.target[1]);
  assert.ok(Math.hypot(...wide.position.map((v, i) => v - wide.target[i])) < Math.hypot(...portrait.position.map((v, i) => v - portrait.target[i])));
  // A wide viewport may still host a narrow stage (side panel/embedded frame).
  m.resize({ width: 1280, height: 720 }); m.update(); assert.deepEqual(env.counts.view, portrait);
  const incoming = structuredClone(env.state); incoming.revision++;
  incoming.containers[0].stage = 'truck_left'; env.push(incoming); m.update();
  assert.equal(env.counts.view.target[2] - portrait.target[2], incoming.scene.containers[1].bay.z);
  m.dispose();
});

test('G3f each human role owns ONE frame/camera/input/recorder; remote roles use props only, lifecycle is idempotent', async () => {
  for (const role of SHIP_ROLES) {
    const env = environment(role), m = mountShipShift({ ...env, enabled: true });
    assert.equal(env.counts.input, 1); assert.equal(env.counts.camera, 1); assert.equal(m.snapshot().activeLocalRecorders, 1);
    assert.equal(env.root.children.length, 1); assert.equal(env.counts.subscribe, 1);
    assert.equal(env.counts.remainingS, 359.8);
    m.resize({ width: 390, height: 844 }); m.resize({ width: 844, height: 390 });
    env.setNow(400); env.win.dispatchEvent(event('keydown', { code: 'KeyW', key: 'w', repeat: false }));
    env.setNow(700); m.update({ nowMs: 700 }); env.win.dispatchEvent(event('blur'));
    assert.equal(m.snapshot().recorder.held.length, 0);
    m.root.dispatchEvent(event('pointercancel')); m.dispose(); m.dispose();
    await m.idle();
    assert.equal(env.counts.release, 1); assert.equal(env.counts.restore, 1); assert.equal(env.counts.unsubscribe, 1);
    assert.equal(env.counts.listeners, 0, role); assert.equal(env.doc.head.children.length, 0, role); assert.equal(env.scene.children.length, 0, role);
    assert.equal(m.snapshot().activeLocalRecorders, 0);
  }
});

test('G3f full scene counts use ONE outdoor budget, all profiles, no extra light/particle allowance', () => {
  const rows = [];
  for (const profile of ['T3', 'T2', 'T2M', 'T1', 'T0']) for (const role of SHIP_ROLES) {
    const env = environment(role, profile), m = mountShipShift({ ...env, enabled: true });
    const counts = m.snapshot().counts;
    for (const [key, value] of Object.entries(counts)) assert.ok(value <= PORT_DESIGN.budgets.classes.outdoor[key][profile], `${role}/${profile}/${key}:${value}`);
    rows.push({ profile, role, ...counts });
    assert.ok(counts.calls > 0); assert.equal(counts.lights, 0); assert.equal(counts.particles, 0); assert.equal(m.snapshot().error, ''); m.dispose();
  }
  if (process.env.G3F_EVIDENCE) fs.writeFileSync(process.env.G3F_EVIDENCE + '/budgets.json', JSON.stringify(rows, null, 2) + '\n');
});

test('G3f Esc/disconnect/cancel release the same local lease and obsolete snapshots cannot reopen a mount', async () => {
  for (const disconnect of [false, true]) {
    const env = environment('xe_tai'), m = mountShipShift({ ...env, enabled: true });
    if (disconnect) env.counts.disconnect(); else env.win.dispatchEvent(event('keydown', { key: 'Escape', code: 'Escape' }));
    await Promise.resolve(); await Promise.resolve();
    assert.equal(m.snapshot().disposed, true); assert.equal(env.counts.cancelled, 1); assert.equal(env.counts.release, 1);
    env.push(env.state); assert.equal(env.root.children.length, 0); assert.equal(env.counts.listeners, 0);
  }
});

test('G3f a missing subscription permits one poll in flight, disposal ignores its late reply', async () => {
  const env = environment('ra_hieu'); delete env.transport.subscribe; let calls = 0, resolve;
  env.transport.state = () => { calls++; return new Promise(r => { resolve = r; }); };
  const m = mountShipShift({ ...env, enabled: true });
  await Promise.resolve();
  for (let i = 0; i < 5; i++) { env.setNow(2000 + i * 1000); m.update(); }
  assert.equal(calls, 1); m.dispose(); resolve({ state: env.state });
  await Promise.resolve(); await Promise.resolve(); assert.equal(env.root.children.length, 0); assert.equal(env.counts.release, 1);
});

test('G3f a network retry resends the exact action body and reqId, including its original revision', async () => {
  const env = environment('ra_hieu'), calls = []; let first = true;
  env.transport.action = async body => { calls.push(structuredClone(body)); if (first) { first = false; throw Error('offline'); } return { state: env.state, replay: true }; };
  const m = mountShipShift({ ...env, enabled: true }), op = env.state.task.signals[0];
  env.setNow(op.cueAtMs + 331); m.root.querySelector(`[data-signal="${op.kind}"]`).click(); await m.idle();
  assert.equal(calls.length, 1); const retry = m.root.querySelectorAll('button').find(b => b.textContent === 'Thử lại'); retry.click(); await m.idle();
  assert.equal(calls.length, 2); assert.deepEqual(calls[0], calls[1]); assert.equal(m.snapshot().error, ''); m.dispose();
});

test('G3f overflow stops local controls and cannot turn metadata rebinding into a truncated valid submission', async () => {
  const env = environment('xe_tai'), m = mountShipShift({ ...env, enabled: true });
  let atMs = 200;
  for (let i = 0; i < 2001; i++) {
    env.setNow(atMs); atMs += i >= 1799 ? 401 : 151;
    env.win.dispatchEvent(event(i % 2 ? 'keyup' : 'keydown', { code: 'KeyA', key: 'a', repeat: false }));
  }
  assert.equal(m.snapshot().recorder.incomplete, true); assert.equal(m.snapshot().recorder.events.length, 2000);
  await m.submit(); await m.idle();
  assert.equal(env.counts.submit, undefined); assert.equal(m.snapshot().disposed, true); assert.equal(m.snapshot().recorder.held.length, 0); m.dispose();
});
