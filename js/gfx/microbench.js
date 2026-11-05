import * as THREE from 'three';
export const MBENCH_KEY = 'hp3d.gfx.mbench.v1';
export function readBenchCache(storage, { gpu } = {}) {
  try {
    const r = JSON.parse(storage?.getItem(MBENCH_KEY) || 'null');
    return r?.v === 1 && r.gpu === gpu && Number.isFinite(r.score) && r.score >= 0 ? r : null;
  } catch { return null; }
}
export function writeBenchCache(storage, record) { try { storage?.setItem(MBENCH_KEY, JSON.stringify(record)); } catch {} }
const counts = renderer => ({ programs: renderer.info.programs.length, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries });
function makeWorkload(renderer) {
  const oldTarget = renderer.getRenderTarget(), oldAuto = renderer.autoClear;
  const target = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: true });
  const geometry = new THREE.PlaneGeometry(2, 2), box = new THREE.BoxGeometry(.7, 1, .7);
  const fillMaterial = new THREE.RawShaderMaterial({ name: 'X0dBenchFill', depthTest: false, depthWrite: false,
    vertexShader: 'precision highp float; attribute vec3 position; void main(){gl_Position=vec4(position,1.0);}',
    fragmentShader: `precision highp float; void main(){ vec3 c=vec3(gl_FragCoord.xy/512.0,.3);
      for(int i=0;i<24;i++){c=fract(c.yzx*1.71+sin(c.zxy*2.3)*.17+vec3(.1,.2,.3));}
      gl_FragColor=vec4(c,1.0);}` });
  const litMaterial = new THREE.MeshLambertMaterial({ name: 'X0dBenchCity', color: 0x989898 });
  const fill = new THREE.Scene(), city = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, .1, 150);
  const quadCamera = new THREE.Camera();
  fill.add(new THREE.Mesh(geometry, fillMaterial));
  const boxes = new THREE.InstancedMesh(box, litMaterial, 1600), matrix = new THREE.Matrix4();
  for (let i = 0; i < 1600; i++) { matrix.makeScale(1, 1 + (i % 7) * .5, 1); matrix.setPosition(i % 40 - 20, 0, Math.floor(i / 40) - 20); boxes.setMatrixAt(i, matrix); }
  boxes.instanceMatrix.needsUpdate = true;
  city.add(boxes, new THREE.HemisphereLight(0xffffff, 0x444444, 1));
  const light = new THREE.DirectionalLight(0xffffff, 2); light.position.set(10, 20, 5); city.add(light);
  camera.position.set(26, 29, 26); camera.lookAt(0, 0, 0);
  const pixel = new Uint8Array(4);
  return {
    repeat() {
      renderer.autoClear = true; renderer.setRenderTarget(target);
      renderer.render(fill, quadCamera);
      // Preserve the fill so a tiled driver cannot discard it at the city's clear.
      renderer.autoClear = false; renderer.render(city, camera);
      renderer.readRenderTargetPixels(target, 0, 0, 1, 1, pixel);
    },
    dispose() {
      renderer.setRenderTarget(oldTarget); renderer.autoClear = oldAuto;
      boxes.dispose(); geometry.dispose(); box.dispose(); fillMaterial.dispose(); litMaterial.dispose(); target.dispose();
      fill.clear(); city.clear();
    },
  };
}
/** No timer query. Deadline is checked before each synchronous submit/readback.
 * A browser/driver stall inside readPixels cannot be pre-empted by JavaScript.
 */
export async function runMicrobench({ renderer, now = () => performance.now(), workload = () => makeWorkload(renderer), capMs = 400 } = {}) {
  const began = now(), before = renderer ? counts(renderer) : null;
  let work, repetitions = 0, lastMs = 0, aborted, error;
  try {
    work = workload();
    while (repetitions < 12) {
      if (now() - began + lastMs * 1.25 >= Math.min(400, capMs)) { aborted = 'time'; break; }
      const at = now(); work.repeat(); lastMs = now() - at; repetitions++;
      if (now() - began >= Math.min(400, capMs)) { aborted = 'time'; break; }
    }
  } catch (e) { aborted = 'error'; error = String(e.message || e); }
  finally { work?.dispose(); }
  const elapsedMs = now() - began, after = renderer ? counts(renderer) : null;
  return { score: aborted ? 0 : repetitions * 1000 / Math.max(1, elapsedMs) / 100, repetitions, elapsedMs,
    ...(aborted ? { aborted } : {}), ...(error ? { error } : {}), before, after,
    disposed: !before || Object.keys(before).every(key => before[key] === after[key]) };
}
