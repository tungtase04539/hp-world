import assert from 'node:assert/strict';
import {getEventListeners} from 'node:events';
import {createTestDocument} from '../../../../tools/qa/i1d_test_support.mjs';
import {mountMechanic} from '../../../../js/jobs4/service/mechanic.js';
import {mountServiceJob} from '../../../../js/jobs4/service/index.js';
import {mechanicPlugin} from '../../../../js/shared/v2/jobs/service/mechanic.js';

export function emit(target, type, fields = {}) {
  const event = new Event(type, {cancelable: true});
  Object.assign(event, fields);
  target.dispatchEvent(event);
  return event;
}

// Reuses the shared structural DOM without importing a test registration file.
// This fixture exercises synchronous DOM/input behavior, never rendering.
export function host({lang, docLang = 'vi', rank = 'tho', seed = 'nx238:ordinary', task,
  viaCaller = false, settings} = {}) {
  const doc = createTestDocument(), targets = new Map(), captures = new Map();
  const watch = target => {
    const names = new Set(), add = target.addEventListener.bind(target);
    targets.set(target, names);
    target.addEventListener = (name, ...args) => { names.add(name); return add(name, ...args); };
    return target;
  };
  for (const target of [doc, doc.defaultView, doc.head, doc.body]) watch(target);
  const create = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const node = watch(create(tag)), set = node.setAttribute.bind(node);
    node.setAttribute = (name, value) => {
      set(name, value);
      if (name.startsWith('data-')) node.dataset[name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(value);
    };
    node.setPointerCapture = id => captures.set(node, id);
    node.releasePointerCapture = id => {
      if (captures.get(node) === id) {
        captures.delete(node); emit(node, 'lostpointercapture', {pointerId: id});
      }
    };
    return node;
  };
  doc.documentElement.lang = docLang;
  doc.hidden = false;
  doc.visibilityState = 'visible';
  const root = doc.createElement('main'), input = doc.createElement('aside');
  doc.body.append(root, input);
  const log = [], sounds = [], poses = [], kitCalls = [], cancels = [];
  let now = 0, finished = 0, live = 0, stops = 0;
  task ??= mechanicPlugin.makeTask(seed, rank);
  const resource = () => { live++; return {update() {}, dispose() { live--; }}; };
  const kit = {
    ensureCss() {}, update() {},
    glyph(id, options) { kitCalls.push({kind: 'glyph', id, options}); return doc.createElement('span'); },
    render: Object.fromEntries(['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].map(kind =>
      [kind, props => { kitCalls.push({kind, props}); return doc.createElement('section'); }])),
  };
  const options = {root, task, lang, kit, settings, clock: {now: () => now}, input: {target: input},
    runner: {record: event => log.push(structuredClone(event)), finish: () => finished++, cancel: value => cancels.push(value)},
    assets: {acquire: resource}, scene: {mount: resource, set() {}},
    camera: {enter: resource, setPose: pose => poses.push(pose)},
    sfx: {play: (id, meta) => sounds.push({id, meta}), stopAll: () => stops++}};
  const mounted = viaCaller ? mountServiceJob({enabled: true, jobId: task.jobId, ...options}) : mountMechanic(options);
  const at = ms => { assert.ok(Number.isFinite(ms) && ms >= now, 'monotonic elapsed clock'); now = ms; mounted.update(); };
  const query = selector => { const node = root.querySelector(selector); assert.ok(node, selector); return node; };
  const action = name => query('[data-service-action="' + name + '"]');
  const drive = item => {
    at(item.atMs);
    if (['key', 'keyDown', 'keyUp'].includes(item.type)) {
      emit(input, item.type === 'keyUp' ? 'keyup' : 'keydown', {code: item.code});
      if (item.type === 'key') emit(input, 'keyup', {code: item.code});
    } else if (item.type === 'select') {
      query(item.selector).value = item.value; emit(query(item.selector), 'change');
    } else if (item.type === 'tap') query(item.selector).click();
    else if (['pointerDown', 'pointerUp'].includes(item.type)) {
      emit(query(item.selector), item.type === 'pointerDown' ? 'pointerdown' : 'pointerup', {pointerId: 1});
    } else assert.fail('unexpected qaPlan action: ' + item.type);
    if (item.waitForLogCount !== undefined) assert.equal(log.length, item.waitForLogCount);
  };
  const listeners = () => [...targets].reduce((sum, [target, names]) =>
    sum + [...names].reduce((n, name) => n + getEventListeners(target, name).length, 0), 0);
  const clean = () => {
    assert.deepEqual(mounted.dispose(), {ok: true, errors: []});
    assert.deepEqual(mounted.dispose(), {ok: true, errors: []});
    assert.equal(root.children.length, 0); assert.equal(live, 0);
    assert.equal(captures.size, 0); assert.equal(listeners(), 0); assert.equal(stops, 1);
  };
  return {doc, root, input, task, mounted, options, log, sounds, poses, kitCalls, cancels,
    at, query, action, drive, clean, listeners, captures,
    get now() { return now; }, get finished() { return finished; }, get live() { return live; }};
}

export function beforeTorque(h, mode = 'keyboard') {
  const plan = h.mounted.qaPlan({input: mode});
  const index = plan.findIndex(item => item.type === 'keyDown' || item.type === 'pointerDown');
  assert.ok(index >= 0);
  for (const item of plan.slice(0, index)) h.drive(item);
  return {plan, index, press: plan[index]};
}
