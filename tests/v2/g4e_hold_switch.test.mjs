import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,solution} from './g4e_rules.test.mjs';
import {scoreLog} from '../../js/shared/v2/jobs_api.js';
import {createCaPhePlugin} from '../../js/shared/v2/jobs/food/ca_phe.js';
import {createFoodRecipePlugin} from '../../js/shared/v2/jobs/food/nem_cua_be.js';
import {mountCaPhe} from '../../js/jobs4/food/ca_phe.js';

const {tables,catalog}=setup(),tuning=structuredClone(tables.jobs_food);
tuning.jobs.ca_phe.ranks.tho_ca.phins=[6,6];
const options={tables,catalog,tuning},plugin=createCaPhePlugin(options);
const task=plugin.makeTask('hold-switch','tho_ca',{foodIds:['ca_phe_muoi']});
const routes=[
  {name:'E to phin 2',phin:1,steps:['KeyE']},
  {name:'Q to phin 6',phin:5,steps:['KeyQ']},
  {name:'tab 2',phin:1,steps:[1]},
  {name:'R1 to phin 2',phin:1,steps:['R1']},
  {name:'tab 4 then R1 to phin 5',phin:4,steps:[3,'R1']},
  {name:'tab 4 then R1 twice to phin 6',phin:5,steps:[3,'R1','R1']}
];

class Root extends EventTarget {
  constructor(){super();this.dataset={};this.tabIndex=-1;this.ownerDocument=new EventTarget();this.ownerDocument.defaultView=new EventTarget();}
  focus(){} contains(){return false;}
}

// A deliberately overlapping BASE-style plan, built and sealed by the public
// factory. This is a regression scenario, not an archived historical task.
const legacyPlugin=createFoodRecipePlugin('ca_phe',options,h=>{
  Object.assign(h.task.params.limits,structuredClone(task.params.limits));
  const orders=new Map(task.orders.map(o=>[o.id,h.addOrder(structuredClone(task.params.orderMeta[o.id]))]));
  const hold=task.params.operations.find(o=>o.orderId==='o1'&&o.kind==='tamp');
  for(const original of task.params.operations){
    const {cueId,orderId,...op}=structuredClone(original);
    if(orderId==='o2'&&op.kind==='grounds')op.targetAtMs=hold.startAtMs+hold.durationMs/2;
    h.add(orders.get(orderId),op);
  }
});
const legacyTask=legacyPlugin.makeTask('hold-switch','tho_ca',{foodIds:['ca_phe_muoi']});

function exercise(p,t,kind,input,route,offset,{quickRelease=false,hudCancel=false,frameAfterSwitch=false}={}){
  const root=new Root(),events=[],byId=new Map(t.params.operations.map(o=>[o.cueId,o]));
  const hold=t.params.operations.find(o=>o.orderId==='o1'&&o.kind===kind),gap=t.params.limits.minActionGapMs;
  const label=`${input} ${kind}, ${route.name}, switch +${offset}ms`;
  let now=0,hudHolding=false;
  const dispatch=(type,props)=>{const e=new Event(type,{cancelable:true});Object.assign(e,props);root.dispatchEvent(e);};
  const key=(code,type='keydown')=>dispatch(type,{code});
  const tabs=value=>dispatch('food-action',{detail:{kind:'tabs',value}});
  const work=(op,phase,x=.5)=>dispatch('food-action',{detail:{kind:'work',cueId:op.cueId,orderId:op.orderId,stationId:op.stationId,value:{phase,x,y:.5}}});
  const presentation={layout:{work:{w:544,h:238}},
    setState(s){
      const old=this.state;this.state=s;
      // G4b releases its captured pointer when the displayed cue changes.
      if(hudCancel&&hudHolding&&old?.cueId!==s.cueId){hudHolding=false;work(hold,'cancel');}
    },setOrders(){},setStation(){},addServing(){return {};},removeServing(){},update(){},dispose(){}
  };
  const mount=mountCaPhe({root,task:t,catalog,presentation,clock:{now:()=>now},emit:e=>events.push(e)});
  assert.equal(mount.ok,true);
  const advance=at=>{assert.ok(at>=now,label+' clock is monotonic');now=at;mount.update(now);};
  const r1=()=>{
    const s=presentation.state;
    assert.equal(s.controls.find(c=>c.id==='R1').enabled,true,label+' R1 is available');
    dispatch('food-action',{detail:{kind:'btn',cueId:s.cueId,orderId:s.orderId,stationId:s.stationId,value:'R1'}});
  };
  const select=phin=>{
    if(presentation.state.detail.pha_phin.activePhin===phin)return;
    if(input==='keyboard'){
      for(let i=0;i<6&&presentation.state.detail.pha_phin.activePhin!==phin;i++)key('KeyQ');
    }else{
      tabs(Math.min(phin,3));for(let i=3;i<phin;i++)r1();
    }
  };
  const release=()=>input==='keyboard'?key('Space','keyup'):work(hold,'end');
  const play=e=>{
    const op=byId.get(e.payload.cueId);
    if(op.cueId===hold.cueId&&e.kind.endsWith('_end')){release();release();return;}
    select(t.params.orderMeta[op.orderId].phin);
    assert.equal(presentation.state.cueId,op.cueId,label+' displays the requested cue');
    if(input==='keyboard'){
      if(op.mode==='hold')key('Space',e.kind.endsWith('_start')?'keydown':'keyup');
      else{
        if(op.metric==='ratio')for(let i=0;i<Math.round(op.target*100);i++){key('BracketRight');key('BracketRight','keyup');}
        // Enter remains usable while the original Space key is down.
        key('Enter');key('Enter','keyup');
      }
    }else if(op.mode==='hold')work(op,e.kind.endsWith('_start')?'start':'end');
    else{
      const x=op.metric==='ratio'?op.target:op.kind==='drip'?(op.target-op.valueSchema.min)/(op.valueSchema.max-op.valueSchema.min):.5;
      work(op,'start',x);work(op,'end',x);
    }
    assert.equal(events.at(-1)?.kind,e.kind,label+' emits '+e.kind);
    assert.equal(events.at(-1)?.payload.cueId,op.cueId,label);
  };
  try{
    for(const e of solution(t)){
      // A canceled cue stays unfinished. Leave phin 1 alone after this attempt;
      // the other five phins still complete real recipes through the mount.
      if(e.atMs>hold.startAtMs&&t.params.orderMeta[e.payload.orderId].phin===0&&e.payload.cueId!==hold.cueId)continue;
      if(e.payload.cueId===hold.cueId&&e.kind.endsWith('_end')){
        // Also exercise key-up / touch release as the first notification after
        // the switch, without an intervening update to drain cancellations.
        assert.ok(e.atMs>=now,label);now=e.atMs;
      }else advance(e.atMs);
      play(e);
      if(e.payload.cueId!==hold.cueId||!e.kind.endsWith('_start'))continue;
      hudHolding=input==='touch';advance(e.atMs+offset);
      for(const step of route.steps){if(typeof step==='number')tabs(step);else if(step==='R1')r1();else key(step);}
      assert.equal(presentation.state.detail.pha_phin.activePhin,route.phin,label);
      if(quickRelease){release();release();advance(e.atMs+gap);}
      // A frame between switching and the overlapping action represents the
      // normal mount update loop, keeping both real events a legal gap apart.
      else if(frameAfterSwitch)advance(e.atMs+Math.max(gap,offset));
    }
    const attempt=events.filter(e=>e.payload.cueId===hold.cueId);
    assert.equal(attempt.filter(e=>e.kind===kind+'_start').length,1,label+' has one start');
    const terminal=attempt.filter(e=>e.kind===kind+'_end'||e.kind===kind+'_cancel');
    assert.equal(terminal.length,1,label+' has exactly one end or cancel');
    assert.ok(terminal[0].atMs>=hold.startAtMs+gap,label+' preserves the event gap');
    const open=new Set();
    for(const e of events){
      const id=e.payload.cueId;
      if(e.kind.endsWith('_start')){assert.equal(open.has(id),false,label+' has no duplicate start');open.add(id);}
      if(e.kind.endsWith('_end')||e.kind.endsWith('_cancel'))assert.equal(open.delete(id),true,label+' terminal matches a start');
    }
    assert.equal(open.size,0,label+' has no orphan starts before disposal');
    assert.equal(events.at(-1).kind,'serve');
    assert.ok(events.at(-1).atMs>=p.minDurationS(t)*1000);
    const scored=scoreLog(tables.jobs,p,events,t);
    assert.equal(scored.valid,true,label+' '+JSON.stringify(scored));
    assert.ok(p.score(events,t).orders.some(o=>o.served&&o.completeRecipe));
    mount.dispose();mount.dispose();assert.equal(events.filter(e=>e.payload.cueId===hold.cueId).length,2,label+' disposal adds no duplicate');
  }finally{mount.dispose();}
}

for(const kind of ['tamp','bloom','second','foam'])for(const input of ['keyboard','touch']){
  test(`G4eFUFU ${input}: ${kind} survives every phin switch with one terminal and a G0-valid log`,()=>{
    const hold=task.params.operations.find(o=>o.orderId==='o1'&&o.kind===kind),gap=task.params.limits.minActionGapMs;
    for(const route of routes)for(const offset of [0,gap-1,gap,hold.durationMs/2])exercise(plugin,task,kind,input,route,offset);
  });
}
for(const input of ['keyboard','touch']){
  test(`G4eFUFU ${input}: BASE-style overlapping plan closes the off-phin hold and passes G0`,()=>{
    const hold=legacyTask.params.operations.find(o=>o.orderId==='o1'&&o.kind==='tamp');
    const other=legacyTask.params.operations.find(o=>o.orderId==='o2'&&o.kind==='grounds');
    assert.ok(other.targetAtMs>hold.startAtMs&&other.targetAtMs<hold.targetAtMs,'another phin acts during the hold');
    assert.equal(scoreLog(tables.jobs,legacyPlugin,solution(legacyTask),legacyTask).valid,true);
    exercise(legacyPlugin,legacyTask,'tamp',input,routes[3],0,{frameAfterSwitch:true});
  });
  test(`G4eFUFU ${input}: immediate release and repeated switches retry a rejected cancel once`,()=>{
    exercise(plugin,task,'foam',input,{name:'repeated tabs and R1',phin:5,steps:[1,3,'R1','R1',1,3,'R1','R1']},0,{quickRelease:true,hudCancel:input==='touch'});
  });
}
