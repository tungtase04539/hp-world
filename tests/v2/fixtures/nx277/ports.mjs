import assert from 'node:assert/strict';

// Minimal DOM ports exercise the actual app, including retained onclick properties.
class Element {
  constructor(tag) {
    this.tagName = tag; this.children = []; this.parentNode = null;
    this.attrs = {}; this.dataset = {}; this.style = {}; this.className = ''; this._value = '';
    this.classList = {add: (...names) => { this.className += ' ' + names.join(' '); }};
    this.ownText = '';
  }
  set textContent(value) { this.replaceChildren(); this.ownText = String(value); }
  get textContent() { return this.ownText + this.children.map(child => child.textContent).join(''); }
  set value(value) { this._value = value; }
  get value() { return this._value || (this.tagName === 'select' ? this.children[0]?.value ?? '' : ''); }
  append(...children) {
    for (const child of children) {
      child.remove(); child.parentNode = this; this.children.push(child);
      if (this.tagName === 'select' && !this.value) this.value = child.value;
    }
  }
  appendChild(child) { this.append(child); return child; }
  replaceChildren(...children) {
    for (const child of this.children) child.parentNode = null;
    this.children = []; this.ownText = ''; this.append(...children);
  }
  remove() {
    if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(child => child !== this);
    this.parentNode = null;
  }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  getAttribute(name) { return this.attrs[name] ?? null; }
  querySelectorAll(selector) {
    const matches = node => {
      if (selector.startsWith('.')) return node.className.split(/\s+/).includes(selector.slice(1));
      if (selector === '[role=status]') return node.role === 'status' || node.attrs.role === 'status';
      if (selector === 'link[data-apps4-css]') return node.tagName === 'link' && 'apps4Css' in node.dataset;
      return node.tagName === selector;
    };
    return this.children.flatMap(child => [...(matches(child) ? [child] : []), ...child.querySelectorAll(selector)]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  getContext() { return {fillRect() {}, fillText() {}}; }
}
export const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return {promise, resolve, reject};
};
export async function flush() { for (let i = 0; i < 12; i++) await Promise.resolve(); }
export const pendingKey = account => `hp3d.quan.pending.v1:${account}`;
export const stateFor = (account = 'A', overrides = {}) => ({
  ok: true, dailyEarned: 0, cap: 80000, nearby: [], food: [],
  stall: {account_id: account, name: `Stall ${account}`, open: true, mode: 'cart',
    x: -1060, z: 210, dish_id: 'banh_da_cua', ingredients: 5, stock: 0},
  ...overrides,
});
export function installPorts(t) {
  const names = ['document', 'window', 'localStorage', 'setInterval', 'clearInterval', '__nx277Audio'];
  const original = new Map(names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const events = [], writes = [], intervals = new Map(), clears = [], data = new Map();
  const head = new Element('head');
  const document = {head, documentElement: {lang: 'en'}, createElement: tag => new Element(tag),
    createElementNS: (_ns, tag) => new Element(tag), createTextNode: text => {
      const node = new Element('#text'); node.textContent = text; return node;
    }, querySelector: selector => head.querySelector(selector),
    dispatchEvent: event => { events.push(['document', event.type, event.detail]); return true; }};
  Object.assign(globalThis, {document, window: {dispatchEvent: event => {
    events.push(['window', event.type, event.detail]); return true;
  }}, __nx277Audio: [], localStorage: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { writes.push(['set', key, String(value)]); data.set(key, String(value)); },
    removeItem: key => { writes.push(['remove', key]); data.delete(key); },
  }, setInterval: (fn, ms) => { const id = {}; intervals.set(id, {fn, ms}); return id; },
  clearInterval: id => { clears.push(id); intervals.delete(id); }});
  t.after(() => {
    for (const [name, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name];
    }
  });
  return {document, events, writes, data, intervals, clears};
}
export function mountApp(t, createQuanApp, ports, options = {}) {
  let account = options.account === undefined ? 'A' : options.account;
  const reads = [], commands = [], visuals = [], interiors = [], signals = [], notices = [], entries = [], headers = [];
  const mini = [], apps = []; let closed = 0, completedFood = 0;
  const net = {economyAccountId: () => account, quan(body) {
    if (body) { commands.push({account, body: structuredClone(body)}); return options.post?.(body) ?? {ok: true}; }
    reads.push(account); return options.get?.() ?? stateFor(account);
  }};
  const game = {scene: {add: group => visuals.push(group)}, surfaceY: () => 0,
    pState: {pos: {x: -1060, z: 210}}, resident: {signal: name => signals.push(name)},
    interior: {places: [], setQuanPlaces: places => interiors.push(structuredClone(places)),
      enter: place => entries.push(place)}, completeFood: () => { completedFood++; }};
  if (options.minigame !== false) game.openFoodMinigame = fn => mini.push(fn);
  if (options.story) game.tourQuest = 'story.5.2';
  const target = ports.document.createElement('main'), app = createQuanApp();
  const ctx = {lang: 'en', solo: options.solo ?? false, net, game,
    close: () => { closed++; app.unmount(); }, notify: notice => notices.push(notice),
    openApp: name => apps.push(name), shell: {setHeader: header => headers.push(header)}};
  app.mount(target, ctx); t.after(() => app.unmount());
  return {target, app, ctx, net, game, reads, commands, visuals, interiors, signals, notices, entries, headers, mini, apps,
    setAccount: value => { account = value; }, get closed() { return closed; }, get completedFood() { return completedFood; },
    button: text => {
      const found = target.querySelectorAll('button').find(button => button.textContent.includes(text));
      assert.ok(found, `Missing button: ${text}; DOM: ${target.textContent}`); return found;
    }, coach: name => {
      const found = target.querySelectorAll('button').find(button => button.dataset.coach === `quan.${name}`);
      assert.ok(found, `Missing coach button: ${name}`); return found;
    }, effects: () => ({events: structuredClone(ports.events), sounds: [...globalThis.__nx277Audio],
      interiors: structuredClone(interiors), visuals: visuals.map(group => group.children.length),
      signals: [...signals], notices: structuredClone(notices), entries: structuredClone(entries),
      saleReadyAt: game.tourSaleReadyAt, capped: game.tourQuanCapped, completedFood}),
  };
}
