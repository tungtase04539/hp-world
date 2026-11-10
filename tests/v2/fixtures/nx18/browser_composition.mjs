import * as THREE from 'three';
import { consumers, makeTasks, materialIds, drawables, census } from './inputs.mjs';
import { setup, drain, capacities } from './library.mjs';
import { createCraneState } from '../../../../js/shared/v2/jobs/port/crane_physics.js';
import { initialWeldState } from '../../../../js/shared/v2/jobs/port/weld_physics.js';
const check = (ok, message) => { if (!ok) throw Error('NX18: ' + message); };
export async function createComposition() {
  const [catalog, jobs] = await Promise.all(['/content/gfx/materials.json', '/content/v2/jobs.json'].map(async url => {
    const response = await fetch(url); if (!response.ok) throw Error(`${url} HTTP ${response.status}`); return response.json();
  }));
  const tasks = makeTasks(jobs), renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(960, 540); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  const canvas = renderer.domElement; canvas.dataset.nx18Composition = '';
  Object.assign(canvas.style, { position: 'fixed', top: '0', left: '0', zIndex: '2147483000', width: '960px', height: '540px' });
  document.body.append(canvas);
  const gl = renderer.getContext(), debug = gl.getExtension('WEBGL_debug_renderer_info');
  const info = { gpu: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    webgl2: renderer.capabilities.isWebGL2, revision: THREE.REVISION, tier: window.__hp?.tier, gameGpu: window.__hp?.gpu };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 16 / 9, .05, 10000);
  scene.background = new THREE.Color('#73869b');
  const hemi = new THREE.HemisphereLight(0xdce9ff, 0x69645a, 2.2), key = new THREE.DirectionalLight(0xffedcc, 3.1);
  key.position.set(-40, 80, -60); scene.add(hemi, key);
  let context, props, name, profile;
  const materials = () => new Set(drawables(scene).map(m => m.material)).size;
  const memory = () => ({ ...renderer.info.memory, programs: renderer.info.programs.length, materials: materials() });
  function draw() {
    if (context) { drain(context.library); check(context.library.stats().pendingUploads === 0, 'pending uploads before draw'); }
    scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); renderer.render(scene, camera);
    check(gl.getError() === gl.NO_ERROR, 'WebGL draw error');
    return { pendingUploads: context?.library.stats().pendingUploads ?? 0,
      render: { ...renderer.info.render }, memory: memory() };
  }
  function clear() {
    if (!props) return { ...draw(), port: context?.port.stats() };
    const p = props; props = null; p.root.removeFromParent(); p.dispose(); p.dispose();
    const frame = draw();
    check(context.port.stats().bindings === 0, 'consumer retained a live binding');
    check(frame.memory.geometries === 0, 'consumer retained GPU geometry');
    return { ...frame, coverage: p.stats().materialCoverage, port: context.port.stats(), ledger: { ...context.ledger } };
  }
  async function finish() {
    clear(); if (!context) return null;
    const { library, port, ledger } = context;
    const before = memory();
    port.dispose(); port.dispose();
    check(ledger.releases === 1, 'port must return exactly one real library lease');
    check(library.stats().pools.every(p => p.used === 0), 'acquired pool rows retained');
    const result = { port: port.stats(), ledger: { ...ledger }, pools: library.stats().pools, pendingUploads: library.stats().pendingUploads };
    library.dispose(); context = null; result.after = draw(); result.finalLedger = { ...ledger };
    // Preserve measurements and let the caller report the failed gate while
    // still measuring the next profile in this SAME browser session.
    result.resources = { before, textures: { before: before.textures, after: result.after.memory.textures,
      disposed: before.textures - result.after.memory.textures } };
    result.resourceCheckPass = result.after.memory.geometries === 0 && result.after.memory.textures === 0;
    return result;
  }
  async function begin(requested) {
    if (context) await finish(); profile = requested;
    context = await setup(catalog, profile, { renderer });
    const pendingBeforeBarrier = context.library.stats().pendingUploads, slices = drain(context.library);
    check(pendingBeforeBarrier > 0, 'synthetic sources must use the real upload queue');
    return { profile, pendingBeforeBarrier, slices, pendingUploads: context.library.stats().pendingUploads,
      qaExtraMipSkip: context.inputs.extraMipSkip, capacities, materialIds, ledger: { ...context.ledger }, library: context.library.stats() };
  }
  async function build(requested) {
    clear(); name = requested;
    props = consumers[name]({ profile, task: tasks[name], bays: tasks.truck, materialPort: context.port });
    scene.add(props.root);
    if (name === 'crane') props.update(createCraneState(tasks.crane));
    if (name === 'welder') props.update(initialWeldState(tasks.welder), { arc: true, gameHour: 21 });
    if (name === 'pilot') {
      const task = tasks.pilot;
      props.update({ atMs: 0, phase: 'berth', ship: { x: task.berth.planeX - task.vessel.beamM / 2 - 1,
        z: task.berth.position.z, yawRad: 0, yawRateRadS: 0, vx: 0, vz: 0, commandRudderDeg: 0, telegraph: 1 } });
    }
    const bounds = new THREE.Box3();
    if (name === 'pilot') {
      bounds.setFromObject(props.ship); bounds.union(new THREE.Box3().setFromObject(props.root.getObjectByName('port-quay')));
    } else bounds.setFromObject(props.root);
    const centre = bounds.getCenter(new THREE.Vector3()), span = Math.max(4, ...bounds.getSize(new THREE.Vector3()).toArray());
    camera.position.copy(centre).add(new THREE.Vector3(span * .85, span * .65, -span * 1.25)); camera.lookAt(centre);
    if (name === 'pilot') props.updateView({ camera, height: 540, touch: false });
    drain(context.library); check(context.library.stats().pendingUploads === 0, 'pending uploads before compilation');
    await renderer.compileAsync(scene, camera);
    check(renderer.info.programs.every(p => p.diagnostics?.runnable !== false), 'a composition shader failed compilation');
    const frame = draw(), coverage = props.stats().materialCoverage, allocated = census(props.root);
    check(coverage.bindings === context.port.stats().bindings, 'coverage/actual port bindings differ');
    check(coverage.converted === (name === 'truck' ? 0 : coverage.bindings), 'false conversion count');
    if (name === 'truck') check(coverage.bindings === 0 && drawables(props.root)[0].material.isMeshBasicMaterial, 'lane paint changed route');
    if (name === 'crane' && profile === 'T3') {
      const quay = props.root.getObjectByName('port-quay').children.find(o => o.isMesh);
      check(quay.geometry.attributes.position.count === 48 && quay.geometry.attributes.gfxLayer.count === 48, 'bound quay mutated');
      check(props.root.getObjectByName('crane-cell-guides').geometry.index.count === 144, 'local guides missing');
      check(frame.render.calls === allocated.calls, 'actual crane calls differ');
      check(frame.render.triangles === allocated.tris, 'actual crane triangles differ');
    }
    const pixels = new Uint8Array(960 * 540 * 4); gl.readPixels(0, 0, 960, 540, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    let changedPixels = 0; for (let i = 4; i < pixels.length; i += 4) if (pixels[i] !== pixels[0] || pixels[i + 1] !== pixels[1] || pixels[i + 2] !== pixels[2]) changedPixels++;
    check(changedPixels > 100, 'composition draw is empty');
    return { profile, name, ...frame, allocated, coverage, changedPixels, port: context.port.stats(), ledger: { ...context.ledger },
      materials: new Set(drawables(props.root).map(m => m.material)).size,
      programKeys: renderer.info.programs.map(p => ({ key: p.cacheKey, runnable: p.diagnostics?.runnable ?? true })) };
  }
  async function shutdown() {
    try { const final = await finish(); return { final, canvasRemoved: true }; }
    finally { try { renderer.dispose(); } finally { canvas.remove(); } }
  }
  return { info, begin, build, clear, finish, shutdown };
}
