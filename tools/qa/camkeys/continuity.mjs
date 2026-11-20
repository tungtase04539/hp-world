// CAMKEYS1: replay production movement and camera together under sustained input.
import {setup,cameraHost} from '../staircam/audit.mjs';
import {movementHost} from '../nqcampus/collision_audit.mjs';
import {movementPoses} from './poses.mjs';
export async function continuousInputs(inputs,{full=false,warmup=0,aspect=16/9,only=null,orbits=null,checkGeometry=false}={}){
  const ctx=await setup(),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const failures=[],flipExamples=[],screenFailures=[],geometryFailures=[];let samples=0,hidden=0,max=0,flips=0,screenMax=0,moving=0,screenOver30=0,occluded=0,clip=0;
  // CAMKEYS2: build the production collision host once, then reset each episode.
  // CI keeps all volumes/inputs and the J1 orbit-zero witness; QA retains all orbits.
  const M=movementHost(ctx);
  for(const [index,pose] of [...movementPoses(ctx).entries()].filter(([,p])=>!only||p.id===only))for(const orbit of orbits||(full?[0,90,180,270]:[pose.volume==='NQEND1_J1'?0:index%4*90]))for(const [f,r]of inputs){
    const H=cameraHost(ctx);H.pState.pos.set(pose.x,pose.y,pose.z);M.pState.pos=H.pState.pos;M.pState.vy=0;M.pState.onGround=true;H.cam.stairInput=M.cam.stairInput={};
    H.camera.aspect=aspect;H.camera.updateProjectionMatrix();Object.assign(M.input,{forward:0,right:0});
    Object.assign(H.cam,{yaw:orbit*Math.PI/180,pitch:.34,dist:4,cur:4,snap:true});H.update(1/60);
    for(let i=0;i<warmup;i++){Object.assign(M.cam,{yaw:H.cam.yaw,stair:H.cam.stair,stairMove:H.cam.stairMove});M.update(1/60,i/60);H.update(1/60);}
    Object.assign(M.input,{forward:f,right:r});let first;
    for(let frame=0;frame<24;frame++){
      M.cam.yaw=H.cam.yaw;M.cam.stair=H.cam.stair;M.cam.stairMove=H.cam.stairMove;
      const basis=M.cam.stairMove?.(f,r,M.pState.pos)??M.cam.yaw;first??=basis;
      const displayed=Math.atan2(H.camera.position.x-H.tgt.x,H.camera.position.z-H.tgt.z),error=Math.abs(wrap(displayed-basis))*180/Math.PI;
      samples++;max=Math.max(max,error);hidden+=!!H.cam.hid;flips+=Math.abs(wrap(basis-first))>Math.PI/2;
      if(Math.abs(wrap(basis-first))>Math.PI/2&&flipExamples.length<12)flipExamples.push({id:pose.id,orbit,f,r,frame,first,basis});
      if(error>30&&failures.length<20)failures.push({id:pose.id,orbit,f,r,frame,error});
      H.camera.updateMatrixWorld(true);const before=M.pState.pos.clone().project(H.camera);
      if(checkGeometry){
        const c=H.camera.position,p=M.pState.pos,m=H.camera.matrixWorld.elements,n=H.camera.near,half=n*Math.tan(H.camera.fov*Math.PI/360),wide=half*aspect;
        const blocked=ctx.tri.seg(c.x,c.y,c.z,p.x,p.y+1.2,p.z,.05,.15,true,true)>=0&&ctx.tri.seg(c.x,c.y,c.z,p.x,p.y+1.7,p.z,.05,.15,true,true)>=0;
        let near=false;
        for(const x of [-wide,wide])for(const y of [-half,half])if(ctx.tri.seg(c.x,c.y,c.z,c.x+m[0]*x+m[4]*y-m[8]*n,c.y+m[1]*x+m[5]*y-m[9]*n,c.z+m[2]*x+m[6]*y-m[10]*n,.001,0,true,true)>=0)near=true;
        occluded+=blocked;clip+=near;
        if((blocked||near)&&geometryFailures.length<12)geometryFailures.push({id:pose.id,orbit,f,r,frame,blocked,near});
      }
      M.update(1/60,frame/60);
      const after=M.pState.pos.clone().project(H.camera),x=(after.x-before.x)*aspect,y=after.y-before.y,length=Math.hypot(x,y);
      if(length>1e-7){
        const angle=Math.acos(Math.max(-1,Math.min(1,(x*r+y*f)/length/Math.hypot(f,r))))*180/Math.PI;
        moving++;screenMax=Math.max(screenMax,angle);screenOver30+=angle>30;
        if(angle>30&&screenFailures.length<20)screenFailures.push({id:pose.id,orbit,f,r,frame,angle,p:M.pState.pos.toArray()});
      }
      H.update(1/60);
    }
  }
  return {samples,hidden,max,flips,failures,flipExamples,moving,screenMax,screenOver30,screenFailures,occluded,clip,geometryFailures};
}
