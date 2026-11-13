import {vehicleLeft,vehicleWidth} from './traffic_lanes.js';
import { edgePoint } from './roadgraph.js';
import { signalPhase, signalState, mustStop, trafficNow, yieldsTo, vehicleHalfLength, vehicleOverlap, directionAllowed, turnAllowed } from './traffic_rules.js';
import { createMovementConflicts } from './traffic_movements.js';
import { compoundBoxes, insideBox, boxDistance } from './traffic_boxes.js';

export const GRIDLOCK=Object.freeze({T_G:120,M1_S:20,M2_S:20,PASS_S:20,RETIRE_AFTER:90,
  RETIRE_MIN_STILL:300,DEADLOCK_MIN_STILL:200,FADE_S:1.5,RETIRE_IN_VIEW:true,RETIRE_CAP_10MIN:2});

// Index once at boot. Runtime is O(1) per approach, independent of the city size.
export function createJunctionControl(graph, roadNet = {}) {
  const returnBodyHalf=vehicleHalfLength({type:'car',kind:'van'});
  const controls = new Map(), walkControls = new Map(), junctions = compoundBoxes(roadNet.junctions || [],(graph.edges||[]).map(e=>{const n=e.xs.length-1;return [e.xs[0],e.zs[0],e.xs[n],e.zs[n],e.L];})).map(j=>({
    ...j, nSt:j.nSt ?? j.arms.filter(a=>['p','s','t','r'].includes(a.c)).length,
    arms:j.arms.map(a=>a.d ? a : ({...a,source:j.members.find(m=>m.arms.includes(a)),d:[a.dx,a.dz],O:[a.ox,a.oz],ang:Math.atan2(a.dz,a.dx),
      spec:{trim:a.trim ?? a.setback,zebra:a.zebra,stop:a.stop}}))
  }));
  const p = {}, q = {}, exitArm = new Map();
  const boxGrid=new Map(),gridSize=64;
  function indexBoxes(){boxGrid.clear();for(const j of state.keys()){
    const r=j.rad+8;
    for(let x=Math.floor((j.x-r)/gridSize);x<=Math.floor((j.x+r)/gridSize);x++)for(let z=Math.floor((j.z-r)/gridSize);z<=Math.floor((j.z+r)/gridSize);z++){
      const k=x+','+z;let list=boxGrid.get(k);if(!list)boxGrid.set(k,list=[]);list.push(j);
    }
  }}
  const nearby=(x,z)=>boxGrid.get(Math.floor(x/gridSize)+','+Math.floor(z/gridSize))||[];
  class Pedestrians extends Map { add(v) { this.set(v, null); return this; } }
  const state = new Map(), queues = new Map(), tails = new Map(), loads = new Map();
  const gridlock={active:new Set(),passes:new Map(),plans:new Map(),exits:new Map(),bodies:[],parkedBodies:[],
    retireInView:GRIDLOCK.RETIRE_IN_VIEW,stats:{walk:0,exit:0,cycle:0,pass:0,replan:0,retire:0,retireInView:0,deadlock:0},
    impossibleExit,beforeConflict,attemptExit,passAllowed:gridPass,allowRetire,retired};
  state.gridlockLog=[];
  const walkPairs=new WeakMap(),walkYielders=new WeakSet(),recentRetires=[];
  const roadVehicles=new Map();
  const laneTails = new Map(), laneFronts = new Map(), occupancy = new Map(), pending = new Map(), starts = new Map();
  const lanes = (e,dir) => Math.max(1,Math.min(6,(dir ? e.traffic?.backward : e.traffic?.forward) ||
    (e.oneway ? e.traffic?.lanes : (dir ? Math.floor((e.traffic?.lanes||2)/2) : Math.ceil((e.traffic?.lanes||2)/2))) || 1));
  const laneOf = (a,e,dir) => {
    const current=graph.edges[a.e],count=lanes(current,a.dir),width=vehicleWidth(current)/count;
    const physical=a.latCur==null?(a.lane??(a.type==='bike'?count-1:Math.floor((a.lat01??.5)*count))):Math.max(0,Math.min(count-1,Math.floor((a.latCur-vehicleLeft(current))/width)));
    return Math.min(lanes(e,dir)-1,e===graph.edges[a.next?.e]&&a.next?.dir===dir&&a.next.lane!=null?a.next.lane:physical);
  };
  const laneKey = (ref,lane) => ref*8+lane;
  const reserved=new Map(),pendingByLane=new Map(),internalRefs=new Map();
  const body=a=>2*vehicleHalfLength(a)+1.5;
  function reserve(a,m){
    const old=pending.get(a);if(old){const k=laneKey(old.next,old.lane);reserved.set(k,Math.max(0,(reserved.get(k)||0)-body(a)));pendingByLane.get(k)?.delete(a);}
    m.junction=a.movement?.junction;pending.set(a,m);const k=laneKey(m.next,m.lane);
    if(!pendingByLane.has(k))pendingByLane.set(k,new Set());pendingByLane.get(k).add(a);
    reserved.set(k,(reserved.get(k)||0)+body(a));
  }
  function releasePending(a,j){const m=pending.get(a);if(!m||j&&m.junction!==j)return;const k=laneKey(m.next,m.lane);
    reserved.set(k,Math.max(0,(reserved.get(k)||0)-body(a)));pendingByLane.get(k)?.delete(a);pending.delete(a);
  }
  function nearestBox(e,dir){
    edgePoint(e,dir,e.L,p);edgePoint(e,dir,0,q);let best=null,score=Infinity;
    for(const j of nearby(p.x,p.z)){
      if(e.ys&&Math.abs(e.ys[dir?0:e.ys.length-1]-(j.h??2)-.11)>1)continue;
      const d=boxDistance(j,p.x,p.z);
      if(!insideBox(j,p.x,p.z,2)||boxDistance(j,q.x,q.z)<=d||insideBox(j,q.x,q.z))continue;
      if(d<score){best=j;score=d;}
    }return best;
  }
  function internal(ref){if(internalRefs.has(ref))return internalRefs.get(ref);const e=graph.edges[ref>>1];edgePoint(e,ref&1,0,p);edgePoint(e,ref&1,e.L,q);
    for(const j of nearby(p.x,p.z))if(insideBox(j,p.x,p.z,2)&&insideBox(j,q.x,q.z,2)){internalRefs.set(ref,j);return j;}internalRefs.set(ref,null);return null;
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
  indexBoxes();
  for (let ei = 0; ei < graph.edges.length; ei++) for (let dir = 0; dir < 2; dir++) {
    const e = graph.edges[ei];
    const endY=e.ys?(dir?e.ys[0]:e.ys[e.ys.length-1]):null;
    edgePoint(e, dir, e.L, p);
    const nearest=nearestBox(e,dir);edgePoint(e,dir,e.L,p);
    let best = null, score = Infinity,walkBest=null,walkScore=Infinity;
    for (const j of nearby(p.x,p.z)) {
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
    if(best&&directionAllowed(e,dir)) {
      // Painted stop lines already follow the local trimmed mouth. Only arms
      // absorbed from an unpainted member need a new compound boundary.
      const vehicle=best.j.members?.length>1&&!best.a.spec.stop?{...best,stop:fallbackStop(e,dir,best.j)}:best;
      controls.set(ei*2+dir,vehicle);
      // An internal connector has no vehicle line. Keep its authored pedestrian
      // crossing: clipping a vehicle line to s=.5 must not move that crossing to
      // the upstream node or demand a walk window longer than the whole cycle.
      if(walkBest===best&&!internal(ei*2+dir))walkBest=vehicle;
    }
    if(walkBest)walkControls.set(ei*2+dir,walkBest);
  }
  // A compound enclosing radius is not the upstream boundary of each member.
  // Walk the actual incoming path to the first local boundary, then place its line.
  function fallbackStop(e,dir,j){
    if((j.members?.length||0)<2){edgePoint(e,dir,e.L,p);return Math.max(.5,e.L-Math.max(8,j.rad+2-boxDistance(j,p.x,p.z)));}
    let s=e.L;
    for(;s>0;s-=.5){edgePoint(e,dir,s,p);if(!insideBox(j,p.x,p.z))break;}
    return Math.max(.5,Math.min(e.L-8,s-4.9));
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
      if(a)controls.set(key,{j,stop:fallbackStop(e,dir,j),phase:a.ph??0,plan:j.plan,jx:j.members?.find(m=>m.signal)?.x??a.source?.x??j.x,jz:j.members?.find(m=>m.signal)?.z??a.source?.z??j.z,a});
    }
  }
  fillCoverage();
  // RoadNet omits some minor graph intersections from its painted junction set.
  // They still need admission rights: geometric following alone can make two
  // crossing fronts stop nose to side forever. These are virtual yield lines.
  for(const node of graph.nodes||[]) {
    const outgoing=node.out.filter(r=>directionAllowed(graph.edges[r>>1],r&1)),incoming=node.out.filter(r=>directionAllowed(graph.edges[r>>1],(r&1)^1));
    // Two incoming streams at a node of three or more roads can meet nose to
    // side even with two exits (one-way crossings, one-way feeders).
    const distinct=new Set(node.out.map(r=>r>>1)).size;
    if((outgoing.length<3&&!(incoming.length>=2&&outgoing.length===1)&&!(incoming.length>=2&&outgoing.length>=2&&distinct>=3))||[...state.keys()].some(j=>insideBox(j,node.x,node.z,2)))continue;
    const arms=node.out.map(ref=>{const e=graph.edges[ref>>1];edgePoint(e,ref&1,0,p);return {c:e.c,d:[p.tx,p.tz],O:[node.x,node.z],hw:e.hw,spec:{trim:Math.max(3,e.hw),zebra:false},ref};});
    const j={x:node.x,z:node.z,rad:Math.max(8,...arms.map(a=>a.hw+3)),nSt:arms.length,signal:false,virtual:true,merge:incoming.length>=2&&outgoing.length===1,arms};
    state.set(j,{owner:null,owners:new Set(),movements:new Map(),pedestrians:new Pedestrians(),approaching:[],progressAt:null,deadlocks:0});
    for(const a of arms){const key=a.ref^1,e=graph.edges[key>>1];if(!controls.has(key)&&directionAllowed(e,key&1)&&e.L>15)controls.set(key,{j,stop:Math.max(1,e.L-j.rad-2),phase:0,jx:j.x,jz:j.z,a});}
  }
  const virtual=compoundBoxes([...state.keys()].filter(j=>j.virtual),(graph.edges||[]).map(e=>{const n=e.xs.length-1;return [e.xs[0],e.zs[0],e.xs[n],e.zs[n],e.L];}));
  for(const box of virtual)if(box.members.length>1){
    const j={...box,virtual:true};for(const member of box.members)state.delete(member);
    state.set(j,{owner:null,owners:new Set(),movements:new Map(),pedestrians:new Pedestrians(),approaching:[],progressAt:null,deadlocks:0});
    for(const [ref,c]of controls)if(box.members.includes(c.j))controls.set(ref,{...c,j,stop:fallbackStop(graph.edges[ref>>1],ref&1,j)});
  }
  indexBoxes();internalRefs.clear();fillCoverage();
  for(let ei=0;ei<graph.edges.length;ei++)for(const dir of [0,1]) {
    const e=graph.edges[ei];edgePoint(e,dir,0,p);
    let best=Infinity;
    for(const j of nearby(p.x,p.z)) {
      const d=boxDistance(j,p.x,p.z);if(!insideBox(j,p.x,p.z,2)||d>=best)continue;
      starts.set(ei*2+dir,j);best=d;
      for(const a of j.arms)if(p.tx*a.d[0]+p.tz*a.d[1]>.85){exitArm.set(ei*2+dir,a);break;}
    }
  }
  // A complete one-way ring enclosed by one controller has one admission
  // boundary. Multi-controller roundabouts keep their existing ordering.
  const closedRoundabouts=new Set(),ringEdges=new Set();
  for(let i=0;i<graph.edges.length;i++)if(graph.edges[i].traffic?.roundabout)ringEdges.add(i);
  while(ringEdges.size){
    const first=ringEdges.values().next().value,todo=[first],component=[];ringEdges.delete(first);
    while(todo.length){const i=todo.pop(),e=graph.edges[i];component.push(i);
      for(const ni of [e.a,e.b])for(const ref of graph.nodes[ni].out)if(ringEdges.delete(ref>>1))todo.push(ref>>1);
    }
    let box=null,closed=component.length>1;const degrees=new Map();
    for(const i of component){const e=graph.edges[i],dir=e.oneway===2?1:0,j=internal(i*2+dir);
      if(!e.oneway||!j||box&&j!==box)closed=false;box??=j;
      for(const [ni,outgoing]of [[dir?e.b:e.a,true],[dir?e.a:e.b,false]]){
        const degree=degrees.get(ni)||[0,0];degree[outgoing?0:1]++;degrees.set(ni,degree);
      }
    }
    if(closed&&[...degrees.values()].every(([out,into])=>out===1&&into===1))closedRoundabouts.add(box);
  }
  // On a short turning court, the pedestrian waiting point lies inside the
  // approach's vehicle envelope. Two short blind arms offer no through route.
  const walkTurnbackBoxes=new Set();
  for(const [ref,c]of controls){
    if(c.j.signal||walkTurnbackBoxes.has(c.j))continue;
    const e=graph.edges[ref>>1],node=graph.nodes[ref&1?e.a:e.b];
    const blind=node.out.filter(nr=>{
      const branch=graph.edges[nr>>1],end=graph.nodes[nr&1?branch.a:branch.b];
      return !branch.oneway&&end.out.length===1&&branch.L<=2*(c.j.rad+1);
    });
    if(blind.length>=2)walkTurnbackBoxes.add(c.j);
  }
  const routeCache=new Map();
  function routeFor(a,next=a.next,readOnly=false){
    if(!next||next.blocked)return null;
    const first=next.e*2+next.dir,j=starts.get(first),entryLane=laneOf(a,graph.edges[next.e],next.dir);
    const key=a.e+':'+first+':'+entryLane+':'+(a.type==='car'?1:0);
    if(routeCache.has(key))return routeCache.get(key);
    const seen=new Set([a.e]),chain=[];let ref=first,lane=entryLane;
    for(let depth=0;depth<12;depth++){
      const e=graph.edges[ref>>1],dir=ref&1;chain.push({ref,lane});seen.add(ref>>1);
      const node=graph.nodes?.[dir?e.a:e.b];
      if(!node||(!j||!insideBox(j,node.x,node.z,(j.members?.length||0)>1?2:0))&&e.L>=2*body(a))break;
      const inBox=!!j&&insideBox(j,node.x,node.z,(j.members?.length||0)>1?2:0);
      edgePoint(e,dir,e.L,p);const tx=p.tx,tz=p.tz;
      let best=null,bestLane=lane,score=-Infinity;
      for(const nr of node.out){const ne=graph.edges[nr>>1],nd=nr&1;
        const returnToApproach=closedRoundabouts.has(j)&&e.traffic?.roundabout&&(nr>>1)===a.e&&nd!==a.dir;
        if(seen.has(nr>>1)&&!returnToApproach||!directionAllowed(ne,nd))continue;
        edgePoint(ne,nd,0,q);const cos=tx*q.tx+tz*q.tz,turn=tx*q.tz-tz*q.tx;
        if(cos<-.8)continue;
        let candidateLane=lane;
        if(lanes(e,dir)>1&&cos<.7&&(turn>0?lane!==lanes(e,dir)-1:lane!==0)){
          // A compound box may contain a short lane splitter.  Requiring the
          // approach lane number to survive every internal connector made
          // the valid 326 -> 422 -> 597 route return null.
          if(!inBox)continue;
          candidateLane=turn>0?lanes(e,dir)-1:0;
        }
        if(!turnAllowed(e,dir,candidateLane,cos>.7?'through':turn>0?'right':'left'))continue;
        const sc=cos+Math.min(ne.L,50)*.001;
        if(sc>score){score=sc;best=nr;bestLane=candidateLane;}
      }
      if(best==null){if(!readOnly)routeCache.set(key,null);return null;}
      chain[chain.length-1].lane=bestLane;
      ref=best;lane=Math.min(bestLane,lanes(graph.edges[ref>>1],ref&1)-1);
    }
    const result=Object.freeze(chain.map(Object.freeze));if(!readOnly)routeCache.set(key,result);return result;
  }
  function commitRoute(a){
    const chain=routeFor(a);if(!chain)return null;
    const c=controls.get(a.e*2+a.dir),profile=movementOf(a,c).profile;
    let current=a.next;
    for(let i=0;i<chain.length;i++){
      current.lane=chain[i].lane;current.lateral=profile[i].lat;current.radius=profile[i].radius;
      if(i+1<chain.length){const prev=chain[i],n=chain[i+1],e=graph.edges[prev.ref>>1],ne=graph.edges[n.ref>>1];
        edgePoint(e,prev.ref&1,e.L,p);edgePoint(ne,n.ref&1,0,q);
        current.follow={e:n.ref>>1,dir:n.ref&1,lane:n.lane,cos:p.tx*q.tx+p.tz*q.tz,turn:p.tx*q.tz-p.tz*q.tx,side:0};current=current.follow;
      }
    }
    a.next.chain=chain;return chain;
  }
  // Reserve the actual final storage lane, never an unrelated free continuation.
  function exitRoom(a,next=a.next,readOnly=false) {
    const chain=routeFor(a,next,readOnly);if(!chain)return {ok:false,free:0,need:Infinity,routeNull:true,pendingBody:0};
    const ee=graph.edges[a.e],en=graph.edges[next.e],entryLane=laneOf(a,ee,a.dir),exitLane=chain[0].lane;
    const pw=vehicleWidth(ee)/lanes(ee,a.dir),nw=vehicleWidth(en)/lanes(en,next.dir),left=vehicleLeft(en)+exitLane*nw,half=a.type==='car'?1.05:.5;
    const firstLat=Math.max(left+half+.15,Math.min(left+nw-half-.15,left+.5*nw+(a.latCur-vehicleLeft(ee)-(entryLane+.5)*pw)*nw/pw));
    const profile=routeProfile(a,chain,firstLat),aw=a.type==='car'?1:.48;let result;
    for(let i=0;i<chain.length;i++){
      const {ref,lane}=chain[i],e=graph.edges[ref>>1],lat=profile[i].lat;
      const release=Math.min(10,(a.rb||6)+(a.type==='car'?3:2),.8*e.L),need=i===chain.length-1?release+body(a):Math.min(e.L-1,body(a));
      let free=e.L,tail=null,pendingBody=0;
      for(const b of roadVehicles.get(ref)||[]){
        if(b===a)continue;
        // Until its rear clears the curve, a body can sweep across a neighbour's lateral band.
        if(b.s>(b.prevRb||6)+vehicleHalfLength(b)+1&&Math.abs(lat-b.latCur)>=aw+(b.type==='car'?1:.48)+.3)continue;
        const room=b.s-vehicleHalfLength(b);if(room<free){free=room;tail=b;}
      }
      for(let ln=0;ln<lanes(e,ref&1);ln++)for(const b of pendingByLane.get(laneKey(ref,ln))||[]){
        if(b===a)continue;const bm=pending.get(b);
        if(bm?.lat!=null&&Math.abs(lat-bm.lat)>=aw+(b.type==='car'?1:.48)+.3)continue;
        free-=body(b);pendingBody+=body(b);
      }
      result={ok:free>=need,free,need,tail,ref,lane,lat,pendingBody,routeNull:false};if(!result.ok)return result;
    }
    return result;
  }
  function spawnAllowed(a) {
    const e=graph.edges[a.e],ref=a.e*2+a.dir,start=starts.get(ref),c=controls.get(ref),half=vehicleHalfLength(a);
    // An interior spawn has no committed route out of this enclosed ring.
    if(e.traffic?.roundabout&&closedRoundabouts.has(internal(ref)))return false;
    const end=graph.nodes?.[a.dir?e.a:e.b];
    if(end?.out.length===1){const radius=Math.max(1.5,Math.min(Math.max(6,Math.abs(a.latCur||0)+4),e.L*.4));
      if(a.s>e.L-2*radius-half-3)return false;
    }
    // On an isolated short road, opposing return bulbs leave no passing
    // storage. Keep one live resident, including across its direction change.
    const origin=graph.nodes?.[a.dir?e.b:e.a];
    if(!e.oneway&&origin?.out.length===1&&end?.out.length===1){
      const radius=Math.max(1.5,Math.min(Math.max(6,Math.abs(a.latCur||0)+4),e.L*.4));
      const largestHalf=Math.max(half,returnBodyHalf),straight=e.L-2*(2*radius+largestHalf+3);
      if(straight<2*largestHalf+1.5)for(const dir of [0,1])for(const b of roadVehicles.get(a.e*2+dir)||[])
        if(b!==a&&!b.kill&&b.type!=='walk'&&b.e===a.e)return false;
    }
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
    let vehicles=roadVehicles.get(ref);if(!vehicles)roadVehicles.set(ref,vehicles=[]);vehicles.push(a);
    loads.set(ref,(loads.get(ref)||0)+1);
    const tail=laneTails.get(key);if(!tail||a.s<tail.s)laneTails.set(key,a);
  }
  function routeProfile(a,chain,firstLat){
    if(!chain)return null;
    const result=[];let pe=graph.edges[a.e],pd=a.dir,pl=laneOf(a,pe,pd),lat=a.latCur;
    const half=a.type==='car'?1.05:.5;
    for(let i=0;i<chain.length;i++){
      const link=chain[i],ne=graph.edges[link.ref>>1],nd=link.ref&1;
      const pw=vehicleWidth(pe)/lanes(pe,pd),nw=vehicleWidth(ne)/lanes(ne,nd),left=vehicleLeft(ne)+link.lane*nw;
      const nextLat=i===0?firstLat:Math.max(left+half+.15,Math.min(left+nw-half-.15,left+.5*nw+(lat-vehicleLeft(pe)-(pl+.5)*pw)*nw/pw));
      const radius=i===0?a.rb:Math.max(1.5,Math.min(Math.max(6,Math.abs(lat)+4,Math.abs(nextLat)+4),pe.L*.4,ne.L*.4));
      result.push({ref:link.ref,lane:link.lane,lat:nextLat,radius});pe=ne;pd=nd;pl=link.lane;lat=nextLat;
    }
    return result;
  }
  function movementOf(a,c){
    // Declare the hot candidate shape before updating it. Incrementally adding
    // its fields can turn the object into V8 dictionary storage.
    const m=a.controlMovement||(a.controlMovement={
      assignedLane:undefined,approach:undefined,next:undefined,e:undefined,dir:undefined,
      nextE:undefined,nextDir:undefined,straight:undefined,rank:undefined,chain:undefined,
      profile:undefined,halfLength:undefined,halfWidth:undefined,type:undefined,audioId:undefined,
      radius:undefined,entryLane:undefined,exitLane:undefined,entryLat:undefined,exitLat:undefined,
    });
    const approach=a.e*2+a.dir,next=a.next?a.next.e*2+a.next.dir:-1;
    if(m.approach!==approach||m.next!==next||m.entryLat!==a.latCur||m.assignedLane!==a.next?.lane){
      const route=routeFor(a),ee=graph.edges[a.e],en=graph.edges[a.next?.e],entryLane=laneOf(a,ee,a.dir),exitLane=en?(route?.[0]?.lane??laneOf(a,en,a.next.dir)):0;
      const width=en?vehicleWidth(en)/lanes(en,a.next.dir):0;
      const entryWidth=vehicleWidth(ee)/lanes(ee,a.dir),entryCenter=vehicleLeft(ee)+(entryLane+.5)*entryWidth;
      const left=en?vehicleLeft(en)+exitLane*width:0,half=a.type==='car'?1.05:.5;
      const exitLat=en?Math.max(left+half+.15,Math.min(left+width-half-.15,left+.5*width+((a.latCur??entryCenter)-entryCenter)*width/entryWidth)):0;
      m.assignedLane=a.next?.lane;m.approach=approach;m.next=next;m.e=a.e;m.dir=a.dir;m.nextE=a.next?.e;m.nextDir=a.next?.dir;
      m.straight=(a.next?.cos??0)>.7;m.rank=(a.next?.cos??0)>.7||(a.next?.turn??0)>0?1:2;
      m.chain=route;m.profile=routeProfile(a,route,exitLat);m.halfLength=vehicleHalfLength(a);m.halfWidth=a.type==='car'?1:.48;
      m.type=a.type;m.audioId=a.audioId;m.radius=a.rb;m.entryLane=entryLane;m.exitLane=exitLane;m.entryLat=a.latCur;m.exitLat=exitLat;
    }return m;
  }
  // A reservation is the path from the lateral position the body occupies at admission
  // (movementOf/routeFor use the physical lane). A lane change still pending at that moment
  // is abandoned: shifting afterwards leaves the reserved path, and an owner pinned short of
  // its lane-change point holds the box and every conflicting front with it.
  function freezeLane(a){if(a.routeLane==null)return;a.lane=laneOf(a,graph.edges[a.e],a.dir);a.routeLane=null;}
  function release(a,j=a.movement?.junction){const s=state.get(j);if(s){s.owners.delete(a);const m=s.movements.get(a);if(m)m.active=false;s.movements.delete(a);}releasePending(a,j);}
  function releaseOwners(j,s){
    for(const owner of s.owners){const m=s.movements.get(owner),ee=graph.edges[owner.e];
      const approach=controls.get(owner.e*2+owner.dir),uncommitted=approach?.j===j&&owner.controlPassed!==approach;
      const exited=m&&owner.e*2+owner.dir!==m.approach&&owner.e*2+owner.dir===(m.chain?.at(-1)?.ref??m.next)&&internal(owner.e*2+owner.dir)!==j&&owner.s>Math.min(Math.max(10,(owner.prevRb||6)+vehicleHalfLength(owner)+1),.8*(ee?.L||0));
      if(owner.kill||exited||(uncommitted&&owner.v<.1))release(owner,j);
    }s.owner=s.owners.values().next().value||null;
  }
  function movementPosition(a,m){
    if(!m)return 0;const ref=a.e*2+a.dir,c=controls.get(m.approach);
    if(ref===m.approach)return a.s-(c?.stop||0);
    let offset=(graph.edges[m.approach>>1]?.L||0)-(c?.stop||0);
    for(const link of m.chain||[{ref:m.next}]){
      if(link.ref===ref)return offset+a.s;
      offset+=graph.edges[link.ref>>1]?.L||0;
    }
    // An unexpected route remains conservative until releaseOwners observes it
    // outside the box. Position never depends on how often a conflict is queried.
    return 0;
  }
  function elect(j,s,seconds){
    if(j.signal)return;
    s.elected??=new Set();s.elected.clear();
    s.electionBlockers??=new Map();s.electionBlockers.clear();if(!s.approaching.length)return;
    const ready=[];
    for(const a of s.approaching){
      if(a.kill||a.controlPassed||s.owners.has(a)||a.next?.blocked||(a.lim??0)<=.1||a.frozenAt!=null&&seconds-a.frozenAt<2)continue;
      // The marked-lane front, or a vehicle beside it that has waited longer:
      // filtering bikes that pull alongside must not overtake an older front.
      const lf=laneFronts.get(laneKey(a.e*2+a.dir,laneOf(a,graph.edges[a.e],a.dir))),hw=a.type==='car'?1:.48;
      if(lf!==a&&!(lf&&(a.stationary||0)>(lf.stationary||0))){if(lf)s.electionBlockers.set(a,lf);continue;}
      const ahead=s.approaching.find(b=>b!==a&&!b.kill&&b.e===a.e&&b.dir===a.dir&&(b.s>a.s||b.s===a.s&&b.audioId<a.audioId)&&Math.abs(a.latCur-b.latCur)<hw+(b.type==='car'?1:.48)+.3);
      if(ahead){s.electionBlockers.set(a,ahead);continue;}
      if(a.next&&!exitRoom(a).ok)continue;
      const c=controls.get(a.e*2+a.dir),m=movementOf(a,c);let held=false;
      for(const b of s.owners){if(b===a)continue;const bm=s.movements.get(b),hit=conflicts.conflict(bm,m);if(hit&&(hit.following?(bm.approach===m.approach&&movementPosition(b,bm)<0||conflicts.followBound(bm,m,movementPosition(b,bm))<movementPosition(a,m)+.5):movementPosition(b,bm)<hit.pA+(hit.body?.5:vehicleHalfLength(b)+1))){held=true;s.electionBlockers.set(a,b);break;}}
      ready.push(a);if(held)(s.held??=new Set()).add(a);
    }
    ready.sort((a,b)=>(b.stationary||0)-(a.stationary||0)||(a.arrivedAt??seconds)-(b.arrivedAt??seconds)||a.audioId-b.audioId);
    if(j.merge)ready.sort((a,b)=>Number(a.e*2+a.dir===s.lastMergeApproach)-Number(b.e*2+b.dir===s.lastMergeApproach)||(a.arrivedAt??seconds)-(b.arrivedAt??seconds)||a.audioId-b.audioId);
    // An older front held by a box owner keeps its turn: a younger front whose
    // movement conflicts with it is not elected past it. Otherwise one stream
    // can be re-admitted forever while the crossing front never finds the box clear.
    const barrier=[];
    for(const a of ready){const m=movementOf(a,controls.get(a.e*2+a.dir));let held=!!s.held?.has(a);
      if(!held)for(const b of s.elected)if(movementConflict(m,movementOf(b,controls.get(b.e*2+b.dir)))){held=true;s.electionBlockers.set(a,b);break;}
      if(!held)for(const b of barrier)if(movementConflict(m,movementOf(b,controls.get(b.e*2+b.dir)))){held=true;s.electionBlockers.set(a,b);break;}
      if(!held)s.elected.add(a);else if(s.held?.has(a))barrier.push(a);
    }
    s.held?.clear();
  }
  function legalAlternate(a,ref){
    const e=graph.edges[a.e],en=graph.edges[ref>>1];if(!directionAllowed(en,ref&1))return false;
    edgePoint(e,a.dir,e.L,p);edgePoint(en,ref&1,0,q);const cos=p.tx*q.tx+p.tz*q.tz,turn=p.tx*q.tz-p.tz*q.tx,lane=laneOf(a,e,a.dir),n=lanes(e,a.dir);
    return cos>=-.8&&turnAllowed(e,a.dir,lane,cos>.7?'through':turn>0?'right':'left')&&(!(n>1&&cos<.7)||(turn>0?lane===n-1:lane===0));
  }
  const ringChecks=new Map(),waitGraph=new Map();
  function findWaitCycles(agents){
    // Build the dependency graph from every live road agent.  Restricting it
    // to marked lane fronts missed a turning vehicle behind a front and could
    // not see leader/rollback/merge cycles on a dead-end spur.
    const fronts=new Set(agents.filter(a=>a.type!=='walk'&&!a.kill));
    for(const s of state.values())for(const a of s.owners)if(!a.kill)fronts.add(a);
    const waits=waitGraph;waits.clear();
    for(const a of fronts){const bs=new Set();
      if((a.v??0)>.1&&(a.lim??Infinity)>.1){waits.set(a,bs);continue;}
      for(const blocker of [a.leader,a.kinematicBlocker,a.slotBlocker,a.rollbackBlocker,a.parkedBlocker,a.playerBlocker,a.pathBlocker])if(blocker&&!blocker.kill&&blocker.type!=='player')bs.add(blocker);
      if(a.mergeBlocker&&!a.mergeBlocker.kill)bs.add(a.mergeBlocker);
      const c=controls.get(a.e*2+a.dir),s=c&&state.get(c.j);
      if(s){
        // Read the actual control decisions, never run geometry or elect a
        // different winner from inside the observer. Merely conflicting
        // queue fronts are not reciprocal yield dependencies.
        if(a.holdReason==='conflict'&&a.conflictBlocker)bs.add(a.conflictBlocker);
        if((a.holdReason==='yield'||a.holdReason==='forcedGap')&&a.yieldBlocker)bs.add(a.yieldBlocker);
        if(a.holdReason==='unsigYield'&&s.electionBlockers?.has(a))bs.add(s.electionBlockers.get(a));
        if(a.holdReason==='ped')for(const ped of s.pedestrians.keys())if(ped!==a)bs.add(ped);
      }
      if(a.next&&(a.holdReason==='exitFull'||a.next.blocked)){const room=exitRoom(a);if(!room.ok&&room.tail)bs.add(room.tail);
        if(!room.ok)for(const b of pendingByLane.get(laneKey(room.ref,room.lane))||[])if(b!==a)bs.add(b);}
      waits.set(a,new Set([...bs].filter(b=>b&&(!b.kill))));
    }
    const mark=new Map(),stack=[],cycles=[];
    function visit(a){mark.set(a,1);stack.push(a);
      for(const b of waits.get(a)||[]){if(mark.get(b)===1)cycles.push(stack.slice(stack.indexOf(b)));else if(!mark.has(b))visit(b);}
      stack.pop();mark.set(a,2);
    }
    for(const a of fronts)if(!mark.has(a))visit(a);
    return cycles;
  }
  let gridSequence=0;
  const gridOrder=(a,b)=>(a.movement?.grantOrder??Infinity)-(b.movement?.grantOrder??Infinity)||a.audioId-b.audioId;
  function logGrid(kind,members,seconds,j){
    if(kind in gridlock.stats)gridlock.stats[kind]++;
    state.gridlockLog.push({t:seconds,box:{x:j.x,z:j.z},kind,
      ids:members.map(a=>a.audioId).sort((a,b)=>a-b),step:++gridSequence});
    if(state.gridlockLog.length>2000)state.gridlockLog.shift();
  }
  function reachesWalker(a,w,seconds,seen=new Set()){
    if(seen.has(a)||a.kill)return false;
    seen.add(a);
    if(a.type!=='walk'&&(a.v||0)<.1&&(a.stationary||0)>=GRIDLOCK.M1_S&&
      a.kinematicBlocker?.type==='walk'&&(!w||a.kinematicBlocker===w))return true;
    if(seconds<breakerAt||seconds-breakerAt>1)return false;
    for(const b of waitGraph.get(a)||[])if(reachesWalker(b,w,seconds,seen))return true;
    return false;
  }
  function impossibleExit(a){
    if(a.type==='walk'||a.kill||a.controlPassed||!a.next||(a.stationary||0)<GRIDLOCK.M2_S)return false;
    if(a.next.blocked)return true;
    const room=exitRoom(a,a.next,true);
    return !room.ok&&!room.tail&&!room.pendingBody&&
      (!Number.isFinite(room.need)||room.need>(graph.edges[room.ref>>1]?.L??Infinity));
  }
  function activateGrid(kind,members,seconds){
    const root=members[0],j=root.movement?.junction||controls.get(root.e*2+root.dir)?.j||
      nearestBox(graph.edges[root.e],root.dir)||graph.nodes[root.dir?graph.edges[root.e].a:graph.edges[root.e].b];
    const set={kind,j,since:seconds,attemptAt:seconds,acted:false,retired:false,noAlternate:false,
      members:new Map(members.map(a=>[a,{x:a.x,z:a.z,length:2*vehicleHalfLength(a),done:false}]))};
    gridlock.active.add(set);logGrid(kind,members,seconds,j);return set;
  }
  function attemptExit(a,accepted,noAlternate){
    let set=gridlock.exits.get(a);
    if(!set){set=activateGrid('exit',[a],trafficNow());gridlock.exits.set(a,set);}
    set.noAlternate=noAlternate;
    if(accepted){set.acted=true;gridlock.stats.replan++;}
  }
  function firstConflict(a,m){
    const c=controls.get(m.approach);if(!c)return -Infinity;
    let first=Infinity;
    // Include possible crossing streams, even if their approach is currently empty.
    for(const [ref,other]of controls){
      if(other.j!==c.j||ref===m.approach)continue;
      const edge=graph.edges[ref>>1],node=graph.nodes[ref&1?edge.a:edge.b];
      for(let lane=0;lane<lanes(edge,ref&1);lane++)for(const nr of node.out){
        const probe={type:a.type,kind:a.kind,e:ref>>1,dir:ref&1,rb:6,lane,
          latCur:vehicleLeft(edge)+(lane+.5)*vehicleWidth(edge)/lanes(edge,ref&1),
          next:{e:nr>>1,dir:nr&1}};
        if((nr>>1)===(ref>>1)||!legalAlternate(probe,nr)||!routeFor(probe))continue;
        const hit=conflicts.conflict(m,movementOf(probe,other));
        if(hit)first=Math.min(first,hit.pending?-Infinity:hit.pA);
      }
    }
    for(const b of gridlock.bodies){
      if(b===a||b.kill||b.type==='walk')continue;
      const bm=b.movement?.active?b.movement:b.controlMovement;
      const hit=bm&&conflicts.conflict(m,bm);if(hit)first=Math.min(first,hit.pending?-Infinity:hit.pA);
    }
    return first;
  }
  function beforeConflict(a,next,radius){
    const c=controls.get(a.e*2+a.dir);if(!c)return false;
    const probe={...a,next,rb:radius,controlMovement:null},m=movementOf(probe,c);
    return !!m.chain&&movementPosition(probe,m)+vehicleHalfLength(a)+1<firstConflict(a,m);
  }
  function propBlocks(a,m,position,b){
    const A=conflicts.sweep(m),bl=(b.len||4.4)/2,bw=b.hw||.85,
      bx=Math.sin(b.heading||0),bz=Math.cos(b.heading||0),al=vehicleHalfLength(a),aw=a.type==='car'?1:.48;
    function hit(x,z,ax,az,margin){
      const dx=b.x-x,dz=b.z-z,parallel=Math.abs(ax*bx+az*bz),cross=Math.abs(ax*bz-az*bx);
      return Math.abs(dx*ax+dz*az)<al+bl*parallel+bw*cross+margin&&
        Math.abs(-dx*az+dz*ax)<aw+bl*cross+bw*parallel+margin&&
        Math.abs(dx*bx+dz*bz)<bl+al*parallel+aw*cross+margin&&
        Math.abs(-dx*bz+dz*bx)<bw+al*cross+aw*parallel+margin;
    }
    if(hit(a.x,a.z,Math.sin(a.h),Math.cos(a.h),.2))return true;
    for(let i=0;i<A.n;i++){const k=i*6;if(A.data[k+2]<position)continue;
      if(hit(A.data[k],A.data[k+1],A.data[k+4],A.data[k+5],1.5))return true;}
    return false;
  }
  function gridPathClear(a,m,set){
    // A clear geometric sweep cannot override the live physical body guard.
    if(set&&[a.kinematicBlocker,a.rollbackBlocker].some(b=>b!==a&&b&&!b.kill&&
      set.members.has(b)&&gridlock.bodies.includes(b)))return false;
    if(!m||!a.next||!exitRoom(a).ok)return false;
    const position=movementPosition(a,m);
    for(const b of gridlock.bodies)if(b!==a&&!b.kill){
      const body=b.retire?.anchor?{...b,...b.retire.anchor}:b;
      if(vehicleOverlap(a,body)||conflicts.blockedPath(m,position,body))return false;
    }
    for(const b of gridlock.parkedBodies)if(propBlocks(a,m,position,b))return false;
    return true;
  }
  function gridPass(a,m=a.movement?.active?a.movement:a.controlMovement,seconds=trafficNow()){
    const pass=gridlock.passes.get(a);if(!pass)return false;
    if(seconds>=pass.until||a.e*2+a.dir!==pass.ref)return false;
    return gridPathClear(a,m,pass.set);
  }
  function deadlocked(set){
    if(set.kind!=='cycle'||set.replanned||set.pass&&!set.pass.ineffective)return false;
    const live=new Set([...set.members.keys()].filter(a=>!a.kill&&gridlock.bodies.includes(a)));
    return live.size>1&&[...live].every(a=>[a.kinematicBlocker,a.rollbackBlocker].some(b=>
      b!==a&&live.has(b)));
  }
  function retireMinimum(set){
    return deadlocked(set)?GRIDLOCK.DEADLOCK_MIN_STILL:GRIDLOCK.RETIRE_MIN_STILL;
  }
  function finishGrid(agents){
    const live=new Set(agents);
    for(const set of gridlock.active){
      const pass=set.pass;
      if(pass&&!pass.evaluated){
        if([...pass.origins].some(([a,o])=>Math.hypot(a.x-o.x,a.z-o.z)>=.5))pass.moved=true;
        if(trafficNow()>=pass.until){
          pass.evaluated=true;pass.ineffective=!pass.moved;
          if(pass.ineffective)logGrid('ineffective',[...set.members.keys()],trafficNow(),set.j);
        }
      }
      for(const [a,o]of set.members)if(!o.done&&(a.kill||!live.has(a)||Math.hypot(a.x-o.x,a.z-o.z)>=o.length))o.done=true;
      if([...set.members.values()].some(o=>!o.done))continue;
      gridlock.active.delete(set);
      for(const a of set.members.keys()){
        if(gridlock.exits.get(a)===set)gridlock.exits.delete(a);
        if(gridlock.passes.get(a)?.set===set)gridlock.passes.delete(a);
        const plan=gridlock.plans.get(a);if(plan?.set===set){a.replanAt=plan.replanAt;gridlock.plans.delete(a);}
        if(a.gridlockRetire?.set===set&&!a.kill)delete a.gridlockRetire;
      }
    }
  }
  function runGrid(agents,cycles,seconds){
    for(const cycle of cycles){
      const members=cycle.filter(a=>a.type!=='walk'&&!a.kill);
      if(!members.length||members.length!==cycle.length||members.some(a=>(a.stationary||0)<GRIDLOCK.T_G||
        walkYielders.has(a)||reachesWalker(a,null,seconds)||a.playerBlocker||['red','amber','ped','player','noExit'].includes(a.holdReason)))continue;
      if([...gridlock.active].some(set=>members.some(a=>set.members.has(a))))continue;
      activateGrid('cycle',members.sort(gridOrder),seconds);
    }
    if(!gridlock.active.size)return;
    gridlock.bodies=agents;
    for(const set of gridlock.active){
      const members=[...set.members].filter(([a,o])=>!o.done&&!a.kill).map(([a])=>a).sort(gridOrder);
      if(set.kind==='cycle'&&!set.acted){
        for(const a of members){
          const m=a.movement?.active?a.movement:a.controlMovement;
          if(!gridPathClear(a,m,set))continue;
          const pass={set,until:seconds+GRIDLOCK.PASS_S,ref:a.e*2+a.dir,
            origins:new Map(members.map(b=>[b,{x:b.x,z:b.z}])),moved:false,evaluated:false};
          gridlock.passes.set(a,pass);set.pass=pass;
          logGrid('pass',members,seconds,set.j);set.acted=true;break;
        }
        if(!set.acted)for(const a of members){
          const ref=a.e*2+a.dir,c=controls.get(ref),m=a.movement;
          if(!c||a.controlPassed!==c||!m?.active||m.approach!==ref||
            movementPosition(a,m)+vehicleHalfLength(a)+1>=firstConflict(a,m))continue;
          const edge=graph.edges[a.e],node=graph.nodes[a.dir?edge.a:edge.b];
          for(const nr of node.out){
            if((nr>>1)===a.e||nr===a.next?.e*2+a.next?.dir||!legalAlternate(a,nr))continue;
            const next={e:nr>>1,dir:nr&1};if(!exitRoom(a,next).ok)continue;
            edgePoint(edge,a.dir,edge.L,p);edgePoint(graph.edges[next.e],next.dir,0,q);
            next.cos=p.tx*q.tx+p.tz*q.tz;next.turn=p.tx*q.tz-p.tz*q.tx;
            const radius=Math.max(1.5,Math.min(Math.max(6,Math.abs(a.latCur)+4),edge.L*.4,graph.edges[next.e].L*.4));
            if(!beforeConflict(a,next,radius))continue;
            release(a,c.j);a.controlPassed=null;a.controlMovement=null;a.exitSlot=null;a.next=next;a.rb=radius;
            gridlock.plans.set(a,{set,replanAt:a.replanAt});a.replanAt=Infinity;a.replanRequest=false;
            gridlock.stats.replan++;set.replanned=true;set.acted=true;break;
          }
          if(set.acted)break;
        }
      }
      if(set.retired||seconds-set.attemptAt<GRIDLOCK.RETIRE_AFTER||set.kind==='exit'&&!set.noAlternate)continue;
      const minimum=retireMinimum(set);
      const a=members.find(a=>(a.stationary||0)>=minimum&&!a.gridlockRetire&&
        !walkYielders.has(a)&&!reachesWalker(a,null,seconds));
      if(a){
        a.gridlockRetire={set,at:null,progress:0,counted:false,inView:false,
          deadlock:minimum===GRIDLOCK.DEADLOCK_MIN_STILL};set.retired=true;
        if(minimum===GRIDLOCK.DEADLOCK_MIN_STILL)logGrid('deadlock',members,seconds,set.j);
      }
    }
  }
  function allowRetire(a,visible,seconds){
    const r=a.gridlockRetire;if(!r||walkYielders.has(a)||reachesWalker(a,null,seconds))return false;
    // Recheck the entire live set during the fade, including the final kill tick.
    if(r.deadlock&&(a.stationary||0)<retireMinimum(r.set))return false;
    for(let i=recentRetires.length-1;i>=0;i--)if(recentRetires[i].counted&&seconds-recentRetires[i].t>=600)recentRetires.splice(i,1);
    if(visible){
      if(!gridlock.retireInView)return false;
      if(!r.inView){
        if(recentRetires.length>=GRIDLOCK.RETIRE_CAP_10MIN)return false;
        r.inView=true;r.t=seconds;recentRetires.push(r);
      }
    }
    return true;
  }
  function retired(a){
    const r=a.gridlockRetire;if(!r||r.counted)return;
    r.counted=true;r.t=trafficNow();logGrid('retire',[a],r.t,r.set.j);
    Object.assign(state.gridlockLog[state.gridlockLog.length-1],{inView:r.inView});
    if(r.inView)gridlock.stats.retireInView++;
  }
  function breakRings(agents,seconds=trafficNow()){
    let escalations=0;
    for(const [a,check] of ringChecks){
      const admitted=a.movement?.active&&a.movement.grantAt>=check.at&&a.movement.next!==check.next;
      if(a.kill||admitted||Math.hypot(a.x-check.x,a.z-check.z)>=1){ringChecks.delete(a);a.ringNoActionAt=null;continue;}
      if(seconds-check.at<10)continue;
      // An unsuccessful replan cannot indefinitely reset the recovery clock.
      ringChecks.delete(a);a.ringNoActionAt??=seconds;a.ringFailedAt=seconds;
      if(!a.controlPassed){release(a);a.replanRequest=true;escalations++;}
    }
    const cycles=findWaitCycles(agents);
    runGrid(agents,cycles,seconds);
    let actions=0;
    for(const cycle of cycles){let changed=false;
      const active=cycle.filter(a=>a.type!=='walk'&&!a.kill&&(a.stationary||0)>15);
      if(!active.length)continue;
      for(const a of active){const e=graph.edges[a.e];if(a.controlPassed||ringChecks.has(a)||a.ringFailedAt!=null&&seconds-a.ringFailedAt<10||e.L-a.s<=(a.rb||6)+2)continue;
        const node=graph.nodes?.[a.dir?e.a:e.b];
        if(node?.out.some(r=>(r>>1)!==a.e&&r!==((a.next?.e??-1)*2+(a.next?.dir||0))&&legalAlternate(a,r)&&exitRoom(a,{e:r>>1,dir:r&1}).ok)){
          a.replanRequest=true;a.ringActionAt=seconds;
          ringChecks.set(a,{at:seconds,x:a.x,z:a.z,next:a.next?.e*2+(a.next?.dir||0)});changed=true;break;
        }
      }
      if(!changed){const pre=active.filter(a=>!a.controlPassed&&graph.edges[a.e].L-a.s>(a.rb||6)+2&&state.get(a.movement?.junction)?.owners.has(a)).sort((a,b)=>(b.movement?.grantAt??-Infinity)-(a.movement?.grantAt??-Infinity)||b.audioId-a.audioId);
        if(pre.length){release(pre[0]);pre[0].ringActionAt=seconds;changed=true;}
      }
      if(changed){actions++;for(const a of cycle){a.ringNoActionAt=null;}}
      else for(const a of cycle)a.ringNoActionAt??=seconds;
    }
    return {cycles:cycles.length,actions:actions+escalations};
  }
  const conflicts=createMovementConflicts(graph,controls);
  function movementConflict(a,b) {
    return !!conflicts.conflict(a,b);
  }
  function conflictTable(j) { return j._conflicts || (j._conflicts={has:movementConflict}); }
  let grantOrder=0;
  function precedes(a,b){
    if(b.mergeOrders?.some(order=>order.leader===a&&order.leaderMovement.active!==false))return true;
    const am=a.movement,bc=controls.get(b.e*2+b.dir);
    return !!(am?.active&&bc?.j===am.junction&&!b.controlPassed&&!state.get(am.junction).owners.has(b)&&conflicts.conflict(am,movementOf(b,bc)));
  }
  function onMovement(m,ref){
    if(m.approach===ref)return true;
    for(const link of m.chain||[])if(link.ref===ref)return true;
    return false;
  }
  function mergeBound(a){
    let bound=Infinity;const ref=a.e*2+a.dir;
    a.mergeBlocker=null;
    if(gridlock.passes.size&&gridPass(a))return bound;
    if(!a.mergeOrders)return bound;
    for(let i=a.mergeOrders.length-1;i>=0;i--){
      const {leader,movement,leaderMovement}=a.mergeOrders[i],lr=leader.e*2+leader.dir;
      if(leader.kill||leaderMovement.active===false||!onMovement(movement,ref)||!onMovement(leaderMovement,lr)||ref===(movement.chain?.at(-1)?.ref??movement.next)&&a.s>(a.prevRb||6)+8){a.mergeOrders.splice(i,1);continue;}
      const cap=conflicts.followBound(leaderMovement,movement,movementPosition(leader,leaderMovement));
      const nextBound=cap-movementPosition(a,movement)+a.s;
      if(nextBound<bound){bound=nextBound;if(bound<=a.s+.1)a.mergeBlocker=leader;}
    }
    return bound;
  }
  function limit(a, seconds = trafficNow()) {
    if(a.type==='walk') return Infinity;
    a.conflictBlocker=null;a.yieldBlocker=null;a.pathBlocker=null;
    const c=controls.get(a.e*2+a.dir); if(!c) {a.stopAt=Infinity;return Infinity;}
    const front=vehicleHalfLength(a)+.2, distance=c.stop-front-.5-a.s;
    // A vehicle committed past the line clears the junction even if the phase changes.
    if(a.controlPassed===c) {a.stopAt=Infinity;return Infinity;}
    if(distance < -.5&&!gridlock.plans.has(a)) {
      const s=state.get(c.j),m=movementOf(a,c);a.controlPassed=c;a.stopAt=Infinity;
      if(!s.owners.has(a)){freezeLane(a);a.movement={...m,grantAt:seconds,active:true,junction:c.j};s.owners.add(a);s.movements.set(a,a.movement);}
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
    const priority=gridlock.passes.size&&gridPass(a,candidate,seconds);
    if(priority){blocked=false;a.holdReason=null;}
    if(c.j.signal&&phase.vehicle===2&&candidate.rank===2&&distance<2&&!s.owners.has(a)&&exitRoom(a).ok){
      a.turnGreenWait=(a.turnGreenWait||0)+Math.max(0,Math.min(.25,seconds-(a.turnGreenAt??seconds)));a.turnGreenAt=seconds;
      if(a.turnGreenWait>=12&&!s.forced)s.forced=a;
    }else {a.turnGreenAt=seconds;if(phase.vehicle!==2)a.turnGreenWait=0;}
    // prepare() releases once per tick. Synthetic direct limit callers may also
    // observe an owner that has physically cleared; conflict checks skip it.
    for(const owner of s.owners){
      if(priority)break;
      if(owner===a)continue;const om=s.movements.get(owner),hit=om&&conflicts.conflict(om,candidate);
      const pos=movementPosition(owner,om);
      if(hit&&(hit.following?(om.approach===candidate.approach&&pos<0||conflicts.followBound(om,candidate,pos)<movementPosition(a,candidate)+.5):pos<hit.pA+(hit.body?.5:vehicleHalfLength(owner)+1))){blocked=true;a.holdReason='conflict';a.conflictBlocker=owner;break;}
    }
    if(s.forced&&(s.forced.kill||!exitRoom(s.forced).ok||signalPhase(controls.get(s.forced.e*2+s.forced.dir),seconds).vehicle!==2))s.forced=null;
    if(!priority&&!blocked&&s.forced&&s.forced!==a&&candidate.approach!==s.forced.e*2+s.forced.dir&&movementConflict(candidate,movementOf(s.forced,c))){blocked=true;a.holdReason='forcedGap';a.yieldBlocker=s.forced;}
    if(!priority&&!blocked&&c.j.signal&&candidate.rank===2&&s.forced!==a) {
      const incoming=s.approaching.find(b=>{
        if(b===a||b.controlPassed||b.e===a.e&&b.dir===a.dir||b!==queues.get(b.e*2+b.dir))return false;
        const bc=controls.get(b.e*2+b.dir);if(!bc||bc.j!==c.j||signalPhase(bc,seconds).vehicle!==2)return false;
        return bc.stop-b.s<Math.max(8,b.v*4)&& (b.v>.5||bc.stop-b.s<3&&!b.signalWaiting)&&movementOf(b,bc).rank===1&&movementConflict(candidate,movementOf(b,bc));
      });
      if(incoming){a.permWait=(a.permWait||0)+Math.max(0,Math.min(.25,seconds-(a.permAt??seconds)));a.permAt=seconds;
        if(a.permWait>=12&&exitRoom(a).ok)s.forced=a;else {blocked=true;a.holdReason='yield';a.yieldBlocker=incoming;}}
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
    if(!priority&&!c.j.signal && !s.owners.has(a)) {
      yieldBlocked=s.elected ? !s.elected.has(a) : false;
    }
    // Signalized junctions never serialize both greens through the old 40 s starvation override.
    if(yieldBlocked){blocked=true;if(!a.holdReason)a.holdReason='unsigYield';}
    // A stopped non-owner can occupy a turn's physical envelope even before
    // its own line. Granting through that body makes it wait for its owner
    // while the owner rolls back against it. Wait before acquiring ownership.
    if(!blocked&&distance<2&&!s.owners.has(a))for(const b of s.approaching){
      if(b===a||b.kill||s.owners.has(b)||b.v>.5||!b.signalWaiting)continue;
      if(b.e===a.e&&b.dir===a.dir)continue; // lane following and swept grant order resolve these
      if(conflicts.blockedPath(candidate,movementPosition(a,candidate),b)){blocked=true;a.holdReason='occupiedPath';a.pathBlocker=b;break;}
    }
    if(distance<2 && !blocked && (a.lim ?? Infinity)>.1) {
      // One conflicting movement at a time, released by position, never by a ghost timer.
      s.owner=a;if(c.j.merge)s.lastMergeApproach=candidate.approach;
      if(!s.owners.has(a)) {
        freezeLane(a);
        commitRoute(a);
        a.movement={...candidate,grantAt:seconds,grantOrder:++grantOrder,active:true,junction:c.j,progress:0,lastRef:a.e*2+a.dir};
        a.mergeOrders=[];
        for(const leader of s.owners){const lm=s.movements.get(leader),hit=conflicts.conflict(lm,a.movement);
          if(hit?.following)a.mergeOrders.push({leader,movement:a.movement,leaderMovement:lm});
        }
        a.exitSlot={lane:candidate.exitLane,lat:candidate.exitLat,ref:candidate.next};
        if(a.next)a.next.lane=candidate.exitLane;
        s.owners.add(a);s.movements.set(a,a.movement);
        const storage=exitRoom(a);if(storage.ok)reserve(a,{next:storage.ref,lane:storage.lane,lat:storage.lat});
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
  function safeToCross(c,agents,w) {
    return !agents.some(a=>{
      if(a.type==='walk'||Math.hypot(a.x-c.j.x,a.z-c.j.z)>=c.j.rad+8+a.v*4)return false;
      const seconds=trafficNow();
      if(!w||(a.v||0)>=.1||(a.stationary||0)<GRIDLOCK.M1_S||!reachesWalker(a,w,seconds))return true;
      let pairs=walkPairs.get(a);if(!pairs)walkPairs.set(a,pairs=new WeakSet());
      if(!pairs.has(w)){pairs.add(w);walkYielders.add(a);logGrid('walk',[a,w],seconds,c.j);}
      return false;
    });
  }
  let breakerAt=-Infinity,prepared=false;
  function prepare(agents, seconds = trafficNow()) {
    prepared=true;
    queues.clear();tails.clear();loads.clear();roadVehicles.clear();laneTails.clear();laneFronts.clear();occupancy.clear();
    for(const [a,m] of pending){if(a.kill||a.e*2+a.dir===m.next&&!internal(m.next)||a.next?.blocked)releasePending(a);}
    for(const s of state.values()){s.approaching.length=0;if(s.progressAt==null||seconds<s.progressAt)s.progressAt=seconds;}
    for(const a of agents) {
      if(a.type==='walk')continue;
      const ref=a.e*2+a.dir;let vehicles=roadVehicles.get(ref);if(!vehicles)roadVehicles.set(ref,vehicles=[]);vehicles.push(a);
      const key=a.e*2+a.dir, front=queues.get(key), tail=tails.get(key);loads.set(key,(loads.get(key)||0)+1);
      // s increases toward the edge end; the largest s is the vehicle
      // nearest the junction and therefore the relevant queue front.
      if(!front || a.s>front.s||a.s===front.s&&a.audioId<front.audioId)queues.set(key,a);
      if(!tail || a.s<tail.s)tails.set(key,a);
      const lk=laneKey(key,laneOf(a,graph.edges[a.e],a.dir)),lt=laneTails.get(lk);
      if(!lt||a.s<lt.s)laneTails.set(lk,a);
      const lf=laneFronts.get(lk);if(!lf||a.s>lf.s||a.s===lf.s&&a.audioId<lf.audioId)laneFronts.set(lk,a);
      occupancy.set(lk,(occupancy.get(lk)||0)+2*vehicleHalfLength(a)+1.5);
      const c=controls.get(a.e*2+a.dir);
      if(c && c.stop-a.s>0 && c.stop-a.s<20){a.arrivedAt??=seconds;state.get(c.j).approaching.push(a);}else a.arrivedAt=null;
    }
    if(gridlock.active.size){gridlock.bodies=agents;finishGrid(agents);}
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

  return { controls, walkControls, limit, state, closedRoundabouts, walkTurnbackBoxes, safeToCross, prepare, loads, queues, tails, exitArm, uncontrolledApproaches, conflictTable, movementConflict, exitRoom, spawnAllowed, walkerSpawnAllowed, noteSpawn, pending, reserved, pendingByLane, release, internal, nearestBox, breakRings, ownersTowards, routeFor, commitRoute, movementOf, movementPosition, conflicts, waitGraph, findWaitCycles, ringChecks,precedes,mergeBound,gridlock };
}
