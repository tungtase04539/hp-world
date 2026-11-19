// DRUMFIX1: pure strike kinematics for the school drum (metres, world frame, no THREE).
// The stick tip is the controlled point: contact() is on the skin centre ('mat') or the
// upper shell band nearest the drummer ('tang'); the right palm is driven onto
// contact - dir*GRIP_TO_TIP by the rig's two-bone hold solver, and the stick is aimed from
// the live palm at the tip target, so body proportions only change the arm, never the tip.
import {R1_SURVEY} from '../../lm/thptnq_r1_pose.js';

export const GRIP_TO_TIP=.60;          // createDrumStick: grip at origin, striking end at -0.60
export const TIP_RADIUS=.019;          // knob radius; its centre stops this far off the surface
export const SHOULDER_R=Object.freeze([-.182,1.40,-.015]); // models_kit SK, right = -X (actor faces +Z)
const APPROACH=Math.PI/4,REACH=1.02,STANCE_SIDE=.182;
export const STRIKE_TIMING=Object.freeze({contact:.04,rebound:.16,settle:.45,windup:.30,top:.12,miss:.11});
const READY=.35,PRE=.08,COCK=80*Math.PI/180,RAISE=.20,PULL=.12;
const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(...a),norm=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l];};
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export const drumRadiusAt=s=>.51+.10*(1-(2*s/R1_SURVEY.length)**2);

// Head frame of drumPose(): h = outward head normal (towards the yard), u = lateral.
export function headFrame(pose,y0=0){
  const ax=pose.axis,h=[-ax[0],0,-ax[1]],u=[ax[1],0,-ax[0]];
  return {centre:[pose.frontHead.x,y0+pose.axisY,pose.frontHead.z],h,u,ax:[ax[0],0,ax[1]]};
}
// Drummer spot beside the head at 45 deg, right shoulder towards the drum, facing the head centre.
export function drummerSpot(pose,y0=0){
  const F=headFrame(pose,y0);let best=null;
  for(const side of [1,-1]){
    const ray=norm(add([F.h[0]*Math.cos(APPROACH),0,F.h[2]*Math.cos(APPROACH)],F.u,side*Math.sin(APPROACH)));
    const shoulder=add(F.centre,ray,REACH),face=[-ray[0],0,-ray[2]],yaw=Math.atan2(face[0],face[2]);
    const right=[-Math.cos(yaw),0,Math.sin(yaw)],body=add(shoulder,right,-STANCE_SIDE);
    // Right shoulder must sit nearer the drum axis than the body centre (arm does not cross the chest).
    const inward=-side*dot(right,F.u);
    if(!best||inward>best.inward)best={x:body[0],z:body[2],yaw:Math.atan2(F.centre[0]-body[0],F.centre[2]-body[2]),side,inward};
  }
  return {x:best.x,z:best.z,yaw:best.yaw,side:best.side};
}
// Tip target point (centre of the knob) for a surface.
export function contactPoint(pose,surface,y0=0,side=drummerSpot(pose,y0).side){
  const F=headFrame(pose,y0);
  if(surface!=='tang')return add(F.centre,F.h,TIP_RADIUS);
  const s=.05,radial=norm(add([0,Math.sin(Math.PI/4),0],F.u,side*Math.cos(Math.PI/4)));
  return add(add(F.centre,F.ax,s),radial,drumRadiusAt(-R1_SURVEY.length/2+s)+TIP_RADIUS);
}
// Lift k: 0 = tip on the surface, 1 = full wind-up. dt = seconds since the last input
// (Infinity when none); tau = seconds to the next unjudged note (NaN when none).
export function strikeLift(dt,tau,reduced=false){
  const T=STRIKE_TIMING;let k;
  if(!(dt>=0))dt=Infinity;
  const reb=dt<T.contact?0:dt<T.rebound?.7*(1-(1-(dt-T.contact)/(T.rebound-T.contact))**2):dt<T.settle?.7+(READY-.7)*smooth((dt-T.rebound)/(T.settle-T.rebound)):READY;
  const anticipating=Number.isFinite(tau)&&tau<=T.windup&&tau>=-T.miss&&dt>=T.contact;
  if(anticipating){
    const antic=tau>T.top?READY+(1-READY)*smooth((T.windup-tau)/(T.windup-T.top)):tau>0?PRE+(1-PRE)*(tau/T.top)**2:PRE;
    k=tau>T.top?Math.max(antic,reb):antic;
  }else k=reb;
  return reduced?k*.4:k;
}
// Full pose for the lift: palm target, stick direction (grip -> tip) and tip target.
export function strikePose(contact,shoulder,k){
  const d=norm(sub(contact,add(shoulder,[0,.15,0]))),up=[0,1,0];
  const upPerp=norm(add(up,d,-dot(up,d))),flat=norm([d[0],0,d[2]]),theta=k*COCK;
  const dir=norm(add([d[0]*Math.cos(theta),d[1]*Math.cos(theta),d[2]*Math.cos(theta)],upPerp,Math.sin(theta)));
  const palm=add(add(add(contact,d,-GRIP_TO_TIP),up,k*RAISE),flat,-k*PULL);
  return {palm,dir,tip:add(palm,dir,GRIP_TO_TIP),d};
}
// Signed penetration of a tip centre below the hit surface (positive = inside), metres.
export function penetration(pose,surface,tip,y0=0){
  const F=headFrame(pose,y0);
  if(surface!=='tang')return TIP_RADIUS-dot(sub(tip,F.centre),F.h);
  const rel=sub(tip,F.centre),along=dot(rel,F.ax),radial=len(add(rel,F.ax,-along));
  return drumRadiusAt(-R1_SURVEY.length/2+Math.max(0,along))+TIP_RADIUS-radial;
}
// The N1 'full' LOD grip morph (n1_character gripMorph on quantized full geometry) throws the hand
// vertices metres away (seen 19/11 as a plank from the fist to the floor); lite curls correctly.
export const fullGripSafe=rig=>rig?.n1Status?.()?.lod==='full'?0:1;
