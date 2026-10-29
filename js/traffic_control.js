import { edgePoint } from './roadgraph.js';
import { signalPhase, signalState, mustStop, trafficNow, yieldsTo, vehicleHalfLength, directionAllowed, turnAllowed } from './traffic_rules.js';
import { createMovementConflicts } from './traffic_movements.js';
import { compoundBoxes, insideBox, boxDistance } from './traffic_boxes.js';
import {createTrafficRoutes} from './traffic_routes.js';

// Index once at boot. Runtime is O(1) per approach, independent of the city size.
export function createJunctionControl(graph, roadNet = {}) {
  const controls = new Map(), walkControls = new Map(), junctions = compoundBoxes(roadNet.junctions || []).map(j=>({
    ...j, nSt:j.nSt ?? j.arms.filter(a=>['p','s','t','r'].includes(a.c)).length,
    arms:j.arms.map(a=>a.d ? a : ({...a,source:j.members.find(m=>m.arms.includes(a)),d:[a.dx,a.dz],O:[a.ox,a.oz],ang:Math.atan2(a.dz,a.dx),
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
  const reserved=new Map(),pendingByLane=new Map(),internalRefs=new Map();
  const body=a=>2*vehicleHalfLength(a)+1.5;
  function reserve(a,m){
    releasePending(a);pending.set(a,m);
    for(const slot of m.slots||[m]){const k=laneKey(slot.next,slot.lane);
      if(!pendingByLane.has(k))pendingByLane.set(k,new Set());pendingByLane.get(k).add(a);
      reserved.set(k,(reserved.get(k)||0)+body(a));
    }
  }
  function releasePending(a){const m=pending.get(a);if(!m)return;
    for(const slot of m.slots||[m]){const k=laneKey(slot.next,slot.lane);
      reserved.set(k,Math.max(0,(reserved.get(k)||0)-body(a)));pendingByLane.get(k)?.delete(a);
    }pending.delete(a);
  }
  function nearestBox(e,dir){
    edgePoint(e,dir,e.L,p);edgePoint(e,dir,0,q);let best=null,score=Infinity;
    for(const j of state.keys()){
      if(e.ys&&Math.abs(e.ys[dir?0:e.ys.length-1]-(j.h??2)-.11)>1)continue;
      const d=boxDistance(j,p.x,p.z);
      if(!insideBox(j,p.x,p.z,2)||boxDistance(j,q.x,q.z)<=d||insideBox(j,q.x,q.z))continue;
      if(d<score){best=j;score=d;}
    }return best;
  }
  function internal(ref){if(internalRefs.has(ref))return internalRefs.get(ref);const e=graph.edges[ref>>1];edgePoint(e,ref&1,0,p);edgePoint(e,ref&1,e.L,q);
    for(const j of state.keys())if(insideBox(j,p.x,p.z,2)&&insideBox(j,q.x,q.z,2)){internalRefs.set(ref,j);return j;}internalRefs.set(ref,null);return null;
  }
  for (const j of junctions) {
    if (j.degenerate || j.nSt < 3) continue;
    state.set(j, { owner: null, owners: new Set(), movements: new Map(), pedestrians: new Pedestrians(), approaching: [], progressAt: null, deadlocks: 0 });
  }
  // A short edge immediately before a box cannot hold a body and a stop line.
  // Absorb that connector and place the single line on its upstream approach.
  for(let pass=0;pass<4;pass++)for(const j of state.keys())if(j.signal)for(const e of graph.edges){
    if(e.L>=14)continue;const na=graph.nodes?.[e.a],nb=graph.nodes?.[e.b];if(!na||!nb)continue;
    if(Math.abs((na.y??2.11)-(j.h??2)-.11)>1)continue;
    const ia=insideBox(j,na.x,na.z,2),ib=insideBox(j,nb.x,nb.z,2);if(ia===ib)continue;
    const n=ia?nb:na;if(!j.members)j.members=[{...j}];
    j.members.push({x:n.x,z:n.z,rad:2,h:j.h,signal:false,plan:j.plan,arms:[]});
    j.rad=Math.max(j.rad,Math.hypot(n.x-j.x,n.z-j.z)+2);
  }
  for (let ei = 0; ei < graph.edges.length; ei++) for (let dir = 0; dir < 2; dir++) {
    const e = graph.edges[ei];
    const endY=e.ys?(dir?e.ys[0]:e.ys[e.ys.length-1]):null;
    edgePoint(e, dir, e.L, p);
    const nearest=nearestBox(e,dir);edgePoint(e,dir,e.L,p);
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
        const candidate={j,stop,phase:a.ph ?? (Math.abs(a.d[0])>=Math.abs(a.d[1])?0:1),plan:j.plan,jx:j.members?.find(m=>m.signal)?.x??a.source?.x??j.x,jz:j.members?.find(m=>m.signal)?.z??a.source?.z??j.z,a};
        if(d<walkScore){walkScore=d;walkBest=candidate;}
        if(a.inbound!==false&&(!nearest||j===nearest)&&d<score){score=d;best=candidate;}
      }
    }
    if(best&&directionAllowed(e,dir)) controls.set(ei*2+dir,best);
    if(walkBest)walkControls.set(ei*2+dir,walkBest);
  }
  // Real approaches use their nearest box; internal connectors have no second line.
  function fillCoverage(){
    for(let ei=0;ei<graph.edges.length;ei++)for(let dir=0;dir<2;dir++){
      const e=graph.edges[ei],key=ei*2+dir;if(!directionAllowed(e,dir))continue;
      if(internal(key)){controls.delete(key);continue;}
      const j=nearestBox(e,dir);if(!j)continue;
      const current=controls.get(key);if(current?.j===j)continue;
      edgePoint(e,dir,e.L,p);const d=boxDistance(j,p.x,p.z);
      let a=null,cos=Infinity;for(const arm of j.arms)if(arm.inbound!==false){const v=p.tx*arm.d[0]+p.tz*arm.d[1];if(v<cos){a=arm;cos=v;}}
      if(a)controls.set(key,{j,stop:Math.max(.5,e.L-Math.max(8,j.rad+2-d)),phase:a.ph??0,plan:j.plan,jx:j.members?.find(m=>m.signal)?.x??a.source?.x??j.x,jz:j.members?.find(m=>m.signal)?.z??a.source?.z??j.z,a});
    }
  }
  fillCoverage();
  // RoadNet omits some minor graph intersections from its painted junction set.
  // They still need admission rights: geometric following alone can make two
  // crossing fronts stop nose to side forever. These are virtual yield lines.
  for(const node of graph.nodes||[]) {
    const outgoing=node.out.filter(r=>directionAllowed(graph.edges[r>>1],r&1)),incoming=node.out.filter(r=>directionAllowed(graph.edges[r>>1],(r&1)^1));
    if((outgoing.length<3&&!(incoming.length>=2&&outgoing.length===1))||[...state.keys()].some(j=>insideBox(j,node.x,node.z,2)))continue;
    const arms=node.out.map(ref=>{const e=graph.edges[ref>>1];edgePoint(e,ref&1,0,p);return {c:e.c,d:[p.tx,p.tz],O:[node.x,node.z],hw:e.hw,spec:{trim:Math.max(3,e.hw),zebra:false},ref};});
    const j={x:node.x,z:node.z,rad:Math.max(8,...arms.map(a=>a.hw+3)),nSt:arms.length,signal:false,merge:incoming.length>=2&&outgoing.length===1,arms};
    state.set(j,{owner:null,owners:new Set(),movements:new Map(),pedestrians:new Pedestrians(),approaching:[],progressAt:null,deadlocks:0});
    for(const a of arms){const key=a.ref^1,e=graph.edges[key>>1];if(!controls.has(key)&&directionAllowed(e,key&1)&&e.L>15)controls.set(key,{j,stop:Math.max(1,e.L-j.rad-2),phase:0,jx:j.x,jz:j.z,a});}
  }
  // Closely spaced virtual yield nodes need the same compound admission as
  // painted junctions. Otherwise a body can pass a line at s<1 on a tiny
  // connector and acquire a second, incompatible grant inside the first box.
  const yieldGroups=compoundBoxes([...state.keys()].filter(j=>!j.signal),{includeUnsignalised:true}),yieldMap=new Map();
  for(const j of yieldGroups){for(const part of j.members)yieldMap.set(part,j);j.members=j.members.flatMap(part=>part.members||[part]);}
  for(const j of [...state.keys()])if(!j.signal)state.delete(j);
  for(const j of yieldGroups)state.set(j,{owner:null,owners:new Set(),movements:new Map(),pedestrians:new Pedestrians(),approaching:[],progressAt:null,deadlocks:0});
  for(const map of [controls,walkControls])for(const c of map.values())if(yieldMap.has(c.j))c.j=yieldMap.get(c.j);
  internalRefs.clear();fillCoverage();
  for(let ei=0;ei<graph.edges.length;ei++)for(const dir of [0,1]) {
    const e=graph.edges[ei];edgePoint(e,dir,0,p);
    let best=Infinity;
    for(const j of state.keys()) {
      const d=boxDistance(j,p.x,p.z);if(!insideBox(j,p.x,p.z,2)||d>=best)continue;
      starts.set(ei*2+dir,j);best=d;
      for(const a of j.arms)if(p.tx*a.d[0]+p.tz*a.d[1]>.85){exitArm.set(ei*2+dir,a);break;}
    }
  }
  const routes=createTrafficRoutes(graph,controls);
  function slotFree(a,ref,lane){
    const tail=laneTails.get(laneKey(ref,lane)),own=pendingByLane.get(laneKey(ref,lane))?.has(a);
    return {tail,free:(tail&&tail!==a?tail.s-vehicleHalfLength(tail):graph.edges[ref>>1].L)-
      (reserved.get(laneKey(ref,lane))||0)+(own?body(a):0)};
  }
  function routeSlots(a,route,firstLane){
    let lane=firstLane;return route.refs.map(next=>{lane=Math.min(lane,lanes(graph.edges[next>>1],next&1)-1);return {next,lane};});
  }
  function commitRoute(a,next=a.next,force=false){
    if(!next||next.blocked)return null;
    const approach=a.e*2+a.dir,c=controls.get(approach);if(!c)return next.route||null;
    if(!force&&next.route?.approach===approach){
      const lane=laneOf(a,graph.edges[next.e],next.dir),slots=routeSlots(a,next.route,lane);
      const valid=slots.every((s,i)=>{const ee=graph.edges[s.next>>1],r=slotFree(a,s.next,s.lane),need=i===slots.length-1?Math.min(10,(a.rb||6)+(a.type==='car'?3:2),.8*ee.L)+body(a):Math.min(ee.L-1,body(a));return r.free>=need;});
      if(valid)return next.route;
    }
    const ref=next.e*2+next.dir,firstLane=laneOf(a,graph.edges[next.e],next.dir);
    let best=null,score=-Infinity;const candidates=routes.get(approach,ref);
    for(const route of candidates){
      if(!route.lanes[firstLane])continue;
      const slots=routeSlots(a,route,firstLane),last=slots[slots.length-1];
      let roomScore=Infinity;for(let i=0;i<slots.length;i++){const slot=slots[i],ee=graph.edges[slot.next>>1],rr=slotFree(a,slot.next,slot.lane),need=i===slots.length-1?Math.min(10,(a.rb||6)+(a.type==='car'?3:2),.8*ee.L)+body(a):Math.min(ee.L-1,body(a));roomScore=Math.min(roomScore,rr.free-need);}
      let value=Math.log(Math.max(.001,route.weight));
      if(roomScore>=0)value+=1000;else value+=Math.max(-50,roomScore);
      if(force&&route===next.route)value-=100;
      if(a.goalX!=null){const ee=graph.edges[last.next>>1],far=graph.nodes?.[last.next&1?ee.a:ee.b];if(far)value-=Math.hypot(far.x-a.goalX,far.z-a.goalZ)/80;}
      if(value>score){score=value;best=route;}
    }
    if(!candidates.length)return undefined;
    if(!best)return null;
    const previous=next.route;next.route=best;
    if(best!==previous){
      const slots=routeSlots(a,best,firstLane);let before=ref,current=next;
      for(let i=1;i<slots.length;i++){
        const slot=slots[i],t=routes.turn(before,slot.next);
        current.after={e:slot.next>>1,dir:slot.next&1,cos:t.cos,turn:t.turn,side:0,lane:slot.lane};
        current=current.after;before=slot.next;
      }
      current.after=null;
    }
    return best;
  }
  // Metered storage, including cars still crossing upstream. Reservations persist
  // until the body is actually on the exit, independently of whole-box ownership.
  function exitRoom(a,next=a.next) {
    if(!next || next.blocked)return {ok:false,free:0,need:Infinity};
    const e=graph.edges[next.e],ref=next.e*2+next.dir;
    if(!e)return {ok:false,free:0,need:Infinity};
    const route=commitRoute(a,next),c=controls.get(a.e*2+a.dir);
    if(c&&route===null)return {ok:false,free:0,need:Infinity};
    const lane=laneOf(a,e,next.dir),tail=laneTails.get(laneKey(ref,lane));
    const release=Math.min(10,(a.rb||6)+(a.type==='car'?3:2),.8*e.L);
    const need=release+2*vehicleHalfLength(a)+1.5;
    let free=tail&&tail!==a ? tail.s-vehicleHalfLength(tail) : e.L;
    const own=pending.get(a);
    free-=(reserved.get(laneKey(ref,lane))||0)-(own?.next===ref&&own.lane===lane?body(a):0);
    // Internal connectors are transit, never storage. Require a free continuation.
    const j=starts.get(ref),far=graph.nodes?.[next.dir?e.a:e.b];
    const internal=j&&far&&insideBox(j,far.x,far.z);
    if(route?.refs.length>1){
      const slots=routeSlots(a,route,lane);let result=null;
      for(let i=0;i<slots.length;i++){
        const slot=slots[i],ee=graph.edges[slot.next>>1],room=slotFree(a,slot.next,slot.lane),last=i===slots.length-1;
        const required=last?Math.min(10,(a.rb||6)+(a.type==='car'?3:2),.8*ee.L)+body(a):Math.min(ee.L-1,body(a));
        if(room.free<required)return {ok:false,free:room.free,need:required,tail:room.tail};
        result={ok:true,free:room.free,need:required,tail:room.tail};
      }
      return result;
    }
    if(e.L<2*body(a)) {
      if(tail&&tail!==a&&(tail.stationary||0)>1)return {ok:false,free,need,tail};
      const outs=(far?.out||[]).filter(r=>(r>>1)!==next.e&&directionAllowed(graph.edges[r>>1],r&1));
      const downstream=outs.some(r=>{const ee=graph.edges[r>>1],ln=Math.min(lane,lanes(ee,r&1)-1),tt=laneTails.get(laneKey(r,ln));return ee.L>=need&&(tt?tt.s-vehicleHalfLength(tt):ee.L)-(reserved.get(laneKey(r,ln))||0)>=need;});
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
    if((reserved.get(key)||0)>0&&a.s<Math.min(10,(a.rb||6)+3,.8*e.L)+4*half+3.5)return false;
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
  function movementOf(a,c){
    const m=a.controlMovement||(a.controlMovement={});
    const approach=a.e*2+a.dir,next=a.next?a.next.e*2+a.next.dir:-1;
    const route=commitRoute(a);
    if(m.approach!==approach||m.next!==next||m.route!==route||m.entryLat!==a.latCur||m.assignedLane!==a.next?.lane){
      const ee=graph.edges[a.e],en=graph.edges[a.next?.e],entryLane=laneOf(a,ee,a.dir),exitLane=en?laneOf(a,en,a.next.dir):0;
      const width=en?(en.oneway?2*en.hw:en.hw)/lanes(en,a.next.dir):0;
      const entryWidth=(ee.oneway?2*ee.hw:ee.hw)/lanes(ee,a.dir),entryCenter=(ee.oneway?-ee.hw:0)+(entryLane+.5)*entryWidth;
      const left=en?(en.oneway?-en.hw:0)+exitLane*width:0,half=a.type==='car'?1.05:.5;
      const exitLat=en?Math.max(left+half+.15,Math.min(left+width-half-.15,left+.5*width+((a.latCur??entryCenter)-entryCenter)*width/entryWidth)):0;
      Object.assign(m,{route,assignedLane:a.next?.lane,approach,next,e:a.e,dir:a.dir,nextE:a.next?.e,nextDir:a.next?.dir,
        straight:(a.next?.cos??0)>.7,rank:(a.next?.cos??0)>.7||(a.next?.turn??0)>0?1:2,
        halfWidth:a.type==='car'?1:.48,entryLane,exitLane,entryLat:a.latCur,exitLat});
    }return m;
  }
  function release(a,j=a.movement?.junction){const s=state.get(j);let current=true;if(s){s.owners.delete(a);const m=s.movements.get(a);if(m){m.active=false;current=m===a.movement;}s.movements.delete(a);}if(current){releasePending(a);a.grantAt=null;}}
  function releaseOwners(j,s){
    for(const owner of s.owners){const m=s.movements.get(owner),ee=graph.edges[owner.e];
      const approach=controls.get(owner.e*2+owner.dir),uncommitted=approach?.j===j&&owner.controlPassed!==approach;
      const exited=m&&owner.e*2+owner.dir!==m.approach&&!internal(owner.e*2+owner.dir)&&
        owner.s>Math.min(10,(owner.prevRb||6)+3,.8*(ee?.L||0));
      if(owner.kill||exited||(uncommitted&&owner.v<.1))release(owner,j);
    }s.owner=s.owners.values().next().value||null;
  }
  function movementPosition(a,m){
    if(!m)return 0;const ref=a.e*2+a.dir,c=controls.get(m.approach);
    if(m.pathOffset==null)m.pathOffset=-(c?.stop||0);
    const last=m.lastRef??m.approach;if(last!==ref){m.pathOffset+=graph.edges[last>>1]?.L||0;m.lastRef=ref;}
    return m.pathOffset+a.s;
  }
  function elect(j,s,seconds){
    if(j.signal)return;
    s.elected??=new Set();s.elected.clear();if(!s.approaching.length)return;
    const ready=[];
    for(const a of s.approaching){
      if(a.kill||a.controlPassed||s.owners.has(a)||a.next?.blocked||(a.lim??0)<=.1||a.frozenAt!=null&&seconds-a.frozenAt<2)continue;
      // Wide marked lanes may contain independent bike queues. Only an
      // uncommitted front in this actual body corridor precedes this one.
      if(s.approaching.some(b=>b!==a&&!b.controlPassed&&b.e===a.e&&b.dir===a.dir&&
        (b.s>a.s+.001||Math.abs(b.s-a.s)<=.001&&b.audioId<a.audioId)&&
        (a.latCur==null||b.latCur==null||Math.abs(a.latCur-b.latCur)<(a.type==='car'?1:.48)+(b.type==='car'?1:.48)+.3))||a.next&&!exitRoom(a).ok)continue;
      ready.push(a);
    }
    ready.sort((a,b)=>(b.stationary||0)-(a.stationary||0)||(a.arrivedAt??seconds)-(b.arrivedAt??seconds)||a.audioId-b.audioId);
    if(j.merge)ready.sort((a,b)=>Number(a.e*2+a.dir===s.lastMergeApproach)-Number(b.e*2+b.dir===s.lastMergeApproach)||(a.arrivedAt??seconds)-(b.arrivedAt??seconds)||a.audioId-b.audioId);
    // Keep an old, movable front's place while existing owners clear. Removing
    // it from the election because of an owner lets a continuous younger stream
    // renew that conflict forever, even when the old front has an empty exit.
    const selected=[];
    for(const a of ready){const m=movementOf(a,controls.get(a.e*2+a.dir));let held=false;
      for(const b of selected)if(movementConflict(m,movementOf(b,controls.get(b.e*2+b.dir)))){held=true;break;}
      if(held)continue;
      selected.push(a);
      for(const b of s.owners){if(b===a)continue;const bm=s.movements.get(b),hit=conflicts.conflict(bm,m);if(hit&&movementPosition(b,bm)<hit.pA+vehicleHalfLength(b)+1){held=true;break;}}
      if(!held)s.elected.add(a);
    }
  }
  function legalAlternate(a,ref){
    const e=graph.edges[a.e],en=graph.edges[ref>>1];if(!directionAllowed(en,ref&1))return false;
    edgePoint(e,a.dir,e.L,p);edgePoint(en,ref&1,0,q);const cos=p.tx*q.tx+p.tz*q.tz,turn=p.tx*q.tz-p.tz*q.tx,lane=laneOf(a,e,a.dir),n=lanes(e,a.dir);
    return cos>=-.8&&turnAllowed(e,a.dir,lane,cos>.7?'through':turn>0?'right':'left')&&(!(n>1&&cos<.7)||(turn>0?lane===n-1:lane===0));
  }
  function breakRings(agents,seconds=trafficNow()){
    const fronts=new Set();for(const a of laneFronts.values())if(!a.kill&&(a.stationary||0)>15)fronts.add(a);
    for(const s of state.values())for(const a of s.owners)if(!a.kill&&(a.stationary||0)>15)fronts.add(a);
    const waits=new Map();
    for(const a of fronts){const bs=new Set();if(fronts.has(a.leader))bs.add(a.leader);
      const c=controls.get(a.e*2+a.dir),s=c&&state.get(c.j),m=c&&movementOf(a,c);
      if(s)for(const b of s.owners){if(a===b||!fronts.has(b))continue;const bm=s.movements.get(b),hit=conflicts.conflict(bm,m);if(hit&&movementPosition(b,bm)<hit.pA+vehicleHalfLength(b)+1)bs.add(b);}
      if(a.next){const room=exitRoom(a);if(!room.ok&&fronts.has(room.tail))bs.add(room.tail);}
      if(a.holdReason==='leader'&&fronts.has(a.leader))bs.add(a.leader);
      if(a.holdReason==='ped'||a.holdReason==='lateral'||a.holdReason==='slot'||a.holdReason==='yield'){
        const c=controls.get(a.e*2+a.dir),j2=c&&state.get(c.j);
        for(const b of j2?.approaching||[])if(b!==a&&fronts.has(b))bs.add(b);
      }
      if(a.holdReason==='parked'&&fronts.has(a.parkedBy))bs.add(a.parkedBy);
      waits.set(a,bs);
    }
    const mark=new Map(),stack=[],cycles=[];let budget=4096;
    function visit(a){if(--budget<0||stack.length>256)return;mark.set(a,1);stack.push(a);
      for(const b of waits.get(a)||[]){if(mark.get(b)===1)cycles.push(stack.slice(stack.indexOf(b)));else if(!mark.has(b))visit(b);}
      stack.pop();mark.set(a,2);
    }
    for(const a of fronts)if(!mark.has(a))visit(a);
    let actions=0;
    for(const cycle of cycles){let changed=false;
      for(const a of cycle){const e=graph.edges[a.e];if(a.controlPassed||e.L-a.s<=(a.rb||6)+2)continue;
        const node=graph.nodes?.[a.dir?e.a:e.b];
        if(node?.out.some(r=>(r>>1)!==a.e&&r!==((a.next?.e??-1)*2+(a.next?.dir||0))&&legalAlternate(a,r)&&exitRoom(a,{e:r>>1,dir:r&1}).ok)){
          a.replanRequest=true;a.ringActionAt=seconds;changed=true;break;
        }
      }
      if(!changed){const pre=cycle.filter(a=>!a.controlPassed&&graph.edges[a.e].L-a.s>(a.rb||6)+2&&state.get(a.movement?.junction)?.owners.has(a)).sort((a,b)=>(b.grantAt??-Infinity)-(a.grantAt??-Infinity)||(a.stationary||0)-(b.stationary||0)||b.audioId-a.audioId);
        if(pre.length){release(pre[0]);pre[0].ringActionAt=seconds;changed=true;}
      }
      if(changed){actions++;for(const a of cycle){a.ringActionAt=seconds;a.ringNoActionAt=null;}}
      else for(const a of cycle)a.ringNoActionAt??=seconds;
    }
    return {cycles:cycles.length,actions};
  }
  const conflicts=createMovementConflicts(graph,controls,routes);
  function movementConflict(a,b) {
    return !!conflicts.conflict(a,b);
  }
  function conflictTable(j) { return j._conflicts || (j._conflicts={has:movementConflict}); }
  function limit(a, seconds = trafficNow()) {
    if(a.type==='walk') return Infinity;
    const c=controls.get(a.e*2+a.dir); if(!c) {a.stopAt=Infinity;return Infinity;}
    const front=vehicleHalfLength(a)+.2, distance=c.stop-front-.5-a.s;
    if(a.routeLane!=null){
      const e=graph.edges[a.e],width=(e.oneway?2*e.hw:e.hw)/lanes(e,a.dir),left=(e.oneway?-e.hw:0)+a.routeLane*width,half=a.type==='car'?1.05:.5;
      if(a.latCur<left+half+.15||a.latCur>left+width-half-.15){a.holdReason='lateral';a.signalWaiting=true;a.stopDistance=Math.max(0,distance);a.stopAt=c.stop-front-.5;return Math.sqrt(2*3.5*Math.max(0,distance));}
    }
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
    if(!prepared)releaseOwners(c.j,s);
    const candidate=movementOf(a,c);
    // prepare() releases once per tick. Synthetic direct limit callers may also
    // observe an owner that has physically cleared; conflict checks skip it.
    for(const owner of s.owners){
      if(owner===a)continue;const om=s.movements.get(owner),hit=om&&conflicts.conflict(om,candidate);
      const pos=movementPosition(owner,om);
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
    if(a.routeLane!=null){
      const e=graph.edges[a.e],width=(e.oneway?2*e.hw:e.hw)/lanes(e,a.dir),left=(e.oneway?-e.hw:0)+a.routeLane*width,half=a.type==='car'?1.05:.5;
      if(a.latCur<left+half+.15||a.latCur>left+width-half-.15){blocked=true;a.holdReason='lateral';}
    }
    // Keep the box clear: do not reserve a movement whose exit lane is full.
    if(a.next && !s.owners.has(a)) {
      if(!exitRoom(a).ok){blocked=true;a.holdReason='exitFull';if(s.forced===a)s.forced=null;}
    }
    let yieldBlocked=false;
    if(!c.j.signal && !s.owners.has(a)) {
      yieldBlocked=s.elected ? !s.elected.has(a) : false;
    }
    // Signalized junctions never serialize both greens through the old 40 s starvation override.
    if(yieldBlocked){blocked=true;if(!a.holdReason)a.holdReason='unsigYield';}
    if(distance<2 && !blocked && (a.lim ?? Infinity)>.1) {
      // One conflicting movement at a time, released by position, never by a ghost timer.
      s.owner=a;if(c.j.merge)s.lastMergeApproach=candidate.approach;
      if(!s.owners.has(a)) {
        a.movement={...candidate,active:true,junction:c.j,grantAt:seconds,progress:0,lastRef:a.e*2+a.dir};
        a.exitSlot={lane:candidate.exitLane,lat:candidate.exitLat,ref:candidate.next};
        a.grantAt=seconds;
        if(a.next)a.next.lane=candidate.exitLane;
        s.owners.add(a);s.movements.set(a,a.movement);
        const ee=graph.edges[a.next?.e];if(ee){const lane=laneOf(a,ee,a.next.dir),next=a.next.e*2+a.next.dir;
          reserve(a,{next,lane,slots:candidate.route?routeSlots(a,candidate.route,lane):[{next,lane}]});}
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
  let breakerAt=-Infinity,prepared=false;
  function prepare(agents, seconds = trafficNow()) {
    prepared=true;
    queues.clear();tails.clear();loads.clear();laneTails.clear();laneFronts.clear();occupancy.clear();
    for(const [a,m] of pending){
      if(a.kill||a.e*2+a.dir===m.next&&!internal(m.next)||a.next?.blocked)releasePending(a);
      else if(a.e*2+a.dir===m.next&&a.next){
        const next=a.next.e*2+a.next.dir,lane=laneOf(a,graph.edges[a.next.e],a.next.dir);
        reserve(a,{next,lane,slots:m.slots?.slice(1)});
      }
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
      if(c && c.stop-a.s>0 && c.stop-a.s<20){a.arrivedAt??=seconds;state.get(c.j).approaching.push(a);}else a.arrivedAt=null;
    }
    for(const [j,s] of state){releaseOwners(j,s);elect(j,s,seconds);}
    if(seconds-breakerAt>=1||seconds<breakerAt){breakerAt=seconds;breakRings(agents,seconds);}
  }

  function ownersTowards(c,arm) {
    const s=state.get(c.j);
    for(const a of s.owners){const m=s.movements.get(a);if(m&&exitArm.get(m.next)===arm&&(a.e===m.e||a.s<(arm.spec?.trim??arm.trim??8)+5))return true;}return false;
  }
  function uncontrolledApproaches(){
    const bad=[];for(let ei=0;ei<graph.edges.length;ei++)for(let dir=0;dir<2;dir++){
      const e=graph.edges[ei];if(!directionAllowed(e,dir)||internal(ei*2+dir))continue;
      const j=nearestBox(e,dir);if(j&&controls.get(ei*2+dir)?.j!==j)bad.push({ei,dir,j});
    }return bad;
  }

  return { controls, walkControls, limit, state, safeToCross, prepare, loads, queues, tails, exitArm, uncontrolledApproaches, conflictTable, movementConflict, exitRoom, spawnAllowed, walkerSpawnAllowed, noteSpawn, pending, reserved, pendingByLane, release, internal, nearestBox, breakRings, ownersTowards,commitRoute,routes,conflicts };
}
