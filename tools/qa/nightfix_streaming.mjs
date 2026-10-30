import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createCityxLoader} from '../../js/cityx_loader.js';
import {cityxSelect, cityxKey, cityxTileCost, CITYX_TILE, CITYX_FADE_SECONDS} from '../../js/cityx_policy.js';
import {cityxSelect as originalSelect} from '../../tests/fixtures/cityx_original_policy.mjs';
import {manualClock, flushMicrotasks} from '../../tests/helpers/cityx_clock.mjs';
export const manifest = JSON.parse(fs.readFileSync(new URL('../../content/cityx/manifest.json', import.meta.url)));
export const simulation = Object.freeze({fps: 60, selectMs: 250, ioMs: 1500, buildSteps: 10, stepMs: .25, warmupMs: 15000,
  circleMs: 285000, radius: 5, angularSpeed: .45, walkStart: 1650, walkEnd: 3600, walkZ: 2475, walkSpeed: 3, fadeMs: CITYX_FADE_SECONDS * 1000});
export async function simulateStreaming(tier, route, original = false) {
  const clock = manualClock(), keys = new Set(manifest.tiles.map(t => t.key));
  const loads = {}, requests = {}, alive = new Set(), retirements = new Map(), peak = {triangles: 0, bytes: 0, calls: 0, resident: 0};
  let ownMissingFrames = 0, ownMissingTicks = 0, sampledFrames = 0, disposed = 0, serial = 0;
  const s = simulation, end = s.warmupMs + (route === 'circle' ? s.circleMs : (s.walkEnd - s.walkStart) / s.walkSpeed * 1000);
  const loader = createCityxLoader({tier, tiles: manifest.tiles, now: clock.now,
    setTimer: clock.setTimer, clearTimer: clock.clearTimer, select: original ? originalSelect : cityxSelect,
    load(tile, signal) {
      if (clock.now() >= s.warmupMs) requests[tile.key] = (requests[tile.key] || 0) + 1;
      return new Promise((resolve, reject) => {
        const timer = clock.setTimer(() => { signal.removeEventListener('abort', abort); resolve({}); }, s.ioMs);
        function abort() { clock.clearTimer(timer); const e = Error('cancelled'); e.name = 'AbortError'; reject(e); }
        signal.addEventListener('abort', abort, {once: true});
      });
    },
    build: function* (tile) {
      let complete = false; const id = ++serial; alive.add(id);
      const value = {dispose() { if (!alive.delete(id)) throw Error('double dispose'); disposed++; }};
      try {
        for (let i = 0; i < s.buildSteps; i++) { clock.work(s.stepMs); yield; }
        complete = true; return {value, cost: original ? tile.tierCosts[tier] : cityxTileCost(tile, tier)};
      } finally { if (!complete) value.dispose(); }
    },
    publish(key) { if (clock.now() >= s.warmupMs) loads[key] = (loads[key] || 0) + 1; },
    retire: original ? null : (key, value, done) => { retirements.set(key, clock.setTimer(() => { retirements.delete(key); done(); }, s.fadeMs)); },
    restore(key) { clock.clearTimer(retirements.get(key)); retirements.delete(key); },
    remove(key, value) { clock.clearTimer(retirements.get(key)); retirements.delete(key); value.dispose(); },
  });
  for (let frame = 0; frame * 1000 / s.fps < end; frame++) {
    const at = frame * 1000 / s.fps, seconds = Math.max(0, at - s.warmupMs) / 1000;
    clock.advance(at); await flushMicrotasks();
    const p = route === 'circle'
      ? {x: 4.5 * CITYX_TILE + s.radius * Math.cos(seconds * s.angularSpeed), z: 3.5 * CITYX_TILE + s.radius * Math.sin(seconds * s.angularSpeed)}
      : {x: s.walkStart + seconds * s.walkSpeed, z: s.walkZ};
    const tick = frame % (s.selectMs * s.fps / 1000) === 0;
    if (tick) loader.update(p, {...p, x: p.x + 6, z: p.z + 8, y: 8});
    await flushMicrotasks(); loader.pump();
    const stats = loader.stats();
    for (const key of Object.keys(peak)) peak[key] = Math.max(peak[key], stats[key]);
    for (const key of ['triangles', 'bytes', 'calls']) if (stats[key] > stats.budget[key]) throw Error(`budget overflow: ${key}`);
    if (at >= s.warmupMs && keys.has(cityxKey(p.x, p.z))) {
      sampledFrames++; const missing = !stats.keys.includes(cityxKey(p.x, p.z));
      ownMissingFrames += +missing; if (tick) ownMissingTicks += +missing;
    }
  }
  const stats = loader.stats(); loader.dispose(); await flushMicrotasks();
  if (alive.size || clock.timers.size) throw Error('simulation leaked a value or timer');
  return {tier, route, original, loads, requests, maxLoads: Math.max(0, ...Object.values(loads)),
    totalLoads: Object.values(loads).reduce((a, b) => a + b, 0), ownMissingFrames, ownMissingTicks, sampledFrames,
    disposed, peak, stats};
}
export async function streamingEvidence() {
  const rows = [];
  for (const tier of [0, 1, 2, 3]) for (const route of ['circle', 'walk']) {
    rows.push({tier, route, before: await simulateStreaming(tier, route, true), after: await simulateStreaming(tier, route)});
  }
  return {simulation, rows};
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const index = process.argv.indexOf('--out'), out = index >= 0 ? process.argv[index + 1] : null;
  if (!out || out.startsWith('--')) throw Error('Required argument: --out');
  const evidence = await streamingEvidence(); fs.writeFileSync(out, JSON.stringify(evidence, null, 2) + '\n');
  console.log(JSON.stringify(evidence.rows.map(r => ({tier: r.tier, route: r.route,
    maxLoads: [r.before.maxLoads, r.after.maxLoads], missing: [r.before.ownMissingFrames, r.after.ownMissingFrames]}))));
}
