import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRoadNet,MK} from '../../js/roadnet.js';
import {objectHash} from '../../tools/qa/cd10/geometry_hash.mjs';
import {buildRoadGraph} from '../../js/roadgraph.js';
import {separateCarriageways} from '../../js/traffic_lanes.js';
import {createJunctionControl} from '../../js/traffic_control.js';

function road(oneway=1){return {c:'s',w:11.2,pts:[[-100,0],[100,0]],traffic:{oneway,lanes:2}};}
function build(roads,trafficRoads=roads){
  return buildRoadNet(roads,{R:1600,isWater:()=>false,groundHeightNoDeck:()=>2,trafficRoads,
    LABELS:[[0,0,2]],OSM_SIGNALS:[[100,0]]});
}
const markings=n=>[...n.tiles.values()].flatMap(t=>{
  const m=t.roads;if(!m)return [];
  return Array.from({length:m.aSurf.length/4},(_,i)=>({code:m.aSurf[i*4+1]&8191,layer:m.aSurf[i*4],divider:m.aSurf[i*4+3]}))
    .filter(v=>v.layer===0&&!(v.code&(MK.WUV|MK.STOP0|MK.STOP1)));
});

test('both confirmed one-way directions replace yellow centres with MK8 white lane dividers',()=>{
  for(const dir of [1,2]){
    const roads=[road(dir),{c:'s',pts:[[100,-100],[100,0],[100,100]]}],n=build(roads);
    const patched=markings(n).filter(v=>v.divider===2);
    assert.ok(patched.length>0,'two same-direction lanes divide at the centre of the full carriageway');
    assert.ok(patched.every(v=>(v.code&MK.LANES)&&!(v.code&(MK.CDY|MK.CDBL|MK.CDW))));
  }
});

test('a missing or contradicting traffic one-way tag retains the yellow centre',()=>{
  for(const dir of [0,2]){
    const roads=[road(1),{c:'s',pts:[[100,-100],[100,0],[100,100]]}];
    const n=build(roads,[road(dir),roads[1]]);
    assert.ok(markings(n).some(v=>v.code&MK.CDBL));
    assert.equal(markings(n).some(v=>v.divider===2),false);
  }
});

test('changing painted evidence cannot change admission coordinates',()=>{
  const roads=[road(1),{c:'s',pts:[[100,-100],[100,0],[100,100]]}],a=build(roads);
  const b=buildRoadNet(roads,{R:1600,isWater:()=>false,groundHeightNoDeck:()=>2,trafficRoads:roads,
    LABELS:[[0,0,32]],OSM_SIGNALS:[[100,0]]});
  const coords=n=>{
    const graph=buildRoadGraph(roads,{radius:1588,margin:60,junctions:n.junctions});separateCarriageways(graph);
    return [...createJunctionControl(graph,n).controls].map(([ref,c])=>[ref,c.stop,c.phase,c.jx,c.jz,c.a.O,c.a.d]);
  };
  assert.equal(objectHash(coords(a)),objectHash(coords(b)));
});
