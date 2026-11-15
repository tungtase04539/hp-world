import { lightningSchedule } from '../gfx/weather/lightning.js';
import { WEATHER_DATA } from '../gfx/weather/weather_data.js';
import { planThunderCues } from '../weather_audio/thunder_cues.js';
import { qaAllowed } from '../qagate.js';

export const WEATHER_SFX_VERSION = 'weather-sfx/1';
export const GUST_MIN_WIND = .45;

function gustRandom(seed, revision) {
  // A separate salt keeps this stream independent of the lightning stream.
  let state = ((seed ?? 0) ^ 0x47555354 ^ Math.imul((revision ?? 0) + 1, 0x85ebca6b)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ state >>> 15, 1 | state);
    value ^= value + Math.imul(value ^ value >>> 7, 61 | value);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

/** Real seconds from transitionStart; extending duration preserves the prefix. */
export function gustSchedule({ seed = 0, revision = 0, wind = 0, durationS = 600 } = {}) {
  if (!Number.isFinite(wind) || wind < GUST_MIN_WIND || !Number.isFinite(durationS) || durationS <= 0) return [];
  const strength = Math.min(1, (wind - GUST_MIN_WIND) / (1 - GUST_MIN_WIND));
  const intervalS = 40 + (12 - 40) * strength, random = gustRandom(seed, revision);
  const result = [];
  let timeS = 0;
  while ((timeS += Math.max(3, intervalS * (.7 + .6 * random()))) <= durationS) result.push({ timeS });
  return result;
}

/** The caller supplies UTC samples; playback has no independent timers. */
export function createWeatherSfx({ audio, seed = 0, catchUpS = 1 } = {}) {
  let revision = null, hasRevision = false, disposed = false, fallbackAnchorMs;
  let lastNowMs = -Infinity, fired = { thunder: 0, gust: 0 }, dropped = 0, lastGainDb = null;
  let thunderCues = [], thunderDurationS = 0, gusts = [], gustDurationS = 0, gustWind;
  const catchUpMs = Math.max(0, Number.isFinite(catchUpS) ? catchUpS : 1) * 1000;

  function update(weather, nowMs) {
    if (disposed || !weather || !Number.isFinite(nowMs)) return;
    const previousNowMs = lastNowMs, nextRevision = weather.revision ?? 0;
    if (!hasRevision || nextRevision !== revision) {
      hasRevision = true;
      revision = nextRevision;
      fallbackAnchorMs = nowMs;
      lastNowMs = -Infinity;
      fired = { thunder: 0, gust: 0 }; dropped = 0; lastGainDb = null;
      thunderCues = []; thunderDurationS = 0;
      gusts = []; gustDurationS = 0; gustWind = undefined;
    }
    // Keep the watermark through a rewind so previously observed cues cannot
    // replay when the clock catches up. A new revision still resets its plan.
    if (nowMs < previousNowMs) { lastNowMs = Math.max(lastNowMs, nowMs); return; }
    if (nowMs <= lastNowMs) return;
    const fromMs = lastNowMs;
    lastNowMs = nowMs;
    const anchorMs = Number.isFinite(weather.transitionStart) ? weather.transitionStart : fallbackAnchorMs;
    const age = (nowMs - anchorMs) / 1000;
    if (age < 0) return;

    const observe = (atS, kind, gainDb) => {
      const atMs = anchorMs + atS * 1000;
      if (atMs <= fromMs || atMs > nowMs) return;
      if (nowMs - atMs > catchUpMs) { dropped++; return; }
      fired[kind]++;
      if (kind === 'thunder') {
        // audio.event has no gain parameter. Retain attenuation as diagnostic
        // data and omit position to avoid the short-range effects panner.
        lastGainDb = gainDb;
        audio.event('weather.lightning');
      } else audio.event('weather.gust');
    };

    if (weather.state === 'thunderstorm' && (weather.precipitation ?? 0) >= WEATHER_DATA.lightning.minIntensity) {
      if (age > thunderDurationS || !thunderCues.length) {
        thunderDurationS = Math.max(600, age + 120);
        thunderCues = planThunderCues({
          schedule: lightningSchedule({ seed, revision, durationS: thunderDurationS }),
          listener: { x: 0, z: 0 }, state: weather.state, precipitation: weather.precipitation,
        });
      }
      for (const cue of thunderCues) observe(cue.atS, 'thunder', cue.gainDb);
    }
    if (['showers', 'cold', 'thunderstorm'].includes(weather.state) && weather.wind >= GUST_MIN_WIND) {
      if (gustWind === undefined || Math.abs(weather.wind - gustWind) >= 0.05 || age > gustDurationS || !gusts.length) {
        gustWind = weather.wind;
        gustDurationS = Math.max(600, age + 120);
        gusts = gustSchedule({ seed, revision, wind: gustWind, durationS: gustDurationS });
      }
      for (const gust of gusts) observe(gust.timeS, 'gust');
    }
  }

  return {
    update,
    info: () => ({ revision, fired: { ...fired }, dropped, lastGainDb }),
    dispose() { disposed = true; thunderCues = []; gusts = []; },
  };
}

export function installWeatherSfx({
  audio, getWeather = () => globalThis.__hp?.weather?.rendered,
  raf = globalThis.requestAnimationFrame, caf = globalThis.cancelAnimationFrame, seed = 0,
} = {}) {
  const controller = createWeatherSfx({ audio, seed });
  const params = new URLSearchParams(globalThis.location?.search ?? '');
  const frozen = qaAllowed() && params.get('qa') === '1' && params.get('timefreeze') === '1';
  let disposed = false, frameId;
  function frame() {
    if (disposed) return;
    const sample = getWeather();
    if (sample && !frozen) controller.update(sample, Number.isFinite(sample.now) ? sample.now : Date.now());
    if (!disposed) frameId = raf(frame);
  }
  if (typeof raf === 'function') frameId = raf(frame);
  return {
    info: controller.info,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (frameId !== undefined && typeof caf === 'function') caf(frameId);
      controller.dispose();
    },
  };
}
