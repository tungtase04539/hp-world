import { buildRoadGraph, edgePoint } from '../../js/roadgraph.js';
import { createJunctionControl } from '../../js/traffic_control.js';
export function setup() {
  const g=buildRoadGraph([{c:'s',pts:[[-100,0],[0,0],[100,0]]},{c:'s',pts:[[0,-100],[0,0],[0,100]]}]);
  const node=g.nodes.find(n=>n.out.length===4),p={};
  const arms=node.out.map(ref=>{const e=g.edges[ref>>1];edgePoint(e,ref&1,0,p);return {c:'s',d:[p.tx,p.tz],O:[0,0],hw:e.hw,spec:{trim:6,zebra:false},ref};});
  const jc=createJunctionControl(g,{junctions:[{x:0,z:0,rad:12,nSt:4,signal:false,arms}]});
  const from=(dx,dz)=>arms.find(a=>a.d[0]*dx+a.d[1]*dz>.9).ref;
  const west=from(-1,0),east=from(1,0),north=from(0,-1),south=from(0,1);
  function vehicle(approach,exit,id=1) {
    const c=jc.controls.get(approach),e=g.edges[approach>>1];edgePoint(e,approach&1,c.stop-2.95,p);
    return {type:'car',e:approach>>1,dir:approach&1,s:c.stop-2.95,x:p.x,z:p.z,h:Math.atan2(p.tx,p.tz),
      lat01:.5,v:2,lim:8,rb:6,audioId:id,stationary:0,next:{e:exit>>1,dir:exit&1,cos:1}};
  }
  return {g,jc,west,east,north,south,vehicle};
}
