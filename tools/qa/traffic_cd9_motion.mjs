// Read-only 10 Hz pose observer. Same production fleet, clock, map and seeds on each source.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {Scene,PerspectiveCamera} from 'three';
import {writeGzip} from './traffic_cd8_stream.mjs';
const [root,out,seconds='120',cx='-5',cz='72']=process.argv.slice(2);
const R=pathToFileURL(root+'/js/').href;
const {createTraffic}=await import(R+'traffic.js'),{buildRoadNet}=await import(R+'roadnet.js');
const {ROADS_DT}=await import(R+'mapdata.js'),{OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(R+'roadmarks.js');
const {setTrafficClock}=await import(R+'traffic_rules.js');
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
const player={x:+cx,z:+cz,y:100},camera=new PerspectiveCamera(55,16/9,.1,2000);camera.position.set(+cx,8.5,+cz+12);camera.lookAt(+cx,4,+cz);
let now=0;setTrafficClock(()=>now*1000);
const rows=new Map(),events=[],counts={bike:{samples:0,moving:0,negative:0,heldNegative:0},car:{samples:0,moving:0,negative:0,heldNegative:0}};
const pose=a=>Object.fromEntries(['audioId','type','e','dir','s','x','z','h','v','lim','latCur','prevLat','rb','prevRb','pk','avoid','avT','stationary','holdReason','tangentH','tangentEdge','tangentBucket'].map(k=>[k,a[k]]).concat([['next',a.next&&{...a.next,follow:undefined,chain:undefined}],['prev',a.prev&&{...a.prev}],['movement',a.movement&&{approach:a.movement.approach,next:a.movement.next,active:a.movement.active}]]));
for(let f=0;f<+seconds*20;f++){
  now=f*.05;t.update(.05,now,player,camera.position,camera);
  if(f%2)continue;
  const live=new Set(t.agents);for(const a of rows.keys())if(!live.has(a))rows.delete(a);
  for(const a of t.agents){if(a.type==='walk')continue;const old=rows.get(a),c=counts[a.type];
    if(old){c.samples++;const dx=a.x-old.x,dz=a.z-old.z,step=Math.hypot(dx,dz),dot=dx*Math.sin(a.h)+dz*Math.cos(a.h),oldDot=dx*Math.sin(old.h)+dz*Math.cos(old.h);
      if(step>.05){c.moving++;if(dot<0){c.negative++;if(a.holdReason||a.v<.05)c.heldNegative++;events.push({time:now,step,dot,oldDot,before:old,after:pose(a)});}}
    }rows.set(a,pose(a));
  }
}
await writeGzip(out,{root,tier:+process.env.HP_TIER,seed:+process.env.CD8_HARNESS_SEED,seconds:+seconds,center:[+cx,+cz],sampleSeconds:.1,minimumStep:.05,counts,events});
console.log(JSON.stringify({out,counts,events:events.length}));
