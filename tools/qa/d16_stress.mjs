import fs from 'node:fs';
import { openGame } from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/traffic_review';
const g=await openGame({port:9915,quality:'lite',seed:1616,extra:'&time=12&timefreeze=1'});
try {
  if(!g.hpReadyMs)throw Error(`World not ready: ${g.errors.join('; ')}`);
  const result=await g.pg.evaluate(async()=>{
    const hp=window.__hp,{setTrafficClock,vehicleOverlap}=await import('./js/traffic_rules.js');
    let seconds=0;setTrafficClock(()=>seconds*1000);
    const observer=hp.camera.position.clone(),position={x:-5,z:72,y:100};
    const last=new Map(),flow=Array(10).fill(0);
    let redStops=0,bodyCollisions=0;const collisionExamples=[];
    // No RAF runs inside this loop; only traffic is advanced, with the real world's roads, props and footprints.
    for(let frame=0;frame<12000;frame++){
      seconds=frame*.05;hp.traffic.update(.05,seconds,position,observer,hp.camera);
      if(frame%20)continue;
      for(const a of hp.traffic.agents){
        if(a.type==='walk')continue;
        const previous=last.get(a);
        if(!previous || Math.hypot(a.x-previous.x,a.z-previous.z)>1){last.set(a,{x:a.x,z:a.z,time:seconds});flow[Math.min(9,Math.floor(seconds/60))]++;}
        if(a.signalWaiting&&a.v<.1)redStops++;
      }
      const vehicles=hp.traffic.agents.filter(a=>a.type!=='walk');
      for(let i=0;i<vehicles.length;i++)for(let j=i+1;j<vehicles.length;j++)if(vehicleOverlap(vehicles[i],vehicles[j])) {
        bodyCollisions++;if(collisionExamples.length<20)collisionExamples.push({seconds,a:vehicles[i].audioId,b:vehicles[j].audioId});
      }
    }
    const stalled=hp.traffic.agents.filter(a=>a.type!=='walk'&&seconds-(last.get(a)?.time??seconds)>150).map(a=>({id:a.audioId,x:a.x,z:a.z,e:a.e,stationary:a.stationary,signalWaiting:a.signalWaiting}));
    setTrafficClock(()=>Date.now());
    const fronts=stalled.map(st=>{
      const a=hp.traffic.agents.find(a=>a.audioId===st.id), c=hp.traffic.junctionControl.controls.get(a.e*2+a.dir),s=c&&hp.traffic.junctionControl.state.get(c.j);
      const pose=b=>({id:b.audioId,type:b.type,e:b.e,dir:b.dir,s:b.s,v:b.v,x:b.x,z:b.z,h:b.h,lat:b.latCur,pk:b.pk,avoid:b.avoid,lane:b.lane,stationary:b.stationary,lim:b.lim,next:b.next,passed:!!b.controlPassed});
      return {a:pose(a),edge:hp.traffic.graph.edges[a.e],control:c&&{stop:c.stop,x:c.jx,z:c.jz,signal:c.j.signal},owners:s&&[...s.owners].map(pose),ped:s?.pedestrians.size,near:hp.traffic.agents.filter(b=>b!==a&&b.type!=='walk'&&Math.hypot(a.x-b.x,a.z-b.z)<25).map(pose)};
    });
    return {tier:hp.tier,gpu:hp.gpu,observer:observer.toArray(),flow,redStops,stalled,fronts,bodyCollisions,collisionExamples,stats:hp.traffic.stats(),check:hp.traffic.check()};
  });
  result.errors=g.errors;
  fs.writeFileSync(`${out}/browser-stress.json`,JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
  if(result.errors.length || result.check.wrongWay || result.check.wrongSide || result.stalled.length || result.bodyCollisions || !result.flow.every(n=>n>100))process.exitCode=1;
} finally {await g.close();}
