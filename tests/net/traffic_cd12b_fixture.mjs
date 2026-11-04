import assert from 'node:assert/strict';
import {buildRoadGraph,edgePoint} from '../../js/roadgraph.js';
import {createJunctionControl} from '../../js/traffic_control.js';
export function setup(){
  const graph=buildRoadGraph([{c:'s',pts:[[-100,0],[0,0],[100,0]],osmId:101},{c:'s',pts:[[0,-100],[0,0],[0,100]],osmId:102}]);
  const node=graph.nodes.find(n=>Math.hypot(n.x,n.z)<.01),p={};
  const arms=node.out.map(ref=>{const e=graph.edges[ref>>1];edgePoint(e,ref&1,0,p);return {c:'s',d:[p.tx,p.tz],O:[0,0],hw:e.hw,spec:{trim:6,zebra:false},ref};});
  const jc=createJunctionControl(graph,{junctions:[{x:0,z:0,rad:12,nSt:4,signal:false,arms}]});
  const from=(x,z)=>arms.find(a=>a.d[0]*x+a.d[1]*z>.99).ref;
  const west=from(-1,0),east=from(1,0),north=from(0,-1),south=from(0,1);
  function place(a,ref,s){a.e=ref>>1;a.dir=ref&1;a.s=s;edgePoint(graph.edges[a.e],a.dir,s,p);a.x=p.x-p.tz*a.latCur;a.z=p.z+p.tx*a.latCur;a.h=Math.atan2(p.tx,p.tz);return a;}
  function vehicle(ref,next,id){const a={type:'car',kind:'sedan',latCur:2,lat01:.5,lane:0,v:2,lim:8,rb:6,prevRb:6,audioId:id,stationary:0,next:{e:next>>1,dir:next&1,cos:1},kill:false};return place(a,ref,jc.controls.get(ref).stop-2.95);}
  const owner=vehicle(west^1,east,1),front=vehicle(north^1,south,2);
  jc.prepare([owner],0);jc.limit(owner,0);
  const c=jc.controls.get(west^1),state=jc.state.get(c.j);assert.ok(state.owners.has(owner));
  // The recorded admission goes east, but the actual vehicle has replanned north.
  place(owner,north,40);owner.controlPassed=null;owner.next=null;
  return {graph,jc,c,state,owner,front,place,vehicle,west,east,north,south};
}
