import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_cd10_graph_fixture.mjs';
import {setTrafficClock} from '../../js/traffic_rules.js';
import {crossingHarness,site,approach,walker} from '../../tools/qa/cd10/cd12a_fixture.mjs';
const {graph,jc}=setup(),j=site(jc,670.1,24.9),step=crossingHarness(graph,jc);
for(const [heading,side]of [[-.862,1],[2.279,-1]])test(`real Phố Ga court preserves the full 60-second boundary from heading ${heading}`,()=>{
 const {ref,c}=approach(graph,jc,j,1529542322,heading),a=walker(graph,ref,c,{mouth:true,side,lat01:.7});
 // Short real edges bound the production turning radius.
 a.rb=Math.min(a.rb,graph.edges[a.e].L*.4,graph.edges[a.next.e].L*.4);a.s=graph.edges[a.e].L-a.rb-1;
 const old=jc.safeToCross;jc.safeToCross=()=>false;let now=0;setTrafficClock(()=>now*1000);
 const original={dir:a.dir,x:a.x,z:a.z};
 try{assert.equal(jc.walkTurnbackBoxes.has(j),true);step(a,.05);assert.equal(a.v,0);
  now=59.95;step(a,.05);assert.equal(a.dir,original.dir);
  now=60;step(a,.05);assert.notEqual(a.dir,original.dir);assert.equal(a.x,original.x);assert.equal(a.z,original.z);
  assert.equal(a.next,null);assert.equal(jc.state.get(j).pedestrians.size,0);
 }finally{jc.safeToCross=old;setTrafficClock(()=>Date.now());}
});
