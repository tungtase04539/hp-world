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
// Launch framing snapshots its first safe aim and eases toward it from the
// quaternion that was actually on screen. Filtering the safe target during the
// short blend removes the target chase that used to make a portrait launch hunt.
export function createKiteFraming(THREE){
  const previous=new THREE.Quaternion(),base=new THREE.Quaternion(),offset=new THREE.Quaternion(),target=new THREE.Quaternion(),launchTarget=new THREE.Quaternion();
  const safeKite=new THREE.Vector3(),safeFoot=new THREE.Vector3(),safeHead=new THREE.Vector3();
  let ready=false,launching=false,launchTargetReady=false;
  const portraitSafe=(camera,kx,ky,kz,fx,fy,fz,hx,hy,hz)=>{
    safeKite.set(kx,ky,kz).project(camera);safeFoot.set(fx,fy,fz).project(camera);safeHead.set(hx,hy,hz).project(camera);
    return Math.abs(safeFoot.x)<=.84&&Math.abs(safeHead.x)<=.84&&safeFoot.y>=-.34&&safeHead.y<=.94&&Math.abs(safeKite.x)<=.84&&safeKite.y>=-.48&&safeKite.y<=.56&&safeKite.z<=1&&safeFoot.z<=1&&safeHead.z<=1;
  };
  return {
    reset(camera){previous.copy(camera.quaternion);base.copy(camera.quaternion);launchTarget.copy(camera.quaternion);offset.identity();ready=true;launching=false;launchTargetReady=false;},
    begin(camera,launch=false){
      if(!ready)this.reset(camera);
      if(launch&&!launching){previous.copy(camera.quaternion);launchTargetReady=false;launching=true;}
      else if(!launch)launching=false;
    },
    aim(camera,launch=false,dt=0){
      base.copy(camera.quaternion);
      if(launch){
        if(!launchTargetReady){launchTarget.copy(base);launchTargetReady=true;}
        else launchTarget.slerp(base,1-Math.exp(-Math.max(0,dt)*6));
      }
    },
    apply(camera,dt,cap,launch=false,kx=NaN,ky=NaN,kz=NaN,fx=NaN,fy=NaN,fz=NaN,hx=NaN,hy=NaN,hz=NaN){
      const hasSafe=Number.isFinite(kx)&&Number.isFinite(fx)&&Number.isFinite(hx);
      if(launch&&launchTargetReady)target.copy(launchTarget);
      else target.copy(base);
      if(hasSafe&&launch){
        // A filtered target may lag behind a kite that has reached an edge of
        // the safe band. Use this frame's solved safe aim in that case; the
        // displayed quaternion still approaches it monotonically from the
        // on-screen orientation.
        camera.quaternion.copy(target);camera.updateMatrixWorld();
        if(!portraitSafe(camera,kx,ky,kz,fx,fy,fz,hx,hy,hz))target.copy(base);
      }
      const angle=previous.angleTo(target),step=Math.max(0,cap);
      let fraction=angle>0?Math.min(1,step/angle):1;
      camera.quaternion.slerpQuaternions(previous,target,fraction);camera.updateMatrixWorld();
      if(hasSafe&&!portraitSafe(camera,kx,ky,kz,fx,fy,fz,hx,hy,hz)){
        // The direct target is safe, but the shortest arc can cross a portrait
        // edge while the avatar and kite are moving. Stay on the largest safe
        // prefix of this monotone arc; this never adds a second correction or
        // reverses the launch velocity.
        let lo=0,hi=fraction;
        camera.quaternion.copy(previous);camera.updateMatrixWorld();
        if(portraitSafe(camera,kx,ky,kz,fx,fy,fz,hx,hy,hz)){
          for(let i=0;i<8;i++){
            const mid=(lo+hi)*.5;camera.quaternion.slerpQuaternions(previous,target,mid);camera.updateMatrixWorld();
            if(portraitSafe(camera,kx,ky,kz,fx,fy,fz,hx,hy,hz))lo=mid;else hi=mid;
          }
          fraction=lo;camera.quaternion.slerpQuaternions(previous,target,fraction);camera.updateMatrixWorld();
        }else{
          camera.quaternion.slerpQuaternions(previous,target,fraction);camera.updateMatrixWorld();
        }
      }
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
