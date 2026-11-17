await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const THREE=await import('three');
const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
const {createNetWorld}=await import('../../js/act3d/shuttle_net.js');
const {createDuoSpectator,createDuoWorld}=await import('../../js/act3d/shuttle_duo.js');
const {Validator}=await import('../../server/src/game/validate.js');
const {MODE}=await import('../../js/shared/constants.js');
const {qPos,dqPos}=await import('../../js/shared/quant.js');
const {createNetRun}=await import('../../js/shared/shuttle_net.js');
const {pose,emit}=await import('../../js/gamehooks.js');
const {SHUTTLE_COURT}=await import('../../js/shared/shuttle_court.js');
test('net renderer survives the pre-flight online frame and restores flight after a point',async()=>withTestDOM(async({doc})=>{
 const create=doc.createElement;doc.createElement=tag=>{const node=create(tag);if(tag==='canvas')node.getContext=()=>new Proxy({},{get:(_t,key)=>key==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});return node;};
 const oldWidth=globalThis.innerWidth,oldHeight=globalThis.innerHeight;globalThis.innerWidth=390;globalThis.innerHeight=844;
 const ctx={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(66,390/844,.1,100),world:{groundHeightNoDeck:()=>2},pState:{pos:new THREE.Vector3(SHUTTLE_COURT.x,2,SHUTTLE_COURT.z),yaw:0},player:{},tier:1};
 let world;try{world=createNetWorld(ctx,{tier:1});assert.doesNotThrow(()=>world.update(null,{score:[0,0]},0));const run=createNetRun(9,{seed:42}),f=run.next();assert.doesNotThrow(()=>world.update(f,run.result(),100));const rings=world.group.children.find(n=>n.isInstancedMesh&&n.count===2);assert.equal(rings.visible,true);world.update(null,run.result(),200);assert.equal(rings.visible,false);world.update(f,run.result(),300);assert.equal(rings.visible,true);assert.ok(Number.isFinite(world.projection.landing.x));world.setSide(0);const south=pose(ctx);world.setSide(1);const north=pose(ctx);assert.ok(Math.hypot(south.x-north.x,south.z-north.z)<1e-9,'changing court side preserves the live network position');world.update({...f,receiving:false},run.result(),f.due);assert.ok(world.shuttle.root.position.z<0,'sender sees the shuttle cross to the opposite half');assert.equal(rings.visible,false,'only the receiver has a timing disc');}finally{world?.destroy();globalThis.innerWidth=oldWidth;globalThis.innerHeight=oldHeight;}
}));
test('spectators see receipt-timed flights at TIER1+, honour hidden avatars and never acquire camera or player pose',async()=>withTestDOM(async({doc})=>{
 const create=doc.createElement;doc.createElement=tag=>{const node=create(tag);if(tag==='canvas')node.getContext=()=>new Proxy({},{get:()=>()=>{},set:()=>true});return node;};
 let clock=0,hidden=false;const scene=new THREE.Scene(),ctx={tier:1,scene,pState:{pos:{x:0,z:0}},net:{ra:()=>({isHidden:()=>hidden,poseOf:id=>({x:id===1?-2:2,y:2,z:0})})}},f={from:1,to:2,Tdisplay:1200};
 const spectator=createDuoSpectator(ctx,{now:()=>clock});try{spectator.receive(f);assert.ok(spectator.root.visible);clock=600;emit('frame');assert.equal(spectator.root.position.x,0);assert.ok(spectator.root.position.y>3);assert.equal(pose(ctx),null);clock=1600;emit('frame');assert.equal(spectator.root.visible,false);hidden=true;spectator.receive(f);assert.equal(spectator.root.visible,false);const tier0=createDuoSpectator({...ctx,tier:0});tier0.receive(f);assert.equal(tier0.root,null);tier0.destroy();}finally{spectator.destroy();}assert.equal(scene.children.length,0);
}));

test('online net and pass entry, side changes and exit stay inside the real WALK movement authority',async()=>withTestDOM(async({doc,host})=>{
 const create=doc.createElement;doc.createElement=tag=>{const n=create(tag);n.classList.toggle=(name,on)=>{on??=!n.classList.contains(name);on?n.classList.add(name):n.classList.remove(name);};if(tag==='canvas')n.getContext=()=>new Proxy({},{get:()=>()=>{},set:()=>true});return n;};
 const previous=[globalThis.innerWidth,globalThis.innerHeight];globalThis.innerWidth=1440;globalThis.innerHeight=900;
 try{for(const mode of ['net','rally']){
  const center=mode==='net'?SHUTTLE_COURT:{x:-9,z:102},pos=new THREE.Vector3(center.x+6,2,center.z-2),initial=pos.clone(),ctx={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(50,1.6,.1,100),world:{groundHeightNoDeck:()=>2,footSurfaceY:()=>2},pState:{pos,yaw:0},player:{group:new THREE.Group()},life:{suppressAmbient:new Set()},tier:1};
  const w=createDuoWorld(ctx,{mode,registry:{skin:()=>null},host,tier:1}),validator=new Validator();validator.reset(pos.x,pos.z,MODE.WALK,1000000,false);
  try{
   const entry=pose(ctx);assert.ok(Math.hypot(entry.x-initial.x,entry.z-initial.z)<1e-9,'entry must not teleport to a staging mark');
   let last=entry;
   for(let step=1;step<=120;step++){
    const t=step*100;if(step===25||step===70){const before=pose(ctx);w.setSide(step===25?1:0);const after=pose(ctx);assert.ok(Math.hypot(after.x-before.x,after.z-before.z)<1e-9,'side change must not teleport');}
    const f={seq:step,at:0,T:1800,due:1800,receiving:true,landing:{xMm:step%30<15?-3333:3333,zMm:1875,yMm:250},kind:'inside',wind:{xMm:0,zMm:0},pigeonBlocks:[],calledReceiver:0};
    w.update(f,{score:[0,0]},t,1);const p=pose(ctx);assert.ok(Math.hypot(p.x-last.x,p.z-last.z)<=.300001,'auto movement stays at 3m/s in the existing WALK wire mode');pos.set(p.x,p.y,p.z);
    const result=validator.onState((5000+t)&65535,dqPos(qPos(p.x)),dqPos(qPos(p.z)),MODE.WALK,1000000+t,true);assert.equal(result.accepted,true,JSON.stringify({mode,step,...result}));last=p;
   }
   w.destroy();assert.ok(Math.hypot(pos.x-last.x,pos.z-last.z)<1e-9,'exit keeps the last accepted position');assert.equal(pose(ctx),null);
  }finally{w.destroy();}
 }}finally{[globalThis.innerWidth,globalThis.innerHeight]=previous;}
}));
