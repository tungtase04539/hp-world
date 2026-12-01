import './net/register.mjs';import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const T=await import('three'),{makeHumanoid}=await import('../js/character.js'),{makeN1Player}=await import('../js/n1_character.js'),{configureN1Assets}=await import('../js/n1_assets.js'),{installAssetFixture}=await import('../tools/qa/fixride_glb.mjs');
const {createKitePose,updateKitePose}=await import('../js/hobby/kite_pose.js'),{createKiteSession,kiteHand}=await import('../js/hobby/kite_session.js'),{FishKinematics}=await import('../js/hobby/fish_sim.js');
function fixture(rig){
 const game={pState:{pos:new T.Vector3(),yaw:0},cam:{yaw:0,pitch:.34,dist:13},player:rig,weather:{current:{wind:.4}},life2:{}};
 const io={handVector:new T.Vector3(),hand:o=>kiteHand(rig,o),ground:()=>0,obstacle:()=>-Infinity,show(){},hide(){},showHud(){},removeHud(){},draw(){},updateHud(){},message(){},adjustWind:w=>{w.ms=6;w.dx=0;w.dz=1;}};
 const s=createKiteSession(game,io);s.start({id:'square',kind:'park'},'life2_kite_phuong');return {game,s};
}
test('H6: pinch reaches 45 cm along the line beside the head and the stance opens 25 degrees',()=>{
 const pose=createKitePose(),anchor={x:0,y:0,z:0,yaw:0},state={x:0,y:14,z:25,time:10,mode:'flying'};
 for(let i=0;i<300;i++)updateKitePose(pose,state,anchor,1/60,0,0);
 assert.ok(Math.abs(anchor.yaw+25*Math.PI/180)<1e-6);assert.ok(pose.left[0]>.32&&pose.left[0]<=.40);assert.ok(pose.left[2]>=.42-1e-8);
 assert.ok(Math.abs(pose.left[1]-(1.55+.25*Math.sin(pose.pitch)))<1e-5);assert.ok(Math.hypot(pose.left[0]-.18,pose.left[1]-1.4,pose.left[2])>.45);
});
for(const kind of ['fallback','male','female'])test('H7/H6: '+kind+' launch and all holds reach within 5 cm, then fishing resumes without stuck overlay',{skip:kind!=='fallback'&&!fs.existsSync('assets_lite/N1_Nam.glb')},async t=>{
 let rig;
 if(kind==='fallback')rig=makeHumanoid();else{installAssetFixture();configureN1Assets({male:'assets_lite/N1_Nam.glb',female:'assets_lite/N1_Nu.glb'},s=>s,s=>s);rig=makeN1Player({gender:kind});await rig.ready;assert.equal(rig.n1Ready,true);}
 const fish=new FishKinematics(),out=new T.Vector3();
 function checkFish(){let error=0;for(const phase of ['casting','floating','reeling'])for(const time of [0,.2,.45,.55,1]){
  fish.step(phase,time,.7);rig.setHold(fish);rig.animate(1/60,0,time);rig.tickN1?.(1/60);
  for(const side of ['L','R'])error=Math.max(error,rig.palmWorld(side,out).distanceTo(rig.group.localToWorld(new T.Vector3().fromArray(side==='L'?fish.left:fish.right))));
 }assert.ok(error<.03,'fishing palm '+error);return error;}
 const fishBefore=checkFish();const f=fixture(rig);let launchError=0,holdError=0,minLateral=Infinity,minForward=Infinity;
 for(let i=0;i<660;i++){
  const action=i<60?0:Math.floor((i-60)/120),steer=action===3?-1:action===4?1:0,line=action===1?-1:action===2?1:0;
  if(i>=60){f.s.state.L=30;f.s.state.theta=.6;f.s.state.mode='flying';}
  rig.animate(1/60,0,i/60);rig.tickN1?.(1/60);f.s.update(1/60,i/60,steer,line);
  for(const side of ['L','R']){const target=rig.group.localToWorld(new T.Vector3().fromArray(side==='L'?f.s.hold.left:f.s.hold.right)),error=rig.palmWorld(side,out).distanceTo(target);if(i<60)launchError=Math.max(launchError,error);else holdError=Math.max(holdError,error);}
  if(i>=120&&i<180){const p=rig.group.worldToLocal(rig.palmWorld('L',out));minLateral=Math.min(minLateral,p.x);minForward=Math.min(minForward,p.z);}
 }
 f.s.endFlight('button');const fishAfter=checkFish();rig.setHold(null);rig.animate(1/60,0,12);rig.tickN1?.(1/60);
 t.diagnostic(JSON.stringify({kind,launchError,holdError,minLateral,minForward,fishBefore,fishAfter}));
 assert.ok(launchError<=.05,'launch unreachable '+launchError);assert.ok(holdError<=.05,'hold unreachable '+holdError);assert.ok(minLateral>.28,'hand behind head');assert.ok(minForward>=.39,'short-rig reach clamp must preserve the offered line');
 f.s.destroy();rig.disposeN1?.();
});
