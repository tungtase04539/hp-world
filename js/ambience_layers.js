import { localRandom } from './rng_local.js';
// A21: sample-clock loops and a sparse, non-periodic event layer. No asset loader here.
export const EVENT_LIMITS = [1, 2, 3, 4];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const unit = random => clamp(random(), 0.000001, .999999);
const between = (range, random) => range[0] + (range[1] - range[0]) * unit(random);
export const equalPower = t => [Math.cos(clamp(t, 0, 1) * Math.PI / 2), Math.sin(clamp(t, 0, 1) * Math.PI / 2)];
export function fadeCurve(param, start, duration, incoming) {
  const curve = new Float32Array(129);
  for (let i = 0; i < curve.length; i++) curve[i] = equalPower(i / (curve.length - 1))[incoming ? 1 : 0];
  param.setValueCurveAtTime(curve, start, duration);
}

// Read only short windows for seam matching; no second decoded bed/cache.
// Web Audio's low/high-pass Q is in dB. Warm-up avoids a false filter onset.
function filteredWindow(buffer, from, seconds, eq) {
  const rate = buffer.sampleRate, size = Math.round(seconds * rate), warm = Math.round(.12 * rate);
  const begin = Math.round(from * rate), result = new Float32Array(size);
  const filters = eq.filter(e => ['lowpass', 'highpass'].includes(e.type)).map(e => {
    const w = 2 * Math.PI * Math.min(rate * .499, e.frequency) / rate, c = Math.cos(w);
    const alpha = Math.sin(w) / (2 * 10 ** ((e.Q ?? .707) / 20)), a0 = 1 + alpha;
    const b0 = (e.type === 'lowpass' ? 1 - c : 1 + c) / 2 / a0;
    return { b0, b1: (e.type === 'lowpass' ? 2 : -2) * b0, b2: b0,
      a1: -2 * c / a0, a2: (1 - alpha) / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
  });
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
  for (let i = -warm; i < size; i++) {
    const index = Math.max(0, Math.min(buffer.length - 1, begin + i));
    let value = 0; for (const data of channels) value += data[index] / channels.length;
    for (const f of filters) {
      const y = f.b0 * value + f.b1 * f.x1 + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2;
      f.x2 = f.x1; f.x1 = value; f.y2 = f.y1; f.y1 = y; value = y;
    }
    if (i >= 0) result[i] = value;
  }
  return result;
}
const energy = samples => samples.reduce((sum, x) => sum + x * x, 0) / samples.length;
export function matchLoopOffset(buffer, previous, length, fade, random, eq = []) {
  const maximum = Math.max(0, buffer.duration - length - .005);
  let offset = between([0, maximum], random), best = Infinity;
  if (!previous || !buffer.getChannelData || !buffer.sampleRate) return offset;
  const outAt = previous.offset + previous.length - fade;
  const before = energy(filteredWindow(buffer, outAt - .2, .2, eq));
  const outgoing = filteredWindow(buffer, outAt + fade / 2 - .2, .4, eq);
  // Rejection sampling keeps the seam random, while preferring matching local
  // energy. The bound prevents pathological recordings from blocking playback.
  for (let attempt = 0; attempt < 48; attempt++) {
    const candidate = attempt ? between([0, maximum], random) : offset;
    if (Math.abs(candidate - outAt) < .5) continue;
    const incoming = filteredWindow(buffer, candidate + fade / 2 - .2, .4, eq);
    const after = energy(filteredWindow(buffer, candidate + fade, .2, eq));
    let left = 0, right = 0;
    for (let i = 0; i < incoming.length; i++) {
      const u = (fade / 2 - .2 + i / buffer.sampleRate) / fade;
      const mixed = Math.cos(u * Math.PI / 2) * outgoing[i] + Math.sin(u * Math.PI / 2) * incoming[i];
      if (i < incoming.length / 2) left += mixed * mixed; else right += mixed * mixed;
    }
    const score = Math.max(Math.abs(10 * Math.log10((right + 1e-20) / (left + 1e-20))),
      Math.abs(10 * Math.log10((after + 1e-20) / (before + 1e-20))));
    if (score < best) { best = score; offset = candidate; }
    if (best < .22) break;
  }
  return offset;
}

// At most two live sources per bed; both share the decoded, budgeted buffer.
// The next source is scheduled before the current one ends, independently of RAF.
export class CrossfadeLoop {
  constructor(ctx, buffer, destination, options = {}) {
    this.ctx = ctx; this.buffer = buffer; this.options = options;
    this.random = options.random || localRandom(0x414d424c); this.sources = new Set(); this.stopped = false;
    this.fade = Math.min(options.crossfade || 2.5, buffer.duration / 5);
    this.output = ctx.createGain(); this.output.gain.value = options.gain ?? 1;
    let tail = this.output; this.filters = [];
    for (const spec of options.eq || []) {
      const filter = ctx.createBiquadFilter(); filter.type = spec.type;
      filter.frequency.value = spec.frequency; filter.Q.value = spec.Q ?? .707; filter.gain.value = spec.gain || 0;
      tail.connect(filter); tail = filter; this.filters.push(filter);
    }
    tail.connect(destination);
    this.start = options.start ?? ctx.currentTime + .05;
    this.last = this.addDeck(this.start, true);
    this.addNext();
  }
  addDeck(start, first = false) {
    const duration = this.buffer.duration;
    const max = Math.min(duration - .01, this.options.segment?.[1] || 18);
    const min = Math.min(max, Math.max(this.fade * 2.2, this.options.segment?.[0] || 9));
    let length = between([min, max], this.random);
    let offset = matchLoopOffset(this.buffer, this.last, min, this.fade, this.random, this.options.eq);
    length = Math.min(length, duration - offset - .005);
    // Avoid aligning the same samples in the overlapping decks.
    if (this.last && Math.abs(offset - (this.last.offset + this.last.length - this.fade)) < .5) offset = 0;
    const source = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    source.buffer = this.buffer; source.loop = false; source.level = gain;
    source.connect(gain); gain.connect(this.output);
    gain.gain.value = 0;
    fadeCurve(gain.gain, start, first ? Math.min(.4, this.fade) : this.fade, true);
    fadeCurve(gain.gain, start + length - this.fade, this.fade, false);
    const deck = { source, gain, start, length, offset, end: start + length };
    this.sources.add(deck); this.options.onSource?.(source);
    source.onended = () => {
      if (!this.sources.delete(deck)) return;
      source.disconnect(); gain.disconnect(); source.buffer = null; this.options.onEnded?.(source);
      if (!this.stopped) this.addNext();
      else if (!this.sources.size) this.disconnect();
    };
    source.start(start, offset, length); source.stop(deck.end);
    return deck;
  }
  addNext() {
    if (this.stopped || this.sources.size >= 2) return;
    const start = Math.max(this.ctx.currentTime + .02, this.last.end - this.fade);
    this.options.onSeam?.({ start, end: start + this.fade });
    this.last = this.addDeck(start);
  }
  stop(fade = .3) {
    if (this.stopped) return;
    this.stopped = true;
    const now = this.ctx.currentTime;
    this.output.gain.cancelScheduledValues(now);
    this.output.gain.setTargetAtTime(0, now, Math.max(.005, fade / 4));
    for (const { source } of [...this.sources]) {
      source.stop(now + fade);
      if (!fade) source.onended?.();
    }
    if (!this.sources.size) this.disconnect();
  }
  disconnect() { this.output.disconnect(); for (const filter of this.filters) filter.disconnect(); }
}

export function ambienceDistrict(env, recipes) {
  const harbour = recipes?.districts?.harbour?.zone, p = env.position;
  if (harbour && p && Math.hypot(p.x - harbour.center[0], p.z - harbour.center[1]) < harbour.radius) return 'harbour';
  if (env.region === 'park' || env.region === 'lake') return 'park';
  if ((!env.region || env.region === 'street') && env.green) return 'park';
  return ['harbour', 'market', 'station'].includes(env.region) ? env.region : 'street';
}

let recipePromise;
export function loadAmbienceRecipes() {
  return recipePromise ||= fetch(new URL('../content/audio/ambience_layers.json', import.meta.url))
    .then(response => response.ok ? response.json() : null).catch(() => null);
}

export class AmbienceScheduler {
  constructor({ recipes, tier = 1, random = localRandom(0x414d4253), available, play }) {
    this.recipes = recipes; this.limit = EVENT_LIMITS[clamp(Math.floor(tier), 0, 3)];
    this.random = random; this.available = available; this.play = play;
    this.due = new Map(); this.active = new Map(); this.pending = null;
    this.generation = 0; this.lastId = null; this.region = null;
  }
  gap(layer, env) {
    const night = env.night ?? ((env.hour < 6 || env.hour >= 21) ? 1 : 0);
    const rate = 1 + ((layer.nightRate ?? 1) - 1) * night;
    // Shifted exponential renewal, not an interval or a randomly jittered beat.
    return (layer.minGap || 2) - Math.log(1 - unit(this.random)) * layer.meanGap / Math.max(.05, rate);
  }
  update(now, env = {}) {
    const region = ambienceDistrict(env, this.recipes);
    if (region !== this.region) { this.reset(); this.region = region; }
    for (const [token, event] of this.active) {
      if (now >= event.until || event.handle.ended) { event.handle.stop?.(); this.active.delete(token); }
      else event.handle.duck?.(event.layer.rainDuck ? 1 - (env.precipitation || 0) * event.layer.rainDuck : 1);
    }
    const layers = this.recipes.districts[region]?.events || [];
    for (const layer of layers) {
      if (!this.due.has(layer.key)) this.due.set(layer.key, now + this.gap(layer, env));
      if (now < this.due.get(layer.key)) continue;
      this.due.set(layer.key, now + this.gap(layer, env));
      if (this.pending || this.active.size >= this.limit || (layer.type === 'call' && env.speaking)) continue;
      const ids = layer.ids.filter(id => id !== this.lastId && this.available(id, layer));
      if (!ids.length) continue; // Absent catalog IDs never reach the loader.
      const id = ids[Math.floor(unit(this.random) * ids.length)];
      const azimuth = between(layer.pan || [-180, 180], this.random) * Math.PI / 180;
      const distance = between(layer.distance || [8, 24], this.random), p = env.position || { x: 0, y: 1.5, z: 0 };
      const yaw = Math.atan2(env.forward?.x || 0, env.forward?.z ?? -1);
      const night = env.night ?? ((env.hour < 6 || env.hour >= 21) ? 1 : 0);
      const gain = 10 ** (((layer.gainDb || 0) + between([-3, 3], this.random)) / 20)
        * (layer.type === 'call' ? 1 - .5 * night : 1);
      const request = { id, layer, gain, rate: between([.96, 1.04], this.random), distance,
        rainGain: layer.rainDuck ? 1 - (env.precipitation || 0) * layer.rainDuck : 1,
        position: { x: p.x + Math.sin(azimuth + yaw) * distance, y: (p.y ?? 1.5) + (layer.height || 0), z: p.z + Math.cos(azimuth + yaw) * distance } };
      const token = {}, generation = this.generation; this.pending = token;
      // Reserve before any async decode; only one pending start preserves playback order.
      Promise.resolve().then(() => generation === this.generation ? this.play(request) : null).then(handle => {
        if (!handle) return;
        if (generation !== this.generation) { handle.stop?.(); return; }
        this.lastId = id;
        this.active.set(token, { handle, layer, until: handle.until ?? now + (handle.duration || 8) });
      }).catch(() => {}).finally(() => { if (this.pending === token) this.pending = null; });
      break;
    }
  }
  reset() {
    this.generation++; this.pending = null;
    for (const event of this.active.values()) event.handle.stop?.();
    this.active.clear(); this.due.clear();
    // Keep lastId across district/visibility changes: re-entry must not repeat it.
  }
  stats() { return { region: this.region, active: this.active.size, pending: !!this.pending, limit: this.limit, lastId: this.lastId }; }
}
