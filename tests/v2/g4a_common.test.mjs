import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {loadTables} from './harness.mjs';
import {definePlugin,scoreLog} from '../../js/shared/v2/jobs_api.js';
import * as api from '../../js/shared/v2/jobs/food/common.js';
import * as catalog from '../../js/shared/v2/jobs/food/catalog.js';
import * as recipes from '../../js/shared/v2/jobs/food/recipes.js';
const economy=loadTables().economy;
const tuning=JSON.parse(readFileSync(new URL('../../content/v2/jobs_food.json',import.meta.url),'utf8'));
const cue=(i=0)=>({id:`c${i}`,orderId:'o',stationId:'s',kind:'tap',visibleAtMs:1000+i*1000,targetAtMs:1600+i*1000,tol:{perfect:70,good:150}});
const task=(n=3)=>({durationS:480,orders:[{id:'o',foodId:'banh_cuon',stationIds:['s'],steps:[]}],cues:Array.from({length:n},(_,i)=>cue(i)),params:{}});
const events=(n=3)=>Array.from({length:n},(_,i)=>({atMs:1600+i*1001,reactionMs:600+i,kind:'tap',payload:{cueId:`c${i}`,orderId:'o',stationId:'s'}}));
const check=(e,t=task())=>api.checkFoodEvents(e,t);

test('G4a PRNG repeats finite integer and G2 text seeds with pinned UTF-8 FNV-1a → LCG state',()=>{
 assert.equal(api.FOOD_API_VERSION,1);
 for(const seed of [0,1,-2147483648,4294967295,'g2:seed:α','g2:seed:β']){
  const a=api.foodRandom(seed),b=api.foodRandom(seed);assert.ok(Object.isFrozen(a));
  const x=Array.from({length:20},()=>a());assert.deepEqual(x,Array.from({length:20},()=>b()));assert.ok(x.every(v=>v>=0&&v<1));
 }
 assert.equal(api.foodRandom(1)(),1015568748/4294967296);
 assert.equal(api.foodRandom('hello')(),(Math.imul(0x4f9f2cab,1664525)+1013904223>>>0)/4294967296);
 const unicode=api.foodRandom('g2:seed:α');assert.deepEqual(Array.from({length:4},()=>unicode()*4294967296),[1835207713,1887745804,3024553723,1599426590]);
 assert.notEqual(api.foodRandom('a')(),api.foodRandom('b')());
 for(const seed of ['',null,{},NaN,Infinity,1.25])assert.equal(api.foodRandom(seed).ok,false);
});

test('G4a cues separate visible stimulus from accuracy target and share timing/grade helpers',()=>{
 const input=cue(),c=api.makeCue(input);assert.ok(Object.isFrozen(c));assert.ok(Object.isFrozen(c.tol));assert.equal(Object.isFrozen(input),false);
 assert.deepEqual(api.foodTiming(1670,c),{reactionMs:670,accuracyMs:70});
 assert.equal(api.foodTiming(999,c).ok,false);
 assert.equal(api.foodGrade(70,c.tol),'perfect');assert.equal(api.foodGrade(-150,c.tol),'good');assert.equal(api.foodGrade(151,c.tol),'miss');
 const ratio={perfect:{type:'range',min:.75,max:.85},good:{type:'range',min:.65,max:.92}};
 assert.equal(api.foodGrade(.8,ratio),'perfect');assert.equal(api.foodGrade(.9,ratio),'good');assert.equal(api.foodGrade(.99,ratio),'miss');
 const state={perfect:{type:'enum',values:['done']},good:{type:'enum',values:['almost','early_over']}};
 assert.equal(api.foodGrade('done',state),'perfect');assert.equal(api.foodGrade('almost',state),'good');assert.equal(api.foodGrade('burnt',state),'miss');
 const typed=api.makeCue({...input,tol:ratio});assert.ok(Object.isFrozen(typed.tol.perfect));
 for(const job of Object.values(tuning.jobs))for(const beat of job.beats)if(beat.tol!==null)assert.equal(api.makeCue({...input,kind:beat.id,tol:beat.tol}).id,input.id,`${job.id}.${beat.id}`);
 for(const bad of [{...input,targetAtMs:999},{...input,visibleAtMs:NaN},{...input,tol:{perfect:151,good:150}},{...input,money:5},{...input,id:''}])assert.equal(api.makeCue(bad).ok,false);
});

test('G4a exact nested envelopes reject unknown keys, nonfinite values and nonmonotonic timing',()=>{
 assert.deepEqual(check(events()),{ok:true});assert.ok(Object.isFrozen(check(events())));
 for(const job of Object.values(tuning.jobs)){const t=task();t.params.eventLimits=job.eventLimits;assert.equal(check(events(),t).ok,true,job.id);}
 const mutations=[e=>{e[0].cueId='c0';},e=>{e[0].money=1;},e=>{e[0].payload.extra=1;},e=>{delete e[0].payload;},
  e=>{e[0].atMs=NaN;},e=>{e[0].reactionMs=Infinity;},e=>{e[0].atMs=-1;},e=>{e[0].atMs=480001;},
  e=>{e[1].atMs=e[0].atMs;},e=>e.reverse(),e=>{e[0].reactionMs=599;},
  e=>{e[0].payload.stationId='wrong';},e=>{e[0].payload.orderId='wrong';},e=>{e[0].payload.cueId='missing';},e=>{e[0].kind='unknown';},
  e=>{e[0].payload.value={nested:[NaN]};},e=>{e[0].payload.value='arbitrary text';}];
 for(const mutate of mutations){const e=events();mutate(e);assert.equal(check(e).ok,false,mutate.toString());}
 const t=task();t.params.eventSchemas={tap:{value:{type:'object',fields:{point:{type:'array',minLength:2,maxLength:2,items:{type:'number',min:0,max:1}}}}}};
 const e=events();for(const a of e)a.payload.value={point:[.2,.8]};assert.equal(check(e,t).ok,true);
 for(const value of [{point:[.2,Infinity]},{point:[-.1,.5]},{point:[.2,.5],money:1},{point:[.2]},{point:['.2',.5]}]){const bad=structuredClone(e);bad[0].payload.value=value;assert.equal(check(bad,t).ok,false);}
 const flat=events().map(e=>({...e,...e.payload}));assert.equal(check(flat).ok,false);
 const cyclic=events();cyclic[0].payload.value=cyclic[0];assert.equal(check(cyclic).ok,false);
 assert.equal(check([],null).ok,false);
 const badTask=task();badTask.cues[0].orderId='absent';assert.equal(check(events(),badTask).ok,false);
 const duplicate=task();duplicate.cues.push(cue(0));assert.equal(check(events(),duplicate).ok,false);
 const badSchema=task();badSchema.params.eventSchemas={tap:{value:{type:'number',min:NaN,max:1}}};assert.equal(check(events(),badSchema).ok,false);
 const forbidden=task();forbidden.params.eventSchemas={tap:{value:{type:'object',fields:{money:{type:'number',min:0,max:1}}}}};
 const money=events();for(const e of money)e.payload.value={money:.5};assert.equal(check(money,forbidden).ok,false);
});

test('G4a UTF-8 event and whole G2 request limits both apply, including stricter injected caps',()=>{
 const t=task(2001);assert.equal(check(events(2001),t).ok,false);
 const playable=events(1600).map((e,i)=>({...e,atMs:1600+i*200,reactionMs:600+i*200,payload:{...e.payload,cueId:`c${i}`}}));
 const hard=task(1600);hard.cues=hard.cues.map((c,i)=>({...c,visibleAtMs:1000,targetAtMs:1600+i*200}));
 assert.equal(check(playable,hard).ok,true);
 // Every event is under 256 bytes, but their combined request exceeds 256 KiB.
 const many=structuredClone(playable);hard.params.eventSchemas={tap:{value:{type:'enum',values:['x'.repeat(70)]}}};
 for(const e of many)e.payload.value='x'.repeat(70);
 assert.ok(many.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));assert.ok(Buffer.byteLength(JSON.stringify({taskId:'t',reqId:'r',events:many}))>256*1024);
 assert.equal(check(many,hard).ok,false);
 const tiny=task();tiny.params.eventLimits={maxEvents:2};assert.equal(check(events(),tiny).ok,false);
 tiny.params.eventLimits={maxEventBytes:20};assert.equal(check(events(),tiny).ok,false);
 tiny.params.eventLimits={bodyLimit:100};assert.equal(check(events(),tiny).ok,false);
 const identifiers=task();identifiers.params.requestIds={taskId:'t'.repeat(161),reqId:'r'};assert.equal(check(events(),identifiers).ok,false);
 const unicode=task();unicode.params.eventSchemas={tap:{value:{type:'enum',values:['ế'.repeat(60)]}}};
 const u=events();u[0].payload.value='ế'.repeat(60);assert.equal(check(u,unicode).ok,false);
});

test('G4a shared quality has perfect/average/sloppy bands, floor denominators and G0 clamp',()=>{
 const q=(grade,served,onTime)=>api.foodQuality({beats:[{grade,weight:1}],orders:[{served,onTime}]},economy);
 assert.ok(q('perfect',true,true)>=1.22);
 const average=api.foodQuality({beats:[{grade:'good',weight:1}],orders:Array.from({length:9},(_,i)=>({served:true,onTime:i<4}))},economy);
 assert.ok(average>=.97&&average<=1.03);
 assert.ok(q('miss',false,false)>=.8&&q('miss',false,false)<=.83);
 assert.equal(api.foodQuality({beats:[],orders:[]},economy),economy.quality.min);
 assert.equal(api.foodQuality({beats:[{grade:'perfect',weight:0}],orders:[]},economy),economy.quality.min);
 assert.equal(api.foodQuality({beats:[{grade:'perfect',weight:1}],orders:[{served:false,onTime:true}]},economy),api.foodQuality({beats:[{grade:'perfect',weight:1}],orders:[{served:false,onTime:false}]},economy));
 assert.equal(api.foodQuality({beats:[{grade:'perfect',weight:1}],orders:[{served:true,onTime:true}]},{quality:{min:.9,max:1.1}}),1.1);
 for(const bad of [{beats:[{grade:'fake',weight:1}],orders:[]},{beats:[{grade:'good',weight:NaN}],orders:[]}])assert.equal(api.foodQuality(bad,economy),economy.quality.min);
});

test('G4a task quality accounts for every issued cue/order; omission cannot improve a replay',()=>{
 const t=task(),beats=t.cues.map(c=>({cueId:c.id,grade:'good'})),orders=[{orderId:'o',served:true,onTime:true}];
 const full=api.foodTaskQuality({task:t,beats,orders},economy);assert.equal(full.beats.length,3);assert.equal(full.orders.length,1);
 for(let omitted=1;omitted<=3;omitted++){
  const r=api.foodTaskQuality({task:t,beats:beats.slice(omitted),orders:[]},economy);assert.ok(r.quality<=full.quality);
  assert.equal(r.beats.length,3);assert.equal(r.orders.length,1);assert.equal(r.beats.filter(b=>b.grade==='miss').length,omitted);assert.equal(r.orders[0].served,false);
 }
 assert.equal(api.foodTaskQuality({task:t,beats:[...beats,beats[0]],orders},economy).ok,false);
 assert.equal(api.foodTaskQuality({task:t,beats:[{cueId:'absent',grade:'perfect'}],orders},economy).ok,false);
 assert.equal(api.foodTaskQuality({task:t,beats,orders:[...orders,orders[0]]},economy).ok,false);
});

test('G4a the three pairs can use identical helpers while G0 alone enforces reaction, jitter and duration',()=>{
 const tables=loadTables(),t=task(4),good=events(4).map((e,i)=>({...e,atMs:1600+i*1000+(i>=2?20:0),reactionMs:600+(i>=2?20:0)}));
 for(const id of ['phu_bep','banh_da_cua','nem_cua_be']){
  const plugin=definePlugin({id,group:'food',roles:['probe'],makeTask:()=>t,minDurationS:()=>1,score:(e,task)=>({valid:check(e,task).ok===true,quality:api.foodTaskQuality({task,beats:e.map(x=>({cueId:x.payload.cueId,grade:api.foodGrade(api.foodTiming(x.atMs,task.cues.find(c=>c.id===x.payload.cueId)).accuracyMs,task.cues[0].tol)})),orders:[{orderId:'o',served:true,onTime:true}]},economy).quality,flags:[]})});
  assert.equal(scoreLog(tables.jobs,plugin,good,t).valid,true);
  const fast=structuredClone(good);fast[0].atMs=1119;fast[0].reactionMs=119;assert.equal(check(fast,t).ok,true);
  assert.ok(scoreLog(tables.jobs,plugin,fast,t).flags.includes('reaction'));
  const uniform=good.map((e,i)=>({...e,atMs:1600+i*1000,reactionMs:600}));assert.equal(check(uniform,t).ok,true);
  assert.ok(scoreLog(tables.jobs,plugin,uniform,t).flags.includes('zero_jitter'));
  assert.ok(scoreLog(tables.jobs,{...plugin,minDurationS:()=>10},good,t).flags.includes('too_short'));
 }
});

test('G4a shared exports/results are frozen and all new rule paths, including comments, remain pure',()=>{
 for(const module of [api,catalog,recipes])for(const value of Object.values(module))if(value&&(typeof value==='function'||typeof value==='object'))assert.ok(Object.isFrozen(value));
 const dir=new URL('../../js/shared/v2/jobs/food/',import.meta.url);
 for(const name of readdirSync(dir)){
  if(!name.endsWith('.js'))continue;const source=readFileSync(new URL(name,dir),'utf8');
  assert.doesNotMatch(source,/\b(?:document|window|fetch|localStorage)\b|node:|Date\.now|Math\.random/);
  assert.doesNotMatch(source,/\b(?:350000|1500000|50000000|2000000000|60000|40000|25000|120000|180000)\b/);
 }
});
