/** XB7FU: canonical C1/C5 captures, program inventory and aligned N1 crops. */
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { main as goldenMain, parseArgs, makePlan, runCapture } from './golden.mjs';
import { loadScenes, validateScenes } from './golden_lib.mjs';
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
      __hp.player.group.traverse(o => { if (o.isSkinnedMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.push({ name: m.name, type: m.type, roughness: m.roughness, normalMap: !!m.normalMap, roughnessMap: !!m.roughnessMap, map: !!m.map, receiveShadow: o.receiveShadow }); });
      return { player: p.toArray(), camera: c.position.toArray(), weather: __hp.weather.rendered, roi: rect(.14, .45, 1.35), crop: rect(.4, 0, 1.85), viewport: { width: innerWidth, height: innerHeight }, tier: __hp.tier, gpu: __hp.gpu, shadowMapEnabled: __hp.renderer.shadowMap.enabled, materials };
    }, { lamp, hour, weather, wet });
    const file = `N1_${name}.png`;
    await canvasScreenshot(page, path.join(dir, file));
    result.closeups.push({ name, file, ...state }); save();
  }
}

export async function shotPlan(argv) {
  const lookCheck = argv.includes('--look-check');
  const o = parseArgs(argv.filter(a => a !== '--look-check'));
  if (o.env === 'host' && !(Number.isInteger(o.port) && ((o.port >= 18220 && o.port <= 18239) || (o.port >= 18270 && o.port <= 18279)))) throw Error('XB7 host port must be 18220–18239 or 18270–18279');
  const root = pathToFileURL(o.tree + path.sep);
  const data = await loadScenes(new URL('tools/qa/gfx/golden_scenes.json', root));
  // The shared golden URL helper owns its older host range. Build its ordinary
  // host plan, then change only the origin port; viewport/DPR/tier stay host.
  const plan = makePlan(data, { ...o, port: o.env === 'host' ? 18270 : o.port }, o.views ? JSON.parse(fs.readFileSync(o.views, 'utf8')) : null);
  const url = new URL(plan.url); url.port = String(o.port); plan.url = url.href; plan.port = o.port;
  if (lookCheck) { plan.shots = []; plan.clips = []; }
  return { options: o, plan, sceneData: data, lookCheck };
}

export async function resolvePlaywrightPath() {
  if (process.env.PW_PATH) return process.env.PW_PATH;
  const boxPath = '/usr/local/lib/node_modules/playwright-core/index.mjs';
  if (fs.existsSync(boxPath)) return boxPath;
  // Same host lookup as the shared launcher (main checkout for fresh snapshots).
  return (await import('../pw.mjs')).PW_URL;
}

export async function main(argv = process.argv.slice(2)) {
  if (argv.includes('--compare')) return goldenMain(argv);
  const { options: o, plan, sceneData, lookCheck } = await shotPlan(argv);
  const root = pathToFileURL(o.tree + path.sep);
  const { LM, ROADS_DT } = await import(new URL('js/mapdata.js', root));
  const [{ decodeRB }, { RB_B64 }] = await Promise.all(['js/buildings_data.js', 'js/buildings_real.js'].map(f => import(new URL(f, root))));
  const problems = validateScenes(sceneData, { LM, roads: ROADS_DT, footprints: decodeRB(RB_B64) });
  if (problems.length) throw Error(problems.join('\n'));
  if (o.plan) { const { data, ...printable } = plan; console.log(JSON.stringify(printable, null, 2)); return 0; }
  // Set before launch.mjs lazily imports pw.mjs. No local node_modules required.
  process.env.PW_PATH = await resolvePlaywrightPath();
  const files = ['js/gfx/actors/look.js', 'js/gfx/actors/contact.js', 'js/gfx/actors/look_data.js', 'js/models_kit.js', 'js/actor_material.js', 'js/n1_character.js'];
  const hashes = Object.fromEntries(files.map(f => [f, createHash('sha256').update(fs.readFileSync(path.join(o.tree, f))).digest('hex')]));
  const result = await runCapture(o, plan, { afterShots: async args => {
    fs.writeFileSync(path.join(args.dir, 'actor_source_hashes.json'), JSON.stringify(hashes, null, 2));
    if (lookCheck) {
      const { captureLookCheck } = await import('./xb7_fufu_look_check.mjs');
      await captureLookCheck(args.page, args.dir); return;
    }
    await afterShots(args);
    if (process.env.XB7FUFU_SKIP_EXTRA === '1' || process.env.XB7FU_PROGRAMS_ONLY === '1') return;
    if (o.tree === process.cwd() && o.flags === 'gfx2=core,actors') {
      const { captureC5Pedestrian } = await import('./xb7_fu_c5.mjs');
      await captureC5Pedestrian(args.page, args.dir);
    }
    if (o.tree !== process.cwd() && o.flags === 'gfx2=core,actors' && o.render === 'pc') {
      const { captureBenchPage } = await import('./xb7_fu_bench.mjs');
      await captureBenchPage(args.page, path.join(args.dir, 'bench'), o.tree);
    }
  } });
  const dir = path.join(o.out, o.label + '-' + o.render), reviewFile = path.join(dir, 'look_check.json');
  const reviewFrames = lookCheck && fs.existsSync(reviewFile) ? JSON.parse(fs.readFileSync(reviewFile)).frames.length : undefined;
  console.log(JSON.stringify({ out: dir, images: result.images.length, reviewFrames, failures: result.failures.length, wallSeconds: result.wallSeconds }));
  return result.failures.length ? 1 : 0;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then(code => { process.exitCode = code; }).catch(e => { console.error(e.stack); process.exitCode = 1; });
