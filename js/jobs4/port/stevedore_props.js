// Original procedural D5 stevedore kit. Geometry/state only: the caller owns rendering.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';
import { freezeData } from '../../shared/v2/econ.js';
import { createPortProps } from './props.js';

const finite = Number.isFinite;
export const createStevedoreProps = Object.freeze(({ profile = 'T1', design = PORT_DESIGN, task,
  materialFactory, canvasFactory, remainingBudget, withContainers = true, alreadyPresentQuay = false } = {}) => {
  if (!design.budgets.classes.profiles.includes(profile)) throw TypeError('invalid_profile');
  const root = new THREE.Group(); root.name = 'stevedore-kit';
  const rows = design.props.props, colours = design.props.colours, caps = design.budgets.classes.outdoor;
  const ceiling = Object.fromEntries(Object.keys(caps).map(k => [k, Math.max(0, Math.min(caps[k][profile], remainingBudget?.[k] ?? Infinity))]));
  const common = createPortProps({ profile, design, materialFactory, canvasFactory, remainingBudget: ceiling }); root.add(common.root);
  const geometries = new Set(), meshes = new Set(), owned = new Set(), textures = new Set(), materials = new Map(), perProp = [], cuts = [];
  let disposed = false;
  const used = { calls: 0, tris: 0, texMiB: 0, particles: 0, lights: 0 };
  const ensure = () => { if (disposed) throw Error('disposed'); };
  const commonUsed = () => { const s = common.stats(); return Object.fromEntries(Object.keys(used).map(k => [k, s[k]])); };
  const afford = (calls, tris, texMiB = 0) => { const c = commonUsed(); return used.calls + c.calls + calls <= ceiling.calls && used.tris + c.tris + tris <= ceiling.tris && used.texMiB + c.texMiB + texMiB <= ceiling.texMiB; };
  const material = (id, map = null) => {
    // T0 shares the two material classes across all kit objects; colours stay per vertex.
    if (profile === 'T0') id = id === 'veh.rubber' ? id : 'metal.steel_painted';
    const key = map ? id + ':' + map.uuid : id;
    if (materials.has(key)) return materials.get(key);
    const token = design.materials[id], offered = materialFactory?.({ id, profile, token, vertexColors: true, map });
    if (materialFactory && !offered?.material?.isMaterial) throw TypeError('invalid_material_factory');
    const m = offered?.material ?? new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true,
      roughness: (token.roughness[0] + token.roughness[1]) / 2, metalness: token.metalness, map });
    if (!offered || offered.owned === true) owned.add(m); materials.set(key, m); return m;
  };
  const colourGeometry = (g, colour) => {
    const c = new THREE.Color(colours[colour] ?? colour), a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  };
  const box = (size, position, colour) => {
    const g = colourGeometry(new THREE.BoxGeometry(...size), colour); g.translate(...position); return g;
  };
  const quad = (w, h, position, colour, horizontal = false) => {
    const g = colourGeometry(new THREE.PlaneGeometry(w, h), colour);
    if (horizontal) g.rotateX(-Math.PI / 2); g.translate(...position); return g;
  };
  const join = parts => { const merged = mergeGeometries(parts, false); for (const p of parts) p.dispose(); return merged; };
  const triangles = g => (g.index?.count ?? g.attributes.position.count) / 3;
  const checkProp = (id, g) => {
    const tris = triangles(g), cap = rows[id].tris?.[profile];
    if (finite(cap) && tris > cap) { g.dispose(); throw Error(`prop_budget:${id}:${tris}>${cap}`); }
    perProp.push({ id, trisPerInstance: tris, ceiling: cap ?? null }); return g;
  };
  const addMesh = (name, g, matId, count = 1) => {
    const tris = triangles(g) * count;
    if (!afford(1, tris)) { cuts.push(name); g.dispose(); return null; }
    geometries.add(g); const mesh = count === 1 ? new THREE.Mesh(g, material(matId)) : new THREE.InstancedMesh(g, material(matId), count);
    mesh.name = name; mesh.frustumCulled = false; meshes.add(mesh); root.add(mesh); used.calls++; used.tris += tris; return mesh;
  };
  const batch = (name, geometry, instances, matId) => {
    if (!instances.length) { geometry.dispose(); return null; }
    const mesh = addMesh(name, geometry, matId, instances.length);
    if (mesh && instances.length === 1 && !mesh.isInstancedMesh) { mesh.position.fromArray(instances[0]); return mesh; }
    if (mesh) { const m = new THREE.Matrix4(); instances.forEach((p, i) => mesh.setMatrixAt(i, m.makeTranslation(...p))); mesh.instanceMatrix.needsUpdate = true; }
    return mesh;
  };
  const dispose = () => {
    if (disposed) return; disposed = true;
    common.dispose(); for (const m of meshes) m.dispose?.(); for (const g of geometries) g.dispose(); for (const m of owned) m.dispose(); for (const t of textures) t.dispose();
    meshes.clear(); geometries.clear(); owned.clear(); textures.clear(); materials.clear();
    root.removeFromParent(); root.clear(); for (const k of Object.keys(used)) used[k] = 0;
  };
  try {
  const bounds = task?.bounds ?? [-8, -5, 8, 12];
  common.quay({ lengthM: bounds[2] - bounds[0], widthM: bounds[3] - bounds[1], withFenders: false, alreadyPresent: alreadyPresentQuay });
  // Common quay is centred, then positioned under this task-local course.
  const slab = common.root.getObjectByName('port-quay'); if (slab) slab.position.set((bounds[0] + bounds[2]) / 2, 0, (bounds[1] + bounds[3]) / 2);
  const pd = rows.pallet_1210.dims;
  const pieces = task?.pieces ?? ['sack_25', 'sack_50', 'carton_s', 'carton_m', 'crate_wood', 'bale_cloth'].map((prop, i) => ({
    id: `kit_${i}`, prop, dims: [rows[prop].dims[0], rows[prop].dims[2], rows[prop].dims[1]],
    from: { x: i % 3 * pd[0], y: 0, z: Math.floor(i / 3) * pd[1] }, slot: { x: 4, y: 0, z: i * pd[1] }, bay: 0, owner: 'self' }));
  const palletGeometry = () => checkProp('pallet_1210', profile === 'T0' || profile === 'T1'
    ? box([pd[0], pd[2], pd[1]], [0, pd[2] / 2, 0], 'port.pallet_wood')
    : join([box([pd[0], pd[2] / 3, pd[1]], [0, pd[2] * 5 / 6, 0], 'port.pallet_wood'),
      ...[-1, 0, 1].map(i => box([pd[0], pd[2] * 2 / 3, pd[1] / 8], [0, pd[2] / 3, i * pd[1] / 3], 'port.pallet_wood'))]));
  const palletPositions = task?.forklift ? pieces.map(p => [p.from.x, 0, p.from.z]) : [[task?.pallet.x ?? 4, 0, task?.pallet.z ?? 0]];
  const pallets = batch('stevedore-pallets', palletGeometry(), palletPositions, 'fabric.canvas_awning');
  const detailedCargo = profile === 'T2' || profile === 'T3';
  // Four original albedo tiles: woven/sewn sack, plain taped kraft, wood grain,
  // and woven wrapping with two bands. No lettering or borrowed image assets.
  const atlasSide = design.tuning.props.atlasSizePx * 2, tileSide = atlasSide / 2;
  const atlasMiB = atlasSide ** 2 * 4 * 4 / 3 / 1048576;
  let atlas;
  const cargoAtlas = () => {
    if (atlas) return atlas;
    if (!afford(0, 0, atlasMiB)) { cuts.push('cargo-texture'); return null; }
    const canvas = canvasFactory ? canvasFactory() : globalThis.document?.createElement?.('canvas');
    const ctx = canvas?.getContext?.('2d'); if (!ctx) return null;
    canvas.width = canvas.height = atlasSide;
    for (let tile = 0; tile < 4; tile++) {
      const x = tile % 2 * tileSide, y = Math.floor(tile / 2) * tileSide, s = tileSide;
      ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, s, s);
      if (tile === 0 || tile === 3) {
        ctx.fillStyle = '#e8e5dc';
        for (let n = 4; n < s; n += 8) { ctx.fillRect(n, 0, 1, s); ctx.fillRect(0, n, s, 1); }
        ctx.strokeStyle = '#756d59'; ctx.lineWidth = 2; ctx.strokeRect(7, 7, s - 14, s - 14);
        ctx.fillStyle = '#756d59';
        for (let n = 12; n < s - 10; n += 6) { ctx.fillRect(n, 4, 2, 6); ctx.fillRect(n, s - 10, 2, 6); }
      }
      if (tile === 1) {
        ctx.fillStyle = '#e2c995'; ctx.fillRect(s * .42, 0, s * .16, s);
        ctx.fillStyle = '#b0a38c'; ctx.fillRect(s * .49, 0, 2, s);
        ctx.strokeStyle = '#c6b9a3'; ctx.lineWidth = 2; ctx.strokeRect(2, 2, s - 4, s - 4);
      }
      if (tile === 2) {
        ctx.strokeStyle = '#d1bfa4'; ctx.lineWidth = 2;
        for (let n = 5; n < s; n += 9) { ctx.beginPath(); ctx.moveTo(0, n); ctx.lineTo(s * .45, n + 3); ctx.lineTo(s, n); ctx.stroke(); }
      }
      if (tile === 3) { ctx.fillStyle = colours['port.strap_teal']; for (const n of [.22, .72]) ctx.fillRect(s * n, 0, s * .08, s); }
      ctx.restore();
    }
    atlas = new THREE.CanvasTexture(canvas); atlas.name = 'stevedore-original-cargo'; atlas.colorSpace = THREE.SRGBColorSpace;
    textures.add(atlas); used.texMiB += atlasMiB; return atlas;
  };
  const pillow = (segments, radius) => {
    const g = colourGeometry(new THREE.BoxGeometry(1, 1, 1, ...segments), '#ffffff');
    const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), inner = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); inner.copy(v).clampScalar(-.5 + radius, .5 - radius); v.sub(inner).normalize();
      n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(radius).add(inner); p.setXYZ(i, v.x, v.y + .5, v.z);
    }
    return g;
  };
  const cargoShape = kind => {
    if (kind === 'sack') return pillow([4, 3, 3], .22);
    if (kind === 'bale') return pillow([2, 2, 2], .1);
    if (kind === 'crate') {
      const parts = [], h = 1 / 3 - .02;
      for (const y of [h / 2, .5, 1 - h / 2]) for (const side of [-1, 1]) {
        parts.push(box([1, h, .08], [0, y, side * .46], '#ffffff'));
        parts.push(box([.08, h, .84], [side * .46, y, 0], '#ffffff'));
      }
      parts.push(box([1, .04, 1], [0, .98, 0], '#ffffff')); return join(parts);
    }
    return box([1, 1, 1], [0, .5, 0], '#ffffff');
  };
  const cargoGroups = new Map(), cargoSlots = [];
  pieces.forEach((p, i) => {
    const kind = !detailedCargo ? 'box' : p.prop.startsWith('sack_') ? 'sack' : p.prop.startsWith('carton_') ? 'carton' : p.prop === 'crate_wood' ? 'crate' : 'bale';
    if (!cargoGroups.has(kind)) cargoGroups.set(kind, []); cargoGroups.get(kind).push({ p, i });
  });
  const cargoMeshes = [];
  for (const [kind, entries] of cargoGroups) {
    const g = cargoShape(kind), tris = triangles(g);
    for (const { p } of entries) if (!perProp.some(r => r.id === p.prop)) {
      if (tris > rows[p.prop].tris[profile]) { g.dispose(); throw Error('prop_budget:' + p.prop); }
      perProp.push({ id: p.prop, trisPerInstance: tris, ceiling: rows[p.prop].tris[profile] });
    }
    if (!afford(1, entries.length * tris)) { g.dispose(); cuts.push('cargo-' + kind); continue; }
    const map = detailedCargo ? cargoAtlas() : null;
    if (map) {
      const tile = ['sack', 'carton', 'crate', 'bale'].indexOf(kind), uv = g.attributes.uv;
      // Inset UVs keeps mip-filtered edges within their own tile.
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (tile % 2 + .02 + uv.getX(i) * .96) / 2, (1 - Math.floor(tile / 2) + .02 + uv.getY(i) * .96) / 2);
    }
    // Force instancing even for one piece: state changes its transform and colour.
    geometries.add(g); const cargo = new THREE.InstancedMesh(g, material('fabric.canvas_awning', map), entries.length);
    cargo.name = detailedCargo ? 'stevedore-cargo-' + kind : 'stevedore-cargo'; cargo.frustumCulled = false;
    meshes.add(cargo); root.add(cargo); cargoMeshes.push(cargo); used.calls++; used.tris += entries.length * tris;
    entries.forEach(({ i }, index) => { cargoSlots[i] = { cargo, index }; });
  }
  const rack = rows.pallet_rack.dims;
  if (task?.forklift) {
    const parts = [], thin = rack.depth / 10;
    for (const x of [-rack.bayW / 2, rack.bayW / 2]) parts.push(profile === 'T0'
      ? quad(thin, rack.height, [x, rack.height / 2, -rack.depth / 2], 'port.rack_blue')
      : box([thin, rack.height, thin], [x, rack.height / 2, 0], 'port.rack_blue'));
    for (const y of rack.beamsAt) for (const z of [-rack.depth / 2, rack.depth / 2]) parts.push(profile === 'T0'
      ? quad(rack.bayW, thin, [0, y + thin / 2, z], 'port.rack_orange')
      : box([rack.bayW, thin, thin], [0, y + thin / 2, z], 'port.rack_orange'));
    const g = join(parts);
    // The simple T1 beam LOD is 96 tris, so remove back faces to meet D5's 80 cap.
    if (triangles(g) > rows.pallet_rack.tris[profile]) {
      g.dispose();
      const flat = [];
      for (const x of [-rack.bayW / 2, rack.bayW / 2]) flat.push(quad(thin, rack.height, [x, rack.height / 2, -rack.depth / 2], 'port.rack_blue'));
      for (const y of rack.beamsAt) for (const z of [-rack.depth / 2, rack.depth / 2]) flat.push(quad(rack.bayW, thin, [0, y + thin / 2, z], 'port.rack_orange'));
      batch('stevedore-racks', checkProp('pallet_rack', join(flat)), [...new Set(pieces.map(p => p.bay))].map(b => [task.pallet.x + b * rack.bayW, 0, 0]), 'metal.steel_painted');
    } else batch('stevedore-racks', checkProp('pallet_rack', g), [...new Set(pieces.map(p => p.bay))].map(b => [task.pallet.x + b * rack.bayW, 0, 0]), 'metal.steel_painted');
  }
  const forklift = task?.forklift ?? true, vehicle = new THREE.Group(); vehicle.name = forklift ? 'stevedore-forklift' : 'stevedore-hand-truck'; root.add(vehicle);
  const addVehicle = (name, g, id) => { const mesh = addMesh(name, g, id); if (mesh) vehicle.add(mesh); return mesh; };
  let forks;
  if (forklift) {
    const d = rows.forklift_15.dims, w = d.width, length = d.lengthNoForks, h = d.guardH;
    const parts = [box([w, h / 3, length], [0, h / 3, -length / 2], 'port.forklift_ochre'),
      box([w * 2 / 3, h / 4, length / 3], [0, h / 2, -length * 3 / 4], 'port.hazard_black'),
      box([w, h / 24, length / 2], [0, h, -length / 2], 'port.hazard_black')];
    for (const x of [-w / 2, w / 2]) for (const z of [-length / 4, -length * 3 / 4]) parts.push(box([w / 16, h / 2, w / 16], [x, h * 3 / 4, z], 'port.hazard_black'));
    for (const x of [-w / 3, w / 3]) parts.push(box([w / 14, d.mastLowered, w / 14], [x, d.mastLowered / 2, 0], 'port.hazard_black'));
    const body = join(parts);
    const tyreParts = [], seg = profile === 'T0' ? 4 : design.tuning.props.fenderSegments[profile];
    for (const x of [-w / 2, w / 2]) for (const z of [-length / 4, -length * 3 / 4]) {
      const g = colourGeometry(new THREE.CylinderGeometry(w / 4, w / 4, w / 5, seg), 'port.hazard_black'); g.rotateZ(Math.PI / 2); g.translate(x, w / 4, z); tyreParts.push(g);
    }
    const tyres = join(tyreParts), forkParts = [];
    for (const x of [-w / 3, w / 3]) forkParts.push(box([w / 12, w / 20, d.forkL], [x, w / 40, d.forkL / 2], 'port.hazard_black'));
    const fg = join(forkParts);
    const total = triangles(body) + triangles(tyres) + triangles(fg);
    if (total > rows.forklift_15.tris[profile]) throw Error('prop_budget:forklift_15');
    perProp.push({ id: 'forklift_15', trisPerInstance: total, ceiling: rows.forklift_15.tris[profile] });
    addVehicle('forklift-body-and-tyres', join([body, tyres]), 'veh.paint'); forks = addVehicle('forklift-forks', fg, 'metal.steel_painted');
  } else {
    const d = rows.hand_truck.dims, parts = [box([d.plate[0], d.wheelDia / 10, d.plate[1]], [0, d.wheelDia / 20, 0], 'port.crane_blue')];
    for (const x of [-d.plate[0] / 2, d.plate[0] / 2]) parts.push(box([d.wheelDia / 8, d.heightM, d.wheelDia / 8], [x, d.heightM / 2, -d.plate[1] / 2], 'port.crane_blue'));
    const seg = profile === 'T0' ? 4 : design.tuning.props.fenderSegments[profile];
    for (const x of [-d.plate[0] / 2, d.plate[0] / 2]) { const g = colourGeometry(new THREE.CylinderGeometry(d.wheelDia / 2, d.wheelDia / 2, d.wheelDia / 3, seg), 'port.hazard_black'); g.rotateZ(Math.PI / 2); g.translate(x, d.wheelDia / 2, 0); parts.push(g); }
    addVehicle('hand-truck', checkProp('hand_truck', join(parts)), 'metal.steel_painted');
  }
  const chock = rows.chock_wood.dims;
  batch('stevedore-chocks', checkProp('chock_wood', box([chock[0], chock[2], chock[1]], [0, chock[2] / 2, 0], 'port.chock')),
    pieces.map(p => [p.slot.x + p.dims[0] / 2, p.slot.y, p.slot.z]), 'fabric.canvas_awning');
  let straps;
  if (profile !== 'T0' && task?.forklift) {
    const width = rows.strap_ratchet.dims.widthMm / 1000;
    straps = batch('stevedore-straps', checkProp('strap_ratchet', join([
      quad(width, pd[1], [0, rows.crate_wood.dims[2] + pd[2], 0], 'port.strap_teal', true),
      quad(width, rows.crate_wood.dims[2], [0, rows.crate_wood.dims[2] / 2 + pd[2], -pd[1] / 2], 'port.strap_teal'),
      box([width * 4, width, width * 2], [0, pd[2], pd[1] / 2], 'port.strap_teal')
    ])), pieces.map(p => [p.slot.x, p.slot.y, p.slot.z]), 'fabric.canvas_awning');
  }
  const markG = checkProp('yard_marks', quad(rack.bayW, rack.depth, [0, .001, 0], 'port.quay_edge', true));
  batch('stevedore-yard-marks', markG, [[task?.pallet.x ?? 4, 0, 0]], 'ground.concrete_yard');
  // Decorative common containers are cut before useful kit props at T0/budget pressure.
  if (withContainers && afford(1, 12)) common.container({ size: 'c20', instances: [{ position: [bounds[0] / 2, 0, bounds[1] + design.props.iso.c20.W], colour: 'port.ctr_blue' }] });
  let ghost = null;
  if (profile !== 'T0' && afford(1, 12)) {
    ghost = addMesh('stevedore-load-ghost', colourGeometry(new THREE.BoxGeometry(1, 1, 1), 'port.strap_teal'), 'prop.wire');
    if (ghost) { ghost.material = ghost.material.clone(); ghost.material.wireframe = true; owned.add(ghost.material); ghost.visible = false; }
  }
  const matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion(), position = new THREE.Vector3(), scale = new THREE.Vector3();
  const update = state => {
    ensure();
    const active = state?.pieces ?? pieces.map(p => ({ ...p, position: p.from, status: 'waiting' }));
    active.forEach((p, i) => {
      let at = p.position ?? p.from, yaw = p.placedYawDeg ?? 0;
      if (p.id === state?.carrying) { at = { x: state.actor.x + state.aim.x / 100, y: task.forklift ? state.forkY : pd[2], z: state.actor.z + state.aim.z / 100 }; yaw = state.loadYawDeg; }
      const d = rows[p.prop].dims, palletY = task?.forklift ? pd[2] : 0;
      position.set(at.x, at.y + palletY, at.z); rotation.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw * Math.PI / 180); scale.set(d[0], d[2], d[1]); matrix.compose(position, rotation, scale);
      const slot = cargoSlots[i]; slot?.cargo.setMatrixAt(slot.index, matrix); slot?.cargo.setColorAt(slot.index, new THREE.Color(colours[rows[p.prop].colour] ?? colours['port.ctr_blue']));
      if (task?.forklift && pallets?.isInstancedMesh) { position.set(at.x, at.y, at.z); matrix.compose(position, rotation, new THREE.Vector3(1, 1, 1)); pallets.setMatrixAt(i, matrix); }
    });
    for (const cargo of cargoMeshes) { cargo.instanceMatrix.needsUpdate = true; if (cargo.instanceColor) cargo.instanceColor.needsUpdate = true; }
    if (pallets?.isInstancedMesh) pallets.instanceMatrix.needsUpdate = true;
    if (state?.actor) { vehicle.position.set(state.actor.x, 0, state.actor.z); vehicle.rotation.y = state.actor.yawDeg * Math.PI / 180; }
    if (forks) { forks.position.y = state?.forkY ?? 0; forks.rotation.x = (state?.mastTiltDeg ?? 0) * Math.PI / 180; }
    if (straps) straps.visible = Boolean(state?.pieces?.some(p => p.strapTaps >= 2));
    if (ghost) {
      const p = active.find(p => p.id === state?.carrying); ghost.visible = Boolean(p);
      if (p) { ghost.position.set(p.slot.x, p.slot.y + p.dims[1] / 2, p.slot.z); ghost.scale.set(p.dims[0], p.dims[1], p.dims[2]); }
    }
  };
  const stats = () => {
    const c = commonUsed(), totals = Object.fromEntries(Object.keys(used).map(k => [k, used[k] + c[k]]));
    return freezeData({ profile, disposed, used: totals, own: { ...used }, common: c, ceiling, perProp: [...perProp], cuts: [...cuts], g: 'N/A: no renderer' });
  };
  update();
  return Object.freeze({ root, common, update: Object.freeze(update), stats: Object.freeze(stats), dispose: Object.freeze(dispose) });
  } catch (error) { dispose(); throw error; }
});
