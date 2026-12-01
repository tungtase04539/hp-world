import fs from 'node:fs';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { consumers, makeTasks, profiles, canvasFixture } from './inputs.mjs';
import { createCraneState } from '../../../../js/shared/v2/jobs/port/crane_physics.js';
import { initialWeldState } from '../../../../js/shared/v2/jobs/port/weld_physics.js';
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
export const bytes = a => hash(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
const tidy = value => {
  if (Array.isArray(value)) return value.map(tidy);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value)
    .filter(([k]) => k !== 'materialCoverage').map(([k, v]) => [k, tidy(v)]));
  return value;
};
function texture(t) {
  if (!t) return null;
  return { type: t.constructor.name, width: t.image?.width, height: t.image?.height,
    colorSpace: t.colorSpace, flipY: t.flipY, wrapS: t.wrapS, wrapT: t.wrapT,
    minFilter: t.minFilter, magFilter: t.magFilter, generateMipmaps: t.generateMipmaps,
    offset: t.offset.toArray(), repeat: t.repeat.toArray(), rotation: t.rotation,
    bytes: t.image?.data ? bytes(t.image.data) : null,
    commands: t.image?.commands ? hash(JSON.stringify(t.image.commands)) : null };
}
const materialKeys = ['type', 'color', 'emissive', 'emissiveIntensity', 'roughness', 'metalness',
  'normalScale', 'vertexColors', 'side', 'shadowSide', 'opacity', 'transparent', 'alphaTest',
  'alphaToCoverage', 'premultipliedAlpha', 'depthWrite', 'depthTest', 'depthFunc', 'colorWrite',
  'blending', 'blendSrc', 'blendDst', 'blendEquation', 'polygonOffset', 'polygonOffsetFactor',
  'polygonOffsetUnits', 'fog', 'toneMapped', 'flatShading', 'forceSinglePass', 'wireframe',
  'linewidth', 'size', 'sizeAttenuation', 'visible'];
export function shaderFor(m) {
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(shader); return shader;
}
function material(m) {
  const shader = shaderFor(m);
  return { state: Object.fromEntries(materialKeys.filter(k => m[k] !== undefined).map(k => [k, m[k]?.toArray?.() ?? m[k]])),
    maps: Object.fromEntries(['map', 'normalMap', 'emissiveMap', 'alphaMap', 'roughnessMap', 'metalnessMap'].map(k => [k, texture(m[k])])),
    hook: hash(m.onBeforeCompile.toString()), renderHook: hash(m.onBeforeRender.toString()), key: m.customProgramCacheKey(),
    vertex: hash(shader.vertexShader), fragment: hash(shader.fragmentShader),
    uniforms: Object.fromEntries(Object.entries(shader.uniforms).map(([k, u]) => [k, u.value?.toArray?.() ?? u.value])) };
}
export function updateCase(name, p, task) {
  if (name === 'crane') p.update(createCraneState(task));
  if (name === 'welder') p.update(initialWeldState(task), { arc: true, gameHour: 21 });
  if (name === 'pilot') {
    p.update({ atMs: 0, phase: 'ladder', ship: { x: 0, z: 0, yawRad: 0, yawRateRadS: 0,
      vx: 0, vz: 0, commandRudderDeg: 0, telegraph: 1 } });
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, .1, 4000);
    camera.position.set(0, 45, -250); camera.lookAt(0, 0, 300); camera.updateMatrixWorld();
    p.updateView({ camera, height: 720, touch: false });
  }
}
export function snapshot(p) {
  p.root.updateMatrixWorld(true);
  const nodes = [];
  p.root.traverse(o => {
    const node = { name: o.name, type: o.type, visible: o.visible, position: o.position.toArray(),
      quaternion: o.quaternion.toArray(), scale: o.scale.toArray(), matrix: o.matrix.toArray(),
      world: o.matrixWorld.toArray(), userData: tidy(o.userData), children: o.children.length };
    if (o.geometry) {
      const g = o.geometry;
      node.geometry = { attrs: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k,
        { type: a.array.constructor.name, size: a.itemSize, normalized: a.normalized, count: a.count,
          instanced: !!a.isInstancedBufferAttribute, bytes: bytes(a.array) }])),
        index: g.index ? bytes(g.index.array) : null, groups: g.groups, drawRange: { ...g.drawRange },
        bounds: g.boundingSphere ? { center: g.boundingSphere.center.toArray(), radius: g.boundingSphere.radius } : null };
      node.count = o.count ?? null; node.matrixBytes = o.instanceMatrix ? bytes(o.instanceMatrix.array) : null;
      node.colourBytes = o.instanceColor ? bytes(o.instanceColor.array) : null;
      node.material = material(o.material);
    }
    if (o.isLight) node.light = { color: o.color.toArray(), intensity: o.intensity, distance: o.distance, decay: o.decay };
    nodes.push(node);
  });
  return tidy({ stats: p.stats(), nodes,
    sockets: p.castingSockets?.('c40') ?? p.common?.castingSockets('c40') ?? null,
    slot: p.common?.truckSlot() ?? null });
}
export function fingerprint(value) {
  const { stats, nodes, sockets, slot } = value;
  return { stats, sockets, slot, nodes: nodes.length,
    geometry: hash(JSON.stringify(nodes.map(n => [n.name, n.geometry, n.count, n.matrixBytes, n.colourBytes]))),
    transforms: hash(JSON.stringify(nodes.map(({ geometry, material, ...n }) => n))),
    renderState: hash(JSON.stringify(nodes.map(n => [n.name, n.material, n.light]))) };
}
export function snapshots() {
  const tasks = makeTasks(JSON.parse(fs.readFileSync(new URL('../../../../content/v2/jobs.json', import.meta.url))));
  return Object.fromEntries(profiles.map(profile => [profile, Object.fromEntries(Object.entries(consumers).map(([name, create]) => {
    const p = create({ profile, task: tasks[name], bays: tasks.truck, canvasFactory: canvasFixture });
    try { updateCase(name, p, tasks[name]); return [name, fingerprint(snapshot(p))]; } finally { p.dispose(); }
  }))]));
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url && process.argv[2]) {
  fs.writeFileSync(process.argv[2], JSON.stringify(snapshots(), null, 2) + '\n');
}
