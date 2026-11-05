import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera} from 'three';
import {buildRoadNet} from '../../js/roadnet.js';
import {ROADS_DT} from '../../js/mapdata.js';
import {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE} from '../../js/roadmarks.js';
import {createTraffic} from '../../js/traffic.js';
import {setTrafficClock} from '../../js/traffic_rules.js';
test('real traffic retires infeasible statues at (-211,116) within 61 seconds',()=>{
 const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
 const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net}),p={x:-211,z:116,y:100},c=new PerspectiveCamera(55,16/9,.1,2000);
 c.position.set(p.x,8.5,p.z+12);c.lookAt(p.x,4,p.z);
 let now=0,max=0,dormant=0;const waits=new Map(),retired=new Set();setTrafficClock(()=>now*1000);
 try{for(let f=0;f<6000;f++){now=f*.05;t.update(.05,now,p,c.position,c);
  for(const a of t.agents){if(a.type!=='walk')continue;if(a.retire?.anchor)retired.add(a.audioId);
   if(a.retire?.end<0){dormant++;assert.ok(!Number.isFinite(a.y));waits.delete(a);continue;}
   if(a.v<=.05&&!a.crossing&&!a.mouthCross&&Math.hypot(a.x+211,a.z-116)<40){if(!waits.has(a))waits.set(a,now);max=Math.max(max,now-waits.get(a));}else waits.delete(a);
  }
 }}finally{setTrafficClock(()=>Date.now());}
 assert.ok(max<=61,`visible standstill ${max.toFixed(2)}s exceeds 61s`);assert.ok(retired.size>0);assert.ok(dormant>0);
});
