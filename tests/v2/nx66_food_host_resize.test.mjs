import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createFoodHud, foodLayout } from '../../js/jobs4/food/hud.js';
import { foodEnvironment } from './fixtures/nx66/environment.mjs';
import { cookingModel } from './fixtures/nx66/model.mjs';

const look=JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs_food_look.json',import.meta.url)));
const event=(type,props={})=>Object.assign(new Event(type,{cancelable:true}),props);
function setup(t,width=390,height=844,model=cookingModel(look)) {
  const e=foodEnvironment(width,height);
  const trackedLook={...look,get frame(){e.counts.layoutReads++;return look.frame;}};
  const hud=createFoodHud({...e,look:trackedLook,profile:'T1'});
  t.after(()=>{hud.dispose();e.cleanup();});
  assert.equal(hud.ok,true);hud.setState(model);
  return {e,hud};
}
function checkRects(hud,width,height,message='layout matches current host') {
  const expected=foodLayout({width,height,leftHanded:hud.state.accessibility.leftHanded,jobId:hud.state.jobId,look});
  assert.deepEqual(hud.layout,expected,message);
  if(!expected)return;
  for(const key of ['rail','gauges','work','tabs','hint','job','quality','timer','leave']) {
    const el=hud.element.querySelector('.food-'+key),r=expected[key];
    assert.ok(el,key);
    assert.deepEqual([el.style.left,el.style.top,el.style.width],[r.x+'px',r.y+'px',r.w+'px'],key+' position');
    if(key==='quality'){assert.equal(el.style.height,'auto');continue;}
    const b=el.getBoundingClientRect();assert.deepEqual([b.left,b.top,b.width,b.height],[r.x,r.y,r.w,r.h],key+' DOM rectangle');
  }
  for(const c of hud.state.controls.filter(c=>c.id.startsWith('R'))) {
    const el=hud.element.querySelector(`[data-food-control="${c.id}"]`),r=expected.controls[c.id],b=el.getBoundingClientRect();
    assert.deepEqual([b.left,b.top,b.width,b.height],[r.x,r.y,r.w,r.h],c.id+' DOM rectangle');
    assert.ok(b.width>=44&&b.height>=44,c.id+' hit target');
  }
}
function stable(e,hud) {
  const before=hud.layout,writes=e.counts.styleWrites,reads=e.counts.hostReads,plans=e.counts.layoutReads;
  for(let i=0;i<10;i++){hud.update(1100+i);assert.strictEqual(hud.layout,before,'stable update keeps layout identity');}
  assert.equal(e.counts.styleWrites-writes,0,'ten stable updates make zero style writes');
  assert.equal(e.counts.hostReads-reads,10,'each update measures the host once, including null layouts');
  assert.equal(e.counts.layoutReads-plans,0,'stable updates do not call foodLayout');
}

test('NX66 fixed-width height-only host resize updates layout and positioned DOM without window.resize',t=>{
  const {e,hud}=setup(t);checkRects(hud,390,844);
  e.setBounds(390,600);hud.update(1001);
  checkRects(hud,390,600,'NX66 height-only: layout must use 390x600 host bounds');
  stable(e,hud);
});

test('NX66 host width, mode boundaries, collapsed/expanded and zero-to-valid match foodLayout for all jobs and hands',t=>{
  const {e,hud}=setup(t);
  const sizes=[[450,844],[390,844],[390,600],[390,540],[390,844],[390,390],[391,390],[390,391],[844,390],[999,600],[1000,600],[1000,599],[1280,720],[0,0],[390,844]];
  for(const jobId of Object.keys(look.jobs))for(const leftHanded of [false,true]) {
    hud.setState(cookingModel(look,{jobId,accessibility:{leftHanded}}));
    for(const [w,h] of sizes){e.setBounds(w,h);hud.update(1001);checkRects(hud,w,h,`${jobId} ${leftHanded} ${w}x${h}`);}
  }
});

test('NX66 stable valid, tiny, zero and invalid hosts keep layout identity without writes or extra planning',t=>{
  const {e,hud}=setup(t);
  for(const [w,h] of [[390,844],[0.01,0.01],[0,0],[-1,600],[NaN,600],[390,NaN],[Infinity,600],[390,-Infinity],[undefined,600],[390,null],['390',600]]) {
    e.setBounds(w,h);hud.setState(cookingModel(look));checkRects(hud,w,h);stable(e,hud);
    e.setBounds(390,600);hud.update(1200);checkRects(hud,390,600,'invalid host recovers to finite geometry');
  }
});

test('NX66 update uses one measurement and applied dimensions with 0.1 tolerance and invalid transitions',t=>{
  const {e,hud}=setup(t),original=hud.layout;
  e.setBounds(390.0625,844.0625);const reads=e.counts.hostReads;hud.update(1001);
  assert.strictEqual(hud.layout,original,'sub-tolerance changes preserve identity');assert.equal(e.counts.hostReads-reads,1);
  e.setBounds(390.125,844.125);hud.update(1002);checkRects(hud,390.125,844.125);assert.notStrictEqual(hud.layout,original);
  for(const [w,h] of [[NaN,600],[Infinity,600],[-Infinity,600],[390,NaN],[390,Infinity],[0,0],[0.01,0.01],[0,0]]) {
    const before=e.counts.hostReads;e.setBounds(w,h);hud.update(1003);assert.equal(e.counts.hostReads-before,1,'changed update measures once');checkRects(hud,w,h);stable(e,hud);
  }
});

test('NX66 setState and window.resize still recompute, place new controls and preserve focus and handlers',t=>{
  const initial=cookingModel(look);initial.controls=initial.controls.filter(c=>c.id!=='R2');
  const {e,hud}=setup(t,390,844,initial),r1=hud.element.querySelector('[data-food-control="R1"]');r1.focus();
  const before=hud.layout;hud.setState(cookingModel(look));
  assert.notStrictEqual(hud.layout,before,'setState recomputes unchanged bounds');checkRects(hud,390,844);
  assert.ok(hud.element.querySelector('[data-food-control="R2"]').style.left,'new control is positioned');
  const buttons=hud.element.querySelectorAll('.food-control'),listeners=e.counts.listeners;
  let currentHeight=844;
  for(let i=0;i<5;i++) {
    const previous=hud.layout,reads=e.counts.hostReads;
    e.win.dispatchEvent(event('resize',{width:1,height:1}));
    assert.notStrictEqual(hud.layout,previous,'window resize always recomputes');assert.equal(e.counts.hostReads-reads,1,'event is not measured bounds');checkRects(hud,390,currentHeight);
    currentHeight=i%2?844:600;e.setBounds(390,currentHeight);hud.update(1001);checkRects(hud,390,currentHeight);
  }
  assert.deepEqual(hud.element.querySelectorAll('.food-control'),buttons);assert.equal(e.doc.activeElement,r1);assert.equal(e.counts.listeners,listeners);
  const actions=e.intents.length;r1.click();assert.equal(e.intents.length-actions,1,'one click produces one action');stable(e,hud);
});

test('NX66 job and handedness changes update geometry while retaining the focused control',t=>{
  const {e,hud}=setup(t),r1=hud.element.querySelector('[data-food-control="R1"]');r1.focus();
  for(const jobId of ['banh_mi_que','ca_phe','banh_da_cua'])for(const leftHanded of [true,false]) {
    const previous=hud.layout;hud.setState(cookingModel(look,{jobId,accessibility:{leftHanded}}));
    assert.notStrictEqual(hud.layout,previous);checkRects(hud,390,844);assert.equal(e.doc.activeElement,r1);
    assert.equal(hud.element.querySelector('[data-food-control="R1"]'),r1);stable(e,hud);
  }
});

test('NX66 geometry changes retain held work and pending moves without duplicate handlers',t=>{
  const {e,hud}=setup(t);
  hud.work.dispatchEvent(event('pointerdown',{pointerId:7,clientX:50,clientY:300}));
  for(const [w,h] of [[390,600],[844,390],[1280,720],[390,844]]){e.setBounds(w,h);hud.update(1001);}
  assert.deepEqual(e.intents.map(i=>i.value?.phase),['start']);
  hud.work.dispatchEvent(event('pointermove',{pointerId:7,clientX:60,clientY:310}));hud.update(1002);
  hud.work.dispatchEvent(event('pointerup',{pointerId:7,clientX:60,clientY:310}));
  hud.work.dispatchEvent(event('lostpointercapture',{pointerId:7}));
  assert.deepEqual(e.intents.map(i=>i.value?.phase),['start','move','end']);
});

test('NX66 cue, order, station, enable changes, blur and disposal cancel held work once',async t=>{
  for(const reason of ['cue','order','station','enable','blur','dispose'])await t.test(reason,t=>{
    const {e,hud}=setup(t),old=hud.state;
    hud.work.dispatchEvent(event('pointerdown',{pointerId:9,clientX:50,clientY:300}));
    hud.work.dispatchEvent(event('pointermove',{pointerId:9,clientX:60,clientY:310}));
    if(reason==='blur')e.win.dispatchEvent(new Event('blur'));
    else if(reason==='dispose')hud.dispose();
    else {
      const next=cookingModel(look);
      if(reason==='cue')next.cueId='c2';if(reason==='order')next.orderId='o2';if(reason==='station')next.stationId='chan_bat';
      if(reason==='enable')next.controls=next.controls.map(c=>c.id==='work'?{...c,enabled:false}:c);
      hud.setState(next);
    }
    hud.work.dispatchEvent(event('pointerup',{pointerId:9}));e.win.dispatchEvent(new Event('blur'));hud.update(1001);hud.dispose();hud.dispose();
    assert.deepEqual(e.intents.map(i=>i.value?.phase),['start','cancel'],reason+' cancels exactly once');
    assert.deepEqual([e.intents[1].cueId,e.intents[1].orderId,e.intents[1].stationId],[old.cueId,old.orderId,old.stationId]);
    e.cleanup();assert.equal(e.counts.listeners,0,'all listeners removed');
  });
});

test('NX66 multiple HUDs retain the shared CSS lease until the final disposal',t=>{
  const {e,hud}=setup(t),root=e.doc.createElement('main'),other=createFoodHud({...e,root,look,profile:'T1'});
  t.after(()=>other.dispose());other.setState(cookingModel(look));
  const links=()=>e.doc.head.querySelectorAll('[data-food-css]');assert.equal(links().length,1);const link=links()[0];
  hud.dispose();assert.equal(links()[0],link);other.update(1001);assert.ok(other.layout);
  other.dispose();other.dispose();assert.equal(links().length,0);
});
