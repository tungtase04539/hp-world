import {signalPhase} from '../traffic_rules.js';
// The same stripe geometry as roadnet/traffic_control. Learning evidence only.
export function stopTargets(roadNet){
 if(roadNet?.signalLines)return roadNet.signalLines.map(line=>{
  const lane=Math.min(2,line.hw/2);
  const junction=roadNet.junctions?.find(j=>j.signal&&j.plan===line.plan);
  return {x:line.x-2*line.tx-line.tz*lane,z:line.z-2*line.tz+line.tx*lane,
   y:(junction?.h??2)+.1,dx:line.dx,dz:line.dz,jx:line.jx,jz:line.jz,
   phase:line.phase,plan:line.plan,entry:line.ref};
 });
 return (roadNet?.junctions||[]).filter(j=>j.signal).flatMap(j=>j.arms.filter(a=>a.stop&&['p','s','t','r'].includes(a.c)).map(a=>{
  const lane=Math.min(2, a.hw/2),along=a.trim+4.9+2;
   return {x:a.ox+a.dx*along+a.dz*lane,z:a.oz+a.dz*along-a.dx*lane,
   y:(j.h||0)+.1,dx:a.dx,dz:a.dz,jx:j.x,jz:j.z,phase:a.ph ?? (Math.abs(a.dx)>=Math.abs(a.dz)?0:1),plan:j.plan};
 }));
}
export function legalStop(target,{pos,yaw,speed,mounted},seconds){
 if(!target||!mounted||!Number.isFinite(speed)||Math.abs(speed)>.15)return false;
 if(Math.hypot(pos.x-target.x,pos.z-target.z)>1.4||Math.abs(pos.y-target.y)>1.5)return false;
 if(Math.sin(yaw)*target.dx+Math.cos(yaw)*target.dz>-.85)return false;
 return signalPhase(target,seconds).vehicle===0;
}
