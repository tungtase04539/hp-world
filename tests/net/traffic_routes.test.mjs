import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRoadGraph,edgePoint} from '../../js/roadgraph.js';
import {createJunctionControl} from '../../js/traffic_control.js';

function fixture(){
  const graph=buildRoadGraph([
    {c:'s',pts:[[-100,0],[0,0]]},{c:'s',pts:[[0,0],[8,0]]},
    {c:'s',pts:[[8,0],[100,0]]},{c:'s',pts:[[8,0],[8,100]]},
    {c:'s',pts:[[0,-100],[0,0]]}
  ]);
  const p={},node=graph.nodes.find(n=>n.x===0&&n.z===0);
  const arms=node.out.map(ref=>{const e=graph.edges[ref>>1];edgePoint(e,ref&1,0,p);return {c:'s',d:[p.tx,p.tz],O:[0,0],hw:e.hw,spec:{trim:6},ref};});
  const jc=createJunctionControl(graph,{junctions:[{x:0,z:0,rad:12,nSt:4,signal:false,arms}]});
  const approach=[...jc.controls].find(([r])=>graph.nodes[graph.edges[r>>1].a].x===-100)[0];
  const first=node.out.find(r=>graph.edges[r>>1].L<10),c=jc.controls.get(approach);
  const a={type:'car',audioId:1,e:approach>>1,dir:approach&1,s:c.stop-2.95,x:-20,z:2,latCur:2,lat01:.5,v:2,lim:8,rb:3,next:{e:first>>1,dir:first&1,cos:1}};
  return {graph,jc,a};
}

test('a short connector commits and reserves its actual final exit',()=>{
  const {graph,jc,a}=fixture(),chain=jc.routeFor(a);
  assert.equal(chain.length,2);const last=chain.at(-1);
  assert.equal(graph.nodes[graph.edges[last.ref>>1].b].z,0);
  jc.prepare([a],0);assert.equal(jc.limit(a,0),Infinity);
  assert.equal(jc.pending.get(a).next,last.ref);
  assert.equal(a.next.follow.e,last.ref>>1);
  assert.deepEqual(a.movement.chain,chain);
});

test('a free unrelated branch cannot admit a car into a full committed exit',()=>{
  const {jc,a}=fixture(),last=jc.routeFor(a).at(-1);
  const tail={type:'car',e:last.ref>>1,dir:last.ref&1,s:3,v:0,lane:0,stationary:50};
  jc.prepare([a,tail],0);
  assert.equal(jc.exitRoom(a).ok,false);
  assert.equal(Number.isFinite(jc.limit(a,0)),true);
  assert.equal(jc.pending.has(a),false);
});
