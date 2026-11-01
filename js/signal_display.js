// One-time display geometry from the same final stop coordinates as admission.
// This module never changes the junction arms, route topology or control lines.
import {buildRoadGraph,edgePoint} from './roadgraph.js';
import {separateCarriageways,vehicleLeft} from './traffic_lanes.js';
import {createJunctionControl} from './traffic_control.js';

export function signalDisplayLines(roads,junctions,radius,prepared){
  if(!junctions.some(j=>j.plan))return [];
  const graph=buildRoadGraph(roads,{radius,margin:60,groundLevel:2.11,junctions});
  separateCarriageways(graph);
  const jc=createJunctionControl(graph,{junctions}),lines=[],p={};
  if(prepared)Object.assign(prepared,{roads,radius,graph,junctionControl:jc});
  for(const [ref,c]of jc.controls){
    if(!c.j.signal)continue;
    const e=graph.edges[ref>>1];edgePoint(e,ref&1,c.stop,p);
    lines.push({ref,x:p.x,z:p.z,tx:p.tx,tz:p.tz,stop:c.stop,dx:c.a.d[0],dz:c.a.d[1],hw:e.hw,sw:c.a.sw??2,
      left:vehicleLeft(e)+.4,right:e.hw-.4,phase:c.phase,plan:c.plan,jx:c.jx,jz:c.jz,
      // Pole metadata uses the outward authored-way sign, not the graph bit.
      ri:e.ri,dir:(ref&1)?1:-1});
  }
  return lines;
}
