import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stepWeld, initialWeldState, replayWeld, weldPoint,applyWeldInput } from '../../js/shared/v2/jobs/port/weld_physics.js';
import { welderPlugin,weldCues } from '../../js/shared/v2/jobs/port/welder.js';
import {createRecorder}from '../../js/shared/v2/jobs/port/common.js';
import { loadTables } from './harness.mjs';
const tables=loadTables(), ctx={jobsTable:tables.jobs};
const fixture=()=>JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url)));
test('G3e recorded trajectories replay identically at 20/30/60 fps, including stalled windows',()=>{
 const f=fixture();
 for(const trace of f.main){
  const task=welderPlugin.makeTask(trace.seed,trace.rank,ctx);
  const states=[20,30,60].map(fps=>replayWeld(trace.events,task,{fps}));
  assert.deepEqual(states[0],states[1]);assert.deepEqual(states[1],states[2]);
  assert.equal(states[0].pending,0);assert.equal(states[0].phase,'done');
 }
});
test('G3e thermal integration clamps invalid delta and burns strictly beyond 1.5 seconds',()=>{
 const task=welderPlugin.makeTask(7,'tho',ctx);
 let s={...initialWeldState(task),heat:1.2,arc:true,phase:'travel'};
 assert.deepEqual(stepWeld(s,{},NaN,task),s);
 for(let i=0;i<180;i++)s=stepWeld(s,{},1/120,task);
 assert.equal(s.burned,false);s=stepWeld(s,{},1/120,task);assert.equal(s.burned,true);
 assert.equal(s.seams[0].segments[0].burned,true);
 const cooled=stepWeld({...s,arc:false},{},1/120,task);assert.ok(cooled.heat<s.heat);
 const recovered=stepWeld({...s,heat:.55,hotTicks:0},{valid:true,from:{x:10,y:0},to:{x:10.03,y:0}},1/120,task);
 assert.equal(recovered.burned,true);assert.equal(recovered.seams[0].segments[1].burned,false);
});
test('G3e substep timestamps preserve seam endpoints and stationary arc burns without fabricating length',()=>{
 const f=fixture().main[0],task=welderPlugin.makeTask(f.seed,f.rank,ctx);
 for(const offset of [.7,3.1,7.9,8.4]){
  const r=createRecorder({task,cueProvider:weldCues});for(const e of f.events)assert.ok(r.record({...e,atMs:e.atMs+offset}).ok);
  const result=welderPlugin.score(r.snapshot().events,task);assert.equal(result.valid,true,JSON.stringify({offset,result}));assert.ok(result.quality>=1.22);
 }
 const i=f.events.findIndex(e=>e.kind==='kd'&&e.payload.c==='arc'),r=createRecorder({task,cueProvider:weldCues});
 for(const e of f.events.slice(0,i+1))assert.ok(r.record(e).ok);
 assert.ok(r.record({atMs:f.events[i].atMs+5000,kind:'ku',payload:{c:'arc'}}).ok);
 const s=replayWeld(r.snapshot().events,task);assert.deepEqual(s.flags,[]);assert.equal(s.burned,true);assert.equal(s.seams[0].segments[0].burned,true);
 assert.ok(s.seams[0].segments.every(p=>p.ranges.length===0));
});
test('G3e overhead and pipe work coordinates preserve wrap and metric scale',()=>{
 const task=welderPlugin.makeTask(7,'tho_ca',ctx);
 assert.equal(weldPoint(task,0,0).y,1.9);
 const seam=task.seams.findIndex(s=>s.kind==='pipe'), L=task.seams[seam].lengthCm;
 const a=weldPoint(task,seam,0),b=weldPoint(task,seam,L);
 assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-12);
});
test('G3e six-second cooling deadline permits slag exactly at the boundary, never before',()=>{
 const task=welderPlugin.makeTask(7,'tho',ctx),s=initialWeldState(task);
 for(const atMs of [6000.699,6000.7]){
  const cool={...s,phase:'cool',atMs:5999,seams:[{...s.seams[0],coolAtMs:.7},...s.seams.slice(1)]};
  const next=applyWeldInput(cool,{atMs,reactionMs:atMs,kind:'tap',payload:{c:'action',id:'slag'}},task);
  assert.equal(next.flags.includes('operation_order'),atMs<6000.7);assert.equal(next.seams[0].slag,atMs<6000.7?0:1);
 }
});
test('G3e local speed and length, rather than point counts, grade fractional travel',()=>{
 const task=welderPlugin.makeTask(7,'tho',ctx),dt=1/120;
 for(const mm of [4,4.00001,8,8.00001]){
  const s={...initialWeldState(task),phase:'travel',arc:true,heat:.55};
  const next=stepWeld(s,{valid:true,from:{x:0,y:mm/10},to:{x:.04*dt*100,y:mm/10}},dt,task);
  assert.equal(next.seams[0].segments[0].offsetMm,mm);assert.ok(next.seams[0].segments[0].ranges[0][1]>0);
 }
 const s={...initialWeldState(task),phase:'travel',arc:true,heat:.55};
 const jump=stepWeld(s,{valid:false,problem:'teleported_path',from:{x:0,y:0},to:{x:150,y:0}},dt,task);
 assert.equal(jump.seams[0].segments.reduce((n,b)=>n+b.ranges.length,0),0);assert.ok(jump.flags.includes('teleported_path'));
});
test('G3e equivalent linear input at 200/400ms preserves length, heat and quality',()=>{
 const f=fixture().main[0],task=welderPlugin.makeTask(f.seed,f.rank,ctx),kept=[];
 for(let i=0;i<f.events.length;i++){
  const e=f.events[i],a=kept.at(-1),b=f.events[i+1];
  if(e.kind==='pt'&&a?.kind==='pt'&&b?.kind==='pt'&&b.atMs-a.atMs<=400&&
   Math.abs(e.payload.x-(a.payload.x+b.payload.x)/2)<1e-10&&Math.abs(e.payload.y-(a.payload.y+b.payload.y)/2)<1e-10)continue;
  kept.push(e);
 }
 const r=createRecorder({task,cueProvider:weldCues});for(const e of kept)assert.ok(r.record(e).ok);
 assert.ok(f.events.length-kept.length>100);const events=r.snapshot().events;
 const a=replayWeld(f.events,task),b=replayWeld(events,task);
 assert.equal(a.phase,b.phase);assert.deepEqual(a.flags,b.flags);assert.ok(Math.abs(a.heat-b.heat)<1e-7);
 const coverage=s=>s.seams.map(r=>r.segments.map(p=>p.ranges.reduce((n,[a,b])=>n+b-a,0)));
 coverage(a).forEach((row,i)=>row.forEach((cm,j)=>assert.ok(Math.abs(cm-coverage(b)[i][j])<1e-8)));
 assert.deepEqual(welderPlugin.score(f.events,task),welderPlugin.score(events,task));
});
test('G3e pipe rotation wraps real circumference without inflating repeated coverage or bridging jumps',()=>{
 const task=welderPlugin.makeTask(7,'tho_ca',ctx),index=task.seams.findIndex(s=>s.kind==='pipe'),seam=task.seams[index],dt=1/120;
 let s={...initialWeldState(task),seamIndex:index,phase:'travel',arc:true,heat:.55,keys:{rotate_r:true}};
 const n=Math.ceil(seam.lengthCm/100/.04/dt),motion={from:{x:0,y:0},to:{x:0,y:0},valid:false};
 for(let i=0;i<n;i++)s=stepWeld(s,motion,dt,task);
 const covered=s=>s.seams[index].segments.reduce((n,p)=>n+p.ranges.reduce((v,[a,b])=>v+b-a,0),0);
 assert.ok(Math.abs(covered(s)-seam.lengthCm)<1e-8);assert.ok(s.rotationRad>=2*Math.PI);
 for(let i=0;i<n;i++)s=stepWeld(s,motion,dt,task);assert.ok(Math.abs(covered(s)-seam.lengthCm)<1e-8);
 const fresh={...initialWeldState(task),seamIndex:index,phase:'travel',arc:true,heat:.55,keys:{rotate_r:true}};
 const jumped=stepWeld(fresh,{valid:false,problem:'teleported_path',from:{x:0,y:0},to:{x:90,y:0}},dt,task);
 assert.ok(covered(jumped)<.04);assert.ok(jumped.flags.includes('teleported_path'));
 const f=fixture().main.find(f=>f.rank==='tho_ca'&&f.quality===1.25),first=f.events.find(e=>e.kind==='tap'&&e.payload.id==='inspect').atMs;
 const arc=f.events.find(e=>e.atMs>first&&e.kind==='kd'&&e.payload.c==='arc').atMs;
 const raw=[...f.events,{atMs:arc+1250,kind:'kd',payload:{c:'rotate_r'}},{atMs:arc+1450,kind:'ku',payload:{c:'rotate_r'}}].sort((a,b)=>a.atMs-b.atMs);
 const r=createRecorder({task,cueProvider:weldCues});for(const e of raw)assert.ok(r.record(e).ok);
 const replay=replayWeld(r.snapshot().events,task);assert.ok(replay.rotationRad>0);assert.equal(replay.phase,'done');
 assert.equal(welderPlugin.score(r.snapshot().events,task).valid,true);
});
