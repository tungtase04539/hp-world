// Procedural audio; original rules-based melody, no recordings, no anthem.
// All pitches, rhythms and noise are generated here; no borrowed song material.
import { audioSettings } from '../../audio.js';

export const NQ_BPM = 64;
export const NQ_TONIC = 60;
export const NQ_SCALE = Object.freeze([0, 2, 4, 7, 9]);
export const NQ_PHASE_CUES = Object.freeze({
  gather: 'drum_ba_hoi', flag: 'drum_march', speech: null,
  show: 'melody', flowers: 'applause',
  confetti: Object.freeze(['confetti_pop', 'bell']),
});

const DEFAULT_SEED = 0x4e513130;
const BEAT = 60 / NQ_BPM, BAR = BEAT * 4, LENGTH = BAR * 16;
const MAX_SOURCES = 24;
const freezeRows = rows => Object.freeze(rows.map(row => Object.freeze(row)));
const bounded = (value, max) => Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : 0;
function prng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
const pitch = degree => NQ_TONIC + Math.floor(degree / 5) * 12 + NQ_SCALE[degree % 5];

// Bar/beat/dur use zero-based bars and quarter-note beats. The seeded walk
// makes an eight-degree motif, then chooses a rhythm per bar. A uses the motif;
// A' raises one interior note; B mirrors it into the upper register; A'' narrows
// it to the lower octave. Each fourth bar has a two-beat tonic/fifth cadence.
// This is a generative phrase rule, never a transcription or stored tune table.
export function melodyNotes(seed = DEFAULT_SEED) {
  const random = prng(seed);
  let degree = 2;
  const motif = Array.from({ length: 8 }, () => {
    degree = Math.max(0, Math.min(7, degree + Math.floor(random() * 3) - 1));
    return degree;
  });
  const rhythms = Array.from({ length: 4 }, () => {
    const choice = Math.floor(random() * 3);
    return choice === 0 ? [1, 1, 2] : choice === 1 ? [2, 1, 1] : [2, 2];
  });
  const notes = [];
  for (let phrase = 0; phrase < 4; phrase++) {
    for (let bar = 0; bar < 4; bar++) {
      const rhythm = bar === 3 ? [1, 1, 2] : rhythms[phrase === 2 ? 3 - bar : bar];
      let beat = 0;
      for (let i = 0; i < rhythm.length; i++) {
        let step = motif[(bar * 2 + i) % motif.length];
        if (phrase === 1 && bar === 2 && i === 0) step++;
        if (phrase === 2) step = 9 - step;
        if (phrase === 3) step = Math.min(4, step);
        if (bar === 0 && i === 0 && phrase !== 2) step = 0;
        if (bar === 3 && i === rhythm.length - 1) step = [0, 3, 8, 0][phrase];
        notes.push({ bar: phrase * 4 + bar, beat, dur: rhythm[i], midi: pitch(step) });
        beat += rhythm[i];
      }
    }
  }
  return freezeRows(notes);
}

export function drumSchedule(kind, seconds = 60) {
  const hits = [];
  if (kind === 'ba_hoi') {
    let t = 0;
    for (let round = 0; round < 3; round++) {
      for (let hit = 0; hit < 10; hit++) {
        hits.push({ t: Math.round(t * 1e6) / 1e6, vel: .48 + hit * .045 });
        if (hit < 9) t += .5 - hit * .045;
      }
      t += 1.35;
    }
    for (let hit = 0; hit < 3; hit++) hits.push({ t: Math.round((t + hit * 1.05) * 1e6) / 1e6, vel: 1 });
  } else if (kind === 'march') {
    const duration = bounded(seconds, 240);
    for (let t = 0; t < duration; t++) hits.push({ t, vel: t % 4 === 0 ? .9 : .55 });
  }
  return freezeRows(hits);
}

// Each instance owns only the context it constructs. One output gain controls
// every voice. Source reservations include future starts, a conservative cap.
// Drum/clap envelopes reuse continuous sources instead of allocating per hit.
export function createNqSfx({
  AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext,
  settings = audioSettings, doc = globalThis.document,
  schedule = setTimeout, cancel = clearTimeout, seed = DEFAULT_SEED,
} = {}) {
  const random = prng(seed), noiseRandom = prng(seed ^ 0x4e4f4953);
  const groups = new Set(), nodes = new Set();
  let context = null, output = null, noiseBuffer = null;
  let unavailable = typeof AudioContext !== 'function', dead = false;
  let timer = null, melody = null, listening = false, lastHit = null;

  function volume() {
    if (dead || unavailable || doc?.hidden) return 0;
    try {
      const value = settings();
      return value.muted ? 0 : Math.max(0, Number.isFinite(value.master) ? value.master : 0)
        * Math.max(0, Number.isFinite(value.sfx) ? value.sfx : 0);
    } catch { return 0; }
  }
  function node(method, group) {
    const result = context[method]();
    nodes.add(result); group?.nodes.push(result); return result;
  }
  function release(group, stop = false) {
    if (!groups.delete(group)) return;
    for (const source of group.sources) {
      source.node.onended = null;
      if (stop) { try { source.node.stop(context.currentTime); } catch {} }
    }
    for (const created of group.nodes) { created.disconnect(); nodes.delete(created); }
  }
  function prune() {
    if (context) for (const group of groups) if (group.end <= context.currentTime) release(group);
  }
  function count() {
    prune(); let total = 0;
    for (const group of groups) total += group.sources.length;
    return total;
  }
  function room(size) { return count() + size <= MAX_SOURCES; }
  function newGroup(kind) {
    const group = { kind, nodes: [], sources: [], end: 0 };
    groups.add(group); return group;
  }
  function start(group, source, at, end) {
    const record = { node: source, ended: false };
    group.sources.push(record); group.end = Math.max(group.end, end);
    source.onended = () => {
      record.ended = true;
      if (group.sources.every(item => item.ended)) release(group);
    };
    source.start(at); source.stop(end);
  }
  function visibility() { if (doc?.hidden) stopAll(); }
  function settingsChanged() {
    const level = volume();
    if (!level) stopAll();
    else output?.gain.setValueAtTime(level, context.currentTime);
  }
  function ensure(level) {
    if (dead || unavailable || !level) return false;
    if (!context) {
      try {
        context = new AudioContext();
        output = node('createGain'); output.connect(context.destination);
      } catch {
        for (const created of nodes) created.disconnect();
        nodes.clear();
        try { context?.close()?.catch(() => {}); } catch {}
        context = null; output = null; unavailable = true; return false;
      }
      doc?.addEventListener?.('visibilitychange', visibility);
      globalThis.addEventListener?.('hp-audio-settings', settingsChanged);
      listening = true;
    }
    if (context.state !== 'running') {
      try { context.resume()?.catch(() => {}); } catch {}
    }
    output.gain.setValueAtTime(level, context.currentTime);
    return true;
  }
  function audible() {
    const level = volume();
    if (!level) { if (!dead) stopAll(); return false; }
    return ensure(level);
  }
  function sharedNoise() {
    if (!noiseBuffer) {
      const length = Math.ceil(context.sampleRate);
      noiseBuffer = context.createBuffer(1, length, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = noiseRandom() * 2 - 1;
    }
    return noiseBuffer;
  }
  // Opening the instrument is the user gesture. Allocate its context/noise
  // during the menu, so the first scored input has the same latency as later hits.
  function prepareDrum() {
    if (!audible()) return false;
    sharedNoise();return true;
  }
  function tone(group, frequency, type) {
    const source = node('createOscillator', group), gain = node('createGain', group);
    source.type = type; source.frequency.setValueAtTime(frequency, context.currentTime);
    source.connect(gain); gain.connect(output);
    return { source, gain: gain.gain };
  }
  function noise(group, type, frequency) {
    const source = node('createBufferSource', group), filter = node('createBiquadFilter', group);
    const gain = node('createGain', group);
    source.buffer = sharedNoise(); source.loop = true;
    filter.type = type; filter.frequency.setValueAtTime(frequency, context.currentTime);
    filter.Q.setValueAtTime(.7, context.currentTime);
    source.connect(filter); filter.connect(gain); gain.connect(output);
    return { source, gain: gain.gain };
  }
  function burst(param, at, length, peak, attack = .004) {
    param.setValueAtTime(0, at);
    param.linearRampToValueAtTime(peak, at + Math.min(attack, length / 4));
    param.exponentialRampToValueAtTime(.00001, at + length * .95);
    param.setValueAtTime(0, at + length);
  }
  function drums(hits) {
    if (!room(2)) return false;
    const group = newGroup('drum'), at = context.currentTime;
    const membrane = tone(group, 90, 'sine'), attack = noise(group, 'lowpass', 1200);
    // Silence both streams until their first hit; each hit's envelope finishes
    // before the next strike so all automation is ordered on the audio clock.
    membrane.gain.setValueAtTime(0, at); attack.gain.setValueAtTime(0, at);
    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i], when = at + hit.t;
      const duration = Math.min(.26, i + 1 < hits.length ? (hits[i + 1].t - hit.t) * .9 : .26);
      membrane.source.frequency.setValueAtTime(70 + random() * 40, when);
      membrane.source.frequency.exponentialRampToValueAtTime(48, when + .055);
      burst(membrane.gain, when, duration, .24 * hit.vel);
      burst(attack.gain, when, .028, .09 * hit.vel, .002);
    }
    const end = at + hits.at(-1).t + .26;
    start(group, membrane.source, at, end); start(group, attack.source, at, end);
    return true;
  }
  function bell() {
    if (!room(4)) return false;
    const group = newGroup('bell'), at = context.currentTime;
    for (const [i, ratio] of [1, 2.76, 5.4, 8.93].entries()) {
      const voice = tone(group, 530 * ratio, 'sine'), duration = 3.6 - i * .65;
      burst(voice.gain, at, duration, .13 / (1 + i) ** 1.4, .003);
      start(group, voice.source, at, at + duration);
    }
    return true;
  }
  function applause(seconds) {
    if (!room(1)) return false;
    const group = newGroup('applause'), at = context.currentTime;
    const voice = noise(group, 'bandpass', 1800), claps = Math.ceil(seconds * 9);
    voice.gain.setValueAtTime(0, at);
    for (let i = 0; i < claps; i++) {
      const offset = (i + .15 + random() * .35) * seconds / claps;
      burst(voice.gain, at + offset, Math.min(.055, seconds / claps * .45), .10 + random() * .12);
    }
    start(group, voice.source, at, at + seconds); return true;
  }
  function confetti() {
    if (!room(2)) return false;
    const group = newGroup('confetti'), at = context.currentTime;
    const paper = noise(group, 'highpass', 1600), chirp = tone(group, 1100, 'sine');
    burst(paper.gain, at, .065, .16, .002); burst(chirp.gain, at, .075, .045, .002);
    chirp.source.frequency.exponentialRampToValueAtTime(230, at + .07);
    start(group, paper.source, at, at + .065); start(group, chirp.source, at, at + .075);
    return true;
  }
  // The local instrument reserves at most nine simultaneous sources. Future
  // OfflineAudioContext notes use the same path and retain their scheduled tails.
  function drumHit(kind,{vel=1,when}={}) {
    const at=Math.max(context.currentTime,Number.isFinite(when)?when:context.currentTime),size=kind==='drum_tung'?3:1;
    const activeHits=()=>[...groups].filter(g=>g.kind==='drum-hit'&&g.at<=at&&g.end>at);
    const other=[...groups].filter(g=>g.kind!=='drum-hit').reduce((n,g)=>n+g.sources.length,0);
    const live=()=>activeHits().reduce((n,g)=>n+g.sources.length,0);
    while(live()+size>9||live()+other+size>MAX_SOURCES){
      const oldest=activeHits()[0];if(!oldest)return false;
      for(const source of oldest.sources){try{source.node.stop(at);}catch{}}
      oldest.end=at;if(at<=context.currentTime)release(oldest);
    }
    const group=newGroup('drum-hit');group.at=at;
    const velocity=Math.max(0,Math.min(1,Number.isFinite(vel)?vel:1));
    if(kind==='drum_tung'){
      const fundamental=tone(group,92,'sine'),partial=tone(group,92*1.59,'sine'),attack=noise(group,'lowpass',2200);
      fundamental.source.frequency.setValueAtTime(92,at);fundamental.source.frequency.exponentialRampToValueAtTime(60,at+.12);
      partial.source.frequency.setValueAtTime(92*1.59,at);partial.source.frequency.exponentialRampToValueAtTime(60*1.59,at+.12);
      for(const [voice,peak,tau,duration]of [[fundamental,.50,.35,.85],[partial,.158,.18,.62],[attack,.10,.006,.025]]){
        voice.gain.setValueAtTime(0,at);voice.gain.linearRampToValueAtTime(peak*velocity,at+.002);
        voice.gain.exponentialRampToValueAtTime(Math.max(.00001,peak*velocity*Math.exp(-(duration-.012)/tau)),at+duration-.01);
        voice.gain.linearRampToValueAtTime(0,at+duration);start(group,voice.source,at,at+duration);
      }
    }else{
      // One procedural buffer: resonant 2.6 kHz noise, wood and a faint thump.
      const length=Math.ceil(context.sampleRate*.08),buffer=context.createBuffer(1,length,context.sampleRate),data=buffer.getChannelData(0);
      const omega=2*Math.PI*2600/context.sampleRate,r=Math.exp(-Math.PI*1500/context.sampleRate);let x1=0,x2=0;
      for(let i=0;i<length;i++){
        const t=i/context.sampleRate,white=noiseRandom()*2-1,filtered=(1-r)*white+2*r*Math.cos(omega)*x1-r*r*x2;x2=x1;x1=filtered;
        const click=t<.02?filtered*Math.exp(-t/.004)*.55:0;
        data[i]=velocity*(click+Math.sin(2*Math.PI*1150*t)*Math.exp(-t/.010)*.30+Math.sin(2*Math.PI*110*t)*Math.exp(-t/.018)*.038)*Math.min(1,i/20)*Math.min(1,(length-i)/32);
      }
      const source=node('createBufferSource',group);source.buffer=buffer;source.connect(output);start(group,source,at,at+.08);
    }
    lastHit=Object.freeze({kind,currentTime:context.currentTime,when:at,sources:size,requestedAt:globalThis.performance?.now?.()??null});return true;
  }
  function noteVoice(note, at, end) {
    if (!room(2)) return;
    const group = newGroup('melody'), frequency = 440 * 2 ** ((note.midi - 69) / 12);
    for (const [type, octave, peak] of [['triangle', 1, .075], ['sine', 2, .015]]) {
      const voice = tone(group, frequency * octave, type), length = end - at;
      const attack = Math.min(.03, length * .1), decay = Math.min(.11, length * .2);
      const release = Math.min(.16, length * .25);
      voice.gain.setValueAtTime(0, at);
      voice.gain.linearRampToValueAtTime(peak, at + attack);
      voice.gain.linearRampToValueAtTime(peak * .6, at + attack + decay);
      voice.gain.setValueAtTime(peak * .6, end - release);
      voice.gain.linearRampToValueAtTime(0, end);
      start(group, voice.source, at, end);
    }
  }
  function fill(state) {
    if (dead || melody !== state) return;
    const level = volume();
    if (!level) { stopAll(); return; }
    const now = context.currentTime, elapsed = now - state.origin;
    if (!state.loop && elapsed >= LENGTH - .000001) { stopMelody(); return; }
    prune(); output.gain.setValueAtTime(level, now);
    const currentBar = Math.max(0, Math.floor(elapsed / BAR));
    state.next = Math.max(state.next, currentBar);
    const last = state.loop ? currentBar + 1 : Math.min(15, currentBar + 1);
    while (state.next <= last) {
      const bar = state.next++;
      for (const note of state.notes.filter(item => item.bar === bar % 16)) {
        const nominal = state.origin + bar * BAR + note.beat * BEAT;
        const end = nominal + note.dur * BEAT, at = Math.max(nominal, now + .005);
        if (end > at) noteVoice(note, at, end);
      }
    }
    const boundary = state.origin + (currentBar + 1) * BAR;
    const next = state.loop ? boundary : Math.min(boundary, state.origin + LENGTH);
    timer = schedule(() => { timer = null; fill(state); }, Math.max(1, (next - now) * 1000));
  }
  function startMelody({ loop = false } = {}) {
    if (!audible()) return false;
    stopMelody();
    const notes = melodyNotes(seed);
    if (!room(notes.filter(note => note.bar < 2).length * 2)) return false;
    melody = { origin: context.currentTime + .02, next: 0, loop: !!loop, notes };
    fill(melody); return true;
  }
  function stopMelody() {
    if (dead || unavailable) return false;
    let stopped = !!melody; melody = null;
    if (timer !== null) { cancel(timer); timer = null; }
    for (const group of groups) if (group.kind === 'melody') { release(group, true); stopped = true; }
    return stopped;
  }
  function stopAll() {
    if (dead || unavailable) return false;
    stopMelody();
    for (const group of groups) release(group, true);
    if (output) {
      output.gain.cancelScheduledValues(context.currentTime);
      output.gain.setValueAtTime(0, context.currentTime);
    }
    return !!context;
  }
  function play(cueId, opts = {}) {
    if (dead || unavailable) return false;
    if (cueId === 'melody') return startMelody(opts);
    if (cueId === 'drum_tung' || cueId === 'drum_cac') return audible() ? drumHit(cueId,opts) : false;
    let hits, seconds;
    if (cueId === 'drum_ba_hoi') hits = drumSchedule('ba_hoi');
    else if (cueId === 'drum_march') hits = drumSchedule('march', opts.seconds ?? 60);
    else if (cueId === 'applause') seconds = bounded(opts.seconds ?? 3, 8);
    else if (cueId !== 'bell' && cueId !== 'confetti_pop') return false;
    if (hits?.length === 0 || seconds === 0 || !audible()) return false;
    if (hits) return drums(hits);
    if (cueId === 'bell') return bell();
    if (cueId === 'applause') return applause(seconds);
    return confetti();
  }
  function active() { return dead || unavailable || !context ? false : count(); }
  function dispose() {
    if (dead) return false;
    stopAll(); dead = true;
    if (listening) {
      doc?.removeEventListener?.('visibilitychange', visibility);
      globalThis.removeEventListener?.('hp-audio-settings', settingsChanged);
      listening = false;
    }
    for (const created of nodes) created.disconnect();
    nodes.clear(); output = null; noiseBuffer = null;
    const owned = context; context = null;
    try { owned?.close()?.catch(() => {}); } catch {}
    return !!owned;
  }
  return { play, startMelody, stopMelody, stopAll, active, dispose, prepareDrum, lastDrumHit:()=>lastHit };
}
