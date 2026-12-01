import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadTables,runTask,replayLog} from './harness.mjs';
import {scoreLog} from '../../js/shared/v2/jobs_api.js';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {createPhuBepPlugin} from '../../js/shared/v2/jobs/food/phu_bep.js';
import {createTraDaPlugin} from '../../js/shared/v2/jobs/food/tra_da.js';

const read=p=>JSON.parse(readFileSync(new URL('../../'+p,import.meta.url),'utf8'));
const tables=loadTables(undefined,['economy','jobs','foods','recipes','shops']);
const details=read('content/v2/jobs_food.json');
const catalog=createFoodCatalog({...tables,details,soFood:read('content/v2/so/am_thuc.json')});
const setup=()=>({tables,catalog,tuning:{...structuredClone(details),talk:read('content/v2/jobs_food_talk.json')}});
const factories={phu_bep:createPhuBepPlugin,tra_da:createTraDaPlugin};
const ranks=['hoc_viec','tho','tho_ca','chu'];
const event=(s,kind,atMs,value)=>({atMs,reactionMs:atMs-s.visibleAtMs,kind,payload:{cueId:s.cueId,orderId:s.orderId,stationId:s.stationId,...(value===undefined?{}:{value})}});
// Construct a physical performance from the stored instructions, without
// regenerating a task or supplying quality, reaction claims or completion flags.
function solution(task){
 const out=[],add=(s,k,t,v)=>out.push(event(s,k,t,v));
 for(const s of task.params.plan){
  if(s.op==='scrub'||s.op==='prepare'){
   add(s,'hold',s.startAtMs);
   for(let i=0;i<task.params.zones;i++)add(s,'stroke',s.startAtMs+(i+1)*(s.targetAtMs-s.startAtMs)/(task.params.zones+1),i);
   add(s,'release',s.targetAtMs);
  }else if(s.op==='cook'){
   add(s,'heat',s.startAtMs,task.params.heatLevels[1]);
   add(s,s.turn,s.startAtMs+(s.targetAtMs-s.startAtMs)/2);
   add(s,'lift',s.targetAtMs);
  }else if((s.op==='pour'||s.op==='brew')){
   add(s,'hold',s.startAtMs);add(s,'release',s.targetAtMs);
  }else if(s.op==='ice'){
   for(let i=0;i<s.count;i++)add(s,'ice',s.targetAtMs-(s.count-i)*task.params.leadMs/2);
   add(s,'ice_done',s.targetAtMs);
  }else add(s,s.op,s.targetAtMs,s.value);
 }
 out.sort((a,b)=>a.atMs-b.atMs);
 for(let i=1;i<out.length;i++)if(out[i].atMs<=out[i-1].atMs){out[i].atMs=out[i-1].atMs+1;const c=task.cues.find(c=>c.id===out[i].payload.cueId);out[i].reactionMs=out[i].atMs-c.visibleAtMs;}
 return out;
}
const plugin=id=>factories[id](setup());
const pass=(p,t,e)=>{const r=scoreLog(tables.jobs,p,e,t);assert.equal(r.valid,true,JSON.stringify(r));return r;};

for(const id of Object.keys(factories)){
 test(`G4c ${id}: deterministic ranks, integer/text seeds, roles and modes; frozen and input unchanged`,()=>{
  const input=setup(),before=structuredClone(input),p=factories[id](input);
  assert.equal(p.id,id);assert.ok(Object.isFrozen(p));assert.ok(Object.isFrozen(factories[id]));
  for(const seed of [0,42,-7,'G2:ca-1','G2:ca-2'])for(const rank of ranks){
   for(const mode of ['shift','lesson',...(rank==='chu'?['counter']:[])]){
    const t=p.makeTask(seed,rank,{mode});assert.equal(t.jobId,id,JSON.stringify(t));
    assert.deepEqual(t,p.makeTask(seed,rank,{mode}));assert.ok(Object.isFrozen(t.params.plan));
    assert.equal(p.minDurationS(t),mode==='lesson'?100:t.durationS-20);
    assert.equal(t.durationS,mode==='lesson'?120:[240,320,400,480][ranks.indexOf(rank)]);
    const e=solution(t);assert.ok(e.at(-1).atMs>=p.minDurationS(t)*1000);pass(p,t,e);
    if(mode==='lesson'){assert.equal(t.role,null);assert.equal(t.orders.length,1);assert.equal(p.score(e,t).orders[0].completeRecipe,true);assert.equal(t.params.lesson.money,0);assert.equal(t.params.lesson.xp,0);}
   }
   for(const role of p.roles){
    const t=p.makeTask(seed,rank,{role});
    if(id==='phu_bep'&&rank==='hoc_viec'&&role!=='phu_bep'){assert.equal(t.ok,false);continue;}
    assert.equal(t.role,role,JSON.stringify(t));pass(p,t,solution(t));
    assert.ok(p.score(solution(t),t).orders.every(o=>!o.completeRecipe));
   }
  }
  assert.notDeepEqual(p.makeTask('G2:ca-1','tho'),p.makeTask('G2:ca-2','tho'));const forced=p.makeTask(1,'hoc_viec',{mode:'lesson',role:p.roles[0]});assert.equal(forced.role,null);assert.equal(p.score(solution(forced),forced).orders[0].completeRecipe,true);
  for(const ctx of [{mode:'other'},{role:'alien'},{foodIds:['ca_phe']},{mode:'counter'},{gameHour:25},{coOrder:'yes'}])assert.equal(p.makeTask(1,'hoc_viec',ctx).ok,false,JSON.stringify(ctx));
  for(const seed of [null,{},'',1.5,Infinity])assert.equal(p.makeTask(seed,'tho').ok,false);
  assert.equal(p.makeTask(1,'novice').ok,false);assert.deepEqual(input,before);assert.equal(Object.isFrozen(input.tuning),false);
 });
 test(`G4c ${id}: stored tuning, advance cues, bounded hardest solution, replay denominator`,()=>{
  const input=setup(),j=input.tuning.jobs[id];j.cueLeadMs=900;j.beats[0].tol.perfect=id==='phu_bep'?35:{type:'range',min:.78,max:.82};
  const p=factories[id](input),t=p.makeTask('hardest','chu',{mode:'counter',gameHour:12,weather:'heat'}),e=solution(t);
  assert.equal(t.params.leadMs,900);assert.ok(t.cues.every(c=>c.targetAtMs-c.visibleAtMs>=900));
  assert.ok(e.length<=2000);assert.ok(e.every(v=>Buffer.byteLength(JSON.stringify(v))<=256));
  assert.ok(Buffer.byteLength(JSON.stringify({taskId:'x'.repeat(160),reqId:'x'.repeat(160),events:e}))<=262144);
  pass(p,t,e);const before=structuredClone({t,e});assert.deepEqual(replayLog(tables,p,t,e),replayLog(tables,p,t,e));assert.deepEqual({t,e},before);
  const full=p.score(e,t),omit=e.filter(v=>v.payload.orderId!==t.orders[0].id),less=p.score(omit,t);
  assert.ok(less.quality<=full.quality);assert.equal(less.orders.length,t.orders.length);assert.equal(less.orders[0].served,false);for(const o of less.orders.slice(1))assert.equal(o.quality,full.orders.find(x=>x.orderId===o.orderId).quality);
  const bad=structuredClone(t);bad.cues[0].targetAtMs++;assert.equal(p.score(e,bad).valid,false);
 });
 test(`G4c ${id}: exact envelope, physical causality and G0 anti-bot remain enforced`,()=>{
  const p=plugin(id),t=p.makeTask(18,'tho_ca'),e=solution(t);pass(p,t,e);
  const mutate=[a=>{a[0].cueId=a[0].payload.cueId;},a=>{a[0].payload.extra=1;},a=>{a[0].payload.stationId='alien';},a=>{a[0].payload.orderId='o999';},a=>{a[0].reactionMs++;},a=>{a[1].atMs=a[0].atMs;},a=>{a.at(-1).atMs=t.durationS*1000+1;},a=>{a[0].kind='heartbeat';},a=>{a[0].payload.value='x'.repeat(300);},a=>{a.push({...a.at(-1),atMs:a.at(-1).atMs+1,reactionMs:a.at(-1).reactionMs+1});},a=>{a.at(-1).atMs=t.durationS*1000;a.at(-1).reactionMs=a.at(-1).atMs-t.cues.find(c=>c.id===a.at(-1).payload.cueId).visibleAtMs;}];
  for(const m of mutate){const a=structuredClone(e);m(a);assert.equal(scoreLog(tables.jobs,p,a,t).valid,false,JSON.stringify(a[0]));}
  const a=structuredClone(e),c=t.cues.find(c=>c.id===a[0].payload.cueId);a[0].atMs=c.visibleAtMs+119;a[0].reactionMs=119;assert.equal(scoreLog(tables.jobs,p,a,t).valid,false);
  const nohold=e.filter(v=>v.kind!=='hold'&&v.kind!=='heat');assert.equal(p.score(nohold,t).valid,false);
  const bot=e.map((v,i)=>({...v,atMs:1000+i*500,reactionMs:600}));assert.equal(scoreLog(tables.jobs,p,bot,t).valid,false);
  assert.equal(p.score(Array(2001).fill(e[0]),t).valid,false);
 });
 test(`G4c ${id}: committed perfect/average/sloppy/bot through harness and unchanged replay`,()=>{
  const fixtures=read(`tests/v2/fixtures/g4c_${id}.json`),p=plugin(id);
  for(const f of fixtures.cases){
   const initial=structuredClone(f),r=runTask(tables,p,{seed:f.task.seed,rank:f.task.rank,ctx:f.ctx,makeEvents:()=>structuredClone(f.events)});
   assert.deepEqual(r.task,f.task);assert.deepEqual(r.score,replayLog(tables,p,f.task,f.events));assert.deepEqual(f,initial);
   if(f.name==='bot'){assert.equal(r.score.valid,false);continue;}
   assert.equal(r.score.valid,true,JSON.stringify(r.score));const [lo,hi]=f.name==='perfect'?[1.22,1.25]:f.name==='average'?[.97,1.03]:[.8,.83];assert.ok(r.score.quality>=lo&&r.score.quality<=hi,`${f.name}: ${r.score.quality}`);
  }
 });
}

test('G4c kitchen: all 23 full recipes retain ingredient order and authored station paths',()=>{
 const p=plugin('phu_bep'),foods=catalog.foods.filter(f=>f.jobId==='phu_bep');assert.equal(foods.length,23);
 for(const f of foods){const t=p.makeTask(f.slot,'hoc_viec',{mode:'lesson',foodIds:[f.id]}),e=solution(t);pass(p,t,e);const s=p.score(e,t);assert.equal(s.orders[0].completeRecipe,true,f.id);
  for(const station of f.stationIds)assert.ok(t.orders[0].stationIds.includes(station),f.id+'/'+station);
  assert.deepEqual(t.params.plan.filter(s=>['ingredient','plate'].includes(s.op)).map(s=>s.op==='plate'?s.value.ingredientId:s.value),f.recipe.ingredients);
  const changed=structuredClone(e),plates=changed.filter(e=>e.kind==='plate');if(plates.length>1){[plates[0].payload.value,plates[1].payload.value]=[plates[1].payload.value,plates[0].payload.value];assert.equal(p.score(changed,t).valid,false);}
 }
});
test('G4c kitchen: two simultaneous hobs, two NPC chips and genuine partial roles',()=>{
 const p=plugin('phu_bep'),t=p.makeTask('two-hobs','tho_ca',{foodIds:['bun_ca_cay'],gameHour:12}),e=solution(t),cooks=t.params.plan.filter(s=>s.op==='cook');
 assert.equal(t.params.burners,2);assert.equal(t.params.npcHelpers,2);assert.ok(cooks[1].startAtMs<cooks[0].targetAtMs);pass(p,t,e);
 const prep=t.params.plan.find(s=>s.op==='scrub'),order=t.orders.find(o=>o.id===prep.orderId),a=e.filter(v=>v.payload.orderId!==order.id||!['rua','nhat_rau','so_che'].includes(v.payload.stationId));a.push(event(prep,'assign',prep.startAtMs,1));a.sort((a,b)=>a.atMs-b.atMs);
 const score=p.score(a,t);assert.equal(score.valid,true,JSON.stringify(score));assert.equal(score.orders.find(o=>o.orderId===order.id).completeRecipe,false);assert.ok(score.quality<p.score(e,t).quality);
 const lesson=p.makeTask(1,'tho_ca',{mode:'lesson',foodIds:['bun_ca_cay']}),fragment=p.makeTask(1,'tho_ca',{role:'phu_bep',foodIds:['bun_ca_cay']});assert.equal(p.score(solution(fragment),lesson).valid,false);
});
test('G4c tea: spill/retry, reply mismatch, four tickets, bounded bilingual copy and no payment side effect',()=>{
 const input=setup(),p=createTraDaPlugin(input),t=p.makeTask(53,'tho_ca'),e=solution(t);assert.equal(t.orders.length,4);
 const line=input.tuning.talk;assert.ok(line.lines.length>0&&line.lines.length<=24);const ids=new Set();for(const l of line.lines){assert.ok(!ids.has(l.id));ids.add(l.id);assert.equal(l.replies.length,3);for(const r of [l,...l.replies])for(const text of Object.values(r.text)){assert.equal(text,text.normalize('NFC'));assert.ok([...text].length<=80);}for(const r of l.replies){assert.match(r.newsTag,/^[a-z][a-z0-9_.:-]{0,47}$/);assert.ok(['fitting','neutral','mismatch'].includes(r.fit));}}
 const reply=e.find(v=>v.kind==='reply'),s=t.params.plan.find(s=>s.cueId===reply.payload.cueId),changed=structuredClone(e);changed.find(v=>v.kind==='reply').payload.value=s.replies.find(r=>r.fit==='mismatch').id;
 const full=p.score(e,t),poor=p.score(changed,t);assert.equal(poor.valid,true);assert.ok(poor.quality<full.quality);assert.ok(new Set(poor.orders.map(o=>o.quality)).size>1);
 assert.ok(!JSON.stringify(poor).includes('wallet'));assert.deepEqual(input,setup());
 const pour=t.params.plan.find(s=>s.op==='pour'),spill=e.filter(v=>v.payload.orderId!==pour.orderId||v.atMs<pour.startAtMs);spill.push(event(pour,'hold',pour.startAtMs),event(pour,'release',pour.startAtMs+t.params.pourFullMs));spill.sort((a,b)=>a.atMs-b.atMs);const broken=p.score(spill,t);assert.equal(broken.valid,true);assert.equal(broken.orders[0].served,false);
 const retry=structuredClone(e).filter(v=>v.payload.orderId!==pour.orderId||v.atMs<pour.startAtMs);const delay=t.params.leadMs;retry.push(event(pour,'hold',pour.startAtMs),event(pour,'release',pour.startAtMs+t.params.pourFullMs),event(pour,'retry',pour.startAtMs+t.params.pourFullMs+delay),event(pour,'hold',pour.startAtMs+t.params.pourFullMs+2*delay),event(pour,'release',pour.startAtMs+t.params.pourFullMs+2*delay+(pour.targetAtMs-pour.startAtMs)));
 const shift=t.params.pourFullMs+2*delay;for(const v of e.filter(v=>v.payload.orderId===pour.orderId&&v.atMs>pour.targetAtMs)){const a=structuredClone(v);a.atMs+=shift;a.reactionMs+=shift;retry.push(a);}retry.sort((a,b)=>a.atMs-b.atMs);assert.equal(p.score(retry,t).valid,true,JSON.stringify(p.score(retry,t)));
 const invalid=setup();invalid.tuning.talk.lines[0].replies[0].fit='perfect';assert.equal(createTraDaPlugin(invalid).ok,false);
});

test('G4c kitchen: bad cuts need real recut time; overheated food burns without economic debit',()=>{
 const p=plugin('phu_bep'),t=p.makeTask('burnt','tho_ca',{foodIds:['bun_dau'],gameHour:12}),e=solution(t),cook=t.params.plan.find(s=>s.op==='cook');
 const burnt=e.filter(v=>v.payload.orderId!==cook.orderId||v.atMs<=cook.targetAtMs).map(v=>v.payload.cueId===cook.cueId&&v.kind==='heat'?{...v,payload:{...v.payload,value:t.params.heatLevels.at(-1)}}:v);
 const r=pass(p,t,burnt),scored=p.score(burnt,t);assert.ok(r.quality>=.8);assert.equal(scored.orders.find(o=>o.orderId===cook.orderId).served,false);assert.ok(!JSON.stringify(scored).includes('money'));
 const a=p.makeTask(54,'hoc_viec',{foodIds:['bun_dau']}),events=solution(a),cut=a.params.plan.find(s=>s.op==='cut'),badAt=cut.targetAtMs+cut.tol.good+a.params.leadMs;
 const sample=events.filter(v=>v.payload.orderId!==cut.orderId||v.atMs<cut.targetAtMs);sample.push(event(cut,'cut',badAt));sample.sort((a,b)=>a.atMs-b.atMs);
 const before=p.score(sample,a);assert.equal(before.valid,true);assert.equal(before.orders.find(o=>o.orderId===cut.orderId).served,false);
 sample.push(event(cut,'recut',badAt+1));sample.sort((a,b)=>a.atMs-b.atMs);assert.equal(p.score(sample,a).valid,false);
});

test('G4c G0: periodic timestamps explicitly retain zero_jitter rejection',()=>{
 for(const id of Object.keys(factories)){const p=plugin(id),t=p.makeTask(7,'tho_ca'),e=solution(t).map((v,i)=>({...v,atMs:1000+i*500,reactionMs:600}));assert.ok(scoreLog(tables.jobs,p,e,t).flags.includes('zero_jitter'));}
});

test('G4c kitchen: every food has a constructive peak shift/counter solution and bounded maximum',()=>{
 const p=plugin('phu_bep');let maximum={events:0,body:0};
 for(const food of catalog.foods.filter(f=>f.jobId==='phu_bep'))for(const rank of ranks){
  const contexts=[{foodIds:[food.id],gameHour:12},...(rank==='chu'?[{mode:'counter',foodIds:[food.id],gameHour:12}]:[])];
  for(const ctx of contexts){const t=p.makeTask('all-food-peak',rank,ctx);assert.equal(t.jobId,'phu_bep',food.id+'/'+rank+': '+JSON.stringify(t));const e=solution(t);pass(p,t,e);const body=Buffer.byteLength(JSON.stringify({taskId:'\u0000'.repeat(160),reqId:'\u0000'.repeat(160),events:e}));assert.ok(e.length<=2000&&body<=262144);assert.ok(e.every(v=>Buffer.byteLength(JSON.stringify(v))<=256));maximum={events:Math.max(maximum.events,e.length),body:Math.max(maximum.body,body)};}
 }
 assert.ok(maximum.events>100);console.log('G4c constructive maximum '+JSON.stringify(maximum));
});

test('G4c kitchen: mixed plated orders and two assigned helpers retain separate evidence and grades',()=>{
 const p=plugin('phu_bep'),t=p.makeTask('separate-evidence','tho_ca',{foodIds:['bun_ca_cay'],gameHour:12}),e=solution(t),mixed=structuredClone(e),plate=mixed.find(e=>e.kind==='plate');
 plate.payload.value.slot=plate.payload.value.slot%t.params.slotCount+1;
 const scored=p.score(mixed,t);assert.equal(scored.valid,true);assert.ok(scored.orders.every(o=>o.served));assert.ok(new Set(scored.orders.map(o=>o.quality)).size>1);
 let assigned=structuredClone(e);for(const [i,order] of t.orders.slice(0,2).entries()){
  const pre=t.params.plan.filter(s=>s.orderId===order.id&&['scrub','prepare','ingredient','cut','leaf'].includes(s.op));assigned=assigned.filter(e=>!pre.some(s=>s.cueId===e.payload.cueId));assigned.push(event(pre[0],'assign',pre[0].startAtMs,i+1));
 }
 assigned.sort((a,b)=>a.atMs-b.atMs);pass(p,t,assigned);const a=p.score(assigned,t);assert.ok(a.orders.slice(0,2).every(o=>o.served&&!o.completeRecipe));assert.ok(a.quality<p.score(e,t).quality);
 const lesson=p.makeTask('lesson-evidence','hoc_viec',{mode:'lesson',foodIds:['bun_ca_cay']}),first=lesson.params.plan[0];assert.equal(p.score([event(first,'assign',first.startAtMs,1)],lesson).valid,false);
});

test('G4c kitchen: a burned lesson can restart with actual elapsed work and keeps the miss',()=>{
 const p=plugin('phu_bep'),t=p.makeTask('restart-work','hoc_viec',{mode:'lesson',foodIds:['bun_dau']}),perfect=solution(t),cook=t.params.plan.find(s=>s.op==='cook'),lead=t.params.leadMs;
 const before=perfect.filter(e=>e.atMs<=cook.targetAtMs).map(e=>e.payload.cueId===cook.cueId&&e.kind==='heat'?{...e,payload:{...e.payload,value:t.params.heatLevels.at(-1)}}:e);
 const delay=cook.spanMs+2*lead;before.push(event(cook,'restart',cook.targetAtMs+lead),event(cook,'heat',cook.targetAtMs+2*lead,t.params.heatLevels[1]),event(cook,cook.turn,cook.targetAtMs+2*lead+cook.spanMs/2),event(cook,'lift',cook.targetAtMs+delay));
 for(const e of perfect.filter(e=>e.atMs>cook.targetAtMs))before.push({...e,atMs:e.atMs+delay,reactionMs:e.reactionMs+delay});before.sort((a,b)=>a.atMs-b.atMs);
 const r=pass(p,t,before),detail=p.score(before,t);assert.ok(detail.orders[0].served&&detail.orders[0].completeRecipe);assert.ok(r.quality<p.score(perfect,t).quality);assert.ok(before.at(-1).atMs>perfect.at(-1).atMs);assert.equal(t.params.lesson.money,0);
});
