import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadTables,replayLog} from './harness.mjs';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {createBanhDaCuaPlugin} from '../../js/shared/v2/jobs/food/banh_da_cua.js';
import {createBanhMiQuePlugin} from '../../js/shared/v2/jobs/food/banh_mi_que.js';
import {mountBanhDaCua} from '../../js/jobs4/food/banh_da_cua.js';
import {mountBanhMiQue} from '../../js/jobs4/food/banh_mi_que.js';
const tables=loadTables(undefined,['economy','ranks','jobs','shops','foods','recipes']);
const tuning=JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs_food.json',import.meta.url))),soFood=JSON.parse(fs.readFileSync(new URL('../../content/v2/so/am_thuc.json',import.meta.url)));
const catalog=createFoodCatalog({...tables,details:tuning,soFood});
class Target{
  listeners=new Map();dataset={};tabIndex=-1;focused=false;
  addEventListener(k,f){if(!this.listeners.has(k))this.listeners.set(k,new Set());this.listeners.get(k).add(f);}
  removeEventListener(k,f){this.listeners.get(k)?.delete(f);}
  dispatch(k,extra={}){const e={type:k,preventDefault(){this.prevented=true;},...extra};for(const f of [...this.listeners.get(k)||[]])f(e);return e;}
  focus(){this.focused=true;}contains(x){return x===this;}get count(){return [...this.listeners.values()].reduce((n,s)=>n+s.size,0);}
}
function setup(p,mount,options={}){
  const root=new Target(),win=new Target();win.matchMedia=()=>({matches:!!options.reducedMotion});root.ownerDocument={defaultView:win,activeElement:root};Object.assign(root.dataset,options);
  let now=0,dead=0;const events=[],models=[],handles=new Set(),removed=[];const presentation={setState:m=>models.push(m),setOrders(){},setStation(){},update(){},addServing(){const h={id:handles.size};handles.add(h);return h;},removeServing:h=>{handles.delete(h);removed.push(h);},dispose:()=>dead++};
  const task=p.makeTask('mount-clock','tho',{mode:'lesson'}),original=structuredClone(task),api=mount({root,task,catalog,presentation,clock:{now:()=>now},emit:e=>events.push(e),onExit:()=>win.dispatch('exit')});
  assert.equal(api.ok===false,false,JSON.stringify(api));
  return {root,win,task,events,models,api,original,handles,removed,get dead(){return dead;},set now(v){now=v;api.update(now);},get now(){return now;}};
}
for(const [factory,mount]of [[createBanhDaCuaPlugin,mountBanhDaCua],[createBanhMiQuePlugin,mountBanhMiQue]]){
 test('G4d mount '+factory.name+' keyboard/touch canonical replay, focus and original task',()=>{
   const p=factory({tables,catalog,tuning}),s=setup(p,mount),fixture=JSON.parse(fs.readFileSync(new URL(`./fixtures/g4d_${p.id}.json`,import.meta.url))).cases.perfect;
   // Fixture uses the same lesson seed/rank as the mount. Every log entry is
   // generated through the scoped intent bridge, including physical holds.
   assert.equal(fixture.seed,'mount-clock');
   for(const e of fixture.events){
     s.now=e.atMs;const c=s.task.cues.find(c=>c.id===e.payload.cueId);
     s.root.dispatch('food-action',{detail:{kind:e.kind,cueId:c.id,orderId:c.orderId,stationId:c.stationId,...(e.payload.value===undefined?{}:{value:e.payload.value})}});
   }
   assert.deepEqual(s.events,fixture.events);assert.equal(replayLog(tables,p,s.task,s.events).valid,true);assert.deepEqual(s.task,s.original);
   s.api.dispose();s.api.dispose();assert.equal(s.root.count,0);assert.equal(s.win.count,0);assert.equal(s.handles.size,0);assert.equal(s.dead,1);
 });
 test('G4d mount '+factory.name+' key repeat, blur/cancel, settings and double-dispose release everything',()=>{
   const p=factory({tables,catalog,tuning}),s=setup(p,mount,{leftHanded:'true',tapToHold:'true',reducedMotion:true});
   s.now=s.task.cues[0].targetAtMs;
   const count=s.events.length;s.root.dispatch('keydown',{code:'Space',repeat:true});assert.equal(s.events.length,count);
   s.root.dispatch('keydown',{code:'Space',repeat:false});assert.ok(s.events.length>count);
   s.root.dispatch('keyup',{code:'Space'});s.win.dispatch('blur');s.root.dispatch('food-action',{detail:{kind:'work',value:{phase:'cancel',x:.5,y:.5}}});
   assert.equal(s.models.at(-1).accessibility.leftHanded,true);assert.equal(s.models.at(-1).accessibility.tapToHold,true);assert.equal(s.models.at(-1).accessibility.reducedMotion,true);
   s.api.dispose();s.api.dispose();const after=s.events.length;s.root.dispatch('keydown',{code:'Space'});s.api.update(s.now+1000);assert.equal(s.events.length,after);assert.equal(s.root.count+s.win.count,0);assert.equal(s.dead,1);
 });
}
test('G4d pour tap-to-hold toggles, cancel preserves physical release and keyboard shares pointer model',()=>{
 const p=createBanhDaCuaPlugin({tables,catalog,tuning}),s=setup(p,mountBanhDaCua,{tapToHold:'true'});
 const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/g4d_banh_da_cua.json',import.meta.url))).cases.perfect;
 const start=fixture.events.findIndex(e=>e.kind==='pour_start');
 for(const e of fixture.events.slice(0,start)){s.now=e.atMs;s.root.dispatch('food-action',{detail:{kind:e.kind,...e.payload}});}
 const e=fixture.events[start];s.now=e.atMs;s.root.dispatch('keydown',{code:'Space'});assert.equal(s.events.at(-1).kind,'pour_start');
 s.root.dispatch('keyup',{code:'Space'});assert.equal(s.events.at(-1).kind,'pour_start');
 s.now=e.atMs+taskHold(s.task);s.root.dispatch('keydown',{code:'Space'});assert.equal(s.events.at(-1).kind,'pour_release');
 s.api.dispose();
 function taskHold(t){return t.params.actions[e.payload.cueId].holdMs;}
});

test('G4d real work intents share keyboard/touch mechanics through a whole recipe',()=>{
 for(const [factory,mount]of [[createBanhDaCuaPlugin,mountBanhDaCua],[createBanhMiQuePlugin,mountBanhMiQue]])for(const touch of [false,true]){
  const p=factory({tables,catalog,tuning}),s=setup(p,mount),fixture=JSON.parse(fs.readFileSync(new URL(`./fixtures/g4d_${p.id}.json`,import.meta.url))).cases.perfect;
  for(const e of fixture.events){
   const a=s.task.params.actions[e.payload.cueId],value=e.payload.value;
   if(touch){
    s.now=e.atMs;const i=s.models.at(-1),work=v=>s.root.dispatch('food-action',{detail:{kind:'work',cueId:i.cueId,orderId:i.orderId,stationId:i.stationId,value:v}});
    if(['circle','stroke'].includes(a.input))work({...value,phase:value.phase==='sample'?'move':value.phase});
    else if(a.input==='hold')work({phase:e.kind==='pour_start'?'start':'end',x:.5,y:.5});
    else if(p.id==='banh_mi_que'&&['flip','move'].includes(a.kind)){
     s.now=e.atMs-120;work({phase:'start',x:.5,y:.5});s.now=e.atMs;work({phase:'end',x:a.kind==='move'?(a.value+.5)/8:.5,y:.5});
    }else{const x=p.id==='banh_mi_que'&&a.kind==='place'?(a.value+.5)/8:.5;work({phase:'start',x,y:.5});work({phase:'end',x,y:.5});}
   }else{
    if(['circle','stroke'].includes(a.input)&&value.phase==='end'){
     s.now=e.atMs-120;s.root.dispatch('keydown',{code:a.input==='circle'?'ArrowRight':'End'});s.now=e.atMs;s.root.dispatch('keyup',{code:'Enter'});
    }else{
     s.now=e.atMs;
     if(a.input==='circle')s.root.dispatch('keydown',{code:value.phase==='start'?'Enter':'ArrowRight'});
     else if(a.input==='stroke')s.root.dispatch('keydown',{code:'Enter'});
     else if(a.input==='hold')s.root.dispatch(e.kind==='pour_start'?'keydown':'keyup',{code:'Enter'});
     else{s.root.dispatch('keydown',{code:'Enter'});s.root.dispatch('keyup',{code:'Enter'});}
    }
   }
  }
  const score=replayLog(tables,p,s.task,s.events);assert.equal(score.valid,true,JSON.stringify({job:p.id,touch,score,events:s.events}));assert.ok(score.quality>=1.22,JSON.stringify(score));assert.equal(p.score(s.events,s.task).orders[0].completeRecipe,true);s.api.dispose();
 }
});

test('G4d cancel and blur stop a physical pour and listeners with tap-to-hold both ways',()=>{
 for(const method of ['blur','pointercancel','focusout'])for(const tapToHold of ['false','true']){
  const p=createBanhDaCuaPlugin({tables,catalog,tuning}),s=setup(p,mountBanhDaCua,{tapToHold});
  const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/g4d_banh_da_cua.json',import.meta.url))).cases.perfect;
  for(const e of fixture.events){s.now=e.atMs;s.root.dispatch('food-action',{detail:{kind:e.kind,...e.payload}});if(e.kind==='pour_start')break;}
  s.now=s.now+120;if(method==='blur')s.win.dispatch('blur');else s.root.dispatch(method,{relatedTarget:null});assert.equal(s.events.at(-1).kind,'pour_cancel');
  s.api.dispose();s.api.dispose();assert.equal(s.root.count+s.win.count,0);
 }
});

test('G4d mount cannot emit before the visible cue reaction floor or trust forged touch timestamps',()=>{
 const p=createBanhDaCuaPlugin({tables,catalog,tuning}),s=setup(p,mountBanhDaCua),c=s.task.cues[0];
 s.now=c.visibleAtMs+119;s.root.dispatch('food-action',{detail:{kind:c.kind,cueId:c.id,orderId:c.orderId,stationId:c.stationId,atMs:100000,reactionMs:600}});assert.equal(s.events.length,0);
 s.now=c.targetAtMs;s.root.dispatch('food-action',{detail:{kind:c.kind,cueId:c.id,orderId:c.orderId,stationId:c.stationId,atMs:0,reactionMs:0}});assert.equal(s.events[0].atMs,c.targetAtMs);assert.equal(s.events[0].reactionMs,c.targetAtMs-c.visibleAtMs);s.api.dispose();
});

test('G4d an omitted rhythm cue stays a miss while later visible work remains playable',()=>{
 const p=createBanhDaCuaPlugin({tables,catalog,tuning}),s=setup(p,mountBanhDaCua),pounds=s.task.cues.filter(c=>c.kind==='pound');
 s.now=pounds[1].targetAtMs;s.root.dispatch('keydown',{code:'Space'});
 assert.equal(s.events[0].payload.cueId,pounds[1].id);
 assert.equal(p.score(s.events,s.task).beats.find(b=>b.cueId===pounds[0].id).grade,'miss');
 s.api.dispose();
});

test('G4d a visibly burned stick can be discarded and restarted through ordinary work controls',()=>{
 const p=createBanhMiQuePlugin({tables,catalog,tuning}),s=setup(p,mountBanhMiQue),fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/g4d_banh_mi_que.json',import.meta.url))).cases.perfect;
 for(const e of fixture.events.filter(e=>['place','move'].includes(e.kind))){s.now=e.atMs;s.root.dispatch('food-action',{detail:{kind:e.kind,...e.payload}});}
 s.now=s.task.params.minDurationS*1000+1200;
 const work=phase=>s.root.dispatch('food-action',{detail:{kind:'work',value:{phase,x:.5,y:.5}}});
 const before=s.events.length;work('start');s.now=s.now+s.task.params.minReactionMs;work('end');assert.equal(s.events.length,before+1);assert.equal(s.events.at(-1).kind,'discard');
 s.now=s.now+s.task.params.minReactionMs;work('start');s.now=s.now+s.task.params.minReactionMs;work('end');assert.equal(s.events.at(-1).kind,'place');
 assert.equal(p.score(s.events,s.task).state.sticks[0].attempts,2);
 assert.equal(p.score(s.events,s.task).orders.length,s.task.orders.length);s.api.dispose();
});
