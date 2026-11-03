import './net/register.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createKiteSession,kiteHand} from '../js/hobby/kite_session.js';
const THREE=await import('three');
const {makeHumanoid}=await import('../js/character.js');
const {makeN1Player}=await import('../js/n1_character.js');
const {configureN1Assets}=await import('../js/n1_assets.js');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
function template(){
  const scene=new THREE.Group();
  function bone(name,parent,x,y,z){const b=new THREE.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);return b;}
  const hips=bone('Hips',scene,0,.93,0),spine=bone('Spine02',hips,0,.32,0),neck=bone('Neck',spine,0,.24,0),head=bone('Head',neck,0,.10,0);
  for(const [name,side] of [['Left',1],['Right',-1]]){
    const arm=bone(name+'Arm',spine,side*.18,.15,0),fore=bone(name+'ForeArm',arm,side*.02,-.28,0),hand=bone(name+'Hand',fore,0,-.25,0);
    const thigh=bone(name+'UpLeg',hips,side*.11,0,0),shin=bone(name+'Leg',thigh,0,-.43,.01);bone(name+'Foot',shin,0,-.42,0);
  }
  const animations=['Idle','Walk'].map(name=>new THREE.AnimationClip(name,1,[
    new THREE.NumberKeyframeTrack('LeftArm.rotation[z]',[0,.5,1],[.07,.02,.07]),new THREE.NumberKeyframeTrack('RightArm.rotation[x]',[0,.5,1],[0,.08,0]),
    new THREE.NumberKeyframeTrack('Head.rotation[x]',[0,.5,1],[0,.025,0])]));
  return {scene,animations};
}
async function rigFor(kind){
  if(kind==='fallback')return makeHumanoid();
  const old=GLTFLoader.prototype.loadAsync;GLTFLoader.prototype.loadAsync=async()=>template();configureN1Assets({male:'j12bg-male',female:'j12bg-female'},s=>s,s=>s);
  const rig=makeN1Player();await rig.ready;GLTFLoader.prototype.loadAsync=old;assert.equal(rig.n1Ready,true);return rig;
}
function fixture(rig){
  const game={pState:{pos:new THREE.Vector3()},cam:{yaw:.3,pitch:.34,dist:13},player:rig,weather:{current:{wind:.4}},dayNight:{hours:16},life2:{}};
  const io={handVector:new THREE.Vector3(),hand:o=>kiteHand(rig,o),ground:()=>0,obstacle:()=>-Infinity,show(){},hide(){},showHud(){},removeHud(){},draw(){},updateHud(){},message(){},adjustWind:w=>{w.ms=6;w.dx=0;w.dz=1;}};
  const session=createKiteSession(game,io);session.start({id:'square',kind:'park'},'life2_kite_phuong');session.state.L=30;
  return {game,session,io};
}
function palm(rig,kind,side){
  const out=new THREE.Vector3();if(rig.palmWorld)return rig.palmWorld(side,out);
  if(kind==='N1'){const b=rig.group.getObjectByName(side==='L'?'LeftHand':'RightHand');return b.localToWorld(out.set(0,.065,0));}
  return rig['fore'+side].localToWorld(out.set(side==='L'?.007:-.007,-.292,.035));
}
for(const kind of ['fallback','N1'])test('G1: '+kind+' palms remain within 5 cm after 120 idle frames for every kite action',async t=>{
  const rig=await rigFor(kind),f=fixture(rig),rows=[];
  for(const [action,steer,line] of [['flying',0,0],['reel',0,-1],['pay',0,1],['left',-1,0],['right',1,0]]){
    f.session.state.mode='flying';f.session.state.L=30;f.session.state.theta=.65;
    for(let i=0;i<120;i++){rig.animate(1/60,0,i/60);rig.tickN1?.(1/60);f.session.update(1/60,i/60,steer,line);}
    const hold=f.session.hold||{left:[.2,1.43,.36],right:[-.2,1.22,.29]};
    const errors=['L','R'].map(side=>palm(rig,kind,side).distanceTo(rig.group.localToWorld(new THREE.Vector3().fromArray(hold[side==='L'?'left':'right'])))*100);
    const head=kind==='N1'?rig.group.getObjectByName('Head'):rig.head,direction=new THREE.Vector3(0,0,1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
    const pitch=Math.atan2(direction.y,Math.hypot(direction.x,direction.z))*180/Math.PI,gap=Math.atan2(direction.x,direction.z)-rig.group.rotation.y,yaw=Math.atan2(Math.sin(gap),Math.cos(gap))*180/Math.PI;
    rows.push({rig:kind,action,errorsCm:errors,pitch,yaw});
    assert.ok(errors.every(e=>e<=5),JSON.stringify(rows.at(-1)));
    assert.ok(Math.abs(pitch-hold.pitch*180/Math.PI)<.1);assert.ok(Math.abs(yaw-hold.yaw*180/Math.PI)<.1);
    if(kind==='N1'){
      const wrist=rig.group.getObjectByName('LeftHand'),fingerAxis=new THREE.Vector3(0,1,0).applyQuaternion(wrist.getWorldQuaternion(new THREE.Quaternion()));
      const desired=new THREE.Vector3(Math.sin(rig.group.rotation.y+hold.yaw)*Math.cos(hold.pitch),Math.sin(hold.pitch),Math.cos(rig.group.rotation.y+hold.yaw)*Math.cos(hold.pitch));
      assert.ok(fingerAxis.angleTo(desired)<.001,'pinching wrist must face up the line');
    }
  }
  t.diagnostic(JSON.stringify(rows));f.session.destroy();rig.disposeN1?.();
});
test('G1: contacts are reapplied after animate and cleared on every exit',()=>{
  for(const reason of ['button','reel','stall','landed','tangled','weather','relocation','mount','unmount','phone','activity','interior','photo','destroy','provider']){
    const rig=makeHumanoid(),f=fixture(rig),calls=[],old=rig.setHold?.bind(rig),anim=rig.animate.bind(rig);
    rig.animate=(...args)=>{calls.push('animate');anim(...args);};rig.setHold=p=>{calls.push(p?'hold':'clear');old?.(p);};
    f.session.update(1/60,0);assert.ok(calls.lastIndexOf('hold')>calls.lastIndexOf('animate'),reason);
    f.session.endFlight(reason);assert.equal(calls.at(-1),'clear',reason);f.session.destroy();
  }
});
test('G1: reduced motion has no winding loop and head/body limits hold',async()=>{
  const rig=await rigFor('fallback'),f=fixture(rig);f.io.reducedMotion=()=>true;
  f.session.state.mode='flying';f.session.state.L=40;let last=f.session.anchor.yaw;
  for(let i=0;i<180;i++){
    f.session.update(1/60,i/60,1,-1);
    assert.ok(Math.abs(f.session.anchor.yaw-last)<=Math.PI/120+1e-8);last=f.session.anchor.yaw;
    assert.ok(Math.abs(f.session.hold.yaw)<=50*Math.PI/180);assert.ok(f.session.hold.pitch<=55*Math.PI/180);
    assert.equal(f.session.hold.spoolAngle,0);
  }f.session.destroy();
});
test('G1: bamboo spool is one self-made mesh below 300 triangles at every tier',async()=>{
  const {createKiteSpool}=await import('../js/hobby/kite_spool.js');let previous=0;
  for(const tier of [0,1,2,3]){const spool=createKiteSpool(tier),g=spool.mesh.geometry,triangles=g.index.count/3;assert.ok(triangles<300);assert.ok(triangles>=previous);assert.equal(g.groups.length,0);assert.equal(spool.mesh.children.length,0);previous=triangles;spool.dispose();}
});

test('G1: hand-only contacts leave the animated head and legs unchanged',()=>{
 const rig=makeHumanoid();rig.animate(1/60,0,1.7);
 const bones=[rig.head,rig.legL,rig.legR,rig.shinL,rig.shinR],before=bones.map(b=>b.quaternion.clone());
 rig.setHold({left:[.2,1.3,.3],right:[-.2,1.2,.3],grip:.7});
 for(let i=0;i<bones.length;i++)assert.ok(bones[i].quaternion.angleTo(before[i])<1e-7);
 rig.setHold(null);for(let i=0;i<bones.length;i++)assert.ok(bones[i].quaternion.angleTo(before[i])<1e-7);
});
test('G1: launch tosses and steps back 18 cm; reduced motion stays planted',()=>{
 const tracks=[];
 for(const reduced of [false,true]){
  const rig=makeHumanoid(),f=fixture(rig);f.io.reducedMotion=()=>reduced;const start=f.game.pState.pos.clone();const heights=[];
  for(let i=0;i<60;i++){f.session.update(1/60,i/60);heights.push(f.session.hold.left[1]);}
  const moved=f.game.pState.pos.distanceTo(start);assert.ok(reduced?moved===0:moved>=.175&&moved<=.181,String(moved));
  tracks.push(heights);f.session.destroy();
 }
 assert.ok(Math.max(...tracks[0].map((y,i)=>y-tracks[1][i]))>.025,'reduced motion removes the toss lift');
});
for(const kind of ['fallback','N1'])test('G1: '+kind+' keeps a support foot planted during body turns',async t=>{
 const rig=await rigFor(kind),f=fixture(rig);f.session.state.mode='flying';f.session.state.L=35;
 function feet(){return ['L','R'].map(side=>kind==='N1'?rig.group.getObjectByName(side==='L'?'LeftFoot':'RightFoot').getWorldPosition(new THREE.Vector3()):rig['shin'+side].localToWorld(new THREE.Vector3(0,-.395,.005)));}
 for(let i=0;i<120;i++){rig.tickN1?.(1/60);f.session.update(1/60,i/60);}
 const footQ=()=>['LeftFoot','RightFoot'].map(n=>rig.group.getObjectByName(n).getWorldQuaternion(new THREE.Quaternion()));
 let last=feet(),max=0,lastQ=kind==='N1'?footQ():null,maxTurn=0;
 for(let i=0;i<80;i++){
  rig.animate(1/60,0,i/60);rig.tickN1?.(1/60);f.session.update(1/60,i/60,1,0);const now=feet();
  const dl=now[0].distanceTo(last[0]),dr=now[1].distanceTo(last[1]);max=Math.max(max,Math.min(dl,dr));
  if(lastQ){const q=footQ(),support=dl<=dr?0:1;maxTurn=Math.max(maxTurn,q[support].angleTo(lastQ[support])*180/Math.PI);lastQ=q;}last=now;
 }
 t.diagnostic(JSON.stringify({rig:kind,maxSupportMotionCm:max*100,maxSupportTurnDegrees:maxTurn}));
 assert.ok(maxTurn<.1,'support foot rotates in place');assert.ok(max<.012,'support foot motion '+max+' m');f.session.destroy();rig.disposeN1?.();
});

test('G1: pay, reel and steering produce distinct contact trajectories; reduced motion holds still',async()=>{
 const {createKitePose,updateKitePose}=await import('../js/hobby/kite_pose.js');
 const p=createKitePose(),s={x:0,y:14,z:20,time:10,mode:'flying'},anchor={x:0,y:0,z:0,yaw:-.7};
 function frames(count,steer=0,line=0,reduced=false){for(let i=0;i<count;i++){s.time+=1/60;updateKitePose(p,s,anchor,1/60,steer,line,reduced);}}
 frames(120);const left=new THREE.Vector3().fromArray(p.left),right=new THREE.Vector3().fromArray(p.right);
 frames(120,0,1);const paid=new THREE.Vector3().fromArray(p.left).distanceTo(left);
 assert.ok(paid>.06&&paid<.08,'pay must ease the pinching hand forward');assert.ok(new THREE.Vector3().fromArray(p.right).distanceTo(right)<.001);
 frames(160,0,-1);const ring=[];
 for(let i=0;i<80;i++){frames(1,0,-1);ring.push(new THREE.Vector3().fromArray(p.right));}
 assert.ok(Math.max(...ring.map(v=>v.y))-Math.min(...ring.map(v=>v.y))>.04,'winding loop must be visible');
 for(let i=0;i<40;i++)assert.ok(ring[i].distanceTo(ring[i+40])<.002,'1.5 Hz repeats after 40 frames at 60 Hz');
 assert.ok(new THREE.Vector3().fromArray(p.left).distanceTo(left)>.08,'reel draws the pinching hand back');
 frames(120,-1);const leanLeft=p.lean,leftSway=p.left[0],rightSway=p.right[0];
 frames(120,1);assert.ok(Math.abs(leanLeft+5*Math.PI/180)<.001&&Math.abs(p.lean-5*Math.PI/180)<.001);
 assert.ok(p.right[0]<rightSway-.1,'spool arm sways with steering');assert.ok(p.left[0]>.30&&p.left[0]<=.40,'pinch follows the line without steering sway pulling it behind the head');
 frames(120,0,0,true);const staticLeft=p.left.slice(),staticRight=p.right.slice(),angle=p.spoolAngle;
 frames(120,1,-1,true);assert.ok(new THREE.Vector3().fromArray(p.left).distanceTo(new THREE.Vector3().fromArray(staticLeft))<.001);
 assert.ok(new THREE.Vector3().fromArray(p.right).distanceTo(new THREE.Vector3().fromArray(staticRight))<.001);assert.equal(p.spoolAngle,angle);
});

test('G1: head tracks a changed kite direction within 0.3 seconds',async()=>{
 const {createKitePose,updateKitePose}=await import('../js/hobby/kite_pose.js');
 const p=createKitePose(),s={x:0,y:10,z:20,time:10,mode:'flying'},anchor={x:0,y:0,z:0,yaw:-.7};
 for(let i=0;i<120;i++)updateKitePose(p,s,anchor,1/60,0,0);
 s.x=10;s.z=Math.sqrt(300);s.y=1.55+20*Math.tan(50*Math.PI/180);
 for(let i=0;i<18;i++)updateKitePose(p,s,anchor,1/60,0,0);
 const yawError=Math.abs(Math.atan2(s.x,s.z)-anchor.yaw-p.yaw),pitchError=Math.abs(50*Math.PI/180-p.pitch);
 assert.ok(yawError<3*Math.PI/180,'yaw settling error '+yawError);assert.ok(pitchError<3*Math.PI/180,'pitch settling error '+pitchError);
});
