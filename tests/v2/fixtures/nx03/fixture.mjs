// Private deterministic inputs; production gets explicit canonical mappings from its caller.
export const materialIds = Object.freeze({
  'prop.container_paint': 'XD2-F10-12/f12_kiosk_container_neutral',
  'veh.rubber': 'XD5/road_concrete_slab_a',
  'ground.concrete_yard': 'XD5/road_concrete_slab_a',
});
export const profiles = Object.freeze(['T0', 'T1', 'T2M', 'T2', 'T3']);
export const sampleInstances = Object.freeze([
  Object.freeze({ position: Object.freeze([-4, 0, 0]), colour: 'port.ctr_red', yaw: .12 }),
  Object.freeze({ position: Object.freeze([0, 0, 0]), colour: 'port.ctr_blue', yaw: -.08 }),
]);
export function populate(props) {
  props.container({ instances: sampleInstances });
  props.container({ size: 'c40', instances: [{ position: [4, 0, 0], colour: 'port.ctr_green' }] });
  props.quay();
  return props;
}
export function meshList(root) { const out = []; root.traverse(o => { if (o.isMesh) out.push(o); }); return out; }
export function census(root) {
  const meshes = meshList(root);
  return { calls: meshes.length, tris: meshes.reduce((sum, m) => sum + (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1), 0) };
}
// Record canvas commands as well as producing deterministic RGBA. The browser
// probe uses the real 2D canvas. This fixture does not pretend to rasterize strokes.
export function canvasFixture() {
  const commands = [], state = {}, ctx = new Proxy(state, {
    get(_t, key) { return (...args) => commands.push([key, ...args]); },
    set(t, key, value) { commands.push([key, value]); t[key] = value; return true; },
  });
  return { width: 0, height: 0, commands, getContext: () => ctx };
}
