import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import * as THREE from '../lib/three.module.js';import * as camera from '../js/hobby/kite_camera.js';
import {kiteWind} from '../js/shared/kite.js';import {createKiteState,stepKite,kitePosition} from '../js/hobby/kite_sim.js';
const body=readFileSync(new URL('../js/hobby/kite_world.js',import.meta.url),'utf8').match(/\/\/ @frame\r?\n  (function cameraFrame[\s\S]+?)\r?\n  \/\/ @endframe/)[1];
function fixture(width,height,touch=true){
 const view=new THREE.PerspectiveCamera(60,width/height,.3,2000),p=new THREE.Vector3(0,2,0),state=createKiteState(),wind={dx:1,dz:0,ms:5};
 const game={cam:{yaw:0,pitch:.3,dist:14,lastDrag:-Infinity},camera:view,pState:{pos:p},renderer:{domElement:{clientHeight:height}},isTouch:()=>touch};let restoring=false,active=true;
 const session={state,wind,anchor:{x:0,z:0},active:()=>active,returning:()=>false,restoring:()=>restoring};
 const f=new Function('THREE','game','session','kiteCameraYaw','kiteCameraSide','kiteCameraFov','trunkNear','framing',`
 const look=new THREE.Vector3(),head=new THREE.Vector3(),projected=new THREE.Vector3(),foot=new THREE.Vector3(),restoreLook=new THREE.Quaternion(),restoreTarget=new THREE.Quaternion();
 let cameraAge=0,cameraSide=1,fitBoom=9,restoreBlend=1,baseFov=60,kiteFov=60,restorePending=false;
 ${body};return {frame:cameraFrame,capture(){restoreLook.copy(game.camera.quaternion);restorePending=true;},blend(t){restoreBlend=t;}};
 `)(THREE,game,session,camera.kiteCameraYaw,camera.kiteCameraSide,camera.kiteCameraFov,()=>false,camera.createKiteFraming(THREE));
 function tick(dt=1/60){const cam=game.cam,cp=Math.cos(cam.pitch);view.position.set(Math.sin(cam.yaw)*cp*cam.dist,p.y+2.2+Math.sin(cam.pitch)*cam.dist,Math.cos(cam.yaw)*cp*cam.dist);view.lookAt(0,p.y+2.2,0);f.frame(view,null,dt);}
 return {view,game,session,tick,f,restore(value){restoring=value;active=false;}};
}
for(const [orientation,width,height] of [['portrait',390,844],['landscape',844,390]])test('G2: 14 natural-wind samples fit '+orientation+' and avoid the stats',t=>{
 const f=fixture(width,height),s=f.session.state,w=f.session.wind,hand={x:0,y:3.43,z:0},rows=[];s.mode='flying';s.L=30;s.theta=.55;
 for(let sample=0;sample<14;sample++){
   for(let i=0;i<180;i++){
     const seconds=sample*3+i/60;kiteWind(1793481600000+seconds*1000,{wind:.1},16,0,w);
     stepKite(s,1/60,w.ms,sample<7?.14:-.14,0);kitePosition(s,w,hand);f.tick();
   }
   const p=new THREE.Vector3(s.x,s.y,s.z).project(f.view),x=(p.x+1)*width/2,y=(1-p.y)*height/2;
   const underStrip=orientation==='landscape'&&Math.abs(x-width/2)<174&&y<96;
   rows.push({orientation,sample:sample+1,x,y,inside:x>=31&&x<=width-31&&y>=24&&y<=height-105&&!underStrip});
 }
 t.diagnostic(JSON.stringify(rows));assert.ok(rows.every(r=>r.inside),JSON.stringify(rows.filter(r=>!r.inside)));
});
test('G3: restoring a 175 degree orbit never rotates over 15 degrees per frame and keeps avatar in frame',t=>{
 for(const dt of [1/60,1/30,.05])for(const [width,height] of [[1280,720],[390,844],[844,390]]){
   const f=fixture(width,height,width!==1280),s=f.session.state,w=f.session.wind;Object.assign(s,{mode:'flying',x:12,y:10,z:25,L:30,phi:.3});
   for(let i=0;i<360;i++)f.tick(dt);
   const initial={...f.game.cam},target=initial.yaw+175*Math.PI/180;f.f.capture();f.restore(true);
   const duration=width===844?Math.max(1.2,1.5*175*Math.PI/180/(Math.PI*.55)):1.2;
   let previous=f.view.quaternion.clone(),max=0,outside=0;
   for(let i=1;i<=Math.ceil(duration/dt)+30;i++){
     const t=Math.min(1,i*dt/duration),ease=t*t*(3-2*t);f.f.blend(ease);
     f.game.cam.yaw=initial.yaw+(target-initial.yaw)*ease;f.game.cam.pitch=initial.pitch+(.3-initial.pitch)*ease;f.game.cam.dist=initial.dist+(14-initial.dist)*ease;
     if(t>=1)f.restore(false);f.tick(dt);
     max=Math.max(max,previous.angleTo(f.view.quaternion)*180/Math.PI);previous.copy(f.view.quaternion);
     for(const y of [.1,1.7]){const p=new THREE.Vector3(0,2+y,0).project(f.view);if(Math.abs(p.x)>1||Math.abs(p.y)>1||p.z>1)outside++;}
   }
   t.diagnostic(JSON.stringify({dt,width,height,maxDegrees:max,outside}));assert.ok(max<=15+1e-6);assert.equal(outside,0);
 }
});

test('G2: when a high kite cannot fit the preferred foot band, use the top of the safe frame',t=>{
 const rows=[];
 for(const height of [16,18,22,26]){
  const f=fixture(390,844);Object.assign(f.session.state,{mode:'flying',x:12,y:height+2,z:22,L:29,phi:.1});
  for(let i=0;i<400;i++)f.tick();
  const foot=f.game.pState.pos.clone().project(f.view),kite=new THREE.Vector3(12,height+2,22).project(f.view);
  rows.push({height,footY:(1-foot.y)*422,kiteX:(kite.x+1)*195,kiteY:(1-kite.y)*422});
 }
 t.diagnostic(JSON.stringify(rows));
 assert.ok(rows.every(r=>r.kiteX>=31&&r.kiteX<=359&&r.kiteY>=170&&r.kiteY<=240&&r.footY<730),JSON.stringify(rows));
});
