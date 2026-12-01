// The camera keeps its side through small steering corrections around zero.
// @frame
export function kiteCameraSide(phi,previous=1){return phi>.18?1:phi<-.18?-1:previous;}
// @endframe
// @frame
export function kiteCameraFov(current,fit,base){
  return Math.min(68,Math.max(Math.min(60,base),2*Math.atan(Math.tan(current*Math.PI/360)*fit)*180/Math.PI));
}
// @endframe
// main.updateCamera rebuilds its quaternion before the hook. Keep the last
// displayed orientation separately, including the snapshot taken by io.show.
export function createKiteFraming(THREE){
  const previous=new THREE.Quaternion(),base=new THREE.Quaternion(),target=new THREE.Quaternion(),delta=new THREE.Quaternion();
  const error=new THREE.Vector3(),velocity=new THREE.Vector3(),nextError=new THREE.Vector3(),back=new THREE.Vector3();
  const safeKite=new THREE.Vector3(),safeFoot=new THREE.Vector3(),safeHead=new THREE.Vector3();
  let ready=false,launching=false,retreat=0;
  // A backward camera translation can satisfy every portrait plane without
  // spending any extra angular budget. It is only needed when the current
  // on-screen orientation and the moving subjects cannot yet fit together.
  function retreatFor(point,camera,minY,maxY){
    point.applyMatrix4(camera.matrixWorldInverse);
    const depth=-point.z,ty=Math.tan(camera.fov*Math.PI/360),tx=ty*camera.aspect;
    return Math.max(0,camera.near-depth+.001,Math.abs(point.x)/(.82*tx)-depth,
      point.y/(ty*(point.y<0?minY:maxY))-depth);
  }
  return {
    reset(camera){previous.copy(camera.quaternion);base.copy(camera.quaternion);velocity.set(0,0,0);retreat=0;ready=true;launching=false;},
    begin(camera,launch=false){
      if(!ready)this.reset(camera);
      if(launch&&!launching)velocity.set(0,0,0);
      launching=launch;
    },
    aim(camera){base.copy(camera.quaternion);},
    protect(camera,kx,ky,kz,fx,fy,fz,hx,hy,hz){
      safeKite.set(kx,ky,kz);safeFoot.set(fx,fy,fz);safeHead.set(hx,hy,hz);
      const extra=Math.max(retreatFor(safeKite,camera,-.48,.56),retreatFor(safeFoot,camera,-.34,.94),retreatFor(safeHead,camera,-.34,.94));
      if(extra>1e-8){retreat+=extra;back.set(0,0,extra+1e-7).applyQuaternion(camera.quaternion);camera.position.add(back);camera.updateMatrixWorld();}
    },
    apply(camera,dt,cap,launch=false,kx=NaN,ky=NaN,kz=NaN,fx=NaN,fy=NaN,fz=NaN,hx=NaN,hy=NaN,hz=NaN){
      target.copy(base);
      if(launch){
        // Exact critically damped spring in world angular coordinates. omega=14
        // settles a fixed framing offset to 2.4% in .4 s, starting at zero speed.
        delta.copy(target).invert().premultiply(previous).normalize();
        if(delta.w<0)delta.set(-delta.x,-delta.y,-delta.z,-delta.w);
        const sine=Math.hypot(delta.x,delta.y,delta.z),angle=2*Math.atan2(sine,delta.w);
        error.set(delta.x,delta.y,delta.z).multiplyScalar(sine>1e-10?angle/sine:2);
        const elapsed=Math.max(0,dt),decay=Math.exp(-14*elapsed);
        nextError.copy(error).multiplyScalar(1+14*elapsed).addScaledVector(velocity,elapsed).multiplyScalar(decay);
        velocity.multiplyScalar(1-14*elapsed).addScaledVector(error,-196*elapsed).multiplyScalar(decay);
        if(error.dot(nextError)<0){nextError.set(0,0,0);velocity.set(0,0,0);}
        const nextAngle=nextError.length(),scale=nextAngle>1e-10?Math.sin(nextAngle*.5)/nextAngle:.5;
        delta.set(nextError.x*scale,nextError.y*scale,nextError.z*scale,Math.cos(nextAngle*.5));
        target.premultiply(delta).normalize();
      }
      const angle=previous.angleTo(target),step=Math.max(0,cap);
      camera.quaternion.slerpQuaternions(previous,target,angle>0?Math.min(1,step/angle):1);
      camera.updateMatrixWorld();
      retreat*=Math.exp(-Math.max(0,dt)*6);
      if(launch&&Number.isFinite(kx)&&Number.isFinite(fx)&&Number.isFinite(hx)){
        safeKite.set(kx,ky,kz);safeFoot.set(fx,fy,fz);safeHead.set(hx,hy,hz);
        retreat=Math.max(retreat,retreatFor(safeKite,camera,-.48,.56),
          retreatFor(safeFoot,camera,-.34,.94),retreatFor(safeHead,camera,-.34,.94));
      }
      if(retreat>1e-8){back.set(0,0,retreat+1e-7).applyQuaternion(camera.quaternion);camera.position.add(back);}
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
