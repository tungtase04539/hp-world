import test from 'node:test';
import assert from 'node:assert/strict';
import {edgePoint} from '../../js/roadgraph.js';
import {insideBox} from '../../js/traffic_boxes.js';
import {setup} from './traffic_cd10_graph_fixture.mjs';
const {graph,jc,vehicle}=setup(),ref=1297,c=jc.controls.get(ref),j=c.j,state=jc.state.get(j);
function owner(){
 state.owners.clear();state.movements.clear();
 const a=vehicle(ref,553,377),chain=jc.routeFor(a),m={approach:ref,next:553,chain,active:true,junction:j};
 a.movement=m;a.controlPassed=c;state.owners.add(a);state.movements.set(a,m);return a;
}
function departed(){const a=owner(),p={};a.e=49;a.dir=1;a.s=320;a.prevRb=6;a.v=4;edgePoint(graph.edges[a.e],a.dir,a.s,p);a.x=p.x;a.z=p.z;return a;}
test('T3 b25 owner 377 far outside the box releases after two stable simulated seconds',()=>{
 const a=departed();assert.ok(Math.hypot(a.x-j.x,a.z-j.z)>300);assert.equal(insideBox(j,a.x,a.z,2),false);
 jc.prepare([a],0);jc.prepare([a],1.95);assert.ok(state.owners.has(a));jc.prepare([a],2);
 assert.equal(state.owners.has(a),false,'off-route departed owner cannot hold approach 648/1 forever');
});
test('a departed reference with a body still overlapping the box is never force-released',()=>{
 const a=departed();a.h=Math.PI/2;a.x=j.x+j.rad+1;a.z=j.z;a.v=0;
 assert.equal(insideBox(j,a.x,a.z),false,'centre alone would incorrectly appear clear');
 for(let t=0;t<=10;t+=.1)jc.prepare([a],t);assert.ok(state.owners.has(a));
});
test('a stopped body within one body length of the box keeps its owner',()=>{
 const a=departed();a.h=Math.PI/2;a.x=j.x+j.rad+2+1.05+.1;a.z=j.z;a.v=0;
 for(let t=0;t<=10;t+=.1)jc.prepare([a],t);assert.ok(state.owners.has(a));
});
test('returning to the route resets the positional-release hysteresis',()=>{
 const a=departed();jc.prepare([a],0);jc.prepare([a],1.9);
 a.e=276;a.dir=1;a.s=10;jc.prepare([a],2);
 a.e=49;a.dir=1;a.s=320;jc.prepare([a],3);jc.prepare([a],4.95);assert.ok(state.owners.has(a));
 jc.prepare([a],5);assert.equal(state.owners.has(a),false);
});
