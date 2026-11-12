import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';

// D5 /props/gate_booth and /props/gate_barrier only. No ISO, quay,
// road, crane or vehicle geometry belongs to this resource owner.
export const createGateProps = Object.freeze(({ profile = 'T1', design = PORT_DESIGN, materialFactory } = {}) => {
  const cfg = design.props.props, boothRow = cfg.gate_booth, barrierRow = cfg.gate_barrier;
  if (!boothRow?.dims || barrierRow?.dims?.armM !== 6 || !Object.hasOwn(boothRow.tris, profile)) throw Error('gate_design_contract');
  const root = new THREE.Group(); root.name = 'transport-gate';
  const booth = new THREE.Group(); booth.name = 'gate_booth'; root.add(booth);
  const geometries = new Set(), ownedMaterials = new Set(), materials = new Set();
  const colour = id => design.props.colours[id] ?? (id === 'fb.phuong' ? '#D9573B' : undefined);
  const token = design.materials['prop.container_paint'];
  const material = () => {
    const offered = materialFactory?.({ id: 'prop.container_paint', profile, token, vertexColors: true, map: null });
    if (materialFactory && !offered?.material?.isMaterial) throw Error('gate_material_contract');
    const m = offered?.material ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: (token.roughness[0] + token.roughness[1]) / 2, metalness: token.metalness });
    materials.add(m); if (!offered || offered.owned === true) ownedMaterials.add(m); return m;
  };
  const mat = material();
  const paint = (g, id) => { const c = new THREE.Color(colour(id)), data = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < data.length; i += 3) c.toArray(data, i); g.setAttribute('color', new THREE.BufferAttribute(data, 3)); return g; };
  const box = (x, y, z, px, py, pz, id) => { const g = paint(new THREE.BoxGeometry(x, y, z), id); g.translate(px, py, pz); const out = g.toNonIndexed(); g.dispose(); return out; };
  const keep = g => { geometries.add(g); return g; };
  const [w, depth, height] = boothRow.dims;
  const walls = keep(box(w, height * .9, depth, 0, height * .45, 0, boothRow.colours.walls));
  const detail = [box(w, height * .1, depth, 0, height * .95, 0, boothRow.colours.roof),
    box(w * .6, height * .3, depth * .01, 0, height * .6, depth * .495, boothRow.colours.roof),
    box(w * .6, height * .02, depth * .2, 0, height * .43, depth * .4, boothRow.colours.roof)];
  const roof = keep(mergeGeometries(detail)); detail.forEach(g => g.dispose());
  booth.add(new THREE.Mesh(walls, mat), new THREE.Mesh(roof, mat));
  const armM = barrierRow.dims.armM, pivotY = height / 2;
  const arm = box(armM, height / 30, depth / 20, armM / 2, 0, 0, 'port.super_white');
  // Four-face pedestal plus the twelve-face arm stays below D5 T0's 20 tris.
  const pedestal = new THREE.TetrahedronGeometry(1); pedestal.scale(depth / 12, pivotY / 2, depth / 12); pedestal.translate(0, -pivotY / 2, 0); paint(pedestal, 'fb.phuong');
  const barrierGeometry = keep(mergeGeometries([pedestal, arm])); const armStart = pedestal.attributes.position.count;
  const original = arm.attributes.position.array.slice(); pedestal.dispose(); arm.dispose();
  const barrier = new THREE.Mesh(barrierGeometry, mat); barrier.name = 'gate_barrier'; barrier.position.y = pivotY; root.add(barrier);
  const tris = g => (g.index?.count ?? g.attributes.position.count) / 3;
  const byKind = { gate_booth: { calls: 2, tris: tris(walls) + tris(roof), dims: [...boothRow.dims] }, gate_barrier: { calls: 1, tris: tris(barrierGeometry), armM } };
  if (byKind.gate_booth.tris > boothRow.tris[profile] || byKind.gate_barrier.tris > barrierRow.tris[profile]) throw Error('gate_prop_budget');
  let disposed = false, openedAt, angleDeg = 0, lastMs = -Infinity;
  function update({ atMs, stampValid = false }) {
    if (disposed || !Number.isFinite(atMs) || atMs < lastMs) return false;
    lastMs = atMs;
    if (stampValid === true && openedAt === undefined) openedAt = atMs;
    const next = openedAt === undefined ? 0 : 80 * Math.max(0, Math.min(1, (atMs - openedAt) / 1200));
    if (next !== angleDeg) {
      angleDeg = next; const a = next * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), pos = barrierGeometry.attributes.position;
      for (let i = 0; i < original.length / 3; i++) { const x = original[i * 3], y = original[i * 3 + 1]; pos.setXYZ(armStart + i, x * c - y * s, x * s + y * c, original[i * 3 + 2]); }
      pos.needsUpdate = true; barrierGeometry.computeVertexNormals(); barrierGeometry.computeBoundingSphere();
    }
    return true;
  }
  function dispose() { if (disposed) return; disposed = true; root.removeFromParent(); for (const g of geometries) g.dispose(); for (const m of ownedMaterials) m.dispose(); geometries.clear(); ownedMaterials.clear(); materials.clear(); }
  return Object.freeze({ root, booth, barrier, kinds: Object.freeze(['gate_booth', 'gate_barrier']), update, dispose,
    get angleDeg() { return angleDeg; },
    stats: () => ({ calls: disposed ? 0 : 3, tris: disposed ? 0 : byKind.gate_booth.tris + byKind.gate_barrier.tris, byKind: structuredClone(byKind),
      profile, geometries: geometries.size, ownedMaterials: ownedMaterials.size, disposed, tokens: ['port.super_white', 'port.ctr_blue', 'fb.phuong'], material: 'prop.container_paint' }) });
});
