// The standing disc clears trunks for the player; the 9 m camera boom can still reach a tree.
// Keep the requested boom length and choose the nearest clear side angle for the world view.
// @frame
export function kiteCameraYaw(x,z,yaw,distance,trunkNear){
  if(!trunkNear(x+Math.sin(yaw)*distance,z+Math.cos(yaw)*distance,3.5))return yaw;
  for(let step=1;step<=6;step++){
    const delta=step*Math.PI/12,plus=yaw+delta,minus=yaw-delta;
    if(!trunkNear(x+Math.sin(plus)*distance,z+Math.cos(plus)*distance,3.5))return plus;
    if(!trunkNear(x+Math.sin(minus)*distance,z+Math.cos(minus)*distance,3.5))return minus;
  }
  return yaw;
}
// @endframe
