await import('../../../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const THREE = await import('three');
export class Target {
  constructor() { this.listeners = new Map(); }
  addEventListener(name, fn) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(fn); }
  removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn); }
  dispatchEvent(event) { event.target ??= this; for (const fn of [...(this.listeners.get(event.type) ?? [])]) fn(event); return true; }
  listenerCount() { return [...this.listeners.values()].reduce((n, listeners) => n + listeners.size, 0); }
}
export const descend = node => [node, ...node.children.flatMap(descend)];
export class Element extends Target {
  constructor(tag) {
    super(); this.tagName = tag.toUpperCase(); this.children = []; this.parentNode = null;
    this.dataset = {}; this.style = {}; this.attributes = {}; this.className = ''; this.captures = new Set(); this._text = '';
    this.classList = { toggle: (name, force) => { const classes = new Set(this.className.split(/\s+/).filter(Boolean)); const on = force ?? !classes.has(name); if (on) classes.add(name); else classes.delete(name); this.className = [...classes].join(' '); return on; }, contains: name => this.className.split(/\s+/).includes(name) };
  }
  append(...nodes) { for (const node of nodes) { node.remove(); node.parentNode = this; this.children.push(node); } }
  replaceChildren(...nodes) { for (const child of this.children) child.parentNode = null; this.children = []; this._text = ''; this.append(...nodes); }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(child => child !== this); this.parentNode = null; }
  set textContent(value) { this.replaceChildren(); this._text = String(value); }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  setPointerCapture(id) { this.captures.add(id); }
  releasePointerCapture(id) { this.captures.delete(id); }
  hasPointerCapture(id) { return this.captures.has(id); }
  closest(selector) { return selector.includes(this.tagName.toLowerCase()) ? this : null; }
}
export function host({ lang = 'vi' } = {}) {
  const win = new Target(), doc = new Target(), body = new Element('body'), head = new Element('head');
  win.CustomEvent = class { constructor(type, { detail }) { this.type = type; this.detail = detail; } };
  const media = new Target(); media.matches = false;
  win.matchMedia = () => media; win.navigator = { maxTouchPoints: 0 };
  doc.head = head; doc.body = body; doc.documentElement = { lang };
  doc.createElement = tag => new Element(tag);
  doc.querySelector = selector => selector === 'link[data-nq-css]' ? head.children.find(node => node.dataset.nqCss === '1') : null;
  let clock = 1000, adapter = null;
  const calls = [], toasts = [], events = [], renders = [], actors = [];
  const timers = new Map();
  const game = { tier: 1, pState: { pos: { x: 0, y: 0, z: 0 }, mounted: true },
    ui: { toast: text => toasts.push(text) },
    releaseKeys: () => calls.push('release'),
    dismountNow: () => { game.pState.mounted = false; calls.push('dismount'); },
    teleport: (x, z, yaw) => { calls.push('teleport'); Object.assign(game.pState.pos, { x, z, yaw }); },
    interior: { get active() { return !!adapter; },
      transition: async fn => { calls.push('transition'); return fn(); },
      adopt: value => { calls.push(value ? 'adopt' : 'adopt(null)'); adapter = value; body.classList.toggle('interiorInside', !!value); }
    }
  };
  const makeActor = () => {
    const actor = { group: new THREE.Group(), updates: [], disposed: 0,
      animate(...args) { this.updates.push(args); }, dispose() { this.disposed++; }
    };
    for (const name of ['legL', 'legR', 'shinL', 'shinR']) actor[name] = new THREE.Object3D();
    actor.blob = new THREE.Object3D(); actors.push(actor); return actor;
  };
  const renderer = { toneMapping: 0, toneMappingExposure: 1, getSize: size => size.set(640, 360), setRenderTarget() {}, render: (scene, camera) => renders.push({ scene, camera }) };
  const options = { now: () => clock, doc, win, makeActor, emit: (type, detail) => events.push({ type, detail }) };
  return { game, options, doc, win, body, head, media, calls, toasts, events, actors, renders, renderer, timers,
    advance: ms => { clock += ms; }, render: () => adapter?.render(renderer), get adapter() { return adapter; },
    baseline: () => ({ win: win.listenerCount(), doc: doc.listenerCount(), body: body.children.length, classes: body.className, media: media.listenerCount() }),
    key(key, extra = {}) { const event = { type: 'keydown', key, preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; }, ...extra }; win.dispatchEvent(event); return event; }
  };
}

const { buildCellGroup } = await import('../../../../js/nq/kit.js');
export const cells = {
  "nq_hanh_lang": {
    "id": "nq_hanh_lang", "W": 10, "D": 6, "H": 4.2,
    "label": {"vi": "Sảnh thực hành", "en": "Practice hall"},
    "walls": [],
    "rects": [{"id": "hall_table", "prop": "table", "x": 4, "z": 2, "w": 2, "d": 1, "o": {}}],
    "pointsOut": [
      {"id": "hall_exit", "act": "exit", "x": 1, "z": 5.5, "yaw": 180, "o": {"to": "world"}},
      {"id": "hall_class", "act": "cell_link", "x": 9.5, "z": 3, "yaw": -90, "o": {"to": "nq_lop_hoc", "label": {"vi": "Phòng thực hành", "en": "Practice room"}}}
    ],
    "seats": [],
    "lights": {
      "day": {"hemi": ["#ffffff", "#43514a", 1], "sun": ["#ffffff", 1]},
      "dusk": {}, "night": {}
    },
    "parts": {"table": [{"t": "box", "p": [1, 0.4, 0.5], "s": [2, 0.8, 1], "m": "wood", "c": "#a47a52"}]}
  },
  "nq_lop_hoc": {
    "id": "nq_lop_hoc", "W": 10, "D": 7, "H": 4.2,
    "label": {"vi": "Phòng thực hành", "en": "Practice room"},
    "walls": [],
    "rects": [
      {"id": "class_stage", "prop": "platform", "x": 6, "z": 0.5, "w": 3, "d": 1.5, "o": {"kind": "platform", "h": 0.8}},
      {"id": "class_steps", "prop": "steps", "x": 6, "z": 2, "w": 1.5, "d": 2, "o": {"kind": "steps", "h": 0.8, "dir": "-z"}},
      {"id": "class_chair", "prop": "chair", "x": 5.65, "z": 3.9, "w": 0.7, "d": 0.6, "o": {}}
    ],
    "pointsOut": [
      {"id": "class_hall", "act": "cell_link", "x": 0.5, "z": 4, "yaw": 90, "o": {"to": "nq_hanh_lang"}},
      {"id": "class_read", "act": "read", "x": 2, "z": 1.5, "yaw": 0, "o": {"label": {"vi": "Đọc ghi chú", "en": "Read a note"}}}
    ],
    "seats": [{"id": "seat_a", "x": 6, "z": 4.2, "y": 0.48, "yaw": 0, "o": {"approach": {"x": 6, "z": 5}}}],
    "lights": {
      "day": {"hemi": ["#ffffff", "#43514a", 1], "sun": ["#ffffff", 0.8]},
      "dusk": {}, "night": {}
    },
    "parts": {
      "platform": [{"t": "box", "p": [1.5, 0.4, 0.75], "s": [3, 0.8, 1.5], "m": "wood", "c": "#ae805a"}],
      "steps": [{"t": "box", "p": [0.75, 0.05, 1], "s": [1.5, 0.1, 2], "m": "wood", "c": "#ae805a"}],
      "chair": [{"t": "box", "p": [0.35, 0.24, 0.3], "s": [0.7, 0.48, 0.6], "m": "wood", "c": "#916c4b"}]
    }
  }
};
export function fixtureRooms(data = cells) {
  const counts = { builds: 0, disposes: 0, states: [], options: [] };
  const rooms = Object.fromEntries(Object.entries(data).map(([id, cell]) => [id, {
    cellData: () => structuredClone(cell),
    buildCell(options) {
      const built = buildCellGroup(structuredClone(cell), options);
      counts.builds++; counts.options.push({ id, ...options });
      let disposed = false;
      return { ...built,
        setShowState(state) { counts.states.push({ id, state }); },
        dispose() { if (disposed) throw Error('double_room_dispose'); disposed = true; counts.disposes++; built.dispose(); }
      };
    }
  }]));
  return { rooms, counts };
}

// Missing own implementation is an assertion failure, never a swallowed dependency error.
export async function ownModule(name) {
  const url = new URL('../../../../js/nq/interior/' + name + '.js', import.meta.url);
  try { return await import(url); }
  catch (error) { if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === url.href) return {}; throw error; }
}
export async function enterVia(mod, h, id, options = {}) {
  if (typeof mod.createNqInterior !== 'function') return false;
  h.controller ??= mod.createNqInterior(h.game, { ...h.options, ...options });
  return h.controller.enter(id);
}

// This support module can also be run directly to verify the fake host and the
// real kit together; importing it supplies fixtures without registering tests.
if (process.argv[1] === fileURLToPath(import.meta.url)) test('NQ01 fixture host and room resources obey their contracts', async () => {
  const { validateCell } = await import('../../../../js/nq/contract.js');
  const { rooms, counts } = fixtureRooms();
  for (const cell of Object.values(cells)) {
    assert.deepEqual(validateCell(cell), { ok: true, errors: [] });
    const built = rooms[cell.id].buildCell({ tier: 1 });
    assert.ok(built.stats().calls > 0); built.setShowState('show'); built.dispose();
  }
  assert.equal(counts.builds, 2); assert.equal(counts.disposes, 2); assert.equal(counts.states.length, 2);
  const h = host(), baseline = h.baseline(); let count = 0;
  const listener = () => count++;
  h.win.addEventListener('probe', listener); h.win.dispatchEvent({ type: 'probe' }); h.win.removeEventListener('probe', listener);
  assert.equal(count, 1); assert.deepEqual(h.baseline(), baseline);
  const el = h.doc.createElement('button'); h.body.append(el); el.textContent = 'probe';
  el.setPointerCapture(1); assert.equal(el.hasPointerCapture(1), true); el.releasePointerCapture(1); el.remove();
  assert.deepEqual(h.baseline(), baseline);
});
