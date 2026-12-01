import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mountNeedsHud, needsEffects } from '../../js/v2/needs_hud.js';
import { createSoloNeeds } from '../../js/v2/solo/needs.js';
import { createMemorySoloStore } from './harness.mjs';
import { tables } from './fixtures/g10_memory.mjs';
import { S2C, STAT } from '../../js/shared/protocol.js';

class Element {
  constructor(tag, namespaceURI = 'http://www.w3.org/1999/xhtml') { this.tagName = tag; this.namespaceURI = namespaceURI; this.children = []; this.attributes = {}; this.dataset = {}; this.listeners = new Map(); this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.textContent = ''; }
  appendChild(child) { child.parent = this; this.children.push(child); return child; }
  setAttribute(k, v) { this.attributes[k] = v; }
  addEventListener(k, f) { this.listeners.set(k, f); }
  removeEventListener(k) { this.listeners.delete(k); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); }
  click() { this.listeners.get('click')?.(); }
}
function dom() {
  const events = [], storage = new Map();
  return { events, backing: storage, document: { createElement: tag => new Element(tag), createElementNS: (ns, tag) => new Element(tag, ns), body: new Element('body'), head: new Element('head') },
    window: { CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } }, dispatchEvent: e => events.push(e),
      localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) } } };
}
const all = e => [e, ...e.children.flatMap(all)];
const rings = hud => all(hud.element).filter(e => e.attributes.role === 'progressbar');

test('G10 HUD: disabled mount makes no DOM/storage calls; rings have HTML labels and low words/shape', () => {
  assert.equal(mountNeedsHud({ enabled: false }), null);
  const env = dom(), hud = mountNeedsHud({ ...env, tables, enabled: true, tier: 1, lite: true });
  assert.equal(rings(hud).length, 2); assert.deepEqual(rings(hud).map(r => r.attributes['aria-label']), ['Bụng no', 'Sức']);
  assert.ok(all(hud.element).some(e => e.tagName === 'span' && e.textContent === 'Bụng no'));
  assert.deepEqual(all(hud.element).filter(e => e.tagName === 'use').map(e => e.attributes.href),
    ['d2-need-bung-no', 'd2-need-suc'].map(id => new URL(`../../assets/v2/d2-icons.svg#${id}`, import.meta.url).href));
  const icons = all(hud.element).filter(e => e.tagName === 'svg'); assert.equal(icons.length, 2);
  assert.ok(icons.every(e => e.namespaceURI === 'http://www.w3.org/2000/svg' && e.attributes['aria-hidden'] === 'true' && e.attributes.focusable === 'false'));
  assert.ok(!all(hud.element).some(e => e.tagName === 'text'));
  assert.ok(rings(hud).every(r => r.children.some(e => e.tagName === 'span' && e.className === 'v2-need-value')));
  hud.update({ bungNo: 29, suc: 0 }); assert.deepEqual(needsEffects(), { moveMul: .9, canRun: true, heavyTaskMul: .9 });
  assert.equal(all(hud.element).filter(e => e.textContent === 'Thấp').length, 2);
  assert.equal(rings(hud)[0].parent.dataset.low, 'true');
  assert.deepEqual(env.events.at(-1).detail, needsEffects()); assert.equal(env.events.at(-1).type, 'hp-v2-needs');
  const count = env.events.length; hud.update({ bungNo: 28, suc: 0 }); assert.equal(env.events.length, count);
  hud.update({ bungNo: 0, suc: 0 }); assert.equal(env.events.at(-1).detail.canRun, false);
  const css = fs.readFileSync(new URL('../../css/v2/needs.css', import.meta.url), 'utf8');
  assert.match(css, /dashed/); assert.match(css, /animation: none/); assert.match(css, /max-width: calc\(100vw/);
  hud.dispose(); hud.dispose(); assert.equal(env.document.body.children.length, 0); assert.equal(env.document.head.children.length, 0);
});

test('G10 HUD: decoded STATS masks update only needs, disposer unsubscribes', () => {
  const env = dom(); let receive, off = 0;
  const hud = mountNeedsHud({ ...env, tables, enabled: true, subscribeStats: fn => { receive = fn; return () => off++; } });
  receive({ op: S2C.STATS, mask: (1 << STAT.HUNGER) | (1 << STAT.STAMINA), v: [10, 0, 20, 0, 0], r: [0, 0, 0, 0, 0] });
  assert.deepEqual(rings(hud).map(r => r.attributes['aria-valuenow']), ['10', '20']);
  receive({ op: S2C.STATS, mask: 1 << STAT.MONEY, v: [0, 0, 0, 0, 0], money: 1000 });
  assert.deepEqual(rings(hud).map(r => r.attributes['aria-valuenow']), ['10', '20']);
  hud.dispose(); assert.equal(off, 1);
});

test('G10 HUD: per-viewer hide toggle, throwing storage access/read/write and English HTML', () => {
  const env = dom(); let hud = mountNeedsHud({ ...env, tables, enabled: true, viewerId: 'a' });
  all(hud.element).find(e => e.tagName === 'button').click(); assert.equal(hud.element.children[0].hidden, true); hud.dispose();
  hud = mountNeedsHud({ ...env, tables, enabled: true, viewerId: 'a' }); assert.equal(hud.element.children[0].hidden, true); hud.dispose();
  hud = mountNeedsHud({ ...env, tables, enabled: true, viewerId: 'b', language: 'en' }); assert.equal(hud.element.children[0].hidden, false);
  assert.deepEqual(rings(hud).map(r => r.attributes['aria-label']), ['Fullness', 'Energy']); hud.dispose();
  for (const throwing of [ { getItem() { throw Error('read denied'); }, setItem() { throw Error('write denied'); } }, null ]) {
    const e = dom(); if (!throwing) Object.defineProperty(e.window, 'localStorage', { get() { throw Error('access denied'); } });
    const h = mountNeedsHud({ ...e, tables, enabled: true, ...(throwing ? { storage: throwing } : {}) });
    all(h.element).find(n => n.tagName === 'button').click(); assert.equal(h.element.children[0].hidden, true); h.dispose();
  }
});

test('G10 HUD: values and events follow the solo adapter without touching the controls', () => {
  const env = dom(); let at = 1000000;
  const solo = createSoloNeeds({ store: createMemorySoloStore(), tables, now: () => at });
  const hud = mountNeedsHud({ ...env, tables, enabled: true, solo });
  at += 20000000; hud.refresh(); assert.equal(rings(hud)[0].attributes['aria-valuenow'], '0'); assert.equal(needsEffects().canRun, false);
  hud.dispose();
});
