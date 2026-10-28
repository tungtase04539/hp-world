// Deterministic, geometry-derived signal plans. This module has no world or clock imports.
const CLASS_W = Object.freeze({ p: 5, s: 4, t: 3, r: 2 });
const mod = (n, d) => ((n % d) + d) % d;
const offset = (x, z, C) => mod(Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233) * 43758.5453, 1) * C;
const dot = (a, b) => a.d[0] * b.d[0] + a.d[1] * b.d[1];
function lanesIn(a, ways, roads) {
  const w = ways?.[a.wi], road = roads?.[a.ri] || roads?.[w?.ri];
  const tags = road?.traffic || w?.traffic || {};
  if (tags.oneway) return Math.max(1, Number(tags.lanes) || 1);
  return Math.max(1, Number(tags.lanes) || Number(tags['lanes:forward']) || Number(tags['lanes:backward']) || 1);
}
export function buildSignalPlans(junctions, ways = [], roads = []) {
  for (const J of junctions || []) {
    if (!J.signal || J.degenerate) continue;
    const arms = J.arms || [];
    for (const a of arms) {
      const road = roads?.[a.ri] || roads?.[ways?.[a.wi]?.ri];
      const one = road?.traffic?.oneway ?? ways?.[a.wi]?.traffic?.oneway ?? 0;
      a.inbound = !one || one === (a.dir > 0 ? 2 : 1);
      a.lanesIn = lanesIn(a, ways, roads);
    }
    const inbound = arms.filter(a => a.inbound && ['p', 's', 't', 'r'].includes(a.c));
    const groups = [], used = new Set();
    for (let i = 0; i < inbound.length; i++) {
      if (used.has(i)) continue;
      const a = inbound[i]; let best = -1, bd = -Infinity;
      for (let k = 0; k < inbound.length; k++) if (k !== i && !used.has(k)) {
        const d = dot(a, inbound[k]); if (d < -0.8 && d > bd) { bd = d; best = k; }
      }
      const members = [a]; used.add(i);
      if (best >= 0) { members.push(inbound[best]); used.add(best); }
      const ux = members.reduce((s, q) => s + q.d[0], 0), uz = members.reduce((s, q) => s + q.d[1], 0);
      const axis = Math.atan2(uz, ux) % Math.PI;
      const weight = Math.max(...members.map(q => (CLASS_W[q.c] || 1) * Math.min(q.lanesIn || 1, 3)));
      groups.push({ members, axis: axis < 0 ? axis + Math.PI : axis, weight, index: i });
    }
    groups.sort((a, b) => b.weight - a.weight || a.index - b.index);
    const phases = [];
    for (const g of groups) {
      let target = phases.find(p => {
        const d = Math.abs(((g.axis - p.axis + Math.PI / 2) % Math.PI) - Math.PI / 2);
        return d <= Math.PI / 6;
      });
      if (!target && phases.length < 3) { target = { axis: g.axis, groups: [], weight: 0 }; phases.push(target); }
      if (!target) target = phases.reduce((x, p) => Math.abs(g.axis - p.axis) < Math.abs(g.axis - x.axis) ? p : x, phases[0]);
      target.groups.push(g); target.weight += g.weight;
    }
    const active = phases.filter(p => p.groups.some(g => g.members.some(a => a.inbound)));
    const n = Math.max(1, active.length);
    const hasHigh = active.some(p => p.groups.some(g => g.members.some(a => a.c === 'p' || a.c === 's')));
    const hasLow = active.some(p => p.groups.some(g => g.members.some(a => a.c === 't' || a.c === 'r')));
    const C = n === 3 ? 75 : n === 1 ? 60 : hasHigh && hasLow ? 72 : hasHigh ? 84 : 60;
    const I = 5, gmin = Math.max(12, C - 58), available = Math.max(0, C - n * I - n * gmin);
    const sum = active.reduce((s, p) => s + p.weight, 0) || n;
    const greens = active.map(p => gmin + Math.floor(available * p.weight / sum));
    let spare = C - active.reduce((s, p, i) => s + greens[i] + I, 0); if (spare > 0) greens[0] += spare;
    let cursor = 0;
    const planPhases = active.map((p, i) => { const out = { g0: cursor, g: greens[i], arms: [] }; cursor += greens[i] + I; return out; });
    active.forEach((p, i) => p.groups.forEach(g => g.members.forEach(a => { a.ph = i; planPhases[i].arms.push(a); })));
    const walk = planPhases.map(p => n === 1 ? [mod(p.g0 + p.g + 5, C), mod(p.g0 + C - 5, C)] : [mod(p.g0 + p.g + 5, C), mod(p.g0 + C - 5, C)]);
    J.plan = { C, off: +offset(J.x, J.z, C).toFixed(1), phases: planPhases, amber: 3, allRed: 2, walk };
    J.arms = arms;
    for (const a of arms) { if (!a.inbound || a.ph == null) a.ph = 0; }
  }
  return junctions;
}
