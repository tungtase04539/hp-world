import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cranePlugin } from '../../js/shared/v2/jobs/port/crane.js';
import { loadTables } from './harness.mjs';
await import('../net/register.mjs');
const { mountCrane, formatCraneNumber }=await import('../../js/jobs4/port/crane.js');
const jobsTable=loadTables().jobs;
function env(){
 const counts={listeners:0,input:0,camera:0,released:0,restored:0,cancel:[],warehouse:[]};
 class Target extends EventTarget {addEventListener(...a){counts.listeners++;super.addEventListener(...a);}removeEventListener(...a){counts.listeners--;super.removeEventListener(...a);}}
 class El extends Target {constructor(tag,doc){super();this.ownerDocument=doc;this.tagName=tag;this.children=[];this.dataset={};this.style={setProperty(){}};this.className='';this.classList={add:(...s)=>this.className+=' '+s.join(' '),remove:()=>{}};this.attrs={};this.hidden=false;this.value='0';}
 append(...a){for(const el of a){el.remove();this.children.push(el);el.parentNode=this;}}remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}}setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k];}getBoundingClientRect(){return {width:390,height:844,left:0,top:0};}setPointerCapture(){}releasePointerCapture(){}focus(){}closest(s){return s==='[data-action="leave"]'&&this.dataset.action==='leave'?this:this.parentNode?.closest(s);}
 querySelector(s){return this.querySelectorAll(s)[0]??null;}querySelectorAll(s){const match=e=>s.startsWith('[data-port-slot=')?e.dataset.portSlot===s.match(/"(.*?)"/)[1]:s.startsWith('[data-crane=')?e.dataset.crane===s.match(/"(.*?)"/)[1]:s==='button'?e.tagName==='button':false;return this.children.flatMap(c=>[...(match(c)?[c]:[]),...c.querySelectorAll(s)]);}}
 const win=new Target();win.matchMedia=()=>Object.assign(new Target(),{matches:true});
 const doc=Object.assign(new Target(),{defaultView:win,documentElement:{dataset:{}}});doc.createElement=t=>new El(t,doc);doc.head=doc.createElement('head'); const root=doc.createElement('main');
 const kit={render:{ShiftTimer:()=>doc.createElement('span'),QualityMeter:()=>doc.createElement('span'),MiniGameFrame:({header,body})=>{const el=doc.createElement('section');el.append(header,body);return el;}},update:()=>{},ensureCss:()=>{}};
 const input={acquire:({onDisconnect})=>{counts.input++;counts.disconnect=onDisconnect;return {release(){counts.released++;}};}},camera={acquire:()=>{counts.camera++;return {release(){counts.restored++;}};},setView:()=>{}}; let now=200;
 const clock={nowMs:()=>now},host={cancel:r=>counts.cancel.push(r),offerWarehouse:()=>counts.warehouse.push('offered')};
 return {counts,win,doc,root,kit,input,camera,clock,host,now:t=>now=t};
}
const event=(type,data)=>Object.assign(new Event(type,{cancelable:true}),data);

test('G3c disabled mount does zero DOM/lease/clock work',()=>{
 const m=mountCrane({enabled:false,host:new Proxy({},{get(){throw Error('disabled');}})});m.update();m.resize();m.dispose();m.dispose();assert.equal(m.root,null);
});

test('G3c real common frame lifecycle, portrait outside camera, reduced motion, stop on focus loss and remount',()=>{
 const e=env(),task=cranePlugin.makeTask(1,'hoc_viec',{jobsTable});
 const m=mountCrane({...e,task,enabled:true});assert.ok(m.root);assert.equal(m.root.dataset.camera,'outside');assert.equal(m.root.dataset.motion,'reduced');assert.equal(e.counts.input,1);
 e.win.dispatchEvent(event('keydown',{code:'KeyW',key:'w',repeat:false}));e.now(500);m.update({nowMs:500});assert.ok(m.snapshot().recorder.held.length>0);
 e.win.dispatchEvent(event('blur'));assert.equal(m.snapshot().recorder.held.length,0);
 m.resize({width:1280,height:720});m.resize({width:844,height:390});assert.equal(m.root.dataset.layout,'land');
 m.showSignal({kind:'dung',atMs:600});assert.match(m.root.querySelector('[data-crane="signal"]').textContent,/Dừng/);
 e.win.dispatchEvent(event('keydown',{code:'Escape',key:'Escape'}));assert.equal(e.counts.cancel.length,1);m.dispose();m.dispose();assert.equal(e.counts.released,1);assert.equal(e.counts.restored,1);assert.equal(e.counts.listeners,0);assert.equal(e.doc.head.children.length,0);
 const again=mountCrane({...e,task,enabled:true});again.dispose();assert.equal(e.counts.released,2);
});

test('G3c thunderstorm stops motors, cancels authority and disposes before warehouse offer',()=>{
 const e=env(),task=cranePlugin.makeTask(1,'tho_ca',{jobsTable});let m;
 e.host.cancel=r=>{assert.equal(r,'thunderstorm');assert.equal(m.snapshot().recorder.held.length,0);e.counts.cancel.push(r);};
 e.host.offerWarehouse=()=>{assert.equal(e.counts.released,1);e.counts.warehouse.push('offered');};
 m=mountCrane({...e,task,enabled:true});e.now(700);m.setWeather({kind:'thunderstorm'});assert.equal(m.snapshot().state.paused,true);
 const b=m.root.querySelector('[data-crane="warehouse"]');b.dispatchEvent(event('click'));assert.deepEqual(e.counts.cancel,['thunderstorm']);assert.deepEqual(e.counts.warehouse,['offered']);
});

test('G3c authoritative result replaces the estimate and survives later render updates',()=>{
 const e=env(),task=cranePlugin.makeTask(1,'hoc_viec',{jobsTable}),updates=[];e.kit.update=(_el,p)=>updates.push(p);
 const m=mountCrane({...e,task,enabled:true});
 assert.equal(m.setResult({quality:1.1,valid:true}),true);assert.equal(updates.at(-1).label,'Kết quả');
 e.now(1000);m.update({nowMs:1000});const meter=updates.filter(p=>'estimate' in p).at(-1);
 assert.equal(meter.quality,1.1);assert.equal(meter.estimate,false);assert.deepEqual(m.snapshot().authoritativeResult,{quality:1.1,valid:true});
 assert.throws(()=>m.setResult({quality:NaN,valid:true}),/invalid_crane_result/);m.dispose();assert.equal(m.setResult({quality:1,valid:true}),false);
});

test('G3c vi-VN number formatting is shared by gauges, offsets and predictor',()=>{
 assert.equal(formatCraneNumber(899.2,1),'899,2');assert.equal(formatCraneNumber(1.4,1),'1,4');
 const e=env(),task=cranePlugin.makeTask(731,'hoc_viec',{jobsTable}),m=mountCrane({...e,task,enabled:true});
 for(const id of ['height','speed','offset','predictor']){
  const text=m.root.querySelector('[data-crane="'+id+'"]').textContent;
  assert.match(text,/\d,\d/,id);assert.doesNotMatch(text,/\d\.\d/,id);
 }
 m.dispose();
});

test('G3c success feedback needs a recent real lock or touchdown and is hidden in travel',()=>{
 const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/g3c_controls.json',import.meta.url)));
 const run=(until,raw=fixture.perfect)=>{
  const e=env(),task=cranePlugin.makeTask(731,'hoc_viec',{jobsTable,...fixture.context}),m=mountCrane({...e,task,enabled:true});
  for(const event of raw){if(event.atMs>until)break;assert.equal(m.record(event).ok,true);}
  // Include the tick containing an input exactly at the requested boundary.
  e.now(until+20);let budget=2000;
  do{m.update({nowMs:until+20});}while((!m.snapshot().replay.caughtUp||m.snapshot().replay.queued)&&--budget);
  assert.ok(budget,'fixture replay drains');
  return {m,feedback:m.root.querySelector('[data-port-slot="feedback"]')};
 };
 const rejected=run(3000,fixture.sloppy);assert.equal(rejected.m.snapshot().state.locked,false);assert.equal(rejected.feedback.hidden,true);rejected.m.dispose();
 const locked=run(6800);assert.equal(locked.m.snapshot().state.locked,true);assert.equal(locked.feedback.hidden,false);assert.match(locked.feedback.textContent,/Chuẩn/);locked.m.dispose();
 const moving=run(80000);assert.equal(moving.m.snapshot().state.phase,'travel');assert.equal(moving.feedback.hidden,true);moving.m.dispose();
 const landed=run(252671);assert.equal(landed.m.snapshot().state.landed,true);assert.equal(landed.feedback.hidden,false);assert.match(landed.feedback.textContent,/Chuẩn/);landed.m.dispose();
 // Jumping far beyond the event must not restart the banner at render time.
 const stale=run(253000);assert.equal(stale.feedback.hidden,true);stale.m.dispose();
});
