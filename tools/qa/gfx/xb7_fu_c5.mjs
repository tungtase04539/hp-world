/** Controlled coloured kit pedestrian, C5 variant's actual scene/light rig. */
import fs from 'node:fs';
import path from 'node:path';
import { canvasScreenshot } from './clip.mjs';
import { decodePng } from './png.mjs';
import { comparePixels } from './xb7_compare.mjs';
import { surfaceWetness } from './xb7_fu_compare.mjs';

export async function captureC5Pedestrian(page, dir) {
  await page.evaluate(async () => {
    __goldenClock.beginShot(160000); await __hp.golden.apply('C5', 'variant', 'walk');
    __hp.golden.dynamicsVisible(false); await __hp.golden.settle({ minFrames: 6 }); __goldenClock.hold();
  });
  const result = await page.evaluate(async () => {
    const T = __hp.THREE, M = await import('/js/models_kit.js'), g = M.pedestrianGeometry();
    g.setAttribute('aOpt', new T.InstancedBufferAttribute(new Float32Array([M.optWord([], 110)]), 1));
    g.setAttribute('aShirt', new T.InstancedBufferAttribute(new Float32Array([.16, .25, .36]), 3));
    g.setAttribute('aShirt2', new T.InstancedBufferAttribute(new Float32Array([.22, .32, .20]), 3));
    g.setAttribute('aWalk', new T.InstancedBufferAttribute(new Float32Array([0]), 1));
    g.setAttribute('aPhase', new T.InstancedBufferAttribute(new Float32Array([.7]), 1));
    const m = M.kitMaterial({ std: true, walk: 'cpu', shirts: true, name: 'xb7fu_c5_probe' });
    const before = m.onBeforeCompile, key = m.customProgramCacheKey, mode = { value: 0 };
    m.onBeforeCompile = function(s, r) {
      before.call(this, s, r); s.uniforms.xb7fuC5 = mode;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float xb7fuC5;');
      s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
        if(xb7fuC5>.5&&xb7fuC5<1.5)gl_FragColor=vec4(xb7_actorClass==2?239.0/255.0:0.0,0.0,0.0,1.0);
        if(xb7fuC5>1.5)gl_FragColor=vec4(normalize(vNormal*mat3(viewMatrix))*.5+.5,1.0);
      `);
    };
    m.customProgramCacheKey = function() { return key.call(this) + '|xb7fu:c5:1'; };
    const o = new T.InstancedMesh(g, m, 1), c = __hp._aerialCam || __hp.camera, d = c.getWorldDirection(new T.Vector3());
    const p = c.position.clone().addScaledVector(d, 3.5); p.y = __hp.gh(p.x, p.z);
    const matrix = new T.Matrix4().compose(p, new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.atan2(c.position.x - p.x, c.position.z - p.z)), new T.Vector3(1, 1, 1));
    o.setMatrixAt(0, matrix); o.setColorAt(0, new T.Color().setRGB(.24, .28, .32)); o.frustumCulled = false; o.name = 'xb7fu_c5_coloured_ped'; __hp.scene.add(o);
    const points = [];
    for (const x of [-.38, .38]) for (const y of [0, 1.85]) for (const z of [-.2, .2]) points.push(new T.Vector3(x, y, z).applyMatrix4(matrix).project(c));
    const xs = points.map(p => (p.x * .5 + .5) * innerWidth), ys = points.map(p => (.5 - p.y * .5) * innerHeight);
    const roi = [Math.floor(Math.min(...xs)), Math.floor(Math.min(...ys)), Math.ceil(Math.max(...xs) - Math.min(...xs)), Math.ceil(Math.max(...ys) - Math.min(...ys))];
    const r = __hp.renderer;
    window.xb7fuC5 = { o, m, mode, camera: c, previous: { target: r.getRenderTarget(), toneMapping: r.toneMapping, outputColorSpace: r.outputColorSpace } };
    r.setRenderTarget(null); r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.SRGBColorSpace;
    return { scene: __hp.golden.state(), position: p.toArray(), matrix: matrix.toArray(), roi, inputs: { aKitNonzero: Array.from(g.attributes.aKit.array).filter(v => v !== 0).length, vertexColourNonzero: Array.from(g.attributes.color.array).filter(v => v > 0).length, instanceColour: Array.from(o.instanceColor.array), shirt: Array.from(g.attributes.aShirt.array) }, method: 'Controlled actor in actual C5 variant; static world rendered before post, NoToneMapping/sRGB. Program inventories precede diagnostic actor creation.' };
  });
  result.images = {};
  try {
    for (const [name, wet, mode] of [['dry', 0, 0], ['wet', .6, 0], ['mask', 0, 1], ['normal', 0, 2]]) {
      await page.evaluate(({ wet, mode }) => { __goldenClock.hold(); __hp.golden.wetness(wet); xb7fuC5.mode.value = mode; __hp.renderer.clear(true, true, true); __hp.renderer.render(__hp.scene, xb7fuC5.camera); }, { wet, mode });
      const file = `C5_coloured_ped_${name}.png`; await canvasScreenshot(page, path.join(dir, file)); result.images[name] = file;
    }
  } finally {
    await page.evaluate(() => { const p = xb7fuC5; __hp.scene.remove(p.o); p.o.geometry.dispose(); p.m.dispose(); __hp.renderer.setRenderTarget(p.previous.target); __hp.renderer.toneMapping = p.previous.toneMapping; __hp.renderer.outputColorSpace = p.previous.outputColorSpace; __hp.golden.wetness(.6); delete window.xb7fuC5; });
  }
  const image = name => decodePng(fs.readFileSync(path.join(dir, result.images[name]))), mask = image('mask'), normal = image('normal'), ids = [];
  const [x0, y0, width, height] = result.roi;
  for (let yy = Math.max(1, y0); yy < Math.min(mask.height - 1, y0 + height); yy++) for (let x = Math.max(1, x0); x < Math.min(mask.width - 1, x0 + width); x++) {
    const i = yy * mask.width + x;
    if ([-mask.width, -1, 0, 1, mask.width].every(d => mask.data[(i + d) * 4] === 239 && mask.data[(i + d) * 4 + 1] === 0 && mask.data[(i + d) * 4 + 2] === 0)) ids.push(i);
  }
  const c = comparePixels(image('dry'), image('wet'), ids), meanWSurf = ids.reduce((s, i) => s + surfaceWetness(normal.data[i * 4 + 1] / 255 * 2 - 1), 0) / Math.max(1, ids.length);
  const ratio = c.luminanceB / c.luminanceA, predicted = 1 - .3 * meanWSurf;
  result.measurement = { ...c, meanWSurf, ratio, predicted, error: Math.abs(ratio - predicted), pass: ids.length >= 100 && result.inputs.instanceColour.every(v => v > 0) && result.inputs.shirt.every(v => v > 0) && result.inputs.aKitNonzero > 0 && Math.abs(ratio - predicted) <= .06 };
  fs.writeFileSync(path.join(dir, 'C5_coloured_ped.json'), JSON.stringify(result, null, 2));
  return result;
}
