// The camera keeps its side through small steering corrections around zero.
// @frame
export function kiteCameraSide(phi,previous=1){return phi>.18?1:phi<-.18?-1:previous;}
// @endframe
// @frame
export function kiteCameraFov(current,fit,base){
  return Math.min(68,Math.max(Math.min(60,base),2*Math.atan(Math.tan(current*Math.PI/360)*fit)*180/Math.PI));
}
// @endframe
// One persistent correction relative to the unframed aim, plus the last displayed
// quaternion. main.updateCamera rebuilds its own quaternion before every hook.
export function createKiteFraming(THREE){
  const previous=new THREE.Quaternion(),base=new THREE.Quaternion(),offset=new THREE.Quaternion(),target=new THREE.Quaternion();
  let ready=false;
  return {
    reset(camera){previous.copy(camera.quaternion);offset.identity();ready=true;},
    begin(camera){if(!ready)this.reset(camera);},
    aim(camera){base.copy(camera.quaternion);},
    apply(camera,dt,cap){
      target.copy(base).invert().multiply(camera.quaternion);
      offset.slerp(target,1-Math.exp(-Math.max(0,dt)*6));
      target.copy(base).multiply(offset);
      const angle=previous.angleTo(target),step=cap;
      camera.quaternion.slerpQuaternions(previous,target,angle>0?Math.min(1,step/angle):1);
      previous.copy(camera.quaternion);camera.updateMatrixWorld();
    },
  };
}
// Reject both a trunk at the boom endpoint and canopy along the first 15 m of the sightline.
// @frame
function clearRay(x,z,yaw,distance,trunkNear,kx,kz,ky,cy,viewYaw,maxGap){
  if(Math.abs(Math.atan2(Math.sin(yaw-viewYaw),Math.cos(yaw-viewYaw)))>maxGap)return false;
  const cx=x+Math.sin(yaw)*distance,cz=z+Math.cos(yaw)*distance;
  if(trunkNear(cx,cz,3.5))return false;
  const dx=kx-cx,dz=kz-cz,length=Math.hypot(dx,dz,ky-cy);
  for(let d=5;d<=15&&d<length;d+=5)if(trunkNear(cx+dx*d/length,cz+dz*d/length,3.5))return false;
  return true;
}
// @endframe
// @frame
export function kiteCameraYaw(x,z,yaw,distance,trunkNear,kx=x,kz=z,ky=0,cy=0,viewYaw=yaw,maxGap=Infinity){
  if(clearRay(x,z,yaw,distance,trunkNear,kx,kz,ky,cy,viewYaw,maxGap))return yaw;
  for(let step=1;step<=6;step++){
    const delta=step*Math.PI/12,plus=yaw+delta,minus=yaw-delta;
    if(clearRay(x,z,plus,distance,trunkNear,kx,kz,ky,cy,viewYaw,maxGap))return plus;
    if(clearRay(x,z,minus,distance,trunkNear,kx,kz,ky,cy,viewYaw,maxGap))return minus;
  }
  return Number.isFinite(maxGap)?NaN:yaw;
}
// @endframe
