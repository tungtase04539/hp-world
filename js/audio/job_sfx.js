import * as defaultAudio from '../audio.js';
import {catalog as defaultCatalog} from '../audio_catalog.js';

export const JOB_SFX_VERSION = 'job-sfx/1';
export const JOB_SFX_ALIASES = Object.freeze({'sfx-shutter-existing': 'job.photo.shutter'});

// Original oscillator/noise scores. Durations are seconds; no recorded PCM.
function tone(frequency, duration, amplitude, delay = 0, to = frequency, type = 'sine', lowpass) {
  return Object.freeze({kind: 'tone', frequency, duration, amplitude, delay, to, type, lowpass});
}
function noise(duration, amplitude, frequency, filter = 'bandpass', q = 1, delay = 0) {
  return Object.freeze({kind: 'noise', duration, amplitude, frequency, filter, q, delay});
}
function recipe(...voices) { return Object.freeze({voices: Object.freeze(voices)}); }

export const JOB_SFX_RECIPES = Object.freeze({
  'sfx-crane-motor-loop': recipe(tone(58, 1.6, .06, 0, 58, 'sawtooth', 420), noise(1.6, .04, 320, 'lowpass')),
  'sfx-crane-trolley-loop': recipe(tone(146, 1.3, .035, 0, 146, 'triangle'), noise(1.3, .055, 720)),
  'sfx-ladder-rung': recipe(tone(740, .09, .16, 0, 680), tone(1480, .05, .06)),
  'sfx-telegraph-bell': recipe(tone(1180, .65, .13), tone(1777, .45, .08), tone(2490, .25, .025)),
  'sfx-radio-squelch': recipe(noise(.23, .18, 1700, 'bandpass', .7), noise(.06, .1, 2500, 'highpass', 1, .2)),
  'sfx-sack-drop': recipe(noise(.15, .2, 260, 'lowpass'), tone(84, .2, .23, 0, 38)),
  'sfx-weld-arc-loop': recipe(noise(1.1, .1, 950, 'highpass'), tone(96, 1.1, .018, 0, 96, 'sawtooth', 600)),
  'sfx-grinder-loop': recipe(tone(180, 1.6, .045, 0, 180, 'sawtooth', 1600), noise(1.6, .08, 2900, 'bandpass', 1.8)),
  'sfx-wire-brush': recipe(noise(.26, .11, 1400, 'highpass'), noise(.13, .07, 2300, 'bandpass', 1, .17)),
  'sfx-bag-rustle': recipe(noise(.12, .16, 900, 'highpass'), noise(.18, .12, 1700, 'bandpass', 1, .08)),
  'sfx-scale-clank': recipe(tone(670, .24, .18), tone(1125, .16, .09), noise(.025, .13, 1500, 'highpass')),
  // A quiet, nonverbal filtered texture, without synthesized speech or voices.
  'sfx-market-crowd-loop': recipe(noise(2, .03, 390, 'bandpass', .8), noise(2.7, .018, 880, 'bandpass', 1.2)),
  'sfx-engine-start-good': recipe(tone(45, .55, .18, 0, 96, 'sawtooth', 480), tone(55, .65, .1, 0, 110), noise(.2, .08, 220, 'lowpass')),
  'sfx-engine-start-bad': recipe(tone(66, .2, .17, 0, 35, 'triangle'), tone(56, .21, .13, .23, 28, 'triangle'), noise(.48, .11, 280, 'lowpass')),
  'sfx-air-compressor': recipe(noise(.75, .11, 650, 'bandpass', .8), tone(82, .72, .035, 0, 92, 'triangle')),
  'sfx-tyre-bubbles': recipe(tone(240, .07, .09, 0, 520), tone(310, .06, .07, .09, 660), tone(220, .08, .1, .19, 490), tone(380, .05, .06, .3, 800)),
  'sfx-bolt-click': recipe(tone(360, .035, .07, 0, 180, 'square'), noise(.025, .15, 1900, 'bandpass', 2)),
  'sfx-mg-perfect': recipe(tone(660, .13, .1, 0, 660, 'triangle'), tone(990, .2, .1, .075)),
  'sfx-mg-good': recipe(tone(554, .16, .12, 0, 554, 'triangle'), tone(740, .18, .07, .06)),
  'sfx-mg-miss': recipe(tone(240, .17, .13, 0, 150), noise(.04, .04, 600, 'lowpass')),
  'sfx-mg-oops': recipe(tone(190, .22, .12, 0, 95, 'triangle')),
  'sfx-mg-streak': recipe(tone(523, .14, .1), tone(784, .14, .09, .085), tone(1046, .22, .08, .17)),
  'sfx-mg-step': recipe(tone(640, .09, .11, 0, 760), tone(960, .12, .045, .04, 960, 'triangle')),
  'sfx-mg-stamp': recipe(noise(.06, .1, 300, 'lowpass'), tone(160, .18, .16, 0, 70), tone(784, .24, .065, .08)),
});

// This module owns one lazy context and a separate deterministic noise stream.
// Importing it only declares data/functions; it never advances that stream.
let sharedContext = null;
let noiseSeed = 0x4a4f4253;
function nextNoise() {
  noiseSeed = (Math.imul(noiseSeed, 1664525) + 1013904223) >>> 0;
  return noiseSeed / 2147483648 - 1;
}

export function createJobSfx({audio = defaultAudio, AudioContext, catalog = defaultCatalog} = {}) {
  const entries = Array.isArray(catalog?.entries) ? catalog.entries : [];
  const events = new Map(entries.filter(entry => entry.kind === 'sfx').map(entry => [entry.id, entry.event]));
  const loops = new Map(), shots = new Set();
  const counts = {unknown: 0, routed: 0, synthesized: 0, dropped: 0};

  function context() {
    try {
      if (!sharedContext) {
        const Constructor = AudioContext ?? globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!Constructor) return null;
        sharedContext = new Constructor();
      }
      sharedContext.resume?.()?.catch?.(() => {});
      return sharedContext;
    } catch { return null; }
  }
  function detach(voice) {
    voice.done = true;
    if (loops.get(voice.id) === voice) loops.delete(voice.id);
    shots.delete(voice);
  }
  function stopVoice(voice) {
    if (voice.done) return;
    detach(voice);
    // A short release keeps stopped loops from clicking; onended disconnects each chain.
    const now = voice.ctx.currentTime;
    for (const gain of voice.gains) {
      try {
        gain.gain.cancelScheduledValues?.(now);
        gain.gain.setValueAtTime(Math.max(.0001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(.0001, now + .04);
      } catch {}
    }
    for (const source of voice.sources) {
      try { source.stop(now + .05); } catch {
        try { source.onended?.(); } catch {}
      }
    }
  }
  function stop(id) {
    if (loops.has(id)) stopVoice(loops.get(id));
    for (const voice of shots) if (voice.id === id) stopVoice(voice);
  }
  function stopAll() {
    for (const voice of loops.values()) stopVoice(voice);
    for (const voice of shots) stopVoice(voice);
  }
  function play(id, opts = {}) {
    if (typeof id !== 'string') { counts.unknown++; return; }
    if (events.has(id)) { counts.routed++; return audio?.event?.(events.get(id)); }
    if (Object.hasOwn(JOB_SFX_ALIASES, id)) { counts.routed++; return audio?.event?.(JOB_SFX_ALIASES[id]); }
    if (!Object.hasOwn(JOB_SFX_RECIPES, id)) { counts.unknown++; return; }
    const settings = audio?.audioSettings?.() ?? {}, master = settings.master ?? 1, sfx = settings.sfx ?? 1;
    const volume = .5 * master * sfx;
    if (settings.muted || master <= 0 || sfx <= 0 || !Number.isFinite(volume)) return;
    const loop = id.endsWith('-loop');
    if (loop && loops.has(id)) return;
    const ctx = context();
    if (!ctx) return;
    if (!loop && shots.size >= 8) { stopVoice(shots.values().next().value); counts.dropped++; }
    const voice = {id, ctx, done: false, sources: new Set(), nodes: new Set(), gains: new Set()};
    if (loop) loops.set(id, voice); else shots.add(voice);
    try {
      for (const layer of JOB_SFX_RECIPES[id].voices) {
        const at = ctx.currentTime + layer.delay, path = [];
        const own = node => { voice.nodes.add(node); path.push(node); return node; };
        const source = own(layer.kind === 'noise' ? ctx.createBufferSource() : ctx.createOscillator());
        voice.sources.add(source);
        if (layer.kind === 'noise') {
          const length = Math.max(2, Math.ceil(ctx.sampleRate * layer.duration));
          let buffer = ctx.createBuffer(1, length, ctx.sampleRate), data = buffer.getChannelData(0);
          for (let i = 0; i < length; i++) data[i] = nextNoise();
          if (loop) {
            // Crossfade the tail into the head so the loop seam is continuous at full level.
            const fade = Math.min(Math.floor(ctx.sampleRate * .05), length >> 2), body = length - fade;
            for (let i = 0; i < fade; i++) {
              const a = (i + .5) / fade * Math.PI / 2;
              data[i] = data[i] * Math.sin(a) + data[body + i] * Math.cos(a);
            }
            buffer = ctx.createBuffer(1, body, ctx.sampleRate);
            buffer.getChannelData(0).set(data.subarray(0, body));
          }
          source.buffer = buffer; source.loop = loop;
        } else {
          source.type = layer.type;
          source.frequency.setValueAtTime(layer.frequency, at);
          if (layer.to !== layer.frequency) source.frequency.exponentialRampToValueAtTime(layer.to, at + layer.duration * .8);
        }
        let tail = source;
        if (layer.filter || layer.lowpass) {
          const filter = own(ctx.createBiquadFilter());
          filter.type = layer.filter ?? 'lowpass';
          filter.frequency.setValueAtTime(layer.lowpass ?? layer.frequency, at);
          filter.Q.setValueAtTime(layer.q ?? .7, at);
          tail.connect(filter); tail = filter;
        }
        const gain = own(ctx.createGain());
        voice.gains.add(gain);
        gain.gain.setValueAtTime(.0001, at);
        gain.gain.linearRampToValueAtTime(volume * layer.amplitude, at + Math.min(.01, layer.duration / 4));
        if (!loop) gain.gain.exponentialRampToValueAtTime(.0001, at + layer.duration);
        tail.connect(gain); gain.connect(ctx.destination);
        source.onended = () => {
          for (const node of path) { node.disconnect(); voice.nodes.delete(node); }
          source.onended = null; voice.sources.delete(source);
          if (!voice.sources.size) detach(voice);
        };
        source.start(at);
        if (!loop) source.stop(at + layer.duration + .01);
      }
      counts.synthesized++;
    } catch { stopVoice(voice); }
  }
  function port(command) {
    if (command?.playing === false) return stop(command.id);
    return play(command?.id, command);
  }
  return Object.assign(port, {play, cue: play, stop, stopAll,
    stats: () => ({...counts, loops: loops.size, oneShots: shots.size})});
}
