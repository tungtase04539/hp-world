// Structural DOM for CPU input checks; no browser or rendering claim.
export function structuralDoc() {
  class Element {
    constructor(tag, doc) {
      this.tagName = tag.toUpperCase(); this.ownerDocument = doc; this.nodeType = 1;
      this.children = []; this.dataset = {}; this.attrs = {}; this.className = ''; this._text = '';
      this.style = { setProperty(key, value) { this[key] = String(value); } };
      this.listeners = new Map();
    }
    set textContent(value) { this.replaceChildren(); this._text = String(value); }
    get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
    append(...children) {
      for (const child of children) {
        child.parentNode?.removeChild(child); child.parentNode = this; this.children.push(child);
      }
    }
    appendChild(child) { this.append(child); return child; }
    removeChild(child) { this.children = this.children.filter(value => value !== child); child.parentNode = null; }
    remove() { this.parentNode?.removeChild(this); }
    replaceChildren(...children) {
      for (const child of this.children) child.parentNode = null;
      this.children = []; this._text = ''; this.append(...children);
    }
    contains(child) { return child === this || this.children.some(value => value.contains(child)); }
    setAttribute(key, value) {
      this.attrs[key] = String(value);
      if (key.startsWith('data-')) this.dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(value);
    }
    getAttribute(key) { return this.attrs[key] ?? null; }
    removeAttribute(key) { delete this.attrs[key]; }
    addEventListener(type, listener) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(listener);
    }
    removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener); }
    dispatchEvent(event) {
      event.preventDefault ||= () => {}; event.stopPropagation ||= () => {}; event.target ||= this;
      for (const listener of this.listeners.get(event.type) || []) listener(event);
      return true;
    }
    focus() { this.ownerDocument.activeElement = this; }
    setPointerCapture() {}
    releasePointerCapture() {}
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
    querySelectorAll(selector) {
      const matches = child => {
        if (selector.startsWith('.')) return child.className.split(/\s+/).includes(selector.slice(1));
        if (selector.startsWith('[')) {
          const match = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(selector);
          return match && (match[2] === undefined ? child.getAttribute(match[1]) !== null : child.getAttribute(match[1]) === match[2]);
        }
        return child.tagName.toLowerCase() === selector;
      };
      return this.children.flatMap(child => [...(matches(child) ? [child] : []), ...child.querySelectorAll(selector)]);
    }
  }
  const doc = { createElement: tag => new Element(tag, doc), createElementNS: (_ns, tag) => new Element(tag, doc) };
  doc.head = doc.createElement('head'); doc.body = doc.createElement('body'); doc.documentElement = doc.createElement('html');
  return doc;
}

export function suppliedKit(doc) {
  return {
    render: Object.fromEntries(['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].map(name => [name, () => doc.createElement('section')])),
    update() {}, glyph: () => doc.createElement('span'), ensureCss() {},
  };
}

export function environment(task, { lang, prose } = {}) {
  const doc = structuralDoc(), root = doc.createElement('main'), log = [], clean = [];
  doc.body.append(root);
  let now = 0, finished = 0, cancelled = 0;
  const options = {
    root, task, lang, prose, kit: suppliedKit(doc), clock: { now: () => now }, input: { target: root },
    runner: { record: event => log.push(structuredClone(event)), finish: () => finished++, cancel: () => cancelled++ },
    scene: { mount: () => ({ update() {}, dispose: () => clean.push('scene') }), set() {} },
    camera: { enter: () => ({ update() {}, dispose: () => clean.push('camera') }), setPose() {} },
    assets: { acquire: id => ({ dispose: () => clean.push(id) }) },
    sfx: { play() {}, stopAll: () => clean.push('sfx') },
  };
  return {
    options, doc, root, log, clean, at: value => { now = value; },
    get finished() { return finished; }, get cancelled() { return cancelled; },
    action: name => root.querySelector(`[data-service-action="${name}"]`),
    key(type, code) { root.dispatchEvent({ type, code }); },
    click(name) {
      const node = this.action(name);
      if (!node) throw Error(`Missing action: ${name}`);
      if (!node.disabled) node.dispatchEvent({ type: 'click' });
    },
  };
}
