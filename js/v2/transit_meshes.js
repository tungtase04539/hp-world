// G15 owns instances only. Every body and overlay comes from the shared G5f kit.
import * as THREE from 'three';
import { buildBusGeometry, buildFerryGeometry, loadBowEyeTexture } from './vehicle_kit_transit.js';
import { VEHICLE_KIT_DATA } from './vehicle_kit_data.js';
import { groundHeight, waterLevelAt } from '../terrain.js';
import { ROAD_TOP } from '../xsection.js';

export const transitGeometryPort = Object.freeze({ buildBusGeometry, buildFerryGeometry, loadBowEyeTexture });
const profiles = ['T0', 'T1', 'T2', 'T3'];
const busLod = VEHICLE_KIT_DATA.vehicles.city_bus.budgets.lodM;
const ferryLod = VEHICLE_KIT_DATA.vehicles.do_ben_binh.budgets.lodM;
const zero = new THREE.Matrix4().makeScale(0, 0, 0);
const geometryBytes = g => Object.values(g.attributes).reduce((n, a) => n + a.array.byteLength, g.index?.array.byteLength || 0);
const triangles = g => (g.index?.count || g.attributes.position.count) / 3;
// G5f puts wheel bottoms at local Y=0. The road slab sits above terrain.
const roadHeight = (x, z) => groundHeight(x, z) + ROAD_TOP;

function checkedBody(g, kind) {
  const d = g?.userData, r = d?.resources;
  if (!g?.isBufferGeometry || g.groups.length || d.kind !== kind || !d.dimensions || !d.sockets ||
      !r?.material?.isMaterial || (kind === 'city_bus' &&
      (!d.doors || typeof r.routeColor !== 'function' || typeof r.createDisplayBatch !== 'function')) ||
      (kind === 'do_ben_binh' && typeof r.createBowEyes !== 'function')) {
    g?.dispose?.();
    throw new TypeError('G15d requires the G5f body/resources/sockets contract: ' + kind);
  }
  return g;
}

/** Bounded, compact pools: closed/open/far + ONE display batch; near/far + ONE eye batch.
 * G5f materials/templates are borrowed; only returned geometry and overlay leases are owned.
 */
export function createTransitMeshes({ scene, camera, tier, profile = profiles[tier], buses, tables,
  doc = globalThis.document, roadY = roadHeight, waterY = waterLevelAt, onError = () => {} }) {
  if (!scene?.add || !profiles.includes(profiles[tier]) ||
      !['T0', 'T1', 'T2M', 'T2', 'T3'].includes(profile) || !Array.isArray(buses) || !buses.length || buses.length > 17) {
    throw new TypeError('Invalid G15d scene/profile/pool');
  }
  const group = new THREE.Group();
  group.name = 'v2transit';
  group.userData.gfxSys = 'actors';
  const pools = [], overlays = [], matrices = [], busSlots = new Map();
  let disposed = false, eyes = null, eyeMesh = null, displays = null, displayMesh = null;
  let eyeFailure = null;
  const matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion(), position = new THREE.Vector3();
  const scale = new THREE.Vector3(1, 1, 1), axis = new THREE.Vector3(0, 1, 0);
  const drawPool = (geometry, capacity, name) => {
    geometry.setAttribute('aOpt', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1));
    const mesh = new THREE.InstancedMesh(geometry, geometry.userData.resources.material, capacity);
    mesh.name = 'v2transit-' + name;
    mesh.userData.gfxSys = 'actors';
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0; mesh.visible = false;
    // Compact matrices change every update; do not retain a stale aggregate bounding sphere.
    mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
    group.add(mesh); pools.push(mesh);
    return mesh;
  };
  let closed, open, far, boats, farBoats;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    for (const mesh of [...pools, ...overlays]) { mesh.removeFromParent(); mesh.dispose?.(); }
    displays?.dispose(); eyes?.dispose();
    for (const mesh of pools) mesh.geometry.dispose();
    // Never dispose resources.material, its palette, the display atlas or the shared eye texture here.
  };
  try {
    closed = drawPool(checkedBody(buildBusGeometry({ profile }), 'city_bus'), buses.length, 'bus-closed');
    open = drawPool(checkedBody(buildBusGeometry({ profile, doorsOpen: true }), 'city_bus'), buses.length, 'bus-open');
    far = drawPool(checkedBody(buildBusGeometry({ profile: 'far' }), 'city_bus'), buses.length, 'bus-far');
    boats = drawPool(checkedBody(buildFerryGeometry({ profile }), 'do_ben_binh'), 2, 'ferry');
    farBoats = drawPool(checkedBody(buildFerryGeometry({ profile: 'far' }), 'do_ben_binh'), 2, 'ferry-far');
    buses.forEach((bus, i) => {
      busSlots.set(bus.routeId + ':' + bus.busIndex, i);
      matrices.push(new THREE.Matrix4());
    });
    displays = closed.geometry.userData.resources.createDisplayBatch({
      doc, entries: buses.map(b => ({
        routeNumber: b.routeId,
        destination: tables.transit_geo.routes.find(r => r.id === b.routeId)?.name?.vi || '',
        matrix: zero,
      })),
    });
    if (!displays?.geometry?.isBufferGeometry || !displays.material?.isMaterial) throw new TypeError('G5f display batch required');
    displayMesh = new THREE.Mesh(displays.geometry, displays.material);
    displayMesh.name = 'v2transit-bus-displays'; displayMesh.userData.gfxSys = 'actors';
    displayMesh.frustumCulled = false; displayMesh.visible = false;
    group.add(displayMesh); overlays.push(displayMesh);
    // createBowEyes internally acquires transitGeometryPort.loadBowEyeTexture: one decode and shared lease.
    const ready = boats.geometry.userData.resources.createBowEyes({ doc }).then(lease => {
      if (!lease) throw new TypeError('G5f near bow-eye overlay required');
      if (disposed) { lease.dispose(); return; }
      eyes = lease;
      eyeMesh = new THREE.InstancedMesh(eyes.geometry, eyes.material, 2);
      eyeMesh.name = 'v2transit-ferry-eyes'; eyeMesh.userData.gfxSys = 'actors';
      eyeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      eyeMesh.count = 0; eyeMesh.visible = false; eyeMesh.frustumCulled = false;
      group.add(eyeMesh); overlays.push(eyeMesh);
    }).catch(error => {
      eyeFailure = error.code || error.message;
      if (!disposed) onError(error);
    });
    scene.add(group);

    const poseMatrix = (state, y) => {
      position.set(state.x, y, state.z); rotation.setFromAxisAngle(axis, state.yaw);
      return matrix.compose(position, rotation, scale);
    };
    const append = (mesh, m, color) => {
      const i = mesh.count++;
      if (i >= mesh.instanceMatrix.count) throw new RangeError('G15d instance capacity');
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, color);
    };
    function update(busStates, ferryStates, view = camera?.position) {
      if (disposed) return;
      const center = view || { x: 0, z: 0 };
      for (const mesh of pools) mesh.count = 0;
      let showDisplay = false;
      for (const state of busStates) {
        const slot = busSlots.get(state.routeId + ':' + state.busIndex);
        if (slot === undefined) throw new RangeError('Noncanonical bus instance');
        const distance = Math.hypot(state.x - center.x, state.z - center.z);
        const near = distance <= busLod.lod1, visible = distance <= busLod.far;
        const m = poseMatrix(state, roadY(state.x, state.z));
        matrices[slot].copy(m);
        if (visible) {
          const pool = near ? (state.phase === 'dwell' ? open : closed) : far;
          append(pool, m, pool.geometry.userData.resources.routeColor(state.routeId));
        }
        // All four source display quads are counted, including side/rear/painted route number.
        displays.update(slot, { matrix: near ? m : zero });
        showDisplay ||= near;
      }
      displayMesh.visible = showDisplay;
      if (eyeMesh) eyeMesh.count = 0;
      for (const state of ferryStates) {
        const distance = Math.hypot(state.x - center.x, state.z - center.z);
        if (distance > ferryLod.far) continue;
        const near = distance <= ferryLod.lod1, pool = near ? boats : farBoats;
        const m = poseMatrix(state, waterY(state.x, state.z));
        append(pool, m, pool.geometry.userData.resources.instanceColor);
        if (near && eyeMesh) eyeMesh.setMatrixAt(eyeMesh.count++, m);
      }
      for (const mesh of pools) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      if (eyeMesh) { eyeMesh.visible = eyeMesh.count > 0; eyeMesh.instanceMatrix.needsUpdate = true; }
    }
    function stats() {
      const active = disposed ? [] : [...pools, ...overlays].filter(m => m.visible && (!m.isInstancedMesh || m.count > 0));
      const ownedGeometryBytes = [...pools, ...overlays].reduce((n, m) => n + geometryBytes(m.geometry), 0);
      // G5f createDisplayBatch retains one source overlay per entry as well as the
      // merged draw geometry. Those source attributes/indices have the same total size.
      const displaySourceBytes = displays ? geometryBytes(displays.geometry) : 0;
      const instanceBytes = [...pools, ...overlays].filter(m => m.isInstancedMesh)
        .reduce((n, m) => n + m.instanceMatrix.array.byteLength + (m.instanceColor?.array.byteLength || 0), 0);
      return {
        profile, capacity: { buses: buses.length, boats: 2 }, gfxSys: 'actors',
        calls: active.length,
        busCalls: active.filter(m => m.name.includes('bus')).length,
        ferryCalls: active.filter(m => m.name.includes('ferry')).length,
        triangles: active.reduce((n, m) => n + triangles(m.geometry) * (m.isInstancedMesh ? m.count : 1), 0),
        geometryBytes: disposed ? 0 : ownedGeometryBytes + displaySourceBytes + instanceBytes,
        geometryByteBasis: 'owned body/overlay/source-overlay attributes, indices and instance buffers; upstream templates excluded',
        textureBytes: disposed ? 0 : (displays?.textureBytes || 0) + (eyes?.textureBytes || 0) +
          (boats.geometry.userData.resources.materialTextureBytes || 0),
        textureMipEstimateBytes: disposed ? 0 : Math.ceil((displays?.textureBytes || 0) * 4 / 3) +
          (eyes?.textureBytes || 0) + (boats.geometry.userData.resources.materialTextureBytes || 0),
        textureByteBasis: 'textureBytes is source RGBA base level; textureMipEstimateBytes adds display atlas mip estimate',
        textureOwnership: 'shared G5f leases/cache; bytes counted once per referenced texture',
        eyeFailure, disposed,
        lod: { bus: busLod, ferry: ferryLod },
        pools: pools.map(m => ({ name: m.name, count: m.count, capacity: m.instanceMatrix.count, profile: m.geometry.userData.profile })),
      };
    }
    return Object.freeze({ group, update, stats, ready, dispose,
      bus: Object.freeze({ dimensions: closed.geometry.userData.dimensions, sockets: closed.geometry.userData.sockets,
        doors: closed.geometry.userData.doors, interior: closed.geometry.userData.interior }),
      ferry: Object.freeze({ dimensions: boats.geometry.userData.dimensions, sockets: boats.geometry.userData.sockets,
        motion: boats.geometry.userData.motion }),
    });
  } catch (error) {
    dispose();
    throw error;
  }
}
