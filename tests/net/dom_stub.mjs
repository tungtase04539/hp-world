// tests/net/dom_stub.mjs — DOM tối thiểu dùng chung cho các test net/UI của Đợt 0 (không cần jsdom).
// Cùng khuôn với harness trong tests/net/age_playtime_ui.test.mjs: đủ cho js/net/net.js, js/ui/chat.js và các hộp
// thoại tự dựng (createElement/innerHTML đơn giản, classList, querySelector(All), closest, click, listener).
export class ClassList {
  constructor() { this.s = new Set(); }
  add(...c) { for (const x of c) if (x) this.s.add(x); }
  remove(...c) { for (const x of c) this.s.delete(x); }
  contains(c) { return this.s.has(c); }
  toggle(c, on) { const v = on === undefined ? !this.s.has(c) : !!on; if (v) this.s.add(c); else this.s.delete(c); return v; }
}

export class El {
  constructor(tag = 'div') {
    this.tagName = String(tag).toUpperCase(); this.nodeType = 1; this.id = '';
    this.classList = new ClassList(); this.style = {}; this.dataset = {}; this.children = [];
    this.parentNode = null; this._text = ''; this._listeners = new Map(); this.value = '';
  }
  get className() { return [...this.classList.s].join(' '); }
  set className(v) { this.classList.s = new Set(String(v ?? '').split(/\s+/).filter(Boolean)); }
  get textContent() { return this._text + this.children.map((c) => c.textContent ?? '').join(''); }
  set textContent(v) { this._text = String(v ?? ''); this.children = []; }
  get innerHTML() { return this._html || ''; }
  set innerHTML(v) {
    this._html = String(v ?? ''); this.children = [];
    const re = /<(\w+)([^>]*)>/g; let m;
    while ((m = re.exec(this._html))) {
      const el = new El(m[1]); const attrs = m[2] || '';
      const idm = /\bid="([^"]*)"/.exec(attrs); if (idm) el.id = idm[1];
      const clm = /\bclass="([^"]*)"/.exec(attrs); if (clm) el.className = clm[1];
      this.appendChild(el);
    }
  }
  appendChild(el) { el.parentNode = this; this.children.push(el); return el; }
  append(...els) { for (const el of els) this.appendChild(typeof el === 'string' ? Object.assign(new El('span'), { textContent: el }) : el); }
  replaceChildren(...els) { for(const child of this.children)child.parentNode=null;this.children=[];this._text='';this.append(...els); }
  insertBefore(el, ref) {
    el.parentNode = this;
    const i = ref ? this.children.indexOf(ref) : -1;
    if (i >= 0) this.children.splice(i, 0, el); else this.children.push(el);
    return el;
  }
  removeChild(el) {
    const i = this.children.indexOf(el);
    if (i >= 0) this.children.splice(i, 1);
    el.parentNode = null;
    return el;
  }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  get firstChild() { return this.children[0] || null; }
  get firstElementChild() { return this.children[0] || null; }
  get childElementCount() { return this.children.length; }
  matches(sel) {
    if (!sel) return false;
    if (sel[0] === '#') return this.id === sel.slice(1);
    if (sel[0] === '.') return this.classList.contains(sel.slice(1));
    return this.tagName === sel.toUpperCase();
  }
  querySelector(sel) { return this.descendants().find((e) => e.matches && e.matches(sel)) || null; }
  querySelectorAll(sel) { return this.descendants().filter((e) => e.matches && e.matches(sel)); }
  descendants() { const out = []; const walk = (n) => { for (const c of n.children || []) { out.push(c); walk(c); } }; walk(this); return out; }
  closest(sel) { let n = this; while (n) { if (n.matches && n.matches(sel)) return n; n = n.parentNode; } return null; }
  addEventListener(type, fn) { if (!this._listeners.has(type)) this._listeners.set(type, []); this._listeners.get(type).push(fn); }
  removeEventListener() { }
  contains(node) { return node === this || this.descendants().includes(node); }
  click() { for (const fn of this._listeners.get('click') || []) fn({ target: this, currentTarget: this, stopPropagation() { }, preventDefault() { } }); }
  setAttribute(k, v) { this[k === 'class' ? 'className' : k] = String(v); }
  getAttribute(k) { return this[k] ?? null; }
  focus() { } blur() { }
  getBoundingClientRect() { return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }; }
}

// document.getElementById trong DOM thật KHÔNG thấy phần tử đã bị gỡ khỏi cây. Harness giữ idMap toàn cục và chỉ
// đăng ký lúc append/insert (như age_playtime_ui.test.mjs) — đủ cho các hộp thoại của net.js.
const idMap = new Map();
const nativeAppend = El.prototype.appendChild;
El.prototype.appendChild = function (el) {
  nativeAppend.call(this, el);
  if (el.id) idMap.set(el.id, el);
  return el;
};
const nativeInsert = El.prototype.insertBefore;
El.prototype.insertBefore = function (el, ref) {
  nativeInsert.call(this, el, ref);
  if (el.id) idMap.set(el.id, el);
  return el;
};
const nativeRemove = El.prototype.removeChild;
El.prototype.removeChild = function (el) {
  const r = nativeRemove.call(this, el);
  if (el.id && idMap.get(el.id) === el) idMap.delete(el.id);
  return r;
};

export function makeDocument() {
  idMap.clear();
  const body = new El('body');
  const events = new EventTarget();
  const doc = {
    body, documentElement: new El('html'), lang: 'vi',
    createElement: (tag) => new El(tag),
    createElementNS: (ns, tag) => Object.assign(new El(tag), { namespaceURI: ns }),
    createTextNode: (text) => ({ nodeType: 3, textContent: String(text ?? '') }),
    getElementById: (id) => idMap.get(id) || null,
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener: (...args) => events.addEventListener(...args),
    removeEventListener: (...args) => events.removeEventListener(...args),
    dispatchEvent: (...args) => events.dispatchEvent(...args),
  };
  const title = new El('div'); title.id = 'titleScreen'; body.appendChild(title);
  const start = new El('button'); start.id = 'startBtn'; title.appendChild(start);
  const topRight = new El('div'); topRight.id = 'topRight'; body.appendChild(topRight);
  const moto = new El('button'); moto.id = 'btnMoto'; topRight.appendChild(moto);
  const hud = new El('div'); hud.id = 'hud'; body.appendChild(hud);
  return doc;
}

// localStorage / sessionStorage giả trên một Map.
export function makeStorage(backing = new Map()) {
  return {
    getItem: (k) => (backing.has(String(k)) ? backing.get(String(k)) : null),
    setItem: (k, v) => backing.set(String(k), String(v)),
    removeItem: (k) => backing.delete(String(k)),
    clear: () => backing.clear(),
    key: (i) => [...backing.keys()][i] ?? null,
    get length() { return backing.size; },
  };
}
