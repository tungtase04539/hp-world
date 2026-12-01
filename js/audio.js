import { FileAudio, pilotEnabled, productionEnabled } from './audio_files.js';
import { settingsFrom } from './audio_policy.js';
// Audio callbacks own their stream; QA can replay it without consuming world RNG.
const deterministicAudio = !!globalThis.__hpDeterministic || new URLSearchParams(globalThis.location?.search ?? '').get('qa') === '1';
let audioSeed = deterministicAudio ? 0x41554449 : globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
function rng() {
  audioSeed = (Math.imul(audioSeed, 1664525) + 1013904223) >>> 0;
  return audioSeed / 4294967296;
}
let fileAudio = null, fileTier = 1, effectBus = null, ambienceBus = null;
let outdoorEffects = null, outdoorAmbience = null, lastEnvironment = {};
let storedSettings;
try { storedSettings = JSON.parse(globalThis.localStorage?.getItem('hp.audio.v1')); } catch {}
let fallbackSettings = settingsFrom(storedSettings);
let captureOutput = null;
let externalDucking = false;
const duckSources = new Set();
export function configureFiles(tier) { fileTier = tier; }
export function fileStats() { return fileAudio?.stats() || { enabled: false }; }
export function audioSettings(patch) {
  if (patch) {
    fileAudio?.setSettings(patch);
    fallbackSettings = fileAudio ? { ...fileAudio.settings } : settingsFrom({ ...fallbackSettings, ...patch });
    muted = fallbackSettings.muted;
    if (master) master.gain.value = muted ? 0 : .55 * fallbackSettings.master;
    syncProceduralSettings();
    try { globalThis.localStorage?.setItem('hp.audio.v1', JSON.stringify(fallbackSettings)); } catch {}
    const button=globalThis.document?.getElementById('btnSound');
    if(button){button.textContent=muted?'🔇':'🔊';button.setAttribute('aria-pressed',String(muted));}
    globalThis.dispatchEvent?.(new CustomEvent('hp-audio-settings',{detail:{...fallbackSettings}}));
  }
  return { ...(fileAudio?.settings || fallbackSettings) };
}
export function setDucking(active, source = 'voice') { if(active)duckSources.add(source);else duckSources.delete(source); externalDucking=duckSources.size>0; fileAudio?.setDucking(externalDucking); }
globalThis.addEventListener?.('hp:voice-speaking', event => setDucking(event.detail === true));
export function say(query, position, speaker, priority) { return fileAudio?.say(query, position, speaker, priority); }
export function event(name, position) {
  if (/^vehicle\.horn:(motorcycle|car|bus)$/.test(name) || name === 'port.horn') return Promise.resolve(playHornEvent(name, position));
  return fileAudio?.effect(name, position);
}
// Future job/onboarding modules can emit exact catalog IDs without guessing task state.
export function narrative(ideaId, position, speaker = 'guide', priority = 2) { return say({ ideaId }, position, speaker, priority); }
export function setTask(active) { if (fileAudio) fileAudio.task = !!active; }
export function completeTask() { fileAudio?.complete(); }
export function stopSpeech() { fileAudio?.cancelSpeech(); }
export function isSpeaking(speaker) { return fileAudio?.speaking?.speaker === speaker; }
export function weatherVoice() { return fileAudio?.rain > .15; }
export function disposeFiles() { fileAudio?.dispose(); fileAudio = null; }
export function captureStream() {
  if (!fileAudio || !productionEnabled()) return null;
  const tap = ctx.createMediaStreamDestination();
  (captureOutput || master).connect(tap);
  return { stream:tap.stream, stop() { (captureOutput || master).disconnect(tap); for (const track of tap.stream.getTracks()) track.stop(); } };
}
// Âm thanh WebAudio hoàn toàn procedural — không cần file
//
// Đợt 3 (WP8): NỀN ÂM PHỐ THẬT thay cho vòng nhạc 16 nốt là thứ duy nhất nghe được giữa phố:
//  - tiếng ù xe cộ (nhiễu nâu lọc thấp) + rì rì máy xe máy (nhiễu băng 600-900 Hz) theo MẬT ĐỘ XE QUANH người chơi
//    (traffic.js trả `near` 0..1);
//  - còi xe: "bíp bíp" khi xe bị người chơi chắn đường (traffic.js đếm `honk`) + còi lác đác theo mật độ ban ngày;
//  - chim hót ban ngày (nhiều hơn trong công viên/vườn hoa, ít khi phố ồn), dế/côn trùng ban đêm;
//  - máy xe máy của chính người chơi: sóng răng cưa lọc thấp, cao độ theo tốc độ; gió rít khi chạy nhanh;
//  - nhạc ngũ cung giữ lại nhưng nhỏ hơn (nền, không lấn tiếng phố).
// CPU thấp: các nguồn liên tục là node cố định (chỉ đổi gain/tần số mỗi khung); sự kiện (chim, còi) tạo vài
// oscillator ngắn mỗi giây. Ngẫu nhiên dùng rng riêng của audio, không ảnh hưởng vị trí/ảnh QA.
let ctx = null;
let master = null, musicGain = null, waveGain = null;
let humGain = null, buzzGain = null, buzzFilter = null, insectGain = null, windGain = null;
let engOsc = null, engOsc2 = null, engGain = null, engFilter = null;
let muted = fallbackSettings.muted, interiorMode = false;
let indoorSource=null,indoorGain=null;
function syncProceduralSettings() {
  const settings = fileAudio?.settings || fallbackSettings;
  if (effectBus) effectBus.gain.value = !fileAudio || productionEnabled('sfx') ? settings.sfx : 0;
  if (ambienceBus) ambienceBus.gain.value = !fileAudio || productionEnabled('ambience') ? settings.ambience : 0;
  if (indoorGain) indoorGain.gain.value = .035;
}
export function setInterior(active){
 interiorMode=!!active;
 // Outdoor buses stay silent until the next fresh outdoor environment update.
 if(outdoorEffects)outdoorEffects.gain.value=0;
 if(outdoorAmbience)outdoorAmbience.gain.value=0;
 if(interiorMode){for(const gain of [engGain,windGain,waveGain,humGain,buzzGain,insectGain,rainGain,weatherWindGain,_sqG])if(gain)gain.gain.value=0;setVehicleFeel(null);}
 fileAudio?.setInterior(interiorMode);
 if(indoorSource){indoorSource.stop();indoorSource.disconnect();indoorSource=null;indoorGain.disconnect();indoorGain=null;}
 if(interiorMode&&ctx&&(!fileAudio||productionEnabled('ambience'))){const buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),data=buffer.getChannelData(0);let smooth=0;for(let i=0;i<data.length;i++){smooth=smooth*.98+(rng()*2-1)*.02;data[i]=smooth;}indoorSource=ctx.createBufferSource();indoorSource.buffer=buffer;indoorSource.loop=true;indoorGain=ctx.createGain();indoorGain.gain.value=.035;indoorSource.connect(indoorGain);indoorGain.connect(ambienceBus);indoorSource.start();}
}
let started = false;
let rainGain = null, weatherWindGain = null;
// ENV5 D replacement hook: approved file mixer can consume these names later.
export const WEATHER_AMBIENCE = Object.freeze({ rain: "rain_street", shelter: "rain_awning", wind: "wind" });
let ambienceHook = null;
export function setWeatherAmbienceHook(fn) { ambienceHook = typeof fn === "function" ? fn : null; }
let noiseBuf = null;
// D1-23: feel xe đang lái + rít lốp + "cộc" ổ gà (node chỉ tạo khi có người lái).
let feel = null, _sq = 0, _sqG = null, _thuds = 0, _thudT = -9, _tFeat = 0, _engHz = 0;

function makeNoise(seconds, brown) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = rng() * 2 - 1;
    if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return buf;
}
function loopSrc(buf) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; }

export function initAudio() {
  if (started) { ctx?.resume?.().catch(() => {}); fileAudio?.unlock(); return; }
  started = true;
  try { ctx = window.__hpAudioCtx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; started = false; return; }
  master = ctx.createGain();
  master.gain.value = muted ? 0 : .55 * fallbackSettings.master;
  master.connect(ctx.destination);
  if (productionEnabled()) {
    const limiter = typeof ctx.createDynamicsCompressor === 'function' ? ctx.createDynamicsCompressor() : null;
    if (limiter) {
      limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = .003; limiter.release.value = .15;
      master.disconnect(); master.connect(limiter); limiter.connect(ctx.destination);
    }
    captureOutput = limiter || master;
    fileAudio = new FileAudio(ctx, master, fileTier, {random:rng});
    fileAudio.unlock();
    fileAudio.setDucking(externalDucking);
    muted = fileAudio.settings.muted;
    master.gain.value = muted ? 0 : .55 * fileAudio.settings.master;
  }
  effectBus = ctx.createGain(); effectBus.connect(master);
  ambienceBus = ctx.createGain(); ambienceBus.connect(master);
  outdoorEffects = ctx.createGain(); outdoorEffects.connect(effectBus);
  outdoorAmbience = ctx.createGain(); outdoorAmbience.connect(ambienceBus);
  syncProceduralSettings();
  globalThis.dispatchEvent?.(new CustomEvent('hp-audio-ready'));

  // --- Sóng biển: nhiễu trắng lọc thấp ---
  noiseBuf = makeNoise(2, false);
  for (const kind of ["rain", "wind"]) {
    const src = loopSrc(noiseBuf), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    filter.type = "lowpass"; filter.frequency.value = kind === "rain" ? 2400 : 420;
    gain.gain.value = 0; src.connect(filter); filter.connect(gain); gain.connect(outdoorAmbience);
    if (kind === "rain") rainGain = gain; else weatherWindGain = gain;
  }
  const noise = loopSrc(noiseBuf);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 380;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.13;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 180;
  lfo.connect(lfoGain); lfoGain.connect(lp.frequency);
  waveGain = ctx.createGain(); waveGain.gain.value = 0;
  noise.connect(lp); lp.connect(waveGain); waveGain.connect(outdoorAmbience);
  lfo.start();

  // --- Ù phố: nhiễu nâu lọc thấp ---
  const brown = loopSrc(makeNoise(3, true));
  const hl = ctx.createBiquadFilter(); hl.type = 'lowpass'; hl.frequency.value = 300;
  humGain = ctx.createGain(); humGain.gain.value = 0;
  brown.connect(hl); hl.connect(humGain); humGain.connect(outdoorAmbience);
  // --- Rì rì máy xe máy (nhiều xe xa gộp lại): nhiễu trắng qua bộ lọc dải, tần số trôi chậm ---
  const n2 = loopSrc(noiseBuf);
  buzzFilter = ctx.createBiquadFilter(); buzzFilter.type = 'bandpass'; buzzFilter.frequency.value = 700; buzzFilter.Q.value = 1.3;
  const bl = ctx.createOscillator(); bl.frequency.value = 0.07;
  const blg = ctx.createGain(); blg.gain.value = 160; bl.connect(blg); blg.connect(buzzFilter.frequency); bl.start();
  buzzGain = ctx.createGain(); buzzGain.gain.value = 0;
  n2.connect(buzzFilter); buzzFilter.connect(buzzGain); buzzGain.connect(outdoorAmbience);
  // --- Dế đêm: 2 sóng sin ~4,4/4,9 kHz, điều biên xung 25-30 Hz (tiếng "rỉ rả") ---
  insectGain = ctx.createGain(); insectGain.gain.value = 0; insectGain.connect(outdoorAmbience);
  for (const [f, am, slow] of [[4400, 27, 0.55], [4920, 31, 0.37]]) {
    const o = ctx.createOscillator(); o.frequency.value = f;
    const g = ctx.createGain(); g.gain.value = 0;
    const m = ctx.createOscillator(); m.type = 'square'; m.frequency.value = am;
    const mg = ctx.createGain(); mg.gain.value = 0.5; m.connect(mg); mg.connect(g.gain);
    const s = ctx.createOscillator(); s.frequency.value = slow;          // ngắt quãng từng đợt
    const sg = ctx.createGain(); sg.gain.value = 0.35; s.connect(sg); sg.connect(g.gain);
    o.connect(g); g.connect(insectGain); o.start(); m.start(); s.start();
  }
  // --- Gió khi chạy xe nhanh ---
  const n3 = loopSrc(noiseBuf);
  const wh = ctx.createBiquadFilter(); wh.type = 'bandpass'; wh.frequency.value = 900; wh.Q.value = 0.5;
  windGain = ctx.createGain(); windGain.gain.value = 0;
  n3.connect(wh); wh.connect(windGain); windGain.connect(outdoorEffects);
  // --- Máy xe máy người chơi: 2 răng cưa lệch nhẹ + lọc thấp ---
  engFilter = ctx.createBiquadFilter(); engFilter.type = 'lowpass'; engFilter.frequency.value = 520; engFilter.Q.value = 2;
  engGain = ctx.createGain(); engGain.gain.value = 0;
  engOsc = ctx.createOscillator(); engOsc.type = 'sawtooth'; engOsc.frequency.value = 40;
  engOsc2 = ctx.createOscillator(); engOsc2.type = 'square'; engOsc2.frequency.value = 20.3;
  const e2g = ctx.createGain(); e2g.gain.value = 0.4;
  engOsc.connect(engFilter); engOsc2.connect(e2g); e2g.connect(engFilter);
  engFilter.connect(engGain); engGain.connect(outdoorEffects);
  engOsc.start(); engOsc2.start();

  // --- Nhạc nền: giai điệu ngũ cung nhẹ nhàng (nhỏ — nền cho tiếng phố) ---
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.075;
  musicGain.connect(master);
  if(interiorMode)setInterior(true);
}

export function setMuted(m) {
  audioSettings({muted:!!m});
}
export function isMuted() { return muted; }
// Original club concert phrase, aligned to server UTC beats. Reuses the master
// bus and the player's music/mute choice; no recording or external audio source.
let clubBeat=-1,clubMusicGain=null;
export function clubMusic(serverAt) {
  if(!ctx||!master||!started||muted||document.hidden||!Number.isFinite(serverAt)||(fileAudio&&!productionEnabled('music')))return;
  const volume=fileAudio?.settings?.music??1;if(volume<=0)return;
  const beat=Math.floor(serverAt/500);if(beat===clubBeat)return;clubBeat=beat;
  if(!clubMusicGain){clubMusicGain=ctx.createGain();clubMusicGain.gain.value=.075;clubMusicGain.connect(master);}
  const phrase=[220,293.665,329.628,440,391.995,329.628,293.665,261.626];
  const frequency=phrase[((beat%phrase.length)+phrase.length)%phrase.length],t=ctx.currentTime+.025;
  note(frequency,t,.42,'triangle',.12*volume,clubMusicGain);
  if(beat%4===0)note(110,t,.8,'sine',.08*volume,clubMusicGain);
}

function note(freq, when, dur, type = 'triangle', vol = 1, dest = null) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  osc.type = type; osc.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(vol, when + 0.03);
  g.gain.exponentialRampToValueAtTime(0.001, when + dur);
  osc.connect(g); g.connect(dest || effectBus || master);
  osc.start(when); osc.stop(when + dur + 0.05);
}

// Primary horn path: immediate oscillators; old recordings remain catalogued.
// This function also renders the exact production graph in OfflineAudioContext QA.
export function synthesizeHorn(context, destination, { kind = 'motorcycle', variant, when = context.currentTime, volume = .16, position, tier = 1, random = rng } = {}) {
  const index = variant == null ? Math.floor(random() * 3) : Math.max(0, Math.min(2, variant));
  const low = kind === 'bus' || kind === 'ship';
  const duration = (kind === 'ship' ? [1.8, 2.1, 2.4] : kind === 'bus' ? [.6, .9, 1.3] : [.12, .3, .7])[index];
  const frequencies = kind === 'car' ? [400, 500] : kind === 'bus' ? [160, 205] : kind === 'ship' ? [87, 110] : [420, 505];
  const pitch = .96 + random() * .08;
  const level = volume * (kind === 'car' ? 1.36 : 1) * 10 ** ((random() * 3 - 1.5) / 20);
  const high = context.createBiquadFilter(), lowpass = context.createBiquadFilter(), envelope = context.createGain();
  high.type = 'highpass'; high.frequency.value = low ? 70 : 300; high.Q.value = .707;
  lowpass.type = 'lowpass'; lowpass.frequency.value = low ? 1800 : 3000; lowpass.Q.value = .707;
  high.connect(lowpass); lowpass.connect(envelope);
  const start = Math.max(context.currentTime, when);
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(level, start + .004);
  envelope.gain.setValueAtTime(level, start + duration - .060);
  envelope.gain.linearRampToValueAtTime(0, start + duration);
  let panner;
  if (position) {
    panner = context.createPanner(); panner.panningModel = tier < 2 ? 'equalpower' : 'HRTF';
    panner.distanceModel = 'inverse'; panner.refDistance = 2; panner.maxDistance = low ? 150 : 45;
    panner.positionX.value = position.x; panner.positionY.value = position.y ?? 1.5; panner.positionZ.value = position.z;
    envelope.connect(panner); panner.connect(destination);
  } else envelope.connect(destination);
  const voices = frequencies.map((frequency, i) => {
    const oscillator = context.createOscillator(), mix = context.createGain();
    oscillator.type = i === 0 ? 'square' : 'sawtooth';
    oscillator.frequency.value = frequency * pitch;
    if (oscillator.detune) oscillator.detune.value = i === 0 ? -3 : 3;
    mix.gain.value = i === 0 ? .65 : .45;
    oscillator.connect(mix); mix.connect(high);
    oscillator.start(start); oscillator.stop(start + duration + .01);
    return { oscillator, mix };
  });
  let ended = 0;
  for (const voice of voices) voice.oscillator.onended = () => {
    voice.oscillator.disconnect(); voice.mix.disconnect();
    if (++ended === voices.length) { high.disconnect(); lowpass.disconnect(); envelope.disconnect(); panner?.disconnect(); }
  };
  return { duration, pitch, level, stop() { for (const {oscillator} of voices) oscillator.stop(); } };
}
const hornTimes = new Map();
function playHornEvent(name, position) {
  if (!ctx || muted || interiorMode || globalThis.document?.hidden || (fileAudio && !productionEnabled('sfx'))) return true;
  const kind = name === 'port.horn' ? 'ship' : name.split(':')[1];
  const now = ctx.currentTime;
  if (now < (hornTimes.get(kind) || 0)) return true;
  hornTimes.set(kind, now + (kind === 'ship' ? 3 : .15));
  const result = synthesizeHorn(ctx, outdoorEffects, { kind, position, tier:fileTier });
  fileAudio?.log('horn', { kind, position, duration:result.duration, pitch:result.pitch });
  return true;
}
function horn(when, vol, variant = 0) {
  if (!ctx || muted || (fileAudio && !productionEnabled('sfx'))) return;
  synthesizeHorn(ctx, outdoorEffects, { when, volume:vol, variant, tier:fileTier });
}
// Chim: chuỗi 2-5 tiếng "chíp" quét tần số nhanh
function birdCall(when, vol) {
  const n = 2 + Math.floor(rng() * 4), f0 = 2600 + rng() * 1800;
  for (let i = 0; i < n; i++) {
    const t = when + i * (0.09 + rng() * 0.07);
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * (1.25 + rng() * 0.4), t + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(g); g.connect(outdoorEffects); o.start(t); o.stop(t + 0.1);
  }
}

// Giai điệu ngũ cung D (Rê): gợi âm hưởng dân ca
const SCALE = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33];
const MELODY = [0, 2, 3, 2, 4, 3, 2, 0, 1, 2, 3, 5, 4, 3, 2, 1];
let melodyIdx = 0;
let nextNoteTime = 0;
let _hornAt = 0, _birdAt = 0;
const lerpTo = (param, v, k) => { param.value += (v - param.value) * k; };

// env: {seaFactor 0..1, night 0..1, traffic 0..1, honk (số còi phát sinh), engine (0..1 | −1 không lái), green 0/1}
export function updateAudio(dt, env = {}) {
  if (!ctx) return;
  if (!interiorMode) lastEnvironment = env;
  else env = { ...lastEnvironment, ...env, interior:true, grounded:false, engine:-1 };
  if (fileAudio) {
    fileAudio.rain = env.precipitation || 0;
    fileAudio.update(env);
    // Keep the procedural bed until each corresponding file actually starts.
    musicGain.gain.value = productionEnabled('music') && !fileAudio.decks.length ? .075 * fileAudio.settings.music * (fileAudio.speaking || fileAudio.ducking ? .35 : 1) : 0;
  }
  syncProceduralSettings();
  if (!fileAudio) musicGain.gain.value = .075 * fallbackSettings.music * (externalDucking ? .35 : 1);
  if (interiorMode) return;
  outdoorEffects.gain.value = outdoorAmbience.gain.value = 1;
  if (muted) return;
  const k = Math.min(1, dt * 2);
  const night = env.night || 0, traffic = env.traffic || 0, day = 1 - night;
  // sóng biển to dần khi gần nước
  const rain = Math.max(0, Math.min(1, env.precipitation || 0));
  const wind = Math.max(0, Math.min(1, env.weatherWind || 0));
  lerpTo(rainGain.gain, rain * .11 * (env.shelter ? .4 : 1) * (fileAudio?.loops.has('ambience-rain') ? 0 : 1), Math.min(1, dt / 3));
  lerpTo(weatherWindGain.gain, wind * .035, Math.min(1, dt / 3));
  if (ambienceHook) ambienceHook({ name: env.shelter ? WEATHER_AMBIENCE.shelter : WEATHER_AMBIENCE.rain, intensity: rain, wind });
  lerpTo(waveGain.gain, 0.03 + env.seaFactor * 0.3, k);
  // phố: ù + rì máy theo mật độ xe (đêm vắng hơn)
  lerpTo(humGain.gain, (0.03 + 0.16 * traffic) * (1 - 0.45 * night) * (1 - env.seaFactor * 0.6), k);
  lerpTo(buzzGain.gain, 0.05 * traffic * (1 - 0.5 * night), k);
  lerpTo(insectGain.gain, 0.022 * Math.max(0, night - 0.25) * (1 - 0.6 * traffic) * (1 + (env.green || 0)), k * 0.5);
  // máy xe mình đang lái
  const eng = env.engine;
  if (feel && !_sqG) mkSq();
  if (eng >= 0) {
    lerpTo(engGain.gain, 0.09 + 0.05 * eng, Math.min(1, dt * 5));
    if (feel) {
      const r = Math.min(1, Math.max(0, +feel.rpm || 0));
      const f = 34 + 78 * r, kf = Math.min(1, Math.min(1, dt * 12) + (feel.shift ? 0.35 : 0));
      lerpTo(engOsc.frequency, f, kf); lerpTo(engOsc2.frequency, f * 0.507, kf);
      lerpTo(engFilter.frequency, 380 + 900 * r, Math.min(1, dt * 4));
    } else {
      const f = 34 + 78 * eng;
      lerpTo(engOsc.frequency, f, Math.min(1, dt * 4)); lerpTo(engOsc2.frequency, f * 0.507, Math.min(1, dt * 4));
      lerpTo(engFilter.frequency, 380 + 900 * eng, Math.min(1, dt * 4));
    }
    _engHz = engOsc.frequency.value;
    lerpTo(windGain.gain, 0.06 * eng * eng, k);
  } else { lerpTo(engGain.gain, 0, Math.min(1, dt * 4)); lerpTo(windGain.gain, 0, k); }

  // rít lốp theo slip + "cộc" khi bump > 0,25 (~8 lần/s); feel null = tắt dần.
  _tFeat += dt;
  const sl = feel ? Math.min(1, Math.max(0, +feel.slip || 0)) : 0;
  _sq += (sl - _sq) * Math.min(1, dt * 8);
  if (_sqG) _sqG.gain.value = _sq * 0.12;
  if (feel && feel.bump > 0.25 && _tFeat - _thudT > 0.125) { _thudT = _tFeat; thud(ctx.currentTime); }

  const now = ctx.currentTime;
  // còi: xe bị chắn (traffic.js) + lác đác theo mật độ ban ngày
  if (now - _hornAt > 0.45 && now >= Math.max(hornTimes.get('motorcycle') || 0, hornTimes.get('car') || 0, hornTimes.get('bus') || 0)) {
    const pAmb = dt * 0.35 * traffic * (0.3 + 0.7 * day);
    if (env.honk > 0 || rng() < pAmb) {
      _hornAt = now;
      const vol = 0.05 + 0.08 * rng() * (env.honk > 0 ? 1.6 : traffic);
      horn(now, vol, 0);
      if (rng() < 0.55) horn(now + 0.22, vol, 0);   // "bíp bíp"
    }
  }
  // chim ban ngày (công viên nhiều hơn, phố ồn ít hơn)
  if (day > 0.4 && now - _birdAt > 0.6 && rng() < dt * 0.5 * day * (1 - 0.7 * traffic) * (1 + 2 * (env.green || 0))) {
    _birdAt = now;
    birdCall(now + 0.03, 0.025 + 0.03 * rng());
  }

  // lên lịch nốt nhạc (lookahead 0.3s)
  while (nextNoteTime < ctx.currentTime + 0.3) {
    if (nextNoteTime < ctx.currentTime) nextNoteTime = ctx.currentTime + 0.1;
    const f = SCALE[MELODY[melodyIdx % MELODY.length]];
    note(f, nextNoteTime, 1.6, 'triangle', 0.5, musicGain);
    note(f / 2, nextNoteTime, 2.2, 'sine', 0.35, musicGain);
    if (melodyIdx % 4 === 0) note(SCALE[0] / 2, nextNoteTime, 2.8, 'sine', 0.3, musicGain);
    melodyIdx++;
    nextNoteTime += 1.05;
  }
}

let lastHorn = -60;
export function tryHorn(time, portFactor) {
  if (!ctx || muted || (fileAudio && !productionEnabled('sfx'))) return;
  if (portFactor > 0.15 && time - lastHorn > 34) {
    lastHorn = time;
    synthesizeHorn(ctx, outdoorEffects, { kind:'ship', volume:.35 * portFactor, tier:fileTier });
  }
}

const FILE_EVENTS = { pickup: 'ui.map.marker', discover: 'ui.map.marker', quest: 'quest.complete', fanfare: 'player.levelup', talk: 'ui.button', click: 'ui.button', error: 'ui.notify', mount: 'vehicle.mount:start', horn: 'vehicle.horn:motorcycle', splash: 'player.footstep:puddle' };
export function sfx(kind) {
  if (kind === 'horn') { void event('vehicle.horn:motorcycle'); return; }
  if (fileAudio && FILE_EVENTS[kind]) {
    if (!productionEnabled('sfx')) return;
    if (kind === 'quest' || kind === 'fanfare') fileAudio.complete();
    void fileAudio.effect(FILE_EVENTS[kind]).then(ok => { if (!ok) proceduralSfx(kind); });
    return;
  }
  proceduralSfx(kind);
}
function proceduralSfx(kind) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  switch (kind) {
    case 'pickup':
      note(880, t0, 0.18, 'sine', 0.5);
      note(1318, t0 + 0.09, 0.3, 'sine', 0.45);
      break;
    case 'discover':
      note(523, t0, 0.16, 'triangle', 0.5);
      note(659, t0 + 0.1, 0.16, 'triangle', 0.5);
      note(784, t0 + 0.2, 0.34, 'triangle', 0.55);
      break;
    case 'quest':
      [523, 659, 784, 1046].forEach((f, i) => note(f, t0 + i * 0.11, 0.4, 'triangle', 0.55));
      break;
    case 'fanfare':
      [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => note(f, t0 + i * 0.14, 0.5, 'triangle', 0.6));
      break;
    case 'talk':
      note(440 + rng() * 120, t0, 0.08, 'square', 0.12);
      break;
    case 'click':
      note(660, t0, 0.06, 'square', 0.15);
      break;
    case 'error':
      note(220, t0, 0.2, 'square', 0.3);
      note(185, t0 + 0.14, 0.3, 'square', 0.3);
      break;
    case 'mount':
      note(392, t0, 0.12, 'triangle', 0.4);
      note(587, t0 + 0.08, 0.2, 'triangle', 0.4);
      break;
    case 'horn':   // còi xe của người chơi (Space khi đang lái)
      horn(t0, .22, 1);
      break;
    case 'splash':
      note(240, t0, 0.3, 'sine', 0.3);
      break;
  }
}

// feel xe đang lái {rpm, gear, shift, slip, bump} hoặc null khi xuống xe.
export function setVehicleFeel(f) {
  feel = f && typeof f === 'object' ? f : null;
  if (feel && feel.slip > .65) event('vehicle.brake');
  if (!feel) { _sq = 0; if (_sqG) _sqG.gain.value = 0; }
}
// QA: cao độ máy thật khung này, mức rít 0..1, số "cộc" từ lúc mở.
export function stats() { return { engHz: _engHz, squeal: _sq, thuds: _thuds }; }

function mkSq() {
  const n = loopSrc(noiseBuf), b = ctx.createBiquadFilter(), g = ctx.createGain();
  b.type = 'bandpass'; b.frequency.value = 2500; b.Q.value = 1.5;
  n.connect(b); b.connect(g); g.connect(outdoorEffects); _sqG = g;
}
function thud(t) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.1);
  g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  o.connect(g); g.connect(outdoorEffects); o.start(t); o.stop(t + 0.12); _thuds++;
}
