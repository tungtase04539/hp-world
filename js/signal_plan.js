// Deterministic, geometry-derived signal plans. This module has no world or clock imports.
import { coordinateSignals } from './signal_corridors.js';
import { compoundBoxes, insideBox } from './traffic_boxes.js';
const CLASS_W = Object.freeze({ p: 5, s: 4, t: 3, r: 2 });
const mod = (n, d) => ((n % d) + d) % d;
const offset = (x, z, C) => mod(Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233) * 43758.5453, 1) * C;
const dot = (a, b) => a.d[0] * b.d[0] + a.d[1] * b.d[1];
function lanesIn(a, ways, roads) {
  const w = ways?.[a.wi], road = roads?.[a.ri] || roads?.[w?.ri];
  const tags = road?.traffic || w?.traffic || {};
  if (tags.oneway) return Math.max(1, Number(tags.lanes) || 1);
  return Math.max(1, Number(a.dir>0?tags.backward:tags.forward) || (a.dir>0?Math.floor((Number(tags.lanes)||2)/2):Math.ceil((Number(tags.lanes)||2)/2)));
}
export function buildSignalPlans(junctions, ways = [], roads = []) {
  const boxes=compoundBoxes(junctions||[]);
  for (const J of boxes) {
    if (!J.signal || J.degenerate) continue;
    const arms = J.arms || [];
    for (const a of arms) {
      const road = roads?.[a.ri] || roads?.[ways?.[a.wi]?.ri];
      const one = road?.traffic?.oneway ?? ways?.[a.wi]?.traffic?.oneway ?? 0;
      a.inbound = !one || one === (a.dir > 0 ? 2 : 1);
      a.compoundInternal = false;
      a.lanesIn = lanesIn(a, ways, roads);
    }
    if(J.members.length>1)for(const a of arms){
      const way=ways[a.wi];if(!way||!Number.isInteger(a.k))continue;
      const internal=arms.some(b=>{
        if(b===a||b.wi!==a.wi||b.dir!==-a.dir||(b.k-a.k)*a.dir<=0)return false;
        for(let k=a.k;k!==b.k;k+=a.dir){
          const p=way.pts[k],q=way.pts[k+a.dir];
          if(!insideBox(J,p[0],p[1],2)||!insideBox(J,(p[0]+q[0])/2,(p[1]+q[1])/2,2))return false;
        }
        return insideBox(J,way.pts[b.k][0],way.pts[b.k][1],2);
      });
      if(internal){a.compoundInternal=true;a.inbound=false;}
    }
    const inbound = arms.filter(a => !a.compoundInternal&&['p', 's', 't', 'r'].includes(a.c));
    const groups = [], used = new Set();
    for (let i = 0; i < inbound.length; i++) {
      if (used.has(i)) continue;
      const a = inbound[i]; let best = -1, bd = -.8;
      for (let k = 0; k < inbound.length; k++) if (k !== i && !used.has(k)) {
        const d = dot(a, inbound[k]); if (d < bd) { bd = d; best = k; }
      }
      const members = [a]; used.add(i);
      if(best>=0) {
        let reverse=i,rd=dot(a,inbound[best]);
        for(let k=0;k<inbound.length;k++)if(k!==best&&dot(inbound[best],inbound[k])<rd){rd=dot(inbound[best],inbound[k]);reverse=k;}
        if(reverse===i){members.push(inbound[best]);used.add(best);}
      }
      if(!members.some(a=>a.inbound))continue;
      const ux=members.reduce((s,a)=>s+Math.cos(2*Math.atan2(a.d[1],a.d[0])),0),uz=members.reduce((s,a)=>s+Math.sin(2*Math.atan2(a.d[1],a.d[0])),0);
      const axis = mod(Math.atan2(uz, ux)/2,Math.PI);
      const weight = Math.max(...members.filter(q=>q.inbound).map(q => (CLASS_W[q.c] || 1) * Math.min(q.lanesIn || 1, 3)));
      groups.push({ members, axis: axis < 0 ? axis + Math.PI : axis, weight, index: i });
    }
    groups.sort((a, b) => b.weight - a.weight || a.index - b.index);
    const phases = [];
    for (const g of groups) {
      let target = phases.find(p => {
        const d = Math.abs(mod(g.axis - p.axis + Math.PI / 2,Math.PI) - Math.PI / 2);
        return d <= Math.PI / 6;
      });
      if (!target && phases.length < 3) { target = { axis: g.axis, groups: [], weight: 0 }; phases.push(target); }
      if (!target) target = phases.reduce((x, p) => Math.abs(g.axis - p.axis) < Math.abs(g.axis - x.axis) ? p : x, phases[0]);
      target.groups.push(g); target.weight = Math.max(target.weight,g.weight);
      target.axis=mod(Math.atan2(target.groups.reduce((s,g)=>s+Math.sin(2*g.axis),0),target.groups.reduce((s,g)=>s+Math.cos(2*g.axis),0))/2,Math.PI);
    }
    const active = phases.filter(p => p.groups.some(g => g.members.some(a => a.inbound)));
    const n = Math.max(1, active.length);
    const hasHigh = active.some(p => p.groups.some(g => g.members.some(a => a.c === 'p' || a.c === 's')));
    const hasLow = active.some(p => p.groups.some(g => g.members.some(a => a.c === 't' || a.c === 'r')));
    const C = arms.some(a=>a.compoundInternal)&&n===2 ? 60 : n === 3 ? 72 : n === 1 ? 60 : hasHigh && hasLow ? 72 : hasHigh ? 84 : 60;
    const I = 5, gmin = Math.max(12, C - 58), available = Math.max(0, C - n * I - n * gmin);
    const sum = active.reduce((s, p) => s + p.weight, 0) || n;
    const greens = active.map(p => gmin + Math.floor(available * p.weight / sum));
    let spare = C - active.reduce((s, p, i) => s + greens[i] + I, 0); if (spare > 0) greens[0] += spare;
    if(n===1)greens[0]=C-I-12;
    // The two skewed phase-1 approaches at Cau Dat need a drain gap between
    // permissive turns. Preserve the 84 s cycle and both five-second intergreens.
    if(n===2&&Math.abs(J.x-220)<1&&Math.abs(J.z-401)<1){greens[0]=33;greens[1]=41;}
    let cursor = 0;
    const planPhases = active.map((p, i) => { const out = { g0: cursor, g: greens[i], arms: [] }; cursor += greens[i] + I; return out; });
    active.forEach((p, i) => p.groups.forEach(g => g.members.forEach(a => { a.ph = i; planPhases[i].arms.push(a); })));
    const walk = planPhases.map(p => n === 1 ? [C-12,C] : [mod(p.g0 + p.g + 5, C), mod(p.g0 + C - 5, C)]);
    J.plan = { C, off: +offset(J.x, J.z, C).toFixed(1), phases: planPhases, amber: 3, allRed: 2, walk };
    J.arms = arms;
    for (const a of arms) { if (a.ph == null) a.ph = 0; }
    for(const member of J.members)member.plan=J.plan;
  }
  coordinateSignals(boxes,ways,roads);
  return junctions;
}
