import {createFlowerExchange} from '/js/nq/shared/gesture_flowers.js';
import {loadFilmTeacher} from './teacher.mjs';
import {createPalmDriver,ease,shoulderHeight} from '/js/nq/shared/gesture_rig.js';

export async function createFilmFlowers(hp,url,onHandover) {
  const T=hp.THREE,teacher=await loadFilmTeacher(hp,url),giver=hp.player,receiver=teacher.rig;
  giver.setGender('male');await giver.ready;giver.setHold(null);giver.animate(1/60,0,0,0);
  for(let i=0;i<30;i++)giver.tickN1(1/60,0);
  const teacherAt=new T.Vector3(-209.05,2.08,269.3),end=new T.Vector3(-209.97,2.08,269.101),start=end.clone().add(new T.Vector3(-.95,0,-.2));
  const yaw=Math.atan2(teacherAt.x-end.x,teacherAt.z-end.z);
  receiver.group.position.copy(teacherAt);receiver.group.rotation.y=yaw+Math.PI;
  giver.group.position.copy(end);giver.group.rotation.y=yaw;giver.group.updateMatrixWorld(true);receiver.group.updateMatrixWorld(true);
  hp.scene.traverse(o=>{if(o.userData?.nqTeacherId==='nq_t04')o.visible=false;});
  const relaxed=[],planted=[];giver.group.traverse(o=>{if(o.isBone&&/^(Left|Right)(Arm|ForeArm|Hand)$/.test(o.name))relaxed.push([o,o.quaternion.clone()]);if(o.isBone&&/Hips|UpLeg|Leg|Foot|Toe/i.test(o.name))planted.push([o,o.position.clone(),o.quaternion.clone()]);});
  const root=giver.group.getObjectByName('N1_male'),standingY=root.position.y;
  const exchange=createFlowerExchange({THREE:T,giver,receiver,scene:hp.scene,onHandover});
  exchange.update(.2);const sharedTarget=exchange.state().target;
  sharedTarget[0]+=.10;sharedTarget[1]+=.14;sharedTarget[2]+=.022;
  exchange.bouquet.mesh.scale.setScalar(1.3);
  const atlas=exchange.bouquet.mesh.material.map.image,ctx=atlas.getContext('2d');
  ['#fff0ce','#397953','#f24235','#ffd443'].forEach((colour,i)=>{ctx.fillStyle=colour;ctx.fillRect(i*16,0,16,16);});exchange.bouquet.mesh.material.map.needsUpdate=true;
  const withdraw=createPalmDriver({THREE:T,rig:giver}),height=shoulderHeight(T,giver),v=new T.Vector3();
  let releaseFrom=null,releaseState=null;
  let current=0;
  const animate=giver.animate.bind(giver);
  giver.animate=(dt)=>{const speed=current<.6?start.distanceTo(end)/.6:0;animate(dt,speed/4,current,speed);};
  function place(time){current=time;const walk=Math.max(0,Math.min(1,time/.6));hp.pState.pos.copy(start).lerp(end,walk);hp.pState.yaw=yaw;}
  return {place,info:teacher.info,update(time){
    current=time;place(time);giver.group.position.copy(hp.pState.pos);giver.group.rotation.set(0,yaw,0);giver.group.updateMatrixWorld(true);
    if(time>=.6){const w=ease((time-.6)/.2);for(const [b,p,q] of planted){b.position.lerp(p,w);b.quaternion.slerp(q,w);}root.position.y+=(standingY-root.position.y)*w;}giver.group.updateMatrixWorld(true);
    teacher.update(time);receiver.group.position.copy(teacherAt);receiver.group.rotation.y=yaw+Math.PI+.15*Math.max(0,1-time/.5)-.45*ease((time-1.15)/.8);
    const spine=receiver.group.getObjectByName('Spine01');if(spine)spine.rotation.y-=.10*ease((time-1)/.6);receiver.group.updateMatrixWorld(true);
    const waiting=[];if(time<.75)receiver.group.traverse(o=>{if(o.isBone&&/^(Left|Right)(Arm|ForeArm|Hand)$/.test(o.name))waiting.push([o,o.quaternion.clone()]);});
    const gestureTime=time<=.6?.2:time<=1?.2+(time-.6)*1.5:.8+(time-1)*.7;
    exchange.update(gestureTime);
    const welcoming=ease((time-.2)/.55);for(const [bone,rest] of waiting)bone.quaternion.slerpQuaternions(rest,bone.quaternion.clone(),welcoming);receiver.group.updateMatrixWorld(true);
    if(time>=1){
      releaseFrom??=Object.fromEntries(['L','R'].map((side,i)=>{giver.palmWorld(side,v);return [i?'right':'left',giver.group.worldToLocal(v).toArray()];}));
      const u=ease((time-1)/.65),targets={};
      for(const [key,side] of [['left',1],['right',-1]])targets[key]=releaseFrom[key].map((x,i)=>x+([side*.18,height-.53,.13][i]-x)*u);
      releaseState=withdraw.apply(targets,1);
      if(time>=1.65){giver.setHold(null);for(const [b,q] of relaxed)b.quaternion.copy(q);giver.group.updateMatrixWorld(true);}
      const head=giver.group.getObjectByName('Head');if(head){head.rotation.x+=.13*Math.sin(Math.PI*Math.max(0,Math.min(1,(time-1.3)/1)));head.updateMatrixWorld(true);}
    }
  },state:()=>({filmTime:current,...exchange.state(),releasedPalms:releaseState,teacher:teacher.info,teacherArms:receiver.armPose()})};
}
