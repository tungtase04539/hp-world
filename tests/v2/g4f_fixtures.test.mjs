import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadTables} from './harness.mjs';
import {logLimits} from '../../js/shared/v2/jobs/score_util.js';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {createFoodPlugins} from '../../js/shared/v2/jobs/food/index.js';
import {advanceRecipeLearning} from '../../js/shared/v2/jobs/food/recipes.js';

export const ids=['phu_bep','tra_da','banh_da_cua','banh_mi_que','nem_cua_be','ca_phe'];
export function setup(){
  const tables=loadTables(undefined,['economy','ranks','jobs','shops','foods','recipes','jobs_food']);
  const read=p=>JSON.parse(readFileSync(new URL('../../'+p,import.meta.url),'utf8'));
  const tuning={...tables.jobs_food,talk:read('content/v2/jobs_food_talk.json')};
  const catalog=createFoodCatalog({...tables,details:tuning,soFood:read('content/v2/so/am_thuc.json')});
  assert.ok(catalog.byFood,JSON.stringify(catalog));
  return {tables,catalog,tuning,plugins:createFoodPlugins({tables,catalog,tuning})};
}
export function learned(catalog,foodIds,stages=['find','taste','learn']){
  let state={entries:{}};
  for(const foodId of foodIds)for(const [i,stage]of stages.entries()){
    const food=catalog.byFood[foodId];
    const result=advanceRecipeLearning(catalog,state,{foodId,stage,npcId:stage==='learn'?food.teacher:food.seller??food.teacher,atMs:100+i,verified:true});
    assert.equal(result.ok,true,JSON.stringify(result));state=result.state;
  }
  return state;
}
// A constructive player follows the persisted physical plan. This is test
// input generation; all verdicts still come from the real six scorers and G0.
export function solution(task){
  const out=[],push=(cue,kind,atMs,value)=>out.push({atMs,reactionMs:atMs-cue.visibleAtMs,kind,payload:{cueId:cue.id,orderId:cue.orderId,stationId:cue.stationId,...(value===undefined?{}:{value})}});
  if(task.params.plan){
    for(const s of task.params.plan){
      const c=task.cues.find(c=>c.id===s.cueId);
      if(['scrub','prepare'].includes(s.op)){
        push(c,'hold',s.startAtMs);
        for(let i=0;i<task.params.zones;i++)push(c,'stroke',s.startAtMs+(i+1)*(s.targetAtMs-s.startAtMs)/(task.params.zones+1),i);
        push(c,'release',s.targetAtMs);
      }else if(s.op==='cook'){
        push(c,'heat',s.startAtMs,task.params.heatLevels[1]);push(c,s.turn,s.startAtMs+(s.targetAtMs-s.startAtMs)/2);push(c,'lift',s.targetAtMs);
      }else if(['pour','brew'].includes(s.op)){push(c,'hold',s.startAtMs);push(c,'release',s.targetAtMs);}
      else if(s.op==='ice'){for(let i=0;i<s.count;i++)push(c,'ice',s.targetAtMs-(s.count-i)*task.params.leadMs/2);push(c,'ice_done',s.targetAtMs);}
      else push(c,s.op,s.targetAtMs,s.value);
    }
  }else if(task.params.actions){
    for(const c of task.cues){
      const a=task.params.actions[c.id],end=c.targetAtMs;
      if(a.input==='circle')[[.85,.85],[.15,.85],[.15,.15],[.85,.15],[.85,.85]].forEach(([x,y],i)=>push(c,'filter',end-a.gestureMs+i*a.gestureMs/4,{phase:i===0?'start':i===4?'end':'sample',x,y}));
      else if(a.input==='stroke'){push(c,'pate',end-a.gestureMs,{phase:'start',x:.02,y:.5});push(c,'pate',end,{phase:'end',x:.98,y:.5});}
      else if(a.input==='hold'){push(c,'pour_start',end-a.holdMs);push(c,'pour_release',end);}
      else push(c,a.kind,end,a.value);
    }
  }else for(const op of task.params.operations){
    const c=task.cues.find(c=>c.id===op.cueId);
    if(['hold','fire'].includes(op.mode)){
      push(c,op.kind+'_start',op.startAtMs);if(op.flipAtMs!==undefined)push(c,op.kind+'_flip',op.flipAtMs);
      let value;if(op.metric==='gesture'){const d=op.target,px=task.params.limits.minSwipePx;value={dx:d==='left'?-px:d==='right'?px:0,dy:d==='up'?-px:d==='down'?px:0};}
      push(c,op.kind+'_end',c.targetAtMs,value);
    }else push(c,op.kind,c.targetAtMs,op.target);
  }
  out.sort((a,b)=>a.atMs-b.atMs);
  for(let i=0;i<out.length;i++){
    if(task.params.operations){out[i].atMs=Math.round(out[i].atMs);if(i&&out[i].atMs<=out[i-1].atMs+5)out[i].atMs=out[i-1].atMs+6;}
    else if(i&&out[i].atMs<=out[i-1].atMs)out[i].atMs=out[i-1].atMs+1;
    out[i].reactionMs=out[i].atMs-task.cues.find(c=>c.id===out[i].payload.cueId).visibleAtMs;
  }
  return out;
}

if(process.argv[1]?.endsWith('/g4f_fixtures.test.mjs'))test('G4f six frozen G0 plugins use the pinned whole tuning with tea talk and replay all full lessons',()=>{
  const {tables,catalog,plugins}=setup();assert.deepEqual(plugins.map(p=>p.id),ids);assert.ok(Object.isFrozen(plugins));
  for(const p of plugins){
    assert.ok(Object.isFrozen(p));const food=catalog.foods.find(f=>f.jobId===p.id),task=p.makeTask('g4f:full','hoc_viec',{mode:'lesson',foodIds:[food.id]});
    assert.equal(task.jobId,p.id,JSON.stringify(task));const events=solution(task),score=p.score(events,task);
    assert.equal(score.valid,true,JSON.stringify(score));assert.ok(score.orders[0].served&&score.orders[0].completeRecipe,p.id);
    assert.ok(events.length<=logLimits(tables.jobs).maxEvents);assert.ok(events.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));
    assert.ok(Buffer.byteLength(JSON.stringify({taskId:'x'.repeat(160),reqId:65535,events}))<=262144);
  }
});
