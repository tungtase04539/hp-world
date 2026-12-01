import * as THREE from 'three';
import * as base from '/__nx72_base__/servings.js';
import * as candidate from '/js/jobs4/food/servings.js';
import { describeServing, measureNormals, assertNormals, snapshot } from './geometry.mjs';

const check = (ok, message) => { if (!ok) throw new Error(message); };
const table = await (await fetch('/content/v2/jobs_food_look.json')).json();
const canvas = document.querySelector('canvas');
// One explicit WebGL2 context is passed to the only renderer in this page.
const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, preserveDrawingBuffer: true });
check(gl, 'WebGL2 unavailable');
const renderer = new THREE.WebGLRenderer({ canvas, context: gl });
renderer.setPixelRatio(1); renderer.setSize(800, 640, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#282C31');
const camera = new THREE.PerspectiveCamera(35, 800 / 640, 0.01, 10);
camera.position.set(0.36, 0.34, 0.49); camera.lookAt(0, 0.04, 0); camera.updateMatrixWorld(true);
const light = new THREE.DirectionalLight('#FFFFFF', 3);
light.position.set(0.25, 0.6, 0.4); light.target.position.set(0, 0, 0); scene.add(light, light.target);
const ext = gl.getExtension('WEBGL_debug_renderer_info');
const info = {
  webgl2: renderer.capabilities.isWebGL2,
  renderer: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
  vendor: gl.getParameter(ext ? ext.UNMASKED_VENDOR_WEBGL : gl.VENDOR),
  version: gl.getParameter(gl.VERSION), shadingLanguage: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
  maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE), threeRevision: THREE.REVISION,
  renderingContexts: 1, renderers: 1,
};
function setup() {
  scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  return {
    viewport: [canvas.width, canvas.height], pixelRatio: renderer.getPixelRatio(),
    camera: { position: camera.position.toArray(), target: [0, 0.04, 0], fov: camera.fov, near: camera.near, far: camera.far, aspect: camera.aspect, world: camera.matrixWorld.toArray(), projection: camera.projectionMatrix.toArray() },
    light: { type: light.type, position: light.position.toArray(), target: light.target.position.toArray(), colour: light.color.toArray(), intensity: light.intensity },
    toneMapping: renderer.toneMapping, exposure: renderer.toneMappingExposure, outputColourSpace: renderer.outputColorSpace,
  };
}
const fixedSetup = setup(), before = new Map();
const memory = () => ({ ...renderer.info.memory, programs: renderer.info.programs.length });
async function hash(array) {
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(array.buffer, array.byteOffset, array.byteLength));
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
}
let current;
let disposedServings = 0;
function disposeCurrent() {
  if (current) {
    current.serving.dispose(); current.serving.dispose(); current = null; disposedServings++;
    renderer.renderLists.dispose();
  }
  const resources = memory();
  check(resources.geometries === 0 && resources.textures === 0 && resources.programs === 0, 'serving GPU resources leaked: ' + JSON.stringify(resources));
  check(scene.children.length === 2, 'serving object leaked');
  return { ...resources, disposedServings };
}
async function renderCase({ version, foodId, profile, state }) {
  check(!current, 'previous serving must be disposed before the next build');
  check(version === 'base' || version === 'candidate', 'unknown version');
  const key = `${profile}/${foodId}/${state}`;
  const descriptor = describeServing((version === 'base' ? base : candidate).buildFoodServing, table, { foodId, profile, look: 'rat_kheo' });
  current = descriptor;
  const { serving, geometry, vesselVertices } = descriptor;
  const identities = [geometry, descriptor.material, ...Object.values(geometry.attributes)];
  const previousVersion = geometry.attributes.normal.version;
  check(serving.setState({ state }).ok, 'state rejected');
  check(identities.every((value, i) => value === [descriptor.mesh.geometry, descriptor.mesh.material, ...Object.values(geometry.attributes)][i]), 'state replaced a resource');
  const measured = measureNormals(THREE, descriptor, state);
  if (version === 'candidate') {
    assertNormals(measured, key);
    check(geometry.attributes.normal.version === previousVersion + 1, 'normal upload version did not advance');
  }
  const arrays = snapshot(geometry), hashes = {};
  for (const [name, array] of Object.entries(arrays)) hashes[name] = await hash(array);
  const vesselHashes = {};
  for (const [name, array] of Object.entries(arrays)) vesselHashes[name] = await hash(array.subarray(0, vesselVertices * 3));
  const stateSetup = setup();
  check(JSON.stringify(stateSetup) === JSON.stringify(fixedSetup), 'camera/light/projection/exposure changed');
  scene.add(serving.object); renderer.info.reset(); renderer.render(scene, camera); gl.finish();
  check(renderer.info.render.calls === 1 && renderer.info.render.triangles === measured.triangles, 'render count mismatch');
  check(gl.getError() === gl.NO_ERROR, 'WebGL error');
  const pixels = new Uint8Array(canvas.width * canvas.height * 4);
  gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  check(gl.getError() === gl.NO_ERROR, 'pixel read error');
  let comparison = null;
  if (version === 'base') before.set(key, { hashes, vesselHashes, pixels, vertices: measured.vertices, triangles: measured.triangles });
  else {
    const baseline = before.get(key); check(baseline, 'missing base pair');
    for (const name of ['position', 'color']) check(hashes[name] === baseline.hashes[name], 'base/candidate changed ' + name);
    check(JSON.stringify(vesselHashes) === JSON.stringify(baseline.vesselHashes), 'base/candidate vessel bytes differ');
    check(measured.vertices === baseline.vertices && measured.triangles === baseline.triangles, 'base/candidate counts differ');
    let changedPixels = 0, maxChannel = 0, sumAbsolute = 0;
    for (let at = 0; at < pixels.length; at += 4) {
      let changed = false;
      for (let k = 0; k < 3; k++) {
        const difference = Math.abs(pixels[at + k] - baseline.pixels[at + k]);
        changed ||= difference > 0; maxChannel = Math.max(maxChannel, difference); sumAbsolute += difference;
      }
      if (changed) changedPixels++;
    }
    comparison = { changedPixels, maxChannel, meanAbsoluteRGB: sumAbsolute / (canvas.width * canvas.height * 3), positionsIdentical: true, coloursIdentical: true, vesselIdentical: true, countsIdentical: true };
    if ((foodId === 'banh_ran' && state === 'eaten') || (foodId === 'chao_ca' && state === 'raw')) check(changedPixels > 0, 'direction correction must be visible in the paired pixels');
    before.delete(key);
  }
  return { version, foodId, profile, state, look: 'rat_kheo', measured, hashes, vesselHashes, pixelSHA256: await hash(pixels), setup: stateSetup, resources: memory(), render: { ...renderer.info.render }, comparison };
}
window.nx72 = {
  info, setup: fixedSetup, renderCase, disposeCurrent,
  shutdown() { const resources = disposeCurrent(); check(before.size === 0, 'unpaired base capture'); renderer.dispose(); renderer.forceContextLoss(); return { resources, renderers: 1, renderingContexts: 1, disposedServings }; },
};
