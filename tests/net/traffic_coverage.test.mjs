import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createTraffic} from '../../js/traffic.js';
import {buildRoadNet} from '../../js/roadnet.js';
import {ROADS_DT} from '../../js/mapdata.js';
import {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE} from '../../js/roadmarks.js';
import {edgePoint} from '../../js/roadgraph.js';

const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const traffic=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net}),jc=traffic.junctionControl;
test('every legal same-level signal or yield approach has its nearest box',()=>{
  assert.deepEqual(jc.uncontrolledApproaches(),[]);
  for(const [ref,c] of jc.controls){const nearest=jc.nearestBox(traffic.graph.edges[ref>>1],ref&1);if(nearest)assert.equal(c.j,nearest);}
});
test('the formerly uncovered dir0 approaches at To Hieu and Lac Long have real authority',()=>{
  for(const [x,z] of [[431,585],[-541,-470]]){
    const approaches=traffic.graph.edges.flatMap((e,ei)=>{const p=edgePoint(e,0,e.L,{});return Math.hypot(p.x-x,p.z-z)<2?[ei*2]:[];});
    assert.ok(approaches.length);for(const ref of approaches)assert.ok(jc.controls.has(ref)||jc.internal(ref));
  }
});
test('overlapping signal discs form one controller and one plan',()=>{
  const boxes=[...jc.state.keys()],box=boxes.find(j=>j.members?.some(m=>m.x===431&&m.z===585));
  assert.ok(box.members.some(m=>m.x===441&&m.z===600));
  assert.equal(box.members[0].plan,box.members[1].plan);
  const internal=traffic.graph.edges.flatMap((e,i)=>jc.internal(i*2)===box?[i*2]:[]);
  assert.ok(internal.length);for(const ref of internal)assert.equal(jc.controls.has(ref),false);
});
