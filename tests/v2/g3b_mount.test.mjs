import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mountStevedore } from '../../js/jobs4/port/stevedore.js';
import { stevedorePlugin } from '../../js/shared/v2/jobs/port/stevedore.js';
import { loadTables, replayLog } from './harness.mjs';

// Strict, minimal DOM/lease port; real DOM/input/render evidence is in g3b_shots.
function environment(rank = 'hoc_viec') {
  const counts = { nodes: 0, listeners: 0, input: 0, camera: 0, cameraEnter: 0, cameraExit: 0, result: [], cancel: [] };
  class Target extends EventTarget {
    addEventListener(...a) { counts.listeners++; super.addEventListener(...a); }
    removeEventListener(...a) { counts.listeners--; super.removeEventListener(...a); }
  }
  class El extends Target {
    constructor(tag, doc) {
      super(); counts.nodes++; this.ownerDocument = doc; this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.attributes = {};
      this.className = ''; this.classList = { add: (...a) => { this.className += ' ' + a.join(' '); } }; this.style = { setProperty(k, v) { this[k] = v; } };
      this.textContent = ''; this.hidden = false; this.disabled = false;
    }
    append(...els) { for (const e of els) { e.remove(); e.parentNode = this; this.children.push(e); } }
    prepend(e) { e.remove(); e.parentNode = this; this.children.unshift(e); }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(e => e !== this); this.parentNode = null; }
    setAttribute(k, v) { this.attributes[k] = String(v); }
    getBoundingClientRect() { return { width: 390, height: 844, left: 0, top: 0 }; }
    matches(selector) {
      const m = selector.match(/^\[data-([^=]+)="([^"]+)"\]$/);
      if (m) return this.dataset[m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase())] === m[2];
      return selector === this.tagName.toLowerCase();
    }
    querySelectorAll(selector) { return this.children.flatMap(e => [...(e.matches(selector) ? [e] : []), ...e.querySelectorAll(selector)]); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
    closest(selector) { return this.matches(selector) ? this : this.parentNode?.closest(selector); }
    click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
    setPointerCapture() {}
  }
  const win = new Target(); win.matchMedia = () => Object.assign(new Target(), { matches: true });
  const doc = { defaultView: win, documentElement: { dataset: {} } }; doc.createElement = tag => new El(tag, doc); doc.head = doc.createElement('head');
  const root = doc.createElement('main'); let time = 200;
  const kit = {
    ensureCss() {},
    render: {
      ShiftTimer(p) { assert.deepEqual(Object.keys(p), ['remainingS']); const el = doc.createElement('span'); el.component = 'timer'; return el; },
      QualityMeter(p) { assert.equal(p.estimate, true); const el = doc.createElement('meter'); el.component = 'quality'; return el; },
      MiniGameFrame({ title, header, body }) { const el = doc.createElement('section'); el.component = 'frame'; el.title = title;
        const leave = doc.createElement('button'); leave.dataset.action = 'leave'; el.append(header, body, leave); return el; }
    }, update(el, p) { Object.assign(el, p); }
  };
  const input = { acquire({ onDisconnect }) { counts.disconnect = onDisconnect; counts.input++; return { release: () => counts.input--, releaseHolds() {} }; } };
  const camera = { acquire() { counts.camera++; return { release: () => counts.camera--, resize() {} }; } };
  const disconnectSignal = new AbortController();
  const host = { result: r => counts.result.push(r), cancel: r => counts.cancel.push(r), disconnectSignal: disconnectSignal.signal,
    camera: { enter: () => { counts.cameraEnter++; return () => counts.cameraExit++; }, setPreset: p => { counts.preset = p; } } };
  const task = stevedorePlugin.makeTask(7, rank, { jobsTable: loadTables().jobs });
  return { counts, win, doc, root, kit, input, camera, host, task, enabled: true, profile: 'T0',
    clock: { nowMs: () => time }, setTime: t => { time = t; }, disconnectSignal };
}
const event = (type, p = {}) => Object.assign(new Event(type, { cancelable: true }), p);

test('G3b disabled/preaborted mount does no DOM, listener, clock, lease or task work', () => {
  let touched = 0;
  const m = mountStevedore({ enabled: false, get task() { touched++; throw Error(); }, get host() { touched++; throw Error(); } });
  m.update(); m.resize(); m.dispose(); m.dispose(); assert.equal(m.snapshot(), null); assert.equal(touched, 0);
  const e = environment(), abort = new AbortController(); abort.abort(); const before = { ...e.counts };
  mountStevedore({ ...e, signal: abort.signal }); assert.deepEqual(e.counts, before);
});

test('G3b held Space and touch cancellation/blur lower a load without accidental placement; resize/remount and CSS reference count', () => {
  for (const reason of ['pointercancel', 'blur']) {
    const e = environment(), m = mountStevedore(e), root = e.root.children[0];
    const button = root.querySelector('[data-stevedore-action="lift"]');
    button.dispatchEvent(event('pointerdown', { pointerId: 1 })); e.setTime(1000); m.update(); assert.ok(m.snapshot().state.carrying);
    if (reason === 'pointercancel') button.dispatchEvent(event('pointercancel', { pointerId: 1 })); else e.win.dispatchEvent(event('blur'));
    e.setTime(1200); m.update(); assert.equal(m.snapshot().state.carrying, null); assert.equal(m.snapshot().recorder.held.length, 0);
    assert.equal(m.snapshot().state.pieces.some(p => p.status === 'placed'), false);
    m.resize({ width: 844, height: 390 }); assert.equal(root.dataset.layout, 'land'); assert.equal(root.dataset.motion, 'reduced');
    m.dispose(); m.dispose(); assert.equal(e.counts.input, 0); assert.equal(e.counts.camera, 0); assert.equal(e.counts.cameraExit, 1);
    assert.equal(e.counts.listeners, 0); assert.equal(e.doc.head.children.length, 0);
    const again = mountStevedore(e); again.dispose(); assert.equal(e.doc.head.children.length, 0);
  }
  const e = environment(), a = mountStevedore(e), b = mountStevedore(e);
  assert.equal(e.doc.head.children.length, 2); a.dispose(); assert.equal(e.doc.head.children.length, 2); b.dispose(); assert.equal(e.doc.head.children.length, 0);
});

test('G3b Escape, leave, disconnect, abort and timeout cancel once and release every resource', () => {
  for (const reason of ['escape', 'leave', 'disconnect', 'abort', 'timeout']) {
    const e = environment(), controller = new AbortController(), m = mountStevedore({ ...e, signal: controller.signal });
    e.win.dispatchEvent(event('keydown', { code: 'Space', key: ' ' })); e.setTime(1100); m.update();
    if (reason === 'escape') e.win.dispatchEvent(event('keydown', { key: 'Escape' }));
    if (reason === 'leave') {
      const root = e.root.children[0], click = event('click'); Object.defineProperty(click, 'target', { value: root.querySelector('[data-action="leave"]') }); root.dispatchEvent(click);
    }
    if (reason === 'disconnect') e.disconnectSignal.abort();
    if (reason === 'abort') controller.abort();
    if (reason === 'timeout') { e.setTime(e.task.durationMs + 1); m.update(); }
    m.dispose(); assert.equal(m.snapshot().disposed, true); assert.equal(m.snapshot().recorder.held.length, 0);
    assert.deepEqual(e.counts.cancel, [reason]); assert.equal(e.counts.listeners, 0); assert.equal(e.doc.head.children.length, 0);
    assert.equal(e.counts.input, 0); assert.equal(e.counts.camera, 0);
  }
});

test('G3b actual keyboard/touch mount input completes a shift through G0 then disposes', () => {
  const f = JSON.parse(fs.readFileSync(new URL('./fixtures/g3b_traces.json', import.meta.url))).ordinary[0];
  const e = environment(); e.task = stevedorePlugin.makeTask(f.seed, f.rank, { jobsTable: loadTables().jobs, ...f.ctx });
  const m = mountStevedore(e), root = e.root.children[0], stage = root.querySelector('[data-port-slot="stage"]');
  const keyForAxis = {}, action = name => root.querySelector(`[data-stevedore-action="${name}"]`);
  for (const input of f.events) {
    e.setTime(input.atMs); m.update(); const p = input.payload;
    if (input.kind === 'kd') action('lift').dispatchEvent(event('pointerdown', { pointerId: 1 }));
    else if (input.kind === 'ku') action('lift').dispatchEvent(event('pointerup', { pointerId: 1 }));
    else if (input.kind === 'ax') {
      if (p.v === 0) { e.win.dispatchEvent(event('keyup', { code: keyForAxis[p.c] })); delete keyForAxis[p.c]; }
      else {
        const code = p.c === 'move_x' ? p.v > 0 ? 'KeyD' : 'KeyA' : p.c === 'move_z' ? p.v > 0 ? 'KeyS' : 'KeyW' : p.c === 'fork' ? p.v > 0 ? 'KeyR' : 'KeyF' : p.v > 0 ? 'ArrowRight' : 'ArrowLeft';
        keyForAxis[p.c] = code; e.win.dispatchEvent(event('keydown', { code }));
      }
    } else if (input.kind === 'pt') {
      stage.dispatchEvent(event('pointerdown', { pointerId: 2, clientX: 300, clientY: 300 }));
      stage.dispatchEvent(event('pointermove', { pointerId: 2, clientX: 300 + p.x, clientY: 300 + p.y })); stage.dispatchEvent(event('pointerup', { pointerId: 2 }));
    } else if (input.kind === 'tap') action(p.c === 'rotate' ? 'rotate_' + p.id : p.c).click();
  }
  assert.equal(e.counts.result.length, 1); const r = e.counts.result[0];
  assert.equal(replayLog(loadTables(), stevedorePlugin, e.task, r.body.events).valid, true);
  assert.equal(r.estimate.quality, 1.25); assert.equal(e.counts.listeners, 0); assert.equal(e.doc.head.children.length, 0);
  assert.equal(m.snapshot().disposed, true);
});
