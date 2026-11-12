import { getEventListeners } from 'node:events';
import { createTestDocument } from '../../../../tools/qa/i1d_test_support.mjs';
import { musicianPlugin } from '../../../../js/shared/v2/jobs/service/musician.js';

// CPU-only DOM and injected ports; no browser, rendering loop or private clock.
export function createHost({ kitFactory, task = musicianPlugin.makeTask('frame-language', 'tho'), ...overrides } = {}) {
  const doc = createTestDocument(), targets = new Map(), registrations = [];
  const watch = target => {
    if (targets.has(target)) return target;
    const names = new Set(), add = target.addEventListener.bind(target);
    targets.set(target, names);
    target.addEventListener = (name, fn, options) => {
      names.add(name); registrations.push({ target, name, fn });
      return add(name, fn, options);
    };
    return target;
  };
  const createElement = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const node = watch(createElement(tag)), setAttribute = node.setAttribute.bind(node);
    // This shared DOM queries data attributes through dataset, as browsers do.
    node.setAttribute = (name, value) => {
      setAttribute(name, value);
      if (name.startsWith('data-')) node.dataset[name.slice(5).replace(/-([a-z])/g, (_match, c) => c.toUpperCase())] = String(value);
    };
    return node;
  };
  watch(doc); watch(doc.defaultView); watch(doc.head); watch(doc.body);
  doc.hidden = false; doc.visibilityState = 'visible';
  const root = doc.createElement('main'), input = doc.createElement('aside');
  doc.body.append(root, input);
  const kitCalls = [], trace = [], clockReads = [];
  const kit = kitFactory ? kitFactory(doc) : {
    ensureCss() { kitCalls.push({ kind: 'ensureCss' }); },
    glyph(id, props) { kitCalls.push({ kind: 'glyph', id, props }); return doc.createElement('span'); },
    render: Object.fromEntries(['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].map(kind => [kind, props => {
      kitCalls.push({ kind, props });
      const node = doc.createElement('section'); node.setAttribute('data-kit-component', kind); return node;
    }])),
    update(node, props) { trace.push(['kit.update', node.getAttribute('data-kit-component'), structuredClone(props)]); },
  };
  let now = 0;
  const options = {
    root, task, kit, input: { target: input }, clock: { now() { clockReads.push(now); return now; } },
    runner: {
      record(event) { trace.push(['record', structuredClone(event)]); },
      finish() { trace.push(['finish']); }, cancel(value) { trace.push(['cancel', structuredClone(value)]); },
    },
    camera: { enter(props) {
      trace.push(['camera.enter', props.task === task, props.preset, props.reducedMotion]);
      return { update(time) { trace.push(['camera.update', time]); }, dispose() { trace.push(['camera.dispose']); } };
    } },
    scene: { mount(props) {
      trace.push(['scene.mount', props.task === task, props.tier, props.settings]);
      return { update(time, settings) { trace.push(['scene.update', time, settings]); }, dispose() { trace.push(['scene.dispose']); } };
    } },
    sfx: { play(id, event) { trace.push(['sfx.play', id, event]); }, stopAll() { trace.push(['sfx.stopAll']); } },
    ...overrides,
  };
  return {
    doc, root, input, task, options, kitCalls, trace, clockReads, registrations,
    at(value) { now = value; },
    listenerCount: () => [...targets].reduce((sum, [target, names]) =>
      sum + [...names].reduce((n, name) => n + getEventListeners(target, name).length, 0), 0),
  };
}

export function emit(target, type, fields = {}) {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, fields);
  Object.defineProperty(event, 'timeStamp', { value: 900000 });
  target.dispatchEvent(event);
  return event;
}
