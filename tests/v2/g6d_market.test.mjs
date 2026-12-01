import test from 'node:test';
import assert from 'node:assert/strict';
import { marketPlugin as plugin } from '../../js/shared/v2/jobs/service/market.js';
import { customerMood } from '../../js/shared/v2/jobs/service/market_sim.js';
import { SERVICE_DESIGN } from '../../js/shared/v2/jobs/service/design.js';
import { definePlugin } from '../../js/shared/v2/jobs_api.js';
import { loadTables, runTask, replayLog } from './harness.mjs';
const tables=loadTables();

export function marketLog(t,mode='perfect',weightError=null,priceBand=null) {
  const events=t.script.filter(a=>a.role===t.role || t.mode==='solo').map(a=>({atMs:a.atMs,reactionMs:a.reactionMs,kind:a.kind,payload:structuredClone(a.payload)})).flatMap(e=>{
    if(e.kind==='offer') e.payload.band=priceBand??(mode==='perfect'?.85:mode==='good'?.5:1);
    if(e.kind==='weigh') {
      const c=t.customers.find(c=>c.id===e.payload.customerId), error=weightError??(mode==='perfect'?0:mode==='good'?.04:.08);
      const count=Math.round(c.targetG*Math.abs(error));
      // Small calibrated portions are real add/remove actions; never claim grams.
      const extra=Array.from({length:count},(_,i)=>({atMs:e.atMs-(count-i)*(t.retryDelayMs+t.validation.minReactionMs+1),reactionMs:t.validation.minReactionMs+1,kind:'scale',payload:{customerId:c.id,portionId:'grain',direction:error<0?-1:1,role:e.payload.role}}));
      return [...extra,e];
    }
    return [e];
  });
  const full=[...events,...(t.mode==='stall_pair'?t.script.filter(a=>a.role!==t.role && a.kind!=='complete').map(a=>({...a})):[])].sort((a,b)=>a.atMs-b.atMs);
  let previous=-1;
  for(const e of full){
    const c=t.customers.find(c=>c.id===e.payload.customerId);
    const base=e.kind==='place'?t.slots[e.payload.slot].scheduledMs:e.kind==='complete'?t.completion.scheduledMs:c[e.kind==='greet'?'arrivalMs':['offer','deal'].includes(e.kind)?'offerMs':e.kind==='scale'?'scaleMs':e.kind==='weigh'?'weighMs':'wrapMs'];
    const cue=Math.max(base,previous<0?0:previous+t.retryDelayMs);
    e.reactionMs=e.atMs-cue;previous=e.atMs;
  }
  return events;
}

test('G6d market: deterministic rank matrix, frozen slots and normalized money boundary',()=>{
  assert.equal(definePlugin(plugin).id,'ban_hang_cho'); assert.deepEqual(plugin.roles,['bay','chao']);
  for(const rank of ['hoc_viec','tho','tho_ca','chu']){
    const t=plugin.makeTask('g6d:stall',rank); assert.deepEqual(t,plugin.makeTask('g6d:stall',rank));
    assert.equal(t.slots.length,6); assert.equal(t.appealSegments,5); assert.ok(Object.isFrozen(t.customers));
    assert.equal(t.haggle,rank!=='hoc_viec'); assert.equal(t.seafood,['tho_ca','chu'].includes(rank));
    assert.equal(t.activeRank,rank==='chu'?'tho_ca':rank);
    assert.equal(t.money.available,false); assert.equal(t.money.band,null);
    assert.ok(t.durationMs>=240000 && t.durationMs<=480000);
    const r=runTask(tables,plugin,{seed:'g6d:stall',rank,makeEvents:t=>marketLog(t)});
    assert.equal(r.score.valid,true,JSON.stringify(r.score)); assert.equal(r.score.quality,1.25);
    assert.deepEqual(r.score,replayLog(tables,plugin,r.task,r.events));
  }
  assert.equal(plugin.makeTask(1,'unknown').ok,false); assert.equal(plugin.makeTask(1,'tho',{role:'tho_sua'}).ok,false);
  assert.equal(plugin.makeTask(1,'tho',{groupTask:'tour_photo'}).ok,false);
  assert.equal(plugin.score([],{kind:'tour_photo'}).valid,false);
});

test('G6d market: perfect/good/sloppy targets and event/body budgets',()=>{
  for(const rank of ['hoc_viec','tho','tho_ca','chu'])for(const [mode,want] of [['perfect',1.25],['good',1],['sloppy',.8]]){
    const t=plugin.makeTask(9,rank), log=marketLog(t,mode), result=replayLog(tables,plugin,t,log);
    assert.equal(result.valid,true,JSON.stringify(result)); assert.ok(Math.abs(result.quality-want)<=.03,JSON.stringify(result));
    assert.ok(log.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));
    assert.ok(log.length<=t.logLimits.maxEvents && Buffer.byteLength(JSON.stringify(log))<=t.logLimits.maxBytes);
  }
});

test('G6d market: five reproducible mood steps from history, appeal and patience',()=>{
  const t=plugin.makeTask(3,'tho'), c={...t.customers[0],baseMood:0,patienceMs:10000};
  const history=[{kind:'greet',atMs:c.arrivalMs+500,payload:{customerId:c.id}}];
  const ids=[];
  for(let i=0;i<5;i++){
    const mood=customerMood(c,history,{appeal:5,appealSegments:5,nowMs:c.arrivalMs+500+i*10000});
    ids.push(mood.id); assert.ok(Object.isFrozen(mood)); assert.equal(mood.segments,5-i);
  }
  assert.deepEqual(ids,['vui','thich','phan_van','ngai','bo_di']);
  const warm=customerMood(c,history,{appeal:5,appealSegments:5,nowMs:c.arrivalMs+500});
  assert.notDeepEqual(customerMood(c,[],{appeal:0,appealSegments:5,nowMs:c.arrivalMs+500}),warm);
  assert.equal(customerMood({...c,patienceMs:NaN},history,{appeal:5,nowMs:1}).ok,false);
  assert.equal(customerMood(c,history,{appeal:5,nowMs:Infinity}).ok,false);
});

test('G6d market: top 30 percent and mood boundaries, inclusive weigh 2/5 percent',()=>{
  const t=plugin.makeTask(12,'tho');
  for(const [band,grade] of [[.699999,'good'],[.7,'perfect'],[.700001,'perfect']]){
    const r=plugin.score(marketLog(t,'perfect',0,band),t);assert.equal(r.valid,true,JSON.stringify(r));
    assert.equal(r.beats.find(b=>b.id.endsWith(':deal')).grade,grade);
  }
  for(const [error,grade] of [[.019,'perfect'],[.02,'perfect'],[.021,'good'],[.049,'good'],[.05,'good'],[.051,'miss'],[-.02,'perfect'],[-.05,'good'],[-.051,'miss']]){
    const r=plugin.score(marketLog(t,'perfect',error),t); assert.equal(r.valid,true,JSON.stringify(r));
    assert.equal(r.beats.find(b=>b.id.endsWith(':weigh')).grade,grade,'error '+error);
  }
  const changed=structuredClone(SERVICE_DESIGN);changed.rows.find(r=>r.id==='ban_hang_cho').beats.find(b=>b.id==='weigh').tolerances.perfect.predicates[0].value=.045;
  const wide=plugin.makeTask(12,'tho',{design:changed});
  assert.equal(plugin.score(marketLog(wide,'perfect',.04),wide).beats.find(b=>b.id.endsWith(':weigh')).grade,'perfect');
  for(const baseMood of [2,3]){
    const clone=structuredClone(t);clone.customers.forEach(c=>{c.baseMood=baseMood;});
    const r=plugin.score(marketLog(clone),clone);
    assert.equal(r.beats.find(b=>b.id.endsWith(':deal')).grade,baseMood===2?'perfect':'good');
  }
});

test('G6d market: stall_pair unique roles share seeded work and replay NPC counterpart',()=>{
  const a=plugin.makeTask('shared','tho',{groupTask:'stall_pair',role:'bay'}), b=plugin.makeTask('shared','tho',{groupTask:'stall_pair',role:'chao'});
  assert.deepEqual(a.shared,b.shared);
  for(const t of [a,b]){
    const log=marketLog(t), r=replayLog(tables,plugin,t,log);assert.equal(r.valid,true,JSON.stringify(r));assert.equal(r.quality,1.25);
    const forged=structuredClone(log);forged[0].payload.role=t.role==='bay'?'chao':'bay';assert.equal(plugin.score(forged,t).valid,false);
    const forbidden=structuredClone(t.script.find(a=>a.role!==t.role));
    log.push({atMs:forbidden.atMs,reactionMs:forbidden.reactionMs,kind:forbidden.kind,payload:forbidden.payload});assert.equal(plugin.score(log,t).valid,false);
  }
});

test('G6d market: forged grams/price/time, duplicate wrap, omissions and malformed data fail',()=>{
  const t=plugin.makeTask(19,'tho'), good=marketLog(t);
  for(const mutate of [l=>l[0].reactionMs=0,l=>l[0].reactionMs+=100,l=>l[0].atMs=Infinity,l=>l[0].payload.goodId='invented',l=>l.find(e=>e.kind==='offer').payload.price=50000,l=>l.find(e=>e.kind==='offer').payload.band=NaN,l=>l.find(e=>e.kind==='offer').payload.band=2,l=>l.find(e=>e.kind==='weigh').payload.weightG=1000,l=>l.find(e=>e.kind==='scale').payload.portionId='forged',l=>l.find(e=>e.kind==='scale').payload.direction=999,l=>l.splice(l.findIndex(e=>e.kind==='weigh'),1),l=>l.splice(1,1),l=>l.pop(),l=>l.push({...l.find(e=>e.kind==='wrap'),atMs:300000})]){
    const log=structuredClone(good);mutate(log);assert.notEqual(replayLog(tables,plugin,t,log).valid,true);
  }
  for(const mutate of [x=>x.slots.pop(),x=>x.customers[0].targetG=Infinity,x=>x.customers[0].arrivalMs=NaN,x=>x.role='alien',x=>x.mode='tour_photo']){const bad=structuredClone(t);mutate(bad);assert.equal(plugin.score(good,bad).valid,false);}
  const before=JSON.stringify({t,good});plugin.score(good,t);assert.equal(JSON.stringify({t,good}),before);
});

test('G6d market: bot timing, broken bands/tolerances/limits and mandatory arrivals fail',()=>{
 const t=plugin.makeTask(6,'tho'), good=marketLog(t);
 const fast=structuredClone(good);fast[0].reactionMs=119;
 const bot=replayLog(tables,plugin,t,fast);assert.equal(bot.valid,false);assert.ok(bot.flags.includes('reaction'));
 const uniform=good.map((e,i)=>({...e,atMs:(i+1)*4000,reactionMs:500}));
 const jitter=replayLog(tables,plugin,t,uniform);assert.equal(jitter.valid,false);assert.ok(jitter.flags.includes('zero_jitter'));
 for(const mutate of [x=>x.normalizedBand=[0,Infinity],x=>x.normalizedBand=[1,0],x=>x.appealSegments=Infinity,x=>x.moodSteps=2,x=>x.tolerances.weigh.perfect.predicates[0].value=NaN,x=>x.grades={},x=>x.logLimits.maxEvents=2.5,x=>x.scaleCueG=Infinity]){
  const bad=structuredClone(t);mutate(bad);assert.equal(plugin.score(good,bad).valid,false);
 }
 const missing=good.filter(e=>!(e.kind==='greet' && e.payload.customerId===t.customers[1].id));assert.equal(plugin.score(missing,t).valid,false);
 assert.equal(t.scaleCueG,50);assert.equal(t.tolerances.weigh.perfect.predicates[0].value,.02);
});

test('G6d market: each allowed haggle count, bad display, freshness and availability are task data',()=>{
 const t=plugin.makeTask(23,'tho');
 for(const rounds of [1,2,3]){
  const clone=structuredClone(t);clone.customers.forEach(c=>{c.maxRounds=3;});
  const log=marketLog(clone);
  for(const c of clone.customers){
   const i=log.findIndex(e=>e.kind==='offer' && e.payload.customerId===c.id), first=log[i];
   const extras=Array.from({length:rounds-1},(_,n)=>({...structuredClone(first),atMs:first.atMs+(n+1)*400,reactionMs:220}));
   log.splice(i+1,0,...extras);
   const deal=log.find(e=>e.kind==='deal' && e.payload.customerId===c.id);
   if(rounds>1)deal.reactionMs=deal.atMs-(extras.at(-1).atMs+clone.retryDelayMs);
  }
  assert.equal(plugin.score(log,clone).valid,true);
  if(rounds===3){const i=log.findIndex(e=>e.kind==='deal'), fourth={...structuredClone(log[i-1]),atMs:log[i-1].atMs+400,reactionMs:220};log.splice(i,0,fourth);assert.equal(plugin.score(log,clone).valid,false);}
 }
 const display=marketLog(t);const goods=display.filter(e=>e.kind==='place').map(e=>e.payload.goodId);display.filter(e=>e.kind==='place').forEach((e,i)=>{e.payload.goodId=goods[(i+1)%goods.length];});
 const r=plugin.score(display,t);assert.equal(r.valid,true);assert.equal(r.state.appeal,0);
 const seafood=plugin.makeTask(23,'tho_ca'), result=plugin.score(marketLog(seafood),seafood);
 assert.ok(result.state.freshness.some(f=>f.value<.5));
 const design=structuredClone(SERVICE_DESIGN);design.marketGoods={...design.marketGoods,band:[1,2],currency:'đ',missingPrice:false};
 assert.equal(plugin.makeTask(23,'tho',{design}).money.available,false,'a band without source must remain unavailable');
});
