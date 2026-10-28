import { edgePoint } from './roadgraph.js';
import { signalPhase, signalState, mustStop, trafficNow, yieldsTo, vehicleHalfLength, directionAllowed } from './traffic_rules.js';

// Index once at boot. Runtime is O(1) per approach, independent of the city size.
export function createJunctionControl(graph, roadNet = {}) {
  const controls = new Map(), junctions = (roadNet.junctions || []).map(j=>({
    ...j, nSt:j.nSt ?? j.arms.filter(a=>['p','s','t','r'].includes(a.c)).length,
    arms:j.arms.map(a=>a.d ? a : ({...a,d:[a.dx,a.dz],O:[a.ox,a.oz],ang:Math.atan2(a.dz,a.dx),
      spec:{trim:a.trim ?? a.setback,zebra:a.zebra,stop:a.stop}}))
  }));
  const p = {}, q = {}, exitArm = new Map();
  class Pedestrians extends Map { add(v) { this.set(v, null); return this; } }
  const state = new Map(), queues = new Map(), tails = new Map(), loads = new Map();
  // Endpoints are indexed once so an outbound vehicle on an uncontrolled edge
  // still owns the physical junction box while its body is in the box.
  const endpointStart = new Map(), endpointEnd = new Map();
  for (const j of junctions) {
    if (j.degenerate || j.nSt < 3) continue;
    state.set(j, { owner: null, owners: new Set(), movements: new Map(), pedestrians: new Pedestrians(), approaching: [], progressAt: trafficNow(), deadlocks: 0 });
  }
  for (let ei = 0; ei < graph.edges.length; ei++) for (const dir of [0, 1]) {
    const e = graph.edges[ei], start = {}, end = {};
    edgePoint(e, dir, 0, start); edgePoint(e, dir, e.L, end);
    let js = null, je = null, ds = Infinity, de = Infinity;
    for (const j of state.keys()) {
      const d0 = Math.hypot(start.x - j.x, start.z - j.z), d1 = Math.hypot(end.x - j.x, end.z - j.z);
      if (d0 <= Math.max(8, j.rad + 2) && d0 < ds) { ds = d0; js = j; }
      if (d1 <= Math.max(8, j.rad + 2) && d1 < de) { de = d1; je = j; }
    }
    if (js) endpointStart.set(ei * 2 + dir, js);
    if (je) endpointEnd.set(ei * 2 + dir, je);
  }
  for (let ei = 0; ei < graph.edges.length; ei++) for (let dir = 0; dir < 2; dir++) {
    const e = graph.edges[ei];
    const endY=e.ys?(dir?e.ys[0]:e.ys[e.ys.length-1]):null;
    edgePoint(e, dir, e.L, p);
    let best = null, score = Infinity;
    for (const j of state.keys()) {
      if(endY!=null && Math.abs(endY-(j.h??2)-.11)>1)continue;
      if (Math.hypot(j.x-p.x,j.z-p.z) > Math.max(16,j.rad+6)) continue;
      for (const a of j.arms) {
        if (a.inbound === false) continue;
        const cos = -p.tx*a.d[0]-p.tz*a.d[1]; if(cos < .85 || !a.spec) continue;
        // roadtex stop stripe is 4.5..4.9 m outward from the trimmed asphalt end.
        const x=a.O[0]+a.d[0]*((a.spec.trim ?? a.s ?? 0)+4.9);
        const z=a.O[1]+a.d[1]*((a.spec.trim ?? a.s ?? 0)+4.9);
        let stop=0, d=Infinity;
        for(let k=0;k<e.xs.length-1;k++) {
          const dx=e.xs[k+1]-e.xs[k],dz=e.zs[k+1]-e.zs[k],len=Math.hypot(dx,dz);
          const t=Math.max(0,Math.min(1,((x-e.xs[k])*dx+(z-e.zs[k])*dz)/(len*len)));
          const dist=Math.hypot(x-e.xs[k]-dx*t,z-e.zs[k]-dz*t);
          if(dist<d){d=dist;const u=e.cum[k]+t*len;stop=dir?e.L-u:u;}
        }
        if(d>Math.max(3,(a.hw??0)+1) || stop < .5 || d>=score) continue;
        score=d; best={j,stop,phase:a.ph ?? (Math.abs(a.d[0])>=Math.abs(a.d[1])?0:1),plan:j.plan,jx:j.x,jz:j.z, a};
      }
    }
    if(best) controls.set(ei*2+dir,best);
  }
  for (const [key,c] of controls) { const ei=Math.floor(key/2),dir=key&1; edgePoint(graph.edges[ei],dir,0,p); for (const a of c.j.arms) if (a.inbound!==false && -p.tx*a.d[0]-p.tz*a.d[1]>=.85) exitArm.set(key,a); }
  function movementOf(a, c) {
    let inX = Math.sin(a.h ?? 0), inZ = Math.cos(a.h ?? 0);
    if (!Number.isFinite(a.h)) { edgePoint(graph.edges[a.e], a.dir, graph.edges[a.e].L, p); inX = p.tx; inZ = p.tz; }
    return { approach:a.e*2+a.dir, next:a.next ? a.next.e*2+a.next.dir : -1, inX, inZ,
      e:a.e, dir:a.dir, nextE:a.next?.e, nextDir:a.next?.dir,
      straight:(a.next?.cos ?? 0)>.7, rank:(a.next?.cos ?? 0)>.7 || (a.next?.turn ?? 0)>0 ? 1 : 2 };
  }
  function movementConflict(a,b) {
    if(!a || !b)return false;
    if(a.approach===b.approach)return a.next!==b.next || a.straight!==b.straight;
    if(a.straight && b.straight) {
      const dot = (a.inX ?? 0) * (b.inX ?? 0) + (a.inZ ?? 1) * (b.inZ ?? 1);
      // Only opposite, reciprocal through movements can share a box. Two
      // crossing straight roads must serialize even when both are "straight".
      return !(a.nextE === b.e && b.nextE === a.e && dot < -.8);
    }
    if(a.next>=0 && a.next===b.next)return true;
    return !(a.straight && b.straight);
  }
  function conflictTable(j) { return j._conflicts || (j._conflicts={has:movementConflict}); }
  function limit(a, seconds = trafficNow()) {
    if(a.type==='walk') return Infinity;
    const c=controls.get(a.e*2+a.dir); if(!c) {a.stopAt=Infinity;return Infinity;}
    const front=vehicleHalfLength(a)+.2, distance=c.stop-front-.5-a.s;
    // A vehicle committed past the line clears the junction even if the phase changes.
    if(a.controlPassed===c) {a.stopAt=Infinity;return Infinity;}
    if(distance < -.5) {a.controlPassed=c;a.stopAt=Infinity;return Infinity;}
    const phase=signalPhase(c,seconds);
    if(phase.vehicle!==1) a.amberStop=null;
    if(phase.vehicle===1 && a.amberStop==null) a.amberStop=mustStop(1,a.v,distance);
    let blocked=c.j.signal && (phase.vehicle===0 || phase.vehicle===1 && a.amberStop);
    const s=state.get(c.j);
    const candidate=movementOf(a,c);
    for(const owner of s.owners) {
      const motion=s.movements.get(owner);
      const approach=controls.get(owner.e*2+owner.dir);
      const uncommitted=approach?.j===c.j && owner.controlPassed!==approach;
      // Changing edge means the vehicle entered the next connector; it has
      // not necessarily cleared this box. Release by physical distance below.
      const exited = false;
      const farCommitted = approach && owner.controlPassed === approach && Math.hypot(owner.x-c.j.x, owner.z-c.j.z) > c.j.rad;
      const farPhysical = motion?.junction && Math.hypot(owner.x-motion.junction.x, owner.z-motion.junction.z) > motion.junction.rad;
      if(owner.kill || exited || farCommitted || farPhysical || (uncommitted && owner.v<.1)){s.owners.delete(owner);s.movements.delete(owner);if(motion)motion.active=false;}
    }
    s.owner=s.owners.values().next().value || null;
    for(const owner of s.owners){ const om=s.movements.get(owner); if(om && movementConflict(candidate,om) && Math.hypot(owner.x-c.j.x,owner.z-c.j.z)<c.j.rad+8){blocked=true;a.holdReason='conflict';break;} }
    if(s.pedestrians.size) { blocked=true; a.holdReason='ped'; }
    if(a.next?.blocked) { blocked=true; a.holdReason='noExit'; }
    // Keep the box clear: do not reserve a movement whose exit lane is full.
    if(a.next && !s.owners.has(a)) {
      const exit=tails.get(a.next.e*2+a.next.dir), ee=graph.edges[a.next.e];
      const need=Math.min(10,(a.rb||6)+(a.type==='car'?3:2))+2*vehicleHalfLength(a)+1.5;
      const free=exit ? exit.s-vehicleHalfLength(exit) : (ee?.L||0);
      if(free<need && !(exit && exit.v>3 && free+2*exit.v>=need)){blocked=true;a.holdReason='exitFull';}
    }
    let yieldBlocked=false;
    if(!c.j.signal && !s.owner) {
      const stalled=s.approaching.length && s.approaching.every(b=>b.v<.3 && b.stationary>8);
      const first=stalled ? s.approaching.reduce((a,b)=>(a.stationary>b.stationary || a.stationary===b.stationary&&a.audioId<b.audioId)?a:b) : null;
      yieldBlocked=first ? first!==a : s.approaching.some(b=>b!==a && (b.e!==a.e || b.dir!==a.dir) && !b.kill && yieldsTo(a,b,graph.edges[a.e],graph.edges[b.e]));
    }
    if (!c.j.signal) {
      const oldest=s.approaching.filter(b=>(b.stationary||0)>=40 && (b.lim??0)>.1 && b.holdReason!=='exitFull' && b.holdReason!=='noExit' && !(b.frozenAt && seconds-b.frozenAt<2)).sort((x,y)=>(y.stationary-x.stationary)||(x.audioId-y.audioId))[0];
      if (oldest) yieldBlocked = oldest !== a;
    }
    // Signalized junctions never serialize both greens through the old 40 s starvation override.
    if(yieldBlocked)blocked=true;
    if(distance<2 && !blocked && (a.lim ?? Infinity)>.1) {
      // One conflicting movement at a time, released by position, never by a ghost timer.
      s.owner=a;
      if(!s.owners.has(a)) {
        a.movement={...candidate,active:true,junction:c.j};
        s.owners.add(a);s.movements.set(a,a.movement);
      }
      if(distance<=.15) a.controlPassed=c;
    }
    a.signalWaiting=blocked;
    if(!blocked)a.holdReason=null;
    a.stopDistance=blocked ? Math.max(0,distance) : Infinity;
    a.stopAt=blocked ? c.stop-front-.5 : Infinity;
    return blocked ? Math.sqrt(2*3.5*Math.max(0,distance)) : Infinity;
  }
  function safeToCross(c,agents) {
    return !agents.some(a=>a.type!=='walk' && Math.hypot(a.x-c.j.x,a.z-c.j.z)<c.j.rad+8+a.v*4);
  }
  function prepare(agents, seconds = trafficNow()) {
    queues.clear();tails.clear();loads.clear();
    for(const s of state.values()){s.approaching.length=0;if(!s.progressAt)s.progressAt=seconds;}
    for(const a of agents) {
      if(a.type==='walk')continue;
      const key=a.e*2+a.dir, front=queues.get(key), tail=tails.get(key);loads.set(key,(loads.get(key)||0)+1);
      // s increases toward the edge end; the largest s is the vehicle
      // nearest the junction and therefore the relevant queue front.
      if(!front || a.s>front.s)queues.set(key,a);
      if(!tail || a.s<tail.s)tails.set(key,a);
      const c=controls.get(a.e*2+a.dir);
      if(c && c.stop-a.s>0 && c.stop-a.s<20)state.get(c.j).approaching.push(a);
      // A control can be missing on an outbound edge at a junction. Register
      // its physical presence before any inbound limit() call for this tick so
      // a committed movement cannot collide with a vehicle already clearing
      // the box. The owner is released once it is physically past the box.
      const pkey = a.e * 2 + a.dir, edge = graph.edges[a.e], span = Math.max(4.5, vehicleHalfLength(a) + 1.5);
      const sj = endpointStart.get(pkey), ej = endpointEnd.get(pkey);
      const physicalJ = sj && a.s <= span && sj !== c?.j ? sj : ej && edge.L - a.s <= span && ej !== c?.j ? ej : null;
      if (physicalJ) {
        const st = state.get(physicalJ);
        if (st && !st.owners.has(a)) {
          const movement = a.prev ? {
            approach: a.prev.e * 2 + a.prev.dir, next: pkey,
            e: a.prev.e, dir: a.prev.dir, nextE: a.e, nextDir: a.dir,
            inX: edgePoint(graph.edges[a.prev.e], a.prev.dir, graph.edges[a.prev.e].L, p).tx,
            inZ: p.tz, straight: false, rank: 2
          } : movementOf(a, c || { j: physicalJ });
          movement.junction = physicalJ; movement.active = true;
          st.owners.add(a); st.movements.set(a, movement);
          if (!a.movement || !a.movement.active) a.movement = movement;
        }
      }
    }
    for(const s of state.values()) {
      const ownerMoving=[...s.owners].some(a=>(a.stationary||0)<1 || a.v>.5);
      if(s.owners.size ? ownerMoving : s.approaching.some(a=>(a.stationary||0)<1 || a.v>.5))s.progressAt=seconds;
      if(seconds-s.progressAt>15){
        s.deadlocks++;
        for(const a of s.approaching)if(a.holdReason==='exitFull'||a.holdReason==='noExit')a.replanRequest=true;
        // An admitted vehicle can fill its exit after the reservation. If it
        // is still on the approach edge, let it choose a legal alternate
        // before it becomes a stopped box owner.
        for(const [owner,m] of s.movements) {
          if(!owner.next || owner.e!==m.e || owner.dir!==m.dir) continue;
          const tail=tails.get(owner.next.e*2+owner.next.dir), ee=graph.edges[owner.next.e];
          const need=Math.min(10,(owner.rb||6)+(owner.type==='car'?3:2))+2*vehicleHalfLength(owner)+1.5;
          const free=tail ? tail.s-vehicleHalfLength(tail) : (ee?.L||0);
          if(free<need)owner.replanRequest=true;
        }
        s.progressAt=seconds;
      }
    }
  }
  function uncontrolledApproaches(){
    const bad=[];
    for(let ei=0;ei<graph.edges.length;ei++)for(const dir of [0,1]){
      const e=graph.edges[ei];if(!directionAllowed(e,e.oneway?dir:dir)){continue;} edgePoint(e,dir,e.L,p);
      const endX=e.xs[dir?0:e.xs.length-1],endZ=e.zs[dir?0:e.zs.length-1];
      for(const j of state.keys())if(Math.hypot(p.x-j.x,p.z-j.z)<=j.rad+2 && Math.hypot(endX-j.x,endZ-j.z)>j.rad && !controls.has(ei*2+dir))bad.push({ei,dir,j});
    } return bad;
  }
  return { controls, limit, state, safeToCross, prepare, loads, queues, tails, exitArm, uncontrolledApproaches, conflictTable, movementConflict };
}
