// Heading points along +Z. A contact normal always points into the playable space.
const EPS = .01;
function slide(v, nx, nz, dt, impact) {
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
  if (tangent < .02) v.vel = 0;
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
  function forbidden(v, ox, oz, x, z) {
    const dx = x - ox, dz = z - oz;
    if (!v.land) return bed(x, z) > -.6 ||
      bed(x + 3 * Math.sin(v.heading), z + 3 * Math.cos(v.heading)) > -.6;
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
      const px = x + u * sh + w * ch, pz = z + u * ch - w * sh;
      if (ground(px, pz) < y - 1.2 || opts.moveBlock?.(px - dx, pz - dz, px, pz, y)) return true;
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
