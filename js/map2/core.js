// Bản đồ V2: toán học và tìm đường thuần JS, không DOM/Three.
import { canShareExactPin } from '../shared/trust.js';

export const LIMIT = 1588;
export const SPEED = Object.freeze({ walk: 3, run: 7, motorbike: 16, cyclo: 4.2, boat: 10 });
export const validPoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.z) && Math.hypot(p.x, p.z) <= LIMIT;
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
export function search(query, items, max = 12) {
  const q = norm(query);
  if (!q) return [];
  return items.map((item) => ({ item, n: norm(item.name || item.label || '') }))
    .filter((v) => v.n.includes(q))
    .sort((a, b) => (a.n.startsWith(q) ? 0 : 1) - (b.n.startsWith(q) ? 0 : 1) || a.n.length - b.n.length)
    .slice(0, max).map((v) => v.item);
}

// Góc nhìn game: yaw=π là nhìn Bắc (-z); bản đồ xoay để phía trước luôn ở trên.
export function worldToScreen(x, z, cx, cz, ppm, yaw = Math.PI, northUp = false) {
  const a = northUp ? 0 : Math.PI - yaw;
  const dx = (x - cx) * ppm, dz = (z - cz) * ppm;
  return [dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)];
}
export function screenToWorld(sx, sy, cx, cz, ppm, yaw = Math.PI, northUp = false) {
  const a = northUp ? 0 : Math.PI - yaw, dx = sx / ppm, dz = sy / ppm;
  return { x: cx + dx * Math.cos(a) + dz * Math.sin(a), z: cz - dx * Math.sin(a) + dz * Math.cos(a) };
}
export const zoomBy = (metres, factor) => Math.max(90, Math.min(3200, metres / factor));

// North-up route bounds in the unobscured part of a canvas, in CSS pixels.
export function fitRouteBounds(points, width, height, padding = {}) {
  const {top=0,right=0,bottom=0,left=0}=padding;
  const usableWidth=width-left-right,usableHeight=height-top-bottom;
  if(!points?.length || usableWidth<=0 || usableHeight<=0)return null;
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
  for(const [x,z] of points){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
  const metres=Math.max(90,width*(x1-x0)/usableWidth,width*(z1-z0)/usableHeight),ppm=width/metres;
  return {metres,center:{x:(x0+x1)/2+(right-left)/(2*ppm),z:(z0+z1)/2+(bottom-top)/(2*ppm)}};
}

// Máy chủ phải kiểm tra lại nhóm tuổi và quan hệ. Hàm thuần này dùng chung test + cổng server.
export function canShareExact(senderBand, receiverBand, friends, blocked = false) {
  return canShareExactPin(senderBand, receiverBand, friends, blocked);
}

class Heap {
  constructor() { this.a = []; }
  push(v) { const a = this.a; let i = a.length; a.push(v); while (i) { const p = (i - 1) >> 1; if (a[p].f <= v.f) break; a[i] = a[p]; i = p; } a[i] = v; }
  pop() { const a = this.a, first = a[0], v = a.pop(); if (a.length) { let i = 0; while (i * 2 + 1 < a.length) { let c = i * 2 + 1; if (c + 1 < a.length && a[c + 1].f < a[c].f) c++; if (a[c].f >= v.f) break; a[i] = a[c]; i = c; } a[i] = v; } return first; }
  get length() { return this.a.length; }
}
const allows = (e, mode) => mode === 'boat' ? e.c === 'water' : mode === 'drive' ? 'pstr'.includes(e.c) : 'pstrwh'.includes(e.c);
// Đường đôi (roadgraph markDualCarriageways): e.oneway 1 chỉ a→b, 2 chỉ b→a — xe không đi ngược chiều.
const wrongWay = (e, dir, mode) => mode === 'drive' && ((e.oneway === 1 && dir === 1) || (e.oneway === 2 && dir === 0));
export function nearestNode(graph, p, mode = 'walk') {
  let best = -1, d = Infinity;
  graph.nodes.forEach((n, i) => { if (!n.out.some((de) => allows(graph.edges[de >> 1], mode))) return; const d2 = (n.x - p.x) ** 2 + (n.z - p.z) ** 2; if (d2 < d) { d = d2; best = i; } });
  return { id: best, metres: Math.sqrt(d) };
}
export function route(graph, from, to, mode = 'walk') {
  if (!graph?.nodes?.length || !graph?.edges?.length || !validPoint(from) || !validPoint(to)) return null;
  const start = nearestNode(graph, from, mode), goal = nearestNode(graph, to, mode);
  const maxSnap = mode === 'boat' ? 40 : 220;
  if (start.id < 0 || goal.id < 0 || start.metres > maxSnap || goal.metres > maxSnap) return null;
  const direct = snappedRoute(graph, from, to, mode, start, goal);
  if (direct || mode !== 'drive') return direct;
  // An off-road endpoint can be marginally closer to an isolated driveway or
  // the wrong carriageway. Try similarly close nodes before reporting no route.
  // Exact road endpoints stay exact; all searches still obey one-way edges.
  const candidates = (point, nearest) => graph.nodes.map((n, id) => ({id,metres:Math.hypot(n.x-point.x,n.z-point.z)}))
    .filter(v => v.metres <= Math.min(maxSnap, nearest.metres*1.25+1e-6) && graph.nodes[v.id].out.some(de => allows(graph.edges[de>>1],mode)))
    .sort((a,b)=>a.metres-b.metres).slice(0,8);
  for (const a of candidates(from,start)) for (const b of candidates(to,goal)) {
    if(a.id===start.id&&b.id===goal.id)continue;
    const alternative=snappedRoute(graph,from,to,mode,a,b);if(alternative)return alternative;
  }
  return null;
}
function snappedRoute(graph, from, to, mode, start, goal) {
  const N = graph.nodes.length, g = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
  const heap = new Heap(), h = (i) => Math.hypot(graph.nodes[i].x - graph.nodes[goal.id].x, graph.nodes[i].z - graph.nodes[goal.id].z);
  g[start.id] = 0; heap.push({ id: start.id, f: h(start.id) });
  while (heap.length) {
    const cur = heap.pop();
    if (cur.f > g[cur.id] + h(cur.id) + 0.001) continue;
    if (cur.id === goal.id) break;
    for (const dirEdge of graph.nodes[cur.id].out) {
      const e = graph.edges[dirEdge >> 1], dir = dirEdge & 1;
      if (!allows(e, mode) || wrongWay(e, dir, mode)) continue;
      const next = dir ? e.a : e.b, cost = e.L || Math.hypot(graph.nodes[next].x - graph.nodes[cur.id].x, graph.nodes[next].z - graph.nodes[cur.id].z);
      if (g[cur.id] + cost < g[next]) { g[next] = g[cur.id] + cost; prev[next] = dirEdge; heap.push({ id: next, f: g[next] + h(next) }); }
    }
  }
  if (!Number.isFinite(g[goal.id])) return null;
  const steps = []; let at = goal.id;
  while (at !== start.id) { const de = prev[at]; if (de < 0) return null; steps.push(de); const e = graph.edges[de >> 1]; at = de & 1 ? e.b : e.a; }
  steps.reverse();
  const points = [[from.x, from.z]], turns = []; let walked = start.metres;
  for (const de of steps) {
    const e = graph.edges[de >> 1], reverse = !!(de & 1), n = e.xs?.length || 0;
    if (n) { for (let i = reverse ? n - 1 : 0; reverse ? i >= 0 : i < n; reverse ? i-- : i++) {
      let x=e.xs[i], z=e.zs[i];
      if (mode==='walk' && e.c!=='w' && e.c!=='h' && Number.isFinite(e.hw)) {
        const prev=Math.max(0,i-1),next=Math.min(n-1,i+1),dx=(e.xs[next]-e.xs[prev])*(reverse?-1:1),dz=(e.zs[next]-e.zs[prev])*(reverse?-1:1),len=Math.hypot(dx,dz)||1;
        const shoulder=e.hw+Math.max(.5,(e.sw||0)/2);x-=dz/len*shoulder;z+=dx/len*shoulder;
      }
      points.push([x,z]);
    } }
    else { const n2 = graph.nodes[reverse ? e.a : e.b]; points.push([n2.x, n2.z]); }
    walked += e.L;
    if (steps.length > 1) turns.push({ at: walked, x: points.at(-1)[0], z: points.at(-1)[1], edge: de });
  }
  points.push([to.x, to.z]);
  return { points, steps, metres: g[goal.id] + start.metres + goal.metres, turns, mode };
}

export function distanceToPolyline(point, pts) {
  let best = Infinity, along = 0, bestAlong = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
    if (!L2) continue;
    const t = Math.max(0, Math.min(1, ((point.x - a[0]) * dx + (point.z - a[1]) * dz) / L2));
    const d = Math.hypot(point.x - a[0] - t * dx, point.z - a[1] - t * dz);
    if (d < best) { best = d; bestAlong = along + Math.sqrt(L2) * t; }
    along += Math.sqrt(L2);
  }
  return { metres: best, along: bestAlong, remaining: Math.max(0, along - bestAlong) };
}

// Stateful guidance policy; caller owns route calculation and calls this at minimap cadence.
export function createReroutePolicy({ delay = 2000, cooldown = 7000 } = {}) {
  let anchor = null, lastMovingAt = 0, offSince = 0, reverseSince = 0, reverseDistance = 0, lastReroute = -Infinity, lastAlong = null;
  return {
    reset() { anchor = null; lastMovingAt = offSince = reverseSince = reverseDistance = 0; lastAlong = null; lastReroute = -Infinity; },
    update({ position, points, mode = 'walk', now, passenger = false }) {
      if (!position || !points?.length || !Number.isFinite(now)) return false;
      if (passenger) { this.reset(); return false; }
      const near = distanceToPolyline(position, points);
      if (!anchor) { anchor = { x:position.x, z:position.z, now }; lastMovingAt=now; lastAlong=near.along; return false; }
      const distance=Math.hypot(position.x-anchor.x,position.z-anchor.z);
      const sampled=distance>=1.2;
      const speed=sampled ? distance/Math.max(.001,(now-anchor.now)/1000) : 0;
      if(sampled){anchor={x:position.x,z:position.z,now};if(speed>=.6)lastMovingAt=now;}
      if(now-lastMovingAt>1000){offSince=reverseSince=reverseDistance=0;lastAlong=near.along;return false;}
      const threshold = mode === 'boat' ? 40 : mode === 'drive' ? 30 : 20;
      offSince = near.metres > threshold ? (offSince || now) : 0;
      if(sampled)reverseDistance = lastAlong != null && lastAlong - near.along > .8 && near.metres < threshold ? reverseDistance + lastAlong - near.along : 0;
      reverseSince = reverseDistance > 8 ? (reverseSince || now) : 0;
      if(sampled)lastAlong = near.along;
      if (now - lastReroute < cooldown || !(offSince && now - offSince >= delay || reverseSince && now - reverseSince >= delay)) return false;
      lastReroute = now; offSince = reverseSince = reverseDistance = 0; return true;
    },
  };
}
export function nearestExperience(spots,p,radius,kind='all') {
 let nearest=null,best=radius;
 for(const s of spots){if(kind!=='all'&&s.kind!==kind)continue;const d=Math.hypot(s.x-p.x,s.z-p.z);if(d<best){nearest=s;best=d;}}
 return nearest;
}
