import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
// Existing scene dependencies allocate geometry UUIDs; exclude their world RNG
// setup from the sound port's stricter import/play RNG contract.
import '../../lib/three.module.js';
import {fakeDocument} from '../v2/g5aK_callers.test.mjs';
import {loadTables} from '../v2/harness.mjs';
import {marketPlugin} from '../../js/shared/v2/jobs/service/market.js';
import {catalog} from '../../js/audio_catalog.js';

// The clock explicitly delivers onended; a future stop must not end a loop now.
const contexts = [];
class Param {
  constructor(value = 0) { this.value = value; this.events = []; }
  setValueAtTime(value, at) { this.value = value; this.events.push({kind: 'set', value, at}); }
  linearRampToValueAtTime(value, at) { this.value = value; this.events.push({kind: 'linear', value, at}); }
  exponentialRampToValueAtTime(value, at) { this.value = value; this.events.push({kind: 'exponential', value, at}); }
}
class Node {
  constructor(ctx, kind) { this.ctx = ctx; this.kind = kind; this.connections = []; this.disconnected = false; ctx.nodes.push(this); }
  connect(node) { this.connections.push(node); return node; }
  disconnect() { this.connections.length = 0; this.disconnected = true; }
}
class Source extends Node {
  constructor(ctx, kind) { super(ctx, kind); this.frequency = new Param(); this.starts = []; this.stops = []; this.ended = false; }
  start(at = this.ctx.currentTime) { this.starts.push(at); this.ctx.starts++; }
  stop(at = this.ctx.currentTime) {
    this.stops.push(at); this.stopAt = at; this.ctx.stops++;
    if (at <= this.ctx.currentTime) this.end();
  }
  end() { if (!this.ended) { this.ended = true; this.onended?.(); } }
}
class FakeAudioContext {
  constructor() {
    this.currentTime = 0; this.sampleRate = 8000; this.destination = {}; this.state = 'suspended';
    this.nodes = []; this.buffers = []; this.starts = 0; this.stops = 0; this.resumes = 0;
    contexts.push(this);
  }
  createOscillator() { return new Source(this, 'oscillator'); }
  createBufferSource() { return new Source(this, 'bufferSource'); }
  createGain() { return Object.assign(new Node(this, 'gain'), {gain: new Param(1)}); }
  createBiquadFilter() { return Object.assign(new Node(this, 'filter'), {frequency: new Param(350), Q: new Param(1)}); }
  createBuffer(channels, length, sampleRate) {
    const data = Array.from({length: channels}, () => new Float32Array(length));
    const buffer = {length, sampleRate, duration: length / sampleRate, getChannelData: i => data[i]};
    this.buffers.push(buffer); return buffer;
  }
  resume() { this.resumes++; this.state = 'running'; return Promise.resolve(); }
  advance(seconds) {
    this.currentTime += seconds;
    for (const node of this.nodes) if (node instanceof Source && node.stopAt <= this.currentTime) node.end();
  }
}
const settle = () => { for (const ctx of contexts) ctx.advance(.06); };
const allNodes = () => contexts.flatMap(ctx => ctx.nodes);
const sources = () => allNodes().filter(node => node instanceof Source);
const originalContext = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
const originalRandom = Math.random;
let contextReads = 0;
Object.defineProperty(globalThis, 'AudioContext', {configurable: true, get() { contextReads++; return FakeAudioContext; }});
Math.random = () => { throw Error('world_random_used'); };
after(() => {
  Math.random = originalRandom;
  if (originalContext) Object.defineProperty(globalThis, 'AudioContext', originalContext);
  else delete globalThis.AudioContext;
});

const moduleURL = new URL('../../js/audio/job_sfx.js', import.meta.url);
// Missing production code must leave the real mount regression runnable on BASE.
const sound = fs.existsSync(moduleURL) ? await import(moduleURL) : null;
const {mountServiceJob} = await import('../../js/jobs4/service/index.js');
const {createV2Kit} = await import('../../js/ui/v2kit.js');
const afterImport = {contexts: contexts.length, reads: contextReads};
const requireSound = () => { assert.ok(sound, 'job_sfx.js must provide the sound port'); return sound; };
const defaults = {muted: false, master: .8, sfx: .6};
function makePort(options = {}) {
  const events = [];
  const audio = {audioSettings: () => defaults, event: name => events.push(name)};
  return {port: requireSound().createJobSfx({audio, AudioContext: FakeAudioContext, ...options}), events};
}
function marketEnvironment(extra = {}) {
  const doc = fakeDocument(), root = doc.createElement('main'), tables = loadTables(); doc.body.append(root);
  const task = structuredClone(marketPlugin.makeTask('nx219-market-scale', 'hoc_viec'));
  // Isolate the scale cue from frame feedback, which has its own recipe tests.
  for (const model of Object.values(task.frame.feedback)) model.sfx = null;
  let at = 0; const events = [];
  const mounted = mountServiceJob({enabled: true, jobId: 'ban_hang_cho', task, root, tables,
    kit: createV2Kit({doc, tables, tier: 1}), clock: {now: () => at}, input: {target: doc.body},
    runner: {record(event) { events.push(event); }, finish() {}, cancel() {}}, ...extra});
  function throughScale() {
    for (const action of task.script) {
      at = action.atMs; mounted.update();
      if (action.kind === 'place') root.querySelector('[data-service-action="goods"]').value = action.payload.goodId;
      const name = action.kind === 'place' ? 'slot-' + action.payload.slot
        : action.kind === 'scale' ? 'portion-' + action.payload.portionId + '-plus' : action.kind;
      const button = root.querySelector('[data-service-action="' + name + '"]');
      assert.ok(button && !button.disabled, 'real market action must be available: ' + name);
      const before = sources().length; button.click();
      assert.equal(events.at(-1)?.kind, action.kind, 'real market must accept the action');
      if (action.kind === 'scale') return sources().length - before;
    }
    assert.fail('market script must reach scale');
  }
  return {mounted, throughScale, root, events};
}

test('NX219 failing-first: default market scale creates sound and dispose stops crowd loops', () => {
  const env = marketEnvironment();
  try {
    assert.ok(env.throughScale() > 0, 'sfx-scale-clank must create an oscillator or buffer source without supplied sfx');
    const loops = sources().filter(source => source.loop);
    assert.ok(loops.length > 0, 'the real market sell phase must start its crowd loop');
    assert.ok(loops.every(source => !source.ended && source.stopAt === undefined));
    env.mounted.dispose(); settle();
    assert.ok(loops.every(source => source.ended && source.disconnected), 'dispose must stop every loop source');
    assert.equal(env.root.children.length, 0);
  } finally { env.mounted.dispose(); }
});

test('NX219 imports and factory construction defer all context access until synthesized play', () => {
  const {createJobSfx} = requireSound();
  assert.deepEqual(afterImport, {contexts: 0, reads: 0}, 'both imports must be inert');
  const before = {contexts: contexts.length, reads: contextReads, nodes: allNodes().length};
  const port = createJobSfx();
  assert.equal(typeof port, 'function');
  assert.equal(port.cue, port.play);
  assert.deepEqual({contexts: contexts.length, reads: contextReads, nodes: allNodes().length}, before);
  port.stopAll();
});

test('NX219 every frozen recipe creates, starts and naturally disconnects its sources without world RNG', () => {
  const {JOB_SFX_RECIPES} = requireSound(), {port} = makePort();
  const required = ['crane-motor-loop', 'crane-trolley-loop', 'ladder-rung', 'telegraph-bell', 'radio-squelch',
    'sack-drop', 'weld-arc-loop', 'grinder-loop', 'wire-brush', 'bag-rustle', 'scale-clank', 'market-crowd-loop',
    'engine-start-good', 'engine-start-bad', 'air-compressor', 'tyre-bubbles', 'bolt-click',
    'mg-perfect', 'mg-good', 'mg-miss', 'mg-oops', 'mg-streak', 'mg-step', 'mg-stamp'].map(id => 'sfx-' + id);
  assert.ok(Object.isFrozen(JOB_SFX_RECIPES));
  for (const id of required) assert.ok(Object.hasOwn(JOB_SFX_RECIPES, id), id);
  for (const [id, recipe] of Object.entries(JOB_SFX_RECIPES)) {
    assert.ok(Object.isFrozen(recipe), id);
    const firstNode = allNodes().length, firstSource = sources().length;
    port.play(id);
    const created = sources().slice(firstSource);
    assert.ok(created.length > 0, id + ' must synthesize');
    assert.ok(created.every(source => source.starts.length === 1), id + ' must start every source');
    if (id.endsWith('-loop')) {
      for (const ctx of contexts) ctx.advance(30);
      assert.ok(created.every(source => !source.ended && source.stopAt === undefined), id + ' must persist');
      port.stop(id); settle();
    } else {
      assert.ok(created.every(source => Number.isFinite(source.stopAt)), id + ' must schedule an end');
      for (const ctx of contexts) ctx.advance(30);
      assert.equal(port.stats().oneShots, 0);
    }
    assert.ok(allNodes().slice(firstNode).every(node => node.disconnected), id + ' must disconnect every node');
  }
  assert.ok(contexts[0].buffers.length > 0);
  for (const buffer of contexts[0].buffers) {
    const data = buffer.getChannelData(0);
    assert.ok(data.every(Number.isFinite));
    assert.ok(data.some(value => value !== 0), 'noise must have a signal');
  }
  port.stopAll();
});

test('NX219 callable welding loops are single-instance, independent, persistent and stoppable', () => {
  const {port} = makePort(), before = sources().length;
  port({id: 'sfx-weld-arc-loop', playing: true});
  const welding = sources().slice(before);
  port({id: 'sfx-weld-arc-loop', playing: true});
  assert.equal(sources().length, before + welding.length);
  port.cue('sfx-grinder-loop');
  for (const ctx of contexts) ctx.advance(120);
  assert.equal(port.stats().loops, 2);
  assert.ok(welding.every(source => !source.ended));
  port({id: 'sfx-weld-arc-loop', playing: false}); settle();
  assert.ok(welding.every(source => source.ended && source.disconnected));
  assert.equal(port.stats().loops, 1);
  port.stopAll(); port.stopAll(); settle();
  assert.equal(port.stats().loops, 0);
  assert.ok(sources().slice(before).every(source => source.ended && source.disconnected));
});

test('NX219 eight one-shots keep the newest cues and stopAll cleans loops and overlapping shots', () => {
  const {port} = makePort(), before = sources().length;
  port.play('sfx-market-crowd-loop');
  const loop = sources().slice(before);
  const first = sources().length; port.play('sfx-telegraph-bell');
  const oldest = sources().slice(first);
  for (let i = 0; i < 8; i++) port.play('sfx-scale-clank');
  assert.equal(port.stats().oneShots, 8);
  assert.equal(port.stats().dropped, 1); settle();
  assert.ok(oldest.every(source => source.ended && source.disconnected));
  assert.ok(loop.every(source => !source.ended));
  port.stopAll(); settle();
  assert.equal(port.stats().oneShots, 0);
  assert.ok(allNodes().filter(node => node instanceof Source).slice(before).every(source => source.disconnected));
});

test('NX219 settings are read on each play; muted or zero channels create no nodes', () => {
  let settings = {...defaults}, reads = 0;
  const {port} = makePort({audio: {audioSettings() { reads++; return settings; }, event() {}}});
  for (const patch of [{muted: true}, {master: 0}, {sfx: 0}, {master: -1}, {sfx: -1}]) {
    settings = {...defaults, ...patch}; const before = allNodes().length;
    port.play('sfx-scale-clank'); port.play('sfx-weld-arc-loop');
    assert.equal(allNodes().length, before);
  }
  let firstPeaks;
  for (const master of [.8, .2]) {
    settings = {muted: false, master, sfx: .5}; const before = allNodes().length;
    port.play('sfx-scale-clank');
    const peaks = allNodes().slice(before).filter(node => node.kind === 'gain')
      .flatMap(node => node.gain.events.filter(event => event.kind === 'linear').map(event => event.value));
    assert.ok(peaks.length > 0);
    assert.deepEqual(peaks, requireSound().JOB_SFX_RECIPES['sfx-scale-clank'].voices.map(layer => .5 * master * .5 * layer.amplitude));
    if (master === .8) firstPeaks = peaks;
    else assert.deepEqual(peaks, firstPeaks.map(value => value / 4), 'gain must follow .5 * master * sfx');
    port.stopAll();
  }
  assert.equal(reads, 12);
});

test('NX219 catalog precedes aliases and recipes, only sfx entries route, unknown ids are counted', () => {
  const {JOB_SFX_ALIASES} = requireSound(), {port, events} = makePort();
  assert.ok(Object.isFrozen(JOB_SFX_ALIASES));
  assert.deepEqual(JOB_SFX_ALIASES, {'sfx-shutter-existing': 'job.photo.shutter'});
  const before = allNodes().length;
  port.play('sfx-shutter-existing');
  assert.deepEqual(events, ['job.photo.shutter']);
  for (const entry of catalog.entries.filter(entry => entry.kind === 'sfx')) port.cue(entry.id);
  assert.deepEqual(events.slice(1), catalog.entries.filter(entry => entry.kind === 'sfx').map(entry => entry.event));
  assert.equal(allNodes().length, before, 'file routes must not synthesize duplicates');
  for (const id of ['sfx-unknown', '__proto__', 'toString', undefined, null, {toString() { throw Error('invalid_id'); }}]) assert.doesNotThrow(() => port.play(id));
  assert.equal(port.stats().unknown, 6);
  const custom = makePort({catalog: {entries: [
    {id: 'sfx-shutter-existing', kind: 'sfx', event: 'test.catalog.alias'},
    {id: 'sfx-scale-clank', kind: 'sfx', event: 'test.catalog.recipe'},
    {id: 'sfx-bolt-click', kind: 'voice', event: 'test.voice'},
  ]}});
  custom.port.play('sfx-shutter-existing'); custom.port.play('sfx-scale-clank');
  assert.deepEqual(custom.events, ['test.catalog.alias', 'test.catalog.recipe']);
  const first = sources().length; custom.port.play('sfx-bolt-click');
  assert.ok(sources().length > first, 'a non-sfx catalog entry must not hide a recipe');
  custom.port.stopAll();
});

test('NX219 a supplied sound port retains exact identity and the mount creates no default sound', () => {
  const calls = [], receivers = [];
  const supplied = {
    play(id) { receivers.push(this); calls.push(id); },
    stopAll() { receivers.push(this); calls.push('stopAll'); },
  };
  const before = {nodes: allNodes().length, contexts: contexts.length};
  const env = marketEnvironment({sfx: supplied});
  try { env.throughScale(); } finally { env.mounted.dispose(); }
  assert.ok(calls.includes('sfx-scale-clank')); assert.ok(calls.includes('sfx-market-crowd-loop'));
  assert.equal(calls.at(-1), 'stopAll');
  assert.ok(receivers.every(receiver => receiver === supplied), 'mount must forward the exact object');
  assert.deepEqual({nodes: allNodes().length, contexts: contexts.length}, before);
  const source = fs.readFileSync(new URL('../../js/jobs4/service/index.js', import.meta.url), 'utf8');
  assert.match(source, /sfx:\s*ports\.sfx\s*\?\?\s*createJobSfx\(\)/, 'nullish fallback must not construct a port when one is supplied');
});

test('NX219 disabled, hobby and unknown guards do not inspect sound or DOM ports', () => {
  const before = allNodes().length;
  const bad = new Proxy({}, {get() { throw Error('unexpected_port_read'); }});
  assert.equal(mountServiceJob({enabled: false, root: bad, sfx: bad}).code, 'disabled');
  assert.equal(mountServiceJob({enabled: true, jobId: 'ban_hang_cho', hobbyActive: () => true, root: bad, sfx: bad}).code, 'hobby_active');
  assert.equal(mountServiceJob({enabled: true, jobId: 'missing', root: bad, sfx: bad}).code, 'unknown_job');
  assert.equal(allNodes().length, before);
});

test('NX219 the sound module owns no import-time context, timer, listener or random draw', async () => {
  requireSound();
  const originals = new Map(['setTimeout', 'setInterval', 'addEventListener', 'AudioContext', 'webkitAudioContext']
    .map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  try {
    for (const key of originals.keys()) Object.defineProperty(globalThis, key, {configurable: true, get() { throw Error('import_side_effect:' + key); }});
    await import(moduleURL.href + '?inert-import');
  } finally {
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
    }
  }
});

test('NX219 no AudioContext is inert, and two ports share one lazily constructed context', async () => {
  requireSound();
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
  const legacy = Object.getOwnPropertyDescriptor(globalThis, 'webkitAudioContext');
  try {
    delete globalThis.AudioContext; delete globalThis.webkitAudioContext;
    const isolated = await import(moduleURL.href + '?no-context');
    const first = isolated.createJobSfx({audio: {audioSettings: () => defaults}});
    const before = allNodes().length;
    for (const id of Object.keys(isolated.JOB_SFX_RECIPES)) assert.doesNotThrow(() => first.play(id));
    first({id: 'sfx-weld-arc-loop', playing: true}); first.stop('sfx-weld-arc-loop'); first.stopAll();
    assert.equal(allNodes().length, before);
    assert.equal(first.stats().oneShots, 0); assert.equal(first.stats().loops, 0);
    Object.defineProperty(globalThis, 'AudioContext', {configurable: true, value: FakeAudioContext});
    const count = contexts.length;
    const second = isolated.createJobSfx({audio: {audioSettings: () => defaults}});
    assert.equal(contexts.length, count);
    first.play('sfx-bolt-click'); second.play('sfx-scale-clank');
    assert.equal(contexts.length, count + 1, 'one context per sound module, shared by ports');
    first.stopAll(); second.stopAll();
    delete globalThis.AudioContext;
    Object.defineProperty(globalThis, 'webkitAudioContext', {configurable: true, value: FakeAudioContext});
    const fallback = await import(moduleURL.href + '?legacy-context');
    const fallbackCount = contexts.length;
    const legacyPort = fallback.createJobSfx({audio: {audioSettings: () => defaults}});
    assert.equal(contexts.length, fallbackCount, 'legacy constructor must also be lazy');
    legacyPort.play('sfx-bolt-click');
    assert.equal(contexts.length, fallbackCount + 1);
    legacyPort.stopAll();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'AudioContext', descriptor); else delete globalThis.AudioContext;
    if (legacy) Object.defineProperty(globalThis, 'webkitAudioContext', legacy); else delete globalThis.webkitAudioContext;
  }
});

test('NX219 Provides expressions and their public behavior are present', () => {
  const api = requireSound(), source = fs.readFileSync(moduleURL, 'utf8');
  for (const expression of [/export const JOB_SFX_VERSION\s*=\s*['"]job-sfx\/1['"]/, /export function createJobSfx\b/,
    /export const JOB_SFX_RECIPES\b/, /export const JOB_SFX_ALIASES\b/]) assert.match(source, expression);
  assert.equal(api.JOB_SFX_VERSION, 'job-sfx/1');
  const index = fs.readFileSync(new URL('../../js/jobs4/service/index.js', import.meta.url), 'utf8');
  assert.equal(index.split('\n')[0], "import {createV2Kit} from '../../ui/v2kit.js';");
  assert.match(index, /ports\.sfx\s*\?\?/);
});

function census() {
  const code = new Map(), content = new Map(), feedback = new Set();
  const add = (map, id, site) => { if (!map.has(id)) map.set(id, []); map.get(id).push(site); };
  for (const family of ['port', 'service']) {
    const dir = new URL('../../js/jobs4/' + family + '/', import.meta.url);
    for (const name of fs.readdirSync(dir).filter(name => name.endsWith('.js')).sort()) {
      const file = 'js/jobs4/' + family + '/' + name, source = fs.readFileSync(new URL(name, dir), 'utf8');
      const calls = /\b(?:host\.audio|sfx)(?:\?\.|\.)(?:(?:play|cue|stop|stopAll)(?:\?\.)?)?\s*\(/g;
      for (const call of source.matchAll(calls)) {
        let end = call.index + call[0].length, depth = 1, quote = '';
        for (; end < source.length && depth; end++) {
          const ch = source[end];
          if (quote) { if (ch === '\\') end++; else if (ch === quote) quote = ''; }
          else if (ch === "'" || ch === '"' || ch === '`') quote = ch;
          else if (ch === '(') depth++; else if (ch === ')') depth--;
        }
        for (const literal of source.slice(call.index, end).matchAll(/['"](sfx-[a-z0-9-]+)['"]/g)) {
          const line = source.slice(0, call.index + literal.index).split('\n').length;
          add(code, literal[1], file + ':' + line);
        }
      }
    }
  }
  const file = 'content/v2/jobs_service.json', source = fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
  for (const literal of source.matchAll(/"(sfx-[a-z0-9-]+)"/g)) add(content, literal[1], file + ':' + source.slice(0, literal.index).split('\n').length);
  function visit(value, inFeedback = false) {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if (inFeedback && key === 'sfx' && typeof child === 'string') feedback.add(child);
      visit(child, inFeedback || key === 'feedback');
    }
  }
  visit(JSON.parse(source)); return {code, content, feedback};
}

test('NX219 census resolves every code/feedback cue and records deterministic evidence for content-only ids', () => {
  const {JOB_SFX_ALIASES, JOB_SFX_RECIPES} = requireSound(), {code, content, feedback} = census();
  assert.equal(code.size, 17, 'call-site census must include all nine port and eight service literals');
  assert.equal(feedback.size, 7);
  const route = id => catalog.entries.some(entry => entry.id === id && entry.kind === 'sfx') ? 'catalog'
    : Object.hasOwn(JOB_SFX_ALIASES, id) ? 'alias' : Object.hasOwn(JOB_SFX_RECIPES, id) ? 'recipe' : 'unknown';
  for (const id of new Set([...code.keys(), ...feedback])) assert.notEqual(route(id), 'unknown', id);
  const {port} = makePort(), ids = [...new Set([...code.keys(), ...content.keys(), ...Object.keys(JOB_SFX_RECIPES), ...Object.keys(JOB_SFX_ALIASES)])].sort();
  const rows = ids.map(id => {
    const before = allNodes().length; port.play(id); const nodesCreated = allNodes().length - before; port.stopAll();
    if (route(id) === 'recipe') assert.ok(nodesCreated > 0, id);
    else assert.equal(nodesCreated, 0, id);
    return {id, route: route(id), loop: id.endsWith('-loop'), nodesCreated, callSite: (code.get(id) ?? content.get(id))[0]};
  });
  const contentOnly = [...content.keys()].filter(id => !code.has(id) && !feedback.has(id)).sort();
  assert.ok(contentOnly.includes('sfx-shutter-existing'));
  const summary = {codeIds: code.size, feedbackIds: feedback.size, contentOnly,
    callSites: Object.fromEntries(code), routes: Object.fromEntries(['catalog', 'alias', 'recipe', 'unknown'].map(route => [route, rows.filter(row => row.route === route).length]))};
  if (process.env.OUT) {
    fs.writeFileSync(path.join(process.env.OUT, 'cue_table.json'), JSON.stringify(rows, null, 2) + '\n');
    fs.writeFileSync(path.join(process.env.OUT, 'cue_census.json'), JSON.stringify(summary, null, 2) + '\n');
  }
  console.log('NX219_CENSUS ' + JSON.stringify(summary));
});

test('NX219 loop buffers keep full level at the seam and stop with a release ramp', () => {
  const {port} = makePort(), buffers = contexts.flatMap(ctx => ctx.buffers).length;
  port.play('sfx-weld-arc-loop');
  const loop = contexts.flatMap(ctx => ctx.buffers).slice(buffers).at(-1).getChannelData(0);
  const rms = (a, b) => Math.sqrt(loop.slice(a, b).reduce((sum, v) => sum + v * v, 0) / (b - a));
  assert.ok(rms(0, 200) > .3 && rms(loop.length - 200, loop.length) > .3, 'no sin² dip at the loop seam');
  const gains = allNodes().filter(node => node.kind === 'gain').slice(-2);
  port.stop('sfx-weld-arc-loop');
  assert.ok(gains.every(g => g.gain.events.at(-1).kind === 'exponential' && g.gain.events.at(-1).value < .001));
  assert.ok(sources().slice(-2).every(s => s.stopAt > s.ctx.currentTime), 'release must precede the stop');
  settle(); port.stopAll();
});
