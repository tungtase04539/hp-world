// Register through the caller's sink so a moved/removed building takes all its discs with it.
export function facadeColliders(addCollider, x, z, width, depth, yaw) {
  const hw = width / 2 - .3, hd = depth / 2 - .3;
  const r = Math.min(6, hw, hd);
  if (r <= 0) return;
  const w = hw - r, d = hd - r;
  const cols = Math.ceil(2*w/(1.5*r)), rows = Math.ceil(2*d/(1.5*r));
  const sh = Math.sin(yaw), ch = Math.cos(yaw);
  for (let col = 0; col <= cols; col++) for (let row = 0; row <= rows; row++) {
    const u = cols ? w*(2*col/cols-1) : 0, v = rows ? d*(2*row/rows-1) : 0;
    addCollider(x + u*ch + v*sh, z - u*sh + v*ch, r);
  }
}

// Some older landmark assemblies have only a round proxy after compaction.
// Fit inscribed discs tangent to its original perimeter, shaving the paved part only.
// All sampling happens once after props/cellsink have finished moving solids.
export function clearPavedProxies(colliders, surface, ground) {
  if (!surface) return false;
  const before = colliders.length, road = [], lobes = [], margin = .5;
  let changed = false, write = 0;
  for (let i = 0; i < before; i++) {
    const c = colliders[i], r = c.r;
    if (r <= 6 || Math.abs(c.x) > 1e6 || Math.abs(c.z) > 1e6 || ground(c.x,c.z) < .3) {
      colliders[write++] = c; continue;
    }
    road.length = 0;
    // 0.5 m lattice. Margin covers a full diagonal half-cell plus 14 cm of kerb.
    for (let x = -r-margin; x <= r+margin; x += .5) for (let z = -r-margin; z <= r+margin; z += .5) {
      if (x*x + z*z > (r+margin)*(r+margin)) continue;
      const s = surface(c.x+x,c.z+z);
      if (s > .05 && s < .2) road.push(x,z);
    }
    if (!road.length) { colliders[write++] = c; continue; }
    changed = true; lobes.length = 0;
    for (let j = 0; j < 16; j++) {
      const a = j * Math.PI / 8, ux = Math.sin(a), uz = Math.cos(a);
      let fit = r;
      for (let k = 0; k < road.length; k += 2) {
        const dx = road[k]-r*ux, dz = road[k+1]-r*uz, den = 2*(margin-dx*ux-dz*uz);
        // |anchor - fit*u - road| >= fit + margin, solved for the largest safe radius.
        if (den > 0) fit = Math.min(fit,(dx*dx+dz*dz-margin*margin)/den);
      }
      if (fit >= .3) lobes.push({ x:c.x+(r-fit)*ux, z:c.z+(r-fit)*uz, r:fit });
    }
    lobes.sort((a,b)=>b.r-a.r);
    const first = colliders.length;
    for (const part of lobes) {
      let covered = false;
      for (let n = first; n < colliders.length; n++) {
        const q = colliders[n];
        if (Math.hypot(q.x-part.x,q.z-part.z)+part.r <= q.r+.25) { covered = true; break; }
      }
      if (!covered) colliders.push(part);
    }
  }
  if (changed) {
    for (let i = before; i < colliders.length; i++) colliders[write++] = colliders[i];
    colliders.length = write;
  }
  return changed;
}
