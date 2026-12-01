// game/worldclock.js — OWNER: S2. The accelerated option computes dayT from server time
// with js/shared/clock.js dayTAt(serverNow, dayEpoch, dayLength). The default Vietnam mode uses
// js/game_time.js vnDayT(serverNow) instead. dayEpoch remains stable across restarts and is sent in WELCOME / WORLD.
// Weather is a fixed "clear" schedule entry until GĐ4 (the WORLD message
// layout already carries the schedule: kind, intensity, wind, seed, t0, t1).
//
// Service 'worldclock': { dayEpoch, dayLength, now(), dayT(now?), weather(now?), world(now?) → WORLD message object }
import { dayTAt } from '../../../js/shared/clock.js';
import { WEATHER } from '../../../js/shared/protocol.js';
import { gameHourFloat } from '../../../js/shared/v2/clock.js';
import { vnHour } from '../../../js/game_time.js';

export function register(app) {
  const { dayEpoch, dayLength } = app.config;
  const dayMs = dayLength * 1000;
  const phoActive = () => app.has('v2bus');
  const gameHour = (now = app.nowMs()) => gameHourFloat(now);
  const entryAt = (now) => {
    const day = Math.floor((now - dayEpoch) / dayMs);
    return {
      kind: WEATHER.CLEAR, intensity: 0, windDir: 0, windSpeed: 0, seed: Math.imul(day, 2654435761) >>> 0,
      t0: dayEpoch + day * dayMs, t1: dayEpoch + (day + 1) * dayMs,
    };
  };
  app.provide('worldclock', {
    dayEpoch,
    dayLength,
    now: app.nowMs,
    phoActive: phoActive,
    gameHour: gameHour,
    activityHour: (now = app.nowMs()) => phoActive() ? gameHour(now) : vnHour(now),
    dayT: (now = app.nowMs()) => dayTAt(now, dayEpoch, dayLength),
    weather: (now = app.nowMs()) => {
      const w = entryAt(now);
      return { kind: w.kind, intensity: w.intensity, windDir: w.windDir, windSpeed: w.windSpeed, seed: w.seed };
    },
    world: (now = app.nowMs()) => ({ dayEpoch, dayLength, weather: [entryAt(now), entryAt(now + dayMs)] }),
  });
}
