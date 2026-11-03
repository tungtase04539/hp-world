import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import * as THREE from '../lib/three.module.js';
import * as camera from '../js/hobby/kite_camera.js';
import {kiteWind} from '../js/shared/kite.js';
import {createKiteState,launchKite,stepKite,kitePosition} from '../js/hobby/kite_sim.js';

const body=readFileSync(new URL('../js/hobby/kite_world.js',import.meta.url),'utf8').match(/\/\/ @frame\r?\n  (function cameraFrame[\s\S]+?)\r?\n  \/\/ @endframe/)[1];
const WIDTH=390,HEIGHT=844,DT=1/60;

function fixture(yaw){
  const view=new THREE.PerspectiveCamera(60,WIDTH/HEIGHT,.3,2000),p=new THREE.Vector3(0,2,0),state=createKiteState(),wind={dx:1,dz:0,ms:5};
  const game={cam:{yaw,pitch:.34,dist:13,lastDrag:-Infinity},camera:view,pState:{pos:p},renderer:{domElement:{clientHeight:HEIGHT}},isTouch:()=>true};
  let active=true;
  const session={state,wind,anchor:{x:0,z:0},active:()=>active,returning:()=>false,restoring:()=>false};
  const hook=new Function('THREE','game','session','kiteCameraYaw','kiteCameraSide','kiteCameraFov','trunkNear','framing',`
    const look=new THREE.Vector3(),head=new THREE.Vector3(),projected=new THREE.Vector3(),foot=new THREE.Vector3(),restoreLook=new THREE.Quaternion(),restoreTarget=new THREE.Quaternion();
    let cameraAge=0,cameraSide=1,fitBoom=9,restoreBlend=1,baseFov=60,kiteFov=60,restorePending=false;
    ${body};return {frame:cameraFrame};
  `)(THREE,game,session,camera.kiteCameraYaw,camera.kiteCameraSide,camera.kiteCameraFov,()=>false,camera.createKiteFraming(THREE));
  function orbit(){
    const c=game.cam,cp=Math.cos(c.pitch);
    view.position.set(p.x+Math.sin(c.yaw)*cp*c.dist,p.y+2.2+Math.sin(c.pitch)*c.dist,p.z+Math.cos(c.yaw)*cp*c.dist);
    view.lookAt(p.x,p.y+2.2,p.z);view.updateMatrixWorld();
  }
  orbit();
  let previous=view.quaternion.clone(),previousYaw=null;
  function tick(dt=DT){
    orbit();
    hook.frame(view,null,dt);
    const angle=previous.angleTo(view.quaternion)*180/Math.PI;previous.copy(view.quaternion);
    const direction=view.getWorldDirection(new THREE.Vector3());
    const yawNow=Math.atan2(direction.x,direction.z);
    let angular=0;
    if(previousYaw!==null){angular=Math.atan2(Math.sin(yawNow-previousYaw),Math.cos(yawNow-previousYaw));}
    previousYaw=yawNow;
    return {angle,angular};
  }
  return {game,session,view,tick};
}

function safeFrame(view,state,position){
  const foot=position.clone().project(view),head=new THREE.Vector3(position.x,position.y+1.8,position.z).project(view),kite=new THREE.Vector3(state.x,state.y,state.z).project(view);
  return {
    foot,head,kite,
    inside:[foot,head].every(p=>Math.abs(p.x)<=.840001&&p.y>=-.340001&&p.y<=.940001&&p.z>=-1&&p.z<=1)&&Math.abs(kite.x)<=.840001&&kite.y>=-.480001&&kite.y<=.560001&&kite.z>=-1&&kite.z<=1,
  };
}

test('J12bI: portrait launch starts on the displayed camera and stays safe for 60 frames',t=>{
  const rows=[];
  for(const seed of [1793481600000,1793481700000,1793481800000]){
    const f=fixture(-1.5),s=f.session.state,w=f.session.wind;launchKite(s);
    let max=0,signChanges=0,lastSign=0;
    for(let i=0;i<60;i++){
      kiteWind(seed+i*1000/60,{wind:.1},10,0,w);
      stepKite(s,DT,w.ms,0,1);kitePosition(s,w,{x:0,y:3.55,z:.42});
      const motion=f.tick(),safe=safeFrame(f.view,s,f.game.pState.pos);
      max=Math.max(max,motion.angle);
      const sign=Math.abs(motion.angular)>1e-7?Math.sign(motion.angular):0;
      if(sign&&lastSign&&sign!==lastSign)signChanges++;
      if(sign)lastSign=sign;
      assert.ok(safe.inside,JSON.stringify({seed,frame:i,foot:safe.foot.toArray(),head:safe.head.toArray(),kite:safe.kite.toArray()}));
      rows.push({seed,frame:i,angle:motion.angle,angular:motion.angular,foot:safe.foot.toArray(),head:safe.head.toArray(),kite:safe.kite.toArray()});
    }
    assert.ok(max<=8+1e-6,`seed ${seed} max ${max}`);
    assert.ok(signChanges<=1,`seed ${seed} sign changes ${signChanges}`);
    t.diagnostic(JSON.stringify({seed,max,signChanges}));
  }
  if(process.env.J12BI_CAMERA_JSON)writeFileSync(process.env.J12BI_CAMERA_JSON,JSON.stringify(rows));
  assert.equal(rows.length,180);
});

// The regular orbit rebuilds camera.quaternion before the hook. reset() is the
// launch snapshot from io.show; begin() must not overwrite that displayed pose.
test('J12bI: launch preserves the displayed snapshot across the first orbit rebuild',()=>{
  const view=new THREE.PerspectiveCamera(60,390/844,.3,2000),framing=camera.createKiteFraming(THREE);
  const displayed=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),.5);
  view.quaternion.copy(displayed);framing.reset(view);
  view.quaternion.identity();framing.begin(view,true);framing.aim(view,true,DT);framing.apply(view,DT,8*Math.PI/180,true);
  assert.ok(displayed.angleTo(view.quaternion)<=8*Math.PI/180+1e-8,'use the last displayed quaternion, not the rebuilt orbit');
});

test('J12bI: a fixed launch offset settles critically in about 0.4 seconds without overshoot',()=>{
  const view=new THREE.PerspectiveCamera(60,390/844,.3,2000),framing=camera.createKiteFraming(THREE);
  const target=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),.3);
  framing.reset(view);let previous=view.quaternion.clone(),lastError=.3;const steps=[];
  for(let i=0;i<60;i++){
    view.quaternion.identity();framing.begin(view,true);view.quaternion.copy(target);
    framing.aim(view,true,DT);framing.apply(view,DT,8*Math.PI/180,true);
    const error=target.angleTo(view.quaternion),step=previous.angleTo(view.quaternion);
    steps.push(step);assert.ok(error<=lastError+1e-7,'no rebound');
    if(i===23)assert.ok(error<.3*.05,'settle to within 5% after 0.4 s');
    if(i===0)assert.ok(step<.3*.1,'ease in, do not spend the whole angular cap on frame one');
    lastError=error;previous.copy(view.quaternion);
  }
  const peak=steps.indexOf(Math.max(...steps));assert.ok(peak>0&&peak<12,'critical response has one early velocity peak');
  for(let i=peak+1;i<steps.length;i++)assert.ok(steps[i]<=steps[i-1]+1e-7,'velocity decays after its peak');
});

test('J12bI: portrait launch safety covers every rear orbit at 20, 30 and 60 Hz',t=>{
  let max=0,frames=0;
  for(const dt of [1/60,1/30,.05])for(const yaw of [-Math.PI,-2,-1,0,1,2,Math.PI])for(const seed of [1793481600000,1793481700000,1793481800000]){
    const f=fixture(yaw),s=f.session.state,w=f.session.wind;launchKite(s);
    for(let i=0;i<Math.round(3/dt)-1;i++){
      kiteWind(seed+i*dt*1000,{wind:.1},10,0,w);stepKite(s,dt,w.ms,0,1);kitePosition(s,w,{x:0,y:3.55,z:.42});
      const motion=f.tick(dt),safe=safeFrame(f.view,s,f.game.pState.pos);max=Math.max(max,motion.angle);frames++;
      assert.ok(safe.inside,JSON.stringify({seed,yaw,dt,frame:i,foot:safe.foot.toArray(),head:safe.head.toArray(),kite:safe.kite.toArray()}));
      assert.ok(motion.angle<=8+1e-6,JSON.stringify({seed,yaw,dt,frame:i,angle:motion.angle}));
    }
  }
  t.diagnostic(JSON.stringify({frames,max}));
});

test('J12bI: a recent orbit drag cannot bypass the portrait launch safe frame',()=>{
  const f=fixture(-1.5),s=f.session.state,w=f.session.wind;f.game.cam.lastDrag=performance.now();launchKite(s);
  for(let i=0;i<60;i++){
    kiteWind(1793481600000+i*1000/60,{wind:.1},10,0,w);stepKite(s,DT,w.ms,0,1);kitePosition(s,w,{x:0,y:3.55,z:.42});
    const motion=f.tick(),safe=safeFrame(f.view,s,f.game.pState.pos);
    assert.ok(safe.inside,JSON.stringify({frame:i,foot:safe.foot.toArray(),head:safe.head.toArray(),kite:safe.kite.toArray()}));
    assert.ok(motion.angle<=8+1e-6);
  }
});
