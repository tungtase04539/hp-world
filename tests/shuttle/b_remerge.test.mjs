await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {registerHooks}=await import('node:module');
const root=new URL('../../',import.meta.url);
const base=process.env.DACAU2BFOR_SOURCE_REF;
if(base){
 assert.equal(base,'7b4952a4e2effc4f29440335b19ee3c1775c1ec5');
 const files=new Set(['js/shuttle/controller.js','js/act3d/shuttle.js']);
 registerHooks({load(url,context,next){
  const file=url.startsWith(root.href)?url.slice(root.href.length):'';
  return files.has(file)?{format:'module',shortCircuit:true,source:execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8',timeout:10000})}:next(url,context);
 }});
}
const {createShuttleController,createSimClock}=await import('../../js/shuttle/controller.js');
const {createShuttleWorld}=await import('../../js/act3d/shuttle.js');
const {makeHumanoid}=await import('../../js/character.js');
const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
const {pose}=await import('../../js/gamehooks.js');
const THREE=await import('three');

test('remerge: extension pause/resume/leave coexist with the accepted-input clock floor',async()=>{
 let wall=1000;
 const clock=createSimClock({now:()=>wall});wall=1600;clock.pause(1200,550);
 assert.equal(clock.at(),550);wall=2000;clock.resume();wall=2100;assert.equal(clock.at(),650);
 const calls=[],extension={phase:'play',pause:()=>calls.push('pause'),resume:()=>calls.push('resume'),destroy:()=>calls.push('destroy')};
 const controller=createShuttleController({},{});
 assert.equal(typeof controller.bindExtensionSession,'function','net session must bind into the existing controller');
 controller.bindExtensionSession(extension);
 try{
  assert.equal(controller.session,extension);assert.equal(controller.active,true);
  controller.pause();controller.resume();await controller.leave();
  assert.deepEqual(calls,['pause','resume','pause']);extension.phase='result';assert.equal(controller.active,false);
 }finally{controller.destroy();}
 assert.deepEqual(calls,['pause','resume','pause','destroy']);
});

test('remerge: duo walking/side changes retain world-label suppression and restore materials',async()=>withTestDOM(async({doc,host})=>{
 const create=doc.createElement;doc.createElement=tag=>{const n=create(tag);n.classList.toggle=(name,on)=>{on??=!n.classList.contains(name);on?n.classList.add(name):n.classList.remove(name);};return n;};
 const previous=[globalThis.innerWidth,globalThis.innerHeight];globalThis.innerWidth=1280;globalThis.innerHeight=720;
 const rig=makeHumanoid({backpack:0}),scene=new THREE.Scene(),label=new THREE.Sprite(new THREE.SpriteMaterial()),npc={data:{x:40,z:102},sprite:new THREE.Sprite(new THREE.SpriteMaterial())};
 label.userData.worldLabel=true;scene.add(label);
 const ctx={tier:1,scene,camera:new THREE.PerspectiveCamera(50,1280/720,.1,1000),pState:{pos:new THREE.Vector3(-3,0,102)},world:{footSurfaceY:()=>0},surfaceY:()=>0,player:rig,npcs:[npc],life:{suppressAmbient:new Set()}};
 let world;
 try{
  world=createShuttleWorld(ctx,{tier:1,level:6,registry:{skin:()=>null},host,walkIn:true,now:()=>0});
  assert.equal(typeof world.setSide,'function','duo needs the side hook in the merged world');
  assert.equal(label.material.visible,false);assert.equal(npc.sprite.material.visible,false);
  const initial={...pose(ctx)};world.setSide(1);assert.deepEqual([pose(ctx).x,pose(ctx).y,pose(ctx).z],[initial.x,initial.y,initial.z],'changing side must preserve the live position');
  npc.sprite.material=new THREE.SpriteMaterial();world.update(null,{},100,0);
  assert.equal(npc.sprite.material.visible,false,'replacement NPC material is hidden in the next frame');
  const moved=pose(ctx);assert.ok(Math.hypot(moved.x-initial.x,moved.z-initial.z)>0);assert.ok(Math.hypot(moved.x-initial.x,moved.z-initial.z)<=.300001);
  world.destroy();assert.equal(label.material.visible,true);assert.equal(npc.sprite.material.visible,true);assert.equal(pose(ctx),null);
  assert.equal(host.querySelector('.shuttle-receivers'),null);
 }finally{world?.destroy();[globalThis.innerWidth,globalThis.innerHeight]=previous;}
}));

test('remerge: the release manifest contains both reviewed B and C copy rows exactly once',()=>{
 const file='tools/pages_manifest.json';
 const source=base?execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8',timeout:10000}):readFileSync(new URL(file,root),'utf8');
 const manifest=JSON.parse(source);
 for(const glob of ['content/shuttle/copy_b.json','content/shuttle/copy_c.json','content/shuttle/copy.json']){
  assert.equal(manifest.include.filter(row=>row.glob===glob).length,1,glob);
 }
});
