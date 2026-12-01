/** Two host art-review frames; QA actors only, ordinary world lighting/post. */
import fs from 'node:fs';
import path from 'node:path';
import { canvasScreenshot } from './clip.mjs';
import { pixelStats } from './png.mjs';

export async function captureLookCheck(page, dir) {
  const result = { purpose: 'Windscreen + authored navy trousers at 10:00 and 21:00; visual review only', frames: [] };
  try {
    for (const hour of [10, 21]) {
      const state = await page.evaluate(async hour => {
        __goldenClock.beginShot(180000 + hour * 1000);
        await __hp.golden.apply('C1', 'main', 'walk');
        __hp.golden.dynamicsVisible(false);
        __hp.setTime(hour / 24); __hp.weather.force('clear', true); __hp.golden.wetness(0);
        __hp.camOcclusion(false);
        if (!window.xb7fufuLook) {
          const T = __hp.THREE, M = await import('/js/models_kit.js');
          const camera = __hp._aerialCam || __hp.camera;
          const p = camera.position.clone().addScaledVector(camera.getWorldDirection(new T.Vector3()), 8);
          p.y = __hp.gh(p.x, p.z);
          const owned = [], inputs = [];
          for (const [type, dx, seed] of [['hatch', -.65, 7], ['pedestrian', .9, 110]]) {
            const g = type === 'pedestrian' ? M.pedestrianGeometry() : M.carGeometry(type);
            for (const [name, values, size] of [['aOpt', [M.optWord([], seed)], 1], ['aShirt', [.16, .25, .36], 3], ['aShirt2', [.22, .32, .20], 3], ['aWalk', [0], 1], ['aPhase', [.7], 1]]) g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(values), size));
            const m = M.kitMaterial({ std: true, walk: type === 'pedestrian' ? 'cpu' : 'none', shirts: true, name: 'xb7fufu_look_' + type });
            const before = m.onBeforeCompile, key = m.customProgramCacheKey;
            m.onBeforeCompile = function(s, r) {
              before.call(this, s, r);
              s.uniforms.uKit_bot = { value: M.PAL.bot.map(() => new T.Color(0x1f2a3e)) };
            };
            m.customProgramCacheKey = function() { return key.call(this) + '|xb7fufu:navy'; };
            const o = new T.InstancedMesh(g, m, 1), pos = p.clone(); pos.x += dx;
            o.setMatrixAt(0, new T.Matrix4().makeTranslation(pos.x, pos.y, pos.z));
            o.setColorAt(0, new T.Color().setRGB(.24, .28, .32));
            o.receiveShadow = true; o.castShadow = true; o.frustumCulled = false;
            o.name = 'xb7fufu_look_' + type; __hp.scene.add(o); owned.push(o);
            inputs.push({ type, position: pos.toArray(), seed, instanceColour: Array.from(o.instanceColor.array), shirt: [.16, .25, .36], bottom: '#1f2a3e' });
          }
          window.xb7fufuLook = { p, owned, inputs };
        }
        const { p, inputs } = xb7fufuLook;
        // A slightly elevated front view shows the windscreen and both trouser
        // legs. Fit the same subjects in landscape and portrait without crops.
        const portrait = innerHeight > innerWidth, distance = portrait ? 8.8 : 6.5;
        __hp.golden.aim({ eye: [p.x + 1.0, p.y + 2.5, p.z + distance], target: [p.x, p.y + .95, p.z], fov: 42 }, { absolute: true });
        const settle = await __hp.golden.settle({ minFrames: 6 });
        const c = __hp._aerialCam || __hp.camera;
        return { hour, settle, inputs, eye: c.position.toArray(), tier: __hp.tier, gpu: __hp.gpu, profile: __hp.gfx?.profile, viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio }, golden: __hp.golden.state() };
      }, hour);
      const file = `look_${hour === 10 ? '10' : '21'}00.png`;
      await canvasScreenshot(page, path.join(dir, file));
      const stats = pixelStats(fs.readFileSync(path.join(dir, file)));
      result.frames.push({ file, pixelStats: stats, ...state });
      fs.writeFileSync(path.join(dir, 'look_check.json'), JSON.stringify(result, null, 2));
      if (stats.std < 4 || stats.colors < 16) throw Error('XB7FUFU look-check image is blank');
      if (!state.settle.settled) throw Error('XB7FUFU look-check did not settle');
    }
  } finally {
    await page.evaluate(() => {
      if (!window.xb7fufuLook) return;
      for (const o of xb7fufuLook.owned) { __hp.scene.remove(o); o.geometry.dispose(); o.material.dispose(); }
      delete window.xb7fufuLook;
    });
  }
}
