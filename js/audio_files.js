import { catalog } from './audio_catalog.js';
import { BUDGETS, settingsFrom, musicFor, SpeechPolicy } from './audio_policy.js';
import { CrossfadeLoop, AmbienceScheduler, ambienceDistrict, loadAmbienceRecipes, fadeCurve } from './ambience_layers.js';
import { qaAllowed } from './qagate.js';

// A self-authored 20 ms silent RFC 7845 stream (Opus comfort-noise packet).
// One local decode probe per document: no asset request on unsupported iOS.
const OPUS_PROBE = 'T2dnUwACAAAAAAAAAABQTzdBAAAAANO4i6YBE09wdXNIZWFkAQEAAIC7AAAAAABPZ2dTAAAAAAAAAAAAAFBPN0EBAAAACUU90gEmT3B1c1RhZ3MWAAAASGFpIFBob25nIEE3IFdlYkNvZGVjcwAAAABPZ2dTAATAAwAAAAAAAFBPN0ECAAAAzMCq7gED+P/+';
// Five milliseconds of self-authored PCM silence keeps Safari's per-element
// gesture authorization without requesting an asset before the Opus probe.
const MEDIA_WARMUP = 'data:audio/wav;base64,UklGRgQCAABXQVZFZm10IBAAAAABAAEAgLsAAAB3AQACABAAZGF0YeABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
let opusProbe;
export function supportsOpus(decoder) {
  return opusProbe ||= (async () => {
    const media = new Audio();
    if (!media.canPlayType('audio/ogg; codecs=opus')) return false;
    const bytes = Uint8Array.from(atob(OPUS_PROBE), c => c.charCodeAt(0));
    const buffer = await decoder.decodeAudioData(bytes.buffer);
    return buffer.length > 0;
  })().catch(() => false);
}

// Legacy QA flag; release playback uses the independent production gate below.
export function pilotEnabled(location = globalThis.location) {
  return !!location && ['localhost','127.0.0.1','[::1]'].includes(location.hostname) && new URLSearchParams(location.search).get('audioPilot') === '1';
}
// Release audio is controlled by the checked-in catalog and owner approval,
// independently of host name or the old localhost pilot query flag.
export function productionEnabled(kind = null, role = null) {
  if (catalog.production !== true) return false;
  if (!kind) return true;
  const enabled = Array.isArray(catalog.enabledKinds) ? catalog.enabledKinds : catalog.approvedKinds;
  if (!(Array.isArray(catalog.approvedKinds) && catalog.approvedKinds.includes(kind) && Array.isArray(enabled) && enabled.includes(kind))) return false;
  if (kind !== 'voice' || !role) return true;
  const roles = Array.isArray(catalog.enabledRoles) ? catalog.enabledRoles : (catalog.approvedRoles || ['V05','V06','V07','V08','V13','V14']);
  return roles.includes(role);
}
export class FileAudio {
  constructor(ctx, destination, tier = 1, options = {}) {
    this.ctx = ctx; this.tier = Math.max(0, Math.min(3, tier)); this.budget = BUDGETS[this.tier];
    // Short clips and beds can be decoded at 24 kHz on low tiers; music stays streamed.
    const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    this.decoder = this.tier < 2 && Offline ? new Offline(2,1,24000) : ctx;
    // Non-browser injected contexts are used by the Node audio fixtures.
    this.opusSupported = options.opusSupported ?? (typeof globalThis.Audio === 'function' ? null : true);
    this.opusReady = this.opusSupported === null ? supportsOpus(this.decoder).then(ok => { this.opusSupported = ok; return ok; }) : Promise.resolve(this.opusSupported);
    this.random = options.random || Math.random;
    const params = new URLSearchParams(globalThis.location?.search ?? '');
    // A frozen local QA scene must not schedule ambient calls according to
    // machine load or boot duration. Explicit playback and injected clocks work
    // as before; the Web Audio sample clock itself is never replaced.
    const frozen = qaAllowed() && params.get('qa') === '1' && params.get('timefreeze') === '1';
    this.fetch = options.fetch || globalThis.fetch.bind(globalThis); this.clock = options.clock || (frozen ? () => 0 : () => performance.now()/1000);
    this.entries = catalog.entries.filter(entry => productionEnabled(entry.kind, entry.role)); this.cache = new Map(); this.pending = new Map(); this.failed = new Map(); this.sources = new Set();
    this.events = []; this.bytes = 0; this.pcm = 0; this.encoded = 0; this.reserved = 0; this.generation = 0;
    this.speech = new SpeechPolicy(this.random); this.decks = []; this.loops = new Map(); this.loopPending = new Set(); this.musicId = null; this.candidate = null;
    this.task = false; this.hidden = false; this.destroyed = false; this.musicBusy = false; this.voiceToken = 0; this.nextStinger = 0; this.ducking = false;
    let stored; try { stored = JSON.parse(localStorage.getItem('hp.audio.v1')); } catch {}
    this.settings = settingsFrom(stored); this.buses = {};
    for (const kind of ['music','voice','sfx','ambience']) { const g = ctx.createGain(); g.connect(destination); this.buses[kind] = g; }
    this.setSettings(this.settings);
    if (options.recipes) this.configureAmbience(options.recipes);
    this.visibility = () => {
      this.hidden = document.hidden; this.generation++; this.cancelSpeech(); this.stopLayers();
      for (const work of this.pending.values()) work.controller.abort();
      for (const source of [...this.sources]) { source.stop(); source.onended?.(); }
      this.loops.clear();
      for (const deck of this.decks) { if (this.hidden || this.settings.muted || !this.settings.music) deck.el.pause(); else deck.el.play().catch(() => {}); }
      if (this.hidden) { this.cache.clear(); this.pcm = 0; this.encoded = 0; ctx.suspend?.().catch(() => {}); } else ctx.resume?.().catch(() => {});
    };
    globalThis.document?.addEventListener('visibilitychange', this.visibility);
  }
  log(type, data = {}) { const snapshot={...data}; if (data.position) snapshot.position={x:data.position.x,y:data.position.y || 1.5,z:data.position.z}; this.events.push({ at: this.clock(), type, ...snapshot }); if (this.events.length > 240) this.events.shift(); }
  setSettings(patch) {
    this.settings = settingsFrom({ ...this.settings, ...patch });
    // The shared destination applies master gain once, including procedural effects.
    for (const kind of Object.keys(this.buses)) this.buses[kind].gain.setTargetAtTime(this.settings.muted || !productionEnabled(kind) ? 0 : this.settings[kind], this.ctx.currentTime, .08);
    if (this.settings.muted) this.stopLayers();
    else if (!this.settings.ambience) this.stopLayers(false);
    if (!this.settings.voice && this.speaking?.speaker === 'ambience-street') this.cancelSpeech();
    for (const source of this.sources) if (source.ambienceCall) source.updateLayerGain?.(1);
    for (const deck of this.decks) { if (this.settings.muted || !this.settings.music || this.hidden) deck.el.pause(); else deck.el.play().catch(() => {}); }
    try { localStorage.setItem('hp.audio.v1', JSON.stringify(this.settings)); } catch {}
  }
  meta(entry) { return this.tier < 2 || this.settings.saveData ? entry.lite : entry.full; }
  url(entry) { const meta = this.meta(entry); return '/' + meta.path + '?v=' + meta.sha256; }
  evict(bytes, encoded) {
    for (const [key, item] of this.cache) {
      if (this.pcm + this.reserved + bytes <= this.budget.pcm && this.encoded + encoded <= this.budget.cache) break;
      if ([...this.sources].some(s => s.buffer === item.buffer)) continue;
      this.cache.delete(key); this.pcm -= item.bytes; this.encoded -= item.encoded;
    }
    return this.pcm + this.reserved + bytes <= this.budget.pcm && this.encoded + encoded <= this.budget.cache;
  }
  async load(entry) {
    if (this.destroyed || this.hidden || !entry || !productionEnabled(entry.kind, entry.role) || this.clock() < (this.failed.get(entry.id) || 0)) return null;
    const requestedGeneration = this.generation;
    if (this.opusSupported === null) await this.opusReady;
    if (!this.opusSupported || this.destroyed || this.hidden || requestedGeneration !== this.generation) return null;
    const cached = this.cache.get(entry.id);
    if (cached) { this.cache.delete(entry.id); this.cache.set(entry.id, cached); return cached.buffer; }
    if (this.pending.has(entry.id)) return this.pending.get(entry.id).promise;
    if (this.pending.size >= 2) return null;
    const estimate = Math.ceil((entry.duration + .1)*this.decoder.sampleRate*entry.channels*4), metadata = this.meta(entry);
    if (!this.evict(estimate, metadata.bytes)) return null;
    this.reserved += estimate;
    const generation = this.generation, controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const promise = (async () => {
      try {
        let bytes;
        for (let attempt = 0; attempt < 2; attempt++) {
          if (generation !== this.generation || this.hidden || this.destroyed || controller.signal.aborted) return null;
          // Only a completed invalid response can be a stale HTTP cache entry.
          // Fetch/body/digest exceptions go directly to the existing backoff.
          const response = await this.fetch(this.url(entry), { signal: controller.signal, ...(attempt ? { cache: 'reload' } : {}) });
          let invalid = !response.ok ? `HTTP ${response.status}` : null;
          if (response.ok) {
            bytes = await response.arrayBuffer(); this.bytes += bytes.byteLength;
            if (bytes.byteLength !== metadata.bytes) invalid = 'asset size mismatch';
            else {
              const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(v => v.toString(16).padStart(2,'0')).join('');
              if (hash !== metadata.sha256) invalid = 'asset hash mismatch';
            }
          }
          if (generation !== this.generation || this.hidden || this.destroyed || controller.signal.aborted) return null;
          if (!invalid) break;
          if (attempt) throw Error(invalid);
        }
        const buffer = await this.decoder.decodeAudioData(bytes);
        const size = buffer.length*buffer.numberOfChannels*4;
        if (generation !== this.generation || this.hidden || this.destroyed || size > estimate) return null;
        this.cache.set(entry.id, { buffer, bytes: size, encoded: metadata.bytes }); this.pcm += size; this.encoded += metadata.bytes;
        this.log('loaded', { id: entry.id, bytes: metadata.bytes, pcm: size }); return buffer;
      } catch (error) {
        if (generation === this.generation) { this.failed.set(entry.id, this.clock()+60); this.log('load-failed', { id: entry.id, reason: error.message }); }
        return null;
      } finally { clearTimeout(timeout); this.reserved -= estimate; this.pending.delete(entry.id); }
    })();
    this.pending.set(entry.id, { promise, controller }); return promise;
  }
  playBuffer(entry, buffer, position, loop = false) {
    if (this.hidden || this.destroyed || !productionEnabled(entry.kind, entry.role) || this.sources.size >= this.budget.sources + 2) return null;
    const source = this.ctx.createBufferSource(); source.buffer = buffer; source.loop = loop;
    const varied = !loop && /^(player\.footstep:|vehicle\.horn:|collision\.)/.test(entry.event || '');
    if (varied) source.playbackRate.value = .95 + this.random() * .10;
    let output = source, panner;
    if (position) {
      panner = this.ctx.createPanner(); panner.panningModel = this.tier < 2 ? 'equalpower' : 'HRTF'; panner.distanceModel = 'inverse'; panner.refDistance = 2; panner.maxDistance = entry.distance || 35;
      panner.positionX.value = position.x; panner.positionY.value = position.y || 1.5; panner.positionZ.value = position.z;
      source.connect(panner); output = panner;
    }
    const level = this.ctx.createGain(); source.level = level;
    level.gain.value = loop ? 0 : varied ? 10 ** ((this.random() * 3 - 1.5) / 20) : 1;
    if (loop) level.gain.setTargetAtTime(1,this.ctx.currentTime,.4);
    output.connect(level); level.connect(this.buses[entry.kind]); this.sources.add(source);
    source.onended = () => { this.sources.delete(source); source.disconnect(); panner?.disconnect(); level.disconnect(); source.buffer = null; };
    source.start(); this.log('play', { id: entry.id, kind: entry.kind, position, loop }); return source;
  }
  async effect(event, position) {
    // One lightning voice, on the ambience bus. The legacy SFX remains archived.
    const thunder = event === 'weather.lightning';
    const kind = thunder ? 'ambience' : 'sfx';
    if (!productionEnabled(kind) || this.settings.muted || !this.settings[kind]) return true;
    const pool = this.entries.filter(v => thunder ? v.id === 'ambience-thunder' : v.kind === 'sfx' && v.event === event);
    if (thunder && (this.thunderPending || this.thunderSource)) return true;
    if (!pool.length) return false;
    const now = this.clock(); this.effectTimes ||= new Map();
    if (now < (this.effectTimes.get(event) || 0)) return true;
    const entry = this.speech.choose(pool, event, false);
    this.effectTimes.set(event, now + Math.max(.15, entry.cooldown || .3));
    const generation = this.generation;
    if (thunder) this.thunderPending = true;
    try {
      const buffer = await this.load(entry);
      const source = buffer && generation === this.generation && this.playBuffer(entry, buffer, position);
      if (source) this.speech.last.set(event,entry.id);
      if (thunder && source) {
        this.thunderSource = source;
        const ended = source.onended;
        source.onended = () => { ended(); if (this.thunderSource === source) this.thunderSource = null; };
      }
      return !!source;
    } finally { if (thunder) this.thunderPending = false; }
  }
  cancelSpeech() {
    this.lastCue = null;
    this.voiceToken++; this.voiceSource?.stop(); this.voiceSource = null; this.speaking = null;
    if (this.speech.active) this.speech.active.until = 0;
    globalThis.dispatchEvent?.(new CustomEvent('hp-subtitle', { detail: null }));
  }
  setDucking(active) { this.ducking = !!active; if (this.ducking && this.speaking?.speaker === 'ambience-street') this.cancelSpeech(); }
  setInterior(active) {
    this.interior = !!active;
    this.footPosition = null;
    this.footDistance = 0;
    if (!this.interior) { this.region = null; return; }
    this.wantedLoops = new Set(); this.stopLayers();
    for (const source of [...this.sources]) if (source.loop) { source.stop(); source.onended?.(); }
    this.loops.clear();
  }
  // Called synchronously from the start gesture. Reuse these two media elements
  // across crossfades so Safari keeps its per-element playback authorization.
  unlock() {
    if (!productionEnabled('music') || this.opusSupported === false || typeof globalThis.Audio !== 'function' || this.destroyed) return;
    this.mediaPool ||= [];
    while (this.mediaPool.length < 2) {
      const el=new Audio(), node=this.ctx.createMediaElementSource(el), gain=this.ctx.createGain();
      gain.gain.value=0; node.connect(gain); gain.connect(this.buses.music);
      const slot={el,node,gain,active:false}; this.mediaPool.push(slot);
      el.src=MEDIA_WARMUP; void el.play().then(()=>{if(!slot.active){el.pause();el.removeAttribute('src');el.load();}}).catch(()=>{});
    }
    for (const deck of this.decks) if(!this.hidden && !this.settings.muted && this.settings.music) void deck.el.play().catch(()=>{});
    for(const [id] of this.failed) if(id.startsWith('music-')) this.failed.delete(id);
  }
  async say(query, position, speaker = 'street', priority = 0) {
    if (this.hidden || this.destroyed) return false;
    const pool = this.entries.filter(v => v.kind === 'voice' && Object.entries(query).every(([k,val]) => v[k] === val));
    if (!pool.length || !this.speech.admit(speaker, priority, this.clock(), Math.max(...pool.map(v=>v.duration))+1)) return false;
    const key = JSON.stringify(query), entry = this.speech.choose(pool,key,false);
    this.cancelSpeech(); this.speech.active = { speaker, priority, until: this.clock()+entry.duration+1 };
    const token = this.voiceToken, generation = this.generation;
    const buffer = this.settings.voice && !this.settings.muted ? await this.load(entry) : null;
    if (token !== this.voiceToken || generation !== this.generation || this.hidden) return false;
    this.voiceSource = buffer ? this.playBuffer(entry, buffer, position) : null;
    this.speech.last.set(key,entry.id);
    this.speaking = { entry, speaker, start: this.clock(), until: this.clock()+entry.duration };
    this.log('speech', { id: entry.id, speaker, priority, position, audible: !!this.voiceSource }); return true;
  }
  async music(id, repeat = false) {
    if (!productionEnabled('music') || !(await this.opusReady) || typeof globalThis.Audio !== 'function') return;
    if (this.musicBusy || this.hidden || this.destroyed || (!repeat && id === this.musicId) || this.clock() < (this.failed.get(id) || 0)) return;
    // A fast task change must not overlap an unfinished fade-in curve.
    if (this.decks.some(deck => this.ctx.currentTime < deck.fadeInEnd)) return;
    const entry = this.entries.find(v => v.id === id); if (!entry) return;
    this.unlock();
    const slot=this.mediaPool.find(s=>!s.active); if(!slot)return;
    this.musicBusy = true; slot.active=true;
    const generation = this.generation;
    const {el,node,gain}=slot; el.preload='none'; el.loop=false; el.src=this.url(entry); gain.gain.cancelScheduledValues?.(0); gain.gain.value=0;
    const cleanup = () => { el.onerror=null; el.ontimeupdate=null; el.onended=null; el.pause(); el.removeAttribute('src'); el.load(); slot.active=false; gain.gain.cancelScheduledValues?.(0); gain.gain.value=0; };
    let timeout;
    try {
      await Promise.race([el.play(), new Promise((_, reject) => { timeout = setTimeout(() => reject(Error('stream timeout')), 10000); })]);
      if (generation !== this.generation || this.destroyed) { cleanup(); return; }
      const t = this.ctx.currentTime, duration = Number.isFinite(el.duration) ? el.duration : entry.duration;
      const fade = Math.min(5, duration / 5);
      // Seek before fading in, with enough tail for both decks. No el.loop seam.
      const offset = repeat ? this.random() * Math.max(0, duration * .2) : 0;
      if (offset) el.currentTime = offset;
      for (const deck of this.decks) {
        deck.retire = this.clock() + fade; deck.retireAudio = t + fade;
        deck.gain.gain.cancelScheduledValues(t);
        fadeCurve(deck.gain.gain, t, fade, false);
      }
      fadeCurve(gain.gain, t, fade, true);
      const nextAt = offset + Math.max(fade * 2, (duration - offset - fade) * (.7 + this.random() * .2));
      this.decks.push({ id, el, node, gain, cleanup, nextAt, start: t, fadeInEnd: t + fade });
      el.ontimeupdate = () => this.updateMusicLoops();
      el.onended = () => this.updateMusicLoops();
      this.musicId = id; this.musicSince = this.clock(); this.log('music', { id });
      el.onerror = () => { this.failed.set(id, this.clock()+60); this.log('music-failed', { id }); cleanup(); this.decks = this.decks.filter(d => d.el !== el); if (this.musicId === id) this.musicId = null; };
    } catch (error) { cleanup(); this.failed.set(id, this.clock()+60); this.log('music-failed', { id, reason: error.message }); }
    finally { clearTimeout(timeout); this.musicBusy = false; }
  }
  updateMusicLoops() {
    const t = this.ctx.currentTime;
    for (const deck of [...this.decks]) if (deck.retire && (deck.retireAudio != null ? t >= deck.retireAudio : this.clock() >= deck.retire)) {
      deck.cleanup(); this.decks.splice(this.decks.indexOf(deck), 1);
    }
    const deck = this.decks.find(d => !d.retire);
    if (deck?.el && productionEnabled('music') && !this.hidden && !this.settings.muted && this.settings.music && this.decks.length < 2
      && (deck.el.ended || deck.el.currentTime >= deck.nextAt)) void this.music(deck.id, true);
  }
  configureAmbience(recipes) {
    this.layers?.reset(); this.recipes = recipes;
    this.layers = new AmbienceScheduler({ recipes, tier: this.tier, random: this.random,
      available: (id, layer) => this.entries.some(e => e.id === id && productionEnabled(e.kind, e.role)
        && (e.kind === 'ambience' || (layer.type === 'call' && (recipes.approvedCallIds?.includes(id) || recipes.awaitingCallIds?.includes(id))
          && e.kind === 'voice' && ['V07','V08'].includes(e.role) && e.situation === 'street_call'))),
      play: request => this.playAmbienceEvent(request) });
  }
  stopLayers(includeEffects = true) {
    if (this.speaking?.speaker === 'ambience-street') this.cancelSpeech();
    this.layers?.reset();
    for (const [id, loop] of this.loops) {
      if (!includeEffects && !id.startsWith('ambience-')) continue;
      if (loop instanceof CrossfadeLoop) loop.stop(0); else { loop.stop(); loop.onended?.(); }
      this.loops.delete(id);
    }
  }
  async playAmbienceEvent(request) {
    const { id, layer, position, gain, rate, rainGain } = request;
    const entry = this.entries.find(e => e.id === id), generation = this.generation, layerGeneration = this.layers?.generation;
    if (!entry || this.interior || this.hidden || this.settings.muted || !this.settings.ambience
      || (layer.type === 'call' && (!this.settings.voice || this.ducking || this.speaking))) return null;
    const buffer = await this.load(entry);
    if (!buffer || generation !== this.generation || layerGeneration !== this.layers?.generation || this.destroyed || this.hidden || this.interior
      || this.settings.muted || !this.settings.ambience || !productionEnabled('ambience')
      || !productionEnabled(entry.kind, entry.role) || this.sources.size >= this.budget.sources + 2
      || (layer.type === 'call' && (!this.settings.voice || this.ducking || this.speaking))) return null;
    const source = this.ctx.createBufferSource(), level = this.ctx.createGain(), panner = this.ctx.createPanner();
    const t = this.ctx.currentTime, duration = buffer.duration / rate;
    source.buffer = buffer; source.playbackRate.value = rate; source.level = level;
    panner.panningModel = this.tier < 2 ? 'equalpower' : 'HRTF'; panner.distanceModel = 'inverse';
    panner.refDistance = 8; panner.maxDistance = 70; panner.rolloffFactor = .8;
    panner.positionX.value = position.x; panner.positionY.value = position.y; panner.positionZ.value = position.z;
    if (layer.moving) {
      panner.positionX.linearRampToValueAtTime(position.x + 20, t + duration);
      source.playbackRate.setValueAtTime(Math.min(1.04, rate + .02), t);
      source.playbackRate.linearRampToValueAtTime(Math.max(.96, rate - .02), t + duration);
    }
    const baseGain = () => gain * (layer.type === 'call' ? this.settings.voice : 1);
    source.ambienceCall = layer.type === 'call';
    source.updateLayerGain = value => level.gain.setTargetAtTime(baseGain() * value, this.ctx.currentTime, .2);
    level.gain.value = baseGain() * rainGain;
    source.connect(panner); panner.connect(level); level.connect(this.buses.ambience); this.sources.add(source);
    const handle = { until: this.clock() + (layer.moving ? buffer.duration / .96 + .05 : duration), ended: false, stop: () => {
        // Fade ~150 ms before the hard stop so a district change never clicks a playing horn/water clip.
        if (handle.ended || handle.fading) return; handle.fading = true;
        const now = this.ctx.currentTime;
        level.gain.cancelScheduledValues?.(now); level.gain.setTargetAtTime(0, now, .04);
        try { source.stop(now + .15); } catch { source.stop(); }
        this.sources.delete(source); release();
      },
      duck: source.updateLayerGain };
    const release = () => {
      if (this.voiceSource === source && this.speaking?.speaker === 'ambience-street') {
        this.voiceSource = null; this.speaking = null; this.lastCue = null;
        globalThis.dispatchEvent?.(new CustomEvent('hp-subtitle', { detail: null }));
      }
    };
    source.onended = () => { if (handle.ended) return; handle.ended = true; this.sources.delete(source);
      source.disconnect(); panner.disconnect(); level.disconnect(); source.buffer = null; release();
    };
    source.start();
    if (layer.type === 'call') {
      this.voiceSource = source; this.speaking = { entry, speaker: 'ambience-street', start: this.clock(), until: handle.until };
      this.speech.nextStreet = handle.until + 8;
    }
    this.log('ambience-event', { id, position, rate, gain: baseGain() * rainGain }); return handle;
  }
  async ambience(id, level) {
    if (this.interior || this.loops.has(id) || this.loopPending.has(id) || level <= .01) return;
    const entry = this.entries.find(v => v.id === id); if (!entry) return;
    this.loopPending.add(id); const generation = this.generation, base = this.baseSpec;
    try {
      const buffer = await this.load(entry);
      if (!buffer || generation !== this.generation || base !== this.baseSpec || !this.wantedLoops?.has(id) || this.interior || this.hidden || this.settings.muted) return;
      if (entry.kind === 'ambience') {
        if (this.sources.size + 2 > this.budget.sources + 2) return;
        const loop = new CrossfadeLoop(this.ctx, buffer, this.buses.ambience, { ...base, random: this.random,
          gain: 10 ** ((base?.gainDb || 0) / 20), onSource: s => this.sources.add(s), onEnded: s => this.sources.delete(s) });
        this.loops.set(id, loop); this.log('ambience-base', { id, region: this.region });
      } else { const source = this.playBuffer(entry, buffer, null, true); if (source) this.loops.set(id, source); }
    } finally { this.loopPending.delete(id); }
  }
  update(env) {
    if (this.destroyed || this.hidden) return;
    const now = this.clock(), t = this.ctx.currentTime, npcSpeaking = this.speaking && now < this.speaking.until, speaking = npcSpeaking || this.ducking;
    this.buses.music.gain.setTargetAtTime(this.settings.muted || !productionEnabled('music') ? 0 : this.settings.music * (speaking ? .35 : 1), t, speaking ? .1 : .8);
    if (npcSpeaking) {
      const elapsed = now-this.speaking.start, subtitles = this.speaking.entry.subtitles;
      const cue = Object.fromEntries(['vi','en'].map(lang => [lang, subtitles[lang].find(v => elapsed >= v.start && elapsed < v.end)?.text || '']));
      const key = cue.vi+'\n'+cue.en;
      if (key !== this.lastCue) { this.lastCue = key; globalThis.dispatchEvent?.(new CustomEvent('hp-subtitle', { detail: cue })); }
    } else if (this.speaking) this.cancelSpeech();
    const p = env.position;
    if (p && env.grounded && !this.interior) {
      if (this.footPosition) {
        const distance = Math.hypot(p.x-this.footPosition.x,p.z-this.footPosition.z);
        if (distance < 3) this.footDistance = (this.footDistance || 0)+distance;
        if (this.footDistance > 1.6) { this.footDistance = 0; void this.effect(env.wetness > .5 ? 'player.footstep:puddle' : env.green ? 'player.footstep:stone' : 'player.footstep:tile',p); }
      }
      this.footPosition = {x:p.x,z:p.z};
    } else this.footPosition = null;
    if (p) { const l = this.ctx.listener; if (l.positionX) { l.positionX.value=p.x; l.positionY.value=p.y; l.positionZ.value=p.z; if (env.forward) { l.forwardX.value=env.forward.x; l.forwardY.value=env.forward.y; l.forwardZ.value=env.forward.z; l.upX.value=0; l.upY.value=1; l.upZ.value=0; } } }
    const wanted = musicFor({ hour: env.hour, task: this.task, rain: env.precipitation, fog: env.fog });
    if (wanted !== this.candidate) { this.candidate = wanted; this.candidateSince = now; }
    const taskTransition = this.task || this.musicId === 'music-quest';
    if (productionEnabled('music') && !this.settings.muted && this.settings.music && (!this.musicId || (now-this.candidateSince >= (taskTransition ? 1 : 20) && now-this.musicSince >= (taskTransition ? 1 : 60)))) {
      if (this.decks.length < 2) void this.music(wanted);
    }
    this.updateMusicLoops();
    if (!this.recipes && !this.recipeLoading && typeof globalThis.Audio === 'function') {
      this.recipeLoading = true;
      void loadAmbienceRecipes().then(recipes => { if (recipes && !this.destroyed) { this.stopLayers(false); this.configureAmbience(recipes); } });
    }
    const region = ambienceDistrict(env, this.recipes);
    if (region !== this.regionCandidate) { this.regionCandidate = region; this.regionSince = now; }
    if (!this.region || now-this.regionSince > 8) this.region = region;
    const base = env.precipitation > .15 ? this.recipes?.rain?.base : this.recipes?.districts[this.region]?.base;
    const bed = base?.id || (env.precipitation > .15 ? 'ambience-rain' : `ambience-${this.region === 'park' ? 'harbour' : this.region}`);
    const id = this.entries.some(e => e.id === bed) ? bed : base?.fallback;
    if (base !== this.baseSpec) {
      for (const [key, loop] of this.loops) if (loop instanceof CrossfadeLoop) { loop.stop(); this.loops.delete(key); }
    }
    this.baseSpec = base;
    this.wantedLoops = new Set(this.interior ? [] : [id].filter(Boolean));
    if (this.layers) {
      if (this.interior || this.settings.muted || !this.settings.ambience || !productionEnabled('ambience')) this.layers.reset();
      else this.layers.update(now, { ...env, region: this.region, green: this.region === 'park', speaking: !!speaking });
    }
    if (!this.interior && env.wetness > .5 && env.engine > .08) this.wantedLoops.add('sfx-wet-tires');
    if (!this.interior && env.vehicleType === 'cyclo' && env.engine > .08) this.wantedLoops.add('sfx-cyclo');
    if (!this.interior && env.precipitation > .15 && env.roofMaterial === 'tin') this.wantedLoops.add('sfx-rain-tin');
    if (!this.interior && env.precipitation > .15 && env.umbrella) this.wantedLoops.add('sfx-rain-umbrella');
    this.buses.ambience.gain.setTargetAtTime(this.settings.muted || !productionEnabled('ambience') ? 0 : this.settings.ambience * (env.precipitation > .15 ? Math.min(1,env.precipitation)*(env.shelter ? .4 : 1) : 1-.4*(env.night||0)), t, 1);
    for (const [id,source] of this.loops) if (!this.wantedLoops.has(id)) { if (source instanceof CrossfadeLoop) source.stop(2); else source.fadeOut = now + 2; this.loops.delete(id); }
    for (const source of [...this.sources]) if (source.fadeOut) { source.level?.gain.setTargetAtTime(0,t,.4); if(now >= source.fadeOut) { source.stop(); source.onended?.(); } }
    if (!this.settings.muted) for (const id of this.wantedLoops) { const entry=this.entries.find(v=>v.id===id); if(entry && this.settings[entry.kind]) void this.ambience(id,1); }
    if (this.stingerPending && !speaking) { this.stingerPending = false; this.complete(); }
  }
  complete() {
    this.task = false;
    if (!productionEnabled('music')) { this.stingerPending = false; return; }
    if (this.speaking || this.ducking) { this.stingerPending = true; return; }
    if (this.clock() < this.nextStinger) return;
    this.nextStinger = this.clock()+3;
    const entry = this.entries.find(v => v.id === 'music-complete');
    const generation = this.generation;
    void this.load(entry).then(buffer => { if (buffer && generation === this.generation) this.playBuffer(entry, buffer); });
    this.task = false;
  }
  stats() { return { tier: this.tier, opusSupported:this.opusSupported, contextState:this.ctx.state, buses:Object.fromEntries(Object.entries(this.buses).map(([k,v])=>[k,v.gain.value])), streams:this.decks.map(d=>({time:d.el.currentTime,paused:d.el.paused,ready:d.el.readyState,gain:d.gain.gain.value})), production: catalog.production === true, approvedKinds: [...(catalog.approvedKinds || [])], enabledKinds: [...(catalog.enabledKinds || catalog.approvedKinds || [])], music: this.musicId, pcm: this.pcm, reserved: this.reserved, encoded: this.encoded, fetchedBytes: this.bytes, sources: this.sources.size, pending: this.pending.size, decks: this.decks.length, ambience: { district: this.region, loops: [...this.loops].map(([id,loop]) => ({ id, decks: loop.sources?.size || 1 })), events: this.layers?.stats() || null }, ducking: this.ducking, budget: this.budget, events: this.events.slice(), settings: { ...this.settings } }; }
  dispose() { this.destroyed = true; this.generation++; this.cancelSpeech(); this.stopLayers(); for (const v of this.pending.values()) v.controller.abort(); for (const s of [...this.sources]) { s.stop(); s.onended?.(); } for (const d of this.decks) d.cleanup(); for(const s of this.mediaPool||[]){s.node.disconnect();s.gain.disconnect();} this.mediaPool=[];this.decks=[];this.loops.clear(); this.cache.clear(); this.pcm=0; this.encoded=0; for (const g of Object.values(this.buses)) g.disconnect(); globalThis.document?.removeEventListener('visibilitychange',this.visibility); }
}
