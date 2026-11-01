// Reused local-space contacts, independent of the rendered rig and frame rate.
export function createKitePose(){return {right:[-.27,1.22,.29],left:[.25,1.48,.33],pitch:0,yaw:0,leftPitch:Math.PI/2,leftYaw:0,lean:0,grip:.9,time:0,plantFeet:true,spoolAngle:0};}
const limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
// @frame
export function updateKitePose(p,s,anchor,dt,steer,line,reduced=false){
  const dx=s.x-anchor.x,dz=s.z-anchor.z,azimuth=Math.atan2(dx,dz),gap=Math.atan2(Math.sin(azimuth-anchor.yaw),Math.cos(azimuth-anchor.yaw));
  // An open stance keeps the spool visible; the head takes the remaining 40 degrees.
  const bodyGap=Math.atan2(Math.sin(gap-.7),Math.cos(gap-.7));
  const turn=limit(bodyGap*(1-Math.exp(-dt*5)),-Math.PI*.5*dt,Math.PI*.5*dt);
  anchor.yaw+=turn;
  const yaw=limit(gap-turn,-50*Math.PI/180,50*Math.PI/180),pitch=limit(Math.atan2(s.y-anchor.y-1.55,Math.hypot(dx,dz)),-.25,55*Math.PI/180),ease=1-Math.exp(-dt*10);
  p.yaw+=(yaw-p.yaw)*ease;p.pitch+=(pitch-p.pitch)*ease;p.time=s.time;
  p.leftPitch=Math.PI/2-p.pitch;p.leftYaw=p.yaw;
  const low=s.mode==='stall'||s.mode==='falling',sway=reduced?0:-steer*Math.PI/10,heading=limit(yaw*.4+sway,-.55,.55),sn=Math.sin(heading),cs=Math.cos(heading);
  const toss=!reduced&&s.time<.8?Math.sin(Math.PI*s.time/.8):0;
  const reel=line<0&&!reduced,pay=line>0&&!reduced;
  if(reel)p.spoolAngle+=dt*Math.PI*3; // 1.5 windings / second while S is held.
  p.lean+=((reduced?0:steer*Math.PI/36)-p.lean)*ease;
  for(let i=0;i<2;i++){
    const right=i===0,target=right?p.right:p.left;
    let x=right?-.27:.25,y=(right?1.22:1.48)+Math.sin(pitch)*.07-(low?.28:0)+toss*(right?.08:.18),z=right?.29:.33;
    if(right&&reel){y+=.035*Math.sin(p.spoolAngle);z+=.035*Math.cos(p.spoolAngle);}
    if(!right){z+=pay?.065:reel?-.09:0;y+=pay?-.035:0;z+=toss*.035;}
    const tx=x*cs+z*sn,tz=limit(z*cs-x*sn,.16,.43);
    target[0]+=(limit(tx,-.43,.43)-target[0])*ease;target[1]+=(y-target[1])*ease;target[2]+=(tz-target[2])*ease;
  }
  return p;
}
// @endframe
