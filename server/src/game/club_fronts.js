import { decodeRB, EDGE, FLAG } from '../../../js/buildings_data.js';
import { RB_B64 } from '../../../js/buildings_real.js';
// Pick exposed real frontage edges near downtown meeting points. Store stable
// RB building/edge IDs with the lease; never create an invented house.
export function clubFronts(points) {
 const d=decodeRB(RB_B64),used=new Set(),out=[];
 for(const p of points.filter(p=>['opera','quanhoa','market'].includes(p.id))) {
  let best=null;
  for(let b=0;b<d.nB;b++) {
   if(used.has(b)||d.dead[b]||(d.flags[b]&FLAG.SYNTH)||d.floors[b]>6)continue;
   for(let v=d.vStart[b];v<d.vStart[b+1];v++) {
    if(d.edge[v]!==EDGE.FRONT||d.edgeCover[v]>0)continue;
    const j=v+1<d.vStart[b+1]?v+1:d.vStart[b],dx=d.x[j]-d.x[v],dz=d.z[j]-d.z[v],length=Math.hypot(dx,dz);
    if(length<4||length>25)continue;
    const x=(d.x[v]+d.x[j])/2,z=(d.z[v]+d.z[j])/2,dist=Math.hypot(x-p.x,z-p.z);
    if(dist>300||best&&dist>=best.dist)continue;
    best={id:`rb-${b}-${v}`,building:b,edge:v,point:p.id,x:x-dz/length*.3,z:z+dx/length*.3,yaw:Math.atan2(-dz,dx),price:10000,dist};
   }
  }
  if(best){used.add(best.building);delete best.dist;out.push(best);}
 }
 return out;
}
