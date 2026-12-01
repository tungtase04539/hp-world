import fs from 'node:fs';
import * as THREE from 'three';
import * as gamehooks from '../../../../js/gamehooks.js';

// A bounded DOM/event tree for Node. It implements capture -> target -> bubble
// (unlike EventTarget by itself). The browser fixture additionally verifies the
// identical ordering with Chromium's native Document and KeyboardEvent.
export class Element {
  constructor(doc, tag = 'div') {
    this.ownerDocument = doc; this.tagName = tag.toUpperCase(); this.parentNode = null; this.children = [];
    this.style = { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } };
    this.dataset = {}; this.attrs = {}; this.listeners = []; this.hidden = false; this.className = ''; this.textContent = '';
    this.classList = {
      contains: name => this.className.split(/\s+/).includes(name),
      add: (...names) => { this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), ...names])].join(' '); },
      remove: (...names) => { this.className = this.className.split(/\s+/).filter(x => !names.includes(x)).join(' '); },
      toggle: (name, force) => { const value = force ?? !this.classList.contains(name); this.classList[value ? 'add' : 'remove'](name); return value; },
    };
  }
  appendChild(el) { el.remove(); el.parentNode = this; this.children.push(el); return el; }
  append(...elements) { elements.forEach(el => this.appendChild(el)); }
  replaceChildren(...elements) { [...this.children].forEach(el => el.remove()); this.append(...elements); }
  remove() { if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1); this.parentNode = null; }
  contains(el) { return this === el || this.children.some(child => child.contains(el)); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) { delete this.attrs[k]; }
  focus() { this.ownerDocument.activeElement = this; }
  closest() { for (let el = this; el; el = el.parentNode) if (el.isContentEditable || ['true', '', 'plaintext-only'].includes(el.getAttribute?.('contenteditable'))) return el; return null; }
  getBoundingClientRect() { return { x: 0, y: 0, width: 1280, height: 720 }; }
  addEventListener(type, fn, options = {}) {
    const capture = options === true || !!options.capture;
    if (!this.listeners.some(row => row.type === type && row.fn === fn && row.capture === capture)) this.listeners.push({ type, fn, capture });
  }
  removeEventListener(type, fn, options = {}) {
    const capture = options === true || !!options.capture;
    this.listeners = this.listeners.filter(row => row.type !== type || row.fn !== fn || row.capture !== capture);
  }
  dispatchEvent(event) {
    event.target ??= this; event.defaultPrevented = false;
    event.preventDefault = () => { event.defaultPrevented = true; };
    event.stopPropagation = () => { event.stopped = true; };
    event.stopImmediatePropagation = () => { event.stopped = true; event.immediate = true; };
    const path = []; for (let node = this; node; node = node.parentNode) path.push(node);
    const invoke = (node, capture, phase) => {
      event.currentTarget = node; event.eventPhase = phase;
      for (const row of [...node.listeners]) if (row.type === event.type && row.capture === capture && !event.immediate) row.fn(event);
    };
    for (const node of [...path].reverse()) { invoke(node, true, node === this ? 2 : 1); if (event.stopped) return !event.defaultPrevented; }
    for (const node of path) { invoke(node, false, node === this ? 2 : 3); if (event.stopped || event.bubbles === false) break; }
    return !event.defaultPrevented;
  }
}

export function installDOM() {
  const saved = Object.fromEntries(['window', 'document', 'localStorage', 'matchMedia'].map(k => [k, globalThis[k]]));
  const doc = new Element(null, 'document'), win = new Element(doc, 'window'); doc.ownerDocument = doc; doc.parentNode = win;
  doc.createElement = tag => new Element(doc, tag); doc.head = new Element(doc, 'head'); doc.body = new Element(doc, 'body'); doc.append(doc.head, doc.body);
  doc.activeElement = doc.body; doc.focused = true; doc.hasFocus = () => doc.focused;
  doc.getElementById = id => find(doc, el => el.id === id);
  doc.querySelector = selector => selector.includes('dialog') ? doc.modal ? doc.body : null : null;
  doc.querySelectorAll = () => [];
  const storage = new Map(); let saves = 0;
  const localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => { saves++; storage.set(k, String(v)); }, removeItem: k => storage.delete(k) };
  Object.assign(win, { innerWidth: 1280, innerHeight: 720, matchMedia: () => ({ matches: false }), document: doc });
  Object.assign(globalThis, { window: win, document: doc, localStorage, matchMedia: win.matchMedia });
  const host = doc.createElement('div'); doc.body.append(host);
  const key = (key, code, extra = {}) => {
    const event = { type: 'keydown', bubbles: true, key, code, repeat: false, ...extra };
    (extra.target ?? doc.activeElement).dispatchEvent(event); return event;
  };
  const keyup = code => doc.activeElement.dispatchEvent({ type: 'keyup', bubbles: true, code });
  const lifecycle = type => { if (type === 'blur') doc.focused = false; if (type === 'focus') doc.focused = true; win.dispatchEvent({ type, bubbles: false }); };
  const count = () => { let n = 0; const walk = el => { n += el.listeners.length; el.children.forEach(walk); }; walk(win); walk(doc); return n; };
  return { doc, win, host, key, keyup, lifecycle, count, storage, get saves() { return saves; }, restore() { Object.assign(globalThis, saved); } };
}
function find(el, predicate) { if (predicate(el)) return el; for (const child of el.children) { const result = find(child, predicate); if (result) return result; } return null; }

export function elementKit(doc) {
  return { ensureCss() {}, glyph: () => doc.createElement('span'),
    render: Object.fromEntries(['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].map(name => [name, props => {
      const el = doc.createElement('div'); el.props = props;
      if (name === 'MiniGameFrame') el.append(props.headerElement, props.bodyElement, props.footerElement);
      return el;
    }])), update: (el, props) => { el.props = { ...el.props, ...props }; } };
}

export const transportTable = JSON.parse(fs.readFileSync(new URL('../../../../content/v2/jobs_transport.json', import.meta.url), 'utf8'));

// Execute the REAL main.js function body and its exact scratch state. No
// imitation of the input producer or camera producer is substituted here.
export function cameraHost({ vehicle = null, boom = distance => distance, surfaceY = () => 2 } = {}) {
  const pState = { pos: new THREE.Vector3(0, 2, 0), mounted: vehicle }, camera = new THREE.PerspectiveCamera(60, 16 / 9, .3, 6000);
  const cam = { yaw: 0, pitch: .34, dist: 13, cur: 13, lastDrag: -1e9, occlude: true, snap: true };
  const fp = { boom: (...args) => boom(args[6], args) };
  const source = fs.readFileSync(new URL('../../../../js/main.js', import.meta.url), 'utf8');
  const body = source.slice(source.indexOf('function updateCamera(dt) {'), source.indexOf('\ncamera.position.set(SPAWN.x', source.indexOf('function updateCamera(dt) {')));
  if (!body.trimEnd().endsWith('}')) throw Error('NX25 main updateCamera boundary changed');
  const updateCamera = new Function('THREE', 'pState', 'camera', 'cam', 'fp', 'surfaceY', 'gamehooks', `
    const _tgt = new THREE.Vector3(), _tgtS = new THREE.Vector3(), _des = new THREE.Vector3();
    const wrapPI = a => { while(a > Math.PI) a -= Math.PI*2; while(a < -Math.PI) a += Math.PI*2; return a; };
    ${body}; return updateCamera;
  `)(THREE, pState, camera, cam, fp, surfaceY, gamehooks);
  const game = { cam, camera, pState, surfaceY, footprints: fp, vehicles: vehicle ? [vehicle] : [], cine: { active: false } };
  const trace = [];
  function step(dt = 1 / 60) {
    if (!game.cine.active) updateCamera(dt);
    gamehooks.emit('frame', dt, trace.length * dt, game);
    camera.updateMatrixWorld(true);
    trace.push({ position: camera.position.toArray(), fov: camera.fov, dist: cam.dist, pitch: cam.pitch, matrix: camera.matrixWorld.toArray() });
    return trace.at(-1);
  }
  function frames(n = 40, dt = 1 / 60) { for (let i = 0; i < n; i++) step(dt); }
  step();
  return { game, camera, cam, pState, trace, step, frames };
}

export function boundedVehicle(x = 0, z = 0) {
  const mesh = new THREE.Group(); mesh.position.set(x, 2, z);
  return { pos: mesh.position.clone(), mesh, heading: 0, vel: 0, mounted: true, type: 'motorbike', accel: 3.2 };
}
