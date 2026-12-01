import * as THREE from 'three';
import { kitMaterial, OPT } from '../../models_kit.js';
import { buildVehicleGeometry } from '../../v2/vehicle_kit.js';
import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';
import { createPortTruckReplay } from '../../shared/v2/jobs/port/truck_physics.js';

export const createShipTruck = Object.freeze(({ profile = 'T1' } = {}) => {
  const root = new THREE.Group(); root.name = 'ship-tractor-trailer';
  const material = kitMaterial({ name: 'g5b_truck', std: ['T3', 'T2', 'T2M'].includes(profile) });
  const geometries = [], meshes = [];
  for (const kind of ['container_tractor', 'skeletal_trailer_40']) {
    const geometry = buildVehicleGeometry(kind, { profile }); geometries.push(geometry);
    geometry.setAttribute('aOpt', new THREE.InstancedBufferAttribute(new Float32Array([1 << OPT.PARKED]), 1));
    const mesh = new THREE.InstancedMesh(geometry, material, 1); mesh.name = kind;
    mesh.setColorAt(0, new THREE.Color(PORT_DESIGN.vehicles.vehicles.container_tractor.paintDefault[0])); mesh.frustumCulled = false;
    meshes.push(mesh); root.add(mesh);
  }
  const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), scale = new THREE.Vector3(1, 1, 1);
  let disposed = false;
  const update = state => {
    if (disposed || !state) return;
    for (const [i, key] of ['tractor', 'trailer'].entries()) {
      const p = state[key]; if (!p) continue;
      matrix.compose(new THREE.Vector3(p.x, 0, p.z), q.setFromAxisAngle(up, p.heading), scale);
      meshes[i].setMatrixAt(0, matrix); meshes[i].instanceMatrix.needsUpdate = true;
    }
  };
  return Object.freeze({ root, update, stats: () => Object.freeze({ calls: disposed ? 0 : 2, tris: disposed ? 0 : geometries.reduce((n, g) => n + g.userData.triangles, 0), texMiB: 0, particles: 0, lights: 0 }),
    dispose() { if (disposed) return; disposed = true; meshes.forEach(m => m.dispose()); geometries.forEach(g => g.dispose()); root.removeFromParent(); root.clear(); } });
});

// Only the local driver's handlers/replay. The parent owns the frame and its leases.
export const mountPortTruck = Object.freeze(({ enabled, task, frame, recorder, clock, onEvent, onMilestone, onSubmit, onCancel, props } = {}) => {
  const noop = () => {};
  if (!enabled) return Object.freeze({ update: noop, resize: noop, dispose: noop, snapshot: () => null });
  const root = frame.root, doc = root.ownerDocument, win = doc.defaultView, controls = root.querySelector('[data-port-slot="controls"]');
  const driver = createPortTruckReplay(task), removers = [], keys = new Set(); let disposed = false, seen = 0;
  const listen = (el, type, fn) => { el?.addEventListener(type, fn); removers.push(() => el?.removeEventListener(type, fn)); };
  const record = (kind, payload) => {
    const r = recorder.record({ atMs: clock.nowMs(), kind, payload });
    if (r.ok) { driver.enqueue([r.event]); onEvent?.(r.event); }
    return r;
  };
  const axis = (c, v) => {
    if (disposed || v === 0 && !recorder.snapshot().held.some(h => h.kind === 'ax' && h.payload.c === c)) return;
    record('ax', { c, v });
  };
  const release = () => { keys.clear(); const r = recorder.releaseAll(clock.nowMs()); for (const e of r.events) { driver.enqueue([e]); onEvent?.(e); } };
  const button = (label, c, click) => {
    const b = doc.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.truck = c; b.setAttribute('aria-label', label); controls.append(b);
    if (click) listen(b, 'click', click); return b;
  };
  const hold = (label, c, v) => {
    const b = button(label, c + '_' + v);
    listen(b, 'pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); axis(c, v); });
    listen(b, 'pointerup', () => axis(c, 0)); listen(b, 'pointercancel', release); listen(b, 'lostpointercapture', release); return b;
  };
  hold('Tiến chậm W', 'drive', .25); hold('Trái A', 'steer', -1); hold('Phải D', 'steer', 1);
  button('Dừng S', 'stop', release);
  const current = () => task.containerSlots[driver.snapshot().state.index];
  const tap = c => { const slot = current(); if (slot) record('tap', { c, id: slot.id }); };
  const park = button('Đỗ vào ô', 'park', () => tap('park')), depart = button('Rời ô', 'depart', () => tap('depart')),
    left = button('Đã ra khỏi ô', 'left', () => tap('left'));
  button('Nộp vòng', 'finish', () => { const r = record('tap', { c: 'finish', id: task.id }); if (r.ok) { update(); if (driver.snapshot().state.finished) onSubmit?.(); } });
  const keyAxis = () => { axis('drive', keys.has('KeyW') ? .25 : 0); axis('steer', (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0)); };
  listen(win, 'keydown', e => {
    if (e.repeat || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '')) return;
    if (['KeyW', 'KeyA', 'KeyD', 'KeyS'].includes(e.code)) { e.preventDefault(); keys.add(e.code); if (e.code === 'KeyS') release(); else keyAxis(); }
  });
  listen(win, 'keyup', e => { if (keys.delete(e.code)) keyAxis(); }); listen(win, 'blur', release); listen(root, 'pointercancel', release);
  function update() {
    if (disposed) return;
    let snap = driver.drainTo(clock.nowMs()); while (!snap.caughtUp) snap = driver.advance(0);
    props?.update(snap.state);
    for (const m of snap.state.milestones.slice(seen)) onMilestone?.(m);
    seen = snap.state.milestones.length;
    park.disabled = snap.state.phase !== 'approach'; depart.disabled = snap.state.phase !== 'waiting'; left.disabled = snap.state.phase !== 'departing';
    frame.update({ hint: snap.state.phase === 'waiting' ? 'Đợi cẩu đặt hàng rồi rời ô' : 'Chỉ tiến · Không tiêu hao nhiên liệu' });
  }
  return Object.freeze({ root, update, release, resize: noop, snapshot: () => ({ replay: driver.snapshot(), recorder: recorder.snapshot(), disposed }),
    dispose() { if (disposed) return; release(); disposed = true; for (const f of removers.reverse()) f(); controls.replaceChildren(); onCancel = undefined; } });
});
