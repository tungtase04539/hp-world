import {nearbyCast} from '../../cast/nearby.js';
import { loadAodaiActor } from './aodai.js';

const finiteSpot = spot => spot && ['x', 'y', 'z', 'yaw'].every(key => Number.isFinite(spot[key]));
const talkOpenDefault = id => typeof document !== 'undefined' && !!document.querySelector?.(`[data-nq-teacher-id="${id}"]`);

// TEACHER1: `focus()` = the player in the roster's own coordinates (optional: the áo dài teachers turn and nod);
// `actorFor(id, yaw)` resolves to an animated model or null. The procedural figure is always built first and is only
// hidden once the model is ready, so a failed or slow download leaves the old teacher standing.
export function createTeacherRoster({ makeHumanoid, teachers, spots, parent, tier = 1, focus = null, actorFor = loadAodaiActor, talkOpen = talkOpenDefault }) {
  const built = [], missing = [], idle = [], actors = new Map();
  const staff=new Map();
  let disposed = false, elapsed = 0, talkClock = 0, talking = new Set();
  function dropActor(id) {
    const entry = actors.get(id);
    if (!entry) return;
    actors.delete(id);
    try { entry.actor.dispose(); } catch { /* the fallback figure matters more than a clean release */ }
    entry.row.rig.mesh.visible = true;
  }
  function attach(row, yaw) {
    let pending;
    try { pending = actorFor?.(row.id, yaw); } catch { return; }
    if (!pending || typeof pending.then !== 'function') return;
    pending.then(actor => {
      if (!actor) return;
      if (disposed) { actor.dispose(); return; }
      row.rig.group.add(actor.group);
      row.rig.mesh.visible = false;
      actors.set(row.id, { actor, row });
    }).catch(error => { try { console.warn('[nq] teacher model unavailable, keeping the simple figure:', error?.message ?? error); } catch { /* no console */ } });
  }
  const onNq = event => {
    const detail = event?.detail;
    if (detail?.type === 'flower_given') { try { actors.get(detail.teacherId)?.actor.play('Receive'); } catch { dropActor(detail.teacherId); } }
  };
  try { globalThis.addEventListener?.('hp3d:nq', onNq); } catch { /* headless */ }
  for (const teacher of teachers) {
    const spot = spots?.[teacher.id];
    if (!finiteSpot(spot)) { missing.push(teacher.id); continue; }
    const { shirt, shorts, hair, skin } = teacher.look;
    // NQQA1: the body builder defaults to a yellow tourist backpack; staff carry none, and the two
    // "Cô …" teachers get the long-hair head so they do not read as men.
    const rig = makeHumanoid({ shirt, shorts, hair, skin, shortsLong: true, hat: null, backpack: null, longHair: /^Cô(\s|$)/u.test(teacher.role?.vi ?? '') });
    rig.group.name = 'nq_teacher:' + teacher.id;
    rig.group.userData.nqTeacherId = teacher.id;
    rig.group.position.set(spot.x, spot.y, spot.z);
    rig.group.rotation.y = spot.yaw;
    parent.add(rig.group);
    built.push(Object.freeze({ id: teacher.id, cell: teacher.cell, rig }));
    if(actorFor===loadAodaiActor&&['nq_t02','nq_t04'].includes(teacher.id)){
      const resident=nearbyCast(rig.group,'P15',tier,{standIn:rig.mesh,guard:teacher.id==='nq_t04'});
      staff.set(teacher.id,{resident,rig});if(!focus)resident.update(0);
    }else attach(built[built.length - 1], spot.yaw);
    idle.push({ bone: rig.torso, rotation: rig.torso?.rotation.x ?? 0, scale: rig.torso?.scale.y ?? 1 });
  }
  function nearest(pos, radius) {
    if (disposed || !pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.z) || !Number.isFinite(radius) || radius < 0) return null;
    let best = null, distance = radius;
    for (const row of built) {
      const point = row.rig.group.position;
      const candidate = Math.hypot(point.x - pos.x, point.z - pos.z);
      if (candidate <= distance && (best === null || candidate < distance)) { best = row; distance = candidate; }
    }
    return best;
  }
  function update(dt, time) {
    if (disposed) return;
    elapsed = Number.isFinite(time) ? time % (Math.PI * 2) : (elapsed + (Number.isFinite(dt) ? Math.max(0, Math.min(.1, dt)) : 0)) % (Math.PI * 2);
    for (let index = 0; index < idle.length; index++) {
      const pose = idle[index];
      if (!pose.bone) continue;
      const breath = Math.sin(elapsed + index * .7);
      pose.bone.rotation.x = pose.rotation + breath * .007;
      pose.bone.scale.y = pose.scale * (1 + breath * .004);
    }
    for(const [id,{resident,rig}] of staff){
      const target=focus?.(),p=rig.group.position;
      const d=target?Math.hypot(target.x-p.x,target.z-p.z):0;
      resident.update(dt,parent.visible?d:Infinity,globalThis.__hp?.camera);
      if(resident.loaded)resident.play(talkOpen(id)?'Serve':'Idle');
    }
    if (!actors.size) return;
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(.1, dt)) : 0;
    talkClock -= step;
    if (talkClock <= 0) { talkClock = .25; talking = new Set(); for (const id of actors.keys()) { try { if (talkOpen(id)) talking.add(id); } catch { /* no DOM */ } } }
    let player = null;
    try { player = focus?.() ?? null; } catch { player = null; }
    for (const [id, { actor, row }] of [...actors]) {
      const group = row.rig.group;
      let local = null;
      if (player && Number.isFinite(player.x) && Number.isFinite(player.z)) {
        const dx = player.x - group.position.x, dz = player.z - group.position.z, c = Math.cos(group.rotation.y), s = Math.sin(group.rotation.y);
        local = { x: dx * c - dz * s, z: dx * s + dz * c };
      }
      try { actor.update(step, local, talking.has(id)); } catch { dropActor(id); }
    }
  }
  function stats() {
    let meshes = 0, tris = 0;
    if (!disposed) for (const { id, rig } of built) {
      rig.group.traverse(node => { if (node.isMesh) meshes++; });
      tris += staff.get(id)?.resident.tris ?? actors.get(id)?.actor.tris ?? rig.tris;
    }
    return { meshes, tris };
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    try { globalThis.removeEventListener?.('hp3d:nq', onNq); } catch { /* headless */ }
    for(const {resident} of staff.values())resident.dispose();staff.clear();
    for (const id of [...actors.keys()]) dropActor(id);
    for (const { rig } of built) {
      rig.group.parent?.remove(rig.group);
      rig.mesh.geometry.dispose();
      rig.mesh.skeleton?.dispose();
      rig.blob?.geometry.dispose();
      rig.blob?.material.dispose();
      // Body and depth materials belong to the humanoid module's shared caches.
    }
  }
  return Object.freeze({ teachers: Object.freeze(built), missing: Object.freeze(missing), nearest, update, stats, dispose,
    actor: id => actors.get(id)?.actor ?? null });
}
