import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cranePlugin, makeRoleTask, scoreCraneRole } from '../../js/shared/v2/jobs/port/crane.js';
import { createCraneState, stepCrane, applyCraneEvent, createCraneReplay, createCraneCueProvider, replayCraneTrack, sampleCraneTrack } from '../../js/shared/v2/jobs/port/crane_physics.js';
import { PORT_DESIGN as design } from '../../js/shared/v2/jobs/port/design.js';
import { createRecorder, validatePortEvents } from '../../js/shared/v2/jobs/port/common.js';
import { loadTables, replayLog, runTask } from './harness.mjs';
const tables = loadTables(), ctx = { jobsTable: tables.jobs, design };
const fixture = () => JSON.parse(fs.readFileSync(new URL('./fixtures/g3c_controls.json', import.meta.url)));
const taskFor = extra => cranePlugin.makeTask(731, 'hoc_viec', { ...ctx, ...extra });
const record = (task, raw) => { const r = createRecorder({ task, cueProvider: createCraneCueProvider(task) }); for (const input of raw) assert.equal(r.record(input).ok, true, JSON.stringify(input)); return r.snapshot().events; };
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a-b) <= eps, `${a} != ${b} (${eps})`);

test('G3c int/string seeds, frozen role tasks, trusted regeneration and rank mechanics', () => {
  for (const seed of [731, 'ca tàu 731']) for (const rank of ['hoc_viec','tho','tho_ca','chu']) {
    const a = cranePlugin.makeTask(seed, rank, ctx), b = cranePlugin.makeTask(seed, rank, ctx);
    assert.deepEqual(a,b); assert.ok(Object.isFrozen(a.orders[0].from));
    assert.equal(a.role,'lai_cau'); assert.equal(a.crane.kind, rank==='hoc_viec'?'rtg_trainer':'sts_crane');
    assert.equal(a.predictorSeconds, rank==='hoc_viec'?.8:0);
    assert.equal(a.orders[0].loaded, rank!=='hoc_viec');
    assert.equal(a.windTrack.length>0, ['tho_ca','chu'].includes(rank));
    assert.ok(cranePlugin.minDurationS(a) >= a.standardDurationS*.6);
  }
  assert.notDeepEqual(cranePlugin.makeTask(731,'hoc_viec',ctx),cranePlugin.makeTask('731','hoc_viec',ctx));
  assert.deepEqual(makeRoleTask(731,'lai_cau',{...ctx,rank:'tho'}),cranePlugin.makeTask(731,'tho',{...ctx,role:'lai_cau'}));
  assert.throws(()=>makeRoleTask(1,'xe_tai',ctx),/role/);
});

test('G3c full-duration honest perfect/average/sloppy controls grade via own replay and real G0 harness', () => {
  const f=fixture();
  for (const [name, target] of [['perfect',1.25],['average',1],['sloppy',.8]]) {
    const task=taskFor(f.context), events=record(task,f[name]);
    const own=replayCraneTrack(events,task), scored=cranePlugin.score(events,task), via=replayLog(tables,cranePlugin,task,events);
    assert.equal(own.valid,true,`${name} ${own.flags}`); assert.equal(scored.valid,true,`${name} ${scored.flags}`); assert.deepEqual(scored,via);
    close(scored.quality,target,.02); assert.ok(events.length<=2000); assert.ok(events.at(-1).atMs>=task.durationMs-1);
    assert.equal(own.state.phase,'complete'); assert.deepEqual(own.flags,[]); assert.ok(own.milestones.some(m=>m.kind==='crane_placed'));
    for (const b of own.beats) assert.ok(!('clientError' in b));
  }
  const r=runTask(tables,cranePlugin,{seed:731,ctx:{...ctx,...f.context},makeEvents:t=>record(t,f.perfect)}); assert.equal(r.score.valid,true);
});

test('G3c full 8-minute 20/30/60 fps and stalled timeline are tick-identical, including signal interpolation', () => {
  const f=fixture(), task=taskFor(f.context), events=record(task,f.perfect);
  const a=replayCraneTrack(events,task,{fps:60}), b=replayCraneTrack(events,task,{fps:30}), c=replayCraneTrack(events,task,{fps:20}), stalled=replayCraneTrack(events,task,{fps:20,stallAtMs:40000,stallMs:5800});
  for(const other of [b,c,stalled]) { assert.deepEqual(other.state,a.state); assert.deepEqual(other.beats,a.beats); assert.deepEqual(other.milestones,a.milestones); assert.equal(other.quality,a.quality); }
  for(const atMs of [0,1234.567,40000,91234.5,task.durationMs]) {
    const x=sampleCraneTrack(a,atMs); assert.deepEqual(x,sampleCraneTrack(stalled,atMs)); assert.ok(['x','y','z','vx','vy','vz'].every(k=>Number.isFinite(x[k])));
  }
  const m=a.milestones.find(m=>m.kind==='crane_locked'); assert.equal(sampleCraneTrack(a,m.atMs).locked,true);
});

test('G3c exact semi-implicit pendulum, inertia, hoist, invalid dt, abrupt commands and undriven energy envelope', () => {
  const t=taskFor(), h=1/120; let s=createCraneState(t);
  for(const dt of [0,-1,NaN,Infinity]) assert.deepEqual(stepCrane(s,{trolley:1},dt,t),s);
  const p={...s,thetaX:.02,omegaX:.03}, next=stepCrane(p,{},h,t), L=p.ropeM;
  const w=.03+(-9.81/L*Math.sin(.02)-.02*.03)*h;
  close(next.omegaX,w,1e-12); close(next.thetaX,.02+w*h,1e-12);
  let peak=0; s={...s,thetaX:.04,omegaX:0}; const E=q=>.5*(q.ropeM*q.omegaX)**2+9.81*q.ropeM*(1-Math.cos(q.thetaX)); const e0=E(s);
  for(let i=0;i<120*90;i++){s=stepCrane(s,{},h,t); peak=Math.max(peak,E(s)); assert.ok(Number.isFinite(s.x));}
  assert.ok(peak<=e0*1.0001,`${peak}/${e0}`); assert.ok(E(s)<e0);
  s=createCraneState(t);
  for(let i=0;i<120*60;i++) { s=stepCrane(s,{trolley:i%240<120?1:-1,hoist:i%180<90?1:-1},h,t); assert.ok(s.ropeM>=t.rules.crane.ropeMinM); assert.ok(Math.abs(s.thetaX)<=t.rules.crane.maxSwayRad); assert.ok(Object.values(s).filter(v=>typeof v==='number').every(Number.isFinite)); }
  assert.ok(Math.abs(s.vTrolley)<=2.5); assert.ok(Math.abs(s.vHoist)<=2);
  const long=stepCrane(createCraneState(t),{trolley:1},10000,t); close(long.atMs,1000/120); // caller owns backlog, never a giant Euler step
});

test('G3c undriven pendulum stays inside a 0.01% energy envelope at all guarded rope lengths', () => {
  // Raise the test pivot to avoid ground/contact impulses. The initial Cartesian
  // pose must match L/theta; changing only ropeM would inject a spurious collision.
  const base=taskFor(), task={...base,crane:{...base.crane,pivotY:80}},h=1/120;
  for(const L of [2,9,30,48])for(const phase of [0,Math.PI/4,Math.PI/2]){
    const theta=.04*Math.cos(phase),omega=.04*Math.sqrt(9.81/L)*Math.sin(phase);
    let s={...createCraneState(task),ropeM:L,thetaX:theta,omegaX:omega,x:L*Math.sin(theta),y:80-L*Math.cos(theta)};
    const energy=q=>.5*(q.ropeM*q.omegaX)**2+9.81*q.ropeM*(1-Math.cos(q.thetaX)),initial=energy(s);let peak=initial;
    for(let i=0;i<120*90;i++){s=stepCrane(s,{},h,task);peak=Math.max(peak,energy(s));}
    assert.deepEqual(s.flags,[]);assert.ok(peak<=initial*1.0001+1e-12,`${L} m phase ${phase}: ${peak/initial}`);assert.ok(energy(s)<initial);
  }
});

test('G3c an attached source on a stack cannot be hoisted downward through its own support', () => {
  const task=taskFor({scenario:{orders:[{id:'box_1',size:'c20',from:[0,2,0],to:[0,0,8],loaded:false}]}}),o=task.orders[0],d=task.rules.iso[o.size];
  let s={...createCraneState(task),phase:'lower',x:0,z:0,y:o.from[1]+d.H,ropeM:task.crane.pivotY-o.from[1]-d.H};
  s=applyCraneEvent(s,{kind:'tap',atMs:200,payload:{c:'lock',id:o.id}},task);assert.equal(s.locked,true);
  for(let i=0;i<120;i++)s=stepCrane(s,{hoist:1},1/120,task);
  close(s.y,o.from[1]+d.H,1e-5);assert.equal(s.locked,true);assert.equal(s.lifted,false);
});

test('G3c interlocks: four ISO corners/yaw, retries, duplicate lock, midair release, buried and occupied boxes, swept collision', () => {
  const t=taskFor(), init=createCraneState(t), o=t.orders[0];
  const command=applyCraneEvent(init,{kind:'tap',atMs:200,payload:{c:'command',id:o.id}},t);
  const bad=applyCraneEvent({...command,x:1}, {kind:'tap',atMs:400,payload:{c:'lock',id:o.id}},t);
  assert.equal(bad.locked,false); assert.equal(bad.rejections.at(-1).code,'lock_misaligned');
  const at={...command,x:o.from[0],y:o.from[1]+t.rules.iso[o.size].H,z:o.from[2],thetaX:0,thetaZ:0,yaw:o.yaw};
  const locked=applyCraneEvent(at,{kind:'tap',atMs:600,payload:{c:'lock',id:o.id}},t); assert.equal(locked.locked,true);
  const dup=applyCraneEvent(locked,{kind:'tap',atMs:800,payload:{c:'lock',id:o.id}},t); assert.equal(dup.locked,true); assert.match(dup.rejections.at(-1).code,/midair|duplicate/);
  for(const scenario of [{obstacles:[{id:'above',position:[...o.from.slice(0,1),o.from[1]+2.591,o.from[2]],size:'c20'}]}, {occupiedTargets:[o.id]}]) {
    const task=taskFor({scenario}), s=createCraneState(task); assert.ok(s.flags.includes(scenario.obstacles?'source_buried':'target_occupied'));
  }
  const corner=applyCraneEvent({...at,yaw:10*Math.PI/180},{kind:'tap',atMs:900,payload:{c:'lock',id:o.id}},t); assert.equal(corner.locked,false);
  const wall=taskFor({scenario:{obstacles:[{id:'wall',position:[1.3,0,0],bounds:[.02,15,20]}]}});
  let hit={...createCraneState(wall),trolleyX:0,x:0,vTrolley:2.5};
  for(let i=0;i<120;i++) hit=stepCrane(hit,{trolley:1},1/120,wall);
  assert.ok(hit.flags.includes('collision')); assert.ok(hit.x<1.3);
});

test('G3c rejects bots, forged reactions/completion, NaN, wrong task, missing operations, early finish and ordinary ca_tau', () => {
  const f=fixture(),task=taskFor(f.context), events=record(task,f.perfect);
  const cases=[events.map(e=>({...e,reactionMs:0})),events.map((e,i)=>({...e,atMs:200+i*151,reactionMs:200+i*151})),events.map((e,i)=>i?e:{...e,reactionMs:e.reactionMs+100}),events.slice(0,-5),[...events.slice(0,-1),{...events.at(-1),payload:{c:'camera',id:'toggle',success:true}}]];
  for(const log of cases) assert.equal(replayLog(tables,cranePlugin,task,log).valid,false);
  for(const n of [NaN,Infinity]) assert.equal(cranePlugin.score([{...events[0],atMs:n},...events.slice(1)],task).valid,false);
  const forged=events.map((e,i)=>i?e:{...e,reactionMs:e.reactionMs+100}); assert.ok(cranePlugin.score(forged,task).flags.includes('reaction_forged'));
  const tooFast=events.map(e=>({...e,atMs:e.atMs/2,reactionMs:e.atMs/2}));assert.equal(cranePlugin.score(tooFast,task).valid,false);
  const constant=Array.from({length:5},(_,i)=>({atMs:200+i*200,reactionMs:200+i*200,kind:'tap',payload:{c:'camera',id:'toggle'}}));assert.ok(cranePlugin.score(constant,task).flags.includes('zero_jitter'));
  const reactionBot=structuredClone(events);reactionBot[0].atMs=119;reactionBot[0].reactionMs=119;assert.ok(cranePlugin.score(reactionBot,task).flags.includes('reaction'));
  assert.ok(cranePlugin.score(events.slice(0,-1),task).flags.includes('too_short'));
  const duplicate=structuredClone(events);duplicate.splice(1,0,{...events[0],atMs:events[0].atMs+.25,reactionMs:events[0].reactionMs+.25});assert.ok(cranePlugin.score(duplicate,task).flags.includes('duplicate_operation'));
  assert.equal(cranePlugin.score(events,{...task,orders:[{...task.orders[0],to:[9,0,0]}]}).valid,false);
  const round=makeRoleTask(731,'lai_cau',{...ctx,...f.context,kind:'ca_tau_round'}), roundLog=record(round,f.perfect);
  assert.deepEqual(cranePlugin.score(roundLog,round).flags,['group_round_task']);
  assert.equal(scoreCraneRole(roundLog,round).valid,true); const privatePlugin={...cranePlugin,score:scoreCraneRole}; assert.equal(replayLog(tables,privatePlugin,round,roundLog).valid,true);
});

test('G3c recorder honours 1800/2000 and complete 256KiB body, keeps release on overflow, rejects stalled submit', () => {
  const task=taskFor({shiftMinutes:8}), cueProvider=createCraneCueProvider(task), r=createRecorder({task,cueProvider});
  for(let i=0;i<1800;i++) assert.equal(r.record({atMs:200+i*200,kind:'tap',payload:{c:'camera',id:'toggle'}}).ok,true);
  assert.equal(r.record({atMs:361000,kind:'ax',payload:{c:'trolley',v:.25}}).ok,true);
  assert.equal(r.record({atMs:361200,kind:'ax',payload:{c:'trolley',v:.5}}).code,'sample_interval');
  assert.equal(r.record({atMs:361201,kind:'ax',payload:{c:'trolley',v:0}}).ok,true);
  for(let i=1802;i<1999;i++) assert.equal(r.record({atMs:362000+(i-1802)*500,kind:'tap',payload:{c:'camera',id:'toggle'}}).ok,true);
  assert.equal(r.record({atMs:470000,kind:'ax',payload:{c:'trolley',v:1}}).code,'overflow'); assert.equal(r.body().code,'incomplete');
  const held=createRecorder({task});for(let i=0;i<1998;i++)assert.equal(held.record({atMs:200+i*200,kind:'tap',payload:{c:'camera',id:'toggle'}}).ok,true);
  assert.equal(held.record({atMs:400001,kind:'kd',payload:{c:'fine'}}).ok,true);assert.equal(held.snapshot().held.length,1);
  assert.equal(held.record({atMs:400201,kind:'tap',payload:{c:'camera',id:'toggle'}}).code,'overflow');
  assert.equal(held.releaseAll(400301).ok,true);assert.equal(held.snapshot().events.length,2000);assert.equal(held.snapshot().events.at(-1).kind,'ku');assert.equal(held.snapshot().held.length,0);assert.equal(held.body().code,'incomplete');
  const large=createRecorder({task,submit:{reqId:'x'.repeat(261700)}}); large.record({atMs:200,kind:'ax',payload:{c:'hoist',v:1}}); large.record({atMs:400,kind:'tap',payload:{c:'camera',id:'toggle'}}); large.releaseAll(500); assert.ok(large.snapshot().bytes<=262144);
  assert.equal(createRecorder({task,isCaughtUp:()=>false}).body().code,'replay_pending');
  assert.throws(()=>createRecorder({task,submit:{reqId:'x'.repeat(262144)}}),/submit_budget/);
});

test('G3c seeded STS night lifts a loaded 40ft box in gusts; unloaded/loaded acceleration and hoist limits use D5',()=>{
 const f=JSON.parse(fs.readFileSync(new URL('./fixtures/g3c_night_controls.json',import.meta.url))),task=cranePlugin.makeTask(731,'tho_ca',{...ctx,...f.context}),events=record(task,f.raw),r=createCraneReplay(task);
 r.enqueue(events);let snap=r.drainTo(f.untilMs);while(!snap.caughtUp)snap=r.advance(0);
 assert.equal(snap.state.locked,true);assert.equal(snap.state.lifted,true);assert.equal(task.orders[0].size,'c40');assert.ok(task.windTrack.length>100);assert.deepEqual(snap.state.flags,[]);
 const s=snap.state, loaded=stepCrane({...s,vTrolley:0},{trolley:1},1/120,task),unloadedTask={...task,orders:task.orders.map(o=>({...o,loaded:false}))},empty=stepCrane({...s,vTrolley:0},{trolley:1},1/120,unloadedTask);
 close(loaded.vTrolley,.8*.7/120);close(empty.vTrolley,.8/120);
 let max=0;for(let i=0;i<600;i++){const n=stepCrane({...s,vHoist:max},{hoist:-1},1/120,task);max=n.vHoist;}assert.ok(Math.abs(max)<=1.2);
});
