export const FPV_KEY = 'hp3d.fpv.v1';
export const clampPitch = value => Math.max(-1.40, Math.min(1.40, Number.isFinite(value) ? value : 0));
export const damp = (dt, seconds) => 1 - Math.exp(-Math.max(0, Math.min(.1, dt)) / seconds);
export function preferences(value = {}, touch = false) {
  value = value && typeof value === 'object' ? value : {};
  const bounded = (n, lo, hi, fallback) => Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
  return { first: value.first === true, fov: bounded(value.fov, 55, 95, touch ? 68 : 75),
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
