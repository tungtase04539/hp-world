// Lightweight authoritative boat integrator; route/water/collision supplied by CORE.
export const boatSeats = Object.freeze([
  {x:0,z:0.6},{x:-0.45,z:-0.1},{x:0.45,z:-0.1},{x:0,z:-0.8},
]);
export function advanceBoat(state, input, dt, authority) {
  if (!authority?.waterSegment || !authority?.routeContains || !authority?.collides)
    return {ok:false,code:'service_unavailable'};
  if (!state || !input || !['x','z','yaw','speed'].every(k=>Number.isFinite(state[k])) ||
      !Number.isFinite(dt) || dt<=0 || dt>0.25 || !Number.isSafeInteger(state.epoch) || input.epoch!==state.epoch ||
      !Number.isFinite(input.throttle) || !Number.isFinite(input.steer))
    return {ok:false,code:'bad_payload'};
  const throttle=Math.max(-1,Math.min(1,input.throttle));
  const yaw=state.yaw+Math.max(-1,Math.min(1,input.steer))*dt;
  const speed=Math.max(0,Math.min(6,state.speed+throttle*2*dt));
  const next={...state,yaw,speed,x:state.x+Math.sin(yaw)*speed*dt,z:state.z+Math.cos(yaw)*speed*dt};
  if (authority.waterSegment(state,next)!==true || authority.routeContains(next)!==true || authority.collides(state,next)!==false)
    return {ok:false,code:'not_eligible',state:{...state,speed:0}};
  return {ok:true,state:next};
}
