import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRoadGraph} from '../../js/roadgraph.js';

test('near-coincident road vertices across quantisation boundaries share a junction',()=>{
  const roads=[{c:'s',pts:[[-100,0],[1.49,0],[100,0]]},
    {c:'r',pts:[[1.51,-60],[1.51,.02]],cut:[false,true]}];
  const g=buildRoadGraph(roads);
  assert.ok(g.nodes.some(n=>Math.hypot(n.x-1.5,n.z)<.1&&n.out.length===3));
  const elevated=buildRoadGraph([roads[0],{...roads[1],pts:[[1.51,-60,6],[1.51,.02,6]]}]);
  assert.equal(elevated.nodes.some(n=>n.out.length===3),false);
});
