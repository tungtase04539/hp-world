import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {edgePoint,edgeY} from '../../js/roadgraph.js';
import {setup} from './traffic_cd10_graph_fixture.mjs';
import {site,approach,walker} from '../../tools/qa/cd10/cd12a_fixture.mjs';
const source=fs.readFileSync(new URL('../../js/traffic.js',import.meta.url),'utf8');
const {graph,jc}=setup(),j=site(jc,-211,116),{ref,c}=approach(graph,jc,j,37859174,1.7691);
// Execute production routing with its real graph; only the inaccessible closure
// is supplied. A draw counter observes the global stream without replacing routes.
function harness(){
  let draws=0;
  const random=()=>{draws++;return .3;};
  const start=source.indexOf('const walkRandom =');
  const helper=start<0?'':source.slice(start,source.indexOf('const pickW ='));
  const body=source.slice(source.indexOf('  function chooseNext('),source.indexOf('  // vị trí thế giới'));
  const choose=new Function('edges','nodes','edgePoint','edgeY','rnd',
    'const _p={},_q={},nodeIn=nodes.map(()=>true),dirOK=()=>true;\n'+helper+body+'\nreturn chooseNext;')
    (graph.edges,graph.nodes,edgePoint,edgeY,random);
  return {choose,draws:()=>draws};
}
test('an isolated walker uses no global draws across repeated future route decisions',()=>{
  const h=harness(),a=walker(graph,ref,c,{side:1});a.walkSeed=12345;
  const b={...a};const routes=[];
  for(let i=0;i<100;i++)routes.push(h.choose(a));
  assert.equal(h.draws(),0);assert.notEqual(a.walkSeed,12345);
  assert.deepEqual(Array.from({length:100},()=>h.choose(b)),routes,'private stream is deterministic per walker');
});
test('a never-stuck walker consumes the original global draw for every route decision',()=>{
  const h=harness(),a=walker(graph,ref,c,{side:1});
  const first=h.choose(a);
  for(let i=1;i<100;i++)assert.deepEqual(h.choose(a),first);
  assert.equal(h.draws(),100);assert.equal(a.walkSeed,undefined);
});
