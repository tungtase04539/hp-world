import {readFileSync} from 'node:fs';
import * as THREE from '../../lib/three.module.js';
import * as helpers from '../../js/hobby/kite_camera.js';
import {createKiteState} from '../../js/hobby/kite_sim.js';
const source=readFileSync(process.env.ACT1_KITE_SOURCE||new URL('../../js/hobby/kite_world.js',import.meta.url),'utf8');
const body=source.match(/\/\/ @frame\r?\n  (function cameraFrame[\s\S]+?)\r?\n  \/\/ @endframe/)[1];
export function fixture(yaw,{width=390,height=844,touch=true,distance=6,pitch=.22,sourceTransform=s=>s}={}){
  const view=new THREE.PerspectiveCamera(60,width/height,.3,2000),pos=new THREE.Vector3(0,2,0),state=createKiteState(),wind={dx:1,dz:0,ms:5};
  const game={cam:{yaw,pitch,dist:distance,lastDrag:-Infinity},camera:view,pState:{pos,yaw:0},renderer:{domElement:{clientHeight:height}},isTouch:()=>touch};
  const session={state,wind,anchor:{x:0,z:0},active:()=>true,returning:()=>false,restoring:()=>false};
  const framing=helpers.createKiteFraming(THREE);
  const hook=new Function('THREE','game','session','kiteCameraYaw','kiteCameraSide','kiteCameraFov','trunkNear','framing',`
    const look=new THREE.Vector3(),head=new THREE.Vector3(),projected=new THREE.Vector3(),foot=new THREE.Vector3(),restoreLook=new THREE.Quaternion(),restoreTarget=new THREE.Quaternion();
    let cameraAge=0,cameraSide=1,fitBoom=9,restoreBlend=1,baseFov=60,kiteFov=60,restorePending=false;
    ${sourceTransform(body)};return {frame:cameraFrame,capture(){restoreLook.copy(game.camera.quaternion);restorePending=true;},pending(){return restorePending;}};
  `)(THREE,game,session,helpers.kiteCameraYaw,helpers.kiteCameraSide,helpers.kiteCameraFov,()=>false,framing);
  function orbit(){const c=game.cam,cp=Math.cos(c.pitch);view.position.set(pos.x+Math.sin(c.yaw)*cp*c.dist,pos.y+2.2+Math.sin(c.pitch)*c.dist,pos.z+Math.cos(c.yaw)*cp*c.dist);view.lookAt(pos.x,pos.y+2.2,pos.z);view.updateMatrixWorld();}
  orbit();framing.reset(view);const previous=view.quaternion.clone();let lastYaw;
  function tick(dt){
    orbit();hook.frame(view,null,dt);const angle=previous.angleTo(view.quaternion)*180/Math.PI;previous.copy(view.quaternion);
    const v=view.getWorldDirection(new THREE.Vector3()),yaw=Math.atan2(v.x,v.z),angular=lastYaw===undefined?0:Math.atan2(Math.sin(yaw-lastYaw),Math.cos(yaw-lastYaw));lastYaw=yaw;
    const foot=pos.clone().project(view),head=pos.clone().add(new THREE.Vector3(0,1.8,0)).project(view),kite=new THREE.Vector3(state.x,state.y,state.z).project(view);
    const safe=[foot,head].every(p=>Math.abs(p.x)<=.840001&&p.y>=-.340001&&p.y<=.940001&&Math.abs(p.z)<=1)&&Math.abs(kite.x)<=.840001&&kite.y>=-.480001&&kite.y<=.560001&&Math.abs(kite.z)<=1;
    return {angle,angular,safe,foot:foot.toArray(),head:head.toArray(),kite:kite.toArray()};
  }
  return {game,session,view,hook,framing,tick,orbit,capture(){hook.capture();previous.copy(view.quaternion);}};
}
