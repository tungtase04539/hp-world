import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadTables,runTask,replayLog} from './harness.mjs';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {createNemCuaBePlugin} from '../../js/shared/v2/jobs/food/nem_cua_be.js';
import {createCaPhePlugin} from '../../js/shared/v2/jobs/food/ca_phe.js';

export function setup(){
  const tables=loadTables(undefined,['economy','ranks','jobs','shops','foods','recipes','jobs_food']);
  const soFood=JSON.parse(fs.readFileSync(new URL('../../content/v2/so/am_thuc.json',import.meta.url)));
  const catalog=createFoodCatalog({foods:tables.foods,recipes:tables.recipes,shops:tables.shops,details:tables.jobs_food,soFood});
  assert.ok(catalog.byFood);const opts={tables,catalog,tuning:tables.jobs_food};
  return {tables,catalog,opts,plugins:[createNemCuaBePlugin(opts),createCaPhePlugin(opts)]};
}
export function solution(task,style='perfect'){
  const rows=[];
  for(const op of task.params.operations){
    const cue=task.cues.find(c=>c.id===op.cueId);
    const bad=style==='sloppy'||style==='average'&&(Number(op.orderId.slice(1))%2===0||task.jobId==='ca_phe'&&op.orderId==='o1');
    const offset=bad?task.params.limits.cueLeadMs*2:0;
    const push=(kind,atMs,value)=>rows.push({atMs:Math.round(atMs+offset),reactionMs:0,kind,payload:{cueId:cue.id,orderId:cue.orderId,stationId:cue.stationId,...(value===undefined?{}:{value})}});
    if(op.mode==='hold'||op.mode==='fire'){
      push(op.kind+'_start',op.startAtMs);
      if(op.flipAtMs!==undefined)push(op.kind+'_flip',op.flipAtMs);
      let value;
      if(op.metric==='gesture'){
        const d=op.target,px=task.params.limits.minSwipePx;
        value={dx:d==='left'?-px:d==='right'?px:0,dy:d==='up'?-px:px};
        if(d==='left'||d==='right')value.dy=0;
      }
      push(op.kind+'_end',cue.targetAtMs,value);
    }else push(op.kind,cue.targetAtMs,op.target);
  }
  rows.sort((a,b)=>a.atMs-b.atMs);
  for(let i=0;i<rows.length;i++){
    if(i&&rows[i].atMs<=rows[i-1].atMs+5)rows[i].atMs=rows[i-1].atMs+6;
    const c=task.cues.find(c=>c.id===rows[i].payload.cueId);rows[i].reactionMs=rows[i].atMs-c.visibleAtMs;
  }
  if(style==='bot')for(const e of rows)e.reactionMs=1;
  return rows;
}
export function retime(task,events){for(const e of events){const c=task.cues.find(c=>c.id===e.payload.cueId);e.reactionMs=e.atMs-c.visibleAtMs;}return events;}
const {tables,plugins,opts}=setup();
const caseTest=process.argv[1]?.endsWith('/g4e_rules.test.mjs')?test:()=>{};
for(const plugin of plugins){
  caseTest('G4e '+plugin.id+' deterministic frozen rank/mode/role matrix and constructive solutions',()=>{
    assert.ok(Object.isFrozen(plugin)&&Object.isFrozen(plugin.roles));
    assert.equal(plugin.makeTask('default','chu',{}).mode,'shift');
    for(const seed of [0,19,-1,'g2:opaque-seed','hạt giống'])for(const rank of ['hoc_viec','tho','tho_ca','chu'])for(const mode of ['shift','counter','lesson'])for(const role of [null,...plugin.roles]){
      const ctx={mode,role};const task=plugin.makeTask(seed,rank,ctx);
      const unsupported=mode==='counter'&&(rank!=='chu'||role!==null)||plugin.id==='nem_cua_be'&&rank==='hoc_viec'&&role!==null&&!role.startsWith('cuon')&&mode!=='lesson';
      if(unsupported){assert.equal(task.ok,false,JSON.stringify(ctx));continue;}
      assert.equal(task.jobId,plugin.id,JSON.stringify({rank,...ctx,task}));assert.ok(Object.isFrozen(task.params));
      assert.deepEqual(task,plugin.makeTask(seed,rank,ctx));if(mode==='lesson')assert.equal(task.role,null);
      const events=solution(task);const before=structuredClone({task,events});
      const score=replayLog(tables,plugin,task,events);assert.equal(score.valid,true,JSON.stringify({rank,...ctx,score}));assert.ok(score.quality>=1.22,JSON.stringify(score));
      const result=plugin.score(events,task);assert.ok(Object.isFrozen(result));assert.equal(result.orders.length,task.orders.length);
      assert.deepEqual({task,events},before);assert.deepEqual(replayLog(tables,plugin,task,events),score);
      if(mode==='lesson')assert.ok(result.orders.every(o=>o.served&&o.completeRecipe));
    }
  });
  caseTest('G4e '+plugin.id+' invalid combinations and whole tuning composition',()=>{
    for(const [seed,rank,ctx]of [[null,'tho',{}],[2,'boss',{}],[2,'tho',{mode:'???'}],[2,'tho',{role:'stranger'}],[2,'tho',{foodIds:['banh_cuon']}],[2,'tho',{mode:'counter'}]])assert.equal(plugin.makeTask(seed,rank,ctx).ok,false);
    const factory=plugin.id==='ca_phe'?createCaPhePlugin:createNemCuaBePlugin;
    assert.equal(factory({...opts,tuning:tables.jobs_food.jobs[plugin.id]}).ok,false);
    const changed=structuredClone(tables.jobs_food);changed.jobs[plugin.id].cueLeadMs=900;
    const p=factory({...opts,tuning:changed}),t=p.makeTask('custom','tho',{});
    assert.equal(t.params.limits.cueLeadMs,900);assert.ok(t.cues.every(c=>c.targetAtMs-c.visibleAtMs>=900));
    assert.equal(replayLog(tables,p,t,solution(t)).valid,true);
  });
  caseTest('G4e '+plugin.id+' committed four-band fixtures replay through unchanged G0 and harness',()=>{
    const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/g4e_'+plugin.id+'.json',import.meta.url)));
    for(const style of ['perfect','average','sloppy','bot']){
      const f=fixture[style];const input=structuredClone(f);
      const run=runTask(tables,plugin,{seed:f.seed,rank:f.rank,ctx:f.ctx,makeEvents:()=>structuredClone(f.events)});
      assert.deepEqual(run.score,replayLog(tables,plugin,run.task,f.events));assert.deepEqual(f,input);
      if(style==='bot')assert.equal(run.score.valid,false);else{
        assert.equal(run.score.valid,true,JSON.stringify(run.score));
        const [lo,hi]=style==='perfect'?[1.22,1.25]:style==='average'?[.97,1.03]:[.8,.83];
        assert.ok(run.score.quality>=lo&&run.score.quality<=hi,style+JSON.stringify(run.score));
      }
    }
  });
  caseTest('G4e '+plugin.id+' omissions keep all issued denominators and mixed order grades',()=>{
    const task=plugin.makeTask('omission','tho_ca',{}),events=solution(task),all=plugin.score(events,task);
    const omitted=task.orders[0].id,partial=events.filter(e=>e.payload.orderId!==omitted),score=plugin.score(partial,task);
    assert.equal(score.valid,true);assert.ok(score.quality<all.quality);assert.equal(score.orders.length,all.orders.length);
    assert.equal(score.orders.find(o=>o.orderId===omitted).served,false);
    const mixed=plugin.score(solution(task,'average'),task);assert.ok(new Set(mixed.orders.map(o=>o.quality)).size>1);
    const difficult=task.cues.find(c=>['fold','second','foam'].includes(c.kind));
    const cut=events.filter(e=>e.payload.cueId!==difficult.id);const removed=plugin.score(cut,task);assert.ok(!removed.valid||removed.quality<=all.quality);
  });
}
caseTest('G4e nem 40 rolls, two distinct folding seats, pans, apprentice and full lesson',()=>{
  const p=plugins[0],t=p.makeTask('banquet','tho_ca',{coOrder:40});assert.equal(t.orders.length,40);assert.equal(t.params.limits.pans,2);
  const ev=solution(t),s=replayLog(tables,p,t,ev);assert.equal(s.valid,true,JSON.stringify(s));assert.ok(s.quality>=1.22);
  assert.ok(ev.length<=2000);assert.ok(ev.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));
  assert.ok(Buffer.byteLength(JSON.stringify({taskId:'\u0000'.repeat(160),reqId:'\u0000'.repeat(160),events:ev}))<=262144);
  const a=p.makeTask(4,'tho_ca',{role:'cuon_a',coOrder:40}),b=p.makeTask(4,'tho_ca',{role:'cuon_b',coOrder:40});
  assert.notDeepEqual(a.params.orderMeta,b.params.orderMeta);assert.ok(Object.values(a.params.orderMeta).every(o=>o.seat==='cuon_a'));
  for(const task of [a,b,p.makeTask(4,'hoc_viec',{})])assert.ok(p.score(solution(task),task).orders.every(o=>!o.completeRecipe));
  const lesson=p.makeTask(4,'hoc_viec',{mode:'lesson',role:'cuon_a'});assert.equal(lesson.role,null);assert.ok(lesson.params.operations.some(o=>o.kind==='low'));
  assert.ok(p.score(solution(a),lesson).valid===false);assert.ok(p.score(solution(lesson),lesson).orders[0].completeRecipe);
});
caseTest('G4e coffee all three catalogue drinks and six concurrent phins',()=>{
  const p=plugins[1],task=p.makeTask('six','tho_ca',{});assert.equal(task.params.limits.phins,6);
  assert.deepEqual([...new Set(task.foodIds)].sort(),['bac_xiu','ca_phe','ca_phe_muoi']);
  assert.equal(task.params.limits.phinStages.length,6);
  const wave=Object.values(task.params.orderMeta).filter(o=>o.wave===0);assert.equal(new Set(wave.map(o=>o.phin)).size,6);
  const bloomEnds=task.params.operations.filter(o=>o.kind==='bloom'&&wave.some(w=>w.orderId===o.orderId)).map(o=>task.cues.find(c=>c.id===o.cueId).targetAtMs);
  const seconds=task.params.operations.filter(o=>o.kind==='second'&&wave.some(w=>w.orderId===o.orderId)).map(o=>o.startAtMs);
  assert.ok(Math.max(...bloomEnds)<Math.min(...seconds),'all six bloom concurrently');
  assert.equal(replayLog(tables,p,task,solution(task)).valid,true);
  for(const foodId of ['ca_phe','bac_xiu','ca_phe_muoi']){const t=p.makeTask('learn-'+foodId,'hoc_viec',{mode:'lesson',foodIds:[foodId],role:'cook'});assert.equal(t.role,null);assert.ok(p.score(solution(t),t).orders[0].completeRecipe);}
  assert.equal(p.makeTask(3,'hoc_viec',{foodIds:['bac_xiu']}).ok,false);
});
caseTest('G4e longest coffee counter fills six phins with salted cream within every finish budget',()=>{
  const p=plugins[1],t=p.makeTask('longest-counter','chu',{mode:'counter',foodIds:['ca_phe_muoi']}),events=solution(t);
  assert.equal(t.params.limits.phins,6);assert.equal(t.orders.length,24);assert.equal(t.params.operations.filter(o=>o.kind==='foam').length,24);
  const result=replayLog(tables,p,t,events);assert.equal(result.valid,true,JSON.stringify(result));assert.ok(result.quality>=1.22);
  assert.ok(events.length<=2000);assert.ok(events.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));
  assert.ok(Buffer.byteLength(JSON.stringify({taskId:'\u0000'.repeat(160),reqId:'\u0000'.repeat(160),events}))<=262144);
  assert.ok(p.score(events,t).orders.every(o=>o.served&&o.completeRecipe));assert.equal(events.at(-1).kind,'serve');assert.ok(events.at(-1).atMs>=p.minDurationS(t)*1000);
});
