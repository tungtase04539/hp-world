import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mod = await import('../../js/nq/audio/sfx.js').catch(e => {
  if (e?.code === 'ERR_MODULE_NOT_FOUND') return {};
  throw e;
});
const settings = () => ({ master: .8, sfx: .5, muted: false });

class Param {
  constructor(value = 0) { this.value = value; this.calls = []; }
  record(method, value, at) {
    assert.ok(Number.isFinite(value) && Number.isFinite(at));
    this.value = value; this.calls.push({ method, value, at });
  }
  setValueAtTime(value, at) { this.record('set', value, at); }
  linearRampToValueAtTime(value, at) { this.record('linear', value, at); }
  exponentialRampToValueAtTime(value, at) {
    assert.ok(value > 0); this.record('exponential', value, at);
  }
  cancelScheduledValues(at) { this.calls.push({ method: 'cancel', at }); }
}
class FakeNode {
  constructor(context, kind) {
    this.context = context; this.kind = kind; context.nodes.push(this);
    this.connections = []; this.starts = []; this.stops = []; this.disconnected = 0;
    this.frequency = new Param(); this.gain = new Param(1); this.Q = new Param(1);
  }
  connect(node) { this.connections.push(node); return node; }
  disconnect() { this.disconnected++; }
  start(at = this.context.currentTime) { this.starts.push(at); }
  stop(at = this.context.currentTime) { this.stops.push(at); }
}
class FakeAudioContext {
  static instances = [];
  constructor() {
    FakeAudioContext.instances.push(this);
    this.currentTime = 2; this.sampleRate = 8000; this.state = 'suspended';
    this.nodes = []; this.buffers = []; this.destination = {}; this.closed = 0;
  }
  createGain() { return new FakeNode(this, 'gain'); }
  createOscillator() { return new FakeNode(this, 'oscillator'); }
  createBufferSource() { return new FakeNode(this, 'buffer'); }
  createBiquadFilter() { return new FakeNode(this, 'filter'); }
  createBuffer(channels, length, rate) {
    assert.equal(channels, 1);
    const samples = new Float32Array(length);
    const buffer = { duration: length / rate, getChannelData: () => samples };
    this.buffers.push(buffer); return buffer;
  }
  resume() { return Promise.reject(new Error('gesture_required')); }
  close() { this.closed++; return Promise.resolve(); }
  advance(at) {
    this.currentTime = at;
    for (const node of this.nodes) {
      if (!node.ended && node.starts.length && node.stops.length && Math.min(...node.stops) <= at) {
        node.ended = true; node.onended?.();
      }
    }
  }
}
function documentStub() {
  const listeners = new Map();
  return { hidden: false, listeners,
    addEventListener: (name, fn) => listeners.set(name, fn),
    removeEventListener: name => listeners.delete(name),
    emit() { listeners.get('visibilitychange')?.(); } };
}
function timers() {
  let serial = 0, peak = 0;
  const pending = new Map();
  return { pending, get peak() { return peak; },
    schedule(fn, ms) {
      assert.ok(ms > 0 && Number.isFinite(ms));
      const id = ++serial; pending.set(id, { fn, ms });
      peak = Math.max(peak, pending.size); return id;
    },
    cancel(id) { pending.delete(id); },
    tick(context) {
      assert.equal(pending.size, 1);
      const [id, { fn, ms }] = pending.entries().next().value;
      pending.delete(id); context.advance(context.currentTime + ms / 1000); fn();
    } };
}
function make(t, options = {}) {
  assert.equal(typeof mod.createNqSfx, 'function', 'NQ10: createNqSfx missing');
  FakeAudioContext.instances = [];
  const clock = timers(), doc = documentStub();
  const api = mod.createNqSfx({ AudioContext: FakeAudioContext, settings, doc,
    schedule: clock.schedule, cancel: clock.cancel, seed: 1234, ...options });
  t.after(() => api.dispose());
  return { api, clock, doc, context: () => FakeAudioContext.instances.at(-1) };
}
const sources = context => context.nodes.filter(node => node.starts.length);
function peakSources(context) {
  const events = sources(context).flatMap(node => [
    { t: node.starts[0], delta: 1 }, { t: Math.min(...node.stops), delta: -1 },
  ]).sort((a, b) => a.t - b.t || a.delta - b.delta);
  let live = 0, peak = 0;
  for (const event of events) { live += event.delta; peak = Math.max(peak, live); }
  return peak;
}
function routed(context) {
  const outputs = context.nodes.filter(node => node.connections.includes(context.destination));
  assert.equal(outputs.length, 1); assert.equal(outputs[0].kind, 'gain');
  const reaches = (node, seen = new Set()) => {
    if (node === outputs[0]) return true;
    if (seen.has(node)) return false;
    seen.add(node); return node.connections.some(next => reaches(next, seen));
  };
  for (const node of sources(context)) assert.ok(reaches(node), `${node.kind} bypassed output`);
  return outputs[0];
}
function cleaned(context) {
  for (const node of context.nodes) {
    assert.ok(node.disconnected, `${node.kind} left connected`);
    if (node.starts.length) assert.ok(node.stops.length, `${node.kind} left running`);
  }
}

test('NQ10 drum ba_hoi has three accelerating rounds and three final strikes', () => {
  assert.equal(typeof mod.drumSchedule, 'function', 'NQ10: drumSchedule missing');
  const hits = mod.drumSchedule('ba_hoi');
  assert.ok(Object.isFrozen(hits));
  for (const [i, hit] of hits.entries()) {
    assert.ok(Object.isFrozen(hit)); assert.ok(hit.vel > 0 && hit.vel <= 1);
    assert.ok(Number.isFinite(hit.t)); if (i) assert.ok(hit.t > hits[i - 1].t);
  }
  const rolls = hits.slice(0, -3), final = hits.slice(-3), rounds = [[]];
  for (const hit of rolls) {
    const round = rounds.at(-1);
    if (round.length && hit.t - round.at(-1).t >= 1) rounds.push([hit]);
    else round.push(hit);
  }
  assert.equal(rounds.length, 3);
  for (const round of rounds) {
    assert.ok(round.length >= 7);
    const gaps = round.slice(1).map((hit, i) => hit.t - round[i].t);
    assert.ok(gaps[0] >= .45 && gaps[0] <= .55);
    assert.ok(gaps.at(-1) >= .1 && gaps.at(-1) <= .2);
    for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] < gaps[i - 1]);
  }
  assert.ok(final[0].t - rolls.at(-1).t >= 1);
  for (let i = 1; i < 3; i++) assert.ok(final[i].t - final[i - 1].t >= .9 && final[i].t - final[i - 1].t <= 1.2);
  assert.ok(final.at(-1).t <= 25);
});

test('NQ10 march is a bounded 60 BPM beat with four-beat accents', () => {
  const hits = mod.drumSchedule('march', 240);
  assert.equal(hits.length, 240); assert.ok(Object.isFrozen(hits));
  hits.forEach((hit, i) => {
    assert.equal(hit.t, i); assert.ok(Object.isFrozen(hit));
    assert.equal(hit.vel, hits[i % 4].vel);
    if (i % 4) assert.ok(hit.vel < hits[i - i % 4].vel);
  });
  assert.deepEqual(mod.drumSchedule('march', 999), hits);
  assert.equal(mod.drumSchedule('march', 4.2).length, 5);
  for (const seconds of [0, -1, NaN, Infinity]) assert.deepEqual(mod.drumSchedule('march', seconds), []);
  assert.deepEqual(mod.drumSchedule('unknown'), []);
});

test('NQ10 original seeded melody fills sixteen 4/4 bars and exactly sixty seconds', () => {
  const notes = mod.melodyNotes();
  assert.deepEqual(notes, mod.melodyNotes()); assert.notDeepEqual(notes, mod.melodyNotes(4321));
  assert.equal(mod.NQ_BPM, 64); assert.equal(mod.NQ_SCALE.length, 5);
  assert.equal(new Set(mod.NQ_SCALE).size, 5); assert.ok(Object.isFrozen(mod.NQ_SCALE));
  assert.ok(Object.isFrozen(notes)); assert.equal(new Set(notes.map(note => note.bar)).size, 16);
  const tonic = mod.NQ_TONIC;
  for (let bar = 0; bar < 16; bar++) {
    const row = notes.filter(note => note.bar === bar); let beat = 0;
    for (const note of row) {
      assert.ok(Object.isFrozen(note)); assert.equal(note.beat, beat); beat += note.dur;
      assert.ok(note.dur > 0); assert.ok(mod.NQ_SCALE.includes(note.midi % 12));
    }
    assert.equal(beat, 4);
  }
  assert.ok(Math.max(...notes.map(n => n.midi)) - Math.min(...notes.map(n => n.midi)) <= 24);
  assert.equal(notes.at(-1).midi, tonic);
  for (const bar of [3, 7, 11, 15]) {
    const ending = notes.filter(note => note.bar === bar).at(-1);
    assert.ok(ending.dur >= 2); assert.ok([tonic % 12, (tonic + 7) % 12].includes(ending.midi % 12));
  }
  assert.equal(((notes.at(-1).bar * 4 + notes.at(-1).beat + notes.at(-1).dur) * 60 / mod.NQ_BPM), 60);
  const phrase = index => notes.filter(n => n.bar >= index * 4 && n.bar < index * 4 + 4)
    .map(n => ({ ...n, bar: n.bar % 4 }));
  assert.deepEqual(phrase(0).map(n => n.dur), phrase(1).map(n => n.dur));
  assert.notDeepEqual(phrase(0), phrase(1)); assert.notDeepEqual(phrase(0), phrase(2));
});

test('NQ10 phase map is immutable data with ASCII cue identifiers', () => {
  assert.deepEqual(mod.NQ_PHASE_CUES, { gather: 'drum_ba_hoi', flag: 'drum_march', speech: null,
    show: 'melody', flowers: 'applause', confetti: ['confetti_pop', 'bell'] });
  assert.ok(Object.isFrozen(mod.NQ_PHASE_CUES)); assert.ok(Object.isFrozen(mod.NQ_PHASE_CUES.confetti));
  for (const id of Object.values(mod.NQ_PHASE_CUES).flat().filter(Boolean)) assert.match(id, /^[a-z_]+$/);
});

test('NQ10 absent or throwing AudioContext makes every method inert without timers', () => {
  for (const AudioContext of [null, class { constructor() { throw new Error('unavailable'); } }]) {
    let scheduled = 0;
    const api = mod.createNqSfx({ AudioContext, settings, schedule: () => scheduled++ });
    assert.equal(api.play('bell'), false); assert.equal(api.startMelody({ loop: true }), false);
    assert.equal(api.active(), false); assert.equal(api.stopMelody(), false);
    assert.equal(api.stopAll(), false); assert.equal(api.dispose(), false); assert.equal(api.dispose(), false);
    assert.equal(api.play('bell'), false); assert.equal(scheduled, 0);
  }
});

test('NQ10 factory is lazy and muted, zero-volume or hidden calls create zero nodes', t => {
  for (const patch of [{ muted: true }, { master: 0 }, { sfx: 0 }, { master: NaN }, {}]) {
    const state = make(t, { settings: () => ({ ...settings(), ...patch }) });
    if (!Object.keys(patch).length) state.doc.hidden = true;
    assert.equal(FakeAudioContext.instances.length, 0);
    assert.equal(state.api.play('bell'), false); assert.equal(state.api.startMelody(), false);
    assert.equal(FakeAudioContext.instances.length, 0); assert.equal(state.clock.pending.size, 0);
  }
});

test('NQ10 invalid and empty cues remain lazy', t => {
  const { api, clock } = make(t);
  assert.equal(api.play('unknown'), false);
  assert.equal(api.play('drum_march', { seconds: 0 }), false);
  assert.equal(api.play('applause', { seconds: 0 }), false);
  assert.equal(FakeAudioContext.instances.length, 0); assert.equal(clock.pending.size, 0);
});

test('NQ10 drums use one sine membrane and one low-passed noise attack stream', t => {
  for (const cue of ['drum_ba_hoi', 'drum_march']) {
    const { api, context } = make(t); assert.equal(api.play(cue, { seconds: 240 }), true);
    const ctx = context(), tones = ctx.nodes.filter(n => n.kind === 'oscillator');
    assert.equal(tones.length, 1); assert.equal(tones[0].type, 'sine');
    const pitches = tones[0].frequency.calls.filter(call => call.method === 'set');
    assert.ok(pitches.length >= 24); assert.ok(pitches.every(call => call.value >= 70 && call.value <= 110));
    assert.ok(tones[0].frequency.calls.some(call => call.method === 'exponential' && call.value < 70));
    assert.equal(ctx.nodes.filter(n => n.kind === 'buffer').length, 1);
    assert.equal(ctx.nodes.find(n => n.kind === 'filter').type, 'lowpass');
    assert.ok(peakSources(ctx) <= 2); routed(ctx); api.dispose(); cleaned(ctx);
  }
});

test('NQ10 bell has four inharmonic exponentially decaying partials below four seconds', t => {
  const { api, context } = make(t); assert.equal(api.play('bell'), true);
  const ctx = context(), tones = sources(ctx), base = tones[0].frequency.calls[0].value;
  assert.equal(tones.length, 4);
  tones.forEach((node, i) => {
    assert.equal(node.kind, 'oscillator'); assert.equal(node.type, 'sine');
    assert.ok(Math.abs(node.frequency.calls[0].value / base - [1, 2.76, 5.4, 8.93][i]) < .001);
    assert.ok(node.stops[0] - node.starts[0] <= 4);
    assert.ok(node.connections[0].gain.calls.some(call => call.method === 'exponential'));
  });
  assert.equal(routed(ctx).gain.calls.at(-1).value, .4);
  api.dispose(); cleaned(ctx);
});

test('NQ10 applause reuses seeded noise with many band-passed clap bursts and an eight-second cap', t => {
  const { api, context } = make(t); assert.equal(api.play('applause', { seconds: 99 }), true);
  const ctx = context(), clap = sources(ctx)[0];
  assert.equal(sources(ctx).length, 1); assert.equal(clap.kind, 'buffer');
  assert.equal(clap.stops[0] - clap.starts[0], 8);
  const filter = clap.connections[0]; assert.equal(filter.type, 'bandpass');
  assert.ok(filter.connections[0].gain.calls.filter(call => call.method === 'linear').length >= 40);
  assert.equal(api.play('confetti_pop'), true); assert.equal(api.play('drum_ba_hoi'), true);
  assert.equal(ctx.buffers.length, 1);
  assert.ok(ctx.nodes.filter(n => n.kind === 'buffer').every(n => n.buffer === clap.buffer));
  routed(ctx); api.dispose(); cleaned(ctx);
});

test('NQ10 confetti is a sub-eighty-millisecond noise burst and downward chirp', t => {
  const { api, context } = make(t); assert.equal(api.play('confetti_pop'), true);
  const ctx = context(), nodes = sources(ctx); assert.equal(nodes.length, 2);
  assert.ok(nodes.every(n => n.stops[0] - n.starts[0] <= .080001));
  const chirp = nodes.find(n => n.kind === 'oscillator'), pitch = chirp.frequency.calls;
  assert.ok(pitch.find(call => call.method === 'exponential').value < pitch[0].value);
  routed(ctx); api.dispose(); cleaned(ctx);
});

test('NQ10 the shared noise is deterministic per instance and changes with its seed', t => {
  const noise = seed => {
    const state = make(t, { seed }); state.api.play('applause');
    const ctx = state.context(); const samples = Array.from(ctx.buffers[0].getChannelData(0));
    state.api.dispose(); return samples;
  };
  assert.deepEqual(noise(17), noise(17)); assert.notDeepEqual(noise(17), noise(18));
});

test('NQ10 overlapping cues never reserve more than twenty-four started sources', t => {
  const { api, context } = make(t);
  for (let i = 0; i < 60; i++) api.play('bell');
  const ctx = context(); assert.equal(sources(ctx).length, 24);
  assert.ok(api.active() <= 24); assert.ok(peakSources(ctx) <= 24);
  const count = ctx.nodes.length; assert.equal(api.play('confetti_pop'), false);
  assert.equal(ctx.nodes.length, count);
  ctx.advance(ctx.currentTime + 4); assert.equal(api.active(), 0);
  assert.equal(api.play('bell'), true); routed(ctx); api.dispose(); cleaned(ctx);
});

test('NQ10 melody schedules only one bar ahead with two-oscillator ADSR voices and one timer', t => {
  const { api, context, clock } = make(t);
  assert.equal(api.startMelody({ loop: true }), true);
  const ctx = context(), start = Math.min(...sources(ctx).map(n => n.starts[0]));
  assert.equal(sources(ctx).length, mod.melodyNotes(1234).filter(n => n.bar < 2).length * 2);
  assert.ok(sources(ctx).every(n => n.starts[0] < start + 8 * 60 / mod.NQ_BPM));
  const triangle = sources(ctx).find(n => n.type === 'triangle');
  const octave = sources(ctx).find(n => n.type === 'sine' && n.starts[0] === triangle.starts[0]);
  assert.equal(octave.frequency.calls[0].value, triangle.frequency.calls[0].value * 2);
  assert.ok(triangle.connections[0].gain.calls.filter(call => call.method === 'linear').length >= 3);
  assert.ok(Math.max(...octave.connections[0].gain.calls.map(c => c.value ?? 0)) <
    Math.max(...triangle.connections[0].gain.calls.map(c => c.value ?? 0)));
  for (let i = 0; i < 36; i++) {
    assert.equal(clock.pending.size, 1); assert.ok(api.active() <= 24);
    if (i % 4 === 0) api.play('bell');
    clock.tick(ctx);
    assert.ok(sources(ctx).filter(n => !n.ended).every(n => n.starts[0] < ctx.currentTime + 8 * 60 / mod.NQ_BPM + .001));
  }
  assert.equal(clock.peak, 1); assert.ok(peakSources(ctx) <= 24);
  api.stopMelody(); assert.equal(clock.pending.size, 0);
  ctx.advance(ctx.currentTime + 4); assert.equal(api.active(), 0);
  const output = routed(ctx);
  for (const node of ctx.nodes.filter(n => n !== output)) assert.ok(node.disconnected);
  api.dispose(); cleaned(ctx);
});

test('NQ10 non-loop melody ends at sixty seconds and repeated start replaces the sole timer', t => {
  const { api, context, clock } = make(t);
  assert.equal(api.play('melody', { loop: false }), true);
  const ctx = context(), start = Math.min(...sources(ctx).map(n => n.starts[0]));
  let ticks = 0;
  while (clock.pending.size && ticks++ < 20) clock.tick(ctx);
  assert.ok(ticks <= 17); assert.ok(Math.abs(ctx.currentTime - start - 60) < .001);
  assert.equal(clock.pending.size, 0); assert.equal(api.active(), 0);
  const played = sources(ctx).filter(n => n.type === 'triangle');
  const expected = mod.melodyNotes(1234);
  assert.equal(played.length, expected.length);
  played.forEach((node, i) => {
    const note = expected[i];
    assert.ok(Math.abs(node.starts[0] - start - (note.bar * 4 + note.beat) * 60 / mod.NQ_BPM) < .000001);
    assert.ok(Math.abs(node.frequency.calls[0].value - 440 * 2 ** ((note.midi - 69) / 12)) < .000001);
  });
  api.startMelody({ loop: true }); api.startMelody({ loop: true });
  assert.equal(clock.pending.size, 1); assert.equal(clock.peak, 1);
  api.stopAll(); assert.equal(clock.pending.size, 0); assert.equal(api.active(), 0);
  api.dispose(); cleaned(ctx);
});

test('NQ10 a late melody timer skips expired bars and stopMelody preserves other cues', t => {
  const { api, context, clock } = make(t);
  api.startMelody({ loop: true }); const ctx = context();
  ctx.advance(ctx.currentTime + 43);
  clock.tick(ctx);
  assert.equal(clock.pending.size, 1); assert.ok(api.active() <= 24);
  assert.ok(sources(ctx).filter(n => !n.ended).every(n => n.starts[0] >= ctx.currentTime));
  assert.equal(api.play('bell'), true);
  const bells = sources(ctx).filter(n => n.type === 'sine' && n.frequency.calls[0].value === 530);
  assert.equal(bells.length, 1); api.stopMelody();
  assert.equal(clock.pending.size, 0); assert.equal(api.active(), 4);
  assert.equal(bells[0].disconnected, 0); assert.equal(routed(ctx).gain.calls.at(-1).value, .4);
  api.stopAll(); assert.equal(api.active(), 0); api.dispose(); cleaned(ctx);
});

test('NQ10 hidden or newly muted playback stops existing voices and the rolling timer', t => {
  let muted = false;
  const { api, context, clock, doc } = make(t, { settings: () => ({ ...settings(), muted }) });
  api.startMelody({ loop: true }); api.play('bell');
  doc.hidden = true; doc.emit();
  assert.equal(clock.pending.size, 0); assert.equal(api.active(), 0);
  doc.hidden = false; api.startMelody({ loop: true }); muted = true;
  assert.equal(api.play('bell'), false); assert.equal(api.active(), 0); assert.equal(clock.pending.size, 0);
  api.dispose(); cleaned(context()); assert.equal(doc.listeners.size, 0);
});

test('NQ10 disposal closes only its own context, cleans every node and makes later calls inert', async t => {
  const one = make(t); one.api.startMelody({ loop: true }); const first = one.context();
  const two = make(t); two.api.play('bell'); const second = two.context();
  await Promise.resolve();
  assert.notEqual(first, second); one.api.dispose();
  assert.equal(first.closed, 1); assert.equal(second.closed, 0); cleaned(first);
  assert.equal(one.clock.pending.size, 0); const count = first.nodes.length;
  one.api.dispose(); assert.equal(first.closed, 1);
  for (const result of [one.api.play('bell'), one.api.startMelody(), one.api.stopMelody(), one.api.stopAll(), one.api.active()]) assert.equal(result, false);
  assert.equal(first.nodes.length, count); two.api.dispose(); cleaned(second);
});

test('NQ10 source is procedural, ASCII-only, and has no recordings, external audio or host randomness', () => {
  const source = readFileSync(new URL('../../js/nq/audio/sfx.js', import.meta.url), 'utf8');
  assert.match(source.slice(0, 300), /procedural/i);
  assert.match(source.slice(0, 300), /original rules-based melody/i);
  assert.match(source.slice(0, 300), /no recordings/i); assert.match(source.slice(0, 300), /no anthem/i);
  assert.doesNotMatch(source, /\bfetch\b|\bXMLHttpRequest\b|\bnew\s+Audio\s*\(|\bdecodeAudioData\b|\.(?:mp3|ogg|wav|m4a|opus|flac)\b|audio_files\.js|Math\.random|Date\.now/);
  assert.doesNotMatch(source, /[À-ỹ]/u);
});
