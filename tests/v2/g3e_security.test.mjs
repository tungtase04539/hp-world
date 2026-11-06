import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {welderPlugin as p,weldCues}from '../../js/shared/v2/jobs/port/welder.js';
import {replayWeld}from '../../js/shared/v2/jobs/port/weld_physics.js';
import {createRecorder,validatePortEvents,gradeBeat}from '../../js/shared/v2/jobs/port/common.js';
import {PORT_DESIGN as d}from '../../js/shared/v2/jobs/port/design.js';
import {loadTables,replayLog}from './harness.mjs';
const tables=loadTables(),ctx={jobsTable:tables.jobs};
const fixtures=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url))),f=fixtures.main[0],task=p.makeTask(f.seed,f.rank,ctx);
const clone=structuredClone;
function rejected(events,expected){const r=replayLog(tables,p,task,events);assert.notEqual(r.valid,true,JSON.stringify(r));if(expected)assert.ok(r.flags?.includes(expected),JSON.stringify(r));}
test('G3e empty, duplicated, missing, unordered, NaN and forged heat evidence fails closed',()=>{
 rejected([]);rejected(f.events.slice(0,-1),'incomplete');
 let e=clone(f.events);e.splice(2,0,clone(e[1]));rejected(e);
 e=clone(f.events);[e[2],e[3]]=[e[3],e[2]];rejected(e,'event_order');
 for(const x of [NaN,Infinity,-Infinity]){e=clone(f.events);e[2].payload.x=x;rejected(e,'invalid_pointer');}
 e=clone(f.events);e[2].payload.heat=.5;rejected(e,'invalid_pointer');
 e=clone(f.events);e[2].reactionMs++;e[2].reactionMs+=10;rejected(e,'reaction_forged');
 assert.equal(p.score(f.events,{...task,role:'tho_phu'}).valid,false);
 assert.equal(p.score(f.events,{...task,controls:{...task.controls,keys:['arc']}}).valid,false);
});
test('G3e response <120ms, constant intervals, early finish and forged completion are rejected by G0',()=>{
 const e=clone(f.events);e[0].reactionMs=119;rejected(e,'reaction');
 rejected(f.events.map((e,i)=>({...e,atMs:200+i*200,reactionMs:200+i*200})),'zero_jitter');
 rejected(f.events.filter(e=>e.atMs<task.minimumMs),'incomplete');
 rejected([0,200].map(t=>({atMs:task.minimumMs+t,reactionMs:task.minimumMs+t,kind:'tap',payload:{c:'action',id:'inspect'}})),'operation_order');
});
function rerecord(raw,t=task){const r=createRecorder({task:t,cueProvider:weldCues});for(const e of raw){const v=r.record(e);if(!v.ok)throw Error(JSON.stringify(v));}return r.snapshot().events;}
test('G3e jumped or missing sections, seam endpoints and premature slag never complete',()=>{
 let e=clone(f.events),held=null;const jump=e.findIndex(v=>{if(v.kind==='kd')held=v.payload.c;return v.kind==='pt'&&held==='arc'&&v.payload.x>10;});
 e[jump].payload.x=150;rejected(rerecord(e),'teleported_path');
 held=null;e=f.events.filter(v=>{if(v.kind==='kd')held=v.payload.c;if(v.kind==='ku')held=null;return !(v.kind==='pt'&&held==='arc'&&v.payload.x>149);});rejected(rerecord(e));
 e=clone(f.events);const cool=e.find(v=>v.kind==='tap'&&v.payload.id==='cool'),slag=e.find(v=>v.kind==='tap'&&v.payload.id==='slag');slag.atMs=cool.atMs+200;rejected(rerecord(e),'operation_order');
 e=clone(f.events);e.find(v=>v.kind==='tap').payload.id='cool';rejected(rerecord(e),'operation_order');
});
test('G3e fractional cm preserve exact 4mm/8mm travel and 6mm strike thresholds',()=>{
 assert.equal(gradeBeat('tho_han','travel',{offsetMm:4,speedErrorFraction:.2,heatEnough:true}).grade,'perfect');
 assert.equal(gradeBeat('tho_han','travel',{offsetMm:4.00001,speedErrorFraction:.2,heatEnough:true}).grade,'good');
 assert.equal(gradeBeat('tho_han','travel',{offsetMm:8,speedErrorFraction:0,heatEnough:true}).grade,'good');
 assert.equal(gradeBeat('tho_han','travel',{offsetMm:8.00001,speedErrorFraction:0,heatEnough:true}).grade,'miss');
 for(const x of [.6,.60001]){const e=clone(f.events),i=e.findIndex(v=>v.kind==='kd'&&v.payload.c==='arc');e[i-1].payload={x,y:0};const events=rerecord(e);assert.equal(events[i-1].payload.x,x);const r=p.score(events,task);assert.equal(r.valid,x===.6,JSON.stringify(r));}
});
test('G3e verified helper traces and NPC steady state are consumed independently',()=>{
 const helper=fixtures.helper[0],ht=p.makeTask(helper.seed,helper.rank,{...ctx,role:'tho_phu'});
 const mt=p.makeTask(helper.seed,'tho',{...ctx,helper:{task:ht,events:helper.events}});
 assert.ok(mt.steadyWindows.length>1);assert.equal(mt.npc,null);
 const bad=clone(helper.events);bad[0].payload.heat=.7;
 assert.throws(()=>p.makeTask(helper.seed,'tho',{...ctx,helper:{task:ht,events:bad}}),/unverified_helper/);
 assert.equal(task.npc,'plate_steady');
 const broken=clone(ht);broken.role='tho_chinh';assert.equal(p.score(helper.events,broken).valid,false);
});
test('G3e honest eight-minute shift preserves complete UTF-8 submit budget',()=>{
 const events=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_long.json',import.meta.url))).events;
 const rec=createRecorder({task,cueProvider:weldCues,submit:{shiftId:'j4:trace',taskId:'weld',round:1,revision:2,reqId:'ca-han'}});
 for(const e of events)assert.ok(rec.record(e).ok);
 const body=rec.body();assert.ok(body.ok);assert.equal(body.bytes,new TextEncoder().encode(JSON.stringify(body.body)).length);assert.ok(body.bytes<=262144);
 const scored=replayLog(tables,p,task,events);assert.equal(scored.valid,true);assert.ok(scored.quality>=1.22);assert.equal(events.at(-1).atMs,task.durationMs);
 const E={atMs:200,reactionMs:200,kind:'tap',payload:{c:'action',id:'slag'}},bytes=v=>new TextEncoder().encode(JSON.stringify(v)).length;
 const n=262144-bytes({reqId:'',events:[]})-bytes(E);
 for(const extra of [0,1]){
  const r=createRecorder({task,submit:{reqId:'đ'+'a'.repeat(n-2+extra)},cueProvider:weldCues});
  assert.equal(r.record(E).ok,extra===0);assert.equal(r.body().ok,extra===0);if(!extra)assert.equal(r.body().bytes,262144);
 }
});
test('G3e 1800-event throttle and 2000-event release reservation never truncate a valid log',()=>{
 const r=createRecorder({task,cueProvider:weldCues});
 for(let i=0;i<1798;i++)assert.ok(r.record({atMs:200+i*200,kind:'tap',payload:{c:'action',id:'slag'}}).ok);
 assert.ok(r.record({atMs:400000,kind:'pt',payload:{x:0,y:0}}).ok);
 assert.ok(r.record({atMs:400200,kind:'pt',payload:{x:.25,y:0}}).ok);
 assert.equal(r.record({atMs:400400,kind:'pt',payload:{x:.5,y:0}}).code,'sample_interval');
 assert.ok(r.record({atMs:400600,kind:'pt',payload:{x:.5,y:0}}).ok);
 for(let i=r.snapshot().events.length;i<1998;i++)assert.ok(r.record({atMs:401000+(i-1801)*200,kind:'tap',payload:{c:'action',id:'slag'}}).ok);
 assert.ok(r.record({atMs:450000,kind:'kd',payload:{c:'grind'}}).ok);
 assert.equal(r.record({atMs:450200,kind:'tap',payload:{c:'action',id:'slag'}}).code,'overflow');
 assert.ok(r.releaseAll(450400).ok);assert.equal(r.snapshot().events.length,2000);assert.equal(r.body().code,'incomplete');
});
