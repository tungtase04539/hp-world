await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {registerHooks}=await import('node:module');
const root=new URL('../../',import.meta.url),base='5752f63d352e6b6c742f708f76ebcfd2ff694b67';
const baseline=process.env.DACAU2AFU_BASE;
if(baseline){
 assert.equal(baseline,base);
 // Exercise these same tests against the immutable dispatch source without
 // replacing candidate files, creating another worktree, or touching refs.
 const files=new Set(['js/act3d/shuttle.js','js/shuttle/controller.js','js/ui3/act-hud-shuttle.js','js/life_solo.js']);
 registerHooks({load(url,context,next){
  const relative=url.startsWith(root.href)?url.slice(root.href.length):'';
  return files.has(relative)?{format:'module',shortCircuit:true,source:execFileSync('git',['show',base+':'+relative],{cwd:root,encoding:'utf8',timeout:10000})}:next(url,context);
 }});
}
const read=file=>baseline?execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8',timeout:10000}):fs.readFileSync(new URL(file,root),'utf8');
const THREE=await import('three');
const {withTestDOM,turn}=await import('../../tools/qa/i1d_test_support.mjs');
const {createRegistry}=await import('../../js/shuttle/registry.js');
const {createRun}=await import('../../js/shared/shuttle_sim.js');
const {makeHumanoid}=await import('../../js/character.js');
const {createShuttleWorld}=await import('../../js/act3d/shuttle.js');
const {mountResult}=await import('../../js/ui3/shuttle-ladder.js');

const hiddenIds=['hud-left','hud-top','hud-objective','routeChip','routeEdge','map2Turn','banner','toast','prompt','coach-overlay','resident-coach','hud-map'];
function sessionHiddenSet(){
 const ids=new Set();
 for(const [,selector,body]of read('css/ui3/shuttle.css').matchAll(/([^{}]+)\{([^{}]*)\}/g)){
  if(selector.includes('body.shuttle-playing')&&/display\s*:\s*none\s*!important/.test(body))for(const [,id]of selector.matchAll(/#([\w-]+)/g))ids.add(id);
 }
 return ids;
}
function enhance(doc){
 const create=doc.createElement;doc.createElement=tag=>{const n=create(tag);n.classList.toggle=(name,on)=>{on??=!n.classList.contains(name);on?n.classList.add(name):n.classList.remove(name);};Object.defineProperty(n,'lastChild',{get:()=>n.children.at(-1)});return n;};
 doc.createElementNS=(_ns,tag)=>doc.createElement(tag);
}
test('session visibility covers the world tracker, avatar, notices and map without hiding jump',()=>{
 const hidden=sessionHiddenSet();for(const id of hiddenIds)assert.ok(hidden.has(id),'world layer must be suppressed: '+id);
 assert.ok(!hidden.has('btnJumpT'),'the existing jump control stays visible');
});
async function controllerFixture(fn){
 return withTestDOM(async({doc,storage})=>{
  enhance(doc);const names=['performance','requestAnimationFrame','cancelAnimationFrame','innerWidth','innerHeight'],old=names.map(key=>globalThis[key]);let wall=1000,frame;
  Object.assign(globalThis,{performance:{now:()=>wall},requestAnimationFrame:fn=>{frame=fn;return 1;},cancelAnimationFrame(){},innerWidth:390,innerHeight:844});
  const nodes=hiddenIds.map(id=>{const n=doc.createElement('div');n.id=id;n.hidden=id==='toast';n.className=id==='hud-left'?'is-folded':'';doc.body.append(n);return n;});
  const before=nodes.map(n=>({id:n.id,hidden:n.hidden,cls:n.className,display:n.style.display}));
  const {createSoloShuttle}=await import('../../js/shuttle/solo_store.js'),{createShuttleController}=await import('../../js/shuttle/controller.js');
  const store=createSoloShuttle({storage,wallet:()=>null,seed:()=>42}),ctx={tier:0,pState:{pos:{x:-9,z:102}},net:{online:true,conn:'live'},releaseKeys(){},player:{playClip(){}},ui:{registerModal:()=>()=>{}}};
  let opens=0;const controller=createShuttleController(ctx,{registry:createRegistry(),command:store.command,getProgress:async()=>store.getProgress(),open(){opens++;},settings:{assist:false,offsetMs:0,reducedMotion:false},saveSettings(){}});
  const state=()=>nodes.map(n=>({id:n.id,hidden:n.hidden,cls:n.className,display:n.style.display}));
  try{await fn({doc,ctx,controller,before,state,opens:()=>opens,tick(){wall+=16;const next=frame;frame=null;assert.ok(next,'session lifecycle frame remains scheduled');next();}});}finally{controller.destroy();for(let i=0;i<names.length;i++)if(old[i]===undefined)delete globalThis[names[i]];else globalThis[names[i]]=old[i];}
 });
}
test('real session hides the CSS set through countdown/pause and restores prior flags on quit/destroy',async()=>controllerFixture(async f=>{
 assert.equal(await f.controller.start(1),true);assert.ok(f.doc.body.classList.contains('shuttle-playing'));
 const hidden=sessionHiddenSet();for(const id of hiddenIds)assert.ok(hidden.has(id));assert.deepEqual(f.state(),f.before);
 f.controller.pause();assert.equal(f.controller.session.phase,'pause');assert.ok(f.doc.body.classList.contains('shuttle-playing'));
 await f.controller.leave();assert.equal(!!f.controller.session,false);assert.ok(!f.doc.body.classList.contains('shuttle-playing'));assert.deepEqual(f.state(),f.before);assert.equal(f.opens(),1);
 await f.controller.start(1);f.controller.destroy();assert.ok(!f.doc.body.classList.contains('shuttle-playing'));assert.deepEqual(f.state(),f.before);
}));
test('an online mode change or live-connection loss restores the HUD without reopening Activities',async()=>{
 for(const disconnect of [ctx=>{ctx.net.online=false;},ctx=>{ctx.net.conn='lost';}])await controllerFixture(async f=>{
  await f.controller.start(1);disconnect(f.ctx);f.tick();assert.equal(!!f.controller.session,false);assert.ok(!f.doc.body.classList.contains('shuttle-playing'));assert.deepEqual(f.state(),f.before);assert.equal(f.opens(),0);
 });
});
test('disconnect after the replay result restores the HUD even when the run ended in the frame loop',async()=>controllerFixture(async f=>{
 await f.controller.start(1);const s=f.controller.session;
 while(s.phase==='countdown')f.tick();
 for(let n=0;!s.run.result().ended&&n<600;n++){const incoming=s.run.next();s.run.press({t:incoming.due,aim:incoming.calledReceiver,flags:0});}
 assert.ok(s.run.result().ended);f.tick();await turn();assert.equal(s.phase,'result');
 f.ctx.net.conn='lost';f.tick();assert.equal(!!f.controller.session,false);assert.ok(!f.doc.body.classList.contains('shuttle-playing'));assert.deepEqual(f.state(),f.before);assert.equal(f.opens(),0);
}));
test('the existing account gate removes a shuttle session and restores the world HUD',async()=>controllerFixture(async f=>{
 await f.controller.start(1);const gate=f.doc.createElement('div');gate.id='mpGone';f.doc.body.append(gate);await turn();assert.equal(!!f.controller.session,false);assert.ok(!f.doc.body.classList.contains('shuttle-playing'));assert.deepEqual(f.state(),f.before);assert.equal(f.opens(),0);
}));
test('four result variants keep their complete action list and callbacks',async()=>withTestDOM(async({doc,host})=>{
 enhance(doc);const common={bits:7,touches:10,perfect:8,bestStreak:9,simMs:64000,money:0,newStars:0},events=[];
 for(const [result,variant,count]of [[{level:2,passed:true},'passed',3],[{level:3,passed:false,bits:0,analysis:{cause:'late'}},'failed',3],[{level:'free',newRecord:true,points:20},'record',2],[{level:'free',newRecord:false,points:10},'complete',2]]){
  const view=mountResult(host,{...common,...result},{registry:createRegistry(),next:()=>events.push('next'),retry:()=>events.push('retry'),how:()=>events.push('how'),back:()=>events.push('back')});
  assert.equal(view.root.dataset.variant,variant);const actions=view.root.querySelector('.shuttle-result-actions').children;assert.equal(actions.length,count);assert.equal(doc.activeElement,actions[0]);for(const action of actions)action.click();assert.equal(events.at(-1),'back');view.destroy();
 }
 assert.deepEqual(events,['next','retry','back','retry','how','back','retry','back','retry','back']);
 const css=read('css/ui3/shuttle.css');assert.match(css,/\.shuttle-result>\*\{flex-shrink:0\}/);assert.match(css,/\.shuttle-result-actions\{flex:none\}/);
}));
test('phone shuttle is larger and its accent trajectory has real width; desktop and motion settings stay independent',async()=>withTestDOM(async({doc})=>{
 enhance(doc);
 const previous=[globalThis.innerWidth,globalThis.innerHeight];
 try{for(const theme of ['day','night'])for(const phone of [false,true]){
  doc.documentElement.dataset.theme=theme;
  Object.assign(globalThis,{innerWidth:phone?390:1280,innerHeight:phone?844:720});
  const rig=makeHumanoid({backpack:0}),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,1000),ctx={tier:3,scene,camera,isTouch:()=>phone,pState:{pos:new THREE.Vector3(-9,0,104.4)},surfaceY:()=>0,world:{footSurfaceY:()=>0},player:rig};
  const label=new THREE.Sprite(new THREE.SpriteMaterial()),previouslyHidden=new THREE.Sprite(new THREE.SpriteMaterial());label.userData.worldLabel=true;label.position.set(-23.49,4.2,102.87);previouslyHidden.userData.worldLabel=true;previouslyHidden.material.visible=false;scene.add(label,previouslyHidden);
  const world=createShuttleWorld(ctx,{level:2,registry:createRegistry(),host:document.body,now:()=>0}),run=createRun(2,{seed:42});
  try{
   world.update(run.next(),run.result(),700,0);assert.equal(label.material.visible,false,'the distant world label must not clip the close camera');assert.equal(previouslyHidden.material.visible,false);assert.equal(world.shuttle.root.scale.x,phone?1.55:1);
   const trail=world.group.children.find(n=>phone?n.isInstancedMesh&&n.geometry.type==='CylinderGeometry':n.isLine);assert.ok(trail,'trajectory geometry');assert.equal(trail.visible,true);
   if(phone){assert.ok(trail.geometry.parameters.radiusTop>=.02);assert.equal(trail.material.color.getHex(),theme==='night'?0xffb347:0xcf2b1b);assert.ok(trail.material.opacity>=.85);assert.ok(trail.instanceMatrix.version>0);const effects=world.group.children.find(n=>n.isInstancedMesh&&n.geometry.type==='PlaneGeometry');assert.equal(effects.material.color.getHex(),0xe84c3d);assert.notEqual(trail.material.color.getHex(),effects.material.color.getHex());}
   world.update(run.next(),run.result(),710,0,true);assert.equal(trail.visible,false);assert.equal(world.stats.tier,3);
  }finally{world.destroy();assert.equal(label.material.visible,true);assert.equal(previouslyHidden.material.visible,false);label.material.dispose();previouslyHidden.material.dispose();rig.mesh.geometry.dispose();rig.mesh.skeleton.dispose();rig.blob.geometry.dispose();rig.blob.material.dispose();}
 }}finally{[globalThis.innerWidth,globalThis.innerHeight]=previous;}
}));
