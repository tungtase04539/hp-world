await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const THREE=await import('three');
const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
const {createNetWorld}=await import('../../js/act3d/shuttle_net.js');
const {createDuoSpectator}=await import('../../js/act3d/shuttle_duo.js');
const {createNetRun}=await import('../../js/shared/shuttle_net.js');
const {pose,emit}=await import('../../js/gamehooks.js');
const {SHUTTLE_COURT}=await import('../../js/shared/shuttle_court.js');
test('net renderer survives the pre-flight online frame and restores flight after a point',async()=>withTestDOM(async({doc})=>{
 const create=doc.createElement;doc.createElement=tag=>{const node=create(tag);if(tag==='canvas')node.getContext=()=>new Proxy({},{get:(_t,key)=>key==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});return node;};
 const oldWidth=globalThis.innerWidth,oldHeight=globalThis.innerHeight;globalThis.innerWidth=390;globalThis.innerHeight=844;
 const ctx={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(66,390/844,.1,100),world:{groundHeightNoDeck:()=>2},pState:{pos:new THREE.Vector3(SHUTTLE_COURT.x,2,SHUTTLE_COURT.z),yaw:0},player:{},tier:1};
 let world;try{world=createNetWorld(ctx,{tier:1});assert.doesNotThrow(()=>world.update(null,{score:[0,0]},0));const run=createNetRun(9,{seed:42}),f=run.next();assert.doesNotThrow(()=>world.update(f,run.result(),100));const rings=world.group.children.find(n=>n.isInstancedMesh&&n.count===2);assert.equal(rings.visible,true);world.update(null,run.result(),200);assert.equal(rings.visible,false);world.update(f,run.result(),300);assert.equal(rings.visible,true);assert.ok(Number.isFinite(world.projection.landing.x));world.setSide(0);const south=pose(ctx);world.setSide(1);const north=pose(ctx);assert.ok(Math.hypot(south.x-north.x,south.z-north.z)>3);assert.ok(Math.abs(south.x+north.x-2*SHUTTLE_COURT.x)<.001);assert.ok(Math.abs(south.z+north.z-2*SHUTTLE_COURT.z)<.001);world.update({...f,receiving:false},run.result(),f.due);assert.ok(world.shuttle.root.position.z<0,'sender sees the shuttle cross to the opposite half');assert.equal(rings.visible,false,'only the receiver has a timing disc');}finally{world?.destroy();globalThis.innerWidth=oldWidth;globalThis.innerHeight=oldHeight;}
}));
test('spectators see receipt-timed flights at TIER1+, honour hidden avatars and never acquire camera or player pose',async()=>withTestDOM(async({doc})=>{
 const create=doc.createElement;doc.createElement=tag=>{const node=create(tag);if(tag==='canvas')node.getContext=()=>new Proxy({},{get:()=>()=>{},set:()=>true});return node;};
 let clock=0,hidden=false;const scene=new THREE.Scene(),ctx={tier:1,scene,pState:{pos:{x:0,z:0}},net:{ra:()=>({isHidden:()=>hidden,poseOf:id=>({x:id===1?-2:2,y:2,z:0})})}},f={from:1,to:2,Tdisplay:1200};
 const spectator=createDuoSpectator(ctx,{now:()=>clock});try{spectator.receive(f);assert.ok(spectator.root.visible);clock=600;emit('frame');assert.equal(spectator.root.position.x,0);assert.ok(spectator.root.position.y>3);assert.equal(pose(ctx),null);clock=1600;emit('frame');assert.equal(spectator.root.visible,false);hidden=true;spectator.receive(f);assert.equal(spectator.root.visible,false);const tier0=createDuoSpectator({...ctx,tier:0});tier0.receive(f);assert.equal(tier0.root,null);tier0.destroy();}finally{spectator.destroy();}assert.equal(scene.children.length,0);
}));
