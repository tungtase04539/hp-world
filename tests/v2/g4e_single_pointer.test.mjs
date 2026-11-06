import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,solution} from './g4e_rules.test.mjs';
import {scoreLog} from '../../js/shared/v2/jobs_api.js';
import {createCaPhePlugin} from '../../js/shared/v2/jobs/food/ca_phe.js';
import {mountCaPhe} from '../../js/jobs4/food/ca_phe.js';
import {mountNemCuaBe} from '../../js/jobs4/food/nem_cua_be.js';

const {tables,catalog,plugins}=setup();
class Root extends EventTarget {
  constructor(){super();this.dataset={};this.tabIndex=-1;this.ownerDocument=new EventTarget();this.ownerDocument.defaultView=new EventTarget();}
  focus(){} contains(){return false;}
}
function exclusiveHolds(task){
  const plan=solution(task),holds=task.params.operations.filter(o=>o.mode==='hold');
  for(const op of holds)for(const e of plan){
    if(e.payload.cueId===op.cueId)continue;
    assert.ok(e.atMs<=op.startAtMs-task.params.limits.minActionGapMs||e.atMs>=op.targetAtMs+task.params.limits.minActionGapMs,
      `${op.cueId} ${op.kind} holds the pointer at ${e.atMs}: ${e.payload.cueId} ${e.kind}`);
  }
}
function play(plugin,task,input){
  const root=new Root(),events=[],work={w:544,h:238};let now=0;
  const presentation={layout:{work},setState(s){this.state=s;},setOrders(){},setStation(){},addServing(){return {};},removeServing(){},update(){},dispose(){}};
  const mount=(task.jobId==='ca_phe'?mountCaPhe:mountNemCuaBe)({root,task,catalog,presentation,clock:{now:()=>now},emit:e=>events.push(e)});
  assert.equal(mount.ok,true);
  const dispatch=(type,props)=>{const e=new Event(type,{cancelable:true});Object.assign(e,props);root.dispatchEvent(e);};
  const key=(code,type='keydown')=>dispatch(type,{code});
  const tabs=value=>dispatch('food-action',{detail:{kind:'tabs',value}});
  const byId=new Map(task.params.operations.map(o=>[o.cueId,o]));
  const stations=[...new Set(task.params.operations.map(o=>o.stationId))];
  for(const e of solution(task)){
    now=e.atMs;mount.update(now);const op=byId.get(e.payload.cueId);
    if(presentation.state.cueId!==op.cueId){
      if(task.jobId==='ca_phe'){
        const phin=task.params.orderMeta[op.orderId].phin;
        if(input==='touch'){
          tabs(Math.min(phin,3));
          for(let i=3;i<phin;i++){
            const s=presentation.state;
            assert.equal(s.controls.find(c=>c.id==='R1').enabled,true,'phin navigation works during passive waits');
            dispatch('food-action',{detail:{kind:'btn',cueId:s.cueId,orderId:s.orderId,stationId:s.stationId,value:'R1'}});
          }
        }
        else for(let i=0;presentation.state.detail.pha_phin.activePhin!==phin&&i<task.params.limits.phins;i++)key('KeyQ');
      }else if(input==='touch')tabs(op.stationId);else key('Digit'+(stations.indexOf(op.stationId)+1));
    }
    assert.equal(presentation.state.cueId,op.cueId,`${input} must reach ${op.kind} without cancelling another hold`);
    if(input==='keyboard'){
      if(op.mode==='hold'){
        const code=op.metric==='gesture'?{up:'ArrowUp',left:'ArrowLeft',right:'ArrowRight',down:'ArrowDown'}[op.target]:'Space';
        key(code,e.kind.endsWith('_start')?'keydown':'keyup');
      }else{
        if(op.mode==='tap'&&(op.metric==='ratio'||op.kind==='crab')){
          const count=op.kind==='crab'?op.target:Math.round(op.target*100);
          for(let i=0;i<count;i++){key('BracketRight');key('BracketRight','keyup');}
        }
        const code=op.mode==='fire'&&e.kind.endsWith('_start')?(op.kind==='low'?'KeyQ':'KeyE'):'Space';
        key(code);key(code,'keyup');
      }
    }else{
      let x=op.metric==='ratio'?op.target:op.kind==='crab'?(op.target+.5)/3:op.kind==='cut'?1:op.kind==='drip'?(op.target-op.valueSchema.min)/(op.valueSchema.max-op.valueSchema.min):.5;
      let y=op.metric==='gesture'&&op.target==='up'?.75:.5;
      if(e.kind.endsWith('_end')&&op.metric==='gesture'){x+=e.payload.value.dx/work.w;y+=e.payload.value.dy/work.h;}
      const send=phase=>dispatch('food-action',{detail:{kind:'work',cueId:op.cueId,orderId:op.orderId,stationId:op.stationId,value:{phase,x,y}}});
      if(op.mode==='hold')send(e.kind.endsWith('_start')?'start':'end');else{send('start');send('end');}
    }
    assert.equal(events.at(-1)?.kind,e.kind,`${input} emits ${e.kind}`);
    assert.equal(events.at(-1)?.payload.cueId,op.cueId);
    assert.equal(events.at(-1)?.atMs,now);
  }
  const scored=scoreLog(tables.jobs,plugin,events,task);
  assert.equal(scored.valid,true,JSON.stringify(scored));assert.ok(scored.quality>=1.22,JSON.stringify(scored));
  assert.ok(plugin.score(events,task).orders.every(o=>o.served&&o.completeRecipe));
  assert.equal(events.length,solution(task).length);assert.equal(events.at(-1).kind,'serve');
  assert.ok(events.at(-1).atMs>=plugin.minDurationS(task)*1000);
  assert.ok(events.length<=2000&&events.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));
  assert.ok(Buffer.byteLength(JSON.stringify({taskId:'\u0000'.repeat(160),reqId:'\u0000'.repeat(160),events}))<=262144);
  mount.dispose();mount.dispose();return scored;
}

test('G4eFU coffee nominal plans reserve one pointer across holds, seeds, ranks and waves',()=>{
  for(const seed of ['browser:ca_phe','single-pointer','six',0,19,-1])for(const rank of ['hoc_viec','tho','tho_ca','chu']){
    const task=plugins[1].makeTask(seed,rank,rank==='chu'?{mode:'counter'}:{});
    assert.equal(task.jobId,'ca_phe');exclusiveHolds(task);
    for(const second of task.params.operations.filter(o=>o.kind==='second')){
      const bloom=task.params.operations.find(o=>o.cueId===second.bloomCueId),elapsed=second.startAtMs-bloom.targetAtMs;
      assert.ok(elapsed>=second.bloomTol.perfect.min&&elapsed<=second.bloomTol.perfect.max,'bloom stays in its perfect window');
    }
  }
});
for(const rank of ['tho_ca','chu'])for(const phins of [1,6])for(const foodId of ['ca_phe','bac_xiu','ca_phe_muoi'])for(const input of ['keyboard','touch']){
  test(`G4eFU ${input}: ${rank} ${phins} phin ${foodId} through mount and G0`,()=>{
    // Exercise both sizes at the trusted ranks without adding a task/context key.
    const tuning=structuredClone(tables.jobs_food);tuning.jobs.ca_phe.ranks.tho_ca.phins=[phins,phins];
    const plugin=createCaPhePlugin({tables,catalog,tuning});
    const task=plugin.makeTask('browser:ca_phe',rank,{mode:rank==='chu'?'counter':'shift',foodIds:[foodId]});
    assert.equal(task.params.limits.phins,phins);exclusiveHolds(task);play(plugin,task,input);
  });
}
for(const input of ['keyboard','touch'])test(`G4eFU ${input}: 40 nem, two pans, no pointer hold overlap, through mount and G0`,()=>{
  const task=plugins[0].makeTask('browser:nem_cua_be','tho_ca',{coOrder:40});
  assert.equal(task.orders.length,40);assert.equal(task.params.limits.pans,2);exclusiveHolds(task);play(plugins[0],task,input);
});
