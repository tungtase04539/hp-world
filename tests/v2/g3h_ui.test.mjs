import test from 'node:test';
import assert from 'node:assert/strict';
import { createV2Kit } from '../../js/ui/v2kit.js';
import { createPortFrame } from '../../js/jobs4/port/frame.js';
import { createPortKit, mountPortJob, portMiniGames } from '../../js/jobs4/port/index.js';
import { mountShipLobby } from '../../js/jobs4/port/ship_lobby.js';
import { createSoloPortJobs4, createSoloPortTransport } from '../../js/v2/solo/port.js';
import { loadTables, seededRandom, createMemorySoloStore } from './harness.mjs';
import { V2_CLOCK_EPOCH_MS, GAME_DAY_S } from '../../js/shared/v2/clock.js';
const tables = loadTables(), epoch = Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 / 3);
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
// DOM boundary only: the kit, frame, all four mounts, runner, plugins and solo
// services below are real. Layout/pixels are checked by the browser stage.
function environment() {
  let listeners = 0, at = epoch, serial = 0;
  class Target extends EventTarget {
    addEventListener(...args) { listeners++; super.addEventListener(...args); }
    removeEventListener(...args) { listeners--; super.removeEventListener(...args); }
  }
  class El extends Target {
    constructor(tag, doc) { super(); this.tagName = tag.toUpperCase(); this.nodeType = 1; this.ownerDocument = doc; this.children = []; this.dataset = {}; this.attrs = {}; this.className = ''; this._text = ''; this.value = '0'; this.hidden = false;
      this.style = { setProperty(k, v) { this[k] = v; } }; this.classList = { add: (...xs) => { this.className += ' ' + xs.join(' '); }, remove: (...xs) => { this.className = String(this.className ?? '').split(/\s+/).filter(x => !xs.includes(x)).join(' '); }, contains: x => String(this.className ?? '').split(/\s+/).includes(x), toggle: (x, on) => { on ? this.classList.add(x) : this.classList.remove(x); } }; }
    get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
    set textContent(s) { this.replaceChildren(); this._text = String(s); }
    append(...nodes) { for (const n of nodes) { n.remove(); n.parentNode = this; this.children.push(n); } }
    prepend(...nodes) { for (const n of nodes.reverse()) { n.remove(); n.parentNode = this; this.children.unshift(n); } }
    replaceChildren(...nodes) { for (const n of [...this.children]) n.remove(); this._text = ''; this.append(...nodes); }
    remove() { if (this.parentNode) { this.parentNode.children = this.parentNode.children.filter(n => n !== this); this.parentNode = null; } }
    contains(n) { return n === this || this.children.some(c => c.contains(n)); }
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; } removeAttribute(k) { delete this.attrs[k]; }
    matches(s) { return s.split(',').some(part => { const p = part.trim(), m = p.match(/^(\w+)?\[data-([\w-]+)(?:="([^"]*)")?\]$/); if (m) { const k = m[2].replace(/-([a-z])/g, (_, c) => c.toUpperCase()); return (!m[1] || this.tagName === m[1].toUpperCase()) && Object.hasOwn(this.dataset, k) && (m[3] === undefined || this.dataset[k] === m[3]); } return p.startsWith('.') ? this.classList.contains(p.slice(1)) : this.tagName === p.toUpperCase(); }); }
    querySelectorAll(s) { return this.children.flatMap(c => [...(c.matches(s) ? [c] : []), ...c.querySelectorAll(s)]); }
    querySelector(s) { return this.querySelectorAll(s)[0] ?? null; }
    closest(s) { return this.matches(s) ? this : this.parentNode?.closest(s); }
    getBoundingClientRect() { return { x: 0, y: 0, left: 0, top: 0, width: 390, height: 844, right: 390, bottom: 844 }; }
    focus() { this.ownerDocument.activeElement = this; } setPointerCapture() {} releasePointerCapture() {}
    click() { if (this.disabled) return; const e = new Event('click', { cancelable: true }); this.dispatchEvent(e); for (let p = this.parentNode; p; p = p.parentNode) { const b = new Event('click'); Object.defineProperty(b, 'target', { value: this }); p.dispatchEvent(b); } }
  }
  const win = new Target(); win.Event = Event; win.crypto = { randomUUID: () => 'ui-' + ++serial }; win.matchMedia = () => Object.assign(new Target(), { matches: false });
  const doc = new Target(); Object.assign(doc, { defaultView: win, activeElement: null, createElement: tag => new El(tag, doc), createElementNS: (_ns, tag) => new El(tag, doc) });
  doc.documentElement = doc.createElement('html'); doc.head = doc.createElement('head'); doc.body = doc.createElement('body'); doc.documentElement.append(doc.head, doc.body);
  doc.querySelector = s => doc.documentElement.querySelector(s); doc.querySelectorAll = s => doc.documentElement.querySelectorAll(s);
  const root = doc.createElement('main'); doc.body.append(root);
  const scheduled = new Map(); const timers = { setTimeout(fn, ms) { const key = ++serial; scheduled.set(key, { fn, ms }); return key; }, clearTimeout(key) { scheduled.delete(key); } };
  const store = createMemorySoloStore(), ctx = { canPlay: true, age: '18+', playedMinutesToday: 0, accountCreatedAt: epoch - 96 * 3600000 };
  const service = createSoloPortJobs4({ store, tables, now: () => at, rng: seededRandom(73) });
  return { doc, win, root, kit: createV2Kit({ doc, tables, tier: 1 }), timers, scheduled, store, service, ctx,
    clock: { nowMs: () => at }, setNow: n => at = n, listeners: () => listeners, requestId: () => 'ui-' + ++serial,
    transport: createSoloPortTransport(service, { context: () => ctx }), accountId: 'solo', party: { leaderId: 'solo', member: true } };
}
function model(revision = 0, status = 'open') { return { kind: 'ca_tau', shiftId: 'fixture', revision, status, round: 1, roundCount: 6,
  members: [{ accountId: 'solo', role: 'ra_hieu', npc: false }], task: null }; }
function fixtureTransport(overrides = {}) { return Object.assign(Object.fromEntries(['create', 'join', 'leave', 'start', 'cancel', 'action', 'submit', 'state'].map(op => [op, async () => ({ state: model() })])), overrides); }

test('G3h disabled mounts touch no injected port, DOM, transport, timer or kit', async () => {
  const poison = new Proxy({}, { get() { throw Error('disabled side effect'); } });
  for (const mount of [mountPortJob, mountShipLobby]) {
    const ui = mount({ enabled: false, root: poison, kit: poison, transport: poison, clock: poison });
    ui.update(); ui.resize(); ui.dispose(); ui.dispose(); assert.equal(ui.root, null); assert.equal(ui.snapshot(), null);
  }
  assert.ok(Object.isFrozen(portMiniGames)); assert.deepEqual(Object.keys(portMiniGames), ['boc_xep', 'lai_cau', 'hoa_tieu', 'tho_han']);
});

test('G3h real G14 + G3a has one timer/meter and preserves controls through title/timer/quality updates', () => {
  const e = environment(), kit = createPortKit(e.kit);
  assert.equal(createPortKit(kit), kit); assert.equal(createPortKit(e.kit), kit);
  const frame = createPortFrame({ ...e, kit, enabled: true });
  const controls = frame.root.querySelector('[data-port-slot="controls"]'), button = e.doc.createElement('button'); controls.append(button);
  frame.update({ title: 'Lái cẩu', remainingS: 61.375, quality: 1.22 });
  assert.equal(frame.root.querySelectorAll('.v2k-shift-timer').length, 1); assert.equal(frame.root.querySelectorAll('.v2k-quality-meter').length, 1);
  assert.equal(frame.root.querySelector('[data-port-slot="controls"]'), controls); assert.equal(controls.children[0], button);
  assert.match(frame.root.querySelector('.v2k-shift-timer').textContent, /01:02/);
  assert.match(frame.root.querySelector('.v2k-quality-meter').textContent, /Ước tính.*1,22/);
  frame.update({ title: 'Xong', remainingS: 0, quality: 1.25, authoritative: true });
  assert.match(frame.root.querySelector('.v2k-quality-meter').textContent, /Kết quả.*1,25/);
  frame.dispose(); frame.dispose(); assert.equal(e.root.children.length, 0); assert.equal(e.listeners(), 0);
});

test('G3h all real ordinary mounts use G2 accept/record/finish and release CSS on dispose and failed accept', async () => {
  for (const jobId of Object.keys(portMiniGames)) {
    const e = environment(), offer = e.service.offers('solo', e.ctx).find(o => o.jobId === jobId);
    assert.equal(offer.available, true, jobId);
    let body; const ui = mountPortJob({ ...e, enabled: true, tables, offer,
      transport: { accept: b => e.service.accept('solo', b, e.ctx), finish: b => { body = b; return e.service.finish('solo', b, e.ctx); } } });
    await ui.ready; assert.equal(e.root.querySelectorAll('.v2k-mini-game-frame').length, 1, jobId);
    assert.equal(e.root.querySelectorAll('.v2k-shift-timer').length, 1); assert.equal(e.root.querySelectorAll('.v2k-quality-meter').length, 1);
    e.setNow(epoch + 200.375); ui.update();
    const button = e.root.querySelector(jobId === 'boc_xep' ? '[data-stevedore-action="camera"]' : jobId === 'lai_cau' ? '[data-crane-action="camera"]' : '[data-action="unused"]');
    if (button) { button.click(); assert.ok(ui.snapshot().runner.eventCount > 0); }
    ui.resize({ width: 1280, height: 720 }); e.win.dispatchEvent(new Event('blur'));
    e.setNow(epoch + offer.task.durationMs); const result = await ui.runner.finish();
    assert.equal(result.finished, true); assert.equal(result.valid, false); assert.equal(result.money, 0);
    assert.ok(Array.isArray(body.events)); ui.dispose(); ui.dispose();
    assert.equal(e.root.children.length, 0); assert.equal(e.listeners(), 0, jobId);
    assert.equal(e.doc.querySelectorAll('[data-port-css]').length, 0, jobId);
  }
  const e = environment(), offer = e.service.offers('solo', e.ctx)[0];
  const rejected = mountPortJob({ ...e, enabled: true, tables, offer, transport: { accept: async () => { throw Error('offline'); }, finish: async () => {} } });
  await assert.rejects(rejected.ready, /offline/); rejected.dispose(); assert.equal(e.doc.querySelectorAll('[data-port-css]').length, 0);
  let resolve; const pending = mountPortJob({ ...e, enabled: true, tables, offer, transport: { accept: () => new Promise(r => resolve = r), finish: async () => {} } });
  pending.dispose(); resolve({ accepted: true }); await pending.ready; assert.equal(e.root.children.length, 0); assert.equal(e.doc.querySelectorAll('[data-port-css]').length, 0);
});

test('G3h ordinary solo lifecycle reaches real G2 finish for every port job and keeps one shared wallet', () => {
  const e = environment(), results = [];
  for (const jobId of Object.keys(portMiniGames)) {
    const offer = e.service.offers('solo', e.ctx).find(o => o.jobId === jobId);
    assert.equal(offer.available, true, `${jobId}:${offer.reason}`);
    const accepted = e.service.accept('solo', { taskId: offer.taskId, reqId: 200 + results.length }, e.ctx);
    assert.equal(accepted.accepted, true);
    e.setNow(e.clock.nowMs() + offer.minDurationS * 1000 + 1);
    const result = e.service.finish('solo', { taskId: offer.taskId, reqId: 300 + results.length, events: [] }, e.ctx);
    assert.equal(result.finished, true); assert.equal(result.valid, false); assert.equal(result.money, 0); assert.equal(result.jobXp, 0);
    results.push({ jobId, taskId: offer.taskId });
    // Next game day, same daytime window; clock remains monotonic.
    e.setNow(epoch + results.length * GAME_DAY_S * 1000);
  }
  assert.equal(e.service.state().tasks.filter(t => t.status === 'done').length, 4);
  assert.equal(e.store.get('v2.jobs4.pendingWallet') ?? 0, 0);
});

test('G3h lobby transport fixture: one poll, late reply ignored after role change, abort/dispose and remount', async () => {
  const e = environment(); let resolve, calls = 0, signal;
  const transport = fixtureTransport({ state: (_body, opts) => { calls++; signal = opts.signal; return new Promise(r => resolve = r); } });
  const ui = mountShipLobby({ ...e, enabled: true, transport, state: model(), mountRunning: false });
  assert.equal([...e.scheduled.values()][0].ms, 3000);
  const p = ui.poll(); await flush(); await ui.poll(); assert.equal(calls, 1);
  ui.root.querySelector('[data-role="chang_buoc"]').click(); resolve({ state: model(4) }); await p;
  assert.equal(ui.snapshot().state.revision, 0);
  const second = ui.poll(); await flush(); ui.dispose(); ui.dispose(); assert.equal(signal.aborted, true);
  resolve({ state: model(9) }); await second; assert.equal(ui.snapshot().state.revision, 0);
  assert.equal(e.scheduled.size, 0); assert.equal(e.listeners(), 0); assert.equal(e.doc.querySelectorAll('[data-port-css]').length, 0);
  const next = mountShipLobby({ ...e, enabled: true, transport: fixtureTransport(), state: model(10), mountRunning: false }); assert.equal(next.snapshot().state.revision, 10); next.dispose();
});

test('G3h lobby transport fixture: exact lost-create retry, stale refetch and authenticated leader permissions', async () => {
  const e = environment(), requests = []; let lost = true, rev = 0;
  const transport = fixtureTransport({ create: async body => { requests.push(structuredClone(body)); if (lost) { lost = false; throw Error('lost response'); } return { state: model() }; },
    start: async body => { requests.push(structuredClone(body)); return rev++ === 0 ? { error: 'stale_revision' } : { state: model(6, 'running') }; }, state: async () => ({ state: model(5) }) });
  const ui = mountShipLobby({ ...e, enabled: true, transport, mountRunning: false });
  await ui.command('create'); assert.equal(ui.snapshot().connected, false); assert.ok(ui.snapshot().pending);
  await ui.command('retry'); assert.deepEqual(requests[0], requests[1]); assert.equal(ui.snapshot().pending, null);
  await ui.command('start'); assert.equal(ui.snapshot().state.revision, 5);
  await ui.command('start'); assert.equal(requests[3].revision, 5); assert.notEqual(requests[3].reqId, requests[2].reqId);
  assert.equal([...e.scheduled.values()][0].ms, 1000); ui.dispose();
  const other = mountShipLobby({ ...e, enabled: true, transport, state: model(), party: { leaderId: 'other', member: true }, mountRunning: false });
  for (const op of ['create', 'start', 'cancel']) assert.deepEqual(await other.command(op), { error: 'forbidden' });
  assert.equal(requests.length, 4); other.dispose();
});

test('G3h real solo lobby creates/starts own role with G14 and G3f; no second poll and complete cleanup', async () => {
  const e = environment(), ui = mountShipLobby({ ...e, enabled: true, profile: 'T0' });
  await ui.command('create'); assert.equal(ui.snapshot().state.members.filter(m => m.npc).length, 3);
  await ui.command('start'); assert.equal(ui.snapshot().state.status, 'running');
  assert.equal(e.root.querySelectorAll('.v2k-mini-game-frame').length, 1); assert.equal(e.root.querySelectorAll('.v2k-shift-timer').length, 1);
  assert.equal(ui.snapshot().running.activeLocalRecorders, 1); assert.equal(e.scheduled.size, 1);
  e.setNow(epoch + 300.375); ui.update(); e.win.dispatchEvent(new Event('blur'));
  assert.equal(ui.snapshot().running.recorder.held.length, 0); ui.dispose(); ui.dispose();
  assert.equal(e.listeners(), 0); assert.equal(e.scheduled.size, 0); assert.equal(e.root.children.length, 0);
  assert.equal(e.doc.querySelectorAll('[data-port-css]').length, 0);
});
