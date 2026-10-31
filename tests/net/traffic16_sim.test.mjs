import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, PerspectiveCamera } from 'three';
import { createTraffic } from '../../js/traffic.js';
import { buildRoadNet } from '../../js/roadnet.js';
import { ROADS_DT } from '../../js/mapdata.js';
import { OSM_SIGNALS, OSM_CROSSINGS, ROAD_MARK_EVIDENCE } from '../../js/roadmarks.js';
import { setTrafficClock, directionAllowed, signalPhase, vehicleOverlap } from '../../js/traffic_rules.js';

for(const inView of [false,true])test(`actual central road network, ten minutes at 20 Hz: no wrong-way, stalls or ghost recovery (${inView?'junction in view':'original view'})`,async()=>{
  const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,
    OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
  const factory=inView?(await import('../../js/traffic.js?traffic16-junction-view')).createTraffic:createTraffic;
  const scene=new Scene(),traffic=factory(scene,{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
  const camera=new PerspectiveCamera(55,16/9,.1,2000);camera.position.set(-5,8.5,84);camera.lookAt(-5,4,72);
  if(inView){camera.position.set(-35,8.5,91);camera.lookAt(-35,4,79);}
  let now=0;setTrafficClock(()=>now*1000);
  assert.ok(traffic.junctionControl.controls.size>20);
  let moved=0,redStops=0; const progress=new Map(),flow=Array(10).fill(0);
  const last=new Map();
  const longStops=new Set(),minuteStops=[];
  for(let frame=0;frame<12000;frame++){
    now=frame*.05;traffic.update(.05,now,{x:-5,z:72,y:100},camera.position,camera);
    if(frame%20)continue;
    for(const a of traffic.agents){
      if(a.type==='walk')continue;
      assert.ok(directionAllowed(traffic.graph.edges[a.e],a.dir));
      assert.ok(!a.ghostT);
      if(a.signalWaiting&&a.v<.1)redStops++;
      const previous=last.get(a);
      if(!previous){last.set(a,{x:a.x,z:a.z});progress.set(a,now);}
      else if(Math.hypot(previous.x-a.x,previous.z-a.z)>1){
        moved++;flow[Math.min(9,Math.floor(now/60))]++;progress.set(a,now);last.set(a,{x:a.x,z:a.z});
      }
      if(now-(progress.get(a)??now)>60)longStops.add(a.audioId);
    }
    if(frame%1200===0)minuteStops.push(traffic.agents.filter(a=>a.type!=='walk'&&now-(progress.get(a)??now)>60).length);
    const vehicles=traffic.agents.filter(a=>a.type!=='walk');
    for(let i=0;i<vehicles.length;i++)for(let j=i+1;j<vehicles.length;j++) {
      if(vehicleOverlap(vehicles[i],vehicles[j]))assert.fail(`body overlap at ${now}s: ${JSON.stringify([vehicles[i],vehicles[j]].map(a=>({id:a.audioId,type:a.type,kind:a.kind,e:a.e,dir:a.dir,s:a.s,left:traffic.graph.edges[a.e].L-a.s,x:a.x,z:a.z,h:a.h,v:a.v,lat:a.latCur,prev:a.prev,next:a.next})) )}`);
    }
  }
  const stalledOver60=traffic.agents.filter(a=>a.type!=='walk'&&now-(progress.get(a)??now)>60).length;
  console.log('D16 congestion',JSON.stringify({stalledOver60,longStops:longStops.size,minuteStops,flow,playerBlocksRoad:false,stalled:traffic.agents.filter(a=>a.type!=='walk'&&now-(progress.get(a)??now)>60).map(a=>({id:a.audioId,e:a.e,s:a.s,v:a.v,lim:a.lim,stationary:a.stationary,next:a.next,leader:a.leader?.audioId,x:a.x,z:a.z,signal:a.signalWaiting}))}));
  console.log('D16 blocked fronts',JSON.stringify(traffic.agents.filter(a=>a.type!=='walk'&&now-(progress.get(a)??now)>150&&a.lim>1).slice(0,4).map(a=>{
    const c=traffic.junctionControl.controls.get(a.e*2+a.dir),s=c&&traffic.junctionControl.state.get(c.j);
    return {id:a.audioId,phase:c&&signalPhase(c,now),node:c&&[c.jx,c.jz],owners:s&&[...s.owners].map(b=>({id:b.audioId,e:b.e,s:b.s,v:b.v,stationary:b.stationary})),ped:s?.pedestrians.size,
      exit:a.next&&traffic.agents.filter(b=>b.e===a.next.e&&b.dir===a.next.dir).sort((a,b)=>a.s-b.s).slice(0,1).map(b=>({id:b.audioId,e:b.e,s:b.s,v:b.v})),approaches:s?.approaching.map(b=>({id:b.audioId,e:b.e,s:b.s,stationary:b.stationary}))};
  })));
  console.log('D16 full simulation',JSON.stringify({moved,redStops,stats:traffic.stats(),check:traffic.check()}));
  assert.ok(redStops>10);assert.ok(moved>1000);assert.ok(flow.every(n=>n>100),JSON.stringify(flow));
  assert.equal(longStops.size,0,'a vehicle made no cumulative 1 m progress for over 60 seconds, including retired vehicles');
  assert.ok(minuteStops.every(n=>n===0),JSON.stringify(minuteStops));
  assert.ok(traffic.stats().recovered<=2,'recoveries must not conceal congestion');
  assert.ok(flow.slice(5).reduce((a,b)=>a+b,0)/5>=.8*flow.slice(1,5).reduce((a,b)=>a+b,0)/4,'late flow must retain 80% of minutes 2-5');
  assert.equal(traffic.check().overlap,0);
  setTrafficClock(()=>Date.now());
});
