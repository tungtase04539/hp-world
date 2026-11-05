// Metres, seconds and radians; +Z is the bow at yaw=0. No world/clock dependencies.
import { freezeData } from '../../econ.js';

const finite = Number.isFinite;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const radians = deg => deg * Math.PI / 180;
export const pilotAngle = Object.freeze(a => Math.atan2(Math.sin(a), Math.cos(a)));

export const hullCorners = Object.freeze((state, vessel) => {
  const sin = Math.sin(state.yawRad), cos = Math.cos(state.yawRad), points = [];
  for (const z of [-vessel.lengthM / 2, vessel.lengthM / 2]) for (const x of [-vessel.beamM / 2, vessel.beamM / 2])
    points.push({ x: state.x + x * cos + z * sin, z: state.z - x * sin + z * cos });
  // Ordered perimeter, rather than the two pairs used by attachment sockets.
  return freezeData([points[0], points[1], points[3], points[2]]);
});

const cross = (a,b,c) => (b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
function convexHull(points) {
  const p = [...points].sort((a,b) => a.x-b.x || a.z-b.z), a = [], b = [];
  for (const v of p) { while (a.length>1 && cross(a.at(-2),a.at(-1),v)<=0) a.pop(); a.push(v); }
  for (const v of p.toReversed()) { while (b.length>1 && cross(b.at(-2),b.at(-1),v)<=0) b.pop(); b.push(v); }
  a.pop(); b.pop(); return a.concat(b);
}
function polygonClearance(points, boundary) {
  let area=0, result=Infinity;
  for(let i=0;i<boundary.length;i++) area+=boundary[i].x*boundary[(i+1)%boundary.length].z-boundary[(i+1)%boundary.length].x*boundary[i].z;
  const sign=Math.sign(area);
  for(let i=0;i<boundary.length;i++) {
    const a=boundary[i], b=boundary[(i+1)%boundary.length], length=Math.hypot(b.x-a.x,b.z-a.z);
    for(const p of points) result=Math.min(result,sign*cross(a,b,p)/length);
  }
  return result;
}
function pointDistance(p, polygon) {
  let distance=Infinity, positive=false, negative=false;
  for(let i=0;i<polygon.length;i++) {
    const a=polygon[i],b=polygon[(i+1)%polygon.length], dx=b.x-a.x,dz=b.z-a.z;
    const t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz || 1),0,1);
    distance=Math.min(distance,Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz));
    const c=cross(a,b,p); if(c>0) positive=true; if(c<0) negative=true;
  }
  return positive && negative ? distance : 0;
}

// The convex sweep encloses all translation. The sagitta additionally encloses the
// rotating corners' arcs: testing just a centre or the four final corners is unsafe.
export const sweptHullClearance = Object.freeze((before, after, task) => {
  const a=hullCorners(before,task.vessel), b=hullCorners(after,task.vessel);
  const radius=Math.hypot(task.vessel.lengthM,task.vessel.beamM)/2;
  const sag=radius*(1-Math.cos(Math.abs(pilotAngle(after.yawRad-before.yawRad))/2));
  const channelM=Math.min(polygonClearance(a,task.channel.polygon),polygonClearance(b,task.channel.polygon))-sag;
  let sweep;
  const buoys=task.buoys.map(buoy => {
    const remote=Math.min(Math.hypot(before.x-buoy.position.x,before.z-buoy.position.z),Math.hypot(after.x-buoy.position.x,after.z-buoy.position.z))-radius;
    let clearanceM=remote-buoy.radiusM;
    if(remote <= task.physics.channelWidthM) {
      sweep ??= convexHull([...a,...b]);
      clearanceM=pointDistance(buoy.position,sweep)-buoy.radiusM-sag;
    }
    return { id:buoy.id, clearanceM, sideOkay:buoy.side==='port'
      ? Math.min(...a.map(p=>p.x),...b.map(p=>p.x))>buoy.position.x
      : Math.max(...a.map(p=>p.x),...b.map(p=>p.x))<buoy.position.x };
  });
  return freezeData({ channelM, buoys, depthM:task.channel.depthM-task.vessel.draftM });
});

export const initialPilotState = Object.freeze(task => freezeData({
  x:task.vessel.start.x, z:task.vessel.start.z, yawRad:task.vessel.start.yawRad,
  yawRateRadS:0, commandRudderDeg:0, rudderDeg:0, speedMs:0, sideSpeedMs:0,
  telegraph:1, engineTargetMs:0, vx:0, vz:0, travelM:0,
  minHullClearanceM:task.channel.widthM/2-task.vessel.beamM/2,
  grounded:false, collision:false, fault:null
}));

export const stepPilot = Object.freeze((state, input, dtS, task) => {
  if (!finite(dtS) || dtS<=0) return state;
  const t=task.physics, dt=Math.min(dtS,task.simulation.maxBacklogSeconds);
  const numeric=['x','z','yawRad','yawRateRadS','rudderDeg','speedMs','sideSpeedMs','travelM','minHullClearanceM'];
  if (!state || numeric.some(k=>!finite(state[k]))) return freezeData({...initialPilotState(task),fault:'invalid_state'});
  const {rudder=0,telegraph=1,tug=0}=input ?? {};
  if(!finite(rudder)||Math.abs(rudder)>1||!Number.isInteger(telegraph)||telegraph<0||telegraph>=t.telegraphTargetsMs.length||!finite(tug)||Math.abs(tug)>1)
    return freezeData({...state,fault:'invalid_input'});
  const commandRudderDeg=rudder*t.design.rudderLimitDeg;
  const slew=t.design.rudderLimitDeg/t.rudderFullTravelSeconds*dt;
  const rudderDeg=state.rudderDeg+clamp(commandRudderDeg-state.rudderDeg,-slew,slew);
  // Exact first-order response for the held substep's actual rudder and telegraph.
  const yawRateRadS=state.yawRateRadS+(t.nomotoKPerS*radians(rudderDeg)-state.yawRateRadS)*(1-Math.exp(-dt/t.nomotoTS));
  const yawRad=pilotAngle(state.yawRad+yawRateRadS*dt);
  const engineTargetMs=t.telegraphTargetsMs[telegraph];
  const speedMs=state.speedMs+(engineTargetMs-state.speedMs)*(1-Math.exp(-dt/t.speedResponseS));
  const sideSpeedMs=state.sideSpeedMs+(tug*t.tugPushAccelerationMs2*t.speedResponseS-state.sideSpeedMs)*(1-Math.exp(-dt/t.speedResponseS));
  const drift=task.weather;
  const vx=Math.sin(yawRad)*speedMs+Math.cos(yawRad)*sideSpeedMs+drift.current.x+drift.wind.x;
  const vz=Math.cos(yawRad)*speedMs-Math.sin(yawRad)*sideSpeedMs+drift.current.z+drift.wind.z;
  const after={...state,x:state.x+vx*dt,z:state.z+vz*dt,yawRad,yawRateRadS,commandRudderDeg,rudderDeg,
    telegraph,engineTargetMs,speedMs,sideSpeedMs,vx,vz,travelM:state.travelM+Math.hypot(vx,vz)*dt};
  const clear=sweptHullClearance(state,after,task);
  return freezeData({...after,minHullClearanceM:Math.min(state.minHullClearanceM,clear.channelM),
    grounded:state.grounded||clear.channelM<0||clear.depthM<0,
    collision:state.collision||clear.buoys.some(b=>b.clearanceM<=0)});
});
