// Exploratory trajectory/ownership trace. Never supplies headline D metrics.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {Scene,PerspectiveCamera} from 'three';
const [root,seedArg,xArg,zArg,secondsArg,out]=process.argv.slice(2),seed=+seedArg,x=+xArg,z=+zArg,seconds=+secondsArg;
const url=f=>pathToFileURL(path.join(root,'js',f)).href,temp=fs.mkdtempSync(path.join(os.tmpdir(),'cd7-trace-'));
const code=fs.readFileSync(path.join(root,'js/traffic.js'),'utf8').replace(/from '\.\/([^']+)'/g,(_,f)=>`from '${url(f)}'`)+'\nexport function reseed(s){_seed=s>>>0;}\n';
const modulePath=path.join(temp,'traffic.mjs');fs.writeFileSync(modulePath,code);
process.on('exit',()=>fs.rmSync(temp,{recursive:true,force:true}));
const {createTraffic,reseed}=await import(pathToFileURL(modulePath)),rules=await import(url('traffic_rules.js'));
const {buildRoadNet}=await import(url('roadnet.js')),{ROADS_DT}=await import(url('mapdata.js'));
const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(url('roadmarks.js'));
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
let now=0;rules.setTrafficClock(()=>now*1000);if(seedArg!=='production')reseed(seed);
const traffic=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net}),jc=traffic.junctionControl;
const wide=process.env.CD7_WIDE==='1';
const camera=new PerspectiveCamera(wide?70:55,16/9,.1,2000);camera.position.set(x,wide?170:8.5,z+(wide?20:12));camera.lookAt(x,wide?2:4,z);const player={x,z,y:100};
const start=+(process.env.CD7_TRACE_START||0),end=+(process.env.CD7_TRACE_END||seconds),ids=new Set((process.env.CD7_TRACE_IDS||'').split(',').filter(Boolean).map(Number));
const crossingChecks=[];
if(process.env.CD7_TRACE_CROSSINGS==='1'){
  const original=jc.safeToCross;
  jc.safeToCross=(c,agents,path)=>{
    const clear=original(c,agents,path);
    if(path?.length>=4&&now>=start&&now<=end)crossingChecks.push({now,center:[c.j.x,c.j.z],radius:c.j.rad,clear,path:[...path],
      vehicles:agents.filter(a=>a.type!=='walk'&&!a.kill&&Math.hypot(a.x-c.j.x,a.z-c.j.z)<c.j.rad+8+a.v*4).map(a=>({
        id:a.audioId,type:a.type,kind:a.kind,x:a.x,z:a.z,h:a.h,v:a.v,e:a.e,dir:a.dir,s:a.s,halfLength:rules.vehicleHalfLength(a),
        pedestrian:a.kinematicBlocker?.type==='walk'?a.kinematicBlocker.audioId:null}))});
    return clear;
  };
}
const capacityMode=process.env.CD7_TRACE_CAPACITY==='1';
const fields=['audioId','type','kind','e','dir','s','x','z','h','v','lim','latCur','lane','routeLane','rb','prevRb','prevLat','stationary','holdReason','signalWaiting','arrivedAt','stopAt','curveStopAt','frozenAt','next','prev','exitSlot'];
const pointers=['leader','rollbackBlocker','slotBlocker','kinematicBlocker','mergeBlocker','conflictBlocker','pathBlocker','yieldBlocker'];
const roads=new Map();
function detail(a){const r=Object.fromEntries(fields.map(k=>[k,a[k]]));r.controlPassed=a.controlPassed&&{stop:a.controlPassed.stop,center:[a.controlPassed.j.x,a.controlPassed.j.z]};
  if(a.type==='walk'){
    const wc=jc.walkControls.get(a.e*2+a.dir)||jc.controls.get(a.e*2+a.dir);
    r.walk={side:a.side,walkV:a.walkV,lat01:a.lat01,crossDone:a.crossDone,crossing:a.crossing,
      mouthCross:a.mouthCross&&{e:a.mouthCross.e,margin:a.mouthCross.margin},
      control:wc&&{stop:wc.stop,signal:wc.j.signal,center:[wc.j.x,wc.j.z],radius:wc.j.rad,
        radialClear:jc.safeToCross(wc,traffic.agents),phase:rules.signalState(wc)}};
  }
  r.movement=a.movement&&{...a.movement,junction:a.movement.junction&&[a.movement.junction.x,a.movement.junction.z]};
  const c=jc.controls.get(a.e*2+a.dir);
  r.control=c&&{stop:c.stop,center:[c.j.x,c.j.z],radius:c.j.rad,owners:[...jc.state.get(c.j).owners].map(b=>b.audioId)};
  if(a.next){const room=jc.exitRoom(a);r.room={...room,tail:room.tail?.audioId};r.route=jc.routeFor(a);
    const compact=b=>({id:b.audioId,type:b.type,e:b.e,dir:b.dir,s:b.s,lat:b.latCur});
    r.roomPending=[...jc.pending].filter(([b,m])=>b!==a&&m.next===room.ref).map(([b,m])=>({...compact(b),reservedLat:m.lat}));
    r.roomTraffic=traffic.agents.filter(b=>b!==a&&b.type!=='walk'&&b.e*2+b.dir===room.ref).map(compact);
    const box=room.ref==null?null:jc.internal(room.ref);r.roomInternal=box&&[box.x,box.z];
  }
  r.reservation=jc.pending.get(a)&&{...jc.pending.get(a),junction:undefined};
  for(const ei of [a.e,a.next?.e])if(ei!=null&&!roads.has(ei)){
    const e=traffic.graph.edges[ei];roads.set(ei,{id:ei,L:e.L,hw:e.hw,oneway:e.oneway,traffic:e.traffic,
      points:Array.from(e.xs,(x,k)=>[x,e.zs[k]]),ends:[e.a,e.b].map(id=>traffic.graph.nodes[id])});
  }
  r.blockers=Object.fromEntries(pointers.map(k=>[k,a[k]?.audioId]));
  r.orders=a.mergeOrders?.map(o=>({leader:o.leader.audioId,grant:o.movement.grantAt,approach:o.movement.approach,
    leaderMovement:{...o.leaderMovement,junction:o.leaderMovement.junction&&[o.leaderMovement.junction.x,o.leaderMovement.junction.z]}}));return structuredClone(r);}
const result={root,seed:seedArg==='production'?'production':seed,tier:+process.env.HP_TIER,wide,center:[x,z],seconds,start,end,frames:[],cycles:[],maxStationary:0};
let previous='';
for(let f=0;f<seconds*20;f++){
  now=f*.05;traffic.update(.05,now,player,camera.position,camera);
  for(const a of traffic.agents)result.maxStationary=Math.max(result.maxStationary,a.stationary||0);
  if(now<start||now>end)continue;
  const cycles=jc.findWaitCycles(traffic.agents),key=cycles.map(c=>c.map(a=>a.audioId).join(',')).join(';');
  if(key&&key!==previous)result.cycles.push({now,cycles:cycles.map(c=>c.map(detail))});
  if(f%20===0||key!==previous){
    const chosen=new Set(traffic.agents.filter(a=>{
      if(ids.has(a.audioId))return true;
      const c=jc.controls.get(a.e*2+a.dir);
      return capacityMode&&a.holdReason==='exitFull'&&a.v<=.5&&c?.j.signal&&c.stop-a.s<6&&rules.signalPhase(c,now).vehicle===2;
    }));
    for(const a of chosen){for(const k of pointers)if(a[k])chosen.add(a[k]);for(const o of a.mergeOrders||[])chosen.add(o.leader);}
    result.frames.push({now,agents:[...chosen].map(detail)});
  }previous=key;
}
result.roads=[...roads.values()];if(crossingChecks.length)result.crossingChecks=crossingChecks;
fs.writeFileSync(out,zlib.gzipSync(JSON.stringify(result)));console.log(JSON.stringify({max:result.maxStationary,frames:result.frames.length,cycles:result.cycles.length}));
