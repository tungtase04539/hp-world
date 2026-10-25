import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './launch.mjs';

const arg = (key, fallback) => { const i = process.argv.indexOf('--' + key); return i < 0 ? fallback : process.argv[i + 1]; };
const out = path.resolve(arg('out', 'C:/Users/Admin/hp-world-work/phaseD/night-parks'));
const quality = arg('quality', 'full'), dir = path.join(out, quality);
fs.mkdirSync(dir, { recursive: true });
const views = [
  { name: 'opera_garden', x: -127, z: 142, yaw: 1.85, pitch: .06, dist: 28 },
  { name: 'lechan_garden', x: -234, z: 166, yaw: 1.90, pitch: .05, dist: 28 },
  { name: 'tambac_bank', x: -950, z: 315, yaw: 3.14, pitch: .55, dist: 55 },
  { name: 'central_garden', x: 312, z: -25, yaw: 1.7, pitch: .06, dist: 28 },
  { name: 'high_strip', x: 280, z: 0, yaw: 1.4, pitch: .55, dist: 520 },
];
const states = [
  { name: 'day', hour: 14, rain: false },
  { name: 'dusk', hour: 17.65, rain: false },
  { name: 'night', hour: 21, rain: false },
  { name: 'night_rain', hour: 21, rain: true },
];
const report = { quality, shots: [], perf: [], errors: [], missing: [] };
let game;
try {
  game = await openGame({ port: Number(arg('port', '9920')), quality, viewport: { width: 1280, height: 720 }, extra: '&timefreeze=1&weather=clear' });
  report.tier = game.tier; report.gpu = game.gpu; report.readyMs = game.hpReadyMs;
  if (!game.hpReadyMs) throw new Error('game did not boot: ' + game.errors.join('; '));
  const pg = game.pg; pg.on('response', r => { if (r.status() >= 400) report.missing.push({ status: r.status(), url: r.url() }); });
  await game.cleanUI();
  await pg.evaluate(() => { __hp.traffic?.setEnabled(false); __hp.camOcclusion?.(false); __hp.player.group.visible = false; });
  const pose = async (view, state) => pg.evaluate(({ v, s }) => {
    __hp.setTime(s.hour / 24); __hp.weather.force(s.rain ? 'showers' : 'clear', true);
    __hp.teleport(v.x, v.z, v.yaw, v.pitch, v.dist);
    __hp.player.group.visible = false;
  }, { v: view, s: state });
  for (const state of states) for (const view of views) {
    await pose(view, state); await pg.waitForTimeout(950);
    const file = state.name + '_' + view.name + '.png';
    await pg.screenshot({ path: path.join(dir, file) });
    const check = await pg.evaluate(() => {
      const n = __hp.world.nightParks, visible = n.meshes.filter(m => m.visible).length;
      return { hour: __hp.dayNight.hours, night: __hp.dayNight.night, tier: __hp.tier, gpu: __hp.gpu,
        trees: n.treeCount, treeZones: n.treeZones, treeByGarden: n.treeByGarden, drawCalls: n.drawCalls, visible,
        instances: n.meshes.map(m => [m.name, m.count]), errors: n.meshes.filter(m => m.castShadow).length };
    });
    report.shots.push({ file, ...check });
    if (state.name === 'day' && check.visible) report.errors.push('day lamps visible: ' + file);
    if (check.drawCalls > 10) report.errors.push('draw call budget exceeded: ' + check.drawCalls);
    if (report.shots.length === 1 && !check.treeZones[1]) report.errors.push('lake bank tree lights missing');
  }
  if (process.env.HPW_FUNCTIONAL_ONLY !== '1') {
  const sample = () => pg.evaluate(async () => {
    const a = []; let last = performance.now();
    for (let i = 0; i < 100; i++) await new Promise(resolve => requestAnimationFrame(() => {
      const t = performance.now(); if (i >= 20) a.push(t - last); last = t; resolve();
    }));
    a.sort((x, y) => x - y);
    return { medianMs: +a[40].toFixed(2), p95Ms: +a[75].toFixed(2), calls: __hp.renderer.info.render.calls };
  });
  const sceneCalls = () => pg.evaluate(() => {
    __hp.renderer.render(__hp.scene, __hp.camera);
    return __hp.renderer.info.render.calls;
  });
  for (const view of views.slice(0, 4)) {
    await pose(view, states[2]); await pg.waitForTimeout(400);
    await pg.evaluate(() => { const n = __hp.world.nightParks; n.savedUpdate = n.update; n.update = () => n.meshes.forEach(m => m.visible = false); n.update(); });
    await pg.waitForTimeout(250); const before = await sample(), beforeSceneCalls = await sceneCalls();
    await pg.evaluate(() => { const n = __hp.world.nightParks; n.update = n.savedUpdate; delete n.savedUpdate; n.update(__hp.dayNight.night, false, __hp.camera, performance.now()); });
    await pg.waitForTimeout(250); const after = await sample(), afterSceneCalls = await sceneCalls();
    const addedCalls = afterSceneCalls - beforeSceneCalls;
    report.perf.push({ view: view.name, before, after, sceneCalls: [beforeSceneCalls, afterSceneCalls], addedCalls });
    if (addedCalls > 10) report.errors.push('draw call budget: ' + view.name + ' +' + addedCalls);
  }
  }
  report.errors.push(...game.errors);
} catch (e) { report.errors.push(String(e.stack || e)); }
finally {
  if (game) await game.close();
  fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(report, null, 2));
}
console.log(JSON.stringify({ quality, tier: report.tier, gpu: report.gpu, shots: report.shots.length, perf: report.perf, errors: report.errors }));
if (report.errors.length) process.exitCode = 1;
