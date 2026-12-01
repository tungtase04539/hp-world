import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {foodEnvironment} from './g4b_hud.test.mjs';
import {createFoodPresentation} from '../../js/jobs4/food/presentation.js';
import {mountPhuBep} from '../../js/jobs4/food/phu_bep.js';
import {mountTraDa} from '../../js/jobs4/food/tra_da.js';
import {createPhuBepPlugin} from '../../js/shared/v2/jobs/food/phu_bep.js';
import {createTraDaPlugin} from '../../js/shared/v2/jobs/food/tra_da.js';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {loadTables,replayLog} from './harness.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../../'+p,import.meta.url),'utf8'));
const look=read('content/v2/jobs_food_look.json'),tables=loadTables(undefined,['economy','jobs','foods','recipes','shops']),tuning={...read('content/v2/jobs_food.json'),talk:read('content/v2/jobs_food_talk.json')},catalog=createFoodCatalog({...tables,details:tuning,soFood:read('content/v2/so/am_thuc.json')});
const jobs={phu_bep:[createPhuBepPlugin,mountPhuBep],tra_da:[createTraDaPlugin,mountTraDa]};
const key=(root,type,code)=>root.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{code,key:code==='Space'?' ':code,repeat:false}));
const pointer=(el,type,x=.5,y=.5)=>el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{pointerId:1,button:0,isPrimary:true,clientX:x*390,clientY:y*844}));
function mount(id,task,accessibility={}){
 const e=foodEnvironment(),events=[],feedback=[],oldFocus=e.doc.createElement('button');oldFocus.focus();
 const p=createFoodPresentation({...e,look,profile:'T1',feedback:f=>feedback.push(f)}),factory=jobs[id][0],plugin=factory({tables,catalog,tuning});
 let exits=0;e.setTime(0);p.setState({accessibility});
 const m=jobs[id][1]({root:e.root,task,catalog,presentation:p,clock:e.clock,emit:v=>events.push(v),onExit:()=>exits++});
 return {...e,p,m,events,plugin,feedback,oldFocus,exits:()=>exits};
}
for(const id of Object.keys(jobs)){
 test(`G4c mount ${id}: canonical bridge retains original task and emits replayable UI log`,()=>{
  const f=read(`tests/v2/fixtures/g4c_${id}.json`).cases.find(c=>c.name==='perfect'),before=structuredClone(f.task),e=mount(id,f.task);
  assert.equal(e.m.ok===false,false,JSON.stringify(e.m));
  for(const ev of f.events){e.setTime(ev.atMs);e.m.update(ev.atMs);e.onAction({kind:ev.kind,...ev.payload});}
  assert.deepEqual(e.events,f.events);assert.deepEqual(f.task,before);assert.equal(replayLog(tables,e.plugin,f.task,e.events).valid,true);
  assert.ok(e.feedback.length);for(const f of e.feedback)assert.match(f.sfx,/^sfx-mg-(perfect|good|miss|oops|step|stamp)$/);
  e.m.dispose();e.m.dispose();e.cleanup();assert.equal(e.counts.listeners,0);assert.equal(e.p.liveCount,0);assert.equal(e.root.children.length,0);
 });
 test(`G4c mount ${id}: keyboard, cancel, blur, reduced motion, mirror and double disposal release all holds`,()=>{
  const plugin=jobs[id][0]({tables,catalog,tuning}),task=plugin.makeTask(9,'hoc_viec'),s=task.params.plan[0];
  for(const mode of ['release','blur','cancel','dispose','tap']){
   const e=mount(id,task,{leftHanded:true,tapToHold:mode==='tap',reducedMotion:true});e.setTime(s.startAtMs);e.m.update(s.startAtMs);e.root.focus();
   const work=e.root.querySelector('.food-work');assert.ok(work);assert.equal(e.p.state.accessibility.leftHanded,true);assert.equal(e.p.state.accessibility.reducedMotion,true);
   if(mode==='tap'){pointer(work,'pointerdown');pointer(work,'pointerup');assert.equal(e.events.filter(e=>e.kind==='release').length,0);}
   else if(mode==='cancel')pointer(work,'pointerdown');else key(e.root,'keydown','Space');
   assert.ok(e.events.some(e=>e.kind==='hold'));e.setTime(s.targetAtMs);
   if(mode==='release')key(e.root,'keyup','Space');else if(mode==='blur')e.win.dispatchEvent(new Event('blur'));else if(mode==='cancel')pointer(work,'pointercancel');else if(mode==='tap'){pointer(work,'pointerdown');pointer(work,'pointerup');}else e.m.dispose();
   if(mode==='release'||mode==='tap')assert.ok(e.events.some(e=>e.kind==='release'));else assert.ok(e.events.some(e=>e.kind==='cancel'));
   const count=e.events.length;e.m.dispose();e.m.dispose();e.cleanup();key(e.root,'keydown','Space');e.win.dispatchEvent(new Event('blur'));assert.equal(e.events.length,count);assert.equal(e.counts.listeners,0);
  }
 });
 test(`G4c mount ${id}: presentation failure cannot change logs; unknown and stale intents ignored`,()=>{
  const f=read(`tests/v2/fixtures/g4c_${id}.json`).cases[0],e=mount(id,f.task),first=f.events[0];e.setTime(first.atMs);e.m.update(first.atMs);
  e.onAction({kind:'unknown',...first.payload});e.onAction({kind:first.kind,...first.payload,orderId:'unknown'});assert.equal(e.events.length,0);
  const real=e.p.setState;e.p.setState=()=>{throw Error('audio unavailable');};e.onAction({kind:first.kind,...first.payload});assert.equal(e.events.length,1);e.p.setState=real;e.m.dispose();e.cleanup();assert.equal(e.counts.listeners,0);
 });
}
test('G4c mounts: keyboard and actual touch use the same tea fill/ice mechanics',()=>{
 const p=createTraDaPlugin({tables,catalog,tuning}),t=p.makeTask(11,'hoc_viec'),s=t.params.plan.find(s=>s.op==='pour');
 const logs=[];for(const touch of [false,true]){const e=mount('tra_da',t);e.setTime(s.startAtMs);e.m.update(s.startAtMs);const work=e.root.querySelector('.food-work');if(touch)pointer(work,'pointerdown');else key(e.root,'keydown','Space');e.setTime(s.targetAtMs);if(touch)pointer(work,'pointerup');else key(e.root,'keyup','Space');logs.push(e.events);e.m.dispose();e.cleanup();assert.equal(e.counts.listeners,0);}assert.deepEqual(logs[0],logs[1]);
});

test('G4c mounts: focused native controls keep Enter/Space activation and focus returns on exit',()=>{
 const p=createPhuBepPlugin({tables,catalog,tuning}),t=p.makeTask('focused-control','tho_ca',{foodIds:['bun_ca_cay']}),s=t.params.plan[0],e=mount('phu_bep',t);
 e.setTime(s.startAtMs);e.m.update(s.startAtMs);
 const chip=e.root.querySelector('[data-food-control="R2"]');assert.ok(chip);chip.focus();
 for(const code of ['Enter','Space'])for(const type of ['keydown','keyup']){
  const k=Object.assign(new Event(type,{cancelable:true}),{code,repeat:false});Object.defineProperty(k,'target',{value:chip});e.root.dispatchEvent(k);
  assert.equal(k.defaultPrevented,false,'native button activation must remain available');
 }
 assert.equal(e.events.length,0);chip.click();assert.equal(e.events.at(-1).kind,'assign');assert.equal(e.events.at(-1).payload.value,1);
 e.m.dispose();assert.equal(e.doc.activeElement,e.oldFocus);e.cleanup();assert.equal(e.counts.listeners,0);
});

test('G4c tea UI: customer copy survives expired feedback; touch spill requires a timed retry',()=>{
 const f=read('tests/v2/fixtures/g4c_tra_da.json').cases.find(c=>c.name==='perfect'),e=mount('tra_da',f.task),plan=f.task.params.plan,p=f.task.params,pour=plan.find(s=>s.op==='pour');
 for(const ev of f.events.filter(ev=>ev.atMs<pour.startAtMs)){e.setTime(ev.atMs);e.m.update(ev.atMs);e.onAction({kind:ev.kind,...ev.payload});}
 const work=e.root.querySelector('.food-work');e.setTime(pour.startAtMs);e.m.update(pour.startAtMs);pointer(work,'pointerdown');
 e.setTime(pour.startAtMs+p.pourFullMs);pointer(work,'pointerup');assert.equal(e.p.state.detail.rot_tra.spill,true);
 const spillEnd=e.clock.now();e.setTime(spillEnd+p.leadMs);e.m.update(e.clock.now());pointer(work,'pointerdown');pointer(work,'pointerup');assert.equal(e.events.at(-1).kind,'retry');
 e.setTime(spillEnd+2*p.leadMs);e.m.update(e.clock.now());pointer(work,'pointerdown');e.setTime(e.clock.now()+pour.spanMs);pointer(work,'pointerup');assert.equal(e.p.state.detail.rot_tra.spill,false);
 const shift=p.pourFullMs+2*p.leadMs;
 for(const ev of f.events.filter(ev=>ev.payload.orderId===pour.orderId&&ev.atMs>pour.targetAtMs)){e.setTime(ev.atMs+shift);e.m.update(e.clock.now());e.onAction({kind:ev.kind,...ev.payload});}
 assert.equal(e.plugin.score(e.events,f.task).valid,true);assert.equal(e.plugin.score(e.events,f.task).orders[0].served,true);e.m.dispose();e.cleanup();assert.equal(e.counts.listeners,0);
 const a=mount('tra_da',f.task),reply=plan.find(s=>s.op==='reply');
 for(const ev of f.events.filter(ev=>ev.atMs<reply.targetAtMs)){a.setTime(ev.atMs);a.m.update(ev.atMs);a.onAction({kind:ev.kind,...ev.payload});}
 a.setTime(reply.targetAtMs);a.m.update(reply.targetAtMs);assert.equal(a.root.querySelector('.food-hint').textContent,reply.text.vi.slice(0,40));
 a.m.dispose();a.cleanup();assert.equal(a.counts.listeners,0);
});
