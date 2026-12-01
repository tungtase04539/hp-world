import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CrossfadeLoop, AmbienceScheduler, EVENT_LIMITS, ambienceDistrict } from '../js/ambience_layers.js';
import { FileAudio } from '../js/audio_files.js';
import { catalog } from '../js/audio_catalog.js';
import { isBrand, brandWatchHit } from '../js/brands.js';
const recipes = JSON.parse(fs.readFileSync(new URL('../content/audio/ambience_layers.json', import.meta.url)));
const random = (seed = 21) => () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
class Param {
  constructor(value = 1) { this.value = value; this.curves = []; }
  setTargetAtTime(v) { this.value = v; }
  setValueAtTime(v) { this.value = v; }
  linearRampToValueAtTime(v) { this.value = v; }
  cancelScheduledValues() { this.curves = []; }
  setValueCurveAtTime(values, time, duration) { this.curves.push({ values, time, duration }); }
  at(t) {
    let value = this.value;
    for (const c of this.curves) if (t >= c.time) {
      const i = Math.min(c.values.length - 1, (t - c.time) / c.duration * (c.values.length - 1));
      const lo = Math.floor(i), hi = Math.min(lo + 1, c.values.length - 1);
      value = c.values[lo] + (c.values[hi] - c.values[lo]) * (i - lo);
    }
    return value;
  }
}
const node = () => ({ gain: new Param(), frequency: new Param(), Q: new Param(), playbackRate: new Param(),
  positionX: new Param(), positionY: new Param(), positionZ: new Param(), connect() {}, disconnect() {} });
class Context {
  constructor() { this.currentTime = 0; this.sampleRate = 48000; this.nodes = []; this.listener = {}; this.state = 'running'; }
  createGain() { return node(); }
  createBiquadFilter() { return node(); }
  createPanner() { this.panner = node(); return this.panner; }
  createBufferSource() {
    const source = { ...node(), start(t = this.currentTime, offset = 0, length = 1) { this.startAt = t; this.offset = offset; this.length = length; },
      stop: t => { source.endAt = t ?? this.currentTime; } };
    this.nodes.push(source); return source;
  }
  advance(t) {
    for (;;) {
      const ended = this.nodes.filter(s => !s.done && s.endAt <= t).sort((a, b) => a.endAt - b.endAt)[0];
      if (!ended) break;
      this.currentTime = ended.endAt; ended.done = true; ended.onended?.();
    }
    this.currentTime = t;
  }
}

test('A21 two scheduled decks have constant summed power through every random seam', () => {
  const ctx = new Context(), seams = [], sources = new Set();
  const loop = new CrossfadeLoop(ctx, { duration: 30 }, node(), { random: random(),
    onSource: s => sources.add(s), onEnded: s => sources.delete(s), onSeam: s => seams.push(s) });
  let worstDb = 0;
  for (let t = 1; t < 600; t += .01) {
    ctx.advance(t);
    const playing = [...sources].filter(s => s.startAt <= t && s.endAt > t);
    assert.ok(playing.length >= 1 && playing.length <= 2);
    assert.ok(sources.size <= 2);
    const power = playing.reduce((sum, s) => sum + s.level.gain.at(t) ** 2, 0);
    worstDb = Math.max(worstDb, Math.abs(10 * Math.log10(power)));
  }
  assert.ok(worstDb < .5, `seam power error ${worstDb} dB`);
  assert.ok(seams.length > 40);
  assert.ok(new Set(ctx.nodes.map(s => s.offset.toFixed(3))).size > 30);
  assert.ok(ctx.nodes.every(s => s.loop === false));
  const count = ctx.nodes.length; loop.stop(0); ctx.advance(700);
  assert.equal(ctx.nodes.length, count); assert.equal(sources.size, 0);
});

function fixture(tier, play, available = () => true, seed = 21) {
  const layers = [{ key: 'one', ids: ['a', 'b', 'c', 'missing'], meanGap: 6, minGap: 1, gainDb: -9, distance: [8, 24] },
    { key: 'two', ids: ['a', 'b', 'c'], meanGap: 10, minGap: 1 }];
  return new AmbienceScheduler({ recipes: { districts: { street: { events: layers } } }, tier, random: random(seed), available, play });
}
test('A21 no consecutive repeated clip, including pending decode, and concurrency is bounded on every tier', async () => {
  for (let tier = 0; tier < 4; tier++) {
    let now = 0, active = 0, maximum = 0; const ids = [];
    const scheduler = fixture(tier, request => {
      ids.push(request.id); maximum = Math.max(maximum, ++active);
      assert.ok(request.rate >= .96 && request.rate <= 1.04);
      let stopped = false;
      return { until: now + 16, stop() { if (!stopped) { stopped = true; active--; } } };
    }, id => id !== 'missing');
    for (now = 0; now < 3600; now += .5) { scheduler.update(now); await flush(); }
    assert.ok(ids.length > 70);
    for (let i = 1; i < ids.length; i++) assert.notEqual(ids[i], ids[i - 1]);
    assert.ok(maximum <= EVENT_LIMITS[tier]); scheduler.reset(); assert.equal(active, 0);
  }
});
test('A21 unavailable and singleton pools stay silent after one play; missing IDs never load', async () => {
  let plays = 0; const none = fixture(1, () => { plays++; throw Error('must not play'); }, () => false);
  const single = fixture(1, () => { plays++; return { duration: .1 }; }, id => id === 'a');
  for (let t = 0; t < 200; t++) { none.update(t); single.update(t); await flush(); }
  assert.equal(plays, 1); assert.equal(none.pending, null);
});
test('A21 canceled pending starts cannot occupy slots or replace last played ID', async () => {
  let resolve, stopped = 0;
  const scheduler = fixture(0, () => new Promise(r => { resolve = r; }));
  for (let t = 0; !resolve && t < 100; t++) { scheduler.update(t); await flush(); }
  assert.ok(scheduler.pending); scheduler.reset();
  resolve({ duration: 10, stop: () => stopped++ }); await flush();
  assert.equal(stopped, 1); assert.equal(scheduler.active.size, 0); assert.equal(scheduler.lastId, null);
});
test('A21 long-run event timeline has no positive autocorrelation peak at lags 1–29 seconds', async () => {
  for (const seed of [21, 71, 307]) {
    let now = 0; const timeline = new Float64Array(43200);
    const scheduler = fixture(3, () => { timeline[now]++; return { until: now + .1 }; }, id => id !== 'missing', seed);
    for (; now < timeline.length; now++) { scheduler.update(now); await flush(); }
    const mean = timeline.reduce((a, b) => a + b, 0) / timeline.length;
    const energy = timeline.reduce((a, b) => a + (b - mean) ** 2, 0);
    for (let lag = 1; lag < 30; lag++) {
      let sum = 0;
      for (let i = lag; i < timeline.length; i++) sum += (timeline[i] - mean) * (timeline[i - lag] - mean);
      assert.ok(sum / energy < .06, `seed ${seed}, lag ${lag}, rho ${sum / energy}`);
    }
  }
});
test('A21 weather/time changes rate and gull gain; green streets map to park without main.js edits', async () => {
  const scheduler = fixture(1, () => null); scheduler.random = () => .5;
  assert.ok(scheduler.gap({ meanGap: 30, nightRate: .2 }, { night: 1 }) > scheduler.gap({ meanGap: 30 }, { night: 0 }));
  assert.ok(scheduler.gap({ meanGap: 75, nightRate: 2 }, { night: 1 }) < scheduler.gap({ meanGap: 75 }, { night: 0 }));
  assert.equal(ambienceDistrict({ region: 'street', green: 1 }), 'park');
  assert.equal(ambienceDistrict({ region: 'harbour', green: 1 }), 'harbour');
  let played, ducked;
  const layer = { key: 'gull', ids: ['gull'], meanGap: 1, rainDuck: .85 };
  const wet = new AmbienceScheduler({ recipes: { districts: { harbour: { events: [layer] } } }, available: () => true,
    random: () => .5, play: r => { played = r; return { until: 100, duck: g => { ducked = g; } }; } });
  for (let t = 0; t < 10; t++) { wet.update(t, { region: 'harbour', precipitation: 1 }); await flush(); }
  assert.ok(Math.abs(played.rainGain - .15) < 1e-10); assert.ok(Math.abs(ducked - .15) < 1e-10);
});
test('A21 FileAudio routes approved existing calls to ambience with tier panning and releases on hide/interior/dispose', async () => {
  for (const tier of [0, 2]) {
    const ctx = new Context(), mixer = new FileAudio(ctx, node(), tier, { recipes, opusSupported: true, clock: () => ctx.currentTime });
    assert.equal(mixer.layers.available('hp_voice_069', { type: 'call' }), true);
    assert.equal(mixer.layers.available('hp_voice_005', { type: 'call' }), false);
    assert.equal(mixer.layers.available('street-call-banh-mi', { type: 'call' }), false);
    mixer.load = async () => ({ duration: 2 });
    const handle = await mixer.playAmbienceEvent({ id: 'hp_voice_069', layer: { type: 'call' },
      position: { x: 8, y: 1.5, z: 8 }, gain: .1, rainGain: 1, rate: 1 });
    assert.ok(handle); assert.equal(ctx.panner.panningModel, tier < 2 ? 'equalpower' : 'HRTF');
    assert.equal(mixer.speaking.entry.id, 'hp_voice_069'); handle.stop(); assert.equal(mixer.sources.size, 0); assert.equal(mixer.speaking, null);
    mixer.setInterior(true); assert.equal(await mixer.playAmbienceEvent({ id: 'hp_voice_070', layer: { type: 'call' } }), null);
    mixer.dispose();
  }
});
test('A21 street-call data is bilingual, pending A23 and free of brand patterns; catalog/music remain unchanged', () => {
  const data = JSON.parse(fs.readFileSync(new URL('../content/audio/street_calls.json', import.meta.url)));
  assert.ok(data.lines.length >= 8 && data.lines.length <= 12);
  assert.equal(new Set(data.lines.map(l => l.id)).size, data.lines.length);
  for (const line of data.lines) {
    assert.equal(line.status, 'chờ thu (A23)');
    for (const lang of ['vi', 'en']) { assert.ok(line[lang]); assert.equal(isBrand(line[lang]), false); assert.equal(brandWatchHit(line[lang]), null); }
  }
  assert.deepEqual(data.existingApprovedIds, recipes.approvedCallIds);
  assert.ok(data.existingApprovedIds.every(id => catalog.entries.some(e => e.id === id && ['V07','V08'].includes(e.role))));
  assert.ok(!catalog.enabledKinds.includes('music'));
});

test('A21 calls follow live voice volume and yield immediately to dialogue ducking', async () => {
  const ctx = new Context(), mixer = new FileAudio(ctx, node(), 1, { recipes, opusSupported: true });
  mixer.setSettings({voice:1,ambience:1});mixer.load = async () => ({ duration: 2 });
  const handle = await mixer.playAmbienceEvent({ id: 'hp_voice_069', layer: { type: 'call' },
    position: { x: 8, y: 1.5, z: 8 }, gain: .1, rainGain: 1, rate: 1 });
  const source = mixer.voiceSource;
  mixer.setSettings({voice:.5});assert.ok(Math.abs(source.level.gain.value-.05)<1e-12);
  handle.duck(1);assert.ok(Math.abs(source.level.gain.value-.05)<1e-12);
  mixer.setDucking(true);ctx.advance(ctx.currentTime);assert.equal(handle.ended,true);assert.equal(mixer.speaking,null);
  mixer.dispose();
});

test('A21 pending event decode cannot start after a district/layer reset, or spend a concurrent slot', async () => {
  const ctx = new Context(), mixer = new FileAudio(ctx, node(), 1, { recipes, opusSupported: true });
  mixer.setSettings({voice:1,ambience:1});let release;
  mixer.load = () => new Promise(resolve => { release = resolve; });
  const work = mixer.playAmbienceEvent({ id: 'hp_voice_069', layer: { type: 'call' },
    position: { x: 8, y: 1.5, z: 8 }, gain: .1, rainGain: 1, rate: 1 });
  mixer.layers.reset();release({duration:2});assert.equal(await work,null);
  assert.equal(mixer.sources.size,0);assert.equal(ctx.nodes.length,0);mixer.dispose();
});

test('A21 harbour recipe covers the playable LM.port even when main supplies a remote visual quay region', async () => {
  const {LM} = await import('../js/mapdata.js');
  const zone=recipes.districts.harbour.zone;assert.deepEqual(zone.center,LM.port);
  assert.equal(ambienceDistrict({region:'street',position:{x:LM.port[0]-80,z:LM.port[1]+120}},recipes),'harbour');
  assert.equal(ambienceDistrict({region:'street',position:{x:LM.port[0]-300,z:LM.port[1]}},recipes),'street');
});

test('A21 retiring decks use the audio clock while a context is suspended, and retain legacy retirement metadata', () => {
  const ctx=new Context();let wall=10,cleaned=0;
  const mixer=new FileAudio(ctx,node(),1,{clock:()=>wall,opusSupported:true});
  mixer.decks=[{retire:3,retireAudio:3,cleanup(){cleaned++;}}];
  ctx.currentTime=1;mixer.updateMusicLoops();assert.equal(cleaned,0);
  ctx.currentTime=3.1;mixer.updateMusicLoops();assert.equal(cleaned,1);
  mixer.decks=[{retire:12,cleanup(){cleaned++;}}];
  mixer.updateMusicLoops();assert.equal(cleaned,1);wall=13;mixer.updateMusicLoops();assert.equal(cleaned,2);
  mixer.dispose();
});

test('A21 environment volume zero keeps vehicle SFX loops on their independent bus', () => {
  const ctx=new Context(),mixer=new FileAudio(ctx,node(),1,{recipes,opusSupported:true});
  const vehicle=ctx.createBufferSource();vehicle.loop=true;vehicle.onended=()=>mixer.sources.delete(vehicle);
  mixer.sources.add(vehicle);mixer.loops.set('sfx-cyclo',vehicle);
  mixer.setSettings({ambience:0,sfx:1});
  assert.ok(mixer.sources.has(vehicle));assert.equal(mixer.loops.get('sfx-cyclo'),vehicle);
  assert.equal(vehicle.endAt,undefined);assert.equal(mixer.buses.sfx.gain.value,1);
  assert.equal(mixer.buses.ambience.gain.value,0);
  mixer.dispose();assert.equal(mixer.sources.size,0);assert.equal(vehicle.endAt,0);
});
test('A21 stopping a playing event fades ~150 ms instead of a hard cut' , async () => {
  const ctx = new Context(), mixer = new FileAudio(ctx, node(), 2, { recipes, opusSupported: true, clock: () => ctx.currentTime });
  mixer.load = async () => ({ duration: 4 });
  const handle = await mixer.playAmbienceEvent({ id: 'hp_voice_069', layer: { type: 'call' },
    position: { x: 8, y: 1.5, z: 8 }, gain: .1, rainGain: 1, rate: 1 });
  ctx.currentTime = 1; handle.stop();
  const source = ctx.nodes[ctx.nodes.length - 1];
  assert.ok(Math.abs(source.endAt - 1.15) < 1e-9); assert.equal(mixer.sources.size, 0); assert.equal(mixer.speaking, null);
  handle.stop(); assert.ok(Math.abs(source.endAt - 1.15) < 1e-9);
  mixer.dispose();
});
