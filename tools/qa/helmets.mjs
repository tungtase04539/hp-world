// Real game/Chrome evidence. QA camera/vehicle mounting uses existing __hp hooks;
// no progression, vehicle physics or protocol mutations in product code.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
process.env.HPW_TOUCH_SERVE_ONLY='1';process.env.HPW_TOUCH_PORT='17000';
const {server}=await import('./ui3_touch_review.mjs');
const out=path.resolve(process.env.HELMET_OUT||'C:/Users/Admin/hp-world-work/phaseD/act/helmet/final');
fs.mkdirSync(out,{recursive:true});
const report={base:'ea3e845a',head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),cameraFixture:true,runs:[]};
const save=()=>fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));
const comparisons='C:/Users/Admin/hp-world-work/phaseD/ui3/helmet';fs.mkdirSync(comparisons,{recursive:true});
let game;
async function clear(p){await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.skip"]')?.click();[...document.querySelectorAll('#resident-coach button')].find(b=>/Làm sau|Later/.test(b.textContent))?.click();});}
async function camera(p,{close=false,target=null}={}){
 await p.evaluate(({close,target})=>{
  const hp=__hp,T=hp.THREE;
  const head=target==='npc'?window.helmetQANpc:target?hp.scene.getObjectByName(target):hp.player.group.getObjectByName('N1_'+hp.player.gender)?.getObjectByName('Head');
  const at=head?head.getWorldPosition(new T.Vector3()):hp.player.group.position.clone().add(new T.Vector3(0,1.35,0));
  if(head?.name==='Head')at.y+=.12;
  const offset=new T.Vector3(close?.65:2.3,close?.12:.25,close?.82:2.8);
  if(!target)offset.applyQuaternion(hp.player.group.quaternion);
  hp.camera.position.copy(at).add(offset);
  if(!close)at.y-=.4;
  hp.camera.lookAt(at);hp.cine.free();
 },{close,target});
}
try{
for(const mobile of process.argv.includes('--smoke')?[false]:[false,true]){
 game=await openGame({port:17000,quality:'full',mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:720},seed:314159,extra:'&qaTier=2&time=12&timefreeze=1',blockServiceWorkers:true});
 const p=game.pg,row={mobile,tier:game.tier,gpu:game.gpu,checks:[],shots:[]};report.runs.push(row);save();assert.ok(game.hpReadyMs);await clear(p);
 for(const gender of ['male','female'])for(const type of ['motorbike','bike']){
  await p.evaluate(async({gender,type})=>{const hp=__hp;hp.cine.stop();hp.teleport(0,60);hp.player.setGender(gender);await hp.player.ready;
   const v=hp.vehicles.find(v=>v.type===type);hp.teleport(v.pos.x,v.pos.z);hp.mount(v);
  },{gender,type});
  await p.waitForTimeout(600);await clear(p);
  const status=await p.evaluate(()=>({helmet:__hp.player.helmetStatus(),n1:__hp.player.n1Status(),meshes:__hp.player.group.getObjectsByProperty('name','traffic-helmet').length}));
  row.checks.push({gender,type,...status});save();assert.equal(status.helmet.on,true);assert.equal(status.n1.loaded,true);assert.equal(status.meshes,1);assert.ok(status.helmet.compressed>0);
  if(!mobile&&gender==='male'&&type==='motorbike'){
   await p.evaluate(()=>{window.helmetKitPrograms={};__hp.scene.traverse(o=>{if(!o.isInstancedMesh||o.material.name!=='kit_veh')return;o.onAfterRender=(r,s,c,g,m)=>{const key=r.properties.get(m).currentProgram?.cacheKey;if(key){(helmetKitPrograms[key]??=[]);if(!helmetKitPrograms[key].includes(o.name))helmetKitPrograms[key].push(o.name);}};});});
   await p.waitForTimeout(200);row.kitPrograms=await p.evaluate(()=>helmetKitPrograms);save();
  }
  for(const theme of ['day','night']){
   await p.evaluate(theme=>{__hp.setTime(theme==='day'?.5:22/24);hp3dTheme.setMode('auto');},theme);await camera(p);await p.waitForTimeout(700);
   await clear(p);const name=`${mobile?'touch':'pc'}-${gender}-${type}-${theme}`;await p.screenshot({path:`${out}/${name}.png`,scale:'css'});row.shots.push(name+'.png');
   await camera(p,{close:true});await p.waitForTimeout(200);await p.screenshot({path:`${out}/${name}-head.png`,scale:'css'});row.shots.push(name+'-head.png');save();
  }
  await p.evaluate(()=>__hp.cine.stop());await clear(p);await p.keyboard.press('e');await p.waitForFunction(()=>!__hp.pState.mounted);
  assert.equal(await p.evaluate(()=>__hp.player.helmetStatus().on),false);await camera(p);await p.waitForTimeout(200);
  await p.screenshot({path:`${out}/${mobile?'touch':'pc'}-${gender}-${type}-dismounted.png`,scale:'css'});
  if(process.argv.includes('--smoke'))break;
 }
 if(!process.argv.includes('--smoke')){
  for(const type of ['car','cyclo','boat']){
   await p.evaluate(type=>{__hp.cine.stop();const v=__hp.vehicles.find(v=>v.type===type);__hp.teleport(v.pos.x,v.pos.z);__hp.mount(v);},type);
   await p.waitForTimeout(150);assert.equal(await p.evaluate(()=>__hp.player.helmetStatus().on),false);row.checks.push({excluded:type,on:false});
  }
  // A labelled passenger pose fixture uses the real actor's existing ride API.
  await p.evaluate(()=>{__hp.cine.stop();const v=__hp.vehicles.find(v=>v.type==='motorbike');__hp.teleport(v.pos.x,v.pos.z);__hp.mount(v);});await p.waitForTimeout(200);
  await p.evaluate(()=>{__hp.player.ride(true,{type:'scooter',passenger:true});});await camera(p);await p.waitForTimeout(200);
  await p.screenshot({path:`${out}/${mobile?'touch':'pc'}-passenger-fixture.png`,scale:'css'});assert.equal(await p.evaluate(()=>__hp.player.helmetStatus().on),true);
  // Observe actual NPC4 rider models and retain nearby/far traffic evidence.
  await p.evaluate(()=>{__hp.cine.stop();__hp.teleport(-165,482,0,.07,7);});await p.waitForTimeout(5000);
  const npc=await p.evaluate(()=>{const hp=__hp,helmets=[];hp.scene.traverse(o=>{if(o.name==='traffic-helmet'&&o.parent.visible&&o.parent.parent.parent?.name!=='humanoid')helmets.push({parent:o.parent.parent.name,pos:o.getWorldPosition(new hp.THREE.Vector3())});});return {stats:hp.npc4.stats(),helmets};});
  row.npc=npc;save();await p.screenshot({path:`${out}/${mobile?'touch':'pc'}-npc-street.png`,scale:'css'});
  for(const theme of ['day','night']) {
   await p.evaluate(theme=>{__hp.setTime(theme==='day'?.5:22/24);hp3dTheme.setMode('auto');},theme);await p.waitForTimeout(500);
   const observed=await p.evaluate(()=>{
    const h=__hp,T=h.THREE,candidates=[];
    h.scene.traverse(o=>{if(o.name!=='traffic-helmet'||!o.parent.visible)return;let actor=o.parent;while(actor&&!actor.name.startsWith('rider:'))actor=actor.parent;if(actor){const pos=o.getWorldPosition(new T.Vector3());candidates.push({mesh:o,actor,distance:pos.distanceTo(h.pState.pos)});}});
    candidates.sort((a,b)=>a.distance-b.distance);const chosen=candidates[0];if(!chosen)return null;
    window.helmetQANpc=chosen.mesh;const at=chosen.mesh.getWorldPosition(new T.Vector3());
    h.camera.position.copy(at).add(new T.Vector3(.65,.18,.85).applyQuaternion(chosen.actor.quaternion));h.camera.lookAt(at);h.cine.free();
    return {actor:chosen.actor.name,distance:chosen.distance,count:chosen.mesh.count};
   });
   assert.ok(observed,'actual NPC rider helmet observed');row.checks.push({npc:theme,...observed});await p.screenshot({path:`${out}/${mobile?'touch':'pc'}-npc-near-${theme}.png`,scale:'css'});save();
   await p.evaluate(()=>__hp.cine.stop());
  }
 }
 if(!mobile&&!process.argv.includes('--smoke')){
  const ref=await game.ctx.newPage();
  for(const lane of ['pc','touch'])for(const theme of ['day','night']){
   const name=lane==='pc'?`HUD-PC-${theme==='day'?'Day':'Night'}`:`HUD-Mobile-Portrait-${theme==='day'?'Day':'Night'}`;
   await ref.setViewportSize(lane==='pc'?{width:1280,height:720}:{width:390,height:844});await ref.goto(`http://127.0.0.1:17000/reference/${name}.html`);await ref.evaluate(()=>document.fonts.ready);
   await ref.screenshot({path:`${comparisons}/reference-${lane}-${theme}.png`,scale:'css'});
  }await ref.close();
 }
 row.errors=game.errors;row.failedResponses=game.failedResponses;save();assert.deepEqual(game.errors,[]);assert.deepEqual(game.failedResponses,[]);await game.close();game=null;
}
if(!process.argv.includes('--smoke')){
 const {default:sharp}=await import('../../server/node_modules/sharp/dist/index.mjs');
 for(const lane of ['pc','touch'])for(const theme of ['day','night']){
  const actual=`${out}/${lane}-female-motorbike-${theme}.png`,reference=`${comparisons}/reference-${lane}-${theme}.png`,a=await sharp(actual).metadata(),b=await sharp(reference).metadata();
  await sharp({create:{width:a.width+b.width,height:Math.max(a.height,b.height),channels:4,background:'transparent'}}).composite([{input:actual,left:0,top:0},{input:reference,left:a.width,top:0}]).png().toFile(`${comparisons}/${lane}-${theme}-comparison.png`);
 }
}
report.status='passed';
}catch(error){report.failure=error.stack;await game?.pg.screenshot({path:out+'/failure.png'}).catch(()=>{});throw error;}
finally{save();await game?.close();await new Promise(r=>server.close(r));}
