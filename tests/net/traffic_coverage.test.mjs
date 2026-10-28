import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createTraffic} from '../../js/traffic.js';
import {buildRoadNet} from '../../js/roadnet.js';
import {ROADS_DT} from '../../js/mapdata.js';
import {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE} from '../../js/roadmarks.js';
import {edgePoint} from '../../js/roadgraph.js';
import {directionAllowed} from '../../js/traffic_rules.js';

test('all legal external approaches use their nearest same-level box, including To Hieu and Lac Long',()=>{
  const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
  const traffic=createTraffic(new Scene(),{groundHeight:()=>2,roadNet:net}),jc=traffic.junctionControl,p={},q={};
  assert.deepEqual(jc.uncontrolledApproaches(),[]);
  for(const [ref,c] of jc.controls){
    const e=traffic.graph.edges[ref>>1],dir=ref&1;if(!directionAllowed(e,dir))continue;
    edgePoint(e,dir,e.L,p);edgePoint(e,dir,0,q);
    const boxes=[...jc.state.keys()].filter(j=>Math.hypot(p.x-j.x,p.z-j.z)<=j.rad+2&&Math.hypot(q.x-j.x,q.z-j.z)>j.rad&&(!e.ys||Math.abs(e.ys[dir?0:e.ys.length-1]-(j.h??2)-.11)<=1));
    boxes.sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z));
    if(boxes.length)assert.equal(c.j,boxes[0]);
  }
  for(const [name,x,z] of [['Tô Hiệu',431,585],['Lạc Long',-541,-470]]){
    const found=[...jc.controls].some(([ref,c])=>!(ref&1)&&(traffic.graph.edges[ref>>1].name||'').includes(name)&&Math.hypot(c.j.x-x,c.j.z-z)<3);
    assert.ok(found,`${name} dir0 must have actual authority`);
  }
  const box=[...jc.state.keys()].find(j=>Math.hypot(j.x-431,j.z-585)<3);
  assert.ok(box.members?.some(j=>Math.hypot(j.x-441,j.z-600)<3),'overlapping Cầu Đất nodes are one compound controller');
  assert.ok(box.members.every(j=>j.plan===box.plan));
});
