import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const ids = ['sfx-reel-click', 'sfx-line-tension', 'sfx-bite-plop', 'sfx-splash-catch',
  'sfx-line-snap', 'sfx-kite-flap', 'sfx-kite-flute', 'sfx-line-payout'];
const readSettings = () => ({muted: false, master: 1, sfx: 1});

class Param {
  constructor(value = 0) { this.value = value; this.calls = []; }
  record(method, value, at, time) { this.value = value; this.calls.push({method, value, at, time}); }
  setValueAtTime(value, at) { this.record('set', value, at); }
  setTargetAtTime(value, at, time) { this.record('target', value, at, time); }
  exponentialRampToValueAtTime(value, at) { this.record('exponential', value, at); }
  linearRampToValueAtTime(value, at) { this.record('linear', value, at); }
  cancelScheduledValues(at) { this.calls.push({method: 'cancel', at}); }
}
class FakeNode {
  constructor(context, kind) {
    this.kind = kind; this.index = context.nodes.length; context.nodes.push(this);
    this.connections = []; this.starts = []; this.stops = []; this.disconnected = 0;
    this.frequency = new Param(); this.gain = new Param(1); this.Q = new Param();
    this.playbackRate = new Param(1);
  }
  connect(node) { this.connections.push(node.index ?? 'destination'); return node; }
  disconnect() { this.disconnected++; }
  start(at = 0) { this.starts.push(at); }
  stop(at = 0) { this.stops.push(at); }
}
class FakeAudioContext {
  static instances = [];
  constructor() {
    FakeAudioContext.instances.push(this); this.currentTime = 2; this.sampleRate = 8000;
    this.destination = {}; this.nodes = []; this.buffers = []; this.resumes = 0; this.closed = 0;
  }
  resume() { this.resumes++; return Promise.resolve(); }
  close() { this.closed++; return Promise.resolve(); }
  createOscillator() { return new FakeNode(this, 'oscillator'); }
  createGain() { return new FakeNode(this, 'gain'); }
  createBiquadFilter() { return new FakeNode(this, 'filter'); }
  createBufferSource() { return new FakeNode(this, 'buffer'); }
  createBuffer(channels, length, sampleRate) {
    const data = new Float32Array(length);
    const buffer = {length, sampleRate, duration: length / sampleRate, getChannelData: () => data};
    this.buffers.push(buffer); return buffer;
  }
}
function documentStub() {
  const listeners = new Map();
  return {hidden: false, addEventListener: (name, fn) => listeners.set(name, fn),
    removeEventListener: name => listeners.delete(name),
    visibility() { listeners.get('visibilitychange')?.(); }, listeners};
}
async function setup(t) {
  const api = await import('../../js/audio/hobby_sfx.js');
  api.__resetHobbySfxForTests(); FakeAudioContext.instances = [];
  t.after(() => api.__resetHobbySfxForTests()); return api;
}
function make(api, settings = readSettings, doc = documentStub()) {
  return api.createHobbySfx({AudioContext: FakeAudioContext, settings, doc});
}
function gain(sfx, id) { return sfx.stats().loops['sfx-' + id].gain; }
function silent(sfx) { for (const loop of Object.values(sfx.stats().loops)) assert.equal(loop.gain, 0); }

test('NX223 imports are inert, ASCII and deterministic; cue metadata matches all eight sheet rows', async t => {
  const old = globalThis.AudioContext, random = Math.random;
  let created = 0;
  globalThis.AudioContext = class { constructor() { created++; throw Error('import created audio'); } };
  Math.random = () => { throw Error('host random used'); };
  try {
    const api = await setup(t);
    const unused = api.createHobbySfx({settings: readSettings});
    assert.equal(created, 0); unused.destroy();
    assert.deepEqual(Object.keys(api.HOBBY_CUES), ids);
    assert.ok(Object.isFrozen(api.HOBBY_CUES));
    const lengths = [.4, 1, .3, .6, .3, 2, 4, .5];
    for (let i = 0; i < ids.length; i++) {
      assert.deepEqual(api.HOBBY_CUES[ids[i]], {length: lengths[i], loop: [0, 1, 5, 6, 7].includes(i)});
      assert.ok(Object.isFrozen(api.HOBBY_CUES[ids[i]]));
    }
    assert.equal(api.FLUTE_MIN_ALTITUDE, 10); assert.equal(api.TENSION_LOOP_MIN, .8);
    assert.equal(api.KITE_WIND_MAX, 15); assert.deepEqual(api.FLUTE_KITE_IDS, []);
    assert.ok(Object.isFrozen(api.FLUTE_KITE_IDS)); assert.equal(api.isFluteKite('life2_kite_sao'), false);
    assert.doesNotMatch(source('js/audio/hobby_sfx.js'), /[^\x00-\x7f]|Math\.random/);
  } finally { globalThis.AudioContext = old; Math.random = random; }
});

test('NX223 silent settings, hidden documents and inactive/zero controls create no context', async t => {
  const api = await setup(t);
  for (const settings of [{muted: true, master: 1, sfx: 1}, {muted: false, master: 0, sfx: 1},
    {muted: false, master: 1, sfx: 0}]) {
    const sfx = make(api, () => settings);
    sfx.play('sfx-bite-plop'); sfx.play('strike'); sfx.play('stamp');
    sfx.setFish(true, 1.25, 1); sfx.setKite(true, 15, 12, 2, true);
    silent(sfx); assert.equal(sfx.stats().contexts, 0); sfx.destroy();
  }
  const doc = documentStub(); doc.hidden = true;
  const hidden = make(api, readSettings, doc);
  hidden.play('sfx-splash-catch'); hidden.setFish(true, 1.25, 1); hidden.setKite(true, 15, 12, 2, true);
  silent(hidden); hidden.destroy();
  const idle = make(api);
  idle.setFish(false, 1.25, 1); idle.setFish(true, 0, .65);
  idle.setKite(false, 15, 12, 2, true); idle.setKite(true, 0, 12, 0, true);
  idle.play('unknown'); silent(idle); idle.destroy();
  assert.equal(FakeAudioContext.instances.length, 0);
});

test('NX223 hobby adapter maps bite/hook/catch/miss, retains triangle stamp and releases audio', async t => {
  await setup(t);
  const {createHobbySound} = await import('../../js/life2_sound.js');
  const sound = createHobbySound({AudioContext: FakeAudioContext, settings: readSettings});
  sound.play('bite'); assert.equal(FakeAudioContext.instances.length, 1);
  const ctx = FakeAudioContext.instances[0];
  assert.ok(ctx.nodes.some(n => n.kind === 'oscillator' && n.type === 'sine' &&
    n.frequency.calls.some(c => c.method === 'exponential')), 'plop drops in pitch');
  assert.ok(ctx.nodes.some(n => n.kind === 'filter' && n.type === 'bandpass'), 'plop water flick is filtered');
  sound.fish(true, 1.25, .65);
  const looping = ctx.nodes.filter(n => n.kind === 'buffer' && n.loop);
  const reel = looping.find(n => n.buffer.duration === .4);
  const outputGain = node => ctx.nodes[node.connections[0]];
  assert.ok(reel && reel.playbackRate.calls.some(c => c.method === 'target' && c.value > 0));
  const reelGain = outputGain(reel);
  assert.ok(reelGain.gain.value > 0);
  const hum = ctx.nodes.find(n => n.kind === 'oscillator' && n.stops.length === 0);
  assert.equal(outputGain(hum).gain.value, 0);
  sound.fish(true, 0, .65); assert.equal(reelGain.gain.value, 0);
  sound.fish(true, 1.25, 1); assert.ok(outputGain(hum).gain.value > 0);
  const before = ctx.nodes.length; sound.play('catch');
  const splash = ctx.nodes.slice(before);
  assert.ok(splash.some(n => n.kind === 'buffer' && !n.loop), 'catch created splash nodes');
  assert.equal(splash.filter(n => n.kind === 'oscillator').length, 3, 'three decaying flaps');
  const beforeSnap = ctx.nodes.length; sound.play('miss');
  assert.ok(ctx.nodes.slice(beforeSnap).some(n => n.kind === 'buffer' && !n.loop), 'miss adds snap noise');
  const beforeStrike = ctx.nodes.length; sound.play('hook');
  assert.ok(ctx.nodes.slice(beforeStrike).some(n => n.kind === 'buffer' && n.buffer.duration === .4), 'hook uses reel-click burst');
  const beforeStamp = ctx.nodes.length; sound.play('stamp');
  const stamp = ctx.nodes.slice(beforeStamp).filter(n => n.kind === 'oscillator');
  assert.deepEqual(stamp.map(n => n.type), ['triangle', 'triangle']);
  assert.deepEqual(stamp.map(n => n.frequency.calls[0].value), [180, 90]);
  sound.fish(false, 0, 0); assert.equal(reelGain.gain.value, 0); assert.equal(outputGain(hum).gain.value, 0);
  assert.ok(ctx.resumes >= 6); sound.destroy(); sound.destroy(); assert.equal(ctx.closed, 1);
});

test('NX223 one-shot envelope values scale at quiet master/SFX settings', async t => {
  const api = await setup(t); let settings = readSettings();
  const sfx = make(api, () => settings);
  sfx.play('sfx-bite-plop');
  const ctx = FakeAudioContext.instances[0];
  const values = start => ctx.nodes.slice(start).filter(n => n.kind === 'gain')
    .flatMap(n => n.gain.calls.filter(c => c.value > 0).map(c => c.value));
  const full = values(0), before = ctx.nodes.length;
  settings = {muted: false, master: .001, sfx: .001};
  sfx.play('sfx-bite-plop'); const quiet = values(before);
  assert.equal(quiet.length, full.length);
  for (let i = 0; i < full.length; i++) assert.ok(Math.abs(quiet[i] - full[i] * 1e-6) < 1e-18,
    `envelope ${i}: ${quiet[i]} must scale from ${full[i]}`);
  sfx.destroy();
});

test('NX223 fish thresholds, proportional reel rate and master/SFX gain steer persistent nodes', async t => {
  const api = await setup(t); let settings = readSettings();
  const sfx = make(api, () => settings);
  sfx.setFish(true, 1.25, .8);
  const first = sfx.stats(), ctx = FakeAudioContext.instances[0];
  assert.ok(first.loops['sfx-reel-click'].rate > 0); assert.equal(gain(sfx, 'line-tension'), 0);
  const nodes = ctx.nodes.length, buffers = ctx.buffers.length;
  sfx.setFish(true, 2.5, 1);
  assert.equal(sfx.stats().loops['sfx-reel-click'].rate, 2 * first.loops['sfx-reel-click'].rate);
  assert.ok(gain(sfx, 'line-tension') > 0);
  const full = gain(sfx, 'line-tension'); settings = {muted: false, master: .5, sfx: .5};
  sfx.setFish(true, 1.25, 1); assert.equal(gain(sfx, 'line-tension'), full * .25);
  settings.muted = true; sfx.setFish(true, 1.25, 1); silent(sfx);
  settings.muted = false;
  for (let i = 0; i < 100; i++) sfx.setFish(true, i % 2 ? 1.25 : 0, i % 2 ? 1 : .65);
  assert.equal(ctx.nodes.length, nodes); assert.equal(ctx.buffers.length, buffers);
  assert.ok(ctx.nodes.some(n => n.gain.calls.some(c => c.method === 'target')));
  sfx.setFish(false, 1.25, 1); silent(sfx); sfx.destroy();
});

test('NX223 kite wind, height, flute identity and payout obey their gates', async t => {
  const api = await setup(t), doc = documentStub(), sfx = make(api, readSettings, doc);
  let previous = 0;
  for (let wind = 0; wind <= 15; wind++) {
    sfx.setKite(true, wind, 12, 0, false);
    const flap = gain(sfx, 'kite-flap'); assert.ok(flap >= previous); previous = flap;
    if (wind === 0) assert.equal(flap, 0);
  }
  assert.ok(previous > 0);
  sfx.setKite(true, 5, 9.9, 0, true); assert.equal(gain(sfx, 'kite-flute'), 0);
  sfx.setKite(true, 5, 10, 0, true); assert.ok(gain(sfx, 'kite-flute') > 0);
  sfx.setKite(true, 5, 12, 0, false); assert.equal(gain(sfx, 'kite-flute'), 0);
  sfx.setKite(true, 0, 12, 0, true); assert.equal(gain(sfx, 'kite-flute'), 0);
  sfx.setKite(true, 3, 12, 0, true); const low = sfx.stats().loops['sfx-kite-flute'];
  sfx.setKite(true, 10, 12, 0, true); const high = sfx.stats().loops['sfx-kite-flute'];
  assert.ok(high.pitch > low.pitch); assert.ok(high.gain > low.gain);
  const ctx = FakeAudioContext.instances[0], nodes = ctx.nodes.length, buffers = ctx.buffers.length;
  const tones = ctx.nodes.filter(n => n.kind === 'oscillator' && n.frequency.value >= high.pitch);
  assert.ok(tones.some(n => n.frequency.value === high.pitch));
  assert.ok(tones.some(n => n.frequency.value === high.pitch * 1.5), 'flute pitches are a fifth apart');
  assert.equal(gain(sfx, 'line-payout'), 0);
  sfx.setKite(true, 10, 12, 2, true); const payout = gain(sfx, 'line-payout'); assert.ok(payout > 0);
  sfx.setKite(true, 10, 12, 1, true); assert.equal(gain(sfx, 'line-payout'), payout / 2);
  sfx.setKite(true, 100, 12, 0, true); assert.equal(gain(sfx, 'kite-flap'), previous);
  assert.equal(ctx.nodes.length, nodes); assert.equal(ctx.buffers.length, buffers);
  doc.hidden = true; doc.visibility(); silent(sfx);
  sfx.setKite(true, 15, 12, 2, true); silent(sfx);
  doc.hidden = false; sfx.setKite(true, 15, 12, 2, true); sfx.stopLoops(); silent(sfx);
  sfx.setKite(false, 15, 12, 2, true); silent(sfx);
  sfx.destroy(); assert.equal(doc.listeners.size, 0);
});

test('NX223 shared context and seeded buffers live until the final instance is destroyed', async t => {
  const api = await setup(t), a = make(api), b = make(api);
  a.setFish(true, 1.25, 1); const ctx = FakeAudioContext.instances[0], buffers = ctx.buffers.length;
  b.setKite(true, 10, 12, 2, true);
  assert.equal(FakeAudioContext.instances.length, 1); assert.equal(ctx.buffers.length, buffers);
  assert.equal(a.stats().contexts, 1); assert.equal(b.stats().contexts, 1);
  a.destroy(); assert.equal(ctx.closed, 0); assert.ok(gain(b, 'kite-flap') > 0);
  b.destroy(); b.destroy(); assert.equal(ctx.closed, 1);
  b.play('sfx-bite-plop'); b.setKite(true, 10, 12, 2, true);
  assert.equal(FakeAudioContext.instances.length, 1);
  const c = make(api); c.play('sfx-bite-plop'); assert.equal(FakeAudioContext.instances.length, 2);
  c.destroy(); assert.equal(FakeAudioContext.instances[1].closed, 1);
});

test('NX223 one-shots have sheet durations, a softer snap and finite scheduled cleanup', async t => {
  const api = await setup(t), sfx = make(api);
  for (const id of ['sfx-bite-plop', 'sfx-splash-catch', 'sfx-line-snap', 'strike']) sfx.play(id);
  const shots = sfx.stats().oneShots;
  assert.deepEqual(shots.map(s => s.id), ['sfx-bite-plop', 'sfx-splash-catch', 'sfx-line-snap', 'strike']);
  assert.deepEqual(shots.slice(0, 3).map(s => s.length), [.3, .6, .3]);
  assert.ok(shots[2].peak < shots[0].peak);
  const ctx = FakeAudioContext.instances[0];
  for (const node of ctx.nodes.filter(n => n.kind === 'buffer' || n.kind === 'oscillator')) {
    assert.equal(node.starts.length, 1); assert.equal(node.stops.length, 1);
    assert.ok(node.stops[0] - node.starts[0] <= .6 + 1e-9);
    assert.equal(typeof node.onended, 'function'); node.onended(); assert.ok(node.disconnected > 0);
  }
  sfx.destroy(); assert.equal(ctx.closed, 1);
});

test('NX223 replay after reset is byte-identical without Math.random', async t => {
  const api = await setup(t), random = Math.random;
  Math.random = () => { throw Error('host random used'); };
  function replay() {
    api.__resetHobbySfxForTests(); FakeAudioContext.instances = [];
    const sfx = make(api); sfx.play('sfx-bite-plop'); sfx.play('sfx-splash-catch');
    sfx.setFish(true, 1.25, 1); sfx.setKite(true, 8, 12, 2, true); sfx.play('sfx-bite-plop');
    const ctx = FakeAudioContext.instances[0];
    const result = JSON.stringify({stats: sfx.stats(), buffers: ctx.buffers.map(b => Array.from(b.getChannelData(0))),
      nodes: ctx.nodes.map(n => ({kind: n.kind, type: n.type, loop: n.loop, connections: n.connections,
        frequency: n.frequency.calls, gain: n.gain.calls, Q: n.Q.calls, playbackRate: n.playbackRate.calls,
        starts: n.starts, stops: n.stops}))});
    sfx.destroy(); return result;
  }
  try { assert.equal(replay(), replay()); } finally { Math.random = random; }
});

test('NX223 world hooks and every Provides expression match without changing frame extractors', () => {
  const fish = source('js/hobby/fish_world.js'), kite = source('js/hobby/kite_world.js');
  const fishFrame = fish.match(/\/\/ @frame\r?\n function frame\([\s\S]*?\/\/ @endframe/)[0];
  const kiteFrame = kite.match(/\/\/ @frame\r?\n  function frame\([\s\S]*?\/\/ @endframe/)[0];
  assert.match(fishFrame, /api\.sound\.fish\?\.\(session\.active&&session\.phase==='reeling'&&!document\.hidden,\s*session\.holding&&!session\.runLock\?1\.25:0,\s*session\.tension\)/);
  assert.ok(fishFrame.indexOf('api.sound.fish?.(') < fishFrame.indexOf('if(camEase>0'));
  assert.match(fish, /else if\(event==='miss'\)[^\n]*api\.sound\.play\('miss'\)/);
  assert.match(fish, /function endSession\(reason\)\{\s*api\.sound\.fish\?\.\(false,0,0\)/);
  assert.match(fish, /function destroy\(\)\{[^\n]*api\.sound\.fish\?\.\(false,0,0\)/);
  assert.deepEqual(fish.match(/^import .*;$/gm), [
    "import {on} from '../gamehooks.js';", "import {bindActivityInput,activityIsOpen} from '../ui3/activity-overlay.js';",
    "import {setDestination} from '../map2/index.js';", "import {openPhone} from '../phone/registry.js';",
    "import {icon} from '../ui3/icon.js';", "import {lang} from '../i18n.js';",
    "import {NIGHT_U} from '../daynight.js';", "import {GEAR,MARKET,FISH,BAITS,RODS,ownsGear} from '../shared/life2.js';",
    "import {FishSession,canFishAt} from './fish_state.js';", "import {createFishMeshes} from './fish_mesh.js';"]);
  assert.match(kiteFrame, /sfx\.setKite\(session\.active\(\)&&!document\.hidden,\s*session\.wind\.ms,\s*session\.state\.altitude,\s*session\.state\.reelSpeed<0\?-session\.state\.reelSpeed:0,\s*isFluteKite\(session\.kiteId\(\)\)\)/);
  assert.ok(kiteFrame.indexOf('session.update(') < kiteFrame.indexOf('sfx.setKite('));
  assert.ok(kite.indexOf('const sfx=createHobbySfx()') < kite.indexOf('const session=createKiteSession'));
  assert.match(kite, /ended\(reason\)\{[^\n]*sfx\.stopLoops\(\)/);
  assert.match(kite, /function endFlight\(reason\)\{\s*sfx\.stopLoops\(\)/);
  assert.match(kite, /function destroy\(\)\{[\s\S]*?sfx\.destroy\(\)/);
  for (const [file, pattern] of [
    ['js/audio/hobby_sfx.js', /export function createHobbySfx\b/],
    ['js/audio/hobby_sfx.js', /export const FLUTE_MIN_ALTITUDE\s*=\s*10\b/],
    ['js/audio/hobby_sfx.js', /export const HOBBY_CUES\b/],
    ['js/life2_sound.js', /from ['"]\.\/audio\/hobby_sfx\.js['"]/],
    ['js/hobby/kite_world.js', /from ['"]\.\.\/audio\/hobby_sfx\.js['"]/],
    ['js/hobby/fish_world.js', /api\.sound\.fish\?\.\(/]]) assert.match(source(file), pattern, file);
});
