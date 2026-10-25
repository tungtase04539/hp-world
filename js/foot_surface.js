// Height of the visible surface beneath a pedestrian's sole, in metres.
// The existing ground/deck queries remain the movement and vehicle reference.
export function footSurfaceLevel({ ground, deck, terrain, road = 0, lake = false, lakeJoinY = null, plaza = false, landH = 2, lakeY = landH + 0.27 }) {
  if (deck > ground + 0.3) return deck;
  let top = road > 0 ? Math.max(terrain, landH) + road : ground;
  if (lake) top = Math.max(top, lakeY);
  if (lakeJoinY != null) top = Math.max(top, lakeJoinY);
  if (plaza) top = Math.max(top, landH + 0.045);
  return top;
}
