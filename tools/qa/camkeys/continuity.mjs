// CAMKEYS1: replay production movement and camera together under sustained input.
import {setup,cameraHost} from '../staircam/audit.mjs';
import {movementHost} from '../nqcampus/collision_audit.mjs';
import {movementPoses} from './poses.mjs';
export async function continuousInputs(inputs){
  const ctx=await setup(),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const failures=[];let samples=0,hidden=0,max=0,flips=0;
  for(const pose of movementPoses(ctx))for(const orbit of [0,90,180,270])for(const [f,r]of inputs){
    const H=cameraHost(ctx),M=movementHost(ctx);H.pState.pos.set(pose.x,pose.y,pose.z);M.pState.pos=H.pState.pos;H.cam.stairInput=M.cam.stairInput={};
    Object.assign(H.cam,{yaw:orbit*Math.PI/180,pitch:.34,dist:4,cur:4,snap:true});H.update(1/60);
    Object.assign(M.input,{forward:f,right:r});let first;
    for(let frame=0;frame<24;frame++){
      M.cam.yaw=H.cam.yaw;M.cam.stairMove=H.cam.stairMove;
      const basis=M.cam.stairMove?.(f,r)??M.cam.yaw;first??=basis;
      const displayed=Math.atan2(H.camera.position.x-H.tgt.x,H.camera.position.z-H.tgt.z),error=Math.abs(wrap(displayed-basis))*180/Math.PI;
      samples++;max=Math.max(max,error);hidden+=!!H.cam.hid;flips+=Math.abs(wrap(basis-first))>Math.PI/2;
      if(error>30&&failures.length<20)failures.push({id:pose.id,orbit,f,r,frame,error});
      M.update(1/60,frame/60);H.update(1/60);
    }
  }
  return {samples,hidden,max,flips,failures};
}
