import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import * as THREE from '../lib/three.module.js';
import * as helpers from '../js/hobby/kite_camera.js';
import {createKiteSession} from '../js/hobby/kite_session.js';
import {kiteWind} from '../js/shared/kite.js';
import {createKiteState,launchKite,stepKite,kitePosition} from '../js/hobby/kite_sim.js';
const source=readFileSync(new URL('../js/hobby/kite_world.js',import.meta.url),'utf8');
const body=source.match(/\/\/ @frame\r?\n  (function cameraFrame[\s\S]+?)\r?\n  \/\/ @endframe/)[1];
const rows=[];
function startAtSeed(session){
 const saved=Date.now;Date.now=()=>1793481600000;
 try{return session.start({id:'test',kind:'park'},'life2_kite_sao');}finally{Date.now=saved;}
}
function fixture(width,height,touch=true,yaw=0){
 const view=new THREE.PerspectiveCamera(60,width/height,.3,2000),p=new THREE.Vector3(0,2,0),state=createKiteState(),wind={dx:1,dz:0,ms:5};
 const game={cam:{yaw,pitch:.34,dist:13,lastDrag:-Infinity},camera:view,pState:{pos:p,yaw:0},renderer:{domElement:{clientHeight:height}},isTouch:()=>touch};
 let active=true,returning=false,restoring=false;
 const session={state,wind,anchor:{x:0,z:0},active:()=>active,returning:()=>returning,restoring:()=>restoring};
 const hook=new Function('THREE','game','session','kiteCameraYaw','kiteCameraSide','kiteCameraFov','trunkNear','framing',`
 const look=new THREE.Vector3(),head=new THREE.Vector3(),projected=new THREE.Vector3(),foot=new THREE.Vector3(),restoreLook=new THREE.Quaternion(),restoreTarget=new THREE.Quaternion();
 let cameraAge=0,cameraSide=1,fitBoom=9,restoreBlend=1,baseFov=60,kiteFov=60,restorePending=false;
 ${body};return {frame:cameraFrame,capture(){restoreLook.copy(game.camera.quaternion);restorePending=true;},cancel(){restorePending=false;}};
 `)(THREE,game,session,helpers.kiteCameraYaw,helpers.kiteCameraSide,helpers.kiteCameraFov,()=>false,helpers.createKiteFraming?.(THREE));
 function orbit(){const c=game.cam,cp=Math.cos(c.pitch);view.position.set(p.x+Math.sin(c.yaw)*cp*c.dist,p.y+2.2+Math.sin(c.pitch)*c.dist,p.z+Math.cos(c.yaw)*cp*c.dist);view.lookAt(p.x,p.y+2.2,p.z);view.updateMatrixWorld();}
 orbit();let prev=view.quaternion.clone();
 function tick(dt=1/60){orbit();hook.frame(view,null,dt);const angle=prev.angleTo(view.quaternion)*180/Math.PI;prev.copy(view.quaternion);return angle;}
 return {game,session,view,hook,tick,phase(a,b,c){active=a;returning=b;restoring=c;}};
}
for(const [name,w,h,touch] of [['portrait',390,844,true],['landscape',844,390,true],['pc',1280,720,false]]){
 test('H1/H2: natural launch and 600 consecutive flight frames stay smooth and visible '+name,t=>{
  const f=fixture(w,h,touch),s=f.session.state,wind=f.session.wind,hand={x:0,y:3.55,z:.42};launchKite(s);
  let launch=0,flight=0,lost=0,covered=0;const samples=[];
  for(let i=0;i<630;i++){
   kiteWind(1793481600000+i*1000/60,{wind:.1},10,0,wind);
   stepKite(s,1/60,wind.ms,0,i<510?1:0);kitePosition(s,wind,hand);
   const angle=f.tick(),foot=f.game.pState.pos.clone().project(f.view),head=new THREE.Vector3(0,3.8,0).project(f.view),kp=new THREE.Vector3(s.x,s.y,s.z).project(f.view);
   if(i<30){launch=Math.max(launch,angle);if(Math.abs(foot.x)>1||Math.abs(foot.y)>1||Math.abs(head.x)>1||Math.abs(head.y)>1)lost++;}
   else{flight=Math.max(flight,angle);if(name==='landscape'){
    const x=(kp.x+1)*w/2,y=(1-kp.y)*h/2;
    if((Math.abs(x-w/2)<174&&y<96)||(x<156&&y<120))covered++;
   }}
   samples.push({frame:i,angle,foot:foot.toArray(),kite:kp.toArray()});
  }
  rows.push({phase:'launch',orientation:name,max:launch,lost},{phase:'flight600',orientation:name,max:flight,covered});
  t.diagnostic(JSON.stringify(rows.slice(-2)));
  if(process.env.J12BH_CAMERA_JSON)writeFileSync(process.env.J12BH_CAMERA_JSON.replace('.json','-'+name+'.json'),JSON.stringify(samples));
  assert.ok(launch<=(name==='landscape'?6:15)+1e-6,'launch '+launch);assert.equal(lost,0,'avatar leaves launch frame');
  assert.ok(flight<=(name==='landscape'?6:15)+1e-6,'flight '+flight);assert.equal(covered,0,'kite under HUD');
 });
}
for(const phase of ['return','restore'])for(const key of ['W','A','S','D'])test('H3: walking '+key+' during '+phase+' completes camera restore without cancellation',()=>{
 const game={pState:{pos:{x:0,y:2,z:0},yaw:0},cam:{yaw:.3,pitch:.34,dist:13},weather:{current:{wind:.4}},player:{animate(){}},life2:{}};
 let cancelled=0,restored=0;
 const io={hand(h){h.x=0;h.y=3.55;h.z=.42;},ground:()=>2,obstacle:()=>-Infinity,show(){},hide(){},showHud(){},removeHud(){},draw(){},updateHud(){},message(){},cancelCamera(){cancelled++;},restoreCamera(t){restored=t;}};
 const s=createKiteSession(game,io);startAtSeed(s);s.state.x=20;s.state.y=18;s.state.z=0;game.cam.yaw=2.8;
 s.endFlight('button');for(let i=0;i<(phase==='return'?12:72);i++)s.update(1/60,0);
 for(let i=0;i<240;i++){game.pState.pos[key==='W'||key==='S'?'z':'x']+=(key==='W'||key==='D'?1:-1)*.08;s.update(1/60,0);}
 assert.equal(cancelled,0);assert.equal(s.returning(),false);assert.equal(s.restoring(),false);assert.equal(restored,1);
});
test('H3: relocation keeps the world restore overlay and scene changes retain priority',()=>{
 const ended=source.match(/ended\(reason\)\{([^\n]+)/)[1];assert.ok(!ended.includes("'relocation'"));
});
test('H7: held body yaw is published in pState and retained after releasing the pose',()=>{
 const game={pState:{pos:{x:0,y:0,z:0},yaw:0},cam:{yaw:.3,pitch:.34,dist:13},weather:{current:{wind:.4}},player:{animate(){}},life2:{}};
 const io={hand(h){h.x=0;h.y=1.55;h.z=.42;},ground:()=>0,obstacle:()=>-Infinity,show(){},hide(){},showHud(){},removeHud(){},draw(){},updateHud(){},message(){}};
 io.adjustWind=w=>{w.ms=6;w.dx=1;w.dz=0;};
 const s=createKiteSession(game,io);startAtSeed(s);for(let i=0;i<120;i++)s.update(1/60,0);
 assert.ok(Math.abs(s.anchor.yaw)>.3);assert.equal(game.pState.yaw,s.anchor.yaw);s.endFlight('button');assert.equal(game.pState.yaw,s.anchor.yaw);
});

for(const name of ['portrait','landscape','pc'])test('H2: launch from every rear orbit, with 20/30/60 Hz manual clocks '+name,t=>{
 const [w,h]=name==='portrait'?[390,844]:name==='landscape'?[844,390]:[1280,720];let max=0,lost=0;
 for(const dt of [1/60,1/30,.05])for(const yaw of [-Math.PI,-2,-1,0,1,2,Math.PI]){
  const f=fixture(w,h,name!=='pc',yaw),s=f.session.state,wind=f.session.wind;launchKite(s);
  for(let i=0;i<30;i++){
   kiteWind(1793481600000+i*dt*1000,{wind:.1},10,0,wind);stepKite(s,dt,wind.ms,0,0);kitePosition(s,wind,{x:0,y:3.55,z:.42});max=Math.max(max,f.tick(dt));
   for(const y of [.05,1.8]){const p=new THREE.Vector3(0,2+y,0).project(f.view);if(Math.abs(p.x)>1||Math.abs(p.y)>1||p.z>1)lost++;}
  }
 }
 t.diagnostic(JSON.stringify({orientation:name,phase:'launch-orbits',max,lost}));assert.ok(max<=(name==='landscape'?6:15)+1e-6);assert.equal(lost,0);
});
for(const name of ['portrait','landscape','pc'])test('H3: actual session and camera remain bounded during walking return and restore '+name,t=>{
 const [w,h]=name==='portrait'?[390,844]:name==='landscape'?[844,390]:[1280,720];let maxReturn=0,maxRestore=0;
 for(const phase of ['return','restore'])for(const key of ['W','A','S','D'])for(const dt of [1/60,1/30,.05]){
  const f=fixture(w,h,name!=='pc');Object.assign(f.game,{weather:{current:{wind:.4}},player:{animate(){}},life2:{}});
  const io={hand(h){h.x=0;h.y=3.55;h.z=.42;},ground:()=>2,obstacle:()=>-Infinity,show(){},hide(){},showHud(){},removeHud(){},draw(){},updateHud(){},message(){},restoreCamera(t){if(t===0)f.hook.capture();},cancelCamera(){f.hook.cancel();}};
  const s=createKiteSession(f.game,io);startAtSeed(s);Object.assign(f.session,{state:s.state,wind:s.wind,anchor:s.anchor,active:s.active,returning:s.returning,restoring:s.restoring});
  Object.assign(s.state,{mode:'flying',x:12,y:10,z:25,L:30,phi:.3});for(let i=0;i<360;i++)f.tick(dt);
  s.endFlight('button');for(let i=0;i<Math.ceil(6/dt);i++){
   if(i*dt>(phase==='return'?.2:1.2))f.game.pState.pos[key==='W'||key==='S'?'z':'x']+=(key==='W'||key==='D'?1:-1)*dt*4;
   const returning=s.returning();s.update(dt,i*dt);const angle=f.tick(dt);if(returning)maxReturn=Math.max(maxReturn,angle);else maxRestore=Math.max(maxRestore,angle);
  }
  assert.equal(s.returning(),false);assert.equal(s.restoring(),false);s.destroy();
 }
 t.diagnostic(JSON.stringify({orientation:name,phase:'walking',maxReturn,maxRestore}));assert.ok(Math.max(maxReturn,maxRestore)<=(name==='landscape'?6:15)+1e-6);
});
