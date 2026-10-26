import { edgePoint } from './roadgraph.js';
import { signalPhase, mustStop, trafficNow, yieldsTo, vehicleHalfLength } from './traffic_rules.js';

// Index once at boot. Runtime is O(1) per approach, independent of the city size.
export function createJunctionControl(graph, roadNet = {}) {
  const controls = new Map(), junctions = (roadNet.junctions || []).map(j=>({
    ...j, nSt:j.nSt ?? j.arms.filter(a=>['p','s','t','r'].includes(a.c)).length,
    arms:j.arms.map(a=>a.d ? a : ({...a,d:[a.dx,a.dz],O:[a.ox,a.oz],ang:Math.atan2(a.dz,a.dx),
      spec:{trim:a.trim ?? a.setback,zebra:a.zebra,stop:a.stop}}))
  }));
  const p = {}, q = {};
  const state = new Map(), queues = new Map(), loads = new Map();
  for (const j of junctions) {
    if (j.degenerate || j.nSt < 3) continue;
    state.set(j, { owner: null, owners: new Set(), movements: new Map(), pedestrians: new Set(), approaching: [] });
  }
  for (let ei = 0; ei < graph.edges.length; ei++) for (let dir = 0; dir < 2; dir++) {
    const e = graph.edges[ei];
    const endY=e.ys?(dir?e.ys[0]:e.ys[e.ys.length-1]):null;
    edgePoint(e, dir, e.L, p);
    let best = null, score = Infinity;
    for (const j of state.keys()) {
      if(endY!=null && Math.abs(endY-(j.h??2)-.11)>1)continue;
      if (Math.hypot(j.x-p.x,j.z-p.z) > Math.max(16,j.rad+6)) continue;
      const a0=j.arms.find(a=>['p','s','t','r'].includes(a.c));
      for (const a of j.arms) {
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
        if(d>3 || stop < .5 || d>=score) continue;
        score=d; best={j,stop,phase:Math.abs(a.d[0])>=Math.abs(a.d[1])?0:1,jx:j.x,jz:j.z, a};
      }
    }
    if(best) controls.set(ei*2+dir,best);
  }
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
    for(const owner of s.owners) {
      const motion=s.movements.get(owner);
      const approach=controls.get(owner.e*2+owner.dir);
      const uncommitted=approach?.j===c.j && owner.controlPassed!==approach;
      const exited=motion && owner.e!==motion.e && owner.s>Math.min(10,(owner.prevRb||0)+(owner.type==='car'?3:2),graph.edges[owner.e].L*.8);
      if(owner.kill || exited || Math.hypot(owner.x-c.j.x,owner.z-c.j.z)>c.j.rad+7 || uncommitted && owner.v<.1){s.owners.delete(owner);s.movements.delete(owner);if(motion)motion.active=false;}
    }
    s.owner=s.owners.values().next().value || null;
    const compatible=owner=>{
      if(owner===a)return true;
      const m=s.movements.get(owner);
      if(!m)return false;
      // A gentle bend of the same road preserves parallel lanes; let its queue clear as a platoon.
      if(m.e===a.e && m.dir===a.dir && m.next===a.next?.e && m.nextDir===a.next?.dir && m.straight && a.next?.cos>.95)return true;
      const dot=m.tx*(-c.a.d[0])+m.tz*(-c.a.d[1]);
      return dot<-.995 && m.axial && a.next?.cos>.995;
    };
    for(const owner of s.owners)if(!compatible(owner)){blocked=true;break;}
    if(s.pedestrians.size) blocked=true;
    // Keep the box clear: do not reserve a movement whose exit lane is full.
    if(a.next && !s.owners.has(a)) {
      const exit=queues.get(a.next.e*2+a.next.dir), ee=exit&&graph.edges[a.next.e];
      // The exit is blocked only when its front vehicle is near the far end
      // (the junction side).  A vehicle just entering the edge has room to
      // clear the box and must not deadlock the incoming approach.
      if(exit && exit!==a && ee && exit.s>ee.L-(a.rb||6)-(a.type==='car'?6:4) && (exit.stationary||0)<40)blocked=true;
    }
    let yieldBlocked=false;
    if(!c.j.signal && !s.owner) {
      const stalled=s.approaching.length && s.approaching.every(b=>b.v<.3 && b.stationary>8);
      const first=stalled ? s.approaching.reduce((a,b)=>(a.stationary>b.stationary || a.stationary===b.stationary&&a.audioId<b.audioId)?a:b) : null;
      yieldBlocked=first ? first!==a : s.approaching.some(b=>b!==a && (b.e!==a.e || b.dir!==a.dir) && !b.kill && yieldsTo(a,b,graph.edges[a.e],graph.edges[b.e]));
    }
    let oldest=null;
    for(const b of s.approaching) {
      if((b.stationary||0)<40)continue;
      const bc=controls.get(b.e*2+b.dir);
      if(c.j.signal && signalPhase(bc,seconds).vehicle!==2)continue;
      if(!oldest || b.stationary>oldest.stationary || b.stationary===oldest.stationary && b.audioId<oldest.audioId)oldest=b;
    }
    if(oldest && !s.owners.has(a)) {
      if(oldest.e!==a.e || oldest.dir!==a.dir)blocked=true;
      else yieldBlocked=false; // The starvation winner must also receive right-of-way.
    }
    if(yieldBlocked)blocked=true;
    if(distance<2 && !blocked && (a.lim ?? Infinity)>.1) {
      // One conflicting movement at a time, released by position, never by a ghost timer.
      s.owner=a;
      if(!s.owners.has(a)) {
        a.movement={active:true,junction:c.j,e:a.e,dir:a.dir,next:a.next?.e,nextDir:a.next?.dir,straight:a.next?.cos>.95,axial:a.next?.cos>.995,tx:-c.a.d[0],tz:-c.a.d[1]};
        s.owners.add(a);s.movements.set(a,a.movement);
      }
      if(distance<=.15) a.controlPassed=c;
    }
    a.signalWaiting=blocked;
    a.stopDistance=blocked ? Math.max(0,distance) : Infinity;
    a.stopAt=blocked ? c.stop-front-.5 : Infinity;
    return blocked ? Math.sqrt(2*3.5*Math.max(0,distance)) : Infinity;
  }
  function safeToCross(c,agents) {
    return !agents.some(a=>a.type!=='walk' && Math.hypot(a.x-c.j.x,a.z-c.j.z)<c.j.rad+8+a.v*4);
  }
  function prepare(agents) {
    queues.clear();loads.clear();
    for(const s of state.values())s.approaching.length=0;
    for(const a of agents) {
      if(a.type==='walk')continue;
      const key=a.e*2+a.dir, front=queues.get(key);loads.set(key,(loads.get(key)||0)+1);
      // s increases toward the edge end; the largest s is the vehicle
      // nearest the junction and therefore the relevant queue front.
      if(!front || a.s>front.s)queues.set(key,a);
      const c=controls.get(a.e*2+a.dir);
      if(c && c.stop-a.s>0 && c.stop-a.s<20)state.get(c.j).approaching.push(a);
    }
  }
  return { controls, limit, state, safeToCross, prepare, loads };
}
