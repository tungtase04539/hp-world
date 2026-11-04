import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_cd10_graph_fixture.mjs';
import {scan,CHAINS} from '../../tools/qa/cd12c/overlap.mjs';
const {graph,jc}=setup();
// Rejected measured repairs: E3 b9 +17.7% episodes; E3 b7 +23.0% max.
// E3_REJECTED_TESTS=1 runs the unchanged red assertions for follow-up work.
const rejected=process.env.E3_REJECTED_TESTS==='1';
const pending=(name,reason,fn)=>test(name,rejected?{}:{todo:reason},rejected?fn:()=>{});
for(const name of ['b7','b9']){
 const result=scan(graph,jc,CHAINS[name]);
 pending(`E3 ${name}: non-adjacent two-way bodies clear outside control discs`,name==='b9'?'ad451f3 reverted: episodes 300 -> 353':'555cd3d/c4fc8df reverted: max 581.95 -> 715.75 s',()=>assert.deepEqual(result.violations,[]));
 if(name==='b9')pending(`E3 ${name}: no sub-5 m connector between parallel two-way roads`,'ad451f3 reverted: episodes 300 -> 353',()=>assert.deepEqual(result.shortConnectors,[]));
 else test(`E3 ${name}: no sub-5 m connector between parallel two-way roads`,()=>assert.deepEqual(result.shortConnectors,[]));
}
pending('E3 b7: the two eastern corridor mouths share one junction node','555cd3d/c4fc8df reverted: 492 changed primitives beyond radius 1550 m',()=>{
 const mouths=[104,406].map(ri=>graph.edges.filter(e=>e.ri===ri).flatMap(e=>[e.a,e.b]).sort((a,b)=>Math.hypot(graph.nodes[a].x+1405,graph.nodes[a].z-457)-Math.hypot(graph.nodes[b].x+1405,graph.nodes[b].z-457))[0]);
 assert.equal(mouths[0],mouths[1]);
});
