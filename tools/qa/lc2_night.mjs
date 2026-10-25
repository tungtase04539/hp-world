// Capture Le Chan at four lighting/weather states, three viewpoints, and sample local frame time.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { openGame } from './launch.mjs';

const arg = (key, fallback) => { const i = process.argv.indexOf(`--${key}`); return i < 0 ? fallback : process.argv[i + 1]; };
const port = Number(arg('port', '9920'));
const quality = arg('quality', 'full');
const out = path.resolve(arg('out', 'C:/Users/Admin/hp-world-work/phaseD/fix-lc-ref/night'));
const gpu = process.env.HPW_GPU || 'igpu';
const dir = path.join(out, gpu, quality);
fs.mkdirSync(dir, { recursive: true });
const views = [
  { name: 'near_front', x: -217, z: 164, yaw: 1.69, pitch: -0.20, dist: 12 },
  { name: 'medium_oblique', x: -206.7, z: 156.7, yaw: 1.90, pitch: -0.10, dist: 14 },
  { name: 'far_side', x: -260, z: 205, yaw: -0.59, pitch: -0.06, dist: 18 },
];
const states = [
  { name: 'day', hour: 14, rain: false },
  { name: 'dusk', hour: 17.65, rain: false },
  { name: 'night', hour: 21, rain: false },
  { name: 'night_rain', hour: 21, rain: true },
];
const lightingSource = fs.readFileSync(new URL('../../js/lm/lechan_lights.js', import.meta.url));
const report = { gpuRequested: gpu, quality, lightingSha256: createHash('sha256').update(lightingSource).digest('hex'), shots: [], errors: [], perf: null };
let game;
try {
  game = await openGame({ port, quality, viewport: { width: 1280, height: 720 }, extra: '&timefreeze=1&weather=clear' });
  report.tier = game.tier; report.gpu = game.gpu;
  if (!game.hpReadyMs) throw new Error("game did not boot: " + game.errors.join("; "));
  const pg = game.pg;
  await game.cleanUI();
  await pg.evaluate(() => { __hp.traffic?.setEnabled(false); __hp.camOcclusion?.(false); __hp.player.group.visible = false; });
  for (const state of states) for (const view of views) {
    await pg.evaluate(({ state, view }) => {
      __hp.setTime(state.hour / 24);
      __hp.weather.force(state.rain ? 'showers' : 'clear', true);
      __hp.teleport(view.x - Math.sin(view.yaw) * view.dist, view.z - Math.cos(view.yaw) * view.dist,
        view.yaw, view.pitch, view.dist);
      __hp.player.group.visible = false;
    }, { state, view });
    await pg.waitForTimeout(1100);
    const name = `${state.name}_${view.name}`;
    await pg.screenshot({ path: path.join(dir, `${name}.png`) });
    report.shots.push({ name, ...(await pg.evaluate(() => ({ hour: __hp.dayNight.hours, night: __hp.dayNight.night,
      precipitation: __hp.weather.current?.precipitation, spots: __hp.world.lechanLighting?.lights.length,
      fixtures: [1, 2, 3, 4].every((n) => !!__hp.scene.getObjectByName(`lechan_flood_${n}`)),
      shadowCastingSpots: __hp.world.lechanLighting?.lights.filter((l) => l.castShadow).length,
      spotIntensity: __hp.world.lechanLighting?.lights.map((l) => +l.intensity.toFixed(2)),
      poolsVisible: __hp.world.lechanLighting?.pools.filter((p) => p.visible).length,
      halosVisible: __hp.world.lechanLighting?.halos.filter((h) => h.visible).length,
      tier: __hp.tier, gpu: __hp.gpu }))) });
  }
  for (const [name, hour] of [['fixture_day', 14], ['fixture_night', 21]]) {
    await pg.evaluate((t) => {
      __hp.setTime(t / 24); __hp.weather.force('clear', true);
      __hp.teleport(-226.64, 159.07, 1.90, 0.50, 3);
      __hp.player.group.visible = false;
    }, hour);
    await pg.waitForTimeout(750);
    await pg.screenshot({ path: path.join(dir, `${name}.png`) });
  }
  if (process.env.HPW_FUNCTIONAL_ONLY !== '1') {
  await pg.evaluate(() => { __hp.setTime(21 / 24); __hp.weather.force('clear', true); __hp.teleport(-228.9, 165.4, 1.69, -0.20, 12); });
  await pg.waitForTimeout(1000);
  const sample = () => pg.evaluate(async () => {
    const deltas = []; let last = performance.now();
    for (let i = 0; i < 120; i++) await new Promise((resolve) => requestAnimationFrame(() => {
      const now = performance.now(); if (i >= 20) deltas.push(now - last); last = now; resolve();
    }));
    deltas.sort((a, b) => a - b);
    return { medianMs: +deltas[50].toFixed(2), p95Ms: +deltas[94].toFixed(2) };
  });
  const sampleScene = () => pg.evaluate(() => {
    const r = __hp.renderer, gl = r.getContext(), ms = [];
    for (let i = 0; i < 30; i++) {
      const t = performance.now(); r.render(__hp.scene, __hp.camera); gl.finish();
      if (i >= 5) ms.push(performance.now() - t);
    }
    ms.sort((a, b) => a - b);
    return { medianMs: +ms[12].toFixed(2), p95Ms: +ms[23].toFixed(2) };
  });
  const lc = await pg.evaluateHandle(() => __hp.world.lechanLighting);
  await pg.evaluate(() => { const l = __hp.world.lechanLighting; l._update = l.update; l.update = () => {}; l._update(0, 0);
    for (const spot of l.lights) spot.visible = false; });
  await pg.waitForTimeout(300);
  const before = await sample(), beforeScene = await sampleScene();
  await pg.evaluate(() => { const l = __hp.world.lechanLighting; for (const spot of l.lights) spot.visible = true;
    l.update = l._update; l.update(__hp.dayNight.night, 0); delete l._update; });
  await pg.waitForTimeout(300);
  const after = await sample(), afterScene = await sampleScene();
  await lc.dispose();
  report.perf = { location: 'near_front, 21:00, 1280x720', baseline: 'floodlights disabled in same scene',
    frameIntervals: { before, after }, directSceneRender: { before: beforeScene, after: afterScene } };
  }
  report.errors = [...game.errors];
  for (const shot of report.shots) {
    if (!shot.fixtures || shot.shadowCastingSpots !== 0 || shot.spots !== (shot.tier >= 3 ? 4 : shot.tier === 2 ? 2 : 0))
      report.errors.push(`${shot.name}: fixture/spot tier invariant failed`);
    if (shot.name.startsWith('day_') && (shot.spotIntensity.some((x) => x > 0.01) || shot.poolsVisible || shot.halosVisible))
      report.errors.push(`${shot.name}: lamps not off by day`);
    if (shot.name.startsWith('night_rain_') && shot.halosVisible !== 4)
      report.errors.push(`${shot.name}: rain halos missing`);
  }
} catch (error) {
  report.errors.push(String(error?.stack || error)); process.exitCode = 1;
} finally {
  if (game) await game.close();
  fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
  if (report.errors.length) process.exitCode = 1;
}
