import * as THREE from 'three';
import { checkTier, createTracker, measure, mergeParts } from '../kit.js';

const COUNTS = Object.freeze([120, 300, 800, 1500]);
const LIFE_MS = 8000;
function randomSource(seed) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; };
}

function particleSurface(tier) {
  const temporary = createTracker();
  try {
    const base = mergeParts([{t:'box',p:[0,0,0],s:[.09,.16,.001],m:'matte',c:'#ffffff'}], {}, {tier,tracker:temporary}).children[0].geometry;
    const face = Array.from({length:base.attributes.position.count},(_,i)=>i).filter(i=>base.attributes.normal.getZ(i)>.5);
    const geo = new THREE.BufferGeometry();
    for (const key of ['position','normal','uv']) {
      const source=base.attributes[key], values=[];
      for(const i of face)for(let j=0;j<source.itemSize;j++)values.push(source.array[i*source.itemSize+j]);
      geo.setAttribute(key,new THREE.Float32BufferAttribute(values,source.itemSize));
    }
    geo.computeBoundingBox();geo.computeBoundingSphere();return geo;
  } finally { temporary.dispose(); }
}

export function createYardConfetti({ tier, site, seed = 20112026 }) {
  checkTier(tier);
  const tracker = createTracker(), total = COUNTS[tier], random = randomSource(seed);
  try {
    const geo = tracker.own(particleSurface(tier));
    const material = tracker.own(new THREE.MeshBasicMaterial({ vertexColors: false, side: THREE.DoubleSide }));
    const mesh = tracker.own(new THREE.InstancedMesh(geo, material, total));
    mesh.name = 'nq_yard_confetti'; mesh.count = 0; mesh.visible = false;
    mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const palette = [0xf8d15b, 0xe56268, 0x61bda6, 0x6aa8dc, 0xf3d5bc];
    const pieces = Array.from({ length: total }, (_, i) => {
      mesh.setColorAt(i, new THREE.Color(palette[i % palette.length]));
      return { x: (random() - .5) * 15, z: (random() - .5) * 12, delay: random() * LIFE_MS,
        drift: (random() - .5) * 2, spin: random() * Math.PI * 2 };
    });
    mesh.instanceColor.needsUpdate = true;
    const matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion(), euler = new THREE.Euler();
    const position = new THREE.Vector3(), scale = new THREE.Vector3(1, 1, 1);
    let frames = 0;
    return { mesh, update(state, nowMs, distance) {
      const active = state.phase === 'confetti' && distance <= 80;
      mesh.visible = active; mesh.count = active ? total : 0;
      if (!active) return;
      frames++;
      const elapsed = ((nowMs % LIFE_MS) + LIFE_MS) % LIFE_MS;
      for (let i = 0; i < total; i++) {
        const p = pieces[i], age = ((elapsed + p.delay) % LIFE_MS) / LIFE_MS;
        position.set(site.yard.centre.x + p.x + Math.sin(age * Math.PI * 2 + p.spin) * .5,
          (site.groundY ?? 2) + 1 + (1 - age) * 9, site.yard.centre.z + p.z + p.drift * age);
        rotation.setFromEuler(euler.set(age * 7 + p.spin, p.spin, age * 5));
        matrix.compose(position, rotation, scale); mesh.setMatrixAt(i, matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }, stats() { return { ...measure(mesh), count: mesh.visible ? mesh.count : 0, lifeMs: LIFE_MS, frames }; },
    dispose: () => tracker.dispose() };
  } catch (error) { tracker.dispose(); throw error; }
}
