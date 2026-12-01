// One heading delta per physics frame includes steering, sliding and replicated corrections.
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));

export function portraitDriveFov(fov, aspect) {
  if (!(aspect > 0 && aspect < 1)) return fov;
  return Math.min(90, Math.max(fov, 360 / Math.PI * Math.atan(Math.tan(Math.PI / 6) / aspect)));
}

export function createChase(cam, camera, target, fp, surfaceY, hooks, player, scene) {
  let vehicle = null, previous = 0, mountTime = 0, blockedFrames = 0;
  let walkYaw, walkPitch, walkDist, walkCur, walkDrag;
  function mount(v) {
    if (vehicle === v) return;
    if (!v) {
      if (vehicle) {
        cam.yaw = walkYaw; cam.pitch = walkPitch; cam.dist = walkDist;
        cam.cur = walkCur; cam.lastDrag = walkDrag; cam.snap = true;
      }
      vehicle = null;
      return;
    }
    if (!vehicle) {
      walkYaw = cam.yaw; walkPitch = cam.pitch; walkDist = cam.dist;
      walkCur = cam.cur; walkDrag = cam.lastDrag;
    }
    vehicle = v; previous = v.heading; mountTime = .3; blockedFrames = 0;
    cam.pitch = .30; cam.dist = Math.max(9, Math.min(18, cam.dist));
    cam.cur = cam.dist; cam.lastDrag = -Infinity; cam.snap = true;
    if (cam.hid) { cam.hid = false; player.group.visible = true; }
    fp?.indoor?.fade?.(scene, camera, null);
  }
  function update(v, dt, now) {
    if (v !== vehicle) mount(v);
    const behind = v.heading + Math.PI;
    const dragging = now - cam.lastDrag < (Math.abs(v.vel) > .05 ? 600 : 1500);
    if (dragging) mountTime = 0;
    else {
      cam.yaw += angle(v.heading - previous);
      let gain = 1 - Math.exp(-6 * dt);
      if (mountTime > 0) {
        const left = Math.max(0, mountTime - dt);
        gain = 1 - (left / mountTime) ** 2;
        mountTime = left;
      }
      cam.yaw += angle(behind - cam.yaw) * gain;
    }
    previous = v.heading;
    const k = cam.snap ? 1 : 1 - Math.exp(-12 * dt);
    target.x += (v.pos.x - target.x) * k;
    target.y += (v.pos.y + 3 - target.y) * k;
    target.z += (v.pos.z - target.z) * k;
    cam.snap = false;
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    // A deliberate orbit owns its sightline. Normal follow probes on the vehicle axis.
    const rayYaw = dragging || mountTime > 0 ? cam.yaw : behind;
    const allow = cam.occlude && fp ? fp.boom(target.x,target.y,target.z,
      Math.sin(rayYaw)*cp,sp,Math.cos(rayYaw)*cp,cam.dist) : cam.dist;
    blockedFrames = allow < cam.dist ? blockedFrames + 1 : 0;
    const drop = cam.cur - allow;
    if (drop > 0 && (drop < 3 || blockedFrames >= 2)) cam.cur = allow;
    else cam.cur += (allow - cam.cur) * (1 - Math.exp(-(drop > 0 ? 10 : 4) * dt));
    const x = target.x + Math.sin(cam.yaw)*cp*cam.cur, z = target.z + Math.cos(cam.yaw)*cp*cam.cur;
    camera.position.set(x, Math.max(target.y + sp*cam.cur, surfaceY(x,z,target.y-1.5)+1.2, 1.2), z);
    camera.lookAt(target);
    hooks.emit('camera',camera,v,dt);
  }
  hooks.on('mount', mount);
  return { mount, update };
}
