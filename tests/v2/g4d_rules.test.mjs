import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadTables,runTask,replayLog} from './harness.mjs';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {createBanhDaCuaPlugin,replayBanhDaCua} from '../../js/shared/v2/jobs/food/banh_da_cua.js';
import {createBanhMiQuePlugin,replayBanhMiQue} from '../../js/shared/v2/jobs/food/banh_mi_que.js';

const tables=loadTables(undefined,['economy','ranks','jobs','shops','foods','recipes']);
const tuning=JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs_food.json',import.meta.url)));
const soFood=JSON.parse(fs.readFileSync(new URL('../../content/v2/so/am_thuc.json',import.meta.url)));
const catalog=createFoodCatalog({...tables,details:tuning,soFood});
const plugins=[createBanhDaCuaPlugin({tables,catalog,tuning}),createBanhMiQuePlugin({tables,catalog,tuning})];
const ranks=['hoc_viec','tho','tho_ca','chu'];
const clone=x=>structuredClone(x);
const event=(task,c,kind,atMs,value)=>({atMs,reactionMs:atMs-c.visibleAtMs,kind,payload:{cueId:c.id,orderId:c.orderId,stationId:c.stationId,...(value===undefined?{}:{value})}});

// Constructive player: follows the stored visible plan, uses bounded gestures,
// and supplies measured coordinates/times, never a grade or a claimed target.
function solve(task,style='perfect'){
  const events=[];
  for(const c of task.cues){
    const a=task.params.actions[c.id],delta=style==='sloppy'?task.params.leadMs*3:0;
    const end=c.targetAtMs+delta;
    if(a.input==='circle'){
      const points=style==='sloppy'?[[.5,.5],[.51,.5],[.51,.51],[.5,.51],[.5,.5]]:[[.85,.85],[.15,.85],[.15,.15],[.85,.15],[.85,.85]];
      points.forEach(([x,y],i)=>events.push(event(task,c,'filter',end-a.gestureMs+i*a.gestureMs/4,{phase:i===0?'start':i===4?'end':'sample',x,y})));
    }else if(a.input==='stroke'){
      const start=style==='sloppy'?.3:.02,finish=style==='sloppy'?.5:.98;
      events.push(event(task,c,'pate',end-a.gestureMs,{phase:'start',x:start,y:.5}),event(task,c,'pate',end,{phase:'end',x:finish,y:.5}));
    }else if(a.input==='hold'){
      const hold=style==='sloppy'?a.holdMs*2:a.holdMs;
      events.push(event(task,c,'pour_start',end-hold),event(task,c,'pour_release',end));
    }else events.push(event(task,c,a.kind,end,a.value));
  }
  events.sort((a,b)=>a.atMs-b.atMs);
  return events;
}
const score=(p,t,e)=>replayLog(tables,p,t,e);

test('G4d deterministic integer/text seeds, all supported rank/mode/role combinations and frozen ports',()=>{
  for(const p of plugins){
    assert.equal(p.group,'food');assert.ok(Object.isFrozen(p));assert.ok(Object.isFrozen(p.makeTask));
    for(const seed of [0,17,-1,'g2:ca-sang','g2:ca-chieu'])for(const rank of ranks)for(const mode of ['shift','lesson','counter'])for(const role of [null,...p.roles]){
      const ctx={mode,role,foodIds:[p.id],gameHour:6,weather:'cold'};
      const task=p.makeTask(seed,rank,ctx);
      const supported=(mode!=='counter'||rank==='chu'&&role===null)&&(mode==='lesson'||p.id!=='banh_da_cua'||rank!=='hoc_viec'||role!=='nau');
      if(!supported){assert.equal(task.ok,false,JSON.stringify({rank,mode,role,task}));continue;}
      assert.equal(task.jobId,p.id,JSON.stringify(task));assert.deepEqual(task,p.makeTask(seed,rank,ctx));assert.ok(Object.isFrozen(task.params));
      assert.equal(task.durationS,mode==='lesson'?120:240+80*ranks.indexOf(rank));assert.equal(p.minDurationS(task),task.durationS-20);
      const events=solve(task),result=score(p,task,events);
      assert.equal(result.valid,true,JSON.stringify({job:p.id,rank,mode,role,result}));assert.ok(result.quality>=1.22,JSON.stringify(result));
      assert.ok(events.at(-1).atMs>=p.minDurationS(task)*1000);assert.ok(task.cues.every(c=>c.targetAtMs-c.visibleAtMs>=600));
      if(mode==='lesson'){assert.equal(task.role,null);assert.equal(task.orders.length,1);assert.equal(p.score(events,task).orders[0].completeRecipe,true);assert.equal(task.params.lesson.money,0);assert.equal(task.params.lesson.xp,0);}
    }
    assert.equal(p.makeTask(1,'invalid',{}).ok,false);assert.equal(p.makeTask(1,'tho',{role:'forged'}).ok,false);
    assert.equal(p.makeTask({},'tho',{}).ok,false);assert.equal(p.makeTask(1,'tho',{foodIds:['pho_bo']}).ok,false);
    assert.equal(p.makeTask(1,'tho',{mode:'forged'}).ok,false);
    assert.notDeepEqual(p.makeTask('g2:a','tho',{}),p.makeTask('g2:b','tho',{}));
  }
});

test('G4d tuning is resolved from the whole jobs/defaults object and persists with task',()=>{
  const tuned=clone(tuning);tuned.defaults.minDurationSlackS=18;tuned.jobs.banh_da_cua.ranks.tho.rieuWindowMs=5200;tuned.jobs.banh_da_cua.eventLimits.maxEvents=500;
  const p=createBanhDaCuaPlugin({tables,catalog,tuning:tuned}),task=p.makeTask('editable','tho',{});
  assert.equal(task.params.minDurationS,302);assert.equal(task.params.rieu.windowMs,5200);assert.equal(task.params.eventLimits.maxEvents,500);
  tuned.jobs.banh_da_cua.ranks.tho.rieuWindowMs=1;assert.equal(task.params.rieu.windowMs,5200);
  assert.equal(createBanhMiQuePlugin({tables,catalog,tuning:{}}).ok,false);
});

test('G4d stored task object-key order cannot change replay, minimum duration or target validation',()=>{
  const reorder=x=>Array.isArray(x)?x.map(reorder):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().reverse().map(k=>[k,reorder(x[k])])):x;
  for(const p of plugins){
    const fixture=JSON.parse(fs.readFileSync(new URL(`./fixtures/g4d_${p.id}.json`,import.meta.url))).cases.perfect;
    const task=p.makeTask(fixture.seed,fixture.rank,fixture.ctx),events=clone(fixture.events),original=clone(task),expected=p.score(events,task);
    for(const stored of [JSON.parse(JSON.stringify(task)),reorder(task)]){
      const before=clone(stored);assert.deepEqual(stored,task);
      assert.equal(p.minDurationS(stored),p.minDurationS(task));
      assert.deepEqual(p.score(events,stored),expected);assert.deepEqual(replayLog(tables,p,stored,events),score(p,task,events));
      assert.deepEqual(stored,before);assert.deepEqual(events,fixture.events);
      const changed=clone(stored);changed.cues[0].targetAtMs++;
      assert.equal(p.score(events,changed).valid,false);assert.equal(p.minDurationS(changed),0);
    }
    assert.deepEqual(task,original);
    // Previously saved G4d tasks still have their original unprefixed checksum.
    const legacy=clone(task);delete legacy.params.signature;
    let hash=2166136261;for(const byte of new TextEncoder().encode(JSON.stringify(legacy)))hash=Math.imul(hash^byte,16777619)>>>0;
    legacy.params.signature=hash.toString(16);
    assert.deepEqual(p.score(events,legacy),expected);assert.equal(p.minDurationS(legacy),p.minDurationS(task));
    legacy.cues[0].targetAtMs++;assert.equal(p.score(events,legacy).valid,false);
  }
});

test('G4d fixtures hit all bands through unchanged G0 and harness with exact replay and no mutation',()=>{
  for(const p of plugins){
    const fixture=JSON.parse(fs.readFileSync(new URL(`./fixtures/g4d_${p.id}.json`,import.meta.url)));
    for(const [name,f] of Object.entries(fixture.cases)){
      const before=clone(f);const r=runTask(tables,p,{seed:f.seed,rank:f.rank,ctx:f.ctx,makeEvents:()=>clone(f.events)});
      assert.deepEqual(r.score,replayLog(tables,p,r.task,f.events));assert.deepEqual(f,before);
      if(name==='bot')assert.equal(r.score.valid,false);else{
        assert.equal(r.score.valid,true,JSON.stringify(r.score));
        if(name==='perfect')assert.ok(r.score.quality>=1.22);
        if(name==='average')assert.ok(r.score.quality>=.97&&r.score.quality<=1.03,JSON.stringify(r.score));
        if(name==='sloppy')assert.ok(r.score.quality>=.8&&r.score.quality<=.83,JSON.stringify(r.score));
      }
    }
  }
});

test('G4d every expected cue/order counts, mixed orders have individual grades, role fragments cannot finish lessons',()=>{
  for(const p of plugins){
    const task=p.makeTask('denominator','tho_ca',{}),events=solve(task),perfect=p.score(events,task);
    const omit=events.filter(e=>e.payload.orderId!==task.orders[0].id);
    const missing=p.score(omit,task);assert.equal(missing.orders.length,task.orders.length);assert.ok(missing.quality<perfect.quality);
    const lastOrder=task.orders.at(-1),serve=events.find(e=>e.payload.orderId===lastOrder.id&&e.kind==='serve');
    const mixed=clone(events);const at=mixed.find(e=>e.payload.cueId===serve.payload.cueId);at.atMs+=task.params.leadMs*3;at.reactionMs+=task.params.leadMs*3;mixed.sort((a,b)=>a.atMs-b.atMs);
    const graded=p.score(mixed,task);assert.equal(graded.valid,true,JSON.stringify(graded));assert.notEqual(graded.orders[0].quality,graded.orders.at(-1).quality);
    const lesson=p.makeTask('lesson','hoc_viec',{mode:'lesson',role:p.roles[0],foodIds:[p.id]});
    assert.equal(lesson.role,null);const fragment=solve(lesson).filter(e=>e.payload.stationId==='gia_cua'||['filter','carry','handoff'].includes(e.kind));
    assert.equal(p.score(fragment,lesson).orders[0].completeRecipe,false);
    const cue=task.cues.find(c=>['flip','pound'].includes(c.kind));if(cue){const cut=p.score(events.filter(e=>e.payload.cueId!==cue.id),task);assert.ok(cut.quality<=perfect.quality);}
  }
});

test('G4d riêu boundaries, broken rafts, basket durations and actual pour hold/release',()=>{
  const p=plugins[0],t=p.makeTask('stages','tho',{mode:'lesson'}),events=solve(t),high=events.find(e=>e.kind==='heat_high'),low=events.find(e=>e.kind==='heat_low');
  const stage=t.params.rieu.stageMs,w=t.params.rieu.windowMs;
  for(const [offset,id]of [[0,'duc'],[stage-1,'duc'],[stage,'sui'],[2*stage,'ket'],[3*stage,'noi_tang'],[3*stage+w,'vo_tang']]){
    const state=replayBanhDaCua(events.filter(e=>e.atMs<=high.atMs),t,high.atMs+offset).state;
    assert.equal(state.rieu.stageId,id,JSON.stringify({offset,state}));
  }
  for(const offset of [0,w-1,w,w+999,w+1001]){
    const log=clone(events),e=log.find(e=>e.kind==='heat_low');e.atMs=high.atMs+3*stage+offset;e.reactionMs=e.atMs-t.cues.find(c=>c.id===e.payload.cueId).visibleAtMs;
    if(e.atMs< t.cues.find(c=>c.id===e.payload.cueId).visibleAtMs)continue;
    // Keep the rest of the causal sequence after the heat action.
    const shift=e.atMs-low.atMs;for(const a of log)if(shift>0&&a!==e&&a.atMs>low.atMs){a.atMs+=shift;a.reactionMs+=shift;}
    log.sort((a,b)=>a.atMs-b.atMs);const r=p.score(log,t);assert.equal(r.valid,true,JSON.stringify(r));
    if(offset>=w+1001)assert.equal(r.state.rieu.broken,true);
  }
  const dip=events.find(e=>e.kind==='basket_down'),lift=events.find(e=>e.kind==='basket_up');
  for(const ms of [7999,8000,9999,10000,15000,15001,18000,18001]){
    const log=clone(events),e=log.find(e=>e.kind==='basket_up'),d=dip.atMs+ms-lift.atMs;e.atMs+=d;e.reactionMs+=d;
    for(const a of log)if(a!==e&&a.atMs>lift.atMs&&d>0){a.atMs+=d;a.reactionMs+=d;}
    const r=p.score(log,t);assert.equal(r.valid,true,JSON.stringify({ms,r}));
    assert.equal(r.beats.find(b=>b.cueId===e.payload.cueId).grade,ms>=10000&&ms<=15000?'perfect':ms>=8000&&ms<=18000?'good':'miss');
  }
  assert.equal(p.score(events.filter(e=>e.kind!=='pour_start'),t).valid,false);
  const broken=clone(events);broken.find(e=>e.kind==='pour_release').payload.value=1;assert.equal(p.score(broken,t).valid,false);
});

test('G4d pair roles and twelve bowls use genuine sequential baskets and individually served tickets',()=>{
  const p=plugins[0],task=p.makeTask('twelve','tho_ca',{}),events=solve(task);
  assert.equal(task.orders.length,12);assert.equal(events.filter(e=>e.kind==='serve').length,12);
  assert.equal(p.score(events,task).orders.every(o=>o.completeRecipe),true);
  for(const role of ['gia','nau']){const t=p.makeTask('pair','tho_ca',{role}),r=p.score(solve(t),t);assert.equal(r.valid,true);assert.equal(r.orders.every(o=>!o.completeRecipe),true);}
  const wrong=clone(events),dips=wrong.filter(e=>e.kind==='basket_down');dips[1].atMs=dips[0].atMs+120;dips[1].reactionMs=dips[1].atMs-task.cues.find(c=>c.id===dips[1].payload.cueId).visibleAtMs;wrong.sort((a,b)=>a.atMs-b.atMs);
  assert.equal(p.score(wrong,task).valid,false);
});

test('G4d two independent grill sides, zone swap, fan, missed flip, coverage and hardest 8-stick body budget',()=>{
  const p=plugins[1],t=p.makeTask('eight','tho_ca',{}),events=solve(t),r=p.score(events,t);
  assert.equal(t.orders.length,8);assert.equal(r.valid,true,JSON.stringify(r));
  assert.equal(r.orders.every(o=>o.completeRecipe),true);assert.ok(r.state.sticks.every(s=>s.sides.every(x=>x>=.75&&x<=.92)));
  const first=t.orders[0],flip=events.find(e=>e.kind==='flip'&&e.payload.orderId===first.id),place=events.find(e=>e.kind==='place'&&e.payload.orderId===first.id);
  const before=events.filter(e=>e.atMs<=place.atMs),cue=t.cues.find(c=>c.orderId===first.id&&c.kind==='move'),at=cue.visibleAtMs+300;
  const move=event(t,cue,'move',at,(place.payload.value+2)%8),normal=replayBanhMiQue(before,t,at+2000),moved=replayBanhMiQue([...before,move],t,at+2000);
  assert.equal(moved.valid,true,JSON.stringify(moved));assert.notEqual(normal.state.sticks[0].sides[0],moved.state.sticks[0].sides[0]);
  const missed=p.score(events.filter(e=>!(e.kind==='flip'&&e.payload.orderId===first.id)),t);assert.equal(missed.orders[0].completeRecipe,false);assert.ok(missed.quality<r.quality);
  const low=clone(events);const stroke=low.find(e=>e.kind==='pate'&&e.payload.value.phase==='end');stroke.payload.value.x=.4;const lowScore=p.score(low,t);assert.equal(lowScore.valid,true);assert.ok(lowScore.quality<r.quality);
  const wrong=clone(events);wrong.find(e=>e.kind==='slit').kind='wrap';assert.equal(p.score(wrong,t).valid,false);
  assert.ok(events.length<=2000);assert.ok(events.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));assert.ok(Buffer.byteLength(JSON.stringify({taskId:'x'.repeat(160),reqId:'y'.repeat(160),events}))<=256*1024);
});

test('G4d hostile envelopes, reactions, targets, ordering, padding and impossible actions fail closed',()=>{
  for(const p of plugins){
    const t=p.makeTask('abuse','tho',{mode:'lesson'}),events=solve(t),c=t.cues[0];
    const mutations=[
      log=>{log[0].reactionMs=119;},log=>{log[0].reactionMs+=1;},log=>{log[0].cueId=c.id;},
      log=>{log[0].payload.targetAtMs=c.targetAtMs;},log=>{log[0].payload.stationId='forged';},
      log=>{log[0].payload.orderId='forged';},log=>{log[0].payload.value={score:1};},
      log=>{log[1].atMs=log[0].atMs;},log=>{log[0].atMs=t.durationS*1000+1;},
      log=>{log.push({...clone(log.at(-1)),atMs:t.durationS*1000,reactionMs:t.durationS*1000-c.visibleAtMs});},
      log=>{log[0].extra='x'.repeat(300);},log=>{log.push(...Array.from({length:2001},()=>clone(log[0])));}
    ];
    for(const mutate of mutations){const log=clone(events);mutate(log);assert.equal(score(p,t,log).valid,false,JSON.stringify(log.slice(0,2)));}
    const altered=clone(t);altered.cues[0].targetAtMs++;assert.equal(p.score(events,altered).valid,false);
    const quick=clone(events);quick[0].atMs=c.visibleAtMs+119;quick[0].reactionMs=119;quick.sort((a,b)=>a.atMs-b.atMs);assert.equal(score(p,t,quick).valid,false);
    const padded=clone(events),last=padded.at(-1),lastCue=t.cues.find(c=>c.id===last.payload.cueId);last.atMs=t.durationS*1000;last.reactionMs=last.atMs-lastCue.visibleAtMs;assert.equal(score(p,t,padded).valid,false);
    const robot=Array.from({length:8},(_,i)=>({...clone(events[0]),atMs:600+i*600,reactionMs:600+i*600-c.visibleAtMs}));assert.equal(score(p,t,robot).valid,false);assert.ok(score(p,t,robot).flags.includes('zero_jitter'));
    assert.ok(events.every(e=>e.reactionMs>=120));assert.ok(events.some(e=>Math.abs(e.atMs-t.cues.find(c=>c.id===e.payload.cueId).targetAtMs)<=80&&e.reactionMs>=600));
  }
});

test('G4d pound timing and pour fill boundaries use measured errors including exact 8 percent',()=>{
 const p=plugins[0],t=p.makeTask('edges','tho',{mode:'lesson'}),events=solve(t),stroke=events.find(e=>e.kind==='pound');
 for(const [delta,expected]of [[-160,'good'],[-80,'perfect'],[80,'perfect'],[81,'good'],[160,'good'],[161,'miss']]){
  const log=clone(events),e=log.find(e=>e.kind==='pound');e.atMs+=delta;e.reactionMs+=delta;const r=p.score(log,t);
  assert.equal(r.valid,true,JSON.stringify(r));assert.equal(r.beats.find(b=>b.cueId===stroke.payload.cueId).grade,expected);
 }
 const first=events.find(e=>e.kind==='pour_start'),release=events.find(e=>e.kind==='pour_release');
 for(const [ratio,expected]of [[.919,'miss'],[.92,'perfect'],[1.08,'perfect'],[1.081,'miss']]){
  const log=clone(events),e=log.find(e=>e.kind==='pour_release');e.atMs=first.atMs+t.params.pourHoldMs*ratio;e.reactionMs=e.atMs-t.cues.find(c=>c.id===e.payload.cueId).visibleAtMs;
  const r=p.score(log,t);assert.equal(r.valid,true);assert.equal(r.beats.find(b=>b.cueId===release.payload.cueId).grade,expected);
 }
});

test('G4d burn/discard/restart keeps the issued denominator and never erases a miss',()=>{
 const p=plugins[1],t=p.makeTask('burn','tho',{mode:'lesson'}),events=solve(t),place=t.cues.find(c=>c.kind==='place'),flip=t.cues.find(c=>c.kind==='flip'&&t.params.actions[c.id].value===1);
 const log=events.filter(e=>['place','move'].includes(e.kind)).map(e=>({...clone(e),atMs:e.atMs+t.params.leadMs*3,reactionMs:e.reactionMs+t.params.leadMs*3}));
 log.push(event(t,flip,'discard',t.params.minDurationS*1000+1200));
 const burned=score(p,t,log);assert.equal(burned.valid,true,JSON.stringify(burned));assert.ok(burned.quality>=.8&&burned.quality<=.83);
 const replay=p.score(log,t);assert.equal(replay.orders.length,1);assert.equal(replay.orders[0].served,false);assert.equal(replay.state.sticks[0].discarded,true);
 const at=log.at(-1).atMs+120;log.push(event(t,place,'place',at,t.params.actions[place.id].value));
 const retry=p.score(log,t);assert.equal(retry.valid,true,JSON.stringify(retry));assert.equal(retry.orders.length,1);assert.equal(retry.orders[0].completeRecipe,false);assert.equal(retry.state.sticks[0].attempts,2);
 assert.ok(retry.quality<=replay.quality);assert.equal(Object.hasOwn(retry,'money'),false);
});

test('G4d current task plans do not pad a final serve and all hardest seeds fit finish body',()=>{
 for(const p of plugins)for(const seed of [2,18,71,'owner:one','owner:two']){
  const t=p.makeTask(seed,'tho_ca',{}),events=solve(t),r=score(p,t,events);assert.equal(r.valid,true,JSON.stringify(r));assert.ok(r.quality>=1.22);
  assert.ok(['serve','handoff'].includes(events.at(-1).kind));assert.ok(events.at(-1).atMs>=p.minDurationS(t)*1000);
  for(const o of t.orders){const own=events.filter(e=>e.payload.orderId===o.id),serve=own.find(e=>e.kind==='serve');if(serve){const previous=own[own.indexOf(serve)-1];assert.ok(serve.atMs-previous.atMs<=t.params.serveFreshMs);}}
  assert.ok(events.length<=t.params.eventLimits.maxEvents);assert.ok(events.every(e=>Buffer.byteLength(JSON.stringify(e))<=t.params.eventLimits.maxEventBytes));
  assert.ok(Buffer.byteLength(JSON.stringify({taskId:'\u0000'.repeat(160),reqId:'\u0000'.repeat(160),events}))<=t.params.eventLimits.bodyLimit);
 }
});

test('G4d per-order grading is unchanged by omitting other tickets; sauce and gesture sequence matter',()=>{
 for(const p of plugins){const t=p.makeTask('separate','tho_ca',{}),events=solve(t),first=t.orders[0].id,full=p.score(events,t),only=p.score(events.filter(e=>e.payload.orderId===first),t);assert.equal(only.valid,true);assert.equal(full.orders[0].quality,only.orders[0].quality);}
 const p=plugins[1],t=p.makeTask('coverage','tho',{mode:'lesson'}),events=solve(t),stroke=events.find(e=>e.kind==='pate'&&e.payload.value.phase==='end');
 for(const [coverage,expected]of [[.899,'miss'],[.9,'perfect'],[1,'perfect']]){
  const log=clone(events),start=log.find(e=>e.kind==='pate'&&e.payload.value.phase==='start'),end=log.find(e=>e.kind==='pate'&&e.payload.value.phase==='end');start.payload.value.x=0;end.payload.value.x=coverage;
  const r=p.score(log,t);assert.equal(r.valid,true);assert.equal(r.beats.find(b=>b.cueId===stroke.payload.cueId).grade,expected);
 }
 assert.equal(p.score(events.filter(e=>e.kind!=='sauce'),t).valid,false);
 const noHold=events.filter(e=>e.kind!=='pate'||e.payload.value.phase!=='start');assert.equal(p.score(noHold,t).valid,false);
 const bent=clone(events);bent.find(e=>e.kind==='pate'&&e.payload.value.phase==='end').payload.value.y=.8;const poor=p.score(bent,t);assert.equal(poor.valid,true);assert.equal(poor.orders[0].completeRecipe,false);
});
