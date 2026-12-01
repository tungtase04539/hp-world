import { getEventListeners } from 'node:events';
import { createTestDocument } from '../../../../tools/qa/i1d_test_support.mjs';
import { musicianPlugin } from '../../../../js/shared/v2/jobs/service/musician.js';
import { mountMusician } from '../../../../js/jobs4/service/musician.js';

export function emit(target, type, fields = {}) {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, fields);
  Object.defineProperty(event, 'timeStamp', { value: 900000 });
  target.dispatchEvent(event);
  return event;
}

// Structural DOM/input evidence only; no browser, raster or timing claims.
export function host({ lang, task = musicianPlugin.makeTask('nx241:rhythm', 'hoc_viec'),
  settings, mount = mountMusician } = {}) {
  const doc = createTestDocument(), nodes = [doc, doc.defaultView], names = new Set();
  const watch = node => {
    nodes.push(node);
    const add = node.addEventListener.bind(node);
    node.addEventListener = (name, ...args) => { names.add(name); return add(name, ...args); };
    const attr = node.setAttribute.bind(node);
    node.setAttribute = (name, value) => {
      attr(name, value);
      if (name.startsWith('data-')) node.dataset[name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(value);
    };
    return node;
  };
  const create = doc.createElement.bind(doc), createNS = doc.createElementNS.bind(doc);
  doc.createElement = tag => watch(create(tag));
  doc.createElementNS = (ns, tag) => watch(createNS(ns, tag));
  const root = doc.createElement('main'), input = doc.createElement('aside');
  doc.body.append(root, input);
  const models = [], log = [], sounds = [], lifecycle = [];
  let now = 0, finishes = 0;
  const kit = {
    ensureCss() {}, glyph: () => doc.createElement('span'),
    render: Object.fromEntries(['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].map(name => [name, props => {
      models.push({ name, props });
      return doc.createElement('section');
    }])),
    update(element, props) { models.push({ name: 'update', props }); },
  };
  const options = { root, task, lang, kit, settings, clock: { now: () => now }, input: { target: input },
    camera: { enter: () => ({ update() {}, dispose: () => lifecycle.push('camera') }) },
    scene: { mount: () => ({ update() {}, dispose: () => lifecycle.push('scene') }) },
    sfx: { play: (id, detail) => sounds.push({ id, ...detail }), stopAll: () => lifecycle.push('sfx') },
    runner: { record: event => log.push(event), finish: () => { finishes++; }, cancel: value => lifecycle.push(value) },
  };
  const controller = mount(options);
  const at = value => { if (value < now) throw Error('fixture_clock_backwards'); now = value; controller.update(); };
  const action = name => root.querySelector(`[data-service-action="${name}"]`);
  const key = (code, repeat = false) => emit(input, 'keydown', { code, repeat });
  const tap = (lane, mode = 'keyboard') => mode === 'keyboard' ? key(lane ? 'KeyJ' : 'KeyF') : action(`lane-${lane}`).click();
  const listeners = () => nodes.reduce((n, node) => n + [...names].reduce((m, name) => m + getEventListeners(node, name).length, 0), 0);
  return { doc, root, input, task, controller, options, kit, models, log, sounds, lifecycle,
    action, key, tap, at, listeners, get finishes() { return finishes; } };
}

export function tree(node) {
  return { tag: node.tagName, attrs: { ...node.attrs }, text: node._text,
    children: node.children.map(tree) };
}
