// Reused local-space contacts, independent of the rendered rig and frame rate.
export function createKitePose(){return {right:[-.27,1.22,.29],left:[.37,1.55,.42],leftShoulder:[.18,1.4,0],pitch:0,yaw:0,leftPitch:Math.PI/2,leftYaw:0,lean:0,grip:.9,time:0,plantFeet:true,spoolAngle:0};}
const limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
// @frame
export function updateKitePose(p,s,anchor,dt,steer,line,reduced=false){
  const dx=s.x-anchor.x,dz=s.z-anchor.z,azimuth=Math.atan2(dx,dz),gap=Math.atan2(Math.sin(azimuth-anchor.yaw),Math.cos(azimuth-anchor.yaw));
  // Open 25 degrees: the pinching hand clears the head from the rear camera.
  const bodyGap=Math.atan2(Math.sin(gap-25*Math.PI/180),Math.cos(gap-25*Math.PI/180));
  const turn=limit(bodyGap*(1-Math.exp(-dt*5)),-Math.PI*.5*dt,Math.PI*.5*dt);
  anchor.yaw+=turn;
  const yaw=limit(gap-turn,-50*Math.PI/180,50*Math.PI/180),pitch=limit(Math.atan2(s.y-anchor.y-1.55,Math.hypot(dx,dz)),-.25,55*Math.PI/180),ease=1-Math.exp(-dt*10);
  const headEase=1-Math.exp(-dt*14);
  p.yaw+=(yaw-p.yaw)*headEase;p.pitch+=(pitch-p.pitch)*headEase;p.time=s.time;
  p.leftPitch=Math.PI/2-p.pitch;p.leftYaw=p.yaw;
  const low=s.mode==='stall'||s.mode==='falling',sway=reduced?0:-steer*Math.PI/10,heading=limit(yaw*.4+sway,-.55,.55),sn=Math.sin(heading),cs=Math.cos(heading);
  const toss=!reduced&&s.time<.8?Math.sin(Math.PI*s.time/.8):0;
  const reel=line<0&&!reduced,pay=line>0&&!reduced;
  if(reel)p.spoolAngle+=dt*Math.PI*3; // 1.5 windings / second while S is held.
  p.lean+=((reduced?0:steer*Math.PI/36)-p.lean)*ease;
  for(let i=0;i<2;i++){
    const right=i===0,target=right?p.right:p.left;
    let tx,y,tz;
    if(right){
      let z=.29;y=1.22+Math.sin(pitch)*.07-(low?.28:0)+toss*.08;
      if(reel){y+=.035*Math.sin(p.spoolAngle);z+=.035*Math.cos(p.spoolAngle);}
      tx=limit(-.27*cs+z*sn,-.43,.43);tz=limit(z*cs+.27*sn,.16,.43);
    }else{
      const shoulder=p.leftShoulder,heading=yaw;
      tx=limit(shoulder[0]+.45*Math.sin(heading)*Math.cos(pitch),-.40,.40);
      y=1.55+.25*Math.sin(pitch)-(low?.28:0)+toss*.10-(reel?.09:pay?.035:0);
      tz=Math.max(.42,shoulder[2]+.45*Math.cos(heading)*Math.cos(pitch))+(pay?.065:0)+toss*.02;
    }
    target[0]+=(tx-target[0])*ease;target[1]+=(y-target[1])*ease;target[2]+=(tz-target[2])*ease;
  }
  return p;
}
// @endframe
