import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createServiceFrame } from '../../js/jobs4/service/frame.js';
import { mountMusician, mount } from '../../js/jobs4/service/musician.js';
import { musicianPlugin } from '../../js/shared/v2/jobs/service/musician.js';
import { scoreLog } from '../../js/shared/v2/jobs_api.js';
import { loadTables } from './harness.mjs';

// Small structural DOM, not visual or raster evidence. Browser proof is g6_shots.mjs.
export function structuralDoc() {
  class Element {
    constructor(tag, doc) { this.tagName = tag.toUpperCase(); this.ownerDocument = doc; this.nodeType = 1; this.children = []; this.dataset = {}; this.attrs = {}; this.style = { setProperty(key, value) { this[key] = String(value); } }; this.listeners = new Map(); this.className = ''; this._text = ''; }
    set textContent(v) { this._text = String(v); this.children = []; }
    get textContent() { return this._text + this.children.map(x => x.textContent || '').join(''); }
    append(...items) { for (const item of items) { if (!item) continue; item.parentNode?.removeChild(item); item.parentNode = this; this.children.push(item); } }
    appendChild(item) { this.append(item); return item; }
    removeChild(item) { this.children = this.children.filter(x => x !== item); item.parentNode = null; }
    remove() { this.parentNode?.removeChild(this); }
    replaceChildren(...items) { for (const item of this.children) item.parentNode = null; this.children = []; this._text = ''; this.append(...items); }
    contains(item) { return this === item || this.children.some(c => c.contains?.(item)); }
    setAttribute(k, v) { this.attrs[k] = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    removeAttribute(k) { delete this.attrs[k]; }
    addEventListener(k, fn) { if (!this.listeners.has(k)) this.listeners.set(k, new Set()); this.listeners.get(k).add(fn); }
    removeEventListener(k, fn) { this.listeners.get(k)?.delete(fn); }
    dispatchEvent(e) { e.preventDefault ||= () => {}; e.stopPropagation ||= () => {}; e.target ||= this; for (const fn of this.listeners.get(e.type) || []) fn(e); return true; }
    focus() { this.ownerDocument.activeElement = this; }
    setPointerCapture() {}
    releasePointerCapture() {}
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    querySelectorAll(selector) {
      const match = e => selector.startsWith('.') ? e.className.split(' ').includes(selector.slice(1)) : selector.startsWith('[') ? (() => { const m = selector.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/); return m && (m[2] === undefined ? e.getAttribute(m[1]) !== null : e.getAttribute(m[1]) === m[2]); })() : e.tagName?.toLowerCase() === selector;
      return this.children.flatMap(e => [...(match(e) ? [e] : []), ...(e.querySelectorAll?.(selector) || [])]);
    }
  }
  const doc = { createElement: tag => new Element(tag, doc), createElementNS: (_ns, tag) => new Element(tag, doc) };
  doc.head = doc.createElement('head'); doc.body = doc.createElement('body'); doc.documentElement = doc.createElement('html');
  return doc;
}

export function publishedKitDouble(doc, calls = []) {
  const render = Object.fromEntries(['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].map(name => [name, props => {
    calls.push({ kind: name, props });
    const el = doc.createElement('section'); el.setAttribute('data-kit-component', name); return el;
  }]));
  return Object.freeze({ render: Object.freeze(render), update(el, props) { calls.push({ kind: 'update', el, props }); },
    glyph(id, opts) { calls.push({ kind: 'glyph', id, opts }); return doc.createElement('span'); }, ensureCss() { calls.push({ kind: 'ensureCss' }); } });
}

// G6f can call this unchanged with real createV2Kit, a browser document and G0 tables.
export function assertServiceKitContract(createV2Kit, { doc, tables }) {
  const kit = createV2Kit({ doc, tables, lang: 'vi', tier: 1 });
  for (const key of ['update', 'glyph', 'ensureCss']) assert.equal(typeof kit[key], 'function');
  for (const key of ['MiniGameFrame', 'QualityMeter', 'ShiftTimer']) assert.equal(typeof kit.render[key], 'function');
  const root = doc.createElement('div'); doc.body.append(root);
  const task = musicianPlugin.makeTask('kit-contract', 'hoc_viec');
  const frame = createServiceFrame({ root, task, kit, clock: { now: () => 1500 }, runner: { record() {}, finish() {}, cancel() {} } });
  assert.equal(frame.element.nodeType, 1); assert.ok(root.contains(frame.body));
  frame.update(2000); frame.feedback('perfect');
  frame.dispose(); frame.dispose(); assert.equal(root.children.length, 0);
}

test('G6a frame composes published G14 createV2Kit shape, passes slots and live task models', () => {
  const doc = structuralDoc(), calls = [];
  assertServiceKitContract(({ doc }) => publishedKitDouble(doc, calls), { doc, tables: loadTables() });
  const frame = calls.find(c => c.kind === 'MiniGameFrame').props;
  assert.ok(frame.title && frame.header && frame.body && frame.footer); assert.equal(frame.provisional, true);
  assert.ok(calls.some(c => c.kind === 'ensureCss'));
  const timer = calls.find(c => c.kind === 'ShiftTimer').props;
  assert.ok(Number.isFinite(timer.remainingS) && timer.remainingS >= 0);
  const meter = calls.find(c => c.kind === 'QualityMeter').props;
  assert.ok(Number.isFinite(meter.quality) && meter.max > meter.min);
});

test('G6a frame hold input preserves press/release semantics, toggle mode, mirroring and cleanup', () => {
  const doc = structuralDoc(), root = doc.createElement('div'), task = musicianPlugin.makeTask(7, 'tho');
  const clean = [], actions = []; let elapsed = 1800;
  const frame = createServiceFrame({ root, task, kit: publishedKitDouble(doc), clock: { now: () => elapsed },
    runner: { record() {}, finish() {}, cancel() {} }, settings: { leftHanded: true },
    camera: { enter: () => ({ dispose: () => clean.push('camera') }) },
    scene: { mount: () => ({ update() {}, dispose: () => clean.push('scene') }) },
    sfx: { play() {}, stopAll: () => clean.push('sfx') } });
  assert.equal(frame.element.dataset.leftHanded, 'true');
  const button = doc.createElement('button'); frame.body.append(button);
  frame.bindHold(button, { onPress: at => actions.push(['press', at]), onRelease: at => actions.push(['release', at]) });
  button.dispatchEvent({ type: 'pointerdown', pointerId: 1 }); elapsed += 400;
  button.dispatchEvent({ type: 'pointerup', pointerId: 1 });
  frame.setSettings({ tapToHold: true, leftHanded: false });
  elapsed += 200; button.dispatchEvent({ type: 'pointerdown', pointerId: 1 }); button.dispatchEvent({ type: 'pointerup', pointerId: 1 });
  elapsed += 400; button.dispatchEvent({ type: 'pointerdown', pointerId: 1 }); button.dispatchEvent({ type: 'pointerup', pointerId: 1 });
  assert.deepEqual(actions.map(x => x[0]), ['press', 'release', 'press', 'release']);
  assert.equal(frame.element.dataset.leftHanded, 'false');
  frame.dispose(); frame.dispose(); assert.deepEqual(clean.sort(), ['camera', 'scene', 'sfx']);
  button.dispatchEvent({ type: 'pointerdown', pointerId: 1 }); assert.equal(actions.length, 4);
});

test('G6a frame feedback reads word, shape and palette from the stored task for every D5 grade', () => {
  const doc = structuralDoc(), root = doc.createElement('div'), task = structuredClone(musicianPlugin.makeTask(7, 'tho'));
  task.frame.feedback.perfect = { ...task.frame.feedback.perfect, word: 'Đúng theo task', shape: 'ring', token: 'alert' };
  const frame = createServiceFrame({ root, task, kit: publishedKitDouble(doc), clock: { now: () => 1800 }, runner: { record() {}, finish() {}, cancel() {} } });
  frame.feedback('perfect');
  const node = root.querySelector('.g6-feedback');
  assert.equal(node.getAttribute('data-token'), 'alert');
  assert.equal(node.style['--g6-feedback-color'], 'var(--alert)');
  assert.equal(root.querySelector('.g6-feedback-word').textContent, 'Đúng theo task');
  assert.equal(root.querySelector('.g6-feedback-shape').getAttribute('data-shape'), 'ring');
  frame.feedback('step_done', { step: 'chụp' });
  assert.equal(root.querySelector('.g6-feedback-word').textContent, 'Xong chụp');
  frame.feedback('streak', { n: 3 });
  assert.equal(root.querySelector('.g6-feedback-word').textContent, 'Liền tay ×3');
  for (const grade of Object.keys(task.frame.feedback)) { frame.feedback(grade); assert.ok(root.querySelector('.g6-feedback-word').textContent); }
  frame.dispose();
});

test('G6a musician keyboard/touch mount emits actual replayable input; HUD follows changed task tolerances', () => {
  assert.equal(mount, mountMusician);
  for (const mode of ['keyboard', 'touch']) {
    const doc = structuralDoc(), root = doc.createElement('div'), input = doc.createElement('div'); doc.body.append(root);
    const original = musicianPlugin.makeTask(39, 'hoc_viec'), task = structuredClone(original);
    task.tolerances.perfect.predicates[0].value = 25;
    const log = []; let now = 0, finished = 0, cancelled = 0;
    const mounted = mountMusician({ root, task, kit: publishedKitDouble(doc), clock: { now: () => now }, input: { target: input },
      runner: { record: e => log.push(e), finish: () => finished++, cancel: () => cancelled++ } });
    assert.deepEqual(mounted.qaPlan({ input: mode }).map(a => a.waitForLogCount), Array.from({ length: task.stimuli.length + 1 }, (_, i) => i + 1));
    assert.ok(root.textContent.includes('25')); assert.ok(root.textContent.includes('300'));
    for (const beat of task.stimuli) {
      now = beat.scheduledMs; mounted.update();
      now = beat.targetAtMs + 100; mounted.update();
      if (mode === 'keyboard') input.dispatchEvent({ type: 'keydown', code: beat.lane ? 'KeyJ' : 'KeyF', repeat: false });
      else root.querySelector(`[data-service-action="lane-${beat.lane}"]`).dispatchEvent({ type: 'click' });
    }
    now = task.completion.scheduledMs; mounted.update();
    assert.ok(root.querySelector('[data-service-action="complete"]').textContent.includes('Sắp'));
    now = task.completion.targetAtMs; mounted.update();
    if (mode === 'keyboard') input.dispatchEvent({ type: 'keydown', code: 'Enter', repeat: false });
    else root.querySelector('[data-service-action="complete"]').dispatchEvent({ type: 'click' });
    assert.equal(finished, 1); assert.equal(log.length, task.stimuli.length + 1);
    const scored = scoreLog(loadTables().jobs, musicianPlugin, log, task);
    assert.equal(scored.valid, true, JSON.stringify(scored)); assert.equal(scored.quality, 1);
    mounted.dispose(); mounted.dispose(); assert.equal(root.children.length, 0);
    input.dispatchEvent({ type: 'keydown', code: 'KeyF', repeat: false }); assert.equal(log.length, task.stimuli.length + 1);
    const again = mountMusician({ root, task, kit: publishedKitDouble(doc), clock: { now: () => 0 }, input: { target: input },
      runner: { record() {}, finish() {}, cancel: () => cancelled++ } });
    input.dispatchEvent({ type: 'keydown', code: 'Escape' }); assert.equal(cancelled, 1);
    again.dispose(); assert.equal(root.children.length, 0);
  }
});

test('G6a generic stage and shooter are selected-module only and preserve a real-input evidence path', () => {
  const stage = fs.readFileSync(new URL('../../tools/qa/g6_stage.html', import.meta.url), 'utf8');
  const shooter = fs.readFileSync(new URL('../../tools/qa/g6_shots.mjs', import.meta.url), 'utf8');
  assert.match(stage, /G6_SERVICE_CONTRACT_V1/); assert.match(stage, /await import\(/);
  assert.match(shooter, /\/opt\/box\/game-shot\.mjs/); assert.match(shooter, /connectOverCDP/);
  assert.match(shooter, /keyboard/); assert.match(shooter, /touch/);
  assert.doesNotMatch(shooter, /runner\.record\s*\(/);
  assert.match(stage, /captureToElapsedMs/);
});
