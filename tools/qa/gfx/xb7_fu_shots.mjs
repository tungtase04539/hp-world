/** XB7FU: canonical C1/C5 captures, program inventory and aligned N1 crops. */
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { main } from './golden.mjs';
import { canvasScreenshot } from './clip.mjs';

export async function afterShots({ page, dir }) {
  const result = { views: [], closeups: [] };
  const save = () => fs.writeFileSync(path.join(dir, 'xb7fu.json'), JSON.stringify(result, null, 2));
  const inventory = await page.evaluate(() => ({
    count: __hp.renderer.info.programs.length,
    programs: __hp.renderer.info.programs.map(p => ({ id: p.id, name: p.name, key: p.cacheKey })),
    profile: __hp.gfx?.profile, actors: __hp.gfx?.actors ?? null,
  }));
  result.programs = inventory.count;
  result.profile = inventory.profile;
  result.actors = inventory.actors;
  fs.writeFileSync(path.join(dir, 'programs.json.gz'), gzipSync(JSON.stringify(inventory)));
  save();
  if (process.env.XB7FU_PROGRAMS_ONLY === '1') return;
  for (const scene of ['C1', 'C5']) {
    await page.evaluate(async scene => {
      __goldenClock.beginShot(90000 + Number(scene.slice(1)) * 10000);
      await __hp.golden.apply(scene, 'variant', 'walk');
      __hp.golden.dynamicsVisible(true);
    }, scene);
    const settle = await page.evaluate(() => __hp.golden.settle({ minFrames: 6 }));
    const state = await page.evaluate(() => ({
      state: __hp.golden.state(), programs: __hp.renderer.info.programs.length,
      profile: __hp.gfx?.profile?.id, actors: __hp.gfx?.actors ?? null,
    }));
    const file = `actors_${scene}_variant.png`;
    await canvasScreenshot(page, path.join(dir, file));
    result.views.push({ scene, file, settle, ...state }); save();
  }
  const lamp = await page.evaluate(() => {
    const list = globalThis.__hpProps?.lists?.ornI ?? [];
    return [...list].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0] ?? null;
  });
  if (!lamp) throw Error('XB7FU: original QA lamp list missing');
  result.lamp = { x: lamp.x, z: lamp.z };
  await page.evaluate(() => {
    const before = __hp.scene.onBeforeRender;
    __hp.scene.onBeforeRender = function(...args) { before.apply(this, args); __hp.player.group.visible = true; };
  });
  for (const [name, hour, weather, wet] of [['noon', 12, 'clear', 0], ['night', 21, 'clear', 0], ['rain', 20.5, 'showers', 1]]) {
    const state = await page.evaluate(async ({ lamp, hour, weather, wet }) => {
      __hp.golden.dynamicsVisible(true);
      __hp.teleport(lamp.x + 3, lamp.z, 0, .08, 3);
      __hp.setTime(hour / 24); __hp.weather.force(weather, true); __hp.golden.wetness(wet);
      __hp.player.group.visible = true; __hp.camOcclusion(false); __hp._aerialCam = null;
      const p = __hp.player.group.position;
      __hp.golden.aim({ eye: [lamp.x + 3, p.y + 1.2, lamp.z + 3], target: [lamp.x + 3, p.y + .9, lamp.z], fov: 45 }, { absolute: true });
      __hp.teleport(lamp.x + 3, lamp.z, 0, .08, 3); __hp.player.group.visible = true;
      await __goldenClock.step(1 / 30); __goldenClock.hold();
      const c = __hp._aerialCam || __hp.camera;
      const rect = (half, lo, hi) => {
        const v = [new __hp.THREE.Vector3(p.x - half, p.y + lo, p.z).project(c), new __hp.THREE.Vector3(p.x + half, p.y + hi, p.z).project(c)];
        const x = v.map(a => (a.x * .5 + .5) * innerWidth), y = v.map(a => (.5 - a.y * .5) * innerHeight);
        return [Math.min(...x), Math.min(...y), Math.abs(x[1] - x[0]), Math.abs(y[1] - y[0])];
      };
      const materials = [];
      __hp.player.group.traverse(o => { if (o.isSkinnedMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.push({ name: m.name, type: m.type, roughness: m.roughness, normalMap: !!m.normalMap, roughnessMap: !!m.roughnessMap, map: !!m.map }); });
      return { player: p.toArray(), camera: c.position.toArray(), weather: __hp.weather.rendered, roi: rect(.14, .45, 1.35), crop: rect(.4, 0, 1.85), viewport: { width: innerWidth, height: innerHeight }, materials };
    }, { lamp, hour, weather, wet });
    const file = `N1_${name}.png`;
    await canvasScreenshot(page, path.join(dir, file));
    result.closeups.push({ name, file, ...state }); save();
  }
}

const argv = process.argv.slice(2);
const treeAt = argv.indexOf('--tree'), tree = treeAt < 0 ? process.cwd() : path.resolve(argv[treeAt + 1]);
const files = ['js/gfx/actors/look.js', 'js/gfx/actors/contact.js', 'js/gfx/actors/look_data.js', 'js/models_kit.js', 'js/actor_material.js', 'js/n1_character.js'];
const hashes = Object.fromEntries(files.map(f => [f, createHash('sha256').update(fs.readFileSync(path.join(tree, f))).digest('hex')]));
main(argv, { afterShots: async args => {
  fs.writeFileSync(path.join(args.dir, 'actor_source_hashes.json'), JSON.stringify(hashes, null, 2));
  await afterShots(args);
  if (tree === process.cwd() && argv.includes('gfx2=core,actors')) {
    const { captureC5Pedestrian } = await import('./xb7_fu_c5.mjs');
    await captureC5Pedestrian(args.page, args.dir);
  }
  // Capture the calibration beside a detached baseline once. Candidate-only
  // calibration is the standalone xb7_fu_bench command, before final goldens.
  if (tree !== process.cwd() && argv.includes('gfx2=core,actors') && argv.includes('pc')) {
    const { captureBenchPage } = await import('./xb7_fu_bench.mjs');
    await captureBenchPage(args.page, path.join(args.dir, 'bench'), tree);
  }
} }).then(code => { process.exitCode = code; }).catch(e => { console.error(e.stack); process.exitCode = 1; });
