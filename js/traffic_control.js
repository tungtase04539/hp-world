import {vehicleLeft,vehicleWidth} from './traffic_lanes.js';
import { edgePoint } from './roadgraph.js';
import { signalPhase, signalState, mustStop, trafficNow, yieldsTo, vehicleHalfLength, directionAllowed, turnAllowed } from './traffic_rules.js';
import { createMovementConflicts } from './traffic_movements.js';
import { compoundBoxes, insideBox, boxDistance } from './traffic_boxes.js';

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
  const routeCache=new Map(),routeBoxIds=new Map([...state.keys()].map((j,i)=>[j,i]));
  const storageRegions=new Map();
  const discs=j=>j?.members?.length?j.members:j?[j]:[];
  const boxesTouch=(a,b)=>discs(a).some(p=>discs(b).some(q=>Math.hypot(p.x-q.x,p.z-q.z)<=p.rad+q.rad+4));
  for(const origin of state.keys()){
    const region=new Set([origin]);
    for(const j of region)for(const other of state.keys())if(!region.has(other)&&boxesTouch(j,other))region.add(other);
    storageRegions.set(origin,[...region].flatMap(discs));
  }
  function routeStorage(a,chain,j){
    const last=chain.at(-1),e=graph.edges[last.ref>>1],dir=last.ref&1;
    const release=Math.min(10,(a.rb||6)+(a.type==='car'?3:2),.8*e.L);
    if(e.L<release+body(a))return false;
    const ee=graph.edges[a.e],en=graph.edges[chain[0].ref>>1],entryLane=laneOf(a,ee,a.dir),exitLane=chain[0].lane;
    const pw=vehicleWidth(ee)/lanes(ee,a.dir),nw=vehicleWidth(en)/lanes(en,chain[0].ref&1),left=vehicleLeft(en)+exitLane*nw,half=a.type==='car'?1.05:.5;
    const entryLat=a.latCur??vehicleLeft(ee)+(entryLane+.5)*pw;
    const firstLat=Math.max(left+half+.15,Math.min(left+nw-half-.15,left+.5*nw+(entryLat-vehicleLeft(ee)-(entryLane+.5)*pw)*nw/pw));
    if(!Number.isFinite(firstLat))return false;
    const profile=routeProfile(a,chain,firstLat),lat=profile.at(-1).lat,point={};edgePoint(e,dir,e.L,point);
    const x=point.x-point.tz*lat,z=point.z+point.tx*lat,approach=controls.get(a.e*2+a.dir)?.j;
    for(const box of [...(storageRegions.get(j)||discs(j)),...(approach!==j?storageRegions.get(approach)||discs(approach):[])]){
      const dx=box.x-x,dz=box.z-z;
      const along=Math.max(0,Math.abs(dx*point.tx+dz*point.tz)-vehicleHalfLength(a)-1);
      const side=Math.max(0,Math.abs(-dx*point.tz+dz*point.tx)-(a.type==='car'?1:.48)-.3);
      if(along*along+side*side<=(box.rad+2)*(box.rad+2))return false;
    }
    return true;
  }
  function routeFor(a,next=a.next){
    if(!next||next.blocked)return null;
    const first=next.e*2+next.dir,j=starts.get(first),entryLane=laneOf(a,graph.edges[next.e],next.dir);
    const key=[a.e,a.dir,first,entryLane,laneOf(a,graph.edges[a.e],a.dir),a.type,a.kind,vehicleHalfLength(a),a.rb||6,a.latCur,routeBoxIds.get(j),routeBoxIds.get(controls.get(a.e*2+a.dir)?.j)].join(':');
    if(routeCache.has(key))return routeCache.get(key);
    let visits=0;
    function search(ref,lane,prior,seen){
      if(prior.length>=12||++visits>64)return null;
      const e=graph.edges[ref>>1],dir=ref&1,chain=[...prior,{ref,lane}],visited=new Set(seen);visited.add(ref>>1);
      const node=graph.nodes?.[dir?e.a:e.b];
      if((!node||!j||!insideBox(j,node.x,node.z,(j.members?.length||0)>1?2:0))&&e.L>=2*body(a)&&routeStorage(a,chain,j))return chain;
      if(!node)return null;
      const inBox=!!j&&insideBox(j,node.x,node.z,(j.members?.length||0)>1?2:0);
      const point={},nextPoint={};edgePoint(e,dir,e.L,point);const tx=point.tx,tz=point.tz,candidates=[];
      for(const nr of node.out){const ne=graph.edges[nr>>1],nd=nr&1;
        const returnToApproach=closedRoundabouts.has(j)&&e.traffic?.roundabout&&(nr>>1)===a.e&&nd!==a.dir&&!chain.some(link=>(link.ref>>1)===a.e);
        if(visited.has(nr>>1)&&!returnToApproach||!directionAllowed(ne,nd)||graph.terminal?.[nr>>1]?.[nd])continue;
        edgePoint(ne,nd,0,nextPoint);const cos=tx*nextPoint.tx+tz*nextPoint.tz,turn=tx*nextPoint.tz-tz*nextPoint.tx;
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
        candidates.push({nr,lane:candidateLane,score:sc});
      }
      candidates.sort((a,b)=>b.score-a.score);
      for(const candidate of candidates){
        const branch=chain.map(link=>({...link}));branch.at(-1).lane=candidate.lane;
        const result=search(candidate.nr,Math.min(candidate.lane,lanes(graph.edges[candidate.nr>>1],candidate.nr&1)-1),branch,visited);
        if(result)return result;
      }
      return null;
    }
    const chain=search(first,entryLane,[],new Set([a.e]));
    const result=chain?Object.freeze(chain.map(Object.freeze)):null;routeCache.set(key,result);return result;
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
  function exitRoom(a,next=a.next) {
    const chain=routeFor(a,next);if(!chain)return {ok:false,free:0,need:Infinity};
    const ee=graph.edges[a.e],en=graph.edges[next.e],entryLane=laneOf(a,ee,a.dir),exitLane=chain[0].lane;
    const pw=vehicleWidth(ee)/lanes(ee,a.dir),nw=vehicleWidth(en)/lanes(en,next.dir),left=vehicleLeft(en)+exitLane*nw,half=a.type==='car'?1.05:.5;
    const firstLat=Math.max(left+half+.15,Math.min(left+nw-half-.15,left+.5*nw+(a.latCur-vehicleLeft(ee)-(entryLane+.5)*pw)*nw/pw));
    const profile=routeProfile(a,chain,firstLat),aw=a.type==='car'?1:.48;let result;
    for(let i=0;i<chain.length;i++){
      const {ref,lane}=chain[i],e=graph.edges[ref>>1],lat=profile[i].lat;
      const release=Math.min(10,(a.rb||6)+(a.type==='car'?3:2),.8*e.L),need=i===chain.length-1?release+body(a):Math.min(e.L-1,body(a));
      let free=e.L,tail=null;
      for(const b of roadVehicles.get(ref)||[]){
        if(b===a)continue;
        // Until its rear clears the curve, a body can sweep across a neighbour's lateral band.
        if(b.s>(b.prevRb||6)+vehicleHalfLength(b)+1&&Math.abs(lat-b.latCur)>=aw+(b.type==='car'?1:.48)+.3)continue;
        const room=b.s-vehicleHalfLength(b);if(room<free){free=room;tail=b;}
      }
      for(let ln=0;ln<lanes(e,ref&1);ln++)for(const b of pendingByLane.get(laneKey(ref,ln))||[]){
        if(b===a)continue;const bm=pending.get(b);
        if(bm?.lat!=null&&Math.abs(lat-bm.lat)>=aw+(b.type==='car'?1:.48)+.3)continue;
        free-=body(b);
      }
      result={ok:free>=need,free,need,tail,ref,lane,lat};if(!result.ok)return result;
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
  // Read-only band geometry. The admission probe owns its arrays and points;
  // it does not populate the simulation's geometry caches or agent fields.
  function entryLanePoint(e,dir,s,lat){
    const point={};edgePoint(e,dir,s,point);
    const n=e.xs.length,u=dir?e.L-s:s;
    if(n<3||u<=0||u>=e.L){point.x-=point.tz*lat;point.z+=point.tx*lat;return point;}
    const offsets=new Float64Array(n*2);let px=0,pz=0;
    for(let i=0;i<n-1;i++){
      const length=e.cum[i+1]-e.cum[i],tx=(e.xs[i+1]-e.xs[i])/length,tz=(e.zs[i+1]-e.zs[i])/length;
      if(!i){offsets[0]=-tz;offsets[1]=tx;}else{
        const denominator=Math.max(.01,1+px*tx+pz*tz);let mx=-(pz+tz)/denominator,mz=(px+tx)/denominator;
        const scale=Math.min(1,2/Math.hypot(mx,mz));mx*=scale;mz*=scale;offsets[i*2]=mx;offsets[i*2+1]=mz;
      }
      if(i===n-2){offsets[(n-1)*2]=-tz;offsets[(n-1)*2+1]=tx;}px=tx;pz=tz;
    }
    let lo=0,hi=n-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(e.cum[mid]<=u)lo=mid;else hi=mid;}
    const fraction=(u-e.cum[lo])/(e.cum[hi]-e.cum[lo]),lateral=dir?-lat:lat;
    point.x+=lateral*(offsets[lo*2]*(1-fraction)+offsets[hi*2]*fraction);
    point.z+=lateral*(offsets[lo*2+1]*(1-fraction)+offsets[hi*2+1]*fraction);return point;
  }
  function entryTurnPoint(before,bd,after,ad,u,radius,bl,al){
    const r=Math.max(.5,radius),t=Math.max(0,Math.min(1,(u+r)/(2*r))),v=1-t,a={},b={};
    edgePoint(before,bd,before.L,a);edgePoint(after,ad,0,b);
    const p=entryLanePoint(before,bd,before.L-r,bl),q=entryLanePoint(after,ad,r,al),dot=a.tx*b.tx+a.tz*b.tz,det=a.tx*b.tz-a.tz*b.tx;
    if(dot<-.95&&bl*al>0){const half=(Math.abs(bl)+Math.abs(al))/2,angle=Math.PI*t,side=bl<0?-1:1;
      return {x:(p.x+q.x)/2-a.tz*half*side*Math.cos(angle)+a.tx*half*Math.sin(angle),z:(p.z+q.z)/2+a.tx*half*side*Math.cos(angle)+a.tz*half*Math.sin(angle)};}
    if(Math.abs(det)>.05){const ax=a.x-a.tz*bl,az=a.z+a.tx*bl,bx=b.x-b.tz*al,bz=b.z+b.tx*al;
      const along=((bx-ax)*b.tz-(bz-az)*b.tx)/det,cx=ax+along*a.tx,cz=az+along*a.tz;
      if((cx-p.x)*a.tx+(cz-p.z)*a.tz>=0&&(q.x-cx)*b.tx+(q.z-cz)*b.tz>=0&&Math.hypot(cx-ax,cz-az)<r*3)return {x:v*v*p.x+2*v*t*cx+t*t*q.x,z:v*v*p.z+2*v*t*cz+t*t*q.z};
    }
    const h=2*r/3;return {x:v*v*v*p.x+3*v*v*t*(p.x+a.tx*h)+3*v*t*t*(q.x-b.tx*h)+t*t*t*q.x,z:v*v*v*p.z+3*v*v*t*(p.z+a.tz*h)+3*v*t*t*(q.z-b.tz*h)+t*t*t*q.z};
  }
  function entryBand(m,index,from=0){
    const link=m.chain[index],profile=m.profile[index],e=graph.edges[link.ref>>1],dir=link.ref&1;
    const previous=index?m.chain[index-1]:{ref:m.approach},previousLat=index?m.profile[index-1].lat:m.entryLat,next=m.chain[index+1],nextProfile=m.profile[index+1];
    const point=s=>{
      if(next&&s>e.L-nextProfile.radius)return entryTurnPoint(e,dir,graph.edges[next.ref>>1],next.ref&1,s-e.L,nextProfile.radius,profile.lat,nextProfile.lat);
      if(s<profile.radius)return entryTurnPoint(graph.edges[previous.ref>>1],previous.ref&1,e,dir,s,profile.radius,previousLat,profile.lat);
      return entryLanePoint(e,dir,s,profile.lat);
    };
    const band=[];
    for(let s=Math.max(0,from);s<e.L+.49;s+=.5){const at=Math.min(e.L,s),p=point(at),q=point(at+.05),length=Math.hypot(q.x-p.x,q.z-p.z);
      if(length>1e-8)band.push({x:p.x,z:p.z,tx:(q.x-p.x)/length,tz:(q.z-p.z)/length});}
    return band;
  }
  function entryBandsOverlap(A,B,a,b){
    const al=vehicleHalfLength(a)+.5,bl=vehicleHalfLength(b)+.5,aw=(a.type==='car'?1:.48)+.3,bw=(b.type==='car'?1:.48)+.3,broad=al+bl+aw+bw;
    for(const p of A)for(const q of B){const dx=q.x-p.x,dz=q.z-p.z;if(Math.abs(dx)>broad||Math.abs(dz)>broad)continue;
      const parallel=Math.abs(p.tx*q.tx+p.tz*q.tz),cross=Math.abs(p.tx*q.tz-p.tz*q.tx);
      if(Math.abs(dx*p.tx+dz*p.tz)<al+bl*parallel+bw*cross&&Math.abs(-dx*p.tz+dz*p.tx)<aw+bl*cross+bw*parallel&&
        Math.abs(dx*q.tx+dz*q.tz)<bl+al*parallel+aw*cross&&Math.abs(-dx*q.tz+dz*q.tx)<bw+al*cross+aw*parallel)return true;}
    return false;
  }
  function entryStorageBlocker(a,m){
    if(!m.chain?.length||!m.profile?.length)return null;
    const competitors=new Set();
    for(const link of m.chain)for(const ref of [link.ref,link.ref^1])for(const b of roadVehicles.get(ref)||[])if(b!==a&&!b.kill)competitors.add(b);
    for(const b of pending.keys())if(b!==a&&!b.kill&&b.movement?.active)competitors.add(b);
    for(let i=0;i<m.chain.length;i++){
      const link=m.chain[i],e=graph.edges[link.ref>>1],profile=m.profile[i];let A;
      for(const b of competitors){
        const bm=b.movement,ref=b.e*2+b.dir,current=m.chain[i].ref===ref;
        const bi=bm?.chain?.findIndex(v=>v.ref===link.ref)??-1,actualIndex=bm?.chain?.findIndex(v=>v.ref===ref)??-1;
        const release=Math.min(10,(a.rb||6)+(a.type==='car'?3:2),.8*e.L);
        const short=e.L<release+body(a)||e.L<2*Math.max(profile.radius,bm?.profile?.[bi]?.radius||0)+vehicleHalfLength(a)+vehicleHalfLength(b)+1.5;
        if(short&&bi>=0&&bm.active&&bm.profile?.[bi]&&(ref===bm.approach||actualIndex>=0&&actualIndex<=bi)){
          A??=entryBand(m,i);const B=entryBand(bm,bi,actualIndex===bi?b.s:0);
          if(entryBandsOverlap(A,B,a,b))return b;
        }
        if(current&&b.v<.1&&b.s<(b.prevRb||6)+vehicleHalfLength(b)+1){
          A??=entryBand(m,i);if(entryBandsOverlap(A,[{x:b.x,z:b.z,tx:Math.sin(b.h),tz:Math.cos(b.h)}],a,b))return b;
        }
        // An opposing body beyond the bend is compatible. Only intersecting
        // remaining physical bands exclude the later junction admission.
        if(!e.oneway&&e.xs.length>2&&ref===(link.ref^1)&&vehicleWidth(e)<2*((a.type==='car'?1:.48)+(b.type==='car'?1:.48)+.3)){
          const opposite={approach:ref,entryLat:b.latCur,chain:[{ref,lane:b.lane||0}],profile:[{ref,lane:b.lane||0,lat:b.latCur,radius:0}]};
          A??=entryBand(m,i);if(entryBandsOverlap(A,entryBand(opposite,0,b.s),a,b))return b;
        }
      }
    }
    return null;
  }
  function limit(a, seconds = trafficNow()) {
    if(a.type==='walk') return Infinity;
    a.conflictBlocker=null;a.yieldBlocker=null;a.pathBlocker=null;
    const c=controls.get(a.e*2+a.dir); if(!c) {a.stopAt=Infinity;return Infinity;}
    const front=vehicleHalfLength(a)+.2, distance=c.stop-front-.5-a.s;
    // A vehicle committed past the line clears the junction even if the phase changes.
    if(a.controlPassed===c) {a.stopAt=Infinity;return Infinity;}
    if(distance < -.5) {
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
    if(c.j.signal&&phase.vehicle===2&&candidate.rank===2&&distance<2&&!s.owners.has(a)&&exitRoom(a).ok){
      a.turnGreenWait=(a.turnGreenWait||0)+Math.max(0,Math.min(.25,seconds-(a.turnGreenAt??seconds)));a.turnGreenAt=seconds;
      if(a.turnGreenWait>=12&&!s.forced)s.forced=a;
    }else {a.turnGreenAt=seconds;if(phase.vehicle!==2)a.turnGreenWait=0;}
    // prepare() releases once per tick. Synthetic direct limit callers may also
    // observe an owner that has physically cleared; conflict checks skip it.
    for(const owner of s.owners){
      if(owner===a)continue;const om=s.movements.get(owner),hit=om&&conflicts.conflict(om,candidate);
      const pos=movementPosition(owner,om);
      if(hit&&(hit.following?(om.approach===candidate.approach&&pos<0||conflicts.followBound(om,candidate,pos)<movementPosition(a,candidate)+.5):pos<hit.pA+(hit.body?.5:vehicleHalfLength(owner)+1))){blocked=true;a.holdReason='conflict';a.conflictBlocker=owner;break;}
    }
    if(s.forced&&(s.forced.kill||!exitRoom(s.forced).ok||signalPhase(controls.get(s.forced.e*2+s.forced.dir),seconds).vehicle!==2))s.forced=null;
    if(!blocked&&s.forced&&s.forced!==a&&candidate.approach!==s.forced.e*2+s.forced.dir&&movementConflict(candidate,movementOf(s.forced,c))){blocked=true;a.holdReason='forcedGap';a.yieldBlocker=s.forced;}
    if(!blocked&&c.j.signal&&candidate.rank===2&&s.forced!==a) {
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
    if(!c.j.signal && !s.owners.has(a)) {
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
    if(!blocked&&distance<2&&!s.owners.has(a)){
      const blocker=entryStorageBlocker(a,candidate);
      if(blocker){blocked=true;a.holdReason='entryFull';a.pathBlocker=blocker;}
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
  function safeToCross(c,agents) {
    return !agents.some(a=>a.type!=='walk' && Math.hypot(a.x-c.j.x,a.z-c.j.z)<c.j.rad+8+a.v*4);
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

  return { controls, walkControls, limit, state, closedRoundabouts, walkTurnbackBoxes, safeToCross, prepare, loads, queues, tails, exitArm, uncontrolledApproaches, conflictTable, movementConflict, exitRoom, spawnAllowed, walkerSpawnAllowed, noteSpawn, pending, reserved, pendingByLane, release, internal, nearestBox, breakRings, ownersTowards, routeFor, commitRoute, movementOf, movementPosition, conflicts, waitGraph, findWaitCycles, ringChecks,precedes,mergeBound };
}
