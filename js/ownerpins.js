// mirror of FLOORS_OWNER in tools/process_buildings.mjs; a regeneration that moves these rows must update both
// Runtime identity uses area centroid + area + floors; source flags carry no ownership.
export const OWNER_PINS = Object.freeze([
  Object.freeze({ way: '1019670903', cx: -945.436, cz: 469.131, area: 2035.717, floors: 16, look: 'hospital' }),
  Object.freeze({ way: '1019670902', cx: -944.676, cz: 523.399, area: 1069.830, floors: 7, look: null }),
  Object.freeze({ way: '1019670905', cx: -982.820, cz: 402.905, area: 741.190, floors: 10, look: 'hospital' }),
]);
let warned = false;
export function matchOwnerPins(D) {
  const hits = OWNER_PINS.map(() => []);
  for (let b = 0; b < D.nB; b++) {
    const s = D.vStart[b], e = D.vStart[b + 1];
    let a = 0, cx = 0, cz = 0;
    for (let i = s, j = e - 1; i < e; j = i++) {
      const c = D.x[j] * D.z[i] - D.x[i] * D.z[j];
      a += c; cx += (D.x[j] + D.x[i]) * c; cz += (D.z[j] + D.z[i]) * c;
    }
    if (Math.abs(a) < 1e-6) continue;
    cx /= 3 * a; cz /= 3 * a;
    for (let k = 0; k < OWNER_PINS.length; k++) {
      const pin = OWNER_PINS[k];
      if (D.floors[b] === pin.floors && Math.hypot(cx - pin.cx, cz - pin.cz) <= 0.5 && Math.abs(Math.abs(a / 2) / pin.area - 1) <= 0.01) hits[k].push(b);
    }
  }
  const missing = OWNER_PINS.filter((_, k) => hits[k].length !== 1).map(pin => pin.way);
  if (missing.length) {
    if (!warned) { warned = true; console.warn('[ownerpins] mismatch', missing); }
    return Object.freeze({ missing: Object.freeze(missing) });
  }
  return new Map(OWNER_PINS.map((pin, k) => [hits[k][0], pin]));
}
