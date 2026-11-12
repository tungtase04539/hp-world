// Only shared ISO boxes, casting attachment points, quay and fenders. Metres, +Z long axis.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';
import { freezeData } from '../../shared/v2/econ.js';

const finite = Number.isFinite;
const pos3 = v => Array.isArray(v) && v.length === 3 && v.every(finite);
export const createPortProps = Object.freeze(({ profile = 'T1', design = PORT_DESIGN, materialFactory, materialPort,
  canvasFactory, remainingBudget } = {}) => {
  if (!design.budgets.classes.profiles.includes(profile)) throw TypeError('invalid_profile');
  const thenable = value => value != null && typeof value.then === 'function';
  if (materialPort != null && (thenable(materialPort) || materialPort.version !== 1 ||
      typeof materialPort.bind !== 'function' || typeof materialPort.dispose !== 'function')) throw TypeError('invalid_material_port');
  if (materialPort != null && materialFactory != null) throw TypeError('exclusive_material_ports');
  const root = new THREE.Group(); root.name = 'port-common';
  const geometries = new Set(), meshes = new Set(), materials = new Map(), ownedMaterials = new Set(), textures = new Set();
  const bindings = new Set(), routes = { converted: 0, local: 0 };
  const cap = design.budgets.classes.outdoor, ceiling = Object.fromEntries(Object.keys(cap).map(k => [k, Math.min(cap[k][profile], remainingBudget?.[k] ?? Infinity)]));
  let disposed = false, atlas, normalAtlas;
  const normalEnabled = ['T3', 'T2', 'T2M'].includes(profile);
  const used = { calls: 0, tris: 0, texMiB: 0, particles: 0, lights: 0 };
  const ensure = () => { if (disposed) throw Error('disposed'); };
  const afford = (calls, tris, texture = 0) => used.calls + calls <= ceiling.calls && used.tris + tris <= ceiling.tris && used.texMiB + texture <= ceiling.texMiB;
  const add = (group, calls, tris, parent = root) => { parent.add(group); used.calls += calls; used.tris += tris; return group; };
  const keep = g => { geometries.add(g); return g; };
  // A failed public build rolls back only that build, including a quay's nested
  // fenders. Previously completed groups and their bindings stay usable.
  let building = false;
  const clean = (items, before, release) => {
    const errors = [];
    for (const item of [...items]) if (!before.has(item)) {
      try { release(item); } catch (error) { errors.push(error); }
      finally { items.delete(item); }
    }
    return errors;
  };
  const atomic = fn => (...args) => {
    if (building) throw Error('reentrant_port_build');
    const before = { geometries: new Set(geometries), meshes: new Set(meshes), textures: new Set(textures),
      materials: new Set(ownedMaterials), bindings: new Set(bindings), children: new Set(root.children),
      keys: new Set(materials.keys()), used: { ...used }, atlas, normalAtlas };
    building = true;
    try { return fn(...args); }
    catch (error) {
      for (const child of [...root.children]) if (!before.children.has(child)) root.remove(child);
      const errors = [
        ...clean(bindings, before.bindings, b => b.release()),
        ...clean(meshes, before.meshes, m => { m.removeFromParent(); m.dispose?.(); }),
        ...clean(geometries, before.geometries, g => g.dispose()),
        ...clean(ownedMaterials, before.materials, m => m.dispose()),
        ...clean(textures, before.textures, t => t.dispose()),
      ];
      for (const key of materials.keys()) if (!before.keys.has(key)) materials.delete(key);
      atlas = before.atlas; normalAtlas = before.normalAtlas; Object.assign(used, before.used);
      if (errors.length) throw new AggregateError([error, ...errors], 'port_build_cleanup');
      throw error;
    } finally { building = false; }
  };
  const parameters = (paintHex, mode = 0) => Object.freeze({ paintHex, shelter: 0, mode, offset: Object.freeze([0, 0]) });
  const bind = (mesh, id, instances, map = null, normalMap = null) => {
    if (!materialPort) return;
    const descriptor = Object.freeze({ id, profile, token: design.materials[id],
      instances: Object.freeze(instances), map, normalMap });
    let offered, released = false;
    const release = () => {
      if (released) return;
      released = true;
      const value = offered?.release?.();
      if (thenable(value)) { Promise.resolve(value).catch(() => {}); throw TypeError('async_material_release'); }
    };
    try {
      offered = materialPort.bind(mesh, descriptor);
      if (thenable(offered)) {
        // Reject async binding while still releasing an eventual result.
        Promise.resolve(offered).then(value => value?.release?.()).catch(() => {});
        throw TypeError('async_material_binding');
      }
      if (!offered || !offered.material?.isMaterial || thenable(offered.material) ||
          !['converted', 'local'].includes(offered.route) || typeof offered.release !== 'function' || thenable(offered.release)) throw TypeError('invalid_material_binding');
      mesh.material = offered.material;
      if (offered.route === 'local' && mesh.isInstancedMesh) {
        instances.forEach((row, index) => mesh.setColorAt(index, new THREE.Color(row.paintHex)));
        mesh.instanceColor.needsUpdate = true;
      }
      // A local route can retain the constructor's legacy material. Converted
      // bindings shed an unused fallback immediately, never a borrowed material.
      for (const [key, local] of materials) if (local !== mesh.material && ownedMaterials.has(local) &&
          ![...meshes].some(other => other.material === local)) {
        local.dispose(); ownedMaterials.delete(local); materials.delete(key);
      }
      const binding = { release() {
        try { release(); }
        finally { if (bindings.delete(binding)) routes[offered.route]--; }
      } };
      bindings.add(binding); routes[offered.route]++;
    } catch (error) {
      try { if (!thenable(offered)) release(); } catch (cleanup) { throw new AggregateError([error, cleanup], 'port_binding_cleanup'); }
      throw error;
    }
  };
  const whiteVertices = g => {
    // Instance colours multiply vertex colours. Supply white explicitly rather than
    // relying on an absent attribute's renderer-dependent default.
    const colours = new Float32Array(g.attributes.position.count * 3); colours.fill(1);
    g.setAttribute('color', new THREE.BufferAttribute(colours, 3)); return g;
  };
  const material = (id, map = null) => {
    if (materials.has(id)) return materials.get(id);
    const token = design.materials[id];
    if (!token) throw Error('missing_material:' + id);
    const offered = materialFactory?.({ id, profile, token, vertexColors: true, map });
    if (materialFactory && !offered?.material?.isMaterial) throw TypeError('invalid_material_factory');
    const m = offered?.material ?? new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map,
      normalMap: id === 'prop.container_paint' ? normalAtlas ?? null : null,
      normalScale: new THREE.Vector2(token.normalStrength, token.normalStrength),
      roughness: (token.roughness[0] + token.roughness[1]) / 2, metalness: token.metalness });
    if (!m?.isMaterial) throw TypeError('invalid_material_factory');
    if (!offered || offered.owned === true) ownedMaterials.add(m);
    materials.set(id, m); return m;
  };
  const textureMiB = design.tuning.props.atlasSizePx ** 2 * 4 * 4 / 3 / 1048576;
  const wearAtlas = () => {
    if (atlas) return atlas;
    const canvas = canvasFactory ? canvasFactory() : globalThis.document?.createElement?.('canvas');
    if (!canvas?.getContext) return null;
    const size = design.tuning.props.atlasSizePx;
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    // Original 128² atlas: upper half repeats once/metre, lower-left doors,
    // lower-right closed end. UVs keep locking bars off the long side panels.
    ctx.save(); ctx.scale(size / 128, size / 128);
    ctx.fillStyle = '#eee8dc'; ctx.fillRect(0, 0, 128, 128);
    const ribs = (left, top, width, height, count) => {
      const pitch = width / count;
      for (let n = 0; n < count; n++) {
        const x = left + n * pitch;
        for (const [offset, span, colour] of [[.2, .15, '#bab8b1'], [.35, .35, '#f7f4ed'], [.7, .15, '#d2cfc6']]) {
          ctx.fillStyle = colour; ctx.fillRect(x + offset * pitch, top, span * pitch, height);
        }
      }
    };
    ribs(0, 0, 128, 64, 6); ribs(64, 64, 64, 64, 15);
    // Two recessed doors, four raised locking rods, three hinges per outer edge,
    // handles, and four castings on each end. No logos, text or borrowed imagery.
    ctx.strokeStyle = '#737570'; ctx.lineWidth = 1;
    ctx.strokeRect(5, 69, 25, 53); ctx.strokeRect(33, 69, 25, 53);
    ctx.fillStyle = '#585e59'; ctx.fillRect(31, 68, 2, 55);
    for (const x of [13, 23, 40, 50]) {
      ctx.fillStyle = '#686d68'; ctx.fillRect(x, 71, 2, 48);
      ctx.fillStyle = '#c4c9c2'; ctx.fillRect(x + 1, 71, 1, 48);
      ctx.fillStyle = '#666c67'; ctx.fillRect(x - 2, 105, 7, 2);
    }
    ctx.fillStyle = '#7c817b';
    for (const x of [3, 57]) for (const y of [77, 94, 111]) ctx.fillRect(x, y, 5, 3);
    ctx.fillStyle = '#515953';
    for (const left of [0, 64]) for (const x of [1, 59]) for (const y of [65, 123]) ctx.fillRect(left + x, y, 4, 4);
    ctx.fillStyle = '#a09b89'; ctx.fillRect(17, 27, 3, 19); ctx.fillRect(90, 12, 11, 3);
    ctx.restore();
    atlas = new THREE.CanvasTexture(canvas); atlas.colorSpace = THREE.SRGBColorSpace;
    atlas.wrapS = THREE.RepeatWrapping; atlas.name = 'port-original-iso';
    textures.add(atlas); used.texMiB += textureMiB;
    if (normalEnabled) {
      const pixels = new Uint8Array(size * size * 4);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const side = y < size / 2, back = !side && x >= size / 2;
        const phase = side ? (x + .5) / size * 6 % 1 : ((x - size / 2 + .5) / (size / 2) * 15) % 1;
        const slope = side || back ? phase >= .2 && phase < .35 ? -.8 : phase >= .7 && phase < .85 ? .8 : 0 : 0;
        const norm = Math.sqrt(1 + slope * slope);
        // DataTexture rows are bottom-up; match CanvasTexture's flipped image.
        const at = ((size - 1 - y) * size + x) * 4;
        pixels[at] = Math.round((slope / norm * .5 + .5) * 255); pixels[at + 1] = 128;
        pixels[at + 2] = Math.round((1 / norm * .5 + .5) * 255); pixels[at + 3] = 255;
      }
      normalAtlas = new THREE.DataTexture(pixels, size, size); normalAtlas.name = 'port-original-iso-normal';
      normalAtlas.wrapS = THREE.RepeatWrapping; normalAtlas.generateMipmaps = true;
      normalAtlas.minFilter = THREE.LinearMipmapLinearFilter; normalAtlas.magFilter = THREE.LinearFilter;
      normalAtlas.needsUpdate = true; textures.add(normalAtlas); used.texMiB += textureMiB;
    }
    return atlas;
  };
  const dim = size => {
    const dims = design.props.iso[size];
    if (!dims || typeof dims !== 'object') throw TypeError('invalid_container_size');
    return dims;
  };
  const castingSockets = (size = 'c20', { floor = [0, 0, 0] } = {}) => {
    ensure(); if (!pos3(floor)) throw TypeError('invalid_floor');
    const d = dim(size), [length, width] = d.castings;
    const bottom = [], top = [];
    for (const z of [-length / 2, length / 2]) for (const x of [-width / 2, width / 2]) {
      bottom.push([x + floor[0], floor[1], z + floor[2]]); top.push([x + floor[0], floor[1] + d.H, z + floor[2]]);
    }
    return freezeData({ size, floor: [...floor], bottom, top });
  };
  const truckSlot = (slotId = '40ft') => {
    ensure(); const row = design.vehicles.vehicles.skeletal_trailer_40.containerSlots.find(s => s.id === slotId);
    if (!row) throw TypeError('invalid_truck_slot');
    const size = slotId === '40ft' ? 'c40' : 'c20';
    return freezeData({ ...castingSockets(size, { floor: row.centre }), deckY: design.vehicles.vehicles.skeletal_trailer_40.dims.deckY });
  };
  const container = atomic(({ size = 'c20', instances = [{ position: [0, 0, 0] }] } = {}) => {
    ensure(); const d = dim(size);
    if (!Array.isArray(instances) || !instances.length || instances.length > design.tuning.props.maxInstancesPerBatch ||
        instances.some(i => !pos3(i.position) || (i.yaw !== undefined && !finite(i.yaw)) || (i.colour !== undefined && !design.props.container.palette.some(([k]) => k === i.colour)))) throw TypeError('invalid_instances');
    const group = new THREE.Group(); group.name = 'port-container-' + size;
    const row = design.props.props[size === 'c20' ? 'container_20' : 'container_40'];
    if (12 > row.tris[profile]) throw Error('prop_budget');
    const texture = !atlas && !materialFactory && (canvasFactory || globalThis.document?.createElement) ? textureMiB * (normalEnabled ? 2 : 1) : 0;
    if (!afford(1, instances.length * 12, texture)) { group.userData.cut = 'scene_budget'; return group; }
    const geometry = keep(whiteVertices(new THREE.BoxGeometry(d.W, d.H, d.L))); geometry.translate(0, d.H / 2, 0);
    const uv = geometry.attributes.uv, normals = geometry.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      if (Math.abs(normals.getZ(i)) === 1) uv.setXY(i, u / 2 + (normals.getZ(i) > 0 ? .5 : 0), v / 2);
      else uv.setXY(i, u * (normals.getX(i) ? d.L : d.W), .5 + v / 2);
    }
    const points = geometry.attributes.position;
    for (let i = 0; i < points.count; i++) if (Math.abs(points.getY(i)) < 1e-6) points.setY(i, 0);
    const map = materialFactory ? null : wearAtlas();
    const mat = material('prop.container_paint', map);
    const mesh = new THREE.InstancedMesh(geometry, mat, instances.length); mesh.name = 'iso-shells';
    meshes.add(mesh);
    const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), scale = new THREE.Vector3(1, 1, 1);
    const paints = [];
    instances.forEach((i, n) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i.yaw ?? 0);
      matrix.compose(new THREE.Vector3(...i.position), q, scale); mesh.setMatrixAt(n, matrix);
      const paintHex = design.props.colours[i.colour ?? design.props.container.palette[n % design.props.container.palette.length][0]];
      if (materialPort) paints.push(parameters(paintHex, 3));
      else mesh.setColorAt(n, new THREE.Color(paintHex));
      const sockets = castingSockets(size);
      const attach = new THREE.Group(); attach.name = 'castings-' + n; attach.position.fromArray(i.position); attach.quaternion.copy(q);
      for (const side of ['bottom', 'top']) sockets[side].forEach((p, index) => { const point = new THREE.Object3D(); point.name = 'casting-' + side + '-' + (index + 1); point.position.fromArray(p); attach.add(point); });
      group.add(attach);
    });
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere(); bind(mesh, 'prop.container_paint', paints, map, normalAtlas ?? null);
    group.add(mesh); group.userData.dimensions = { ...d }; group.userData.trisPerInstance = 12;
    return add(group, 1, 12 * instances.length);
  });
  const makeFenders = ({ positions = [[0, -0.7, 0]] } = {}, parent = root) => {
    ensure(); if (!Array.isArray(positions) || positions.some(p => !pos3(p))) throw TypeError('invalid_positions');
    const group = new THREE.Group(); group.name = 'port-fenders';
    const seg = design.tuning.props.fenderSegments[profile], tris = 4 * seg * positions.length;
    if (!positions.length || !afford(1, tris)) { group.userData.cut = 'scene_budget'; return group; }
    const geometry = keep(whiteVertices(new THREE.CylinderGeometry(0.5, 0.5, 2, seg, 1)));
    const mesh = new THREE.InstancedMesh(geometry, material('veh.rubber'), positions.length), matrix = new THREE.Matrix4();
    meshes.add(mesh);
    const paints = [];
    positions.forEach((p, i) => { matrix.makeTranslation(...p); mesh.setMatrixAt(i, matrix);
      const paintHex = design.props.colours['port.ctr_grey'];
      if (materialPort) paints.push(parameters(paintHex)); else mesh.setColorAt(i, new THREE.Color(paintHex)); });
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere(); bind(mesh, 'veh.rubber', paints); group.add(mesh);
    return add(group, 1, tris, parent);
  };
  const fenders = atomic(makeFenders);
  const quay = atomic(({ lengthM = design.tuning.props.quayDefaultLengthM, widthM = design.tuning.props.quayWidthM,
    withFenders = true, alreadyPresent = false } = {}) => {
    ensure(); if (!finite(lengthM) || lengthM <= 0 || lengthM > 240 || !finite(widthM) || widthM <= 0) throw TypeError('invalid_quay');
    const group = new THREE.Group(); group.name = 'port-quay';
    if (alreadyPresent) { group.userData.cut = 'existing_quay'; return group; }
    const positions = [];
    // Ø1 m rubber stands 15 cm clear of the face, with the authored 12 m pitch.
    if (withFenders) for (let x = 6; x < lengthM; x += 12) positions.push([x - lengthM / 2, -0.7, -widthM / 2 - .65]);
    const tri = 24 + positions.length * 4 * design.tuning.props.fenderSegments[profile];
    if (tri > design.props.props.quay.tris[profile] || !afford(1 + (positions.length ? 1 : 0), tri)) { group.userData.cut = 'scene_budget'; return group; }
    const slab = keep(new THREE.BoxGeometry(lengthM, design.tuning.props.quayDepthM, widthM)); slab.translate(0, -design.tuning.props.quayDepthM / 2, 0);
    const edge = keep(new THREE.BoxGeometry(lengthM, 0.012, 0.2)); edge.translate(0, 0.006, -widthM / 2 + 0.4);
    const paints = [];
    for (const [g, col] of [[slab, design.materials['ground.concrete_yard'].albedo_srgb.typ], [edge, design.props.colours['port.quay_edge']]]) {
      const colour = new THREE.Color(col), values = [];
      for (let i = 0; i < g.attributes.position.count; i++) {
        values.push(colour.r, colour.g, colour.b);
        if (materialPort) paints.push(parameters(col));
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(values, 3));
    }
    const merged = keep(mergeGeometries([slab, edge])); slab.dispose(); edge.dispose();
    geometries.delete(slab); geometries.delete(edge);
    const mesh = new THREE.Mesh(merged, material('ground.concrete_yard'));
    meshes.add(mesh); bind(mesh, 'ground.concrete_yard', paints); group.add(mesh);
    if (!materialPort) add(group, 1, 24);
    if (positions.length) { const f = makeFenders({ positions }, materialPort ? group : root); if (!materialPort) group.add(f); }
    if (materialPort) add(group, 1, 24);
    group.userData.tris = tri; return group;
  });
  const stats = () => freezeData({ profile, ...used, remaining: Object.fromEntries(Object.entries(ceiling).map(([k, v]) => [k, v - used[k]])),
    geometries: geometries.size, ownedMaterials: ownedMaterials.size, textures: textures.size, disposed,
    ...(materialPort ? { bindings: bindings.size, routes: { ...routes } } : {}) });
  const dispose = () => {
    if (disposed) return;
    if (building) throw Error('reentrant_port_dispose');
    disposed = true;
    root.removeFromParent(); root.clear();
    const none = new Set(), errors = [
      ...clean(bindings, none, b => b.release()), ...clean(meshes, none, m => m.dispose?.()),
      ...clean(geometries, none, g => g.dispose()), ...clean(ownedMaterials, none, m => m.dispose()),
      ...clean(textures, none, t => t.dispose()),
    ];
    materials.clear();
    for (const k of Object.keys(used)) used[k] = 0;
    if (errors.length) throw new AggregateError(errors, 'port_dispose_cleanup');
  };
  return Object.freeze({ root, container: Object.freeze(container), quay: Object.freeze(quay), fenders: Object.freeze(fenders),
    castingSockets: Object.freeze(castingSockets), truckSlot: Object.freeze(truckSlot), stats: Object.freeze(stats), dispose: Object.freeze(dispose) });
});
