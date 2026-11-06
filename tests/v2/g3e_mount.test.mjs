import test from 'node:test';
import assert from 'node:assert/strict';
import {mountWelder} from '../../js/jobs4/port/welder.js';
import {createWelderProps} from '../../js/jobs4/port/welder_props.js';
test('G3e disabled mount does no DOM, listeners, props or host work',()=>{
 const poison=new Proxy({},{get(){throw Error('disabled side effect');}});
 const m=mountWelder({enabled:false,task:poison,host:poison,root:poison});
 m.update();m.resize();m.dispose();m.dispose();assert.equal(m.root,null);assert.ok(Object.isFrozen(m));
 assert.equal(typeof createWelderProps,'function');
});
import {welderPlugin}from '../../js/shared/v2/jobs/port/welder.js';
import {loadTables,replayLog}from './harness.mjs';
import {replayWeld}from '../../js/shared/v2/jobs/port/weld_physics.js';
import {effects}from '../../js/shared/v2/needs.js';
import fs from 'node:fs';
import * as THREE from 'three';
export function environment(){
 const life={listeners:0,input:0,camera:0,releasedInput:0,releasedCamera:0,events:[],cancel:[]};let time=200;
 class Target extends EventTarget{addEventListener(t,f){life.listeners++;super.addEventListener(t,f);}removeEventListener(t,f){life.listeners--;super.removeEventListener(t,f);}}
 class El extends Target{
  constructor(tag,doc){super();this.tagName=tag;this.ownerDocument=doc;this.children=[];this.dataset={};this.style={setProperty:(k,v)=>this.style[k]=v};this.className='';this.hidden=false;this.classList={add:c=>this.className+=' '+c,remove:c=>this.className=this.className.replace(c,'')};}
  append(...list){for(const e of list){e.remove();this.children.push(e);e.parentNode=this;}}
  remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(e=>e!==this);this.parentNode=null;}}
  setAttribute(k,v){this[k]=v;}getBoundingClientRect(){return {left:0,top:0,width:390,height:844};}
  find(fn){return fn(this)?this:this.children.map(c=>c.find(fn)).find(Boolean);}
  querySelector(s){const match=s.match(/data-port-slot="([^"]+)/);return this.find(e=>match?e.dataset.portSlot===match[1]:e.tagName===s);}
  focus(){}setPointerCapture(){}releasePointerCapture(){}
 }
 const win=new Target();win.matchMedia=()=>Object.assign(new Target(),{matches:false});
 const doc={defaultView:win,documentElement:{dataset:{}}};doc.createElement=t=>new El(t,doc);doc.head=doc.createElement('head');
 const root=doc.createElement('main'),kit={render:{ShiftTimer:()=>doc.createElement('timer'),QualityMeter:()=>doc.createElement('meter'),MiniGameFrame:p=>{const n=doc.createElement('section');n.append(p.header,p.body);return n;}},update(){},ensureCss(){}};
 const opts={enabled:true,root,kit,profile:'T0',clock:{nowMs:()=>time},task:welderPlugin.makeTask(7,'tho',{jobsTable:loadTables().jobs}),
 input:{acquire(){life.input++;return {releaseHolds(){},release(){life.releasedInput++;}};}},camera:{acquire(){life.camera++;return {release(){life.releasedCamera++;}};}},
 host:{event:e=>life.events.push(e),cancel:r=>life.cancel.push(r)}};
 return {opts,doc,win,root,life,setTime:t=>time=t,evt:(t,p={})=>Object.assign(new Event(t,{cancelable:true,bubbles:true}),p)};
}
test('G3e mount leases, CSS, touch calibration, blur, pointercancel, Esc and remount release exactly once',()=>{
 for(const why of ['blur','pointercancel','escape','disconnect','abort']){
  const e=environment(),controller=new AbortController(),m=mountWelder({...e.opts,signal:controller.signal});
  assert.equal(e.doc.head.children.length,2);const work=m.root.find(n=>n.className==='pc-weld-work');
  e.setTime(500);work.dispatchEvent(e.evt('pointerdown',{pointerId:1,pointerType:'touch',button:0,clientX:20,clientY:478}));
  assert.equal(m.snapshot().recorder.held.length,1);const tip=work.find(n=>n.className==='pc-weld-tip');
  assert.equal(tip.style.top,'422px');assert.equal(m.snapshot().recorder.events[0].payload.y,0);
  m.resize({width:844,height:390});assert.equal(work.dataset.calibrated,'yes');
  if(why==='blur')e.win.dispatchEvent(e.evt('blur'));
  if(why==='pointercancel')work.dispatchEvent(e.evt('pointercancel'));
  if(why==='escape')e.win.dispatchEvent(e.evt('keydown',{key:'Escape'}));
  if(why==='disconnect')e.win.dispatchEvent(e.evt('disconnect'));
  if(why==='abort')controller.abort();
  assert.equal(m.snapshot().recorder.held.length,0);m.dispose();m.dispose();
  assert.equal(e.life.releasedInput,1);assert.equal(e.life.releasedCamera,1);assert.equal(e.life.listeners,0);assert.equal(e.doc.head.children.length,0);
  const again=mountWelder(e.opts);again.dispose();assert.equal(e.life.input,2);
 }
});
test('G3e whole scene and D5 rig ceilings include shared allocations and dispose idempotently',()=>{
 const task=welderPlugin.makeTask(7,'tho_ca',{jobsTable:loadTables().jobs});
 for(const profile of ['T3','T2','T2M','T1','T0']){
  const p=createWelderProps({profile,task}),s=p.stats();assert.ok(s.rigCalls<=4);assert.ok(s.rigTris<=(profile==='T0'?700:profile==='T1'?1600:profile==='T2M'?2800:5200));
  assert.ok(s.common.calls>0);if(profile==='T0'){assert.equal(s.particles,0);assert.equal(s.lights,0);}p.dispose();p.dispose();assert.equal(p.root.children.length,0);
 }
});
test('G3e injected shared materials survive disposal; T0/T1 curtains stay opaque',()=>{
 const task=welderPlugin.makeTask(7,'tho',{jobsTable:loadTables().jobs}),material=new THREE.MeshStandardMaterial();let disposed=0;
 material.addEventListener('dispose',()=>disposed++);
 const p=createWelderProps({profile:'T1',task,materialFactory:()=>({material,owned:false})});p.dispose();p.dispose();assert.equal(disposed,0);
 material.dispose();assert.equal(disposed,1);
 for(const profile of ['T0','T1']){const p=createWelderProps({profile,task});assert.equal(p.root.children.find(o=>o.name==='rig').material.transparent,false);p.dispose();}
});
function drive(e,m,trace){
 const work=m.root.find(n=>n.className==='pc-weld-work'),button=m.root.find(n=>n.className==='pc-weld-action');
 let p={x:0,y:0},held=false;
 let time=0;const update=t=>{while(time<t){time=Math.min(t,time+200);e.setTime(200+time);m.update();}m.update();};
 const pointer=(type,t)=>{update(t);const i=Math.min(m.snapshot().recorder.events.filter(v=>v.kind==='tap'&&v.payload.id==='inspect').length,e.opts.task.seams.length-1),L=e.opts.task.seams[i]?.lengthCm??150;
  work.dispatchEvent(e.evt(type,{pointerId:1,pointerType:'mouse',button:0,clientX:20+p.x/L*350,clientY:422+p.y/L*350}));};
 for(const v of trace.events){
  if(v.kind==='pt'){p=v.payload;if(held)pointer('pointermove',v.atMs);}
  else if(v.kind==='kd'){pointer('pointerdown',v.atMs-1);held=true;}
  else if(v.kind==='ku'){pointer('pointerup',v.atMs);held=false;}
  else{update(v.atMs);assert.equal(!!button.disabled,false);button.dispatchEvent(e.evt('click'));}
 }
 update(trace.events.at(-1).atMs+500);return m.snapshot();
}
test('G3e full production handlers resume stationary strokes and keep cold/low-needs scoring range',()=>{
 const fixtures=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url))),tables=loadTables();
 for(const weather of [{kind:'clear'},{kind:'cold',rain:true}])for(const trace of fixtures.main.filter(f=>f.rank==='tho'&&f.seed===7)){
  const e=environment(),actors=[],results=[];e.opts.host.actor=v=>actors.push(v);e.opts.host.result=v=>results.push(v);
  e.opts.task=welderPlugin.makeTask(trace.seed,trace.rank,{jobsTable:tables.jobs,weather,gameHour:21});
  const m=mountWelder({...e.opts,needsEffects:effects({hunger:0,energy:20})}),s=drive(e,m,trace);
  const score=replayLog(tables,welderPlugin,e.opts.task,s.recorder.events);
  assert.equal(score.valid,true,JSON.stringify(score));assert.ok(Math.abs(score.quality-trace.quality)<=.03);
  const {tick,pending,...replayed}=replayWeld(s.recorder.events,e.opts.task,{endMs:s.simulation.atMs});
  assert.equal(pending,0);assert.deepEqual(s.simulation.state,replayed);
  assert.ok(actors.some(v=>v.action==='grind'&&v.heavyTaskMul===.9));
  assert.equal(m.finish().valid,true);m.finish();assert.equal(results.length,1);m.dispose();
 }
});
test('G3e authoritative result replaces the labelled estimate even for an invalid completed shift',()=>{
 const e=environment(),updates=[];e.opts.kit.update=(node,p)=>updates.push(p);
 const m=mountWelder(e.opts);m.update({result:{quality:.8,valid:false,flags:['incomplete']}});
 assert.ok(updates.some(p=>p.quality===.8&&p.estimate===false&&p.label==='Kết quả'));m.dispose();
});
test('G3e live update pumps at most 30 substeps after a stall and retains backlog',()=>{
 const e=environment(),m=mountWelder(e.opts);e.setTime(60200);m.update();const a=m.snapshot().simulation;
 assert.ok(a.tick<=30);assert.equal(a.caughtUp,false);assert.equal(a.targetMs,59600);
 m.update();const b=m.snapshot().simulation;assert.ok(b.tick-a.tick<=30);assert.ok(b.atMs>a.atMs);assert.equal(b.caughtUp,false);m.dispose();
});
test('G3e pointercancel and blur extinguish a genuinely active arc immediately',()=>{
 const f=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url))).main[0],strike=f.events.find(v=>v.kind==='kd'&&v.payload.c==='arc').atMs;
 for(const why of ['pointercancel','blur']){
  const e=environment(),audio=[];e.opts.host.audio=v=>audio.push(v);const m=mountWelder(e.opts);
  const s=drive(e,m,{events:f.events.filter(v=>v.atMs<=strike+200)});
  assert.ok(s.recorder.held.some(v=>v.payload.c==='arc'));assert.equal(m.root.dataset.arc,'on');
  const target=why==='blur'?e.win:m.root.find(n=>n.className==='pc-weld-work');target.dispatchEvent(e.evt(why));
  assert.equal(m.snapshot().recorder.held.length,0);assert.equal(m.root.dataset.arc,'off');
  assert.ok(audio.some(v=>v.id==='sfx-weld-arc-loop'&&v.playing===false));m.dispose();
 }
});
test('G3e DOM bead preserves partial coverage and distinguishes even from offset travel',()=>{
 const fixtures=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url)));
 for(const [name,grade,word]of [['tho-1.25','good','✓ Đều'],['tho-1','warn','↗ Lệch']]){
  const f=fixtures.main.find(f=>f.name===name),strike=f.events.find(v=>v.kind==='kd'&&v.payload.c==='arc').atMs;
  const until=f.events.find(v=>v.atMs>strike&&v.kind==='pt'&&v.payload.x>=15).atMs;
  const e=environment(),m=mountWelder(e.opts),s=drive(e,m,{events:f.events.filter(v=>v.atMs<=until)});
  const chips=m.root.find(n=>n.className==='pc-weld-segments'),bead=m.root.find(n=>n.className==='pc-weld-bead');
  assert.equal(chips.children[0].dataset.grade,grade);assert.equal(chips.children[0].textContent,word);
  assert.equal(bead.children[0].dataset.grade,grade);
  const ranges=s.simulation.state.seams[0].segments[1].ranges;assert.ok(ranges.length);
  assert.ok(ranges[0][1]>10&&ranges[0][1]<20);
  const paint=bead.children[1].style['--weld-deposit'];
  assert.ok(paint.includes('var(--weld-bead-color)'));assert.ok(paint.endsWith('transparent 100%)'));
  assert.equal(chips.children[2].dataset.grade,'pending');
  assert.equal(bead.children[2].dataset.covered,'no');assert.ok(!bead.children[2].style['--weld-deposit'].includes('var(--weld-bead-color)'));
  m.dispose();
 }
});
test('G3e DOM overheat recovers after release while a stationary burn never paints welded length',()=>{
 const f=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url))).main[0],strike=f.events.find(v=>v.kind==='kd'&&v.payload.c==='arc').atMs;
 const e=environment(),m=mountWelder(e.opts);drive(e,m,{events:f.events.filter(v=>v.atMs<=strike)});
 const heat=m.root.find(n=>n.className==='pc-weld-heat'),bead=m.root.find(n=>n.className==='pc-weld-bead'),chips=m.root.find(n=>n.className==='pc-weld-segments');
 let time=strike+500;const advance=end=>{while(time<end){time=Math.min(end,time+200);e.setTime(200+time);m.update();}};
 assert.equal(heat.dataset.heat,'normal');advance(strike+7000);
 assert.ok(m.snapshot().simulation.state.heat>.9);assert.equal(heat.dataset.heat,'over');assert.match(heat.textContent,/Quá nhiệt/);
 assert.equal(chips.children[0].dataset.grade,'burn');assert.equal(bead.children[0].dataset.covered,'no');
 assert.ok(!bead.children[0].style['--weld-deposit'].includes('var(--weld-bead-color)'));
 e.win.dispatchEvent(e.evt('blur'));assert.equal(m.root.dataset.arc,'off');advance(strike+15000);
 assert.equal(heat.dataset.heat,'normal');assert.equal(chips.children[0].dataset.grade,'burn');m.dispose();
});
test('G3e full helper handlers submit their own verified endpoint',()=>{
 const trace=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url))).helper[0],e=environment(),tables=loadTables();
 e.opts.task=welderPlugin.makeTask(trace.seed,trace.rank,{jobsTable:tables.jobs,role:'tho_phu'});
 const m=mountWelder(e.opts),s=drive(e,m,trace),score=replayLog(tables,welderPlugin,e.opts.task,s.recorder.events);
 assert.equal(score.valid,true,JSON.stringify(score));assert.equal(score.quality,1.25);m.dispose();
});
