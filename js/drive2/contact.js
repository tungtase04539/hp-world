// Heading points along +Z. A contact normal always points into the playable space.
const EPS = .01;
function slide(v, nx, nz, dt, impact) {
  // Keep a settled head-on normal while the driver holds pressure. Adjacent deck
  // samples can alternate between an axis and a diagonal at the very same rail.
  if (v.stopNX * nx + v.stopNZ * nz > .5) { nx = v.stopNX; nz = v.stopNZ; }
  const sh = Math.sin(v.heading), ch = Math.cos(v.heading);
  const dot = sh * nx + ch * nz;
  const normalSpeed = -v.vel * dot;
  if (!(normalSpeed > 0)) return;
  const tx = sh - dot * nx, tz = ch - dot * nz;
  const tangent = Math.hypot(tx, tz);
  if (!v.contactTime) {
    if (normalSpeed > 1.5) {
      v.v2onBump?.(normalSpeed);
      impact?.(v, normalSpeed);
    }
    v.vel *= tangent * Math.max(.7, 1 - .6 * Math.abs(dot));
  }
  if (tangent < .02) { v.vel = 0; v.stopNX = nx; v.stopNZ = nz; }
  v.contactTime = .18;
  if (tangent > .02) {
    const angle = Math.atan2(tx * ch - tz * sh, tx * sh + tz * ch);
    v.heading += Math.max(-1.5 * dt, Math.min(1.5 * dt, angle));
  }
}

export function createDriveMotion(ground, bed, resolve, opts, bounds) {
  const outside = (x, z) => x < bounds.minX + 40 || x > bounds.maxX - 40 ||
    z < bounds.minZ + 40 || z > bounds.maxZ - 40;
  const disc = {x: 0, y: 0, z: 0};
  const hit = { x: 0, z: 0, nx: 0, nz: 0 };
  let oldSin = 0, oldCos = 1;
  function beyond(v, x, z, dx, dz) {
    if (!v.land) return bed(x + dx, z + dz) > -.6;
    return ground(x + dx, z + dz) < v.pos.y - 1.2 ||
      opts.moveBlock?.(x, z, x + dx, z + dz, v.pos.y);
  }
  function blocksEnd(v, ox, oz, x, z, oldX, oldZ, endX, endZ) {
    if (!beyond(v, x, z, endX, endZ)) return false;
    if (!beyond(v, ox, oz, oldX, oldZ)) return true;
    // A saved or parked pose can already overhang. Allow movement back toward support.
    // Compare the supported part of the original arm with the same fraction at the next pose.
    let lo = 0, hi = 1;
    for (let i = 0; i < 9; i++) {
      const mid = (lo + hi) * .5;
      if (beyond(v, ox, oz, oldX * mid, oldZ * mid)) hi = mid;
      else lo = mid;
    }
    return beyond(v, x, z, endX * lo, endZ * lo);
  }
  function forbidden(v, ox, oz, x, z) {
    if (!v.land) return bed(x, z) > -.6 ||
      blocksEnd(v, ox, oz, x, z, 3*oldSin, 3*oldCos, 3*Math.sin(v.heading), 3*Math.cos(v.heading));
    const y = v.pos.y, h = ground(x, z);
    if (h < .3) return true;
    if (!v.mounted) return false;
    if (h < y - 1.2 || opts.moveBlock?.(ox, oz, x, z, y)) return true;
    // The normal street surface is 2 m. On elevated decks keep the body inside the rail.
    if (y <= 3.2) return false;
    const sh = Math.sin(v.heading), ch = Math.cos(v.heading);
    const end = (v.halfLen || v.r || .6) + .6;
    for (let i = 0; i < 4; i++) {
      const u = i === 0 ? end : i === 1 ? -end : 0;
      const w = i === 2 ? .6 : i === 3 ? -.6 : 0;
      if (blocksEnd(v, ox, oz, x, z, u*oldSin+w*oldCos, u*oldCos-w*oldSin,
        u*sh+w*ch, u*ch-w*sh)) return true;
    }
    return false;
  }
  // Clip up to the boundary, then consume the rest of this substep along its tangent.
  // Probes and bisection run only on a blocked move. All parapet tests share the original start.
  function edge(v, ox, oz, x, z) {
    hit.x = x; hit.z = z;
    if (!forbidden(v, ox, oz, x, z)) return false;
    const dx = x - ox, dz = z - oz;
    let nx = +forbidden(v, ox, oz, x - .5, z) - +forbidden(v, ox, oz, x + .5, z);
    let nz = +forbidden(v, ox, oz, x, z - .5) - +forbidden(v, ox, oz, x, z + .5);
    if (!nx && !nz) { nx = -dx; nz = -dz; }
    const length = Math.hypot(nx, nz) || 1;
    nx /= length; nz /= length;
    if (v.stopNX * nx + v.stopNZ * nz > .5) { nx = v.stopNX; nz = v.stopNZ; }
    hit.nx = nx; hit.nz = nz;
    let lo = 0, hi = 1;
    for (let i = 0; i < 6; i++) {
      const t = (lo + hi) * .5;
      if (forbidden(v, ox, oz, ox + dx * t, oz + dz * t)) hi = t;
      else lo = t;
    }
    const inward = Math.min(0, dx * nx + dz * nz) * (1 - lo);
    const tx = x + nx * (.01 - inward), tz = z + nz * (.01 - inward);
    if (!forbidden(v, ox, oz, tx, tz)) { hit.x = tx; hit.z = tz; }
    else { hit.x = ox + dx * lo; hit.z = oz + dz * lo; }
    return true;
  }
  return function move(v, dt, yaw) {
    const axle = v.type === 'car' ? v.wb * .5 : 0;
    const steps = Math.max(1, Math.ceil((Math.abs(v.vel) + axle * Math.abs(yaw)) * dt / .4));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      v.contactTime = Math.max(0, (v.contactTime || 0) - h);
      const ox = v.pos.x, oz = v.pos.z, distance = v.vel * h;
      const oldHeading = v.heading, turn = -yaw * h;
      oldSin = Math.sin(oldHeading); oldCos = Math.cos(oldHeading);
      if (!v.contactTime || Math.abs(yaw) > .0001 || v.vel * (oldSin*v.stopNX + oldCos*v.stopNZ) >= 0) {
        v.stopNX = 0; v.stopNZ = 0;
      }
      v.heading += turn;
      let x, z;
      if (axle && turn) {
        // Move the rear contact along its arc, then rotate the centre about that contact.
        const mid = oldHeading + turn * .5, chord = distance * Math.sin(turn * .5) / (turn * .5);
        x = ox + Math.sin(mid) * chord + axle * (Math.sin(v.heading) - Math.sin(oldHeading));
        z = oz + Math.cos(mid) * chord + axle * (Math.cos(v.heading) - Math.cos(oldHeading));
      } else {
        x = ox + Math.sin(v.heading) * distance; z = oz + Math.cos(v.heading) * distance;
      }
      if (outside(x, z)) { v.vel = 0; return; }
      v.trafficContact = false;
      v.hitNPC = null;
      if (edge(v, ox, oz, x, z)) slide(v, hit.nx, hit.nz, h, opts.onImpact);
      v.pos.x = hit.x; v.pos.z = hit.z;
      if (!resolve) continue;
      const bx = v.pos.x, bz = v.pos.z;
      const offset = v.contactOffset || 0, radius = v.r || (v.land ? .8 : 1.6);
      const endX = offset * Math.sin(v.heading), endZ = offset * Math.cos(v.heading);
      disc.y = v.pos.y;
      for (let pass = 0; pass < 3; pass++) {
        let largest = 0;
        for (let end = offset ? -1 : 0; end <= (offset ? 1 : 0); end++) {
          const px = v.pos.x + end * endX, pz = v.pos.z + end * endZ;
          disc.x = px; disc.z = pz;
          resolve(disc, radius, v);
          const dx = disc.x - px, dz = disc.z - pz;
          v.pos.x += dx; v.pos.z += dz;
          largest = Math.max(largest, dx*dx + dz*dz);
        }
        if (largest <= EPS*EPS) break;
      }
      const dx = v.pos.x - bx, dz = v.pos.z - bz, push = Math.hypot(dx, dz);
      if (push < 1e-8) continue;
      if (outside(v.pos.x, v.pos.z)) { v.pos.x = ox; v.pos.z = oz; v.vel = 0; return; }
      // A solid can also push out over a deck edge. Keep the last safe substep in that wedge.
      if (edge(v, ox, oz, v.pos.x, v.pos.z)) {
        v.pos.x = ox; v.pos.z = oz;
        slide(v, hit.nx, hit.nz, h, opts.onImpact);
      } else slide(v, dx / push, dz / push, h, opts.onImpact);
    }
  };
}
