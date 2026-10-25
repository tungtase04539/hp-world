import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './launch.mjs';

const phase = process.argv[2] || 'after';
const quality = process.argv[3] || 'full';
const port = Number(process.env.HPW_FEET_PORT || (phase === 'before' ? 9901 : 9900));
const out = process.env.HPW_FEET_OUT || 'C:/Users/Admin/hp-world-work/phaseD/fix-feet-ref/after';
fs.mkdirSync(out, { recursive: true });
const software = process.env.HPW_FEET_SOFTWARE === '1';
const g = await openGame({ port, quality, viewport: software ? { width: 480, height: 320 } : { width: 960, height: 640 }, seed: 42, software });
try {
  if (!g.hpReadyMs) throw new Error('Game did not start: ' + g.errors.join('; '));
  await g.pg.evaluate(() => document.getElementById('startBtn')?.click());
  await g.pg.waitForTimeout(500);
  await g.cleanUI();
  const spots = await g.pg.evaluate(async () => {
    const h = window.__hp, w = h.world, p = h.pState.pos, road = w.roadNet.surfaceAt;
    const choices = { asphalt: null, sidewalk: null, grass: null };
    for (let x = -45; x <= 45; x += 1.5) for (let z = -50; z <= 55; z += 1.5) {
      const r = road(x, z), gy = w.groundHeight(x, z);
      if (Math.abs(gy - 2) > .2 || h.footprints.blocked(x, z, .6)) continue;
      if (!choices.asphalt && r > .105 && r < .14) choices.asphalt = [x, z];
      if (!choices.sidewalk && r > .245 && r < .255) choices.sidewalk = [x, z];
      if (!choices.grass && r === 0 && Math.hypot(x, z) < 35) choices.grass = [x, z];
    }
    const f = w.lakeRibbon.F.find((v, i) => w.lakeRibbon.dOut[i] > 4 && v.x < -100);
    const lake = f ? [f.x + f.mx * 2, f.z + f.mz * 2] : [-120, 280];
    let plaza = [42, 92];
    const P = [[12,45],[62,58],[78,140],[20,152]];
    const inP = (x,z) => { let yes = false; for (let i = 0, j = 3; i < 4; j = i++) {
      const a=P[i],b=P[j]; if ((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]) yes=!yes;
    } return yes; };
    for (let x = 20; x < 70; x += 2) for (let z = 65; z < 140; z += 2)
      if (inP(x,z) && road(x,z) === 0) plaza = [x,z];
    const { BRIDGE_WAYS } = await import('../../js/terrain.js');
    const b = BRIDGE_WAYS.find(b => b.pts && b.pts.length > 8);
    const bridge = b ? b.pts[Math.floor(b.pts.length / 2)].slice(0, 2) : [-500, -470];
    return { ...choices, lake, plaza, bridge };
  });
  const names = process.argv[4] ? [process.argv[4]] : ['asphalt', 'sidewalk', 'grass', 'lake', 'plaza', 'bridge'];
  const results = [];
  for (const name of names) {
    const pos = spots[name];
    if (!pos) throw new Error('No spot found: ' + name);
    await g.pg.evaluate(([x, z]) => { window.__hp.teleport(x, z, 0, 0, 4); }, pos);
    await g.pg.waitForTimeout(850);
    const result = await g.pg.evaluate(([x, z, name]) => {
      const h = window.__hp, w = h.world, base = w.surfaceY(x, z, h.pState.pos.y);
      const expected = w.footSurfaceY ? w.footSurfaceY(x, z, h.pState.pos.y) :
        Math.max(base, Math.max(w.groundHeightNoDeck(x, z), 2) + w.roadNet.surfaceAt(x, z),
          name === 'lake' ? 2.27 : -Infinity, name === 'plaza' ? 2.045 : -Infinity);
      if (!w.footSurfaceY) h.player.group.position.y = base; // baseline render with the gameplay ground anchor
      const visual = h.player.group.position.y;
      const groupXZ = [h.player.group.position.x, h.player.group.position.z];
      h.player.group.position.x = x; h.player.group.position.z = z;
      const cam = h.camera;
      cam.position.set(x + 1.35, expected + .68, z + 2.25);
      cam.lookAt(x, expected + .35, z);
      h.player.group.updateMatrixWorld(true);
      const box = new h.THREE.Box3().setFromObject(h.player.group, true);
      const boxInfo = { min: box.min.toArray(), max: box.max.toArray(),
        projected: new h.THREE.Vector3(x, expected + .8, z).project(cam).toArray() };
      h.renderer.render(h.scene, cam);
      return { x, z, base, expected, visual, errorM: visual - expected, groupXZ,
        groupVisible: h.player.group.visible, n1: h.player.n1Status(), boxInfo,
        road: w.roadNet.surfaceAt(x, z), png: h.renderer.domElement.toDataURL('image/png') };
    }, [...pos, name]);
    const png = result.png.split(',')[1]; delete result.png;
    fs.writeFileSync(path.join(out, `${phase}_${quality}_${name}.png`), Buffer.from(png, 'base64'));
    results.push({ name, ...result });
  }
  const motion = phase === 'after' ? await g.pg.evaluate(async () => {
    const h = window.__hp, rig = h.player, out = [];
    for (const gender of ['male', 'female']) {
      rig.setGender(gender); await rig.ready;
      for (const [clip, speed] of [['Idle', 0], ['Walk', 3], ['Run', 7]]) {
        rig.animate(.16, speed / 7, 0, speed);
        for (let i = 0; i < 8; i++) rig.tickN1(.16);
        rig.group.updateMatrixWorld(true);
        const box = new h.THREE.Box3().setFromObject(rig.group, true);
        out.push({ gender, clip, lod: rig.n1Status().lod,
          soleErrorM: box.min.y - rig.group.position.y });
      }
    }
    return out;
  }) : [];
  const data = { phase, quality, tier: g.tier, gpu: g.gpu, errors: g.errors, spots: results, motion };
  fs.writeFileSync(path.join(out, `${phase}_${quality}.json`), JSON.stringify(data, null, 2));
  console.log(JSON.stringify(data));
  if (g.errors.length) process.exitCode = 1;
} finally { await g.close(); }
