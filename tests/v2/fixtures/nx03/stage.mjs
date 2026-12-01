import * as THREE from 'three';
import { createPortProps as candidateProps } from '../../../../js/jobs4/port/props.js';
import { createPortProps as baseProps } from '/__base/js/jobs4/port/props.js';
import { createMaterialLibrary } from '../../../../js/gfx/materials/library.js';
import { createPortMaterialPort } from '../../../../js/jobs4/port/material_port.js';
import { materialIds, meshList, census } from './fixture.mjs';
const catalog = await fetch('/content/gfx/materials.json').then(r => r.json());
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setSize(640, 360); renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
document.body.append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 640 / 360, .1, 250);
scene.background = new THREE.Color('#7d95a9');
const hemi = new THREE.HemisphereLight(0xdce9ff, 0x69645a, 2.2), key = new THREE.DirectionalLight(0xffedcc, 3.1);
key.position.set(-12, 25, -18); scene.add(hemi, key);
const state = { props: null, lib: null, port: null, profile: null, route: null, night: false, ledger: [], compiled: [], hooks: [] };
function resources(props) {
  const list = meshList(props.root), geometries = new Set(list.map(m => m.geometry)), clones = new Set(list.map(m => m.material).filter(m => m.customProgramCacheKey().includes('|nx03')));
  const textures = new Set(list.flatMap(m => [m.material.map, m.material.normalMap]).filter(Boolean));
  const track = { geometry: [geometries.size, 0], texture: [textures.size, 0], clone: [clones.size, 0], instance: [list.filter(m => m.isInstancedMesh).length, 0] };
  for (const [items, label] of [[geometries, 'geometry'], [textures, 'texture'], [clones, 'clone'], [list.filter(m => m.isInstancedMesh), 'instance']]) for (const item of items) item.addEventListener('dispose', () => track[label][1]++);
  return track;
}
function populate(props) {
  props.container({ instances: [{ position: [-6, 0, -1.5], colour: 'port.ctr_red' }, { position: [-1.8, 0, -1.5], colour: 'port.ctr_blue', yaw: Math.PI }] });
  props.container({ size: 'c40', instances: [{ position: [5.5, 0, 1.5], colour: 'port.ctr_green' }] });
  props.quay({ lengthM: 30, widthM: 16 }); return props;
}
function instrument(props) {
  for (const material of new Set(meshList(props.root).map(m => m.material))) {
    const prior = material.onBeforeCompile, priorKey = material.customProgramCacheKey, cacheKey = priorKey.call(material);
    state.hooks.push(() => { material.onBeforeCompile = prior; material.customProgramCacheKey = priorKey; });
    material.customProgramCacheKey = () => cacheKey;
    // Restore after the next actual compile; this is private probe instrumentation.
    material.onBeforeCompile = function(shader, ...args) {
      prior.call(this, shader, ...args);
      state.compiled.push({ key: material.customProgramCacheKey(), vertex: shader.vertexShader, fragment: shader.fragmentShader,
        uniforms: Object.keys(shader.uniforms).filter(k => /gfx|nx03/i.test(k)) });
      material.onBeforeCompile = prior;
    };
  }
}
async function render(view = 'overview') {
  if (view === 'iso') { camera.position.set(13, 8, -19); camera.lookAt(-1, 1.2, -1); }
  else if (view === 'fenders') { camera.position.set(4, 4, -21); camera.lookAt(0, -.3, -6.7); }
  else { camera.position.set(22, 14, -30); camera.lookAt(0, -.3, 0); }
  scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  await renderer.compileAsync(scene, camera); renderer.render(scene, camera);
  const gl = renderer.getContext(), pixels = new Uint8Array(640 * 360 * 4);
  gl.readPixels(0, 0, 640, 360, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  return { pixels: Array.from(pixels), memory: { ...renderer.info.memory }, render: { calls: renderer.info.render.calls, tris: renderer.info.render.triangles },
    programs: renderer.info.programs.map(p => ({ key: p.cacheKey, runnable: p.diagnostics?.runnable ?? true, used: p.usedTimes })) };
}
async function clear() {
  if (!state.props) return;
  const { props, port, route, profile } = state, tracking = props._tracking;
  for (const undo of state.hooks.splice(0)) undo();
  props.root.removeFromParent(); props.value.dispose(); props.value.dispose(); state.props = null;
  renderer.render(scene, camera);
  state.ledger.push({ route, profile, tracking, after: props.value.stats(), port: port?.stats(), memory: { ...renderer.info.memory }, programs: renderer.info.programs.length });
}
async function setup(profile) {
  await clear(); state.port?.dispose(); state.lib?.dispose(); renderer.render(scene, camera);
  state.lib = createMaterialLibrary({ renderer, profile, catalog, capacities: 4 }); await state.lib.ready;
  state.port = await createPortMaterialPort({ library: state.lib, profile, materialIds }); state.profile = profile;
}
async function build({ profile = 'T1', route = 'port', night = false }) {
  if (profile !== state.profile) await setup(profile); else await clear();
  state.route = route; state.night = night;
  const factory = route === 'base' ? baseProps : candidateProps;
  const props = populate(factory({ profile, ...(route === 'port' ? { materialPort: state.port } : {}) }));
  const _tracking = resources(props); state.props = { value: props, root: props.root, _tracking }; scene.add(props.root); instrument(props);
  scene.background.set(night ? '#101b30' : '#7d95a9'); hemi.intensity = night ? .8 : 2.2; key.intensity = night ? 1.1 : 3.1;
  key.color.set(night ? '#a9c3ff' : '#ffedcc'); state.lib.wet.set(night ? .65 : 0);
  return { counts: census(props.root), stats: props.stats(), port: state.port.stats(), keys: meshList(props.root).map(m => m.material.customProgramCacheKey()),
    iso: meshList(props.root).filter(m => m.name === 'iso-shells').map(m => ({ map: m.material.map?.name, normal: m.material.normalMap?.name ?? null,
      colors: m.instanceColor ? Array.from(m.instanceColor.array) : Array.from(m.geometry.attributes.gfxTint?.array ?? []),
      layers: Array.from(m.geometry.attributes.gfxLayer?.array ?? []) })) };
}
async function sharedLifetime() {
  await clear();
  const a = populate(candidateProps({ profile: state.profile, materialPort: state.port }));
  const b = populate(candidateProps({ profile: state.profile, materialPort: state.port }));
  scene.add(a.root, b.root); a.dispose(); state.port.dispose();
  await renderer.compileAsync(scene, camera); renderer.render(scene, camera);
  const surviving = { ...state.port.stats(), counts: census(b.root), renderCalls: renderer.info.render.calls };
  b.dispose(); state.port.dispose(); renderer.render(scene, camera);
  return { surviving, done: state.port.stats(), pools: state.lib.stats().pools.map(p => [p.key, p.used]), memory: { ...renderer.info.memory } };
}
async function shutdown() {
  await clear(); state.port?.dispose(); state.lib?.dispose(); renderer.render(scene, camera);
  return { ledger: state.ledger, compiled: state.compiled, memory: { ...renderer.info.memory }, programs: renderer.info.programs.map(p => p.cacheKey) };
}
const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
window.nx03Probe = { build, render, clear, setup, sharedLifetime, shutdown,
  info: { gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), revision: THREE.REVISION, webgl2: renderer.capabilities.isWebGL2 } };
