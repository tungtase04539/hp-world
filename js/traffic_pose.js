// Presentation state only. Admission, collision and route progress use a.x/z/h.
// Keeping this separate also lets riders and contact shadows share the body pose.
const TAU=2*Math.PI;
const angle=a=>((a+Math.PI)%TAU+TAU)%TAU-Math.PI;
export function advanceTrafficPose(a,dt){
  let p=a.renderPose;
  if(!p){
    const x=Math.fround(a.x),z=Math.fround(a.z);
    return a.renderPose={x,z,h:a.h,still:false,sh:Math.sin(a.h),ch:Math.cos(a.h),olderX:x,olderZ:z,simX:a.x,simZ:a.z,s:a.s,ref:a.e*2+a.dir};
  }
  if(dt<=0)return p;
  const ref=a.e*2+a.dir,sameProgress=p.ref===ref&&Math.abs(a.s-p.s)<1e-7;
  const held=!!a.holdReason||a.v<.2,dx=a.x-p.simX,dz=a.z-p.simZ;
  // Once two identical draw frames have converged, an unchanged held body
  // is already the exact fixed point of the projection below.
  if(p.still&&held&&Object.is(a.s,p.s)&&ref===p.ref&&Object.is(a.x,p.simX)&&Object.is(a.z,p.simZ))return p;
  let heading=p.h;
  if(!held||!sameProgress){
    let wanted=a.h;
    // At a tangent-probe branch, the accepted displacement gives the continuous
    // direction of travel. A lateral correction with fixed s cannot steer it.
    if(!sameProgress&&dx*dx+dz*dz>1e-6&&dx*Math.sin(wanted)+dz*Math.cos(wanted)<-1e-6)wanted=Math.atan2(dx,dz);
    const limit=6*dt;heading+=Math.max(-limit,Math.min(limit,angle(wanted-heading)));
  }
  const sameHeading=Object.is(heading,p.h);
  const sh=sameHeading?p.sh:Math.sin(heading),ch=sameHeading?p.ch:Math.cos(heading);
  const fx=Math.fround(sh),fz=Math.fround(ch),norm=fx*fx+fz*fz;
  const rx=a.x-p.x,rz=a.z-p.z,lateral=(rx*fz-rz*fx)/norm;
  const side=Math.max(-(held?.8:2.5)*dt,Math.min((held?.8:2.5)*dt,lateral));
  let forward=held&&sameProgress?0:Math.max(0,(rx*fx+rz*fz)/norm);
  // Protect both consecutive frames and the 10 Hz pose used by traffic QA.
  // The second constraint matters when a moving body's heading is changing.
  forward=Math.max(forward,-((p.x-p.olderX)*fx+(p.z-p.olderZ)*fz)/norm);
  let x=Math.fround(p.x+forward*fx+side*fz),z=Math.fround(p.z+forward*fz-side*fx);
  const back=Math.min((x-p.x)*fx+(z-p.z)*fz,(x-p.olderX)*fx+(z-p.olderZ)*fz);
  if(back<0){
    // Compensate only Float32 projection error, below a tenth of a millimetre.
    const correction=-back/norm+1e-4;
    x=Math.fround(x+correction*fx);z=Math.fround(z+correction*fz);
  }
  p.still=Object.is(x,p.x)&&Object.is(z,p.z)&&Object.is(heading,p.h)&&Object.is(p.x,p.olderX)&&Object.is(p.z,p.olderZ);
  p.olderX=p.x;p.olderZ=p.z;p.x=x;p.z=z;p.h=heading;p.sh=sh;p.ch=ch;
  p.simX=a.x;p.simZ=a.z;p.s=a.s;p.ref=ref;
  return p;
}
