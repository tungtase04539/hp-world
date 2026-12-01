// Structural DOM for input/lifetime assertions; native Chrome supplies visual behavior.
export function createDocument() {
  class Target {
    listeners = new Map();
    addEventListener(name, fn) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(fn); }
    removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn); }
    dispatchEvent(event) {
      event.preventDefault ??= () => {}; event.stopPropagation ??= () => {}; event.target ??= this;
      for (const fn of [...(this.listeners.get(event.type) ?? [])]) fn(event);
      this['on' + event.type]?.(event); return true;
    }
  }
  class Element extends Target {
    constructor(tag) {
      super(); this.tagName = tag.toUpperCase(); this.nodeType = 1; this.ownerDocument = doc;
      this.children = []; this.attrs = {}; this.dataset = {}; this.className = ''; this._text = '';
      this.style = { setProperty(key, value) { this[key] = String(value); } };
      this.classList = { add: (...names) => { this.className = [...new Set(this.className.split(' ').concat(names))].join(' '); },
        remove: (...names) => { this.className = this.className.split(' ').filter(n => !names.includes(n)).join(' '); },
        contains: name => this.className.split(' ').includes(name) };
    }
    get childNodes() { return this.children; }
    get isConnected() { return this === doc.body || this === doc.head || Boolean(this.parentNode?.isConnected); }
    set textContent(value) { this.replaceChildren(); this._text = String(value ?? ''); }
    get textContent() { return this._text + this.children.map(n => n.textContent ?? '').join(''); }
    append(...nodes) {
      for (let node of nodes) { if (node == null) continue; if (typeof node === 'string') node = doc.createTextNode(node);
        node.remove?.(); node.parentNode = this; this.children.push(node); }
    }
    appendChild(node) { this.append(node); return node; }
    replaceChildren(...nodes) { for (const node of this.children) node.parentNode = null; this.children = []; this._text = ''; this.append(...nodes); }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(n => n !== this); this.parentNode = null; }
    contains(node) { return this === node || this.children.some(child => child.contains?.(node)); }
    setAttribute(key, value) { this.attrs[key] = String(value); if (key.startsWith('data-')) this.dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(value); }
    getAttribute(key) { return this.attrs[key] ?? null; }
    removeAttribute(key) { delete this.attrs[key]; }
    matches(selector) {
      if (selector.startsWith('.')) return this.classList.contains(selector.slice(1));
      if (selector.startsWith('#')) return this.id === selector.slice(1);
      const attr = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(selector);
      if (attr) return attr[2] === undefined ? this.getAttribute(attr[1]) !== null : this.getAttribute(attr[1]) === attr[2];
      return this.tagName.toLowerCase() === selector;
    }
    querySelectorAll(selector) { const selectors = selector.split(',').map(s => s.trim()); return this.children.flatMap(n => [
      ...(selectors.some(s => n.matches?.(s)) ? [n] : []), ...(n.querySelectorAll?.(selector) ?? [])]); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
    focus() { doc.activeElement = this; }
    click() { if (!this.disabled) this.dispatchEvent({ type: 'click' }); }
    setPointerCapture() {} releasePointerCapture() {}
  }
  const doc = new Target();
  doc.createElement = tag => new Element(tag); doc.createElementNS = (_namespace, tag) => new Element(tag);
  doc.createTextNode = value => ({ nodeType: 3, textContent: String(value), remove() {
    if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(n => n !== this); this.parentNode = null;
  } });
  doc.head = doc.createElement('head'); doc.body = doc.createElement('body'); doc.documentElement = doc.createElement('html');
  doc.documentElement.lang = 'vi'; doc.defaultView = new Target(); doc.activeElement = doc.body;
  doc.querySelector = selector => doc.head.querySelector(selector) ?? doc.body.querySelector(selector);
  doc.getElementById = id => doc.querySelector('#' + id);
  return doc;
}
