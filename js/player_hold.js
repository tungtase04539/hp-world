// Optional, reversible contact pose. Targets are metres in the actor's local +Z frame.
// The caller reapplies after animation; before() removes only our previous overlay.
import * as THREE from 'three';
export function createPlayerHold(group, chains, {head, neck, torso, legs=[]}={}) {
  const bones=[...new Set([...chains.flatMap(c=>[c.arm,c.fore,c.wrist].filter(Boolean)),head,neck,torso,...legs.flatMap(c=>[c.arm,c.fore,c.wrist].filter(Boolean))].filter(Boolean))];
  const saved=bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone()}));
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),target=new THREE.Vector3(),axis=new THREE.Vector3(),bend=new THREE.Vector3(),wanted=new THREE.Vector3(),from=new THREE.Vector3(),to=new THREE.Vector3();
  const palmOffset=new THREE.Vector3(),contact=new THREE.Vector3();
  const parent=new THREE.Quaternion(),q=new THREE.Quaternion(),world=new THREE.Quaternion(),basis=new THREE.Quaternion(),turn=new THREE.Quaternion(),euler=new THREE.Euler();
  group.updateMatrixWorld(true);group.getWorldQuaternion(parent).invert();
  const headRest=head?.getWorldQuaternion(new THREE.Quaternion()).premultiply(parent),neckRest=neck?.getWorldQuaternion(new THREE.Quaternion()).premultiply(parent);
  const torsoRest=torso?.getWorldQuaternion(new THREE.Quaternion()).premultiply(parent);
  let applied=false,active=false,lastTime=0,stepping=null,stepAge=0;
  for(const leg of legs){leg.local=group.worldToLocal(leg.tip.getWorldPosition(new THREE.Vector3()));leg.planted=new THREE.Vector3();leg.start=new THREE.Vector3();leg.end=new THREE.Vector3();leg.plantedQ=new THREE.Quaternion();leg.startQ=new THREE.Quaternion();leg.endQ=new THREE.Quaternion();leg.rest=leg.tip.getWorldQuaternion(new THREE.Quaternion()).premultiply(parent);}
  function before(){if(!applied)return;for(const s of saved){s.b.position.copy(s.p);s.b.quaternion.copy(s.q);}applied=false;}
  function aim(bone,tip,point){
    bone.getWorldPosition(a);tip.getWorldPosition(from).sub(a).normalize();to.copy(point).sub(a).normalize();
    q.setFromUnitVectors(from,to);bone.parent.getWorldQuaternion(parent);
    bone.quaternion.premultiply(turn.copy(parent).invert().multiply(q).multiply(parent));bone.updateMatrixWorld(true);
  }
  function orient(bone,rotation){bone.parent.getWorldQuaternion(parent);bone.quaternion.copy(parent.invert().multiply(rotation));bone.updateMatrixWorld(true);}
  function solve(chain,point,isLeg=false,kin=null){
    const {arm,fore,tip,wrist,side}=chain;
    const wristPitch=side>0?kin?.leftPitch??Math.PI/2:Math.PI/2,wristYaw=side>0?kin?.leftYaw||0:0;
    if(wrist&&!isLeg){group.getWorldQuaternion(world);world.multiply(q.setFromEuler(euler.set(wristPitch,wristYaw,0,'YXZ')));orient(wrist,world);}
    arm.getWorldPosition(a);fore.getWorldPosition(b);(wrist||tip).getWorldPosition(c);
    target.copy(point);
    palmOffset.set(0,0,0);
    if(wrist&&!isLeg){tip.getWorldPosition(palmOffset).sub(c);target.sub(palmOffset);}
    const upper=a.distanceTo(b),lower=b.distanceTo(c);
    axis.copy(target).sub(a);
    if(!isLeg&&kin?.plantFeet&&side>0&&axis.length()>upper+lower-.02){
      // Shorter rigs lower the lift before pulling the hand back behind the head.
      // Preserve the offered line's horizontal contact whenever the reach allows it.
      group.getWorldQuaternion(basis).invert();axis.applyQuaternion(basis);
      const radius=upper+lower-.02,horizontal=Math.hypot(axis.x,axis.z);
      if(horizontal>radius*.98){axis.x*=radius*.98/horizontal;axis.z*=radius*.98/horizontal;}
      const height=Math.sqrt(Math.max(0,radius*radius-axis.x*axis.x-axis.z*axis.z));
      axis.y=Math.max(-height,Math.min(height,axis.y));axis.applyQuaternion(basis.invert());
    }
    const d=Math.max(Math.abs(upper-lower)+.025,Math.min(axis.length(),upper+lower-(isLeg?.018:.02)));axis.normalize();target.copy(a).addScaledVector(axis,d);
    // Publish the reachable PALM contact before solving, accounting for the wrist
    // offset. The toss must not advertise a contact outside the real rig's reach.
    if(!isLeg&&kin?.plantFeet){
      contact.copy(target).add(palmOffset);group.worldToLocal(contact);contact.toArray(side>0?kin.left:kin.right);
      if(side>0&&kin.leftShoulder){contact.copy(a);group.worldToLocal(contact);contact.toArray(kin.leftShoulder);}
    }
    const along=(upper*upper-lower*lower+d*d)/(2*d),high=Math.sqrt(Math.max(0,upper*upper-along*along));
    group.getWorldQuaternion(basis);bend.set(side*.75,isLeg?0:-.7,isLeg?1:-.15).applyQuaternion(basis);bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    wanted.copy(a).addScaledVector(axis,along).addScaledVector(bend,high);
    aim(arm,fore,wanted);aim(fore,wrist||tip,target);
    if(wrist&&!isLeg){group.getWorldQuaternion(world);world.multiply(q.setFromEuler(euler.set(wristPitch,wristYaw,0,'YXZ')));orient(wrist,world);}
    if(isLeg&&wrist)orient(wrist,chain.plantedQ);
  }
  function apply(kin){
    before();if(!kin){active=false;stepping=null;return;}
    for(const s of saved){s.p.copy(s.b.position);s.q.copy(s.b.quaternion);}applied=true;
    group.updateMatrixWorld(true);
    if(!active){for(const leg of legs){leg.tip.getWorldPosition(leg.planted);leg.tip.getWorldQuaternion(leg.plantedQ);}lastTime=kin.time||0;active=true;}
    const dt=Math.max(0,Math.min(.05,(kin.time||0)-lastTime));lastTime=kin.time||0;
    if(torso){
      if(kin.plantFeet){group.getWorldQuaternion(world).multiply(q.setFromEuler(euler.set(0,0,kin.lean||0))).multiply(torsoRest);orient(torso,world);}
      else{torso.rotation.z+=kin.lean||0;torso.updateMatrixWorld(true);}
    }
    const pitch=Math.max(-.25,Math.min(55*Math.PI/180,kin.pitch||0)),yaw=Math.max(-50*Math.PI/180,Math.min(50*Math.PI/180,kin.yaw||0));
    if(neck&&(kin.pitch!==undefined||kin.yaw!==undefined)){group.getWorldQuaternion(world).multiply(q.setFromEuler(euler.set(-pitch*.35,yaw*.35,0,'YXZ'))).multiply(neckRest);orient(neck,world);}
    if(head&&(kin.pitch!==undefined||kin.yaw!==undefined)){group.getWorldQuaternion(world).multiply(q.setFromEuler(euler.set(-pitch,yaw,0,'YXZ'))).multiply(headRest);orient(head,world);}
    for(const chain of chains){const p=chain.side>0?kin.left:kin.right;if(p){wanted.fromArray(p);group.localToWorld(wanted);solve(chain,wanted,false,kin);}}
    // Keep the support foot planted while the other takes a small turning/backward step.
    // No Walk clip/root translation is mixed into a stationary hobby pose.
    if(kin.plantFeet&&legs.length){
      if(!stepping){let distance=.065;for(const leg of legs){wanted.copy(leg.local);group.localToWorld(wanted);const d=wanted.distanceTo(leg.planted);if(d>distance){distance=d;stepping=leg;}}if(stepping){stepping.start.copy(stepping.planted);stepping.startQ.copy(stepping.plantedQ);group.getWorldQuaternion(stepping.endQ).multiply(stepping.rest);stepping.end.copy(stepping.local);group.localToWorld(stepping.end);stepAge=0;}}
      if(stepping){stepAge+=dt;const t=Math.min(1,stepAge/.28),ease=t*t*(3-2*t);stepping.planted.lerpVectors(stepping.start,stepping.end,ease);stepping.plantedQ.slerpQuaternions(stepping.startQ,stepping.endQ,ease);stepping.planted.y+=Math.sin(t*Math.PI)*.07;if(t>=1)stepping=null;}
      for(const leg of legs)solve(leg,leg.planted,true);
    }
    group.updateMatrixWorld(true);
  }
  function palm(side,out){const chain=chains[side==='L'?0:1];return chain.tip.getWorldPosition(out);}
  return {apply,before,palm};
}
