const finiteSpot = spot => spot && ['x', 'y', 'z', 'yaw'].every(key => Number.isFinite(spot[key]));

export function createTeacherRoster({ makeHumanoid, teachers, spots, parent }) {
  const built = [], missing = [], idle = [];
  let disposed = false, elapsed = 0;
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
  }
  function stats() {
    let meshes = 0, tris = 0;
    if (!disposed) for (const { rig } of built) {
      rig.group.traverse(node => { if (node.isMesh) meshes++; });
      tris += rig.tris;
    }
    return { meshes, tris };
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const { rig } of built) {
      rig.group.parent?.remove(rig.group);
      rig.mesh.geometry.dispose();
      rig.mesh.skeleton?.dispose();
      rig.blob?.geometry.dispose();
      rig.blob?.material.dispose();
      // Body and depth materials belong to the humanoid module's shared caches.
    }
  }
  return Object.freeze({ teachers: Object.freeze(built), missing: Object.freeze(missing), nearest, update, stats, dispose });
}
