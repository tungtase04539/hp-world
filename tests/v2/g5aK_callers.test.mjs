import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Shared test DOM: it models detach/focus, attributes and event ownership only.
// Rendering, models, formatters and every family caller below are real modules.
export function fakeDocument(width = 1280, height = 720) {
  let doc;
  class Target {
    constructor() { this.listeners = new Map(); }
    addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type).add(fn); }
    removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
    dispatchEvent(e) { e.target ||= this; e.preventDefault ||= () => {}; e.stopPropagation ||= () => {}; for (const fn of this.listeners.get(e.type) || []) fn(e); return true; }
    get listenerCount() { return [...this.listeners.values()].reduce((n, set) => n + set.size, 0); }
  }
  class Element extends Target {
    constructor(tag) {
      super(); this.ownerDocument = doc; this.nodeType = 1; this.tagName = tag.toUpperCase(); this.children = []; this.parentNode = null;
      this.dataset = {}; this.attrs = {}; this.style = { setProperty(k, v) { this[k] = String(v); }, getPropertyValue(k) { return this[k] || ''; } };
      this.className = ''; this._text = ''; this.hidden = false; this.replaceCount = 0; this.textWrites = 0; this.focusCalls = 0;
    }
    get childNodes() { return this.children; }
    get parentElement() { return this.parentNode; }
    get isConnected() { return !!doc.documentElement?.contains(this); }
    get classList() { return { contains: name => this.className.split(/\s+/).includes(name),
      add: (...names) => { this.className = [...new Set(this.className.split(/\s+/).filter(Boolean).concat(names))].join(' '); },
      remove: (...names) => { this.className = this.className.split(/\s+/).filter(n => !names.includes(n)).join(' '); } }; }
    appendChild(el) { el.remove(); this.children.push(el); el.parentNode = this; return el; }
    append(...els) { for (const el of els) this.appendChild(el); }
    prepend(...els) { for (const el of els.reverse()) { el.remove(); this.children.unshift(el); el.parentNode = this; } }
    removeChild(el) {
      if (el.isConnected && el.contains(doc.activeElement)) doc.activeElement = doc.body;
      this.children.splice(this.children.indexOf(el), 1); el.parentNode = null; return el;
    }
    remove() { this.parentNode?.removeChild(this); }
    replaceChildren(...els) { this.replaceCount++; for (const el of [...this.children]) el.remove(); this._text = ''; this.append(...els); }
    set textContent(value) { this.textWrites++; this.replaceChildren(); this._text = String(value); }
    get textContent() { return this._text + this.children.map(el => el.textContent).join(''); }
    contains(el) { return this === el || this.children.some(c => c.contains(el)); }
    setAttribute(key, value) {
      value = String(value);
      if (key === 'class') this.className = value;
      else if (key.startsWith('data-')) this.dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
      else this.attrs[key] = value;
    }
    getAttribute(key) {
      if (key === 'class') return this.className;
      if (key.startsWith('data-')) return this.dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] ?? null;
      return this.attrs[key] ?? (['rel', 'href', 'type'].includes(key) ? this[key] : null) ?? null;
    }
    removeAttribute(key) { if (key.startsWith('data-')) delete this.dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())]; else delete this.attrs[key]; }
    hasAttribute(key) { return this.getAttribute(key) !== null; }
    matches(selector) {
      return selector.split(',').some(s => {
        s = s.trim(); const attrs = [...s.matchAll(/\[([^=\]]+)(?:="([^"]*)")?\]/g)];
        if (attrs.some(([, key, value]) => value === undefined ? !this.hasAttribute(key) : this.getAttribute(key) !== value)) return false;
        s = s.replace(/\[[^\]]+\]/g, '');
        const tag = s.match(/^[\w-]+/)?.[0]; if (tag && this.tagName !== tag.toUpperCase()) return false;
        return [...s.matchAll(/\.([\w-]+)/g)].every(([, cls]) => this.classList.contains(cls));
      });
    }
    querySelectorAll(s) { return this.children.flatMap(el => [...(el.matches(s) ? [el] : []), ...el.querySelectorAll(s)]); }
    querySelector(s) { return this.querySelectorAll(s)[0] ?? null; }
    closest(s) { return this.matches(s) ? this : this.parentNode?.closest(s) ?? null; }
    focus() { this.focusCalls++; doc.activeElement = this; }
    click() { if (!this.disabled) this.dispatchEvent({ type: 'click' }); }
    getBoundingClientRect() { return { x: 0, y: 0, left: 0, top: 0, width, height, right: width, bottom: height }; }
    setPointerCapture() {} releasePointerCapture() {} hasPointerCapture() { return true; }
  }
  doc = new Target(); doc.createElement = tag => new Element(tag); doc.createElementNS = (_ns, tag) => new Element(tag);
  doc.documentElement = doc.createElement('html'); doc.head = doc.createElement('head'); doc.body = doc.createElement('body'); doc.documentElement.append(doc.head, doc.body);
  doc.querySelectorAll = s => doc.documentElement.querySelectorAll(s); doc.querySelector = s => doc.querySelectorAll(s)[0] ?? null;
  const win = new Target(); win.matchMedia = () => Object.assign(new Target(), { matches: false }); win.getComputedStyle = () => ({ getPropertyValue: () => '0' });
  doc.defaultView = win; doc.activeElement = doc.body; return doc;
}

export function serialize(el) {
  const sorted = o => Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v !== 'function').sort(([a], [b]) => a.localeCompare(b)));
  const attributes = { ...el.attrs };
  for (const key of ['type','rel','href','src','alt','width','height','min','max','step','value','id']) if (Object.hasOwn(el, key)) attributes[key] = String(el[key]);
  if (el.disabled) attributes.disabled = '';
  return { tag: el.tagName, class: el.className, dataset: sorted(el.dataset), attributes: sorted(attributes), text: el._text,
    hidden: el.hidden, style: sorted(el.style), children: el.children.map(serialize) };
}

export async function callerModules(root = new URL('../../', import.meta.url)) {
  const load = rel => import(new URL(rel, root));
  const [kit, port, frame, service, musician, food, harness] = await Promise.all([
    load('js/ui/v2kit.js'), load('js/jobs4/port/index.js'), load('js/jobs4/port/frame.js'), load('js/jobs4/service/index.js'),
    load('js/shared/v2/jobs/service/musician.js'), load('js/jobs4/food/hud.js'), load('tests/v2/harness.mjs'),
  ]);
  return { ...kit, ...port, ...frame, ...service, ...musician, ...food, tables: harness.loadTables(root),
    look: JSON.parse(fs.readFileSync(new URL('content/v2/jobs_food_look.json', root))) };
}
function environment(m) {
  const doc = fakeDocument(); globalThis.document = doc;
  const host = doc.createElement('main'); doc.body.append(host);
  return { doc, host, kit: m.createV2Kit({ doc, tables: m.tables, tier: 1 }) };
}
export function portSequence(m) {
  const { doc, host, kit } = environment(m), snapshots = [];
  // Intercept the existing adapter's header lookup so its reliance is explicit.
  const renderFrame = kit.render.MiniGameFrame;
  let foundHeader = false;
  const forwarding = { ...kit, render: { ...kit.render, MiniGameFrame(p) { const el = renderFrame(p); foundHeader = !!el.querySelector('.v2k-mini-header'); return el; } } };
  const frame = m.createPortFrame({ enabled: true, root: host, kit: m.createPortKit(forwarding), clock: { nowMs: () => 2000 } });
  assert.equal(foundHeader, true); assert.ok(frame.root.querySelector('.v2k-mini-header'));
  assert.equal(frame.root.querySelectorAll('[data-action="abandon"]').length, 0);
  assert.equal(frame.root.querySelectorAll('[data-action="leave"]').length, 1);
  assert.equal(frame.root.querySelectorAll('.v2k-shift-timer').length, 1);
  assert.equal(frame.root.querySelectorAll('.v2k-quality-meter').length, 1);
  snapshots.push(serialize(host));
  frame.update({ title: 'Ca cảng', remainingS: 180, quality: 1.25, step: '1 / 3', gameHour: 21 }); snapshots.push(serialize(host));
  frame.setEstimate(1, { authoritative: true }); snapshots.push(serialize(host));
  assert.match(frame.root.querySelector('.v2k-shift-timer').textContent, /03:00/);
  assert.match(frame.root.querySelector('.v2k-quality-meter').textContent, /1,00/);
  frame.dispose(); frame.dispose(); assert.equal(host.children.length, 0); snapshots.push(serialize(doc.documentElement)); return snapshots;
}
export function serviceSequence(m) {
  const { doc, host, kit } = environment(m), snapshots = [];
  const task = m.musicianPlugin.makeTask('g5ak-caller', 'hoc_viec'); let at = 0, cancelled = 0;
  const mounted = m.mountServiceJob({ enabled: true, jobId: task.jobId, task, root: host, tables: m.tables, kit,
    clock: { now: () => at }, input: { target: doc.body }, runner: { record() {}, finish() {}, cancel() { cancelled++; } } });
  for (const next of [0, 1500, task.stimuli[0].targetAtMs]) {
    at = next; mounted.update(); const frame = host.querySelector('.g6-service-frame');
    assert.ok(frame.classList.contains('v2k-mini-game-frame'));
    assert.equal(frame.querySelectorAll('.v2k-mini-header').length, 0);
    assert.equal(frame.querySelectorAll('[data-action="abandon"]').length, 0);
    assert.equal(frame.querySelectorAll('.g6-timer').length, 1); assert.equal(frame.querySelectorAll('.g6-quality').length, 1);
    snapshots.push(serialize(host));
  }
  host.querySelector('[data-service-action="cancel"]').click(); assert.equal(cancelled, 1);
  mounted.dispose(); assert.equal(host.children.length, 0); snapshots.push(serialize(doc.documentElement)); return snapshots;
}
export function foodSequence(m) {
  const { doc, host, kit } = environment(m), snapshots = [];
  const hud = m.createFoodHud({ root: host, look: m.look, profile: 'T1', kit, clock: { now: () => 2000 } });
  assert.equal(hud.ok, true);
  const timer = hud.element.querySelector('.v2k-shift-timer'), meter = hud.element.querySelector('.v2k-quality-meter'), leave = hud.element.querySelector('[data-action="abandon"]');
  assert.ok(timer && meter && leave);
  for (const [remainingMs, quality] of [[240000, 1.25], [180000, 1], [59000, .8]]) {
    hud.setState({ jobId: 'banh_da_cua', stationId: 'noi_rieu', orderId: 'o1', cueId: 'c1', stageId: 'noi_tang', quality, remainingMs,
      gauges: [], controls: [{ id: 'work', kind: 'work', label: 'Vớt', enabled: true }], accessibility: {} }); hud.update(2000);
    assert.equal(hud.element.querySelector('.v2k-shift-timer'), timer); assert.equal(hud.element.querySelector('.v2k-quality-meter'), meter);
    assert.equal(hud.element.querySelector('[data-action="abandon"]'), leave); snapshots.push(serialize(host));
  }
  assert.match(timer.textContent, /00:59/); assert.match(meter.textContent, /0,80/);
  hud.dispose(); hud.dispose(); assert.equal(host.children.length, 0); assert.equal(doc.defaultView.listenerCount, 0);
  snapshots.push(serialize(doc.documentElement)); return snapshots;
}

// The other two G5aK tests and the evidence parity script share only helpers.
// This file's guards run unchanged against both BASE and candidate.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [family, sequence] of [['port', portSequence], ['service', serviceSequence], ['food', foodSequence]]) {
    test(`G5aK caller regression: ${family} keeps its real G14 composition`, async () => sequence(await callerModules()));
  }
}
