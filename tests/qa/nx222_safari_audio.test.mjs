import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const resourcesBefore = process.getActiveResourcesInfo();
const tool = await import('../../tools/qa/mac/safari_audio.mjs');
const resourcesAfter = process.getActiveResourcesInfo();
const { SAFARI_AUDIO_SCHEMA, OWNED_FILES, analyzeSafariAudio, harnessHTML } = tool;
const labels = ['main', 'board', 'life2'];
const owned = ['tools/qa/mac/safari_audio.mjs', 'tests/qa/nx222_safari_audio.test.mjs',
  'docs/qa/safari_audio_mac.json', 'docs/NX222_REPORT.md'];

function fixture() {
  return {
    expectedAssets: [{ path: 'assets_lite/audio/voice/voice.ogg', kind: 'voice' },
      { path: 'assets_lite/audio/sfx/click.ogg', kind: 'sfx' }],
    repeats: 3,
    probe: { supportsOpus: true },
    assets: [
      { path: 'assets_lite/audio/voice/voice.ogg', kind: 'voice', ok: true, durationS: 1, sampleRate: 24000, ms: 2 },
      { path: 'assets_lite/audio/sfx/click.ogg', kind: 'sfx', ok: true, durationS: .1, sampleRate: 24000, ms: 1 },
    ],
    contexts: Object.fromEntries(labels.map(label => [label, { repeats: [1, 2, 3].map(repeat => ({
      repeat, stateBeforeClick: 'not-created', stateAfterHandler: 'running',
      firstRunningMs: repeat, stateAt3000ms: 'running', observedAtMs: 3001,
      createdBeforeGesture: false, contextCount: 1,
    })) }])),
    liveContextsAtEnd: [1, 1, 1],
  };
}

test('import starts no listening server or child process', () => {
  for (const type of ['TCPServerWrap', 'TCPSERVERWRAP', 'ProcessWrap', 'PROCESSWRAP']) {
    assert.equal(resourcesAfter.filter(x => x === type).length,
      resourcesBefore.filter(x => x === type).length, type);
  }
  assert.equal(SAFARI_AUDIO_SCHEMA, 'safari-audio/1');
  assert.deepEqual([...OWNED_FILES], owned);
});

test('true Opus probe with a failed asset reports both findings', () => {
  const input = fixture();
  Object.assign(input.assets[1], { ok: false, error: { name: 'EncodingError', message: 'bad stream' }, durationS: null });
  const before = structuredClone(input);
  const result = analyzeSafariAudio(input);
  assert.equal(result.complete, true);
  assert.deepEqual(result.findings.map(x => x.kind), ['opus-probe-mismatch', 'decode-fail']);
  assert.equal(result.findings[1].id, input.assets[1].path);
  assert.match(result.findings[1].detail, /EncodingError/);
  assert.deepEqual(input, before, 'the analyzer must not mutate evidence');
});

test('false Opus probe with all successful decodes reports mismatch', () => {
  const input = fixture(); input.probe.supportsOpus = false;
  const result = analyzeSafariAudio(input);
  assert.equal(result.complete, true);
  assert.deepEqual(result.findings.map(x => x.kind), ['opus-probe-mismatch']);
  assert.equal(result.summary.observedAllDecodeOk, true);
  assert.equal(result.summary.mismatch, true);
});

test('a suspended context in any repeat is stuck even when the others ran', () => {
  const input = fixture();
  input.contexts.board.repeats[1].stateAt3000ms = 'suspended';
  const result = analyzeSafariAudio(input);
  assert.equal(result.complete, true);
  assert.deepEqual(result.findings.map(x => [x.kind, x.id]), [['unlock-stuck', 'board']]);
  assert.equal(result.summary.contexts.board.stuckCount, 1);
});

test('complete clean evidence has no findings and computes running latency', () => {
  const result = analyzeSafariAudio(fixture());
  assert.equal(result.complete, true);
  assert.deepEqual(result.findings, []);
  assert.equal(result.summary.decoded, 2);
  assert.equal(result.summary.decodeFailed, 0);
  assert.deepEqual(result.summary.contexts.main.msToRunning, { min: 1, median: 2 });
});

test('missing, duplicated, unknown and unmeasured asset rows are incomplete', () => {
  for (const change of [
    input => input.assets.pop(),
    input => { input.assets[1] = structuredClone(input.assets[0]); },
    input => { input.assets[1].path = 'assets_lite/audio/sfx/other.ogg'; },
    input => { delete input.assets[1].ok; },
    input => { input.assets[1].ms = null; },
    input => { input.assets[1].kind = 'ambience'; },
    input => { input.assets[1].durationS = 0; },
  ]) {
    const input = fixture(); change(input);
    assert.equal(analyzeSafariAudio(input).complete, false);
  }
  assert.equal(analyzeSafariAudio({}).complete, false);
  const input = fixture(); input.expectedAssets = [];
  assert.equal(analyzeSafariAudio(input).complete, false);
});

test('short, duplicated, early and unmeasured context repeats are incomplete', () => {
  for (const change of [
    input => input.contexts.life2.repeats.pop(),
    input => { input.contexts.main.repeats[2].repeat = 1; },
    input => { input.contexts.board.repeats[0].observedAtMs = 2999; },
    input => { delete input.contexts.board.repeats[0].stateAt3000ms; },
    input => { input.repeats = 0; },
  ]) {
    const input = fixture(); change(input);
    assert.equal(analyzeSafariAudio(input).complete, false);
  }
});

test('early creation and multiple live contexts are informational findings', () => {
  const input = fixture();
  input.contexts.main.repeats[0].createdBeforeGesture = true;
  input.liveContextsAtEnd = [3, 3, 3];
  const result = analyzeSafariAudio(input);
  assert.equal(result.complete, true);
  assert.deepEqual(result.findings.map(x => [x.kind, x.id]),
    [['created-before-gesture', 'main'], ['multi-context', 'all']]);
  assert.match(result.findings[1].detail, /3/);
});

test('an incomplete successful subset cannot contradict a negative probe', () => {
  const input = fixture(); input.probe.supportsOpus = false; input.assets.pop();
  const result = analyzeSafariAudio(input);
  assert.equal(result.complete, false);
  assert.equal(result.summary.observedAllDecodeOk, false);
  assert.equal(result.findings.some(x => x.kind === 'opus-probe-mismatch'), false);
});

test('generated harness has one native-click control and valid audio-only script', () => {
  const html = harnessHTML();
  assert.doesNotMatch(html.toLowerCase(), /<canvas|webgl/);
  assert.equal((html.match(/<button\b/g) || []).length, 1);
  const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(script);
  new vm.Script(script);
  assert.match(script, /class RecordingAudioContext extends/);
  assert.match(script, /new Offline\(2,\s*1,\s*24000\)/);
  assert.match(script, /sfx-chess-clack/);
  assert.match(script, /createHobbySound/);
  assert.match(script, /15000/);
  assert.match(script, /3000/);
  assert.doesNotMatch(script, /\.click\(/);
});

function pageSimulation(phase) {
  let clock = 100, sequence = 0;
  const timers = new Map(), elements = new Map();
  const sandbox = {
    URLSearchParams, AbortController, DOMException,
    location: { search: '?phase=' + phase }, performance: { now: () => clock },
    setTimeout(fn, ms) { const id = ++sequence; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); }, addEventListener() {},
    document: { getElementById(id) {
      if (!elements.has(id)) elements.set(id, { disabled: true, addEventListener(type, fn) { this[type] = fn; } });
      return elements.get(id);
    } },
  };
  sandbox.window = sandbox;
  const source = harnessHTML().match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.equal((source.match(/import\(url\)/g) || []).length, 1);
  return { sandbox, timers, tick(ms) { clock += ms; },
    // Replace only the module loader; execute the generated page logic unchanged.
    run() { return vm.runInNewContext(source.replace('import(url)', '__import(url)'), sandbox); } };
}

test('page reuses its 24 kHz decoder, records failures and replaces only after a throw', { timeout: 1000 }, async () => {
  const sim = pageSimulation('ab'), trace = [], decoders = [];
  const inventory = [1, 2, 3, 4].map(id => ({ path: `assets_lite/audio/sfx/cue${id}.ogg`, kind: 'sfx', sha256: 'test' }));
  sim.sandbox.OfflineAudioContext = class {
    constructor(...args) { assert.deepEqual(args, [2, 1, 24000]); this.id = decoders.length; decoders.push(this); }
    decodeAudioData(bytes) {
      const id = new Uint8Array(bytes)[0]; trace.push(['decode', id, this.id]); sim.tick(1);
      if (id === 2) return Promise.reject(new DOMException('bad packet', 'EncodingError'));
      return Promise.resolve({ duration: .1, sampleRate: 24000 });
    }
  };
  sim.sandbox.Audio = class { canPlayType(type) { return type.includes('codecs') ? 'probably' : 'maybe'; } };
  sim.sandbox.__import = async url => {
    assert.equal(url, '/js/audio_files.js');
    return { supportsOpus: async decoder => { await decoder.decodeAudioData(new Uint8Array([0]).buffer); return true; } };
  };
  sim.sandbox.fetch = async url => {
    if (url === '/__nx222/assets.json') return { ok: true, json: async () => inventory };
    const id = Number(/cue(\d)/.exec(url)[1]); trace.push(['fetch', id]);
    return { ok: true, arrayBuffer: async () => new Uint8Array([id]).buffer };
  };
  await sim.run();
  const state = sim.sandbox.__nx222;
  assert.equal(state.error, null);
  assert.equal(state.done, true);
  assert.equal(state.contexts.length, 0);
  assert.equal(decoders.length, 3, 'one probe decoder, then shared decoder and one replacement');
  assert.deepEqual(Array.from(state.assets, row => row.decoderId), [1, 1, 2, 2]);
  assert.deepEqual(Array.from(state.assets, row => row.ok), [true, false, true, true]);
  assert.equal(state.assets[1].error.name, 'EncodingError');
  assert.deepEqual(trace, [['decode', 0, 0], ['fetch', 1], ['decode', 1, 1], ['fetch', 2], ['decode', 2, 1],
    ['fetch', 3], ['decode', 3, 2], ['fetch', 4], ['decode', 4, 2]]);
  assert.equal(sim.timers.size, 0, 'every per-operation bound is cleared');
});

test('page labels synchronous gesture calls and detects import-time context construction', { timeout: 1000 }, async () => {
  for (const early of [false, true]) {
    const sim = pageSimulation('c'), calls = [];
    class Realtime {
      constructor() { this.state = 'suspended'; this.listeners = []; }
      addEventListener(type, fn) { assert.equal(type, 'statechange'); this.listeners.push(fn); }
      resume() { sim.tick(1); this.state = 'running'; for (const fn of this.listeners) fn(); return Promise.resolve(); }
    }
    sim.sandbox.AudioContext = sim.sandbox.webkitAudioContext = Realtime;
    let mainContext;
    const audio = { initAudio() { calls.push('main'); mainContext ||= new sim.sandbox.AudioContext(); void mainContext.resume(); } };
    sim.sandbox.__import = async url => {
      if (url === '/js/audio.js') { if (early) mainContext = new sim.sandbox.AudioContext(); return audio; }
      if (url === '/js/act3d/board-sound.js') return { createBoardSound(actual) {
        assert.equal(actual, audio);
        return { play(id) { assert.equal(id, 'sfx-chess-clack'); calls.push('board'); void new sim.sandbox.AudioContext().resume(); } };
      } };
      assert.equal(url, '/js/life2_sound.js');
      return { createHobbySound() { return { play(id) {
        assert.equal(id, 'bite'); calls.push('life2'); void new sim.sandbox.webkitAudioContext().resume();
      } }; } };
    };
    await sim.run();
    const state = sim.sandbox.__nx222, button = sim.sandbox.document.getElementById('unlock');
    assert.equal(state.ready, true); assert.equal(button.disabled, false);
    assert.equal(button.click.constructor.name, 'Function', 'the handler must stay synchronous');
    button.click({ isTrusted: true });
    assert.deepEqual(calls, labels, 'all three calls happen before the handler returns');
    assert.deepEqual(Array.from(state.contexts, row => row.owner), labels);
    const finish = [...sim.timers.values()]; assert.equal(finish.length, 1); assert.equal(finish[0].ms, 2997);
    sim.tick(3000); finish[0].fn();
    assert.equal(state.done, true); assert.equal(state.liveContextsAtEnd, 3);
    for (const [index, label] of labels.entries()) {
      const row = state.contextRows[label];
      assert.equal(row.stateBeforeClick, early && label === 'main' ? 'suspended' : 'not-created');
      assert.equal(row.stateAfterHandler, 'running'); assert.equal(row.stateAt3000ms, 'running');
      assert.equal(row.firstRunningMs, index + 1);
      assert.equal(row.createdBeforeGesture, early && label === 'main');
      assert.equal(state.contexts[index].statechanges.length, 1);
      assert.ok(row.observedAtMs >= 3000);
    }
  }
});

test('all source Provides patterns match the implementation', () => {
  const source = readFileSync(new URL('../../tools/qa/mac/safari_audio.mjs', import.meta.url), 'utf8');
  for (const pattern of [
    /export const SAFARI_AUDIO_SCHEMA\s*=\s*['"]safari-audio\/1['"]/,
    /export function analyzeSafariAudio\b/,
    /export function harnessHTML\b/,
  ]) assert.match(source, pattern);
  assert.match(source, /import\.meta\.url === pathToFileURL\(process\.argv\[1\]\)\.href/);
});

test('committed measurement Provides and coverage match the dispatch catalog', async () => {
  const text = readFileSync(new URL('../../docs/qa/safari_audio_mac.json', import.meta.url), 'utf8');
  assert.match(text, /"schema"\s*:\s*"safari-audio\/1"/);
  assert.match(text, /not iOS/);
  const result = JSON.parse(text);
  const { catalog } = await import('../../js/audio_catalog.js');
  const { productionEnabled } = await import('../../js/audio_files.js');
  const expected = catalog.entries.filter(x => productionEnabled(x.kind, x.role)).map(x => ({ path: x.lite.path, kind: x.kind }));
  assert.deepEqual(result.expectedAssets, expected);
  assert.equal(result.catalogStorageSha, catalog.storageSha);
  assert.match(result.sourceSha, /^[0-9a-f]{40}$/);
  assert.match(result.label, /^macOS Safari \S+ on .+, not iOS$/);
  assert.equal(result.machine, result.label.match(/ on (.+), not iOS$/)[1] + ' arm64');
  assert.equal(result.platform, 'macOS');
  assert.equal(result.repeats, 3);
  assert.equal(result.assets.length, expected.length);
  assert.equal(analyzeSafariAudio(result).complete, true);
  assert.deepEqual(result.findings, analyzeSafariAudio(result).findings);
  assert.equal(result.probe.observedAllDecodeOk, analyzeSafariAudio(result).summary.observedAllDecodeOk);
  assert.equal(result.probe.mismatch, analyzeSafariAudio(result).summary.mismatch);
  assert.deepEqual(Object.keys(result.assets[0]), ['path', 'kind', 'ok', 'durationS', 'sampleRate', 'ms']);
  for (const label of labels) {
    assert.equal(result.contexts[label].repeats.length, 3);
    assert.deepEqual(Object.keys(result.contexts[label].repeats[0]), ['repeat', 'stateBeforeClick',
      'stateAfterHandler', 'firstRunningMs', 'stateAt3000ms', 'observedAtMs', 'createdBeforeGesture', 'contextCount']);
    assert.deepEqual(result.contexts[label].msToRunning, analyzeSafariAudio(result).summary.contexts[label].msToRunning);
  }
  assert.equal(text, JSON.stringify(result, null, 2) + '\n', 'stable formatted JSON');
});
