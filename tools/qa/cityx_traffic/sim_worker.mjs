import fs from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {Scene,PerspectiveCamera,Frustum,Matrix4,Sphere,Vector3} from 'three';
import {createTraffic} from '../../../js/traffic.js';
import {installCityxTraffic} from '../../../js/cityx_traffic.js';
import {edgePoint,edgeY} from '../../../js/roadgraph.js';
import {signalState,setTrafficClock,vehicleHalfLength} from '../../../js/traffic_rules.js';
import {TIER} from '../../../js/device.js';
import {coreWorld} from './world.mjs';
import {loadPayload,inspectBody} from './payload.mjs';
import {sha} from './canonical.mjs';
import {unpublishedBody,redEntry,displacement} from './checks.mjs';
import {exerciseCorridors} from './corridors.mjs';
const [root,payload,secondsRaw,dtRaw,routes,out]=process.argv.slice(2),seconds=+secondsRaw,dt=+dtRaw;
const bytes=fs.readFileSync(root+'/content/cityx/traffic.json.gz'),data=JSON.parse(gunzipSync(bytes));
const report={tier:TIER,seed:+process.env.E5_SEED,seconds,dt,payload,sidecarSha:sha(bytes),pass:false,firstFailure:null,firstByKind:{},violations:{footprint:0,offCarriageway:0,displacement:0,residency:0,inViewVanish:0,red:0,seamStationary:0,walkerWait:0},coverage:{vehicles:0,walkers:0,steps:0,bodySweeps:0,surfaceGaps:0,cellChanges:0,signals:0,crossings:0,corridors:[],visibleRemovalChecks:0,residencyBodyChecks:0,signalApproaches:0},cpu:[],trace:[]};
const save=()=>fs.writeFileSync(out,JSON.stringify(report,null,2));save();
try{
 const loading=performance.now(),oracle=loadPayload(root,payload);report.payloadLoadMs=performance.now()-loading;report.inputs=oracle.hashes;
 const scene=new Scene(),world=coreWorld(),traffic=createTraffic(scene,world);oracle.attachCore(world.roadNet);oracle.attach(scene);oracle.cityx.publish([...oracle.cells.keys()]);
 const before=traffic.agents.map(a=>a.audioId),rng=traffic.__e5Observe().seed,start=performance.now();let now=0;setTrafficClock(()=>now*1000);
 const installed=await installCityxTraffic({scene,world,traffic,cityx:oracle.cityx,tier:TIER,fetchImpl:async()=>new Response(bytes)});report.installMs=performance.now()-start;
 if(!installed.enabled)throw Error(installed.reason);if(JSON.stringify(before)!==JSON.stringify(traffic.agents.map(a=>a.audioId))||rng!==traffic.__e5Observe().seed)throw Error('prefill identity/RNG changed');
 const camera=new PerspectiveCamera(55,16/9,.1,2000),centers=[[1730,-430],[1800,1400],[1132,1548],[-1721,133],[20,1600]],player={x:centers[0][0],z:centers[0][1],y:100};let centerIndex=0;camera.position.set(player.x,8.5,player.z+12);camera.lookAt(player.x,4,player.z);camera.updateMatrixWorld();report.coverage.observerCenters=centers;
 const fail=(kind,a,details)=>{report.violations[kind]++;const row={kind,id:a.audioId,type:a.type,e:a.e,dir:a.dir,s:a.s,x:a.x,y:a.y,z:a.z,t:now,details};report.firstFailure??=row;report.firstByKind[kind]??=row;};
 const seenVehicle=new Set(),seenWalk=new Set(),last=new Map(),signals=new Set(),crossings=new Set(),times=[];let lastStats=installed.stats();
 const stationary=new Map(),waiting=new Map(),signalPhases=new Map(),frustum=new Frustum(),viewMatrix=new Matrix4(),sphere=new Sphere(new Vector3(),2.5);
 const motionSamples=[];
 const residency={resident:oracle.resident,retiring:oracle.retiring,...data.parameters};
 let maxSeamStationary=0,maxWalkerWait=0;
 // Natural population uses the exact public update and published payloads. A fixed
 // observer catches disappearances; no sample filters can erase seam defects.
 for(let frame=0;frame<seconds/dt;frame++){
  now=frame*dt;if(frame&&frame%Math.max(1,Math.round(60/dt))===0){centerIndex=(centerIndex+1)%centers.length;[player.x,player.z]=centers[centerIndex];camera.position.set(player.x,8.5,player.z+12);camera.lookAt(player.x,4,player.z);camera.updateMatrixWorld();}
  const pre=new Map(traffic.agents.map(a=>[a.audioId,{audioId:a.audioId,type:a.type,x:a.x,y:a.y,z:a.z,s:a.s,e:a.e,dir:a.dir,h:a.h,vmax:a.vmax,walkV:a.walkV,acc:a.acc||0,next:a.next?.e,controlPassed:!!a.controlPassed}]));
  frustum.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const r of data.signals.renderers){const c=traffic.junctionControl.controls.get(r.ref),p=signalState(c);if(!signalPhases.has(r.ref))signalPhases.set(r.ref,new Set());signalPhases.get(r.ref).add(`${p.vehicle}:${p.walk}`);}
  globalThis.__e5StepTrace=[];const t=performance.now();traffic.update(dt,now,player,camera.position,camera);times.push(performance.now()-t);
  const integrated=new Map();for(const q of globalThis.__e5StepTrace){if(!integrated.has(q.id))integrated.set(q.id,[]);integrated.get(q.id).push(q);}
  let worstMotion=null,motionChecks=0;
  const stats=installed.stats(),states=new Map(stats.agents.map(a=>[a.id,a.state]));report.coverage.steps++;
  const currentIds=new Set(traffic.agents.map(a=>a.audioId));
  for(const [id,b]of pre)if(!currentIds.has(id)){
    report.coverage.visibleRemovalChecks++;sphere.center.set(b.x,(b.y??2)+1,b.z);
    if(Math.hypot(b.x-player.x,b.z-player.z)<stats.radii.DRAW_R&&frustum.intersectsSphere(sphere))fail('inViewVanish',b,{observer:{...player},frame});
  }
  for(const a of traffic.agents){if(states.get(a.audioId)!=='active'||Math.hypot(a.x,a.z)<1588)continue;
    (a.type==='walk'?seenWalk:seenVehicle).add(a.audioId);const prev=pre.get(a.audioId),old=last.get(a.audioId);
    if(old&&old.cell!==`${Math.floor(a.x/450)},${Math.floor(a.z/450)}`)report.coverage.cellChanges++;
    if(prev){const move=displacement(prev,a,dt,integrated.get(a.audioId)||[]);motionChecks++;const ratio=move.distance/move.maximum;if(!worstMotion||ratio>worstMotion.ratio)worstMotion={id:a.audioId,e:a.e,s:a.s,x:a.x,z:a.z,ratio,...move};if(move.violates)fail('displacement',a,move);}
    report.coverage.residencyBodyChecks++;const unpublished=unpublishedBody(a,residency);if(unpublished)fail('residency',a,unpublished);
    const e=traffic.graph.edges[a.e],issues=inspectBody(a,oracle,e);report.coverage.bodySweeps++;
    for(const issue of issues){if(issue.kind==='surfaceGap'){report.coverage.surfaceGaps++;continue;}fail(issue.kind,a,issue);}
    if(prev){const distance=Math.hypot(a.x-prev.x,a.z-prev.z);for(let k=1;k<Math.ceil(distance/.35);k++){const t=k/Math.ceil(distance/.35),q={...a,x:prev.x+t*(a.x-prev.x),z:prev.z+t*(a.z-prev.z)};for(const issue of inspectBody(q,oracle,e)){if(issue.kind==='surfaceGap'){report.coverage.surfaceGaps++;continue;}fail(issue.kind,a,{...issue,swept:true});}report.coverage.bodySweeps++;}}
    const c=traffic.junctionControl.controls.get(a.e*2+a.dir);if(c?.j.signal){signals.add(a.e*2+a.dir);report.coverage.signalApproaches++;if(redEntry(prev,a,c,signalState(c),vehicleHalfLength(a)))fail('red',a,{stop:c.stop,phase:signalState(c),before:prev,afterPassed:!!a.controlPassed});}
    if(Math.hypot(a.x,a.z)<=1849){
      let ep=stationary.get(a.audioId);if(!ep||Math.hypot(a.x-ep.x,a.z-ep.z)>.25){ep={x:a.x,z:a.z,since:now,failed:false};stationary.set(a.audioId,ep);}
      const age=now-ep.since;maxSeamStationary=Math.max(maxSeamStationary,age);if(age>60&&!ep.failed){fail('seamStationary',a,{seconds:age});ep.failed=true;}
    }else stationary.delete(a.audioId);
    if(a.type==='walk'){
      if(a.v<.05){let ep=waiting.get(a.audioId);if(!ep)waiting.set(a.audioId,ep={since:now,failed:false});const age=now-ep.since;maxWalkerWait=Math.max(maxWalkerWait,age);if(age>90&&!ep.failed){fail('walkerWait',a,{seconds:age,stillOpen:true});ep.failed=true;}}
      else waiting.delete(a.audioId);
    }
    if(a.crossing||a.mouthCross)crossings.add(a.audioId);
    last.set(a.audioId,{cell:`${Math.floor(a.x/450)},${Math.floor(a.z/450)}`});
  }
  if(frame%200===0){report.trace.push({frame,t:now,frameDt:dt,substeps:1,stats:{active:stats.active,retiring:stats.retiring,spawns:stats.spawns,rejected:stats.rejectedSteps,residency:stats.residencyViolations,signalCalls:stats.signalCalls},agents:traffic.agents.filter(a=>Math.hypot(a.x,a.z)>=1588).slice(0,12).map(a=>({id:a.audioId,type:a.type,x:a.x,z:a.z,e:a.e,s:a.s}))});report.peakHeap=Math.max(report.peakHeap||0,process.memoryUsage().heapUsed);report.peakRss=Math.max(report.peakRss||0,process.memoryUsage().rss);}
  lastStats=stats;
  motionSamples.push({frame,frameDt:dt,agentObservations:motionChecks,integratedSubsteps:globalThis.__e5StepTrace.length,worst:worstMotion});
 }
 report.coverage.vehicles=seenVehicle.size;report.coverage.walkers=seenWalk.size;report.coverage.signals=signals.size;report.coverage.crossings=crossings.size+lastStats.crossingCompleted;report.final=lastStats;
 report.coverage.signalPhaseSamples=[...signalPhases].map(([ref,phases])=>({ref,phases:[...phases]}));report.maxima={seamStationarySeconds:maxSeamStationary,walkerWaitSeconds:maxWalkerWait};report.openWalkerWaits=[...waiting].filter(([id])=>lastStats.agents.some(a=>a.id===id&&a.state==='active')).map(([id,s])=>({id,seconds:now-s.since}));
 report.unverified=['every matched crossing exercised','all-phase admission/conflict safety','real payload loader unload/restore/dispose races','elevated carriageway triangles'];
 const sortedTimes=[...times].sort((a,b)=>a-b);report.cpu={meanMs:times.reduce((a,b)=>a+b,0)/times.length,p95Ms:sortedTimes[Math.ceil(times.length*.95)-1],samples:times.length,peakHeap:report.peakHeap,peakRss:report.peakRss};
 fs.writeFileSync(out+'.samples.json.gz',gzipSync(JSON.stringify({updateMs:times,trace:report.trace,motion:motionSamples})));delete report.trace;
 report.coverage.corridors=await exerciseCorridors({data,bytes,oracle,tier:TIER,dt});setTrafficClock(()=>now*1000);
 report.coverage.corridorTraversalVerified=report.coverage.corridors.length===6&&report.coverage.corridors.every(c=>c.pass);
 if(!report.coverage.corridorTraversalVerified)report.unverified.push('complete corridor traversal');
 report.pass=report.unverified.length===0&&Object.values(report.violations).every(n=>n===0)&&report.coverage.vehicles>0&&report.coverage.walkers>0&&report.coverage.signals>0&&report.coverage.crossings>0&&report.coverage.cellChanges>0&&report.coverage.corridorTraversalVerified;
 oracle.cityx.dispose();report.disposed=installed.stats();
}catch(error){report.error=error.stack;}finally{save();console.log(JSON.stringify({pass:report.pass,firstFailure:report.firstFailure,error:report.error,coverage:report.coverage}));if(!report.pass)process.exitCode=1;}
