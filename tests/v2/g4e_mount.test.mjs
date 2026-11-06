import test from 'node:test';
import assert from 'node:assert/strict';
import {mountNemCuaBe} from '../../js/jobs4/food/nem_cua_be.js';
import {mountCaPhe} from '../../js/jobs4/food/ca_phe.js';
import {setup,solution,retime} from './g4e_rules.test.mjs';
import {replayLog} from './harness.mjs';
class WatchedTarget extends EventTarget{
  constructor(){super();this.registered=new Map();}
  addEventListener(k,f,o){super.addEventListener(k,f,o);if(!this.registered.has(k))this.registered.set(k,new Set());this.registered.get(k).add(f);}
  removeEventListener(k,f,o){super.removeEventListener(k,f,o);this.registered.get(k)?.delete(f);}
  count(){return [...this.registered.values()].reduce((s,v)=>s+v.size,0);}
}
export class Target{
  constructor(){this.listeners=new Map();this.dataset={};this.ownerDocument=new WatchedTarget();this.ownerDocument.defaultView=new WatchedTarget();this.focused=0;this.tabIndex=-1;}
  addEventListener(k,f){if(!this.listeners.has(k))this.listeners.set(k,new Set());this.listeners.get(k).add(f);}
  removeEventListener(k,f){this.listeners.get(k)?.delete(f);}
  dispatchEvent(e){for(const f of [...this.listeners.get(e.type)||[]])f(e);return true;}
  focus(){this.focused++;this.ownerDocument.activeElement=this;}contains(){return false;}count(){return [...this.listeners.values()].reduce((s,v)=>s+v.size,0);}
  setAttribute(){}removeAttribute(){}getAttribute(){return null;}
}
function ports(task){
  const root=new Target(),events=[],states=[];let now=0,disposed=0;
  const presentation={setStation(){return {ok:true};},setOrders(){},setState(s){this.state=s;states.push(s);},addServing(){return {id:1};},removeServing(){},update(){},dispose(){disposed++;}};
  return {root,events,states,presentation,clock:{now:()=>now},setNow:n=>now=n,disposals:()=>disposed};
}
const {tables,catalog,plugins}=setup();
for(const [i,mount]of [mountNemCuaBe,mountCaPhe].entries()){
  test('G4e '+plugins[i].id+' a quick physical release cancels at its real time and permits a retry',()=>{
    const p=plugins[i],task=p.makeTask('quick-release','hoc_viec',{mode:'lesson'}),log=solution(task),h=ports(task),m=mount({...h,task,catalog,emit:e=>h.events.push(e),onExit(){}});
    const index=log.findIndex(e=>e.kind.endsWith('_start')),start=log[index],end=log[index+1];assert.ok(end.kind.endsWith('_end'));h.presentation.layout={work:{w:600,h:400}};
    const canonical=e=>{h.setNow(e.atMs);m.update(e.atMs);h.root.dispatchEvent({type:'food-action',detail:{kind:e.kind,...e.payload}});};
    const work=(phase,at,value={x:.5,y:.5})=>{h.setNow(at);m.update(at);h.root.dispatchEvent({type:'food-action',detail:{kind:'work',...start.payload,value:{phase,...value}}});};
    for(const e of log.slice(0,index))canonical(e);
    work('start',start.atMs);work('end',start.atMs+50);
    assert.equal(h.events.at(-1).kind,start.kind.replace(/_start$/,'_cancel'));assert.equal(h.events.at(-1).atMs,start.atMs+50);
    work('start',start.atMs+120);work('end',end.atMs,end.payload.value?{x:.5+end.payload.value.dx/600,y:.5+end.payload.value.dy/400}:undefined);
    for(const e of log.slice(index+2))canonical(e);
    const result=replayLog(tables,p,task,h.events);assert.equal(result.valid,true,JSON.stringify(result));assert.ok(p.score(h.events,task).orders[0].completeRecipe);
    m.dispose();assert.equal(h.root.count()+h.root.ownerDocument.defaultView.count(),0);
  });
  test('G4e '+plugins[i].id+' original task food-action bridge produces replayable measured logs',()=>{
    const p=plugins[i],task=p.makeTask('mount','tho_ca',{}),h=ports(task),m=mount({...h,task,catalog,emit:e=>h.events.push(e),onExit(){}});
    assert.equal(typeof m.update,'function');assert.ok(h.root.focused);
    for(const e of solution(task)){
      h.setNow(e.atMs);m.update(e.atMs);
      h.root.dispatchEvent({type:'food-action',detail:{kind:e.kind,...e.payload}});
    }
    assert.deepEqual(h.events,solution(task));assert.equal(replayLog(tables,p,task,h.events).valid,true);assert.ok(h.states.every(s=>s.jobId===task.jobId));
    m.dispose();m.dispose();assert.equal(h.root.count(),0);assert.equal(h.root.ownerDocument.defaultView.count(),0);assert.equal(h.root.ownerDocument.count(),0);assert.equal(h.disposals(),1);
  });
  test('G4e '+plugins[i].id+' keyboard/touch holds, mirror, blur/cancel, reduced motion and disposal',()=>{
    const p=plugins[i],task=p.makeTask('lifecycle','hoc_viec',{mode:'lesson'}),h=ports(task);
    h.root.dataset.foodLeftHanded='true';h.root.dataset.foodTapToHold='true';h.root.dataset.foodReducedMotion='true';
    let exited=0;const m=mount({...h,task,catalog,emit:e=>h.events.push(e),onExit:()=>exited++});
    const log=solution(task),hold=log.findIndex(e=>e.kind.endsWith('_start'));
    for(const e of log.slice(0,hold)){h.setNow(e.atMs);m.update(e.atMs);h.root.dispatchEvent({type:'food-action',detail:{kind:e.kind,...e.payload}});}
    const e=log[hold];h.setNow(e.atMs);m.update(e.atMs);h.root.dispatchEvent({type:'keydown',code:'Space',repeat:false,preventDefault(){}});
    h.setNow(e.atMs+10);h.root.ownerDocument.defaultView.dispatchEvent(new Event('blur'));assert.ok(h.events.at(-1).kind.endsWith('_cancel'));
    assert.equal(h.presentation.state.accessibility.leftHanded,true);assert.equal(h.presentation.state.accessibility.reducedMotion,true);
    h.setNow(e.atMs+700);m.update(e.atMs+700);h.root.dispatchEvent({type:'food-action',detail:{kind:'work',cueId:e.payload.cueId,orderId:e.payload.orderId,stationId:e.payload.stationId,value:{phase:'start',x:.5,y:.5}}});
    h.setNow(e.atMs+1400);h.root.dispatchEvent({type:'food-action',detail:{kind:'work',...e.payload,value:{phase:'cancel',x:.5,y:.5}}});
    h.root.dispatchEvent({type:'keydown',code:'Escape',preventDefault(){}});assert.equal(exited,1);
    m.dispose();m.dispose();const n=h.events.length;h.root.dispatchEvent({type:'food-action',detail:{kind:'work',...e.payload}});assert.equal(h.events.length,n);assert.equal(h.root.count(),0);assert.equal(h.root.ownerDocument.defaultView.count(),0);assert.equal(h.root.ownerDocument.count(),0);assert.equal(h.disposals(),1);
  });
  test('G4e '+plugins[i].id+' complete recipes use measured work gestures with both hand settings',()=>{
    const p=plugins[i],foods=p.id==='ca_phe'?['ca_phe','bac_xiu','ca_phe_muoi']:['nem_cua_be'];
    for(const foodId of foods)for(const left of [false,true]){
      const task=p.makeTask('physical-'+foodId,'hoc_viec',{mode:'lesson',foodIds:[foodId]}),h=ports(task);
      h.root.dataset.foodLeftHanded=String(left);h.root.dataset.foodTapToHold='true';h.root.dataset.foodReducedMotion='true';
      h.presentation.layout={work:{w:600,h:400}};
      const m=mount({...h,task,catalog,emit:e=>h.events.push(e),onExit(){}});
      for(const e of solution(task)){
        const op=task.params.operations.find(o=>o.cueId===e.payload.cueId);h.setNow(e.atMs);m.update(e.atMs);
        assert.equal(h.presentation.state.cueId,op.cueId,'the visible operation supplies the action');
        let x=.5,y=.5;
        if(op.mode==='tap'){
          if(op.metric==='ratio')x=op.target;
          else if(op.kind==='crab')x=(op.target+.5)/3;
          else if(op.kind==='cut')x=op.target/task.params.limits.cutsPerRoll;
          else if(op.kind==='drip')x=(op.target-op.valueSchema.min)/(op.valueSchema.max-op.valueSchema.min);
          if(left)x=1-x;
        }
        if(e.kind.endsWith('_end')&&op.metric==='gesture'){
          const v=e.payload.value;x+=v.dx/600*(left?-1:1);y+=v.dy/400;
        }
        const send=phase=>h.root.dispatchEvent({type:'food-action',detail:{kind:'work',cueId:op.cueId,orderId:op.orderId,stationId:op.stationId,value:{phase,x,y}}});
        if(op.mode==='hold')send(e.kind.endsWith('_start')?'start':'end');else{send('start');send('end');}
      }
      const scored=replayLog(tables,p,task,h.events);assert.equal(scored.valid,true,JSON.stringify({foodId,left,scored}));assert.ok(scored.quality>=1.22);
      assert.equal(h.events.length,solution(task).length);assert.ok(p.score(h.events,task).orders.every(o=>o.completeRecipe));
      m.dispose();assert.equal(h.root.count(),0);assert.equal(h.root.ownerDocument.defaultView.count(),0);
    }
  });
}
test('G4e tap-to-hold keyboard toggles the same measured folding start/end and restores focus',()=>{
  const p=plugins[0],task=p.makeTask('tap-toggle','hoc_viec',{mode:'lesson'}),h=ports(task),previous={calls:0,focus(){this.calls++;}};
  h.root.ownerDocument.activeElement=previous;h.root.dataset.foodTapToHold='true';
  const m=mountNemCuaBe({...h,task,catalog,emit:e=>h.events.push(e),onExit(){}}),log=solution(task),i=log.findIndex(e=>e.kind==='fold_start');
  for(const e of log.slice(0,i)){h.setNow(e.atMs);m.update(e.atMs);h.root.dispatchEvent({type:'food-action',detail:{kind:e.kind,...e.payload}});}
  h.setNow(log[i].atMs);m.update(log[i].atMs);h.root.dispatchEvent({type:'keydown',code:'Space',preventDefault(){}});h.root.dispatchEvent({type:'keyup',code:'Space',preventDefault(){}});
  assert.equal(h.events.at(-1).kind,'fold_start');
  h.setNow(log[i+1].atMs);m.update(log[i+1].atMs);h.root.dispatchEvent({type:'keydown',code:'Space',preventDefault(){}});
  assert.equal(h.events.at(-1).kind,'fold_end');assert.equal(p.score(h.events,task).valid,true);
  m.dispose();m.dispose();assert.equal(previous.calls,1);assert.equal(h.root.tabIndex,-1);
});
test('G4e mirrored touch measures the slider and never records pointermove streams',()=>{
  const p=plugins[0],task=p.makeTask('mirror','tho',{}),h=ports(task);h.root.dataset.foodLeftHanded='true';
  const m=mountNemCuaBe({...h,task,catalog,emit:e=>h.events.push(e),onExit(){}}),op=task.params.operations[0],cue=task.cues[0];
  h.setNow(cue.targetAtMs);m.update(cue.targetAtMs);
  const intent=phase=>({type:'food-action',detail:{kind:'work',cueId:cue.id,orderId:cue.orderId,stationId:cue.stationId,value:{phase,x:.25,y:.5}}});
  h.root.dispatchEvent(intent('start'));for(let i=0;i<500;i++)h.root.dispatchEvent(intent('move'));h.root.dispatchEvent(intent('end'));
  assert.equal(op.kind,'ratio');assert.equal(h.events.length,1);assert.equal(h.events[0].payload.value,.75);assert.equal(p.score(h.events,task).valid,true);m.dispose();
});
test('G4e feedback playback failure cannot change emitted evidence',()=>{
  const p=plugins[1],task=p.makeTask('no-sound','hoc_viec',{mode:'lesson'}),h=ports(task);h.presentation.setState=function(s){this.state=s;throw Error('missing playback');};
  const m=mountCaPhe({...h,task,catalog,emit:e=>h.events.push(e),onExit(){}});
  for(const e of solution(task)){h.setNow(e.atMs);m.update(e.atMs);h.root.dispatchEvent({type:'food-action',detail:{kind:e.kind,...e.payload}});}
  assert.equal(replayLog(tables,p,task,h.events).valid,true);m.dispose();
});
test('G4e CSS leases and serving handles are owned, shared and released exactly once',()=>{
  const task=plugins[0].makeTask('resources','hoc_viec',{}),a=ports(task),b=ports(task),links=new Set(),handles=new Set();
  b.root.ownerDocument=a.root.ownerDocument;const doc=a.root.ownerDocument;
  doc.head={append(link){links.add(link);}};doc.createElement=tag=>{assert.equal(tag,'link');return {remove(){assert.equal(links.delete(this),true);}};};
  for(const h of [a,b]){
    h.presentation.addServing=()=>{const v={};handles.add(v);return v;};
    h.presentation.removeServing=v=>assert.equal(handles.delete(v),true);
  }
  const first=mountNemCuaBe({...a,task,catalog,emit(){},onExit(){}}),second=mountNemCuaBe({...b,task,catalog,emit(){},onExit(){}});
  assert.equal(links.size,1);assert.equal(handles.size,2);assert.match([...links][0].href,/\/css\/v2\/food_nem_cua_be\.css$/);
  first.dispose();first.dispose();assert.equal(links.size,1);assert.equal(handles.size,1);
  second.dispose();second.dispose();assert.equal(links.size,0);assert.equal(handles.size,0);assert.equal(a.disposals(),1);assert.equal(b.disposals(),1);
  assert.equal(a.root.count()+b.root.count()+doc.count()+doc.defaultView.count(),0);
});
test('G4e dry paper and a wrong fold can be repaired with measured time while retaining both misses',()=>{
  const p=plugins[0],task=p.makeTask('repair-paper','hoc_viec',{mode:'lesson'}),h=ports(task),m=mountNemCuaBe({...h,task,catalog,emit:e=>h.events.push(e),onExit(){}});
  const send=e=>{h.setNow(e.atMs);m.update(e.atMs);h.root.dispatchEvent({type:'food-action',detail:{kind:e.kind,...e.payload}});};
  const repair=at=>{h.setNow(at);m.update(at);h.root.dispatchEvent({type:'keydown',code:'Space',preventDefault(){}});h.root.dispatchEvent({type:'keyup',code:'Space',preventDefault(){}});};
  let wrongFold=null;
  for(const original of solution(task)){
    const e=structuredClone(original);
    if(e.kind==='paper')e.payload.value='dry';
    if(e.kind==='fold_end'&&!wrongFold){wrongFold=e.payload.cueId;e.payload.value={dx:task.params.limits.minSwipePx,dy:0};}
    send(e);
    if(e.kind==='paper')repair(e.atMs+task.params.limits.cueLeadMs);
    if(e.kind==='fold_end'&&e.payload.cueId===wrongFold){
      repair(e.atMs+task.params.limits.cueLeadMs);
      send({...original,kind:'fold_start',atMs:e.atMs+task.params.limits.cueLeadMs*2,payload:{cueId:e.payload.cueId,orderId:e.payload.orderId,stationId:e.payload.stationId}});
      send({...original,atMs:e.atMs+task.params.limits.cueLeadMs*3});
    }
  }
  const result=p.score(h.events,task);assert.equal(replayLog(tables,p,task,h.events).valid,true);assert.ok(result.orders[0].served&&result.orders[0].completeRecipe);
  assert.equal(h.events.filter(e=>e.kind==='paper_replace').length,2);assert.equal(result.beats.find(b=>b.cueId===wrongFold).grade,'miss');
  const paper=task.cues.find(c=>c.kind==='paper');assert.equal(result.beats.find(b=>b.cueId===paper.id).grade,'miss');assert.ok(result.quality<1.25);assert.ok(Math.abs(h.presentation.state.quality-result.quality)<1e-12);m.dispose();
});

for(const [i,mount]of [mountNemCuaBe,mountCaPhe].entries()){
  test('G4e '+plugins[i].id+' displayed grades follow measured fire, drip and foam deviations',()=>{
    const p=plugins[i],task=p.makeTask('display-measurements','hoc_viec',{mode:'lesson',foodIds:[p.id==='ca_phe'?'ca_phe_muoi':'nem_cua_be']}),log=solution(task);
    if(p.id==='nem_cua_be')log.find(e=>e.kind==='high_start').atMs+=2000;
    else{
      log.find(e=>e.kind==='drip').payload.value=task.params.limits.dripIntervalMs[0]/2;
      log.find(e=>e.kind==='foam_end').atMs+=Math.round(task.params.limits.foamDurationMs*.06);
    }
    log.sort((a,b)=>a.atMs-b.atMs);retime(task,log);
    const expected=p.score(log,task);assert.equal(expected.valid,true);assert.ok(expected.quality<1.25);
    const h=ports(task),m=mount({...h,task,catalog,emit:e=>h.events.push(e),onExit(){}});
    for(const e of log){h.setNow(e.atMs);m.update(e.atMs);h.root.dispatchEvent({type:'food-action',detail:{kind:e.kind,...e.payload}});}
    assert.deepEqual(h.events,log);assert.ok(Math.abs(h.presentation.state.quality-expected.quality)<1e-12,JSON.stringify({display:h.presentation.state.quality,expected:expected.quality}));
    if(p.id==='ca_phe')assert.match(h.presentation.state.gauges.find(g=>g.id==='drip').word,/Nhanh/);
    m.dispose();
  });
  test('G4e '+plugins[i].id+' early UI actions cannot poison reaction or passive wait evidence',()=>{
    const p=plugins[i],task=p.makeTask('guard-waits','hoc_viec',{mode:'lesson',foodIds:[p.id==='ca_phe'?'ca_phe':'nem_cua_be']}),log=solution(task),h=ports(task);
    const m=mount({...h,task,catalog,emit:e=>h.events.push(e),onExit(){}}),first=task.cues.find(c=>c.id===log[0].payload.cueId);
    h.setNow(first.visibleAtMs+119);m.update(h.clock.now());h.root.dispatchEvent({type:'food-action',detail:{kind:log[0].kind,...log[0].payload}});assert.equal(h.events.length,0);
    const wait=log.find(e=>e.kind===(p.id==='ca_phe'?'collect':'rest'));
    for(const e of log){
      if(e===wait){
        const cue=task.cues.find(c=>c.id===e.payload.cueId),early=cue.visibleAtMs+task.params.limits.minReactionMs,n=h.events.length;
        h.setNow(early);m.update(early);h.root.dispatchEvent({type:'food-action',detail:{kind:e.kind,...e.payload}});assert.equal(h.events.length,n,'passive sub-loop is unfinished');
      }
      h.setNow(e.atMs);m.update(e.atMs);h.root.dispatchEvent({type:'food-action',detail:{kind:e.kind,...e.payload}});
    }
    assert.deepEqual(h.events,log);assert.equal(replayLog(tables,p,task,h.events).valid,true);m.dispose();
  });
}
