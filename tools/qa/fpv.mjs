import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
const out='phaseD/fpv/review';fs.mkdirSync(out,{recursive:true});
const results=[];
for(const [name,viewport,mobile] of [['pc',{width:1366,height:768},false],['portrait',{width:390,height:844},true],['landscape',{width:844,height:390},true]]){
 const g=await openGame({port:11120,viewport,mobile,quality:'lite',extra:'',initialStorage:{'hp3d.resident.v1':JSON.stringify({skipped:true})}});
 try{
  assert.ok(g.hpReadyMs,JSON.stringify(g.errors));
  await g.pg.waitForTimeout(2500);
  const rotate=g.pg.locator('#rotateDismiss');if(await rotate.isVisible())await rotate.click();
  await g.pg.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());});
  const status=await g.pg.evaluate(()=>({fpv:!!__hp.fpv,ui:[...document.querySelectorAll('[open],#dialogue:not(.hidden)')].map(x=>x.id)}));
  console.log(name,status);
  await g.pg.screenshot({path:`${out}/${name}-third.png`});
  await g.pg.evaluate(()=>__hp.fpv.setFirst(true));await g.pg.waitForTimeout(600);
  console.log('active',await g.pg.evaluate(()=>({selected:__hp.fpv.selected,active:__hp.fpv.active,near:__hp.camera.near,position:__hp.camera.position.toArray()})));
  assert.equal(await g.pg.evaluate(()=>__hp.camera.near),.06);
  await g.pg.screenshot({path:`${out}/${name}-first.png`});
  if(name==='pc'){
   const yaw=await g.pg.evaluate(()=>__hp.camYaw());
   await g.pg.locator('canvas').first().click({position:{x:600,y:300}});
   await g.pg.waitForFunction(()=>document.pointerLockElement===__hp.renderer.domElement);
   await g.pg.mouse.move(680,340);await g.pg.waitForTimeout(150);
   assert.notEqual(await g.pg.evaluate(()=>__hp.camYaw()),yaw);
   await g.pg.evaluate(()=>document.exitPointerLock());
  }
  // Real input path: touch look on the right, independent of movement controls.
  await g.pg.evaluate(()=>{const c=__hp.renderer.domElement;c.dispatchEvent(new PointerEvent('pointerdown',{pointerId:91,pointerType:'touch',clientX:innerWidth*.7,clientY:100}));window.dispatchEvent(new PointerEvent('pointermove',{pointerId:91,pointerType:'touch',clientX:innerWidth*.7,clientY:700}));window.dispatchEvent(new PointerEvent('pointerup',{pointerId:91,pointerType:'touch'}));});
  await g.pg.waitForTimeout(500);await g.pg.screenshot({path:`${out}/${name}-body.png`});
  await g.pg.evaluate(()=>{const c=__hp.renderer.domElement;c.dispatchEvent(new PointerEvent('pointerdown',{pointerId:92,pointerType:'touch',clientX:innerWidth*.7,clientY:700}));window.dispatchEvent(new PointerEvent('pointermove',{pointerId:92,pointerType:'touch',clientX:innerWidth*.7,clientY:100}));window.dispatchEvent(new PointerEvent('pointerup',{pointerId:92,pointerType:'touch'}));});
  for(let i=0;i<20;i++){if(mobile)await g.pg.locator('[data-fpv-toggle]').click();else await g.pg.keyboard.press('KeyV');await g.pg.waitForTimeout(200);assert.equal(await g.pg.evaluate(()=>__hp.fpv.selected),i%2===1);}
  await g.pg.evaluate(()=>__hp.fpv.setFirst(true));await g.pg.waitForTimeout(400);
  assert.equal(await g.pg.evaluate(()=>__hp.fpv.active),true);
  await g.pg.keyboard.down('KeyW');await g.pg.waitForTimeout(900);await g.pg.keyboard.up('KeyW');
  await g.pg.screenshot({path:`${out}/${name}-walk.png`});
  await g.pg.evaluate(()=>window.dispatchEvent(new CustomEvent('hp3d:landmark-intro',{detail:{id:'nhahat',force:true}})));await g.pg.waitForTimeout(300);
  assert.equal(await g.pg.evaluate(()=>__hp.fpv.active),false);
  await g.pg.evaluate(()=>window.dispatchEvent(new CustomEvent('hp3d:landmark-intro-done',{detail:{id:'nhahat',skipped:true}})));await g.pg.waitForTimeout(400);
  assert.equal(await g.pg.evaluate(()=>__hp.fpv.active),true);
  // Context adapters are explicit QA placement, not a complete player journey.
  await g.pg.evaluate(()=>{const hp=__hp,v=hp.vehicles.find(v=>v.type==='motorbike');hp.teleport(v.pos.x,v.pos.z);hp.mount(v);});
  await g.pg.waitForTimeout(700);assert.equal(await g.pg.evaluate(()=>!!__hp.pState.mounted),true);assert.equal(await g.pg.evaluate(()=>__hp.fpv.active),true);console.log(name,'mounted',await g.pg.evaluate(()=>({type:__hp.pState.mounted.type,yaw:__hp.pState.mounted.heading,camera:__hp.camera.position.toArray()})));
  const eyeDistance=await g.pg.evaluate(()=>{const head=__hp.player.group.getObjectByName('Head');return head?head.getWorldPosition(new __hp.THREE.Vector3()).distanceTo(__hp.camera.position):null;});
  if(eyeDistance!==null)assert.ok(eyeDistance<.35,`riding eye too far from head: ${eyeDistance}`);
  await g.pg.screenshot({path:`${out}/${name}-moto.png`});
  await g.pg.keyboard.down('KeyW');await g.pg.waitForTimeout(500);await g.pg.keyboard.up('KeyW');
  await g.pg.evaluate(()=>{const hp=__hp,v=hp.vehicles.find(v=>v.type==='bike');hp.teleport(v.pos.x,v.pos.z);hp.mount(v);});await g.pg.waitForTimeout(500);assert.equal(await g.pg.evaluate(()=>__hp.pState.mounted?.type),'bike');await g.pg.screenshot({path:`${out}/${name}-bike.png`});
  await g.pg.evaluate(()=>__hp.teleport(-11,72));
  await g.pg.evaluate(async()=>{const hp=__hp,p=hp.interior.places[0];hp.teleport(p.x,p.z);await hp.interior.enter(p);});
  await g.pg.waitForTimeout(500);assert.equal(await g.pg.evaluate(()=>__hp.interior.active),true);await g.pg.screenshot({path:`${out}/${name}-interior.png`});
  await g.pg.locator('.interiorControls button').filter({hasText:'4.500'}).first().click();
  await g.pg.waitForFunction(()=>Object.values(JSON.parse(localStorage.getItem('hp3d.quan.solo.v1')).food||{}).some(n=>n>0));
  await g.pg.evaluate(()=>__hp.interior.leave());await g.pg.waitForTimeout(500);
  await g.pg.evaluate(()=>__hp.home.enter());await g.pg.waitForTimeout(500);assert.equal(await g.pg.evaluate(()=>__hp.home.active),true);await g.pg.screenshot({path:`${out}/${name}-home.png`});await g.pg.evaluate(()=>__hp.home.leave());
  await g.pg.waitForTimeout(500);
  await g.pg.evaluate(async()=>{const {openPhone}=await import('/js/phone/registry.js');openPhone('maps');});await g.pg.waitForTimeout(300);assert.equal(await g.pg.evaluate(()=>__hp.fpv.active),false);
  await g.pg.evaluate(async()=>{const {closePhone}=await import('/js/phone/registry.js');closePhone();});await g.pg.waitForTimeout(500);assert.equal(await g.pg.evaluate(()=>__hp.fpv.active),true);
  await g.pg.evaluate(async()=>{const {sitAt}=await import('/js/ui/bench.js');const {BENCHES}=await import('/js/shared/benches.js');__hp.teleport(BENCHES[0].x,BENCHES[0].z);await sitAt({pState:__hp.pState,player:__hp.player,ui:{toast(){}},surfaceY:__hp.gh},0,0);});
  await g.pg.waitForTimeout(500);await g.pg.screenshot({path:`${out}/${name}-seated.png`});
  await g.pg.evaluate(async()=>{const {openPhone}=await import('/js/phone/registry.js');openPhone('quan');});
  await g.pg.getByRole('button',{name:'Ăn một phần',exact:true}).first().click();
  await g.pg.waitForFunction(()=>!Object.values(JSON.parse(localStorage.getItem('hp3d.quan.solo.v1')).food||{}).some(n=>n>0));
  await g.pg.evaluate(async()=>{const {closePhone}=await import('/js/phone/registry.js');closePhone();});await g.pg.waitForTimeout(400);
  assert.equal(await g.pg.evaluate(()=>__hp.pState.sit&&__hp.fpv.active),true);await g.pg.screenshot({path:`${out}/${name}-meal.png`});
  await g.pg.evaluate(async()=>{const {standUp}=await import('/js/ui/bench.js');standUp({pState:__hp.pState,player:__hp.player,ui:{toast(){}}});});
  await g.pg.waitForTimeout(400);
  await g.pg.evaluate(async()=>{const ui=await import('/js/ui.js');const {NPC_DATA}=await import('/js/npcs.js');ui.startDialogue({data:NPC_DATA[0]});});await g.pg.waitForTimeout(300);
  assert.equal(await g.pg.evaluate(()=>__hp.fpv.active),false);await g.pg.screenshot({path:`${out}/${name}-dialogue.png`});
  await g.pg.evaluate(async()=>{const ui=await import('/js/ui.js');ui.closeTopModal();});await g.pg.waitForTimeout(400);assert.equal(await g.pg.evaluate(()=>__hp.fpv.active),true);
  await g.pg.evaluate(async()=>{const {openPhone}=await import('/js/phone/registry.js');openPhone('photo');});await g.pg.waitForTimeout(300);await g.pg.locator('[data-coach="photo.open"]').click();await g.pg.waitForTimeout(500);await g.pg.screenshot({path:`${out}/${name}-photo.png`});
  const photo=await g.pg.evaluate(()=>({selected:__hp.fpv.selected,visible:document.body.classList.contains('d4-photograph')}));assert.equal(photo.visible,true);
  const downloadPromise=g.pg.waitForEvent('download');await g.pg.locator('[data-coach="photo.camera"]').click();const download=await downloadPromise;await download.saveAs(`${out}/${name}-saved.png`);
  await g.pg.keyboard.press('Escape');
  results.push({name,tier:g.tier,gpu:g.gpu,errors:g.errors});assert.deepEqual(g.errors,[]);
 }finally{await g.close();fs.writeFileSync(`${out}/browser.json`,JSON.stringify(results,null,2));}
}
fs.writeFileSync(`${out}/index.html`,'<!doctype html><meta charset="utf-8"><title>FPV review</title><style>body{background:#092a2e;color:#fff3db;font:16px sans-serif}img{max-width:48%;margin:1%}</style><h1>FPV · gameplay captures</h1>'+results.map(r=>`<h2>${r.name}</h2><p>TIER ${r.tier} · ${r.gpu}</p>`+['third','first','body','walk','moto','bike','interior','home','seated','meal','dialogue','photo'].map(s=>`<a href="${r.name}-${s}.png"><img alt="${r.name} ${s}" src="${r.name}-${s}.png"></a>`).join('')).join(''));
