// Browser-only assertions: real native ESM, GLTF/PNG/KTX decoding and WebGL2.
import * as THREE from 'three';
import { createNpc5Assets } from '/js/npc5/assets.js';
import { createNpc5Renderer } from '/js/npc5/renderer.js';
import { makePackedTint, npc5Palette, linearColour } from '/js/npc5/packed_tint.js';

const check = (value, message) => { if (!value) throw Error('NK1l smoke: ' + message); };
const same = (a, b, message) => check(JSON.stringify(a) === JSON.stringify(b), message);
let renderer, target, current, life2, activityApp;
const fetches = [];
async function assetFetch(url, options) {
  // Observe native fetch without replacing its stream or cancellation behavior.
  const row = { url: new URL(url, location.href).href, aborted: false }; fetches.push(row);
  let response;
  options.signal.addEventListener('abort', () => Object.assign(row, { aborted: true,
    status: response?.status, bodyUsed: response?.bodyUsed, bodyLocked: response?.body?.locked }), { once: true });
  response = await fetch(url, options); return response;
}
export const fetchTrace = () => fetches;
const camera = new THREE.OrthographicCamera(-1.2, 1.2, 1.8, -.2, .1, 20);
camera.position.set(0, 0, 4);
export function init() {
  renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.setSize(640, 400); document.querySelector('#render').append(renderer.domElement);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  target = new THREE.WebGLRenderTarget(160, 100);
  const gl = renderer.getContext(), debug = gl.getExtension('WEBGL_debug_renderer_info');
  return { renderer: gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
    vendor: gl.getParameter(debug ? debug.UNMASKED_VENDOR_WEBGL : gl.VENDOR), version: gl.getParameter(gl.VERSION) };
}
function pixels(scene, view = camera) {
  renderer.setRenderTarget(target); renderer.render(scene, view);
  const bytes = new Uint8Array(160 * 100 * 4); renderer.readRenderTargetPixels(target, 0, 0, 160, 100, bytes);
  renderer.setRenderTarget(null); renderer.render(scene, view);
  check(renderer.getContext().getError() === 0, 'WebGL error');
  check(renderer.info.programs.every(p => p.diagnostics?.runnable !== false), 'shader link/compile');
  return bytes;
}
function coloured(bytes) {
  let count = 0; for (let i = 0; i < bytes.length; i += 4) if (Math.max(...bytes.subarray(i, i + 3)) > 8) count++;
  check(count > 80, 'non-empty rendered PackedTint pixels'); return count;
}
function releaseCurrent() {
  if (!current) return;
  current.npc.dispose(); current.assets.dispose();
  check(current.assets.info().residentBytes === 0 && current.assets.info().cache.length === 0, 'release all allocations');
  current = null;
}
export async function rendererCase(tier) {
  releaseCurrent();
  const manifest = await (await fetch('/fixture/manifest.json')).json(), scene = new THREE.Scene();
  scene.background = new THREE.Color(0); scene.add(new THREE.AmbientLight(0xffffff, 2));
  const errors = [], assets = createNpc5Assets({ manifest,
    resolveURL: p => '/' + p + '?smokeFetch=' + fetches.length, fetch: assetFetch, tier });
  const npc = createNpc5Renderer({ assets, tier, scene, renderer, onError: e => errors.push(e.message) });
  current = { npc, assets };
  const id = manifest.looks[0].id, look = assets.resolveLook(id), palette = npc5Palette(look, { contract: manifest.sourceContract, kit: manifest.kit });
  check(look.n === 1 && look.id === id, 'resolve canonical D4 identity');
  same(palette, manifest.sourceContract.palette.looks.find(p => p.row === 1).hex.map(linearColour), 'exact D4 palette');
  check(palette.length === 16 && palette.flat().every(Number.isFinite) && palette.flat().some(v => v > 0), 'non-empty PackedTint colours');
  const mid = tier <= 1 ? 20 : 40;
  const actor = npc.bind('smoke', id); await actor.ready;
  await npc.update({ actors: { smoke: { distance: mid } } });
  check(!actor.info.error && actor.info.lod === 'l1', 'initial loader/rig L1: ' + JSON.stringify(actor.info));
  const root = actor.root, rig = root.getObjectByName('npc5-rig'), bone = root.getObjectByName('Hips');
  check(rig && bone && actor.info.rig, 'real 24-joint rig');
  const initialPixels = coloured(pixels(scene)), transitions = [];
  for (const [distance, expected] of [[12, tier <= 1 ? 'l1' : 'l0'], [2, tier ? 'hero' : 'l1'], [70, 'proxy'], [mid, 'l1']]) {
    await npc.update({ dt: .05, night: .7, actors: { smoke: { distance, clip: 'Walk',
      hold: expected === 'hero' ? { right: [.05, 1.2, .15] } : null } } });
    check(!actor.info.error && actor.info.lod === expected, 'LOD ' + expected + ': ' + actor.info.error);
    check(actor.root === root && root.getObjectByName('npc5-rig') === rig && root.getObjectByName('Hips') === bone, 'rig retained through LOD');
    const visiblePixels = coloured(pixels(scene)); transitions.push({ distance, lod: actor.info.lod, visiblePixels });
    if (expected === 'hero') {
      let bh; root.traverse(m => { if (m.userData.npc5TwoHanded) bh = m; });
      check(bh?.getObjectByName('grip_L'), 'BH prop loaded with second grip');
      const hand = root.getObjectByName('LeftHand').getWorldPosition(new THREE.Vector3());
      const grip = bh.getObjectByName('grip_L').getWorldPosition(new THREE.Vector3());
      check(hand.distanceTo(grip) < .04, 'real BH left-hand contact');
      transitions.at(-1).gripErrorM = hand.distanceTo(grip);
    }
  }
  // This procedural recipe has LeftArm on -X; keep both targets in reach.
  const hold = { right: [.3, 1.15, .25], left: [-.3, 1.15, .25], grip: .8, wrist: true };
  await npc.update({ dt: 0, actors: { smoke: { distance: mid, hold } } });
  const wristErrors = [];
  for (const side of ['Left', 'Right']) {
    const actual = root.getObjectByName(side + 'Hand').getWorldPosition(new THREE.Vector3());
    const expected = root.localToWorld(new THREE.Vector3().fromArray(side === 'Left' ? hold.left : hold.right));
    wristErrors.push(actual.distanceTo(expected)); check(wristErrors.at(-1) < .03, 'real hold wrist ' + side + ': ' + JSON.stringify({ actual: actual.toArray(), expected: expected.toArray(), error: wristErrors.at(-1) }));
  }
  await npc.update({ dt: 0, actors: { smoke: { hold: null } } });
  check(root.getObjectByName('RightHand').getWorldPosition(new THREE.Vector3()).distanceTo(root.localToWorld(new THREE.Vector3().fromArray(hold.right))) > .1, 'hold release');
  const finalPixels = coloured(pixels(scene));
  same(errors, [], 'no renderer errors');
  const result = { tier, id, palette, transitions, wristErrors, initialPixels, finalPixels, assets: assets.info() };
  npc.release('smoke'); check(root.parent === null, 'release detaches root');
  const rebound = npc.bind('smoke', id); await rebound.ready; check(rebound.root !== root && !rebound.info.error, 'rebind loads after release');
  await npc.update({ night: .7, actors: { smoke: { distance: tier ? 2 : mid, hold: tier ? { right: [.05, 1.2, .15] } : null } } });
  check(!rebound.info.error, 'rebound screenshot visual'); result.screenshotLod = rebound.info.lod;
  coloured(pixels(scene));
  return result;
}
export function shaderCases() {
  releaseCurrent(); const results = [], view = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 10); view.position.z = 2;
  for (const tier of [0, 1, 2, 3]) for (const format of ['PartTint', 'GarmentTint']) {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0);
    const ambient = new THREE.AmbientLight(0xffffff, 10); scene.add(ambient);
    const geometry = new THREE.PlaneGeometry(2, 2), count = geometry.attributes.position.count;
    for (const [name, value] of Object.entries({ aSlot: [0, 1, 2, 3], aSurface: [.5, 0, 0, 1], aLayer: [0], aPropIndex: [0], aWear: [0], aSheen: [0], aPatternUV: [0, 0], aRideDelta: [0, 0, 0], aRideNormalDelta: [0, 0, 0] }))
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(Array.from({ length: count }, () => value).flat(), value.length));
    const mask = new THREE.DataTexture(new Uint8Array([255, 0, 0, format === 'GarmentTint' ? 0 : 128]), 1, 1); mask.needsUpdate = true;
    const luma = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); luma.needsUpdate = true;
    const tint = makePackedTint({ tier, format, palette: Array.from({ length: 16 }, () => [.2, .4, .6]), masks: [mask], luma });
    scene.add(new THREE.Mesh(geometry, tint.material));
    const sample = () => Array.from(pixels(scene, view).subarray((50 * 160 + 80) * 4, (50 * 160 + 80) * 4 + 3));
    const day = sample(); tint.uniforms.uNight.value = 1; const night = sample(); ambient.intensity = 0; const dark = sample();
    same(day, [0, 0, 0], 'cone has no diffuse/specular in daytime');
    same(night, dark, 'cone is emission only');
    const expected = tier >= 2 ? [51, 102, 153] : [0, 0, 0];
    check(night.every((v, i) => Math.abs(v - expected[i]) <= 1), 'cone night output ' + tier + '/' + format + ': ' + night);
    results.push({ tier, format, material: tint.material.type, day, night, dark });
    tint.dispose(); geometry.dispose(); mask.dispose(); luma.dispose();
  }
  return results;
}

export async function boardCase(expected) {
  const seat = await import('/js/act3d/seat.js'), adapter = await import('/js/act3d/chess-game.js');
  const fixture = await import('/tests/fixtures/j13a_standing_adapter.mjs');
  same(Object.keys(adapter).sort(), expected.adapterExports, 'chess module exports match pre-existing test');
  same(adapter.apiVersion, 1, 'chess exported API v1');
  same(Object.keys(fixture).sort(), expected.fixtureExports, 'unchanged fixture exports');
  for (const name of expected.imports) check(typeof seat[name] === 'function', 'Board host export ' + name);
  const host = seat.createBoardHost({ now: () => 0, life: { boards: { get() {}, set() {}, record() {} } }, board: { setPieces() {} }, fx: {}, hud: {} });
  same(host.apiVersion, 1, 'host v1'); same(host.store.apiVersion, 1, 'store v1');
  for (const name of expected.methods) check(typeof host[name] === 'function', 'pre-existing v1 host method ' + name);
  same(Object.keys(host).filter(name => typeof host[name] === 'function').sort(), [...expected.methods].sort(), 'exact callable host surface from existing test');
  const game = await fixture.createGame(host, { tableId: 'smoke' }); seat.validateAdapter(game); await game.start();
  same(game.apiVersion, 1, 'adapter v1'); same(game.pieceSet.apiVersion, 1, 'piece-set v1'); game.dispose();
  return { apiVersion: host.apiVersion, storeVersion: host.store.apiVersion, moduleExports: Object.keys(adapter).sort(),
    requiredExports: expected.imports, hostMethods: expected.methods, fixtureValidated: true };
}
export async function activitiesCase() {
  const { initLife } = await import('/js/life.js'), { initLife2 } = await import('/js/life2.js');
  const { initPhone, openPhone, closePhone } = await import('/js/phone/registry.js');
  const game = { scene: new THREE.Scene(), pState: { pos: new THREE.Vector3(), mounted: false }, net: { online: false },
    dayNight: { night: 0, hours: 9, activityHour: () => 9 }, world: {}, surfaceY: () => 0,
    player: { group: new THREE.Group(), sit() {} }, ui: { toast() {} }, releaseKeys() {}, isTouch: () => false };
  initPhone({ game }); life2 = initLife2(game); initLife(game);
  document.querySelector('#render').hidden = true;
  openPhone('activities', { activity: 'activities' }); activityApp = { unmount: closePhone };
  await document.fonts.ready;
}
export function dispose() { activityApp?.unmount(); life2?.destroy(); releaseCurrent(); target.dispose(); renderer.dispose(); }
