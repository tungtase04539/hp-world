import { edgePoint } from './roadgraph.js';
import { signalPhase, signalState, mustStop, trafficNow, yieldsTo, vehicleHalfLength, directionAllowed, turnAllowed } from './traffic_rules.js';
import { createMovementConflicts } from './traffic_movements.js';
import { compoundBoxes } from './traffic_boxes.js';

// Index once at boot. Runtime is O(1) per approach, independent of the city size.
export function createJunctionControl(graph, roadNet = {}) {
  const controls = new Map(), walkControls = new Map(), junctions = compoundBoxes((roadNet.junctions || []).map(j=>({
    ...j, nSt:j.nSt ?? j.arms.filter(a=>['p','s','t','r'].includes(a.c)).length,
    arms:j.arms.map(a=>a.d ? {...a,inbound:j.plan||j.signal?a.inbound:true} : ({...a,inbound:j.plan||j.signal?a.inbound:true,d:[a.dx,a.dz],O:[a.ox,a.oz],ang:Math.atan2(a.dz,a.dx),
      spec:{trim:a.trim ?? a.setback,zebra:a.zebra,stop:a.stop}}))
  })));
  const p = {}, q = {}, exitArm = new Map();
  class Pedestrians extends Map { add(v) { this.set(v, null); return this; } }
  const state = new Map(), queues = new Map(), tails = new Map(), loads = new Map();
  const laneTails = new Map(), laneFronts = new Map(), occupancy = new Map(), pending = new Map(), starts = new Map();
  const reserved = new Map();
  const lanes = (e,dir) => Math.max(1,Math.min(6,(dir ? e.traffic?.backward : e.traffic?.forward) ||
    (e.oneway ? e.traffic?.lanes : (dir ? Math.floor((e.traffic?.lanes||2)/2) : Math.ceil((e.traffic?.lanes||2)/2))) || 1));
  const laneOf = (a,e,dir) => {
    const current=graph.edges[a.e],count=lanes(current,a.dir),width=(current.oneway?2*current.hw:current.hw)/count;
    const physical=a.latCur==null?(a.lane??(a.type==='bike'?count-1:Math.floor((a.lat01??.5)*count))):Math.max(0,Math.min(count-1,Math.floor((a.latCur-(current.oneway?-current.hw:0))/width)));
    return Math.min(lanes(e,dir)-1,e===graph.edges[a.next?.e]&&a.next?.dir===dir&&a.next.lane!=null?a.next.lane:physical);
  };
  const laneKey = (ref,lane) => ref*8+lane;
  const sameLevel=(e,dir,j)=>!e.ys||Math.abs(e.ys[dir?0:e.ys.length-1]-(j.h??2)-.11)<=1;
  function nearestBox(e,dir,reach=0,external=false) {
    edgePoint(e,dir,e.L,p);edgePoint(e,dir,0,q);let best=null,dist=Infinity;
    for(const j of state.keys()) {
      const d=Math.hypot(p.x-j.x,p.z-j.z);
      if(!sameLevel(e,dir,j)||d>j.rad+reach||d>=dist||external&&Math.hypot(q.x-j.x,q.z-j.z)<=j.rad)continue;
      best=j;dist=d;
    }return best;
  }
  for (const j of junctions) {
    if (j.degenerate || j.nSt < 3) continue;
    state.set(j, { owner: null, owners: new Set(), movements: new Map(), pedestrians: new Pedestrians(), approaching: [], progressAt: null, deadlocks: 0 });
  }
  for (let ei = 0; ei < graph.edges.length; ei++) for (let dir = 0; dir < 2; dir++) {
    const e = graph.edges[ei];
    const endY=e.ys?(dir?e.ys[0]:e.ys[e.ys.length-1]):null;
    const nearest=nearestBox(e,dir,6);
    edgePoint(e, dir, e.L, p);
    let best = null, score = Infinity,walkBest=null,walkScore=Infinity;
    for (const j of state.keys()) {
      if(j!==nearest)continue;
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
    edgePoint(e,dir,0,q);
    if(best&&directionAllowed(e,dir)&&Math.hypot(q.x-best.j.x,q.z-best.j.z)>best.j.rad) controls.set(ei*2+dir,best);
    if(walkBest)walkControls.set(ei*2+dir,walkBest);
  }
  // A bridge/street ending inside the box can stop before the painted point.
  // Keep its incoming arm authority and use a conservative virtual line on it.
  for(let ei=0;ei<graph.edges.length;ei++)for(const dir of [0,1]) {
    const e=graph.edges[ei],key=ei*2+dir;if(!directionAllowed(e,dir))continue;
    const nearest=nearestBox(e,dir,2,true);
    if(controls.has(key)&&(!nearest||controls.get(key).j===nearest))continue;
    edgePoint(e,dir,e.L,p);edgePoint(e,dir,0,q);
    for(const j of state.keys()) {
      if(j!==nearest)continue;
      if(e.ys&&Math.abs(e.ys[dir?0:e.ys.length-1]-(j.h??2)-.11)>1)continue;
      const a=j.arms.filter(a=>a.inbound!==false).sort((a,b)=>(p.tx*a.d[0]+p.tz*a.d[1])-(p.tx*b.d[0]+p.tz*b.d[1]))[0];
      if(a)controls.set(key,{j,stop:Math.max(1,e.L-Math.max(8,j.rad+2-Math.hypot(p.x-j.x,p.z-j.z))),phase:a.ph??0,plan:j.plan,jx:j.x,jz:j.z,a});
    }
  }
  // RoadNet omits some minor graph intersections from its painted junction set.
  // They still need admission rights: geometric following alone can make two
  // crossing fronts stop nose to side forever. These are virtual yield lines.
  for(const node of graph.nodes||[]) {
    const outgoing=node.out.filter(r=>directionAllowed(graph.edges[r>>1],r&1)),incoming=node.out.filter(r=>directionAllowed(graph.edges[r>>1],(r&1)^1));
    if(!(node.out.length>=3||incoming.length>=2&&outgoing.length===1)||[...state.keys()].some(j=>Math.hypot(node.x-j.x,node.z-j.z)<=j.rad+2))continue;
    const arms=node.out.map(ref=>{const e=graph.edges[ref>>1];edgePoint(e,ref&1,0,p);return {c:e.c,d:[p.tx,p.tz],O:[node.x,node.z],hw:e.hw,spec:{trim:Math.max(3,e.hw),zebra:false},ref};});
    const j={x:node.x,z:node.z,h:node.y-.11,rad:Math.max(8,...arms.map(a=>a.hw+3)),nSt:arms.length,signal:false,arms,merge:incoming.length>=2&&outgoing.length===1};
    state.set(j,{owner:null,owners:new Set(),movements:new Map(),pedestrians:new Pedestrians(),approaching:[],progressAt:null,deadlocks:0});
    for(const a of arms){const key=a.ref^1,e=graph.edges[key>>1];if(!controls.has(key)&&directionAllowed(e,key&1)&&e.L>15)controls.set(key,{j,stop:Math.max(1,e.L-j.rad-2),phase:0,jx:j.x,jz:j.z,a});}
  }
  for(let ei=0;ei<graph.edges.length;ei++)for(const dir of [0,1]) {
    const e=graph.edges[ei],key=ei*2+dir;
    if(!directionAllowed(e,dir))continue;
    const j=nearestBox(e,dir,2,true);if(!j||controls.get(key)?.j===j)continue;
    edgePoint(e,dir,e.L,p);
    let a=null,score=Infinity;for(const arm of j.arms)if(arm.inbound!==false){const dot=p.tx*arm.d[0]+p.tz*arm.d[1];if(dot<score){score=dot;a=arm;}}
    if(a)controls.set(key,{j,stop:Math.max(.1,e.L-Math.max(8,j.rad+2-Math.hypot(p.x-j.x,p.z-j.z))),phase:a.ph??0,plan:j.plan,jx:j.x,jz:j.z,a});
  }
  for(let ei=0;ei<graph.edges.length;ei++)for(const dir of [0,1]) {
    const e=graph.edges[ei];edgePoint(e,dir,0,p);
    let best=Infinity;
    for(const j of state.keys()) {
      if(e.ys&&Math.abs(e.ys[dir?e.ys.length-1:0]-(j.h??2)-.11)>1)continue;
      const d=Math.hypot(p.x-j.x,p.z-j.z);if(d>j.rad+2||d>=best)continue;
      starts.set(ei*2+dir,j);best=d;
      for(const a of j.arms)if(p.tx*a.d[0]+p.tz*a.d[1]>.85){exitArm.set(ei*2+dir,a);break;}
    }
  }
  // Metered storage, including cars still crossing upstream. Reservations persist
  // until the body is actually on the exit, independently of whole-box ownership.
  function release(a,j=a.movement?.junction) {
    const m=pending.get(a);
    if(m&&(!j||m.junction===j))for(const slot of m.slots) {
      const key=laneKey(slot.ref,slot.lane);reserved.set(key,Math.max(0,(reserved.get(key)||0)-m.body));
    }
    if(m&&(!j||m.junction===j))pending.delete(a);
    const st=state.get(j),motion=st?.movements.get(a);
    if(st){st.owners.delete(a);st.movements.delete(a);if(st.owner===a)st.owner=null;}
    if(motion&&a.movement===motion)a.boxRoute=null;
    if(motion)motion.active=false;
  }
  function exitRoom(a,next=a.next,depth=0,seen=null) {
    if(!next || next.blocked)return {ok:false,free:0,need:Infinity};
    const e=graph.edges[next.e],ref=next.e*2+next.dir;
    if(!e)return {ok:false,free:0,need:Infinity};
    const lane=next.lane??laneOf(a,e,next.dir),key=laneKey(ref,lane),tail=laneTails.get(key);
    const body=2*vehicleHalfLength(a)+1.5;
    const need=Math.min(10,(a.rb||6)+(a.type==='car'?3:2),.8*e.L)+body;
    const own=pending.get(a),ownBody=own?.slots.some(s=>s.ref===ref&&s.lane===lane)?own.body:0;
    let free=(tail&&tail!==a?tail.s-vehicleHalfLength(tail):e.L)-(reserved.get(key)||0)+ownBody;
    const n=lanes(e,next.dir),width=(e.oneway?2*e.hw:e.hw)/n,left=(e.oneway?-e.hw:0)+lane*width;
    const current=graph.edges[a.e],cn=lanes(current,a.dir),cw=(current.oneway?2*current.hw:current.hw)/cn,cl=(current.oneway?-current.hw:0)+laneOf(a,current,a.dir)*cw;
    const half=a.type==='car'?1.05:.5,lat=Math.max(left+half+.15,Math.min(left+width-half-.15,left+((a.latCur??(cl+cw/2))-cl)/cw*width));
    const slots=[{ref,lane}],j=starts.get(ref),far=graph.nodes?.[next.dir?e.a:e.b];
    const internal=j&&far&&Math.hypot(far.x-j.x,far.z-j.z)<j.rad;
    // A short exit is transit, and reserves storage on its continuation as well.
    if((internal||e.L<2*body)&&far&&depth<6) {
      if(tail&&tail!==a&&(tail.stationary||0)>1)return {ok:false,free,need,tail,lane,slots};
      const visited=seen||new Set();visited.add(ref);let best=null;
      for(const r of far.out) {
        if((r>>1)===next.e||visited.has(r)||!directionAllowed(graph.edges[r>>1],r&1))continue;
        const ee=graph.edges[r>>1];edgePoint(e,next.dir,e.L,p);edgePoint(ee,r&1,0,q);
        const cos=p.tx*q.tx+p.tz*q.tz,turn=p.tx*q.tz-p.tz*q.tx;
        if(cos<-.8||!turnAllowed(e,next.dir,lane,cos>.7?'through':turn>0?'right':'left'))continue;
        const room=exitRoom(a,{e:r>>1,dir:r&1,lane:Math.min(lane,lanes(graph.edges[r>>1],r&1)-1)},depth+1,new Set(visited));
        if(room.ok&&(!best||room.free>best.free))best=room;
      }
      return {ok:free>=Math.min(e.L-1,body)&&!!best,free,need:Math.min(e.L-1,body),tail,lane,lat,slots:best?slots.concat(best.slots):slots};
    }
    return {ok:free>=need,free,need,tail,lane,lat,slots};
  }
  function reserve(a,room) {
    if(pending.has(a))return;
    const body=2*vehicleHalfLength(a)+1.5;
    pending.set(a,{junction:a.movement?.junction,next:a.next.e*2+a.next.dir,lane:room.lane,slots:room.slots,body});
    a.boxRoute=room.slots.map(s=>s.ref);
    for(const slot of room.slots){const key=laneKey(slot.ref,slot.lane);reserved.set(key,(reserved.get(key)||0)+body);}
  }
  function spawnAllowed(a) {
    const e=graph.edges[a.e],ref=a.e*2+a.dir,start=starts.get(ref),c=controls.get(ref),half=vehicleHalfLength(a);
    if(start&&a.s<Math.max(start.rad,8)+half+2)return false;
    if(c&&a.s>c.stop-2*half-4)return false;
    const lane=laneOf(a,e,a.dir),key=laneKey(ref,lane),usable=Math.max(0,(c?c.stop-4:e.L)- (start?Math.max(start.rad,8)+2:0));
    if((occupancy.get(key)||0)+2*half+1.5>usable)return false;
    if((reserved.get(key)||0)>0&&a.s<Math.min(10,(a.rb||6)+3,.8*e.L)+(reserved.get(key)||0)+2*half+2)return false;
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
    const approach=a.e*2+a.dir,next=a.next ? a.next.e*2+a.next.dir : -1;
    let m=a.controlMovement;
    if(!m||m.approach!==approach||m.next!==next)m=a.controlMovement={approach,next,e:a.e,dir:a.dir,nextE:a.next?.e,nextDir:a.next?.dir,
      straight:(a.next?.cos??0)>.7,rank:(a.next?.cos??0)>.7||(a.next?.turn??0)>0?1:2};
    m.entryLat=a.latCur;
    if(a.next&&!a.next.blocked){const e=graph.edges[a.next.e],lane=a.next.lane??laneOf(a,e,a.next.dir),n=lanes(e,a.next.dir);m.slot??={};m.slot.lane=lane;m.slot.lat=a.next.lat??((e.oneway?-e.hw:0)+(lane+.5)*(e.oneway?2*e.hw:e.hw)/n+(a.next.offset||0));}
    return m;
  }
  const conflicts=createMovementConflicts(graph,controls);
  function movementConflict(a,b) {
    if(a&&b&&(a.next<0||b.next<0))return a.approach!==b.approach;
    if(a&&b&&a.approach===b.approach) {
      if(!a.slot||!b.slot||a.entryLat==null||b.entryLat==null)return false;
      const entry=a.entryLat-b.entryLat;
      return Math.abs(entry)>.3&&(entry*(a.slot.lat-b.slot.lat)<0||a.next===b.next&&Math.abs(a.slot.lat-b.slot.lat)<1.3);
    }
    return !!conflicts.conflict(a,b);
  }
  function conflictHit(a,b) {
    return a?.approach===b.approach?(movementConflict(a,b)?{pA:Infinity,pB:Infinity}:null):conflicts.conflict(a,b);
  }
  function conflictTable(j) { return j._conflicts || (j._conflicts={has:movementConflict}); }
  function limit(a, seconds = trafficNow()) {
    if(a.type==='walk') return Infinity;
    const c=controls.get(a.e*2+a.dir); if(!c) {a.stopAt=Infinity;return Infinity;}
    const front=vehicleHalfLength(a)+.2, distance=c.stop-front-.5-a.s;
    // A vehicle committed past the line clears the junction even if the phase changes.
    if(a.controlPassed===c||a.movement?.active&&a.movement.junction===c.j&&a.e!==a.movement.e) {a.stopAt=Infinity;return Infinity;}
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
    for(const owner of s.owners){
      if(owner===a)continue;const om=s.movements.get(owner),hit=om&&conflictHit(om,candidate);
      const oc=om&&controls.get(om.approach),pos=oc?(owner.e===om.e?owner.s-oc.stop:(om.travel||graph.edges[om.e].L-oc.stop)+owner.s):0;
      if(hit&&pos<hit.pA+vehicleHalfLength(owner)+1&&Math.hypot(owner.x-c.j.x,owner.z-c.j.z)<c.j.rad+8){blocked=true;a.holdReason='conflict';break;}
    }
    if(s.forced&&(s.forced.kill||!exitRoom(s.forced).ok||signalPhase(controls.get(s.forced.e*2+s.forced.dir),seconds).vehicle!==2))s.forced=null;
    if(!blocked&&s.forced&&s.forced!==a&&movementConflict(candidate,movementOf(s.forced,c))){blocked=true;a.holdReason='forcedGap';}
    if(!blocked&&c.j.signal&&candidate.rank===2&&s.forced!==a) {
      const incoming=s.approaching.some(b=>{
        if(b===a||b.controlPassed||b.e===a.e&&b.dir===a.dir||b!==queues.get(b.e*2+b.dir))return false;
        const bc=controls.get(b.e*2+b.dir);if(!bc||bc.j!==c.j||signalPhase(bc,seconds).vehicle!==2)return false;
        return bc.stop-b.s<Math.max(8,b.v*4)&& (b.v>.5||bc.stop-b.s<3&&!b.signalWaiting)&&movementOf(b,bc).rank===1&&movementConflict(candidate,movementOf(b,bc));
      });
      if(incoming){a.permWait=(a.permWait||0)+Math.max(0,Math.min(.25,seconds-(a.permAt??seconds)));a.permAt=seconds;
        if(a.permWait>=12&&exitRoom(a).ok)s.forced=a;else {blocked=true;a.holdReason='yield';}}
    }
    if(phase.vehicle!==2){a.permWait=0;a.permAt=seconds;}
    const outgoing=exitArm.get(candidate.next);
    for(const arm of s.pedestrians.values())if(!arm||arm===c.a||arm===outgoing){blocked=true;a.holdReason='ped';break;}
    if(a.next?.blocked) { blocked=true; a.holdReason='noExit'; }
    // Keep the box clear: do not reserve a movement whose exit lane is full.
    if(a.next && !s.owners.has(a)) {
      if(!exitRoom(a).ok){blocked=true;a.holdReason='exitFull';if(s.forced===a)s.forced=null;}
    }
    let yieldBlocked=false;
    if(!c.j.signal && !s.owners.has(a)) {
      yieldBlocked=!!s.elected&&!s.elected.has(a);

    }
    // Signalized junctions never serialize both greens through the old 40 s starvation override.
    if(yieldBlocked){blocked=true;if(!a.holdReason)a.holdReason='unsigYield';}
    if((a.grantYieldUntil||0)>seconds){blocked=true;a.holdReason='unsigYield';}
    if(distance<2 && !blocked && (a.lim ?? Infinity)>.1) {
      // One conflicting movement at a time, released by position, never by a ghost timer.
      s.owner=a;
      if(!s.owners.has(a)) {
        const room=a.next&&exitRoom(a);if(room){a.next.lane=room.lane;a.next.lat=room.lat;}
        a.movement={...candidate,active:true,junction:c.j,lastRef:a.e*2+a.dir,travel:0};
        s.owners.add(a);s.movements.set(a,a.movement);
        if(room)reserve(a,room);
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
  function breakRings(agents,seconds) {
    const waiting=agents.filter(a=>!a.kill&&a.type!=='walk'&&(a.stationary||0)>15),links=new Map();
    for(const a of waiting) {
      const blockers=[],c=controls.get(a.e*2+a.dir),s=c&&state.get(c.j);
      if(a.leader&&!a.leader.kill)blockers.push(a.leader);
      if(s)for(const owner of s.owners)if(owner!==a&&movementConflict(s.movements.get(owner),movementOf(a,c)))blockers.push(owner);
      if(a.holdReason==='exitFull'){const tail=exitRoom(a).tail;if(tail)blockers.push(tail);}
      links.set(a,blockers);
    }
    const done=new Set(),active=new Set(),path=[];let visited=0;
    function visit(a) {
      if(visited++>4096||done.has(a)||!links.has(a))return;
      if(active.has(a)) {
        const cycle=path.slice(path.indexOf(a));
        for(const member of cycle) {
          const e=graph.edges[member.e],c=controls.get(member.e*2+member.dir);
          if(member.controlPassed||e.L-member.s<=(member.rb||6)+2)continue;
          const node=graph.nodes?.[member.dir?e.a:e.b];
          for(const ref of node?.out||[]) {
            if((ref>>1)===member.e||ref===member.next?.e*2+member.next?.dir||!directionAllowed(graph.edges[ref>>1],ref&1))continue;
            if(exitRoom(member,{e:ref>>1,dir:ref&1}).ok){member.replanRequest=true;member.ringActionAt=seconds;return;}
          }
        }
        const owners=cycle.filter(member=>member.movement?.active&&!member.controlPassed&&graph.edges[member.e].L-member.s>(member.rb||6)+2);
        owners.sort((a,b)=>(a.stationary||0)-(b.stationary||0)||(b.audioId||0)-(a.audioId||0));
        if(owners.length){release(owners[0]);owners[0].ringActionAt=seconds;owners[0].grantYieldUntil=seconds+1;}
        return;
      }
      active.add(a);path.push(a);for(const b of links.get(a))visit(b);path.pop();active.delete(a);done.add(a);
    }
    for(const a of waiting)visit(a);
    // Full-exit owners can re-route before their line, even in a wait chain
    // ending outside the bubble where no complete cycle can be observed.
    for(const a of waiting)if(!a.controlPassed&&graph.edges[a.e].L-a.s>(a.rb||6)+2&&
      (a.holdReason==='exitFull'||a.holdReason==='noExit')&&(a.stationary||0)>20)a.replanRequest=true;
  }
  function prepare(agents, seconds = trafficNow()) {
    queues.clear();tails.clear();loads.clear();laneTails.clear();laneFronts.clear();occupancy.clear();
    for(const [a,m] of pending) {
      if(a.kill){release(a);continue;}
      const ref=a.e*2+a.dir;
      // Remove each reservation only when the body is accounted for by laneTails.
      for(let i=m.slots.length-1;i>=0;i--)if(m.slots[i].ref===ref){const slot=m.slots[i],key=laneKey(slot.ref,slot.lane);reserved.set(key,Math.max(0,(reserved.get(key)||0)-m.body));m.slots.splice(i,1);}
      if(!m.slots.length)pending.delete(a);
    }
    for(const [j,s] of state)for(const owner of s.owners) {
      const m=s.movements.get(owner),ref=owner.e*2+owner.dir;
      if(m&&ref!==m.lastRef){m.travel=(m.travel||0)+(m.lastRef===m.approach?graph.edges[m.e].L-(controls.get(m.approach)?.stop||0):graph.edges[m.lastRef>>1]?.L||0);m.lastRef=ref;}
      const far=owner.e!==m?.e&&Math.hypot(owner.x-j.x,owner.z-j.z)>j.rad+vehicleHalfLength(owner);
      const approach=controls.get(owner.e*2+owner.dir),preLine=owner.e===m?.e&&owner.controlPassed!==approach;
      if(owner.kill||far||preLine&&owner.v<.1)release(owner,j);
    }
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
      if(c && c.stop-a.s>0 && c.stop-a.s<20){a.arrivalAt??=seconds;state.get(c.j).approaching.push(a);}
    }
    // One age-ordered election per junction per prepare tick. Independent
    // movements share a grant; a blocked oldest cannot hold the whole box.
    for(const [j,s] of state)if(!j.signal) {
      const ready=[];
      for(const a of s.approaching) {
        if(a.kill||a.controlPassed||s.owners.has(a)||laneFronts.get(laneKey(a.e*2+a.dir,laneOf(a,graph.edges[a.e],a.dir)))!==a||a.next?.blocked||a.frozenAt!=null||(a.lim??0)<=.1||a.next&&!exitRoom(a).ok)continue;
        const m=movementOf(a,controls.get(a.e*2+a.dir));let held=false;
        for(const o of s.owners){if(o!==a&&movementConflict(s.movements.get(o),m)){held=true;break;}}
        if(!held)ready.push(a);
      }
      ready.sort((a,b)=>(b.stationary||0)-(a.stationary||0)||(a.arrivalAt??seconds)-(b.arrivalAt??seconds)||(a.audioId||0)-(b.audioId||0));
      s.elected=new Set();const selected=[];
      for(const a of ready){const m=movementOf(a,controls.get(a.e*2+a.dir));if(selected.every(b=>!movementConflict(m,movementOf(b,controls.get(b.e*2+b.dir))))){s.elected.add(a);selected.push(a);}}
    }
    if(seconds-breakerAt>=1||seconds<breakerAt){breakerAt=seconds;breakRings(agents,seconds);}
  }

  function ownersTowards(c,arm) {
    const s=state.get(c.j);
    for(const a of s.owners){const m=s.movements.get(a);if(m&&exitArm.get(m.next)===arm&&(a.e===m.e||a.s<(arm.spec?.trim??arm.trim??8)+5))return true;}return false;
  }
  function uncontrolledApproaches(){
    const bad=[];
    for(let ei=0;ei<graph.edges.length;ei++)for(const dir of [0,1]) {
      const e=graph.edges[ei];if(!directionAllowed(e,dir))continue;
      const nearest=nearestBox(e,dir,2,true),c=controls.get(ei*2+dir);
      if(nearest&&c?.j!==nearest)bad.push({ei,dir,j:nearest,wrongBox:!!c});
    }return bad;
  }

  const isInternal=a=>{const e=graph.edges[a.e],j=starts.get(a.e*2+a.dir),far=graph.nodes?.[a.dir?e.a:e.b];return !!(j&&far&&Math.hypot(far.x-j.x,far.z-j.z)<j.rad);};
  return { controls, walkControls, limit, state, safeToCross, prepare, loads, queues, tails, exitArm, uncontrolledApproaches, conflictTable, movementConflict, exitRoom, spawnAllowed, walkerSpawnAllowed, noteSpawn, pending, reserved, release, breakRings, isInternal, ownersTowards };
}
