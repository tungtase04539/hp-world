// Independent observation predicates. These never consult the runtime context's
// allowed()/violation counters, so a broken route gate cannot certify itself.
import {bodySamples} from './payload.mjs';
export function unpublishedBody(a,{resident,retiring=new Set(),coreRadius=1600,tileSize=450,bounds},admission=true){
  for(const [x,z]of bodySamples(a)){
    if(Math.hypot(x,z)<coreRadius)continue;
    const key=`${Math.floor(x/tileSize)},${Math.floor(z/tileSize)}`;
    if(bounds&&(x<bounds.minX||x>bounds.maxX||z<bounds.minZ||z>bounds.maxZ)||!resident.has(key)||admission&&retiring.has(key))return {key,x,z};
  }
  return null;
}
export function redEntry(before,after,control,phase,halfLength){
  if(!before||after.type==='walk'||!control?.j.signal||phase?.vehicle!==0||before.controlPassed)return false;
  const stop=control.stop-halfLength;
  // A new (possibly forged) grant on after.controlPassed must not hide entry.
  return before.e===after.e&&before.dir===after.dir&&before.s<=stop&&after.s>stop;
}
export function displacement(before,after,frameDt,integrated=null){
  const elapsed=frameDt+(before.acc||0),distance=Math.hypot(after.x-before.x,after.z-before.z),maximum=(before.vmax||before.walkV||0)*elapsed+.5;
  return {distance,maximum,elapsed,frameDt,integratedElapsed:integrated?.reduce((s,q)=>s+q.dt,0)??null,integratedSubsteps:integrated?.length??null,violates:distance>maximum+1e-8};
}
