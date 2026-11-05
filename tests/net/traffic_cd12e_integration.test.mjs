import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera} from 'three';
import {buildRoadNet} from '../../js/roadnet.js';
import {ROADS_DT} from '../../js/mapdata.js';
import {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE} from '../../js/roadmarks.js';
import {createTraffic} from '../../js/traffic.js';
import {setTrafficClock} from '../../js/traffic_rules.js';
test('real target has no visible statue over 61 s and dormant walkers stay hidden', {timeout:90000},()=>{
  const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
  const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
  const player={x:-211,z:116,y:100},camera=new PerspectiveCamera(55,16/9,.1,2000);
  camera.position.set(-211,8.5,128);camera.lookAt(-211,4,116);
  let now=0,max=0,dormant=0;const since=new Map(),retired=new Set();setTrafficClock(()=>now*1000);
  try{for(let f=0;f<6000;f++){
    now=f*.05;t.update(.05,now,player,camera.position,camera);
    for(const a of t.agents){
      if(a.type!=='walk')continue;
      if(a.retire?.anchor)retired.add(a.audioId);
      if(a.retire?.end<0){dormant++;assert.ok(!Number.isFinite(a.y));since.delete(a);continue;}
      if(Number.isFinite(a.y)&&a.v<=.05&&!a.crossing&&!a.mouthCross&&Math.hypot(a.x+211,a.z-116)<40){
        if(!since.has(a))since.set(a,now);max=Math.max(max,now-since.get(a));
      }else since.delete(a);
    }
  }}finally{setTrafficClock(()=>Date.now());}
  assert.ok(max<=61,`visible max standstill ${max.toFixed(2)} s exceeds 61 s`);
  assert.ok(retired.size>0,'exercise at least one retirement');assert.ok(dormant>0,'exercise dormant rendering');
});
