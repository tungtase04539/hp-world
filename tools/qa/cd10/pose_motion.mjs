// Actual Float32 drawn-pose motion and independently sampled simulation state.
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {Scene,PerspectiveCamera} from 'three';
import {writeGzip} from '../traffic_cd8_stream.mjs';
const [root,out,seconds='120']=process.argv.slice(2),R=pathToFileURL(root+'/js/').href;
const {createTraffic}=await import(R+'traffic.js'),{buildRoadNet}=await import(R+'roadnet.js');
const {ROADS_DT}=await import(R+'mapdata.js'),{OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(R+'roadmarks.js');
const {setTrafficClock}=await import(R+'traffic_rules.js');
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const traffic=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
const player={x:-5,z:72,y:100},camera=new PerspectiveCamera(55,16/9,.1,2000);camera.position.set(-5,8.5,84);camera.lookAt(-5,4,72);
let now=0;setTrafficClock(()=>now*1000);
const hashes=[],rows=new Map(),frameRows=new Map(),events=[],lags=[];
const counts=()=>({samples:0,moving:0,negative:0,material:0,heldNegative:0});
const drawn={bike:counts(),car:counts()},simulation={bike:counts(),car:counts()},frames={bike:counts(),car:counts()};
const stateKeys=['audioId','type','e','dir','s','x','z','y','h','v','lim','latCur','prevLat','rb','prevRb','pk','avoid','avT','stationary','holdReason','progressAt','progressS','progressEdge','progressDir','replanAt','routeLane','lane','crossDone'];
const route=n=>n&&[n.e,n.dir,n.lane,n.cos,n.turn,n.side,n.offset,n.lateral,n.radius,route(n.follow)];
const physical=a=>stateKeys.map(k=>a[k]).concat([route(a.next),a.prev,a.crossing,a.mouthCross&&[a.mouthCross.e,a.mouthCross.margin],a.movement&&[a.movement.approach,a.movement.next,a.movement.active,a.movement.grantAt,a.movement.grantOrder]]);
const pose=a=>{const p=a.renderPose??a;return {x:Math.fround(p.x),z:Math.fround(p.z),h:p.h,fx:Math.fround(Math.sin(p.h)),fz:Math.fround(Math.cos(p.h)),v:a.v,held:!!a.holdReason||a.v<.05};};
function sample(c,b,p){
 c.samples++;const dx=p.x-b.x,dz=p.z-b.z,step=Math.hypot(dx,dz),dot=dx*p.fx+dz*p.fz;
 if(step>.05){c.moving++;if(dot<0){c.negative++;if(p.held)c.heldNegative++;if(dot<-1e-5)c.material++;}}
 return {step,dot};
}
for(let f=0;f<+seconds*20;f++){
 now=f*.05;traffic.update(.05,now,player,camera.position,camera);
 const live=new Set(traffic.agents);for(const a of rows.keys())if(!live.has(a)){rows.delete(a);frameRows.delete(a);}
 for(const a of traffic.agents){if(a.type==='walk')continue;const p=pose(a),oldFrame=frameRows.get(a);if(oldFrame)sample(frames[a.type],oldFrame,p);frameRows.set(a,p);}
 if(f%2)continue;
 const states=traffic.agents.map(physical),owners=[...traffic.junctionControl.state.values()].map(s=>[[...s.owners].map(a=>a.audioId),[...s.pedestrians].map(([a,arm])=>[a.audioId,arm?.O,arm?.d])]);
 hashes.push(createHash('sha256').update(JSON.stringify([states,owners])).digest('hex'));
 for(const a of traffic.agents){if(a.type==='walk')continue;
  const p=pose(a),raw={x:a.x,z:a.z,h:a.h,fx:Math.sin(a.h),fz:Math.cos(a.h),held:!!a.holdReason||a.v<.05},old=rows.get(a);
  lags.push(Math.hypot(p.x-a.x,p.z-a.z));
  if(old){const result=sample(drawn[a.type],old.draw,p);sample(simulation[a.type],old.raw,raw);
   if(result.step>.05&&result.dot<0)events.push({time:now,id:a.audioId,type:a.type,...result,before:old.draw,after:p,state:physical(a)});
  }rows.set(a,{draw:p,raw});
 }
}
lags.sort((a,b)=>a-b);
await writeGzip(out,{root,tier:+process.env.HP_TIER,seed:+process.env.CD8_HARNESS_SEED,seconds:+seconds,sampleSeconds:.1,minimumStep:.05,drawn,simulation,frames,hashes,events,lag:{max:lags.at(-1),p99:lags[Math.floor(lags.length*.99)]}});
console.log(JSON.stringify({out,drawn,frames,lagMax:lags.at(-1),samples:hashes.length}));
