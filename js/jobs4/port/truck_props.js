// Bay/lane paint only. ISO boxes are G3a; both vehicle geometries belong to G5b.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';

export const PORT_CONSUMER_MATERIAL_VERSION = 1;
export const createTruckProps = Object.freeze(({ profile = 'T1', bays = [], materialFactory, materialPort, design = PORT_DESIGN } = {}) => {
  if (!design.budgets.classes.profiles.includes(profile)) throw TypeError('invalid_profile');
  const thenable = value => value != null && typeof value.then === 'function';
  if (materialPort != null && (thenable(materialPort) || materialPort.version !== 1 ||
      typeof materialPort.bind !== 'function' || typeof materialPort.dispose !== 'function')) throw TypeError('invalid_material_port');
  if (materialPort != null && materialFactory != null) throw TypeError('exclusive_material_ports');
  if (materialPort != null && 'profile' in materialPort && materialPort.profile !== profile) throw TypeError('material_port_profile');
  const root = new THREE.Group(); root.name = 'ship-bay-markings';
  const parts = [], trailer = design.vehicles.vehicles.skeletal_trailer_40;
  let geometry, material, owned = false, disposed = false;
  const dispose = () => {
    if (disposed) return; disposed = true;
    const errors = [], attempt = fn => { try { fn(); } catch (error) { errors.push(error); } };
    attempt(() => root.removeFromParent()); attempt(() => root.clear());
    for (const g of parts) attempt(() => g.dispose()); parts.length = 0;
    attempt(() => geometry?.dispose()); if (owned) attempt(() => material.dispose());
    if (errors.length) throw new AggregateError(errors, 'truck_dispose_cleanup');
  };
  try {
  for (const bay of bays) {
    const width = bay.width, length = trailer.dims.L;
    // D5 ground stripes, as a single original procedural paint batch.
    for (const sign of [-1, 1]) {
      const g = new THREE.PlaneGeometry(.1, length); g.rotateX(-Math.PI / 2); g.translate(bay.x + sign * width / 2, .002, bay.z - length / 2 + trailer.dims.kingPinFromFront); parts.push(g);
    }
    const stop = new THREE.PlaneGeometry(width, .1); stop.rotateX(-Math.PI / 2); stop.translate(bay.x, .002, bay.z + trailer.dims.kingPinFromFront); parts.push(stop);
  }
  if (parts.length) {
    geometry = mergeGeometries(parts, false); while (parts.length) parts.pop().dispose();
    const offered = materialFactory?.({ id: 'ground.concrete_yard', profile, token: design.materials['ground.concrete_yard'], vertexColors: false, map: null });
    if (materialFactory && !offered?.material?.isMaterial) throw TypeError('invalid_material_factory');
    material = offered?.material ?? new THREE.MeshBasicMaterial({ color: design.props.colours['port.quay_edge'] });
    owned = !offered || offered.owned === true;
    const mesh = new THREE.Mesh(geometry, material); mesh.name = 'bay-lane-paint'; root.add(mesh);
  }
  // Lane paint is a Basic surface, not the V1 opaque quay. It never binds the
  // supplied port, even though the legacy factory used the concrete source ID.
  return Object.freeze({ root, stats: () => Object.freeze({ calls: disposed || !geometry ? 0 : 1, tris: disposed || !geometry ? 0 : (geometry.index?.count ?? geometry.attributes.position.count) / 3,
    texMiB: 0, particles: 0, lights: 0, materialCoverage: Object.freeze({ version: PORT_CONSUMER_MATERIAL_VERSION, bindings: 0, converted: 0,
      local: Object.freeze({ bindings: 0, surfaces: disposed || !geometry ? 0 : 1, routes: Object.freeze(disposed || !geometry ? [] : ['bay-lane-paint']) }),
      unsupported: Object.freeze(disposed || !geometry ? [] : ['bay-lane-paint']) }) }), dispose });
  } catch (error) {
    try { dispose(); } catch (cleanup) { throw new AggregateError([error, cleanup], 'truck_build_cleanup'); }
    throw error;
  }
});
