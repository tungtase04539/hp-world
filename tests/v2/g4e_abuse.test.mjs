import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreLog} from '../../js/shared/v2/jobs_api.js';
import {setup,solution,retime} from './g4e_rules.test.mjs';
const {tables,plugins}=setup();
for(const p of plugins){
  test('G4e '+p.id+' hostile envelopes, timings, targets and physical sequence rejected',()=>{
    const task=p.makeTask('hostile','tho_ca',{}),good=solution(task);
    const rejects=mutate=>{const t=structuredClone(task),e=structuredClone(good);mutate(e,t);const result=scoreLog(tables.jobs,p,e,t);assert.ok(result.valid===false||result.ok===false,JSON.stringify({result,events:e.slice(0,2)}));};
    rejects(e=>e[0].payload.score=1);rejects(e=>e[0].cueId=e[0].payload.cueId);rejects(e=>e[0].payload.value={money:1});
    rejects(e=>e[0].payload.stationId='wrong');rejects(e=>e[0].payload.orderId='o999');rejects(e=>e[0].reactionMs++);
    rejects((e,t)=>{e[0].atMs=t.cues.find(c=>c.id===e[0].payload.cueId).visibleAtMs+119;retime(t,e);});
    rejects(e=>e[1].atMs=e[0].atMs);rejects((e,t)=>{e.at(-1).atMs=t.durationS*1000+1;retime(t,e);});
    rejects((e,t)=>t.cues[0].targetAtMs++);rejects(e=>e.push({...structuredClone(e.at(-1)),atMs:e.at(-1).atMs+1000,reactionMs:e.at(-1).reactionMs+1000}));
    rejects(e=>{const i=e.findIndex(x=>x.kind.endsWith('_start'));e.splice(i,1);});
    rejects(e=>{e[0].payload.value='x'.repeat(300);});rejects(e=>{while(e.length<=2000)e.push(structuredClone(e.at(-1)));});
    rejects((e,t)=>{for(let i=0;i<e.length;i++)e[i].atMs=1000+i*120;retime(t,e);});
    const empty=p.score([],task);assert.equal(empty.valid,true);assert.ok(Math.abs(empty.quality-.8)<1e-12);
    const last=p.minDurationS(task);assert.ok(good.at(-1).atMs/1000>=last);assert.ok(!['end','idle','heartbeat'].includes(good.at(-1).kind));
  });
}
test('G4e nem broken paper, wrong fold, ratios, both fires and rest are causal',()=>{
  const p=plugins[0],t=p.makeTask('nem-causal','tho',{}),good=solution(t);
  const score=fn=>{const e=structuredClone(good);fn(e);return p.score(e,t);};
  assert.equal(score(e=>e.find(e=>e.kind==='paper').payload.value='soaked').valid,false);
  assert.equal(score(e=>{const v=e.find(e=>e.kind==='fold_end').payload.value;v.dx=0;v.dy=120;}).valid,false);
  for(const k of ['low_start','low_end','rest','high_start','high_flip'])assert.equal(score(e=>e.splice(e.findIndex(x=>x.kind===k),1)).valid,false,k);
  const ratio=score(e=>{e.find(e=>e.kind==='ratio').payload.value=0;});assert.equal(ratio.valid,true);assert.ok(ratio.quality<p.score(good,t).quality);
  const rest=good.find(e=>e.kind==='rest'),low=good.find(e=>e.kind==='low_end'&&e.payload.orderId===rest.payload.orderId);assert.ok(rest.atMs-low.atMs>=t.params.limits.restMs);
  const burned=structuredClone(good);const op=t.params.operations.find(o=>o.kind==='high'),lift=burned.find(e=>e.kind==='high_end'&&e.payload.cueId===op.cueId);
  const extra=Math.round(op.durationMs*.5),threshold=lift.atMs;for(const e of burned)if(e.atMs>=threshold)e.atMs+=extra;retime(t,burned);
  assert.equal(p.score(burned,t).valid,true);assert.ok(p.score(burned,t).quality<p.score(good,t).quality);
});
test('G4e coffee bloom, second pour, drip, foam and ratios are causal',()=>{
  const p=plugins[1],t=p.makeTask('coffee-causal','tho_ca',{}),good=solution(t);
  for(const k of ['grounds','tamp_start','bloom_start','bloom_end','second_start','drip','collect','ice']){const e=good.filter((x,i)=>i!==good.findIndex(x=>x.kind===k));assert.equal(p.score(e,t).valid,false,k);}
  const ratio=structuredClone(good);ratio.find(e=>e.kind==='ratio').payload.value=0;assert.equal(p.score(ratio,t).valid,true);assert.ok(p.score(ratio,t).quality<p.score(good,t).quality);
  const foam=t.params.operations.find(o=>o.kind==='foam');assert.ok(foam);const bad=structuredClone(good),end=bad.find(e=>e.kind==='foam_end'&&e.payload.cueId===foam.cueId);end.atMs+=t.params.limits.cueLeadMs;bad.sort((a,b)=>a.atMs-b.atMs);retime(t,bad);assert.ok(!p.score(bad,t).valid||p.score(bad,t).quality<p.score(good,t).quality);
});

test('G4e advance cues evidence the G0 reaction floor and G0 rejects a feasible uniform mixing rhythm',()=>{
  const p=plugins[0],task=p.makeTask('jitter','tho_ca',{role:'tron',coOrder:20});
  const good=solution(task);assert.ok(good.every(e=>e.reactionMs>=600));assert.equal(scoreLog(tables.jobs,p,good,task).valid,true);
  const even=structuredClone(good),start=Math.max(...task.cues.map(c=>c.visibleAtMs))+600;
  for(let i=0;i<even.length;i++)even[i].atMs=start+i*20;retime(task,even);
  assert.ok(even.at(-1).atMs<=task.durationS*1000);assert.equal(p.score(even,task).valid,true);
  const scored=scoreLog(tables.jobs,p,even,task);assert.equal(scored.valid,false);assert.ok(scored.flags.includes('zero_jitter'));
});
test('G4e whole finish body is bounded independently of event count and per-event bytes',()=>{
  const p=plugins[0],t=p.makeTask('body','tho_ca',{coOrder:40}),c=t.cues.find(c=>c.kind==='fold'),events=[];
  for(let i=0;i<1800;i++){
    const atMs=c.visibleAtMs+600.123456789+i*100.123456789;
    events.push({atMs,reactionMs:atMs-c.visibleAtMs,kind:i%2?'fold_end':'fold_start',payload:{cueId:c.id,orderId:c.orderId,stationId:c.stationId,...(i%2?{value:{dx:123.12345678901234,dy:-123.12345678901234}}:{})}});
  }
  assert.ok(events.length<=2000);assert.ok(events.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));
  assert.ok(Buffer.byteLength(JSON.stringify({taskId:'t',reqId:'r',events}))>262144);
  assert.ok(p.score(events,t).flags.includes('food_request_too_large'));
});
for(const p of plugins)test('G4e '+p.id+' a duration-eligible lesson prefix cannot complete the recipe',()=>{
  const foodId=p.id==='ca_phe'?'ca_phe_muoi':'nem_cua_be',t=p.makeTask('whole-lesson','hoc_viec',{mode:'lesson',role:p.roles[0],foodIds:[foodId]}),all=solution(t);
  const end=t.params.operations.findLast(o=>p.id==='nem_cua_be'?o.kind==='fold':o.kind==='collect').cueId;
  const last=all.findLastIndex(e=>e.payload.cueId===end),partial=all.slice(0,last+1);
  partial.at(-1).atMs=Math.max(partial.at(-1).atMs,p.minDurationS(t)*1000+1000);retime(t,partial);
  const score=scoreLog(tables.jobs,p,partial,t);assert.equal(score.valid,true,JSON.stringify(score));
  const result=p.score(partial,t);assert.equal(result.orders[0].served,false);assert.equal(result.orders[0].completeRecipe,false);
  assert.equal(t.params.lesson.money,0);assert.equal(t.params.lesson.xp,0);assert.equal(t.role,null);
});
test('G4e D5 bloom boundaries use visible lead and the full 15–40 second good window',()=>{
  const p=plugins[1],t=p.makeTask('bloom-window','tho_ca',{}),good=solution(t),op=t.params.operations.find(o=>o.kind==='second'),bloom=good.find(e=>e.kind==='bloom_end'&&e.payload.cueId===op.bloomCueId);
  const original=good.find(e=>e.kind==='second_start'&&e.payload.cueId===op.cueId).atMs;
  for(const [wait,grade]of [[20000,'perfect'],[30000,'perfect'],[15000,'good'],[40000,'good']]){
    const events=structuredClone(good.filter(e=>e.payload.orderId===op.orderId)),delta=bloom.atMs+wait-original;
    for(const e of events)if(e.kind==='second_start'||e.kind==='second_end'||delta>0&&e.atMs>=original+op.durationMs)e.atMs+=delta;
    events.sort((a,b)=>a.atMs-b.atMs);retime(t,events);
    const result=p.score(events,t);assert.equal(result.valid,true,JSON.stringify({wait,result}));
    assert.equal(result.beats.find(b=>b.cueId===op.cueId).grade,grade,String(wait));
    assert.ok(events.filter(e=>e.payload.cueId===op.cueId).every(e=>e.reactionMs>=120));
  }
});
for(const p of plugins)test('G4e '+p.id+' stored task tolerates JSON object-key reordering without regeneration',()=>{
  const task=p.makeTask('stored-task','tho_ca',{}),events=solution(task),sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
  const persisted=JSON.parse(JSON.stringify(sorted(task)));
  assert.deepEqual(persisted,task);assert.deepEqual(scoreLog(tables.jobs,p,events,persisted),scoreLog(tables.jobs,p,events,task));
});
for(const p of plugins)test('G4e '+p.id+' ratio bands include exact 5/12 percentage-point boundaries',()=>{
  const t=p.makeTask('ratio-bounds','tho_ca',{}),good=solution(t),op=t.params.operations.find(o=>o.kind==='ratio'&&o.target>.12&&o.target<.8);
  for(const [delta,grade]of [[.05,'perfect'],[.0501,'good'],[.12,'good'],[.1201,'miss'],[-.05,'perfect'],[-.12,'good']]){
    const events=structuredClone(good);events.find(e=>e.payload.cueId===op.cueId).payload.value=op.target+delta;
    const r=p.score(events,t);assert.equal(r.valid,true);assert.equal(r.beats.find(b=>b.cueId===op.cueId).grade,grade,String(delta));
  }
});
