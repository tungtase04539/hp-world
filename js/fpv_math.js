export const FPV_KEY = 'hp3d.fpv.v1';
export const clampPitch = value => Math.max(-1.40, Math.min(1.40, Number.isFinite(value) ? value : 0));
export const damp = (dt, seconds) => 1 - Math.exp(-Math.max(0, Math.min(.1, dt)) / seconds);
export function preferences(value = {}, touch = false) {
  value = value && typeof value === 'object' ? value : {};
  const bounded = (n, lo, hi, fallback) => Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
  return { first: value.first === true, fov: bounded(value.fov, 55, 95, touch ? 68 : 65),
    sensitivity: bounded(value.sensitivity, .2, 3, 1), invert: value.invert === true,
    bob: value.bob === true, crosshair: value.crosshair !== false, reduced: value.reduced === true };
}
// A target sphere must intersect the centre ray ahead of the eye, within reach.
export function rayTarget(origin, direction, target, radius = .65, reach = 5) {
  const x=target.x-origin.x,y=target.y-origin.y,z=target.z-origin.z;
  const along=x*direction.x+y*direction.y+z*direction.z;
  return along >= 0 && along <= reach && x*x+y*y+z*z-along*along <= radius*radius;
}
export function headWeight(skeleton, indices, weights, offset) {
  let weight=0;
  for(let k=0;k<4;k++) if (/^(head|hair|hat|eye|jaw)/i.test(skeleton.bones[indices[offset+k]]?.name || '')) weight+=weights[offset+k];
  return weight;
}

// Clearance encloses the near plane at the widest supported FOV/aspect.
// Colliders use the exact room-builder boxes; works for solo and online snapshots.
export function clearRoomEye(eye, boxes, floor=0, radius=.24) {
  const y=eye.y-floor;
  const solid=boxes.filter(b=>y+radius>b.y-b.h/2&&y-radius<b.y+b.h/2);
  const inside=(x,z,b)=>Math.abs(x-b.x)<b.w/2+radius&&Math.abs(z-b.z)<b.d/2+radius;
  if(!solid.some(b=>inside(eye.x,eye.z,b)))return eye;
  // Search collider faces and their intersections, choosing the nearest clear point.
  const xs=[eye.x],zs=[eye.z];
  for(const b of solid){xs.push(b.x-b.w/2-radius-.001,b.x+b.w/2+radius+.001);zs.push(b.z-b.d/2-radius-.001,b.z+b.d/2+radius+.001);}
  let best=Infinity,bx=eye.x,bz=eye.z;
  for(const x of xs)for(const z of zs){const distance=(x-eye.x)**2+(z-eye.z)**2;if(distance>=best||x<.25||z<.25||x>23.25||z>15.25)continue;if(solid.some(b=>inside(x,z,b)))continue;best=distance;bx=x;bz=z;}
  eye.x=bx;eye.z=bz;return eye;
}
