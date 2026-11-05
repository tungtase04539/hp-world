// Read-only long-owner cause sampler; same harness population as cd12b/diagnose.
import fs from 'node:fs';import zlib from 'node:zlib';import {pathToFileURL} from 'node:url';
import {Scene,PerspectiveCamera} from 'three';
import {observeOwners,bodyInBox} from '../cd12b/owners.mjs';
import {makeGeometry} from './geometry.mjs';
import {writeGzip} from '../traffic_cd8_stream.mjs';
const [root,out,indexArg]=process.argv.slice(2),index=Number(indexArg),R=pathToFileURL(root+'/js/').href;
const {buildRoadNet}=await import(R+'roadnet.js'),{ROADS_DT}=await import(R+'mapdata.js'),marks=await import(R+'roadmarks.js'),rules=await import(R+'traffic_rules.js');
const plan=JSON.parse(zlib.gunzipSync(fs.readFileSync('/work/evidence/plan.json.gz'))).plan;
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,...marks,MARKS:marks.ROAD_MARK_EVIDENCE}),world={groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net};
let now=0;rules.setTrafficClock(()=>now*1000);
const {createTraffic:initial}=await import(R+'traffic.js');initial(new Scene(),world);
const {createTraffic}=await import(R+'traffic.js?cd6bubble='+index),t=createTraffic(new Scene(),world),jc=t.junctionControl,owners=observeOwners(t,{rules});
const [x,z]=plan[index].center,player={x,z,y:100},camera=new PerspectiveCamera(70,16/9,.1,2000);camera.position.set(x,170,z+20);camera.lookAt(x,2,z);
const geo=makeGeometry(t.graph,jc);
const samples=[],last=new WeakMap(),started=new Map(),closed=[];let cycleSamples=0,nativeMax=0;
const pose=a=>a&&({id:a.audioId,type:a.type,e:a.e,dir:a.dir,s:a.s,x:a.x,z:a.z,v:a.v,lim:a.lim,controlPassed:!!a.controlPassed,holdReason:a.holdReason});
const fields=['leader','kinematicBlocker','slotBlocker','rollbackBlocker','mergeBlocker','pathBlocker'];
function sample(){const cycles=jc.findWaitCycles(t.agents),live=new Set();
 for(const [j,s]of jc.state)for(const a of s.owners){const m=s.movements.get(a);if(!m)continue;live.add(m);let r=started.get(m);if(!r){r={id:a.audioId,start:Math.min(now,m.grantAt??now),end:now,junction:[j.x,j.z],samples:[]};started.set(m,r);}r.end=now;
 if(now-r.start<=120||now-(last.get(m)??-Infinity)<5-1e-7)continue;last.set(m,now);
 const room=jc.exitRoom(a),inCycles=cycles.filter(c=>c.includes(a)),committed=inCycles.some(c=>c.some(b=>!!b.controlPassed&&[...jc.state.values()].some(st=>st.owners.has(b))));
 const nonowner=fields.map(k=>a[k]).filter(b=>b&&!b.kill&&![...jc.state.values()].some(st=>st.owners.has(b))&&bodyInBox(j,b,rules.vehicleHalfLength(b),2)&&geo.hits(a,m,[{x:b.x-Math.sin(b.h)*rules.vehicleHalfLength(b),z:b.z-Math.cos(b.h)*rules.vehicleHalfLength(b)},{x:b.x+Math.sin(b.h)*rules.vehicleHalfLength(b),z:b.z+Math.cos(b.h)*rules.vehicleHalfLength(b)}]).hits.length);
 const storage=!room.ok&&Number.isFinite(room.need)&&(a.holdReason==='exitFull'||room.tail&&fields.some(k=>a[k]===room.tail));
 const stopped=a.v<=.1;const classification=!stopped?'S4':committed?'S2':nonowner.length?'S3':storage?'S1':'S4';
 const v={time:now,owner:pose(a),junction:[j.x,j.z],class:classification,conditions:{stopped,committedCycle:committed,storage,nonownerPath:nonowner.length>0},bodyMargin2:bodyInBox(j,a,rules.vehicleHalfLength(a),2),blockers:Object.fromEntries(fields.map(k=>[k,pose(a[k])||null])),exit:{ok:room.ok,free:room.free,need:room.need,ref:room.ref,tail:pose(room.tail)||null},cycles:inCycles.map(c=>c.map(pose)),waitGraph:[...(jc.waitGraph.get(a)||[])].map(pose),nonownerBodies:nonowner.map(pose)};r.samples.push(v);samples.push(v);
 }
 for(const [m,r]of started)if(!live.has(m)){r.end=now;if(r.end-r.start>120)closed.push(r);started.delete(m);}
}
const prepare=jc.prepare;jc.prepare=function(...args){const v=prepare.apply(jc,args);sample();return v;};
const frames=Number(process.env.CD12D_FRAMES||36000);
for(let f=0;f<frames;f++){now=f*.05;t.update(.05,now,player,camera.position,camera);for(const a of t.agents)if(a.type!=='walk')nativeMax=Math.max(nativeMax,a.stationary||0);cycleSamples+=jc.findWaitCycles(t.agents).length;}
const metric=owners.output(),episodes=[...closed,...[...started.values()].filter(r=>r.end-r.start>120)];
for(const r of episodes){const canonical=metric.episodes.find(e=>e.id===r.id&&Math.hypot(e.junction.x-r.junction[0],e.junction.z-r.junction[1])<.01&&Math.abs(e.start-r.start)<1);if(canonical){r.sampledStart=r.start;r.sampledEnd=r.end;r.start=canonical.start;r.end=canonical.end;}else r.unmatched=true;}
const classes=Object.fromEntries(['S1','S2','S3','S4'].map(k=>[k,{owners:0,ownerSeconds:0,samples:0,postThresholdSeconds:0}]));
for(const r of episodes){const counts={};for(let i=0;i<r.samples.length;i++){const v=r.samples[i],end=r.samples[i+1]?.time??r.end;counts[v.class]=(counts[v.class]||0)+1;classes[v.class].samples++;classes[v.class].postThresholdSeconds+=Math.max(0,end-v.time);}const maximum=Math.max(0,...Object.values(counts));r.tiedClasses=Object.keys(counts).filter(k=>counts[k]===maximum);r.class=r.tiedClasses.length===1?r.tiedClasses[0]:'S4';classes[r.class].owners++;classes[r.class].ownerSeconds+=r.end-r.start;}
await writeGzip(out,{source:root,tier:Number(process.env.HP_TIER||3),index,frames,nativeMax,cycleSamples,classification:'Stopped samples: S2 wait-cycle has a committed owner, else S3 recorded non-owner blocker intersects remaining swept path inside box, else S1 own exit full AND active storage dependency, else S4. Conditions retained to expose overlaps. Moving owner is S4. Modal owner ties go to S4 with tiedClasses retained. Full episode owner-seconds and sample-integrated post-threshold seconds are distinct.',classes,episodes,ownerMetric:metric});console.log(JSON.stringify({index,cycleSamples,nativeMax,classes}));
