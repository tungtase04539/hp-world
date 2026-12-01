import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mountFisher,mount } from '../../js/jobs4/service/fishing.js';
import { fisherPlugin } from '../../js/shared/v2/jobs/service/fishing.js';
import { scoreLog } from '../../js/shared/v2/jobs_api.js';
import { GAME_DAY_S,V2_CLOCK_EPOCH_MS } from '../../js/shared/v2/clock.js';
import { structuralDoc,publishedKitDouble } from './g6a_client.test.mjs';
import { loadTables } from './harness.mjs';
const tables=loadTables();
function host(rank='tho',extra={}) {
 const doc=structuralDoc(),root=doc.createElement('main'),input=doc.createElement('aside'),log=[],calls=[],clean=[];let now=0,finished=0,cancelled=0;
 const task=fisherPlugin.makeTask('mount:'+rank,rank,{position:{x:-441.9,z:-58.8},now:V2_CLOCK_EPOCH_MS+(rank==='tho'||rank==='hoc_viec'?10:23)/24*GAME_DAY_S*1000,weather:{state:'drizzle',wind:.7},...extra});
 const options={root,task,kit:publishedKitDouble(doc,calls),clock:{now:()=>now},runner:{record:e=>log.push(structuredClone(e)),finish:()=>finished++,cancel:()=>cancelled++},input:{target:input},scene:{mount:()=>({dispose:()=>clean.push('scene')}),set(model){calls.push({kind:'scene.set',model});}},camera:{enter:()=>({dispose:()=>clean.push('camera')})},assets:{acquire:id=>({id,dispose:()=>clean.push(id)})},bowEye:{texture:'injected-D7'},sfx:{play(){},stopAll:()=>clean.push('sfx')}};
 const m=mountFisher(options);return {doc,root,input,log,calls,clean,task,options,m,at(ms){now=ms;m.update();},get finished(){return finished;},get cancelled(){return cancelled;}};
}
function drive(h,a) {
 h.at(a.atMs);const node=a.selector?h.root.querySelector(a.selector):null;
 if(['key','keyDown','keyUp'].includes(a.type)){h.input.dispatchEvent({type:a.type==='keyUp'?'keyup':'keydown',code:a.code});if(a.type==='key')h.input.dispatchEvent({type:'keyup',code:a.code});}
 else if(a.type==='tap'){assert.ok(node,a.selector);node.dispatchEvent({type:'click'});}
 else if(['pointerDown','pointerUp'].includes(a.type)){assert.ok(node,a.selector);node.dispatchEvent({type:a.type==='pointerDown'?'pointerdown':'pointerup',pointerId:1});}
 else throw Error('unsupported '+a.type);
}

test('G6e mount alias keyboard/touch input reaches scorer for rod/net and 2–4 lane nights',()=>{
 assert.equal(mount,mountFisher);
 for(const rank of ['hoc_viec','tho','tho_ca','chu'])for(const input of ['keyboard','touch']){
   const h=host(rank,{pullers:4});const plan=h.m.qaPlan({input});assert.ok(plan.length>2);
   for(const a of plan)drive(h,a);
   assert.equal(h.finished,1);const score=scoreLog(tables.jobs,fisherPlugin,h.log,h.task);assert.equal(score.valid,true,JSON.stringify(score));assert.ok(score.quality>1.22,JSON.stringify(score));
   assert.ok(h.log.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));assert.ok(h.calls.some(c=>c.kind==='MiniGameFrame'));
   const n=h.log.length;h.m.dispose();h.m.dispose();h.input.dispatchEvent({type:'keydown',code:'Space'});assert.equal(h.log.length,n);assert.equal(h.root.children.length,0);
   assert.ok(h.clean.includes('camera')&&h.clean.includes('scene')&&h.clean.includes('sfx'));
 }
});

test('G6e task tolerances drive HUD and injected bow eye/boat are passed to scene port',()=>{
 const h=host();h.m.dispose();const task=structuredClone(h.task);task.tolerances.power.perfect.predicates[0].min=.72;task.tolerances.spread.perfect.predicates[0].value=90;
 const m=mountFisher({...h.options,task});assert.ok(h.root.textContent.includes('72'));assert.ok(h.root.textContent.includes('90'));
 assert.ok(h.calls.some(c=>c.kind==='scene.set'&&c.model.actors.some(a=>a.kind==='boat')));m.setSettings({leftHanded:true,reducedMotion:true,tapToHold:true});assert.equal(h.root.children[0].dataset.leftHanded,'true');m.dispose();
});

test('G6e pointercancel/blur clear held controls without fabricated release and cancellation cleans focus/listeners',()=>{
 for(const type of ['pointercancel','blur']){
   const h=host(),a=h.m.qaPlan({input:'touch'}).find(a=>a.type==='pointerDown');
   for(const prior of h.m.qaPlan({input:'touch'})){drive(h,prior);if(prior===a||prior.atMs===a.atMs)break;}
   const count=h.log.length,button=h.root.querySelector(a.selector);
   (type==='blur'?h.input:button).dispatchEvent({type,pointerId:1});h.at(a.atMs+800);button.dispatchEvent({type:'pointerup',pointerId:1});assert.equal(h.log.length,count);
   h.input.dispatchEvent({type:'keydown',code:'Escape'});assert.equal(h.cancelled,1);assert.equal(h.root.children.length,0);h.m.dispose();
 }
});

test('G6e tap-to-hold emits the same press/release chain; refusal keeps hobby controls exclusive',()=>{
 const h=host();h.m.setSettings({tapToHold:true});
 for(const a of h.m.qaPlan({input:'touch'})){
   if(a.type==='pointerDown'||a.type==='pointerUp'){h.at(a.atMs);const b=h.root.querySelector(a.selector);b.dispatchEvent({type:'pointerdown',pointerId:3});b.dispatchEvent({type:'pointerup',pointerId:3});}
   else drive(h,a);
 }
 assert.equal(h.finished,1);assert.equal(scoreLog(tables.jobs,fisherPlugin,h.log,h.task).valid,true);h.m.dispose();
 const other=host();other.m.dispose();assert.throws(()=>mountFisher({...other.options,hobbyActive:()=>true}),/hobby_active/);assert.equal(other.root.children.length,0);assert.throws(()=>mountFisher({...other.options,enabled:false}),/v2_disabled/);
});

test('G6e new shared modules remain pure and reuse owners rather than fork hobby or economy',()=>{
 for(const file of ['fishing.js','fish_catch.js']){
 const source=fs.readFileSync(new URL('../../js/shared/v2/jobs/service/'+file,import.meta.url),'utf8');assert.doesNotMatch(source,/\bdocument\b|\bwindow\b|\bfetch\b|localStorage|node:|Date\.now|Math\.random/);assert.doesNotMatch(source,/\b(?:195000|255000|320000|380000|1500000|3500000|12000|350000)\b|(?<![\d.])0\.35(?!\d)/);
 }
 const source=fs.readFileSync(new URL('../../js/jobs4/service/fishing.js',import.meta.url),'utf8');assert.match(source,/FishKinematics/);assert.doesNotMatch(source,/fish_state|fish_mesh|setInterval|requestAnimationFrame/);
});

test('G6e procedural scene budgets include crew/boat, T0 removes overlays and borrowed bowEye survives disposal',async()=>{
 const {createFishingPresentation}=await import('../../js/jobs4/service/fishing.js');
 const THREE=await import('../../lib/three.module.js');
 for(const [rank,pullers] of [['hoc_viec',2],['tho',2],['tho_ca',4]]) {
  const h=host(rank,{pullers});h.m.dispose();const texture=new THREE.Texture({width:64,height:64});let textureDisposals=0;texture.addEventListener('dispose',()=>textureDisposals++);
  const p=createFishingPresentation({root:h.root,task:h.task,tier:0,bowEye:texture});p.update(0,{roundIndex:0},[],{});
  const s=p.inspect();assert.equal(s.current.tier0Drop,true);assert.equal(s.current.components.overlay,0);assert.equal(s.current.components.rope,0);
  assert.equal(s.current.components.crew,rank==='tho_ca'?4:1);assert.equal(s.bowEyePlaceholder,false);assert.ok(s.current.calls<=10);
  assert.deepEqual(Object.keys(s.profiles),['T3','T2','T2M','T1','T0']);
  for(const [profile,counts]of Object.entries(s.profiles)){assert.ok(counts.calls<=10);assert.ok(counts.tris<70000);assert.equal(counts.particles,0);assert.ok(counts.lights<=(['T3','T2'].includes(profile)?1:0));}
  p.dispose();p.dispose();assert.equal(textureDisposals,0);
 }
});

test('G6e blur while holding releases pointer capture before disposing the mount',()=>{
 const h=host(),plan=h.m.qaPlan({input:'touch'}),main=h.root.querySelector('[data-service-action="cast"]');let captured=null;
 main.setPointerCapture=id=>captured=id;main.releasePointerCapture=id=>{assert.equal(id,captured);captured=null;};
 for(const a of plan){drive(h,a);if(a.type==='pointerDown')break;}
 assert.equal(captured,1);h.input.dispatchEvent({type:'blur'});assert.equal(captured,null);assert.equal(h.cancelled,1);assert.equal(h.root.children.length,0);
});

test('G6e retrieval cards wait for a final verified quality and an invalid authoritative finish yields no catch',()=>{
 const h=host(),plan=h.m.qaPlan({input:'keyboard'});
 for(const a of plan){drive(h,a);if(a.code==='KeyT')break;}
 assert.ok(h.m.inspect().catchCards.includes('kết ca'));assert.equal(h.root.querySelector('.g6-fish-card'),null);
 for(const a of plan.filter(a=>a.atMs>h.log.at(-1).atMs))drive(h,a);
 assert.equal(h.finished,1);assert.ok(h.root.querySelector('.g6-fish-card'));h.m.dispose();
 const invalid=host();invalid.m.dispose();const m=mountFisher({...invalid.options,runner:{record:e=>invalid.log.push(e),finish:()=>({valid:false,quality:0}),cancel(){}}});invalid.m=m;
 for(const a of m.qaPlan({input:'keyboard'}))drive(invalid,a);
 assert.equal(invalid.root.querySelector('.g6-fish-card'),null);assert.ok(m.inspect().catchCards.includes('xác minh'));m.dispose();
});
