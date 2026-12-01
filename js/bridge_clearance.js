import { BRIDGE_WAYS } from './mapdata.js';

// HVT1: test every projected elevated ribbon, including low ramp endpoints and
// stacked ramps. Selecting only the highest deck misses plants on the lower one.
const cells = new Map(), size = 32;
for (const way of BRIDGE_WAYS) {
  if (way.kind !== 'span' && way.kind !== 'ramp') continue;
  for (let i = 1; i < way.pts.length; i++) {
    const a = way.pts[i - 1], b = way.pts[i], half = way.w / 2 + 1;
    const segment = { a, b, half, way: way.id, kind: way.kind }; // ROADCLEAR1: shared surface envelope.
    for (let x = Math.floor((Math.min(a[0], b[0]) - half) / size); x <= Math.floor((Math.max(a[0], b[0]) + half) / size); x++)
      for (let z = Math.floor((Math.min(a[1], b[1]) - half) / size); z <= Math.floor((Math.max(a[1], b[1]) + half) / size); z++) {
        const key = x + ',' + z;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(segment);
      }
  }
}

export function bridgeClearanceAt(x, z, radius = 0) {
  for (let ix = Math.floor((x - radius) / size); ix <= Math.floor((x + radius) / size); ix++)
    for (let iz = Math.floor((z - radius) / size); iz <= Math.floor((z + radius) / size); iz++)
      for (const s of cells.get(ix + ',' + iz) || []) {
        const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1];
        const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(x - s.a[0] - t * dx, z - s.a[1] - t * dz) <= s.half + radius) return s;
      }
  return null;
}

// ROADCLEAR1: reuse the same index for surface clipping, retaining every level.
// Callers apply the interpolated deck height; high bridges must not erase paths below.
export function bridgeSurfaceSegments(x0, z0, x1, z1) {
  const found = new Set();
  for (let x = Math.floor(x0 / size); x <= Math.floor(x1 / size); x++)
    for (let z = Math.floor(z0 / size); z <= Math.floor(z1 / size); z++)
      for (const s of cells.get(x + ',' + z) || []) found.add(s);
  return [...found];
}
