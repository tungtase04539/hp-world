import { edgePoint } from './roadgraph.js';
import { signalPhase, signalState, mustStop, trafficNow, yieldsTo, vehicleHalfLength, directionAllowed } from './traffic_rules.js';
import { createMovementConflicts } from './traffic_movements.js';

// Index once at boot. Runtime is O(1) per approach, independent of the city size.
export function createJunctionControl(graph, roadNet = {}) {
  const controls = new Map(), walkControls = new Map(), junctions = (roadNet.junctions || []).map(j=>({
    ...j, nSt:j.nSt ?? j.arms.filter(a=>['p','s','t','r'].includes(a.c)).length,
    arms:j.arms.map(a=>a.d ? a : ({...a,d:[a.dx,a.dz],O:[a.ox,a.oz],ang:Math.atan2(a.dz,a.dx),
      spec:{trim:a.trim ?? a.setback,zebra:a.zebra,stop:a.stop}}))
  }));
  const p = {}, q = {}, exitArm = new Map();
  class Pedestrians extends Map { add(v) { this.set(v, null); return this; } }
  const state = new Map(), queues = new Map(), tails = new Map(), loads = new Map();
  const laneTails = new Map(), laneFronts = new Map(), occupancy = new Map(), pending = new Map(), starts = new Map();
  const lanes = (e,dir) => Math.max(1,Math.min(6,(dir ? e.traffic?.backward : e.traffic?.forward) ||
    (e.oneway ? e.traffic?.lanes : (dir ? Math.floor((e.traffic?.lanes||2)/2) : Math.ceil((e.traffic?.lanes||2)/2))) || 1));
  const laneOf = (a,e,dir) => {
    const current=graph.edges[a.e],count=lanes(current,a.dir),width=(current.oneway?2*current.hw:current.hw)/count;
    const physical=a.latCur==null?(a.lane??(a.type==='bike'?count-1:Math.floor((a.lat01??.5)*count))):Math.max(0,Math.min(count-1,Math.floor((a.latCur-(current.oneway?-current.hw:0))/width)));
    return Math.min(lanes(e,dir)-1,e===graph.edges[a.next?.e]&&a.next?.dir===dir&&a.next.lane!=null?a.next.lane:physical);
  };
  const laneKey = (ref,lane) => ref*8+lane;
  for (const j of junctions) {
    if (j.degenerate || j.nSt < 3) continue;
    state.set(j, { owner: null, owners: new Set(), movements: new Map(), pedestrians: new Pedestrians(), approaching: [], progressAt: null, deadlocks: 0 });
  }
  for (let ei = 0; ei < graph.edges.length; ei++) for (let dir = 0; dir < 2; dir++) {
    const e = graph.edges[ei];
    const endY=e.ys?(dir?e.ys[0]:e.ys[e.ys.length-1]):null;
    edgePoint(e, dir, e.L, p);
    let best = null, score = Infinity,walkBest=null,walkScore=Infinity;
    for (const j of state.keys()) {
      if(endY!=null && Math.abs(endY-(j.h??2)-.11)>1)continue;
      if (Math.hypot(j.x-p.x,j.z-p.z) > Math.max(16,j.rad+6)) continue;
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
        if(d>Math.max(3,(a.hw??0)+1) || stop < .5) continue;
        const candidate={j,stop,phase:a.ph ?? (Math.abs(a.d[0])>=Math.abs(a.d[1])?0:1),plan:j.plan,jx:j.x,jz:j.z,a};
        if(d<walkScore){walkScore=d;walkBest=candidate;}
        if(a.inbound!==false&&d<score){score=d;best=candidate;}
      }
    }
    if(best) controls.set(ei*2+dir,best);
    if(walkBest)walkControls.set(ei*2+dir,walkBest);
  }
  // A bridge/street ending inside the box can stop before the painted point.
  // Keep its incoming arm authority and use a conservative virtual line on it.
  for(let ei=0;ei<graph.edges.length;ei++)for(const dir of [0,1]) {
    const e=graph.edges[ei],key=ei*2+dir;if(controls.has(key)||!directionAllowed(e,dir))continue;
    edgePoint(e,dir,e.L,p);edgePoint(e,dir,0,q);
    for(const j of state.keys()) {
      if(!j.signal||Math.hypot(p.x-j.x,p.z-j.z)>j.rad+2||Math.hypot(q.x-j.x,q.z-j.z)<=j.rad)continue;
      if(e.ys&&Math.abs(e.ys[dir?0:e.ys.length-1]-(j.h??2)-.11)>1)continue;
      const a=j.arms.filter(a=>a.inbound!==false).sort((a,b)=>(p.tx*a.d[0]+p.tz*a.d[1])-(p.tx*b.d[0]+p.tz*b.d[1]))[0];
      if(a)controls.set(key,{j,stop:Math.max(1,e.L-Math.max(8,j.rad+2-Math.hypot(p.x-j.x,p.z-j.z))),phase:a.ph??0,plan:j.plan,jx:j.x,jz:j.z,a});
    }
  }
  // RoadNet omits some minor graph intersections from its painted junction set.
  // They still need admission rights: geometric following alone can make two
  // crossing fronts stop nose to side forever. These are virtual yield lines.
  for(const node of graph.nodes||[]) {
    if(node.out.length<3||[...state.keys()].some(j=>Math.hypot(node.x-j.x,node.z-j.z)<=j.rad+2))continue;
    const arms=node.out.map(ref=>{const e=graph.edges[ref>>1];edgePoint(e,ref&1,0,p);return {c:e.c,d:[p.tx,p.tz],O:[node.x,node.z],hw:e.hw,spec:{trim:Math.max(3,e.hw),zebra:false},ref};});
    const j={x:node.x,z:node.z,rad:Math.max(8,...arms.map(a=>a.hw+3)),nSt:arms.length,signal:false,arms};
    state.set(j,{owner:null,owners:new Set(),movements:new Map(),pedestrians:new Pedestrians(),approaching:[],progressAt:null,deadlocks:0});
    for(const a of arms){const key=a.ref^1,e=graph.edges[key>>1];if(!controls.has(key)&&directionAllowed(e,key&1)&&e.L>15)controls.set(key,{j,stop:Math.max(1,e.L-j.rad-2),phase:0,jx:j.x,jz:j.z,a});}
  }
  for(let ei=0;ei<graph.edges.length;ei++)for(const dir of [0,1]) {
    const e=graph.edges[ei];edgePoint(e,dir,0,p);
    let best=Infinity;
    for(const j of state.keys()) {
      const d=Math.hypot(p.x-j.x,p.z-j.z);if(d>j.rad+2||d>=best)continue;
      starts.set(ei*2+dir,j);best=d;
      for(const a of j.arms)if(p.tx*a.d[0]+p.tz*a.d[1]>.85){exitArm.set(ei*2+dir,a);break;}
    }
  }
  // Metered storage, including cars still crossing upstream. Reservations persist
  // until the body is actually on the exit, independently of whole-box ownership.
  function exitRoom(a,next=a.next) {
    if(!next || next.blocked)return {ok:false,free:0,need:Infinity};
    const e=graph.edges[next.e],ref=next.e*2+next.dir;
    if(!e)return {ok:false,free:0,need:Infinity};
    const lane=laneOf(a,e,next.dir),tail=laneTails.get(laneKey(ref,lane));
    const release=Math.min(10,(a.rb||6)+(a.type==='car'?3:2),.8*e.L);
    const need=release+2*vehicleHalfLength(a)+1.5;
    let free=tail&&tail!==a ? tail.s-vehicleHalfLength(tail) : e.L;
    for(const [owner,m] of pending)if(owner!==a&&!owner.kill&&m.next===ref&&m.lane===lane&&owner.e*2+owner.dir!==ref)free-=2*vehicleHalfLength(owner)+1.5;
    // Internal connectors are transit, never storage. Require a free continuation.
    const j=starts.get(ref),far=graph.nodes?.[next.dir?e.a:e.b];
    const internal=j&&far&&Math.hypot(far.x-j.x,far.z-j.z)<j.rad;
    if(internal && e.L<need) {
      if(tail&&tail!==a&&(tail.stationary||0)>1)return {ok:false,free,need,tail};
      const outs=far.out.filter(r=>(r>>1)!==next.e&&directionAllowed(graph.edges[r>>1],r&1));
      const downstream=outs.some(r=>{const ee=graph.edges[r>>1],tt=tails.get(r);return ee.L>=need&&(!tt||tt.s-vehicleHalfLength(tt)>=need);});
      return {ok:free>=e.L-1&&downstream,free,need:e.L-1,tail};
    }
    return {ok:free>=need,free,need,tail};
  }
  function spawnAllowed(a) {
    const e=graph.edges[a.e],ref=a.e*2+a.dir,start=starts.get(ref),c=controls.get(ref),half=vehicleHalfLength(a);
    if(start&&a.s<Math.max(start.rad,8)+half+2)return false;
    if(c&&a.s>c.stop-2*half-4)return false;
    const lane=laneOf(a,e,a.dir),key=laneKey(ref,lane),usable=Math.max(0,(c?c.stop-4:e.L)- (start?Math.max(start.rad,8)+2:0));
    if((occupancy.get(key)||0)+2*half+1.5>usable)return false;
    for(const [owner,m] of pending)if(!owner.kill&&m.next===ref&&m.lane===lane&&a.s<exitRoom(owner).need+2*half+2)return false;
    return true;
  }
  function walkerSpawnAllowed(a) {
    const e=graph.edges[a.e],ref=a.e*2+a.dir,c=walkControls.get(ref)||controls.get(ref),reverse=walkControls.get(ref^1)||controls.get(ref^1);
    // A newly created walker must start on an uninterrupted sidewalk, before
    // any crossing decision. Starting inside a box can strand it beyond the
    // safe waiting point, directly in the path of an already admitted vehicle.
    if(c&&a.s>c.stop-2 || reverse&&e.L-a.s>reverse.stop-2)return false;
    const start=starts.get(ref),end=starts.get(ref^1);
    return !(start&&a.s<start.rad+2 || end&&e.L-a.s<end.rad+2);
  }
  function noteSpawn(a) {
    const e=graph.edges[a.e],ref=a.e*2+a.dir,key=laneKey(ref,laneOf(a,e,a.dir));
    occupancy.set(key,(occupancy.get(key)||0)+2*vehicleHalfLength(a)+1.5);
    loads.set(ref,(loads.get(ref)||0)+1);
    const tail=laneTails.get(key);if(!tail||a.s<tail.s)laneTails.set(key,a);
  }
  function movementOf(a, c) {
    return { approach:a.e*2+a.dir, next:a.next ? a.next.e*2+a.next.dir : -1,
      e:a.e, dir:a.dir, nextE:a.next?.e, nextDir:a.next?.dir,
      straight:(a.next?.cos ?? 0)>.7, rank:(a.next?.cos ?? 0)>.7 || (a.next?.turn ?? 0)>0 ? 1 : 2 };
  }
  const conflicts=createMovementConflicts(graph,controls);
  function movementConflict(a,b) {
    return !!conflicts.conflict(a,b);
  }
  function conflictTable(j) { return j._conflicts || (j._conflicts={has:movementConflict}); }
  function limit(a, seconds = trafficNow()) {
    if(a.type==='walk') return Infinity;
    const c=controls.get(a.e*2+a.dir); if(!c) {a.stopAt=Infinity;return Infinity;}
    const front=vehicleHalfLength(a)+.2, distance=c.stop-front-.5-a.s;
    // A vehicle committed past the line clears the junction even if the phase changes.
    if(a.controlPassed===c) {a.stopAt=Infinity;return Infinity;}
    if(distance < -.5) {
      const s=state.get(c.j),m=movementOf(a,c);a.controlPassed=c;a.stopAt=Infinity;
      if(!s.owners.has(a)){a.movement={...m,active:true,junction:c.j};s.owners.add(a);s.movements.set(a,a.movement);}
      return Infinity;
    }
    const phase=signalPhase(c,seconds);
    if(phase.vehicle!==1) a.amberStop=null;
    if(phase.vehicle===1 && a.amberStop==null) a.amberStop=mustStop(1,a.v,distance);
    let blocked=c.j.signal && (phase.vehicle===0 || phase.vehicle===1 && a.amberStop);
    a.holdReason=blocked?(phase.vehicle===0?'red':'amber'):null;
    const s=state.get(c.j);
    const candidate=movementOf(a,c);
    for(const owner of s.owners) {
      const motion=s.movements.get(owner);
      const approach=controls.get(owner.e*2+owner.dir);
      const uncommitted=approach?.j===c.j && owner.controlPassed!==approach;
      const ee=graph.edges[owner.e],end=ee&&graph.nodes?.[owner.dir?ee.a:ee.b];
      const connector=end&&ee.L<c.j.rad*2&&Math.hypot(end.x-c.j.x,end.z-c.j.z)<c.j.rad;
      const exited=motion && owner.e!==motion.e && (connector ? Math.hypot(owner.x-c.j.x,owner.z-c.j.z)>c.j.rad : owner.s>Math.min(10,(owner.prevRb||6)+(owner.type==='car'?3:2),.8*ee.L));
      const farCommitted = approach && owner.controlPassed === approach && Math.hypot(owner.x-c.j.x, owner.z-c.j.z) > c.j.rad + 7;
      if(owner.kill || exited || farCommitted || (uncommitted && owner.v<.1)){s.owners.delete(owner);s.movements.delete(owner);if(motion)motion.active=false;}
    }
    s.owner=s.owners.values().next().value || null;
    for(const owner of s.owners){
      if(owner===a)continue;const om=s.movements.get(owner),hit=om&&conflicts.conflict(om,candidate);
      const oc=om&&controls.get(om.approach),pos=oc?(owner.e===om.e?owner.s-oc.stop:graph.edges[om.e].L-oc.stop+owner.s):0;
      if(hit&&pos<hit.pA+vehicleHalfLength(owner)+1&&Math.hypot(owner.x-c.j.x,owner.z-c.j.z)<c.j.rad+8){blocked=true;a.holdReason='conflict';break;}
    }
    if(s.forced&&(s.forced.kill||signalPhase(controls.get(s.forced.e*2+s.forced.dir),seconds).vehicle!==2))s.forced=null;
    if(!blocked&&s.forced&&s.forced!==a&&movementConflict(candidate,movementOf(s.forced,c))){blocked=true;a.holdReason='forcedGap';}
    if(!blocked&&c.j.signal&&candidate.rank===2&&s.forced!==a) {
      const incoming=s.approaching.some(b=>{
        if(b===a||b.controlPassed||b.e===a.e&&b.dir===a.dir||b!==queues.get(b.e*2+b.dir))return false;
        const bc=controls.get(b.e*2+b.dir);if(!bc||bc.j!==c.j||signalPhase(bc,seconds).vehicle!==2)return false;
        return bc.stop-b.s<Math.max(8,b.v*4)&& (b.v>.5||bc.stop-b.s<3&&!b.signalWaiting)&&movementOf(b,bc).rank===1&&movementConflict(candidate,movementOf(b,bc));
      });
      if(incoming){a.permWait=(a.permWait||0)+Math.max(0,Math.min(.25,seconds-(a.permAt??seconds)));a.permAt=seconds;
        if(a.permWait>=12)s.forced=a;else {blocked=true;a.holdReason='yield';}}
    }
    if(phase.vehicle!==2){a.permWait=0;a.permAt=seconds;}
    const outgoing=exitArm.get(candidate.next);
    for(const arm of s.pedestrians.values())if(!arm||arm===c.a||arm===outgoing){blocked=true;a.holdReason='ped';break;}
    if(a.next?.blocked) { blocked=true; a.holdReason='noExit'; }
    // Keep the box clear: do not reserve a movement whose exit lane is full.
    if(a.next && !s.owners.has(a)) {
      if(!exitRoom(a).ok){blocked=true;a.holdReason='exitFull';}
    }
    let yieldBlocked=false;
    if(!c.j.signal && !s.owners.has(a)) {
      // A follower cannot win admission ahead of its lane front. In particular,
      // a frozen follower used to win "oldest" forever while its front yielded
      // to it. Admitted vehicles also finish without rejoining this election.
      const ready=s.approaching.filter(b=>!b.kill&&!b.controlPassed&&!s.owners.has(b)&&
        laneFronts.get(laneKey(b.e*2+b.dir,laneOf(b,graph.edges[b.e],b.dir)))===b&&
        (b.lim??0)>.1&&!b.next?.blocked&&(!b.next||exitRoom(b).ok)&&
        b.frozenAt==null);
      const oldest=ready.filter(b=>(b.stationary||0)>=8).sort((x,y)=>(y.stationary-x.stationary)||(x.audioId-y.audioId))[0];
      yieldBlocked=oldest ? oldest!==a : ready.some(b=>b!==a&&(b.e!==a.e||b.dir!==a.dir)&&yieldsTo(a,b,graph.edges[a.e],graph.edges[b.e]));
    }
    // Signalized junctions never serialize both greens through the old 40 s starvation override.
    if(yieldBlocked){blocked=true;if(!a.holdReason)a.holdReason='unsigYield';}
    if(distance<2 && !blocked && (a.lim ?? Infinity)>.1) {
      // One conflicting movement at a time, released by position, never by a ghost timer.
      s.owner=a;
      if(!s.owners.has(a)) {
        a.movement={...candidate,active:true,junction:c.j};
        s.owners.add(a);s.movements.set(a,a.movement);
        const ee=graph.edges[a.next?.e];if(ee)pending.set(a,{next:a.next.e*2+a.next.dir,lane:laneOf(a,ee,a.next.dir)});
      }
      if(s.forced===a)s.forced=null;a.permWait=0;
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
  let breakerAt=-Infinity;
  function prepare(agents, seconds = trafficNow()) {
    queues.clear();tails.clear();loads.clear();laneTails.clear();laneFronts.clear();occupancy.clear();
    for(const [a,m] of pending)if(a.kill||a.e*2+a.dir===m.next||!a.next||a.next.e*2+a.next.dir!==m.next)pending.delete(a);
    for(const s of state.values()){s.approaching.length=0;if(s.progressAt==null||seconds<s.progressAt)s.progressAt=seconds;}
    for(const a of agents) {
      if(a.type==='walk')continue;
      const key=a.e*2+a.dir, front=queues.get(key), tail=tails.get(key);loads.set(key,(loads.get(key)||0)+1);
      // s increases toward the edge end; the largest s is the vehicle
      // nearest the junction and therefore the relevant queue front.
      if(!front || a.s>front.s)queues.set(key,a);
      if(!tail || a.s<tail.s)tails.set(key,a);
      const lk=laneKey(key,laneOf(a,graph.edges[a.e],a.dir)),lt=laneTails.get(lk);
      if(!lt||a.s<lt.s)laneTails.set(lk,a);
      const lf=laneFronts.get(lk);if(!lf||a.s>lf.s)laneFronts.set(lk,a);
      occupancy.set(lk,(occupancy.get(lk)||0)+2*vehicleHalfLength(a)+1.5);
      const c=controls.get(a.e*2+a.dir);
      if(c && c.stop-a.s>0 && c.stop-a.s<20)state.get(c.j).approaching.push(a);
    }
    if(seconds-breakerAt>=1||seconds<breakerAt){breakerAt=seconds;for(const s of state.values()) {
      if(!s.approaching.length&&!s.owners.size)continue;
      if(s.approaching.some(a=>(a.stationary||0)<1 || a.v>.5)||[...s.owners].some(a=>(a.stationary||0)<1||a.v>.5))s.progressAt=seconds;
      if(seconds-s.progressAt>15){s.deadlocks++;for(const a of s.approaching.toSorted((a,b)=>a.audioId-b.audioId))if(a.holdReason==='exitFull'||a.holdReason==='noExit')a.replanRequest=true;s.progressAt=seconds;}
    }}
  }
  function ownersTowards(c,arm) {
    const s=state.get(c.j);
    return [...s.owners].some(a=>{const m=s.movements.get(a);return m&&exitArm.get(m.next)===arm&&(a.e===m.e||a.s<(arm.spec?.trim??arm.trim??8)+5);});
  }
  function uncontrolledApproaches(){
    const bad=[];
    for(let ei=0;ei<graph.edges.length;ei++)for(const dir of [0,1]){
      const e=graph.edges[ei];if(!directionAllowed(e,e.oneway?dir:dir)){continue;} edgePoint(e,dir,e.L,p);
      edgePoint(e,dir,0,q);
      for(const j of state.keys())if(j.signal&&Math.hypot(p.x-j.x,p.z-j.z)<=j.rad+2 && Math.hypot(q.x-j.x,q.z-j.z)>j.rad && !controls.has(ei*2+dir))bad.push({ei,dir,j});
    } return bad;
  }
  return { controls, walkControls, limit, state, safeToCross, prepare, loads, queues, tails, exitArm, uncontrolledApproaches, conflictTable, movementConflict, exitRoom, spawnAllowed, walkerSpawnAllowed, noteSpawn, pending, ownersTowards };
}
