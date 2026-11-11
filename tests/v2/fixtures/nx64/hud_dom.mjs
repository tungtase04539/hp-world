// Minimal DOM conventions copied from G10's HUD fixture, with lifecycle counts.
class Element {
  constructor(tag) {
    this.tagName = tag; this.children = []; this.attributes = {}; this.dataset = {};
    this.listeners = new Map(); this.style = { setProperty: (k, v) => { this.style[k] = v; } };
    this.textContent = '';
  }
  appendChild(child) { child.parent = this; this.children.push(child); return child; }
  setAttribute(k, v) { this.attributes[k] = v; }
  addEventListener(k, f) { this.listeners.set(k, f); }
  removeEventListener(k, f) { if (this.listeners.get(k) === f) this.listeners.delete(k); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); }
  click() { this.listeners.get('click')?.(); }
}

export function dom() {
  const events = [], backing = new Map(), nodes = [], windowListeners = new Map();
  const createElement = tag => { const node = new Element(tag); nodes.push(node); return node; };
  const document = { createElement, body: createElement('body'), head: createElement('head') };
  const window = {
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
    dispatchEvent: event => events.push(event),
    addEventListener: (type, fn) => windowListeners.set(type, fn),
    removeEventListener: (type, fn) => { if (windowListeners.get(type) === fn) windowListeners.delete(type); },
    localStorage: { getItem: key => backing.get(key), setItem: (key, value) => backing.set(key, value) },
  };
  return { events, backing, document, window,
    counts: () => ({ dom: document.body.children.length, css: document.head.children.length,
      listeners: nodes.reduce((sum, node) => sum + node.listeners.size, windowListeners.size) }),
  };
}

export const descendants = node => [node, ...node.children.flatMap(descendants)];
export const rings = hud => descendants(hud.element).filter(node => node.attributes.role === 'progressbar');
export const readings = hud => rings(hud).map(node => node.attributes['aria-valuenow']);
export const toggle = hud => descendants(hud.element).find(node => node.tagName === 'button');
