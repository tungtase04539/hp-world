// Reduce shallow lathe bands within the same metre tolerances as A11 mouldings.
// Keep both endpoints and every radius/height extremum, so the overall column,
// base and capital dimensions survive. Segment counts around the axis stay put.
export function budgetLatheProfile(profile, tolerance) {
  if (profile.length < 3) return profile;
  const last = profile.length - 1, keep = new Set([0, last]);
  for (const axis of [0, 1]) for (const sign of [-1, 1]) {
    let at = 0;
    for (let i = 1; i <= last; i++) if (profile[i][axis] * sign > profile[at][axis] * sign) at = i;
    // An endpoint already carrying the same extremum needs no duplicate band.
    if (profile[at][axis] !== profile[0][axis] && profile[at][axis] !== profile[last][axis]) keep.add(at);
  }
  const split = (a, b) => {
    const A = profile[a], C = profile[b], dx = C[0] - A[0], dy = C[1] - A[1], length2 = dx * dx + dy * dy;
    let at = -1, distance = tolerance;
    for (let i = a + 1; i < b; i++) {
      const P = profile[i], t = length2 ? Math.max(0, Math.min(1, ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy) / length2)) : 0;
      const d = Math.hypot(P[0] - A[0] - dx * t, P[1] - A[1] - dy * t);
      if (d > distance) { distance = d; at = i; }
    }
    if (at >= 0) { keep.add(at); split(a, at); split(at, b); }
  };
  const fixed = [...keep].sort((a, b) => a - b);
  for (let i = 1; i < fixed.length; i++) split(fixed[i - 1], fixed[i]);
  return profile.filter((_, i) => keep.has(i));
}
