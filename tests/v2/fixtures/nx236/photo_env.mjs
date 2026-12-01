import assert from 'node:assert/strict';
import {createTestDocument} from '../../../../tools/qa/i1d_test_support.mjs';

// CPU-only DOM and injected capture/clock ports. No renderer or image producer.
export function photoEnvironment(task, lang) {
  const doc = createTestDocument(), root = doc.createElement('main'), calls = [], events = [], cleanups = [], conversions = [];
  const create = doc.createElement;
  doc.createElement = tag => {
    const element = create(tag), set = element.setAttribute.bind(element);
    element.setAttribute = (key, value) => {
      set(key, value);
      if (key.startsWith('data-')) element.dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(value);
    };
    Object.defineProperty(element, 'firstChild', {get: () => element.children[0] ?? null});
    return element;
  };
  root.clientWidth = 1600; root.clientHeight = 900; doc.body.append(root);
  let now = 0, finished = 0, cancelled = 0, opens = 0, view = structuredClone(task.view);
  const kit = {
    render: Object.fromEntries(['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].map(name => [name, props => {
      calls.push({name, props});
      const element = doc.createElement('section'); element.setAttribute('data-kit-component', name); return element;
    }])),
    update(element, props) { calls.push({name: 'update', element, props}); },
    glyph() { return doc.createElement('span'); }, ensureCss() {},
  };
  const options = {root, task, lang, kit, captureTarget: doc.defaultView, input: {target: root},
    clock: {now: () => now, captureToElapsedMs(stamp) { conversions.push(stamp); return stamp - 1700000000000; }},
    runner: {record(event) { events.push(structuredClone(event)); }, finish() { finished++; }, cancel() { cancelled++; }},
    openCamera() { opens++; return {dispose() { cleanups.push('capture'); }}; },
    camera: {
      read: () => structuredClone(view),
      setPose(patch) { view = {...view, ...patch, camera: {...view.camera, ...patch.camera}, position: {...view.position, ...patch.position}}; },
      enter: () => ({update() {}, dispose() { cleanups.push('camera'); }}),
    },
    scene: {mount: () => ({update() {}, dispose() { cleanups.push('scene'); }}), set(model) { calls.push({name: 'scene', model}); }},
    assets: {acquire(id) { calls.push({name: 'asset', id}); return {dispose() { cleanups.push(id); }}; }},
    sfx: {play() {}, stopAll() { cleanups.push('sfx'); }},
  };
  return {doc, root, options, events, calls, cleanups, conversions,
    at(value) { now = value; }, get now() { return now; }, get finished() { return finished; },
    get cancelled() { return cancelled; }, get opens() { return opens; },
    node(selector) { const element = root.querySelector(selector); assert.ok(element, selector); return element; },
    action(id) { return this.node(`[data-service-action="${id}"]`); },
    click(id) { this.action(id).click(); },
    key(code, extra = {}) { root.dispatchEvent(Object.assign(new Event('keydown', {cancelable: true}), {code, ...extra})); },
    shot(detail) { doc.defaultView.dispatchEvent(new CustomEvent('hp-photo-shot', {detail})); },
  };
}

export function capture(task, elapsedMs, photoId = 'capture-1', patch = {}) {
  return {version: 1, photoId, blob: new Blob(['self-made PNG port'], {type: 'image/png'}),
    capturedAtMs: 1700000000000 + elapsedMs, width: 1600, height: 900, ...structuredClone(task.view), ...patch};
}

export function freezeTask(value) {
  if (value && typeof value === 'object') { Object.values(value).forEach(freezeTask); Object.freeze(value); }
  return value;
}
