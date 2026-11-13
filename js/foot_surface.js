// One polygon shared by rendering and pedestrian soles; metres, +x east, +z south.
export const OPERA_PLAZA_DY = 0.045;
export const OPERA_PLAZA_RING = Object.freeze([
  [-32, -13],
  [29, -13],
  [43, 28],
  [47, 40],
  [65, 58],
  [80, 140],
  [20, 156],
  [-47, 169],
  [-64.9, 85],
  [-64.9, 30],
  [-64.9, 6],
].map(p => Object.freeze(p)));
const PLAZA_BOUNDS = OPERA_PLAZA_RING.reduce((b, [x,z]) => [Math.min(b[0],x), Math.min(b[1],z), Math.max(b[2],x), Math.max(b[3],z)], [Infinity, Infinity, -Infinity, -Infinity]);
export function inOperaPlaza(x, z) {
  if (x < PLAZA_BOUNDS[0] || z < PLAZA_BOUNDS[1] || x > PLAZA_BOUNDS[2] || z > PLAZA_BOUNDS[3]) return false;
  let inside = false;
  for (let i = 0, j = OPERA_PLAZA_RING.length - 1; i < OPERA_PLAZA_RING.length; j = i++) {
    const a = OPERA_PLAZA_RING[i], b = OPERA_PLAZA_RING[j];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

// Height of the visible surface beneath a pedestrian's sole, in metres.
// The existing ground/deck queries remain the movement and vehicle reference.
export function footSurfaceLevel({ ground, deck, terrain, road = 0, lake = false, lakeJoinY = null, plaza = false, landH = 2, lakeY = landH + 0.27 }) {
  if (deck > ground + 0.3) return deck;
  let top = road > 0 ? Math.max(terrain, landH) + road : ground;
  if (lake) top = Math.max(top, lakeY);
  if (lakeJoinY != null) top = Math.max(top, lakeJoinY);
  if (plaza) top = Math.max(top, landH + OPERA_PLAZA_DY);
  return top;
}
