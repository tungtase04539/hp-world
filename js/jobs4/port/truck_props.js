// Bay/lane paint only. ISO boxes are G3a; both vehicle geometries belong to G5b.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';

export const createTruckProps = Object.freeze(({ profile = 'T1', bays = [], materialFactory, design = PORT_DESIGN } = {}) => {
  const root = new THREE.Group(); root.name = 'ship-bay-markings';
  const parts = [], trailer = design.vehicles.vehicles.skeletal_trailer_40;
  for (const bay of bays) {
    const width = bay.width, length = trailer.dims.L;
    // D5 ground stripes, as a single original procedural paint batch.
    for (const sign of [-1, 1]) {
      const g = new THREE.PlaneGeometry(.1, length); g.rotateX(-Math.PI / 2); g.translate(bay.x + sign * width / 2, .002, bay.z - length / 2 + trailer.dims.kingPinFromFront); parts.push(g);
    }
    const stop = new THREE.PlaneGeometry(width, .1); stop.rotateX(-Math.PI / 2); stop.translate(bay.x, .002, bay.z + trailer.dims.kingPinFromFront); parts.push(stop);
  }
  let geometry, material, owned = false;
  if (parts.length) {
    geometry = mergeGeometries(parts, false); parts.forEach(g => g.dispose());
    const offered = materialFactory?.({ id: 'ground.concrete_yard', profile, token: design.materials['ground.concrete_yard'], vertexColors: false, map: null });
    if (materialFactory && !offered?.material?.isMaterial) { geometry.dispose(); throw TypeError('invalid_material_factory'); }
    material = offered?.material ?? new THREE.MeshBasicMaterial({ color: design.props.colours['port.quay_edge'] });
    owned = !offered || offered.owned === true;
    const mesh = new THREE.Mesh(geometry, material); mesh.name = 'bay-lane-paint'; root.add(mesh);
  }
  let disposed = false;
  return Object.freeze({ root, stats: () => Object.freeze({ calls: disposed || !geometry ? 0 : 1, tris: disposed || !geometry ? 0 : (geometry.index?.count ?? geometry.attributes.position.count) / 3,
    texMiB: 0, particles: 0, lights: 0 }), dispose() { if (disposed) return; disposed = true; geometry?.dispose(); if (owned) material.dispose(); root.removeFromParent(); root.clear(); } });
});
