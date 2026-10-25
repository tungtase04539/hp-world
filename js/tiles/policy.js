// Metres, +X east, +Z south. Core is owned by the existing world, never evicted.
export const TILE_SIZE = 250;
export const BUDGETS = Object.freeze([
  { tiles: 4, triangles: 120000, bytes: 16 * 1048576, radius: 300 },
  { tiles: 9, triangles: 300000, bytes: 40 * 1048576, radius: 450 },
  { tiles: 16, triangles: 700000, bytes: 96 * 1048576, radius: 650 },
  { tiles: 25, triangles: 1200000, bytes: 160 * 1048576, radius: 850 },
]);
export const tileId = (x, z) => `${Math.floor(x / TILE_SIZE)}_${Math.floor(z / TILE_SIZE)}`;
export function candidates(index, pose, budget) {
  const speed = Math.hypot(pose.vx || 0, pose.vz || 0);
  const hx = speed > .5 ? pose.vx / speed : Math.sin(pose.heading || 0);
  const hz = speed > .5 ? pose.vz / speed : Math.cos(pose.heading || 0);
  return Object.entries(index).map(([id, meta]) => {
    const [tx, tz] = id.split('_').map(Number);
    const dx = (tx + .5) * 250 - pose.x, dz = (tz + .5) * 250 - pose.z;
    const distance = Math.hypot(dx, dz);
    const forward = distance ? (dx * hx + dz * hz) / distance : 1;
    const near = Math.max(Math.abs(dx), Math.abs(dz)) <= 250;
    return { id, meta, distance, score: (near ? -10000 : 0) + distance - forward * Math.min(250, 80 + speed * 5) };
  }).filter(t => t.distance <= budget.radius + Math.min(350, speed * 5))
    .sort((a, b) => a.score - b.score || a.id.localeCompare(b.id));
}
