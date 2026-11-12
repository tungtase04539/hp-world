import assert from 'node:assert/strict';
import {mountMarket} from '../../../../js/jobs4/service/market.js';
import {marketPlugin} from '../../../../js/shared/v2/jobs/service/market.js';

// CPU structural DOM, adapted from the published G6 harness without importing tests.
export function structuralDoc() {
  const nodes = [];
  class Element {
    constructor(tag, doc) {
      this.tagName = tag.toUpperCase(); this.ownerDocument = doc; this.nodeType = 1;
      this.children = []; this.attrs = {}; this.dataset = {}; this.listeners = new Map();
      this.style = {setProperty(key, value) { this[key] = String(value); }};
      this.className = ''; this._text = ''; nodes.push(this);
    }
    set textContent(value) { this.replaceChildren(); this._text = String(value); }
    get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
    append(...items) { for (const item of items) { item.parentNode?.removeChild(item); item.parentNode = this; this.children.push(item); } }
    appendChild(item) { this.append(item); return item; }
    removeChild(item) { this.children = this.children.filter(child => child !== item); item.parentNode = null; }
    remove() { this.parentNode?.removeChild(this); }
    replaceChildren(...items) { for (const item of this.children) item.parentNode = null; this.children = []; this._text = ''; this.append(...items); }
    contains(item) { return this === item || this.children.some(child => child.contains(item)); }
    setAttribute(key, value) {
      this.attrs[key] = String(value);
      if (key.startsWith('data-')) this.dataset[key.slice(5).replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase())] = String(value);
    }
    getAttribute(key) { return this.attrs[key] ?? null; }
    removeAttribute(key) { delete this.attrs[key]; }
    addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type).add(fn); }
    removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
    dispatchEvent(event) {
      event.target ||= this; event.preventDefault ||= () => {}; event.stopPropagation ||= () => {};
      for (const fn of this.listeners.get(event.type) || []) fn(event);
      return true;
    }
    focus() { this.ownerDocument.activeElement = this; }
    setPointerCapture() {}
    releasePointerCapture() {}
    matches(selector) {
      if (selector.startsWith('.')) return this.className.split(/\s+/).includes(selector.slice(1));
      if (selector.startsWith('[')) {
        const match = selector.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
        return Boolean(match && (match[2] === undefined ? this.getAttribute(match[1]) !== null : this.getAttribute(match[1]) === match[2]));
      }
      return this.tagName.toLowerCase() === selector;
    }
    closest(selector) { return this.matches(selector) ? this : this.parentNode?.closest(selector) ?? null; }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    querySelectorAll(selector) { return this.children.flatMap(child => [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)]); }
  }
  const doc = {nodes, createElement: tag => new Element(tag, doc), createElementNS: (_ns, tag) => new Element(tag, doc)};
  doc.head = doc.createElement('head'); doc.body = doc.createElement('body'); doc.documentElement = doc.createElement('html');
  // Give document/window listeners the same observable lifetime as element listeners.
  const events = doc.createElement('document'), view = doc.createElement('window');
  for (const key of ['addEventListener', 'removeEventListener', 'dispatchEvent']) doc[key] = events[key].bind(events);
  doc.defaultView = view; doc.querySelector = selector => doc.head.querySelector(selector) ?? doc.body.querySelector(selector);
  return doc;
}

export function kitDouble(doc, calls) {
  const render = Object.fromEntries(['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].map(kind => [kind, props => {
    calls.push({kind, props}); const element = doc.createElement('section'); element.setAttribute('data-kit-component', kind); return element;
  }]));
  return Object.freeze({render: Object.freeze(render), update(element, props) { calls.push({kind: 'update', element, props}); },
    glyph(id, props) { calls.push({kind: 'glyph', id, props}); return doc.createElement('span'); }, ensureCss() {}});
}

export function host({rank = 'tho', lang = 'en', ctx = {}, task = marketPlugin.makeTask('nx239-market', rank, ctx), mount = mountMarket, prose, documentLang = 'vi'} = {}) {
  const doc = structuralDoc(), root = doc.createElement('main'), input = doc.createElement('aside'), calls = [], log = [], sounds = [], scenes = [];
  doc.documentElement.lang = documentLang; doc.body.append(root, input);
  let now = 0, finished = 0, cancelled = 0, live = 0, stops = 0;
  const port = () => { live++; return {update() {}, dispose() { live--; }}; };
  const options = {root, task, lang, prose, kit: kitDouble(doc, calls), clock: {now: () => now}, input: {target: input},
    runner: {record(event) { log.push(structuredClone(event)); }, finish() { finished++; }, cancel() { cancelled++; }},
    camera: {enter: port}, scene: {mount: port, set(value) { scenes.push(structuredClone(value)); }}, assets: {acquire: port},
    sfx: {play(id, payload) { sounds.push({id, payload}); }, stopAll() { stops++; }}};
  const mounted = mount(options);
  return {doc, root, input, calls, log, sounds, scenes, task, options, mounted,
    node(selector) { const node = root.querySelector(selector); assert.ok(node, selector); return node; },
    action(name) { return this.node('[data-service-action="' + name + '"]'); },
    at(ms) { now = ms; mounted.update(); },
    key(code, target = input, repeat = false) { input.dispatchEvent({type: 'keydown', code, target, repeat}); input.dispatchEvent({type: 'keyup', code, target}); },
    get now() { return now; }, get finished() { return finished; }, get cancelled() { return cancelled; }, get live() { return live; }, get stops() { return stops; }};
}

export function drive(h, action) {
  h.at(action.atMs);
  if (action.type === 'key') { h.key(action.code); return; }
  const node = h.node(action.selector);
  if (action.type === 'input' || action.type === 'select') {
    node.value = String(action.value); node.dispatchEvent({type: action.type === 'select' ? 'change' : 'input'});
  } else if (['pointerDown', 'pointerMove', 'pointerUp'].includes(action.type)) {
    node.dispatchEvent({type: {pointerDown: 'pointerdown', pointerMove: 'pointermove', pointerUp: 'pointerup'}[action.type], pointerId: 1});
  } else {
    assert.equal(Boolean(node.disabled), false, 'enabled action ' + action.selector);
    node.dispatchEvent({type: 'click'});
  }
}

export function through(h, kind, input = 'keyboard') {
  for (const action of h.mounted.qaPlan({input})) {
    drive(h, action);
    if (h.log.at(-1)?.kind === kind) return;
  }
  assert.fail('script did not reach ' + kind);
}
