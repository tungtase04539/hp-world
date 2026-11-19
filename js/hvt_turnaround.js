// HVT1: one authored connection before the playable bridge boundary. All heights
// and lateral edges follow the two existing surveyed span profiles.
export const HVT_END = Object.freeze({ south: -1536, north: -1575, barrier: -1573, turn: -1556, crossing: -1568 });
const EAST = 738297304, WEST = 930885732;

export function hvtTurnaround(ways) {
  const east = ways.find(w => w.id === EAST && w.kind === 'span');
  const west = ways.find(w => w.id === WEST && w.kind === 'span');
  if (!east || !west) return null;
  const at = (w, z) => {
    for (let i = 1; i < w.pts.length; i++) {
      const a = w.pts[i - 1], b = w.pts[i];
      if ((z - a[1]) * (z - b[1]) > 0 || a[1] === b[1]) continue;
      const t = (z - a[1]) / (b[1] - a[1]);
      return { x: a[0] + (b[0] - a[0]) * t, y: a[2] + (b[2] - a[2]) * t + .02 };
    }
    return null;
  };
  if (![east, west].every(w => at(w, HVT_END.south) && at(w, HVT_END.north))) return null;
  const section = z => {
    const e = at(east, z), w = at(west, z);
    return { east: e.x, west: w.x, y: (e.y + w.y) / 2, left: w.x - west.w / 2, right: e.x + east.w / 2,
      gapLeft: w.x + west.w / 2 - .5, gapRight: e.x - east.w / 2 + .5 };
  };
  const points = [];
  for (let z = HVT_END.south; z >= HVT_END.north; z--) {
    const s = section(z); points.push([(s.gapLeft + s.gapRight) / 2, z, s.y - .02]);
  }
  const width = Math.max(...points.map(p => { const s = section(p[1]); return s.gapRight - s.gapLeft; }));
  const near = (x, z) => z >= HVT_END.north && z <= HVT_END.south && x >= section(z).left && x <= section(z).right;
  return { ...HVT_END, east, west, section, near, way: { id: 'hvt1-gap', kind: 'turnaround', w: width, pts: points } };
}

export function hvtEndBlock(plan, x0, z0, x1, z1, y) {
  if (!plan || !Number.isFinite(y)) return false;
  const s = plan.section(plan.barrier);
  return Math.max(x0, x1) >= s.left - 1 && Math.min(x0, x1) <= s.right + 1 &&
    Math.abs(y - s.y) < 3 && Math.min(z0, z1) < plan.barrier && Math.max(z0, z1) >= plan.barrier;
}

export function hvtMedianOpen(plan, x0, z0, x1, z1, y) {
  return !!plan && plan.near(x0, z0) && plan.near(x1, z1) && Math.abs(y - plan.section(z0).y) < 2;
}

export function hvtRescue(plan, p) {
  if (!plan || p.z >= plan.barrier || p.z < plan.barrier - 70 || !Number.isFinite(p.y)) return false;
  const edge = plan.section(plan.barrier), height = edge.y + (p.z - plan.barrier) * .04;
  if (p.x < edge.left - 2 || p.x > edge.right + 2 || Math.abs(p.y - height) > 2) return false;
  const z = plan.turn + 5, safe = plan.section(z);
  Object.assign(p, { x: safe.west, y: safe.y, z });
  return true;
}

export function hvtBoundaryHit(plan, p, r = .45) {
  if (!plan || !Number.isFinite(p.y) || Math.abs(p.z - plan.barrier) > .3 + r) return false;
  const s = plan.section(plan.barrier);
  return p.x >= s.left - r && p.x <= s.right + r && Math.abs(p.y - s.y) < 2;
}

export function hvtRailRuns(frames, plan) {
  const out = []; let run = [];
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1], b = frames[i], cuts = [0, 1];
    for (const z of [plan.north, plan.south]) {
      const t = (z - a.z) / (b.z - a.z); if (t > 0 && t < 1) cuts.push(t);
    }
    cuts.sort((a, b) => a - b);
    const lerp = t => t === 0 ? a : t === 1 ? b : Object.fromEntries(Object.keys(a).map(k => [k, a[k] + (b[k] - a[k]) * t]));
    for (let j = 1; j < cuts.length; j++) {
      const p = lerp(cuts[j - 1]), q = lerp(cuts[j]), z = (p.z + q.z) / 2;
      if (z > plan.north && z < plan.south) { if (run.length > 1) out.push(run); run = []; }
      else { if (!run.length) run.push(p); run.push(q); }
    }
  }
  if (run.length > 1) out.push(run);
  return out;
}
