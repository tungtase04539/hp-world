// Rendering only. Rule decisions use integer milliseconds/millimetres in shuttle_sim.
export const GRAVITY = 9.81;
export const TAU = 7 / GRAVITY;
export const dragK = t => TAU * (1 - Math.exp(-Math.max(0, t) / TAU));
export function solveLaunch({dx=0,dy=0,T,w=0}) {
  if (!(T>0) || ![dx,dy,T,w].every(Number.isFinite)) throw Error('bad_flight');
  const k=dragK(T);
  return {v0x:(dx-w*(T-k))/k,v0y:(dy+GRAVITY*TAU*T)/k-GRAVITY*TAU};
}
export function flightAt(f,tMs) {
  const from=f.from||{x:0,y:.5,z:0},to=f.to||{x:0,y:.25,z:0},T=(f.T??f.durationMs??1600)/1000;
  const t=Math.max(0,Math.min(T,tMs/1000)),phase=t/T,k=dragK(t),decay=Math.exp(-t/TAU);
  const wind=typeof f.wind==='number'?{x:f.wind,z:0}:(f.wind||{}),wx=wind.x||0,wz=wind.z||0;
  const a=solveLaunch({dx:to.x-from.x,dy:to.y-from.y,T,w:wx}),b=solveLaunch({dx:to.z-from.z,T,w:wz});
  return {x:phase===1?to.x:from.x+a.v0x*k+wx*(t-k),y:phase===1?to.y:from.y+(a.v0y+7)*k-7*t,
    z:phase===1?to.z:from.z+b.v0x*k+wz*(t-k),vx:(a.v0x-wx)*decay+wx,vy:(a.v0y+7)*decay-7,vz:(b.v0x-wz)*decay+wz,phase};
}
export function flightOrientation(f,tMs) {
  const p=flightAt(f,tMs),from=f.from||{y:.5},to=f.to||{y:.25},T=(f.T??1600)/1000;
  const {v0y}=solveLaunch({dy:to.y-from.y,T});
  const apexMs=TAU*Math.log((v0y+7)/7)*1000;
  return {axis:{x:p.vx,y:p.vy,z:p.vz},flip:Math.max(0,Math.min(1,(tMs-apexMs)/120)),spin:tMs*.0012,apexMs};
}
