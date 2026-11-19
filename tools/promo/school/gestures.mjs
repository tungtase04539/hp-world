import {SITE} from '/js/nq/site.js';
import {yardLayout} from '/js/nq/yard/decor.js';
import {chalkTip,palmFor,CHALK} from '/js/nq/interior/write_gesture.js';
import {strikeLift,strikePose,GRIP_TO_TIP,SHOULDER_R} from '/js/nq/world/drum_strike.js';
import {drumGrip} from './grip.mjs';

export const DRUM_BEATS=Object.freeze([0,30,60,90,120]);

export function createFilmDrum(hp) {
  const T=hp.THREE,drum=hp.nq.qa.drum,rig=hp.player,palm=new T.Vector3(),v=new T.Vector3(),dir=new T.Vector3(),up=new T.Vector3(0,1,0),q=new T.Quaternion();
  let state=null;
  return {place(){hp.pState.pos.set(drum.spot.x,drum.y0+drum.pose.floorY,drum.spot.z);hp.pState.yaw=drum.spot.yaw;},
    update(time,record){
      this.place();rig.group.position.copy(hp.pState.pos);rig.group.rotation.set(0,hp.pState.yaw,0);rig.group.updateMatrixWorld(true);
      const frame=Math.round(time*60),beat=Math.floor(frame/30),surface=beat%2?'tang':'mat';
      if(record&&DRUM_BEATS.includes(frame))drum.strike(surface);
      const dt=(frame%30)/60,tau=(30-frame%30)/60,k=strikeLift(dt,tau);
      const next=beat%2?'mat':'tang',blend=dt>.2?Math.max(0,Math.min(1,(dt-.2)/.18)):0;
      if(drum.poseStroke){
        drum.poseStroke({dt,tau,surface,next,index:beat,interval:.5});
        const pose=drum.snapshot().strike;
        const bone=name=>rig.group.getObjectByName(name),point=name=>bone(name)?.getWorldPosition(new T.Vector3());
        const shoulder=point('RightArm'),elbow=point('RightForeArm'),wrist=point('RightHand'),head=point('Head');
        const local=name=>rig.group.worldToLocal(point(name));
        const upper=shoulder&&elbow?local('RightForeArm').sub(local('RightArm')).normalize():null;
        const measured=shoulder&&elbow&&wrist?{
          elbowFlex:180-shoulder.clone().sub(elbow).angleTo(wrist.clone().sub(elbow))*180/Math.PI,
          upper:upper.toArray(),elevation:upper.angleTo(new T.Vector3(0,-1,0))*180/Math.PI,
          extension:Math.atan2(-upper.z,Math.abs(upper.x))*180/Math.PI,
          bones:['RightShoulder','RightArm','RightForeArm','RightHand','Spine','Spine01','Head'].map(name=>({name,position:local(name).toArray(),quaternion:bone(name).quaternion.toArray()})),
          stickSkinAngle:Math.asin(Math.abs(new T.Vector3(...pose.tip).sub(new T.Vector3(...pose.palm)).normalize().dot(new T.Vector3(-drum.pose.axis[0],0,-drum.pose.axis[1]))))*180/Math.PI,
          wristY:wrist.y,headTop:head?head.y+.14:null,feet:['LeftFoot','RightFoot'].map(name=>point(name)?.toArray())}:null;
        state={...pose,frame,measured,error:new T.Vector3(...pose.tip).distanceTo(v.fromArray(pose.target))};return;
      }
      const contact=drum.contacts[surface].map((x,i)=>x+(drum.contacts[next][i]-x)*blend);
      rig.group.updateMatrixWorld(true);
      const arm=rig.group.getObjectByName('RightArm');
      const shoulder=arm?arm.getWorldPosition(v).toArray():rig.group.localToWorld(v.fromArray(SHOULDER_R)).toArray(),pose=strikePose(contact,shoulder,k);
      const target=rig.group.worldToLocal(v.fromArray(pose.palm)).toArray();
      rig.setHold({right:target,grip:1});
      if(!drumGrip(T,rig,pose.palm,pose.tip,palm,drum.filmGrip))return;
      dir.fromArray(pose.tip).sub(palm).normalize().negate();
      const stick=drum.stick;stick.parent.updateMatrixWorld(true);stick.position.copy(palm);stick.parent.worldToLocal(stick.position);
      stick.quaternion.setFromUnitVectors(up,dir);stick.parent.getWorldQuaternion(q);stick.quaternion.premultiply(q.invert());stick.updateMatrixWorld(true);
      const tip=palm.clone().addScaledVector(dir,-GRIP_TO_TIP);
      state={frame,surface,k,palm:palm.toArray(),tip:tip.toArray(),target:pose.tip,contact,error:tip.distanceTo(v.fromArray(pose.tip))};
    },state:()=>state};
}

export function createYardWrite(hp) {
  const T=hp.THREE,rig=hp.player,display=yardLayout(SITE).display,a=display.yaw*Math.PI/180;
  const frame=new T.Group(),floor=(SITE.groundY??2)+.04;
  frame.position.set(display.x+Math.sin(a)*.071,floor,display.z+Math.cos(a)*.071);frame.rotation.y=a;frame.updateMatrixWorld(true);
  const board={x0:-1.11,x1:1.11,y0:1.135,y1:1.55,z:0,normal:[0,0,1]},spot={x:.65,z:.35};
  const body=frame.localToWorld(new T.Vector3(spot.x,0,spot.z)),yaw=a+Math.PI;
  const chalk=new T.Mesh(new T.CylinderGeometry(.008,.008,CHALK+.015,8),new T.MeshStandardMaterial({color:0xfff4d9,roughness:.9}));
  chalk.name='promo_board_chalk';chalk.userData.dyn=true;hp.scene.add(chalk);
  const palm=new T.Vector3(),tip=new T.Vector3(),target=new T.Vector3(),dir=new T.Vector3(),up=new T.Vector3(0,1,0);
  let state=null;
  return {place(){hp.pState.pos.copy(body);hp.pState.yaw=yaw;},update(time){
    this.place();rig.group.position.copy(body);rig.group.rotation.set(0,yaw,0);rig.group.updateMatrixWorld(true);
    const arm=rig.group.getObjectByName('RightArm'),shoulderY=arm?arm.getWorldPosition(target).y-floor:1.42;
    const localTip=chalkTip(board,spot,time,Math.min(shoulderY,1.25)),worldTip=frame.localToWorld(tip.fromArray(localTip));
    frame.localToWorld(target.fromArray(palmFor(board,localTip)));rig.group.updateMatrixWorld(true);rig.group.worldToLocal(target);
    rig.setHold({right:target.toArray(),grip:.65});
    if(!rig.palmWorld('R',palm))return;
    dir.copy(worldTip).sub(palm);const reach=dir.length(),length=Math.max(CHALK-.03,Math.min(CHALK+.03,reach));dir.normalize();
    chalk.position.copy(palm).addScaledVector(dir,length-(CHALK+.015)/2);chalk.quaternion.setFromUnitVectors(up,dir);chalk.updateMatrixWorld(true);
    const actual=palm.clone().addScaledVector(dir,length),head=rig.group.getObjectByName('Head');
    if(head){head.rotation.y+=-.08+localTip[0]*.13;head.rotation.x+=.06;head.updateMatrixWorld(true);}
    const texture=hp.scene.getObjectByName('nq_yard_messages')?.material?.map,canvas=texture?.image;
    if(canvas?.getContext&&state&&time>state.time&&time-state.time<.04&&localTip[2]===0&&state.localTip[2]===0){
      // A lifted chalk tip breaks the trail; strokes follow measured board coordinates.
      const ctx=canvas.getContext('2d'),point=p=>[(p[0]+1.11)/2.22*canvas.width,(2.265-p[1])/1.13*canvas.height];
      ctx.strokeStyle='#f4f4e5';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(...point(state.localTip));ctx.lineTo(...point(localTip));ctx.stroke();texture.needsUpdate=true;
    }
    state={time,localTip,tip:actual.toArray(),target:worldTip.toArray(),palm:palm.toArray(),error:actual.distanceTo(worldTip),reach,board: {...board},body:body.toArray(),yaw};
  },state:()=>state};
}
