import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as camera from '../js/hobby/kite_camera.js';
import {createKiteSession} from '../js/hobby/kite_session.js';
import {readFileSync} from 'node:fs';
import * as THREE from '../lib/three.module.js';

test('F1: fit never exceeds 68 degrees, including an initially wider camera',()=>{
  assert.equal(typeof camera.kiteCameraFov,'function');
  for(const fov of [40,60,68,95])for(const fit of [.5,1,2,10])assert.ok(camera.kiteCameraFov(fov,fit,60)<=68);
  assert.equal(camera.kiteCameraFov(60,2,60),68);
});
test('F1: camera side defaults right and retains its side through zero until the opposite dead band',()=>{
  assert.equal(typeof camera.kiteCameraSide,'function');
  let side=camera.kiteCameraSide(0,1);assert.equal(side,1);
  for(const phi of [.1,0,-.1,-.17])assert.equal(camera.kiteCameraSide(phi,side),1);
  side=camera.kiteCameraSide(-.3,side);assert.equal(side,-1);
  for(const phi of [-.1,0,.1,.17])assert.equal(camera.kiteCameraSide(phi,side),-1);
  assert.equal(camera.kiteCameraSide(.3,side),1);
});
test('F1: clear boom endpoints do not admit trunks 5, 10 or 15 metres along the camera to kite ray',()=>{
  for(const sample of [5,10,15]){
    const treeZ=9-sample,near=(x,z,r)=>Math.hypot(x,z-treeZ)<r;
    assert.equal(near(0,9,3.5),false);
    const yaw=camera.kiteCameraYaw(0,0,0,9,near,0,-30,8,3);
    assert.notEqual(yaw,0,'blocked at sample '+sample);
    const cx=Math.sin(yaw)*9,cz=Math.cos(yaw)*9,len=Math.hypot(cx,-30-cz,5);
    for(const d of [5,10,15])assert.equal(near(cx-cx*d/len,cz+(-30-cz)*d/len,3.5),false);
  }
});
test('F1/F9: the real camera hook fits a 30 m flight and portrait feet before widening beyond 68',()=>{
  const source=readFileSync(new URL('../js/hobby/kite_world.js',import.meta.url),'utf8'),body=source.match(/\/\/ @frame\r?\n  (function cameraFrame[\s\S]+?)\r?\n  \/\/ @endframe/)[1];
  for(const [touch,blocked,phi,landscape] of [[false,false,.3],[false,false,-.3],[true,false,.15],[true,true,.15],[true,false,.15,true]]){
    const state={x:10,y:landscape?20.3:15.3,z:25.3,L:30,phi},p=new THREE.Vector3(0,2,0),view=new THREE.PerspectiveCamera(60,touch?landscape?844/390:390/844:1280/720,.3,2000);
    const game={camera:view,cam:{yaw:0,pitch:.3,dist:14,lastDrag:-Infinity},pState:{pos:p},renderer:{domElement:{clientHeight:touch?landscape?390:844:720}},isTouch:()=>touch};
    const session={active:()=>true,returning:()=>false,restoring:()=>false,state,wind:{dx:.5,dz:Math.sqrt(.75)},anchor:{x:0,z:0}};
    const frame=new Function('THREE','game','session','kiteCameraYaw','kiteCameraSide','kiteCameraFov','trunkNear','framing',`
      const look=new THREE.Vector3(),head=new THREE.Vector3(),projected=new THREE.Vector3(),foot=new THREE.Vector3(),right=new THREE.Vector3(),restoreLook=new THREE.Quaternion(),restoreTarget=new THREE.Quaternion();
      let restorePending=false,cameraAge=0,cameraSide=1,fitBoom=9,restoreBlend=1,baseFov=60,kiteFov=60;
      ${body};return cameraFrame;
    `)(THREE,game,session,camera.kiteCameraYaw,camera.kiteCameraSide,camera.kiteCameraFov,(x,z)=>blocked&&z<0&&Math.hypot(x,z)>7.8,camera.createKiteFraming(THREE));
    for(let i=0;i<360;i++){
      const c=game.cam,cp=Math.cos(c.pitch);view.position.set(Math.sin(c.yaw)*cp*c.dist,p.y+2.2+Math.sin(c.pitch)*c.dist,Math.cos(c.yaw)*cp*c.dist);view.lookAt(0,4.2,0);frame(view,null,1/60);
      assert.ok(view.fov<=68+1e-9);
      if(view.fov>60.001)assert.ok(c.dist<=(touch?9.05:6.05),'try the safe boom before widening the fit lens');
    }
    const foot=p.clone().project(view),kite=new THREE.Vector3(state.x,state.y,state.z).project(view);
    assert.ok(foot.y>=(touch&&!landscape?-.35:-.66),JSON.stringify({touch,foot}));assert.ok(Math.abs(foot.x)<.75);if(touch)assert.ok(foot.x<=.40+1e-5);
    assert.ok(Math.abs(kite.x)<.9&&Math.abs(kite.y)<.9);assert.ok(game.cam.dist>=6&&game.cam.dist<=9.01);
    if(landscape)assert.ok(kite.y<=.42+1e-5&&kite.x>=.05-1e-5,'use the single landscape slot below the stats and right of the exit/place controls');
    if(!touch){const yaw=Math.atan2(session.wind.dx,session.wind.dz)+Math.PI-.45*Math.sign(phi);assert.ok(Math.abs(Math.atan2(Math.sin(game.cam.yaw-yaw),Math.cos(game.cam.yaw-yaw)))<1e-8);}
    if(blocked)assert.ok(game.cam.dist<8,'shorten the boom before taking a lateral detour outside portrait');
  }
});
function fixture(reduced=false){
  const restores=[],draws=[];let hidden=false;
  const game={pState:{pos:{x:0,y:0,z:0}},cam:{yaw:.3,pitch:.34,dist:13},weather:{current:{wind:.4}},player:{animate(){}},life2:{}};
  const io={hand(h){h.x=0;h.y=1.18;h.z=0;},ground:()=>0,obstacle:()=>-Infinity,show(){hidden=false;},hide(){hidden=true;},showHud(){},removeHud(){},draw(s,w,h,t,scale){draws.push([s.x,s.y,s.z,scale]);},updateHud(){},message(){},restoreCamera(t){restores.push(t);},reducedMotion:()=>reduced};
  const s=createKiteSession(game,io);s.start({id:'test',kind:'park'},'life2_kite_sao');s.state.x=20;s.state.y=18;s.state.z=0;
  game.cam.yaw=1;game.cam.pitch=-.05;game.cam.dist=6;
  const advance=n=>{for(let i=0;i<n;i++)s.update(.05,0);};
  return {game,s,restores,draws,advance,hidden:()=>hidden};
}
test('F6: normal return owns camera for one second then restores over 1200 ms with smoothstep',()=>{
  const f=fixture();f.s.endFlight('button');f.advance(19);
  assert.deepEqual(f.restores,[]);assert.equal(f.game.cam.dist,6);assert.equal(f.hidden(),false);
  f.advance(1);assert.equal(f.hidden(),true);assert.equal(f.game.cam.dist,6);
  f.advance(12);assert.ok(Math.abs(f.game.cam.dist-(6+7*.5))<1e-9);
  f.advance(12);assert.deepEqual(f.game.cam,{yaw:.3,pitch:.34,dist:13});assert.equal(f.restores.at(-1),1);
});
test('F6: tangled holds the kite for 800 ms before the two second return and never restores early',()=>{
  const f=fixture();f.s.endFlight('tangled');f.advance(15);
  assert.deepEqual(f.draws.at(-1),[20,18,0,1]);assert.deepEqual(f.restores,[]);
  f.advance(26);assert.equal(f.hidden(),false);assert.deepEqual(f.restores,[]);
  f.advance(15);assert.equal(f.hidden(),true);f.advance(24);assert.equal(f.restores.at(-1),1);
});
test('F6: scene cleanup restores at once, including while returning or restoring',()=>{
  for(const reason of ['mount','phone','activity','interior','teleport','destroy','photo'])for(const phase of ['flying','returning','restoring']){
    const f=fixture();if(phase!=='flying')f.s.endFlight('button');if(phase==='restoring')f.advance(24);
    f.s.endFlight(reason);assert.equal(f.hidden(),true,reason+' '+phase);assert.equal(f.restores.at(-1),1,reason+' '+phase);assert.equal(f.game.cam.dist,13);
  }
});
test('F6: reduced motion fades in 150 ms without moving the kite then restores with the same angular bound',()=>{
  const f=fixture(true);f.s.endFlight('button');f.advance(2);
  assert.deepEqual(f.draws.at(-1).slice(0,3),[20,18,0]);assert.deepEqual(f.restores,[]);
  f.advance(1);assert.equal(f.hidden(),true);assert.equal(f.game.cam.dist,6);assert.deepEqual(f.restores,[0]);
  f.advance(24);assert.equal(f.game.cam.dist,13);assert.equal(f.restores.at(-1),1);
});
