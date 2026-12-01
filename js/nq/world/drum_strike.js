// Deterministic school-drum kinematics (metres, world frame) and post-animation body pose.
// The stick tip is the controlled point: contact() is on the skin centre ('mat') or the
// upper shell band nearest the drummer ('tang'); the right palm is driven onto
// contact - dir*GRIP_TO_TIP by the rig's two-bone hold solver, and the stick is aimed from
// the live palm at the tip target, so body proportions only change the arm, never the tip.
import {R1_SURVEY} from '../../lm/thptnq_r1_pose.js';

export const GRIP_TO_TIP=.60;          // createDrumStick: grip at origin, striking end at -0.60
export const TIP_RADIUS=.019;          // knob radius; its centre stops this far off the surface
export const SHOULDER_R=Object.freeze([-.182,1.40,-.015]); // models_kit SK, right = -X (actor faces +Z)
const APPROACH=Math.PI/4,REACH=.94,STANCE_SIDE=.182;
export const STRIKE_TIMING=Object.freeze({contact:.04,rebound:.16,settle:.45,windup:.30,top:.12,miss:.11});
const READY=.35,PRE=.08;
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
export function strikePose(contact,shoulder,k,options={}){
  const motion=options.motion??{coil:k,arm:k,wrist:k,phase:k===0?'contact':'windup',power:1};
  const forward=norm([contact[0]-shoulder[0],0,contact[2]-shoulder[2]]),up=[0,1,0];
  const h=options.normal??forward.map(v=>-v),side=norm(sub(sub(shoulder,contact),h.map(v=>v*dot(sub(shoulder,contact),h))).map((v,i)=>i===1?0:v));
  const upper=options.upper??.29,fore=options.fore??.26,offset=options.offset??(()=>[0,0,0]);
  const reach=flex=>Math.sqrt(upper*upper+fore*fore+2*upper*fore*Math.cos(flex*Math.PI/180));
  let d,tang,best=Infinity;
  // Choose the contact cone around the skin normal while preserving a bent elbow
  // on different body sizes. The physical 60 cm stick and contact point stay fixed.
  const shell=options.shellMix??(options.surface==='tang'?1:0);
  if(shell>0){
    for(let angle=20;angle<=65;angle+=.25){
      const dir=norm(add(forward,up,Math.tan(angle*Math.PI/180))),wrist=sub(add(contact,dir,-GRIP_TO_TIP),offset(dir));
      const ray=sub(wrist,shoulder),distance=len(ray),along=(upper*upper-fore*fore+distance*distance)/(2*Math.max(distance,1e-6));
      const radius=Math.sqrt(Math.max(0,upper*upper-along*along)),vertical=ray[1]/Math.max(distance,1e-6);
      // DRUM3GAME: a low stick angle at the high shell can make *every* elbow
      // swivel exceed 100 degrees on the short uniform body. Prefer a reachable
      // contact cone with 2 degrees of shoulder margin before fitting elbow flexion.
      const lowestElbow=along*vertical-radius*Math.sqrt(Math.max(0,1-vertical*vertical));
      const score=Math.abs(distance-reach(55))+100*Math.max(0,lowestElbow-upper*Math.sin(8*Math.PI/180));
      if(score<best){best=score;tang=dir;}
    }
  }
  best=Infinity;
  for(let angle=20;angle<=35;angle++){
    const a=angle*Math.PI/180,at=phi=>norm(add(add(h.map(v=>-v*Math.cos(a)),side,-Math.sin(a)*Math.cos(phi)),up,Math.sin(a)*Math.sin(phi)));
    let lo=0,hi=Math.PI*.49;
    for(let n=0;n<32;n++){
      const mid=(lo+hi)/2,dir=at(mid),wrist=sub(add(contact,dir,-GRIP_TO_TIP),offset(dir));
      if(len(sub(wrist,shoulder))<reach(28))lo=mid;else hi=mid;
    }
    const dir=at((lo+hi)/2),wrist=sub(add(contact,dir,-GRIP_TO_TIP),offset(dir));
    const score=Math.abs(len(sub(wrist,shoulder))-reach(28))*100+Math.abs(angle-30)*.0001;
    if(score<best){best=score;d=dir;}
  }
  if(tang)d=norm(add(d,sub(tang,d),shell));
  const hit=add(contact,d,-GRIP_TO_TIP),power=motion.power??1;
  const flex=70+20*motion.arm,armReach=reach(flex);
  // Lift in front of the shoulder; the wrist, not the humerus, cocks the stick back.
  const curl=smooth((motion.arm-.35)/.65);
  const outward=[-forward[2],0,forward[0]];
  let handRay=norm(add(add(forward.map(v=>v*1.15),outward,.40+.45*curl),up,.05+1.10*curl));
  const pitch=(45+85*smooth((motion.wrist-.35)/.65))*Math.PI/180;
  const raised=norm(add(forward.map(v=>v*Math.cos(pitch)),up,Math.sin(pitch)));
  // DRUM3GAME: power shrinks the swing, not the chest-height resting pose.
  const readyLevel=.35*Math.max(power,1e-6);
  const wristBlend=smooth(motion.wrist/readyLevel);let dir=norm(add(d,sub(raised,d),wristBlend));
  if(motion.bounce>0||motion.phase==='rebound'||motion.phase==='recovery'){
    const lift=20*Math.PI/180*(motion.bounce??1)*power,perp=norm(add(up,d,-dot(up,d)));
    const bounced=norm(add(d.map(v=>v*Math.cos(lift)),perp,Math.sin(lift)));
    dir=norm(add(bounced,sub(dir,bounced),motion.settle??0));
  }
  const maxY=((options.headTop??shoulder[1]+.30)-.05-offset(dir)[1]-shoulder[1])/armReach;
  if(handRay[1]>maxY){const y=Math.max(-.8,Math.min(.8,maxY)),r=Math.sqrt((1-y*y)/(handRay[0]**2+handRay[2]**2));handRay=[handRay[0]*r,y,handRay[2]*r];}
  const ready=add(add(shoulder,handRay,armReach),offset(dir));
  const armBlend=smooth(motion.arm/readyLevel),palm=add(hit,sub(ready,hit),armBlend);
  const retreat=.10*(motion.bounce??0)*(1-(motion.settle??0));
  for(let i=0;i<3;i++)palm[i]+=h[i]*retreat;
  for(let i=0;i<3;i++)palm[i]+=h[i]*shell*.12*clamp(motion.wrist/.15);
  if(shell===0){
    // A smooth surface barrier avoids the controller's discrete 3 mm rim correction.
    const depth=dot(sub(add(palm,dir,GRIP_TO_TIP),contact),h),soft=.004*smooth(motion.arm/.35)+1e-8;
    const clearance=(Math.hypot(depth,soft)-depth)/2;
    for(let i=0;i<3;i++)palm[i]+=h[i]*clearance;
  }
  return {palm,dir,tip:add(palm,dir,GRIP_TO_TIP),d,phase:motion.phase,power};
}

// Explicit time phases: the shoulder starts first, then elbow, then wrist.
// No integration or random state: seeking directly to a note is reproducible.
export function strikeMotion(dt,tau,{interval=.5,index=0,surface='mat',shellMix=surface==='tang'?1:0,reduced=false}={}){
  const power=(1-.58*shellMix)*(interval<.4?.55:1)*(1+.05*Math.sin(index*2.399963));
  const scale=reduced?.4:1,wind=Math.min(.33,interval*.66),down=Math.min(.115,wind*.45);
  let arm=.35,wrist=.35,coil=0,bounce=0,settle=0,phase='ready';
  if(dt>=0&&dt<.20){
    phase=dt<.075?'rebound':'recovery';
    bounce=1-(1-smooth(dt/.075))**3;settle=smooth((dt-.075)/.125);
    wrist=(.60*bounce)* (1-settle)+.35*settle;
    arm=.48*smooth(dt/.11)*(1-settle)+.35*settle;
    if(dt===0){phase='contact';arm=wrist=0;}
  }
  if(Number.isFinite(tau)&&tau>0&&tau<=wind&&dt>=.12){
    if(tau>down){phase='windup';coil=smooth((wind-tau)/(wind-down));arm+=(1-arm)*coil;wrist+=(1-wrist)*coil;}
    else {phase='strike';const t=1-tau/down,s=smooth(t);coil=1-smooth(t/.72);arm=1-s;wrist=1-s*s;}
  }
  return {phase,arm:arm*power*scale,wrist:wrist*power*scale,coil:coil*power*scale,power:power*scale,bounce,settle,
    lean:(7+2*(1-coil)*power*scale)*Math.PI/180,twist:12*coil*power*scale*Math.PI/180,
    dip:.006+.003*power*scale*(1-smooth(Math.min(Math.max(0,dt),Number.isFinite(tau)&&tau>=0?tau:Infinity)/.09)),recoil:.025*power*scale*Math.sin(Math.PI*smooth(dt/.18))};
}

export function createStrikeBody(T,rig){
  // DRUM3GAME: DRUM3 shoulder sharing, retaining DRUM2GAME's scaled/root stance.
  let owner=null,rows=[],legs=[],parts={},motionNow=null,armRest=null,foreRest=null,shadowRows=[];
  const v=new T.Vector3(),q=new T.Quaternion(),parent=new T.Quaternion();
  const find=(name,fallback)=>rig.group.getObjectByName(name)??rig[fallback];
  const originalHold=rig.setHold;
  function setHold(spec){
    if(!spec){motionNow=null;rig.setHold=originalHold;restore();for(const r of shadowRows)r.mesh.receiveShadow=r.receive;shadowRows=[];return originalHold?.call(rig,spec);}
    const arm=find('RightArm','armR'),fore=find('RightForeArm','foreR'),hand=find('RightHand','none');
    if(!motionNow||!arm||!fore||!hand||!shadowRows.some(r=>r.mesh.skeleton?.bones.includes(arm)))return originalHold?.call(rig,spec);
    // Start each solve from the same rest frame: shortest swing has zero axial twist.
    arm.quaternion.copy(armRest);fore.quaternion.copy(foreRest);rig.group.updateMatrixWorld(true);
    const contact=1-smooth(motionNow.arm/(.35*Math.max(motionNow.power,1e-6)));
    const elevation=(16+74*contact+62*clamp(motionNow.coil))*Math.PI/180,plane=(35-35*contact)*Math.PI/180;
    const desired=new T.Vector3(-Math.sin(elevation)*Math.cos(plane),-Math.cos(elevation),Math.sin(elevation)*Math.sin(plane));
    const result=originalHold.call(rig,{...spec,bend:[-desired.x,desired.y,desired.z]});
    // Short school rigs can reach the high shell with several elbow swivels.
    // Bound the actual humerus, choosing the nearest point on that elbow circle.
    const local=b=>rig.group.worldToLocal(b.getWorldPosition(new T.Vector3()));
    const shoulder=local(arm),elbow=local(fore).sub(shoulder),axis=local(hand).sub(shoulder);
    const upper=elbow.length(),distance=axis.length();axis.normalize();
    const along=elbow.dot(axis),pole=elbow.clone().addScaledVector(axis,-along),height=pole.length();pole.normalize();
    const down=new T.Vector3(0,-1,0).addScaledVector(axis,axis.y),vertical=down.length();down.normalize();
    let corrected=false;
    const readyBase=['ready','windup'].includes(motionNow.phase)&&!(motionNow.bounce>0)?1:motionNow.settle??0;
    const readyWeight=readyBase*(1-smooth(motionNow.coil/Math.max(motionNow.power,1e-6)));
    if(readyWeight>0&&height>1e-6){
      // The shell target is off-axis: preserve a 24-degree resting abduction
      // around the reachable elbow circle, easing out as the wind-up starts.
      const a=24*Math.PI/180,normal=new T.Vector3(Math.cos(a),-Math.sin(a),0),axial=normal.dot(axis);
      normal.addScaledVector(axis,-axial);const span=normal.length();normal.normalize();
      if(span>1e-6){
        const cosine=-along*axial/(height*span);
        if(Math.abs(cosine)<=1){
          const tangent=new T.Vector3().crossVectors(axis,normal),sine=Math.sqrt(1-cosine*cosine);
          const choices=[-1,1].map(sign=>normal.clone().multiplyScalar(cosine).addScaledVector(tangent,sign*sine));
          const front=choices.filter(p=>axis.y*along+p.y*height<0&&axis.z*along+p.z*height>=0);
          const target=(front.length?front:choices).sort((a,b)=>b.dot(pole)-a.dot(pole))[0];
          const turn=Math.atan2(axis.dot(new T.Vector3().crossVectors(pole,target)),pole.dot(target));
          pole.applyAxisAngle(axis,turn*readyWeight);corrected=true;
        }
      }
    }
    if(distance>1e-6&&height*vertical>1e-6){
      const ceiling=(along*axis.y-upper*Math.sin(10*Math.PI/180))/(height*vertical);
      if(ceiling>-1){
        const across=new T.Vector3().crossVectors(axis,down),angle=Math.atan2(pole.dot(across),pole.dot(down));
        const limit=Math.acos(Math.min(1,ceiling)),a=Math.abs(angle),band=.04;
        // C1 soft minimum reaches the cap without a new angular-velocity corner.
        const bounded=Math.max(0,Math.min(a,limit)-Math.max(0,band-Math.abs(a-limit))**2/(4*band));
        if(bounded<a){
          down.multiplyScalar(Math.cos(bounded)).addScaledVector(across,Math.sign(angle)*Math.sin(bounded));
          pole.copy(down);corrected=true;
        }
      }
    }
    if(corrected){
      arm.quaternion.copy(armRest);fore.quaternion.copy(foreRest);rig.group.updateMatrixWorld(true);
      return originalHold.call(rig,{...spec,bend:[-pole.x,pole.y,pole.z]});
    }
    return result;
  }
  function init(){
    const arm=find('RightArm','armR');if(owner===arm)return;owner=arm;
    parts={hips:find('Hips','hips'),spine:find('Spine01','torso')??find('Spine','torso'),head:find('Head','head'),left:find('LeftArm','armL'),fore:find('LeftForeArm','foreL'),clavicle:find('RightShoulder','none')};
    armRest=arm?.quaternion.clone();foreRest=find('RightForeArm','foreR')?.quaternion.clone();
    legs=['Left','Right'].map((side,i)=>{
      const upper=find(side+'UpLeg',i?'legR':'legL'),lower=find(side+'Leg',i?'shinR':'shinL');
      const foot=find(side+'Foot','none')??lower?.children.find(c=>!c.isBone);
      if(!upper||!lower||!foot)return null;
      const target=rig.group.worldToLocal(foot.getWorldPosition(new T.Vector3()));target.x+=(i?-1:1)*.04;target.z+=(i?-1:1)*.07;
      return {upper,lower,foot,target,rotation:foot.getWorldQuaternion(new T.Quaternion())};
    }).filter(Boolean);
    // DRUM2GAME: keep the planted model root stable across N1's per-frame sole alignment.
    const ancestors=[];for(let b=parts.hips?.parent;b&&b!==rig.group;b=b.parent)ancestors.push(b);
    const bones=new Set([...ancestors,...Object.values(parts),...legs.flatMap(l=>[l.upper,l.lower,l.foot])].filter(Boolean));
    rows=[...bones].map(b=>({b,p:b.position.clone(),q:b.quaternion.clone()}));
  }
  function aim(bone,child,target){
    const origin=bone.getWorldPosition(new T.Vector3()),from=child.getWorldPosition(new T.Vector3()).sub(origin),to=target.clone().sub(origin);
    q.setFromUnitVectors(from.normalize(),to.normalize());bone.parent.getWorldQuaternion(parent);
    bone.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent));bone.updateMatrixWorld(true);
  }
  function restore(){for(const r of rows){r.b.position.copy(r.p);r.b.quaternion.copy(r.q);}rig.group.updateMatrixWorld(true);}
  return {apply(motion){
    init();restore();motionNow=motion;if(originalHold)rig.setHold=setHold;const {hips,spine,head,left,fore,clavicle}=parts;
    // The raised sleeve otherwise casts a dark self-shadow across its own shirt.
    // Only this active rig opts out of receiving; its ground shadow is preserved.
    rig.group.traverse(mesh=>{if(mesh.isSkinnedMesh&&mesh.skeleton?.bones.includes(owner)){
      if(!shadowRows.some(r=>r.mesh===mesh))shadowRows.push({mesh,receive:mesh.receiveShadow});mesh.receiveShadow=false;
    }});
    // DRUM2GAME: shipped GLBs have centimetre bones beneath a .01-scaled armature.
    if(hips){hips.position.y-=motion.dip/hips.parent.getWorldScale(v).y;hips.rotation.y+=motion.twist*.20;}
    if(spine){spine.rotation.x+=motion.lean-motion.recoil;spine.rotation.y+=motion.twist;spine.rotation.z+=4*motion.coil*Math.PI/180;}
    if(clavicle){
      const lift=(12+8*clamp(motion.coil))*Math.PI/180,protract=6*clamp(motion.coil)*Math.PI/180;
      rig.group.getWorldQuaternion(parent);
      const rotation=new T.Quaternion().setFromEuler(new T.Euler(0,protract,-lift));
      const world=parent.clone().multiply(rotation).multiply(parent.clone().invert());
      clavicle.parent.getWorldQuaternion(parent);
      clavicle.quaternion.premultiply(parent.clone().invert().multiply(world).multiply(parent));
    }
    if(head){head.rotation.x-=.055;head.rotation.y-=motion.twist*.6;}
    if(left){left.rotation.x-=.20+.15*motion.coil;left.rotation.z+=.12;}
    if(fore)fore.rotation.x-=.35+.16*motion.coil;
    rig.group.updateMatrixWorld(true);
    for(const l of legs){
      const sh=l.upper.getWorldPosition(new T.Vector3()),el=l.lower.getWorldPosition(new T.Vector3()),end=l.foot.getWorldPosition(new T.Vector3());
      const target=rig.group.localToWorld(v.copy(l.target)).clone(),a=sh.distanceTo(el),b=el.distanceTo(end),axis=target.clone().sub(sh),d=Math.min(axis.length(),a+b-.00001);axis.normalize();
      const along=(a*a-b*b+d*d)/(2*d),height=Math.sqrt(Math.max(0,a*a-along*along));
      const bend=new T.Vector3(0,0,1).applyQuaternion(rig.group.getWorldQuaternion(q));bend.addScaledVector(axis,-bend.dot(axis)).normalize();
      aim(l.upper,l.lower,sh.addScaledVector(axis,along).addScaledVector(bend,height));aim(l.lower,l.foot,target);
      l.foot.parent.getWorldQuaternion(parent);l.foot.quaternion.copy(parent.invert().multiply(l.rotation));l.foot.updateMatrixWorld(true);
    }
    return motion;
  },restore};
}
// Signed penetration of a tip centre below the hit surface (positive = inside), metres.
export function penetration(pose,surface,tip,y0=0){
  const F=headFrame(pose,y0);
  if(surface!=='tang')return TIP_RADIUS-dot(sub(tip,F.centre),F.h);
  const rel=sub(tip,F.centre),along=dot(rel,F.ax),radial=len(add(rel,F.ax,-along));
  return drumRadiusAt(-R1_SURVEY.length/2+Math.max(0,along))+TIP_RADIUS-radial;
}
// GRIP1: normalized weights are decoded at load; both LODs can safely curl.
export const fullGripSafe=()=>1;
