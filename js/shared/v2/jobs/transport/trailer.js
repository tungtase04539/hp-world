// ONE trailer solver, shared by G3f/G5d and the G5b vehicle hook. No rendering or I/O.
// Metres, +Y up, local +Z nose / +X left; heading 0 -> world +Z.
// tractor {x,z,heading}: footprint ground origin. trailer {x,z,heading}: ground under kingpin.
// Hitch: tractor local [0,1.20,-1.50]; trailer pivot [0,1.20,0]. No terrain Y is integrated here.
// theta = wrap(tractor.heading - trailer.heading); signed speed <0 is reverse.
// stepTractorTrailer({tractor,trailer},{speed,turn[,yawRate]},dtSeconds): free-space integration.
// turn is the existing controls convention (+right); yawRate, if supplied, is actual heading rad/s.
// stepTrailer(trailer,{tractorStart,tractorEnd,speed},dtSeconds): observed tractor segment, for v2after.
// Both return frozen {ok,tractor,trailer,theta,guard,controlLimited,dtUsed,fraction}; fraction is
// the accepted portion of the proposed segment. A guard rejects further motion, never snaps angles.
// The host must stop the tractor at that segment boundary and may immediately drive out of the fold.
// predictTrailerPath(state,control,{stepS=1/30}): TWO seconds, left/right ground ribbon edges at rear.
// trailerPoseError(pose,bay): both poses at kingpin ground origin; bay width defaults to D7 3.2m.

const D = Object.freeze({length:9.51,hitchZ:-1.5,width:2.48,rear:-11.6,front:.9,control:75*Math.PI/180,guard:85*Math.PI/180,maxDt:.25,substep:1/120,maxSpeed:100,maxYaw:4,seconds:2});
const wrap = a => Math.atan2(Math.sin(a),Math.cos(a));
const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
const finite = x => typeof x==='number'&&Number.isFinite(x);
const validPose = p => p&&finite(p.x)&&finite(p.z)&&finite(p.heading)&&Math.abs(p.x)<1e9&&Math.abs(p.z)<1e9;
const pose = p => Object.freeze({x:p.x,z:p.z,heading:wrap(p.heading)});
const fail = code => Object.freeze({ok:false,code});
const hitch = t => ({x:t.x+D.hitchZ*Math.sin(t.heading),z:t.z+D.hitchZ*Math.cos(t.heading)});
const thetaOf = (t,h) => wrap(t.heading-h);
const frozenResult = (t,h,dt,guard,limited,fraction=1) => {
  const p=hitch(t);
  return Object.freeze({ok:true,tractor:pose(t),trailer:Object.freeze({x:p.x,z:p.z,heading:wrap(h)}),theta:thetaOf(t,h),guard,controlLimited:limited,dtUsed:dt,fraction});
};
function validControl(c){return c&&finite(c.speed)&&Math.abs(c.speed)<=D.maxSpeed&&(c.turn==null||finite(c.turn))&&(c.yawRate==null||finite(c.yawRate)&&Math.abs(c.yawRate)<=D.maxYaw);}
function check(state,dt){
  if(!finite(dt)||dt<0)return 'dt';
  if(!validPose(state?.tractor)||!validPose(state?.trailer))return 'pose';
  if(Math.abs(thetaOf(state.tractor,state.trailer.heading))>D.guard+1e-9)return 'articulation';
  const p=hitch(state.tractor);
  if(Math.hypot(state.trailer.x-p.x,state.trailer.z-p.z)>1e-4)return 'hitch';
  return null;
}

// Midpoint yaw integration at the D7 v/9.51*sin(theta), including the sign of reverse.
function trailerYaw(h,a,b,speed,dt){
  const hd=wrap(b.heading-a.heading),mid=a.heading+hd*.5;
  const k=speed/D.length*Math.sin(thetaOf(a,h));
  return wrap(h+speed/D.length*Math.sin(wrap(mid-h-k*dt*.5))*dt);
}
function segment(a,b,h,speed,dt){
  const next=trailerYaw(h,a,b,speed,dt),theta=thetaOf(b,next);
  if(Math.abs(theta)<=D.guard+1e-12)return {tractor:b,heading:next,fraction:1,guard:false};
  // Find first safe point along the motion; no articulation clamp or pose correction.
  let lo=0,hi=1,accepted=a,angle=h;
  for(let i=0;i<30;i++){
    const f=(lo+hi)*.5,p={x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,heading:a.heading+wrap(b.heading-a.heading)*f};
    const y=trailerYaw(h,a,p,speed,dt*f);
    if(Math.abs(thetaOf(p,y))<=D.guard){lo=f;accepted=p;angle=y;}else hi=f;
  }
  return {tractor:accepted,heading:angle,fraction:lo,guard:true};
}

export const stepTractorTrailer = Object.freeze((state,control,dt) => {
  const error=check(state,dt);if(error)return fail(error);
  if(!validControl(control))return fail('control');
  const used=Math.min(D.maxDt,dt);let t={...state.tractor,heading:wrap(state.tractor.heading)},h=wrap(state.trailer.heading),limited=false;
  if(used===0)return Object.freeze({ok:true,tractor:Object.freeze({...state.tractor}),trailer:Object.freeze({...state.trailer}),theta:thetaOf(t,h),guard:false,controlLimited:false,dtUsed:0,fraction:1});
  const n=Math.ceil(used/D.substep),ds=used/n;
  for(let i=0;i<n;i++){
    const theta=thetaOf(t,h),speed=control.speed;
    let omega=control.yawRate??-speed/2.6*Math.tan(clamp(control.turn??0,-1,1)*.41/(1+Math.abs(speed)/15));
    const trailerRate=speed/D.length*Math.sin(theta);
    if(Math.abs(theta)>=D.control&&Math.sign(theta)*(omega-trailerRate)>0){
      // Remove only steering that increases the fold. Straight reverse may still reach the hard guard.
      if(omega*Math.sign(theta)>0)omega=0;
      limited=true;
    }
    const nh=t.heading+omega*ds,mid=t.heading+omega*ds*.5;
    const end={x:t.x+speed*Math.sin(mid)*ds,z:t.z+speed*Math.cos(mid)*ds,heading:nh};
    const r=segment(t,end,h,speed,ds);t=r.tractor;h=r.heading;
    if(r.guard)return frozenResult(t,h,used,true,limited,(i+r.fraction)/n);
  }
  return frozenResult(t,h,used,false,limited);
});

export const stepTrailer = Object.freeze((trailer,observation,dt) => {
  const a=observation?.tractorStart,b=observation?.tractorEnd,state={tractor:a,trailer};
  const error=check(state,dt);if(error)return fail(error);
  if(!validPose(b)||!finite(observation.speed)||Math.abs(observation.speed)>D.maxSpeed)return fail('observation');
  const used=Math.min(D.maxDt,dt);
  if(used===0)return Object.freeze({ok:true,tractor:Object.freeze({...a}),trailer:Object.freeze({...trailer}),theta:thetaOf(a,trailer.heading),guard:false,controlLimited:false,dtUsed:0,fraction:1});
  // A paused/invalid giant frame accepts only its bounded portion of the observed segment.
  const frameFraction=used/dt,hd=wrap(b.heading-a.heading),n=Math.ceil(used/D.substep),ds=used/n;
  const distance=Math.hypot(b.x-a.x,b.z-a.z)*frameFraction;
  if(distance>D.maxSpeed*used+.01||Math.abs(hd)*frameFraction>D.maxYaw*used+.01)return fail('segment');
  let t={...a,heading:wrap(a.heading)},h=wrap(trailer.heading),limited=false;
  for(let i=0;i<n;i++){
    const f=(i+1)/n*frameFraction,end={x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,heading:a.heading+hd*f};
    const theta=thetaOf(t,h);
    if(Math.abs(theta)>=D.control&&Math.sign(theta)*hd>1e-12&&Math.sign(theta)*(hd/dt-observation.speed/D.length*Math.sin(theta))>0)return frozenResult(t,h,used,false,true,i/n*frameFraction);
    if(Math.abs(theta)>=D.control&&Math.sign(theta)*(hd/dt-observation.speed/D.length*Math.sin(theta))>0)limited=true;
    const r=segment(t,end,h,observation.speed,ds);t=r.tractor;h=r.heading;
    if(r.guard)return frozenResult(t,h,used,true,limited,(i+r.fraction)/n*frameFraction);
  }
  return frozenResult(t,h,used,false,limited,frameFraction);
});

export const predictTrailerPath = Object.freeze((state,control,options={}) => {
  if(check(state,0)||!validControl(control))return fail('prediction');
  const step=options.stepS??1/30;if(!finite(step)||step<D.substep||step>D.maxDt)return fail('step');
  const count=Math.ceil(D.seconds/step),dt=D.seconds/count,samples=[];let s=state;
  for(let i=0;i<=count;i++){
    const p=s.trailer,h=p.heading,sn=Math.sin(h),cs=Math.cos(h),cx=p.x+D.rear*sn,cz=p.z+D.rear*cs;
    samples.push(Object.freeze({t:i*dt,tractor:pose(s.tractor),trailer:pose(p),theta:thetaOf(s.tractor,h),
      left:Object.freeze({x:cx+D.width*.5*cs,z:cz-D.width*.5*sn}),right:Object.freeze({x:cx-D.width*.5*cs,z:cz+D.width*.5*sn})}));
    if(i<count){const r=stepTractorTrailer(s,control,dt);if(!r.ok)return r;s=r;}
  }
  return Object.freeze({ok:true,seconds:D.seconds,samples:Object.freeze(samples)});
});

export const trailerPoseError = Object.freeze((p,bay) => {
  if(!validPose(p)||!validPose(bay)||!finite(bay.width??3.2)||(bay.width??3.2)<=0)return fail('bay');
  const dx=p.x-bay.x,dz=p.z-bay.z,s=Math.sin(bay.heading),c=Math.cos(bay.heading),lateral=dx*c-dz*s,longitudinal=dx*s+dz*c,angle=wrap(p.heading-bay.heading);
  // Entire 12.5 m body, not just the kingpin or axle centre, must fit the 3.2 m bay.
  const projectedHalfWidth=D.width*.5*Math.abs(Math.cos(angle)),rear=lateral+D.rear*Math.sin(angle),front=lateral+D.front*Math.sin(angle);
  const clearance=(bay.width??3.2)*.5-Math.max(Math.abs(rear),Math.abs(front))-projectedHalfWidth;
  return Object.freeze({ok:true,offsetM:Math.hypot(dx,dz),lateralM:lateral,longitudinalM:longitudinal,angleRad:Math.abs(angle),signedAngleRad:angle,angleDeg:Math.abs(angle)*180/Math.PI,clearanceM:clearance,fits:clearance>=-1e-9});
});
