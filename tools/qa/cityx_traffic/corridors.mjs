// Forced route inputs over E5a's real directed paths. Placement happens once,
// before observation; every recorded displacement then comes from traffic.update.
import {Scene,PerspectiveCamera} from 'three';
import {createTraffic} from '../../../js/traffic.js';
import {installCityxTraffic} from '../../../js/cityx_traffic.js';
import {edgePoint,edgeY} from '../../../js/roadgraph.js';
import {vehicleLeft,vehicleWidth} from '../../../js/traffic_lanes.js';
import {setTrafficClock,signalState,vehicleHalfLength} from '../../../js/traffic_rules.js';
import {coreWorld} from './world.mjs';
import {inspectBody} from './payload.mjs';
import {displacement,redEntry,unpublishedBody} from './checks.mjs';
export async function exerciseCorridors({data,bytes,oracle,tier,dt}){
 const rows=[];
 for(const corridor of data.audit.corridors)for(const direction of ['outbound','inbound']){
  const path=corridor[direction],row={key:corridor.key,direction,path,stableWays:corridor.ways,crossings:[],samples:[],steps:0,pass:false};rows.push(row);
  const scene=new Scene(),world=coreWorld(),traffic=createTraffic(scene,world),cityx={stats:()=>oracle.cityx.stats(),collide:oracle.cityx.collide,topAt:oracle.cityx.topAt,dispose(){}};let now=0;setTrafficClock(()=>now*1000);
  const installed=await installCityxTraffic({scene,world,traffic,cityx,tier,fetchImpl:async()=>new Response(bytes)});
  if(!installed.enabled){row.failure={kind:'install',reason:installed.reason};continue;}
  try{
   const ref=path[0],e=traffic.graph.edges[ref>>1],dir=ref&1,s=Math.min(8,e.L*.2),p=edgePoint(e,dir,s,{}),lanes=Math.max(1,Math.min(6,dir?(e.traffic?.backward||(e.oneway?e.traffic?.lanes:Math.floor((e.traffic?.lanes||2)/2))):(e.traffic?.forward||(e.oneway?e.traffic?.lanes:Math.ceil((e.traffic?.lanes||2)/2))))||1),lane=lanes-1;
   const player={x:p.x,z:p.z,y:100},camera=new PerspectiveCamera(55,16/9,.1,2000);camera.position.set(p.x,8.5,p.z+12);camera.lookAt(p.x,3,p.z);camera.updateMatrixWorld();
   globalThis.__e5StepTrace=[];traffic.update(dt,0,player,camera.position,camera);row.warmupUpdates=1;
   const a=traffic.agents.find(a=>a.type==='bike'&&installed.stats().agents.find(v=>v.id===a.audioId)?.state==='active');
   if(!a)throw Error('No real vehicle spawned for corridor fixture');
   traffic.junctionControl.release(a);for(const state of traffic.junctionControl.state.values()){if(state.owner===a)state.owner=null;state.owners.delete(a);state.movements.delete(a);state.pedestrians.delete(a);}
   const width=vehicleWidth(e),left=vehicleLeft(e),lat=Math.max(left+.65,Math.min(e.hw-.65,left+(lane+.5)*width/lanes+width/lanes*.2));
   Object.assign(a,{e:ref>>1,dir,s,x:p.x-p.tz*lat,z:p.z+p.tx*lat,y:edgeY(e,dir,s)??2.11,h:Math.atan2(p.tx,p.tz),v:0,vmax:8,lim:8,drive01:.5,lat01:.5,latCur:lat,lane,lanes,pk:0,prev:null,next:null,renderPose:undefined,rollback:undefined,progressAt:undefined,acc:0,kill:false,controlPassed:null,controlMovement:null,movement:null,exitSlot:null,retire:null});
   traffic.check();traffic.junctionControl.prepare(traffic.agents);
   row.agentId=a.audioId;row.initial={e:a.e,dir:a.dir,s:a.s,x:a.x,y:a.y,z:a.z};
   let assigned=-1,anchor={x:a.x,z:a.z,time:0},maxStationary=0;
   for(let frame=0;frame<Math.ceil(360/dt);frame++){
    now=(frame+1)*dt;const current=a.e*2+a.dir,index=path.indexOf(current);
    if(index<0){row.failure={kind:'left-corridor',current,at:now,x:a.x,z:a.z};break;}
    if(current!==assigned){
     assigned=current;const nextRef=path[index+1];
     if(nextRef!=null){const incoming=traffic.graph.edges[a.e],outgoing=traffic.graph.edges[nextRef>>1],u=edgePoint(incoming,a.dir,incoming.L,{}),v=edgePoint(outgoing,nextRef&1,0,{});
      a.next={e:nextRef>>1,dir:nextRef&1,cos:u.tx*v.tx+u.tz*v.tz,turn:u.tx*v.tz-u.tz*v.tx,side:0};a.rb=Math.max(1.5,Math.min(Math.max(6,Math.abs(a.latCur)+4),incoming.L*.4,outgoing.L*.4));
     }
    }
    const before={...a,controlPassed:!!a.controlPassed},c=traffic.junctionControl.controls.get(current),phase=c?.j.signal?signalState(c):null;
    player.x=a.x;player.z=a.z;camera.position.set(a.x,8.5,a.z+12);camera.lookAt(a.x,3,a.z);camera.updateMatrixWorld();
    globalThis.__e5StepTrace=[];traffic.update(dt,now,player,camera.position,camera);row.steps++;
    const state=installed.stats().agents.find(v=>v.id===a.audioId);
    if(!traffic.agents.includes(a)||state?.state!=='active'){row.failure={kind:'removed-or-retiring',state,at:now,x:a.x,z:a.z};break;}
    const move=displacement(before,a,dt,globalThis.__e5StepTrace.filter(q=>q.id===a.audioId)),issues=inspectBody(a,oracle,traffic.graph.edges[a.e]),unpublished=unpublishedBody(a,{resident:oracle.resident,retiring:oracle.retiring,...data.parameters});
    if(move.violates||issues.length||unpublished||redEntry(before,a,c,phase,vehicleHalfLength(a))){row.failure={kind:'safety',at:now,id:a.audioId,e:a.e,s:a.s,x:a.x,z:a.z,move,issues,unpublished,red:redEntry(before,a,c,phase,vehicleHalfLength(a))};break;}
    const from=Math.hypot(before.x,before.z),to=Math.hypot(a.x,a.z);
    for(const radius of [1600,1849])if(direction==='outbound'?from<radius&&to>=radius:from>radius&&to<=radius)row.crossings.push({radius,id:a.audioId,at:now,e:a.e,dir:a.dir,s:a.s,x:a.x,y:a.y,z:a.z,frameDt:dt,integratedElapsed:move.elapsed,displacement:move.distance,maximum:move.maximum});
    if(Math.hypot(a.x-anchor.x,a.z-anchor.z)>.25)anchor={x:a.x,z:a.z,time:now};maxStationary=Math.max(maxStationary,now-anchor.time);
    if(frame%20===0)row.samples.push({frame,time:now,id:a.audioId,e:a.e,dir:a.dir,s:a.s,x:a.x,z:a.z,frameDt:dt,integratedElapsed:move.elapsed,integratedSubsteps:move.integratedSubsteps,displacement:move.distance});
    if(now-anchor.time>60){row.failure={kind:'stationary',seconds:now-anchor.time,at:now,x:a.x,z:a.z};break;}
    if([1600,1849].every(r=>row.crossings.some(c=>c.radius===r))){row.pass=true;break;}
   }
   row.maxStationary=maxStationary;row.failure??=row.pass?null:{kind:'deadline',seconds:360};
  }catch(error){row.failure={kind:'exception',error:String(error.stack)};}finally{installed.dispose();}
 }
 return rows;
}
