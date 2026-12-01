import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pilotPlugin, makePilotRoleTask, replayPilot, createPilotRuntime, pilotCueProvider } from '../../js/shared/v2/jobs/port/pilot.js';
import { stepPilot, initialPilotState, hullCorners, sweptHullClearance } from '../../js/shared/v2/jobs/port/pilot_physics.js';
import { PORT_DESIGN } from '../../js/shared/v2/jobs/port/design.js';
import { createRecorder, gradeBeat } from '../../js/shared/v2/jobs/port/common.js';
import { loadTables, replayLog, runTask } from './harness.mjs';

const tables = loadTables();
const ctx = { jobsTable: tables.jobs.rows, gameHour: 12 };
const taskOf = (rank = 'tho', more = {}, seed = 'g3d') => pilotPlugin.makeTask(seed, rank, { ...ctx, ...more });
const close = (a, b, epsilon = 1e-9) => assert.ok(Math.abs(a - b) <= epsilon, `${a} != ${b}`);

test('G3d deterministic immutable tasks, all hull sizes and active ranks; real G0 row duration', () => {
  for (const seed of [7, '7', 'song-cam']) for (const rank of ['hoc_viec', 'tho', 'tho_ca', 'chu']) {
    const task = taskOf(rank, {}, seed);
    assert.deepEqual(task, taskOf(rank, {}, seed));
    assert.ok(Object.isFrozen(task.channel.polygon));
    assert.ok(task.durationMs >= 240000 && task.durationMs <= 480000);
    assert.ok(pilotPlugin.minDurationS(task) >= task.durationMs / 1000 * .6);
    assert.ok(task.buoys.length >= 5 && task.buoys.length <= 9);
    assert.equal(task.prediction, ['hoc_viec', 'tho'].includes(rank));
    for (const buoy of task.buoys) {
      assert.equal(buoy.side === 'port' ? buoy.number % 2 : buoy.number % 2, buoy.side === 'port' ? 0 : 1);
      assert.equal(buoy.shape, buoy.side === 'port' ? 'can' : 'cone');
    }
  }
  for (const [rank, kind, length] of [['tho','cargo_ship_60',60],['tho_ca','cargo_ship_98',98],['tho_ca','feeder_120',120]]) {
    const task = taskOf(rank, { scenario: { vesselKind: kind } });
    assert.equal(task.vessel.lengthM, length);
  }
  assert.notDeepEqual(taskOf('tho', {}, 7), taskOf('tho', {}, '7'));
});

test('G3d daylight, fog and large-hull eligibility fail closed', () => {
  for (const rank of ['hoc_viec', 'tho']) {
    assert.equal(taskOf(rank, { weather: { kind: 'fog' } }).ok, false);
    assert.equal(taskOf(rank, { gameHour: 21 }).ok, false);
    assert.equal(taskOf(rank, { scenario: { vesselKind: 'feeder_120' } }).ok, false);
    assert.equal(taskOf(rank, { weather: { kind:'clear', fog:true } }).ok,false);
    assert.equal(taskOf(rank, { weather: { fog:.01 } }).ok,false);
  }
  for (const rank of ['tho_ca', 'chu']) {
    const t = taskOf(rank, { gameHour: 21, weather: { kind: 'fog' } });
    assert.equal(t.radar, true); assert.equal(t.prediction, false);
  }
  assert.equal(taskOf('invented').ok, false);
});

test('G3d Nomoto first order, 35 degree / 3s rudder slew, telegraph inertia and finite dt guards', () => {
  const task = taskOf(), input = { rudder: 1, telegraph: 4, tug: 0 };
  let s = initialPilotState(task);
  const h = PORT_DESIGN.tuning.simulation.stepSeconds;
  s = stepPilot(s, input, h, task);
  close(s.rudderDeg, 35 / 3 * h);
  close(s.yawRateRadS, PORT_DESIGN.tuning.pilot.nomotoKPerS * s.rudderDeg * Math.PI / 180 * (1-Math.exp(-h/14)));
  close(s.speedMs, 6*(1-Math.exp(-h/10)));
  for (let i=1;i<360;i++) s=stepPilot(s,input,h,task);
  close(s.rudderDeg,35); assert.ok(s.speedMs > 0 && s.speedMs < 6);
  for (const dt of [NaN,Infinity,-1,0]) assert.deepEqual(stepPilot(s,input,dt,task),s);
  for (const v of Object.values(s)) if (typeof v==='number') assert.ok(Number.isFinite(v));
});

test('G3d swept hull catches a 120m hull outside the channel while its centre is inside', () => {
  const task = taskOf('tho_ca', { scenario: { vesselKind:'feeder_120' } });
  const s = { ...initialPilotState(task), yawRad: Math.PI/2 };
  assert.ok(s.x > task.channel.leftX && s.x < task.channel.rightX);
  assert.ok(sweptHullClearance(s,s,task).channelM < 0);
  assert.equal(stepPilot(s,{rudder:0,telegraph:1,tug:0},1/120,task).grounded,true);
  assert.equal(hullCorners(s,task.vessel).length,4);
});

test('G3d sweep encloses rotating corners and buoy collisions between two clear endpoint poses', () => {
  const task=taskOf(),base=initialPilotState(task),x=task.channel.rightX-30.25;
  const a={...base,x,yawRad:70*Math.PI/180},b={...base,x,yawRad:Math.PI/2};
  assert.ok(sweptHullClearance(a,a,task).channelM>0);assert.ok(sweptHullClearance(b,b,task).channelM>0);
  assert.ok(sweptHullClearance(a,b,task).channelM<0);
  const buoy=task.buoys[0],cx=buoy.position.x+task.vessel.beamM/2+.5;
  const from={...base,x:cx,z:buoy.position.z-task.vessel.lengthM/2-1},to={...base,x:cx,z:buoy.position.z+task.vessel.lengthM/2+1};
  assert.ok(sweptHullClearance(from,from,task).buoys[0].clearanceM>0);
  assert.ok(sweptHullClearance(to,to,task).buoys[0].clearanceM>0);
  assert.ok(sweptHullClearance(from,to,task).buoys[0].clearanceM<0);
});

test('G3d board timing bands are inclusive error bands independent of reaction floor', () => {
  for (const [errorMs,grade] of [[-225.001,'miss'],[-225,'good'],[-110.001,'good'],[-110,'perfect'],[0,'perfect'],[110,'perfect'],[110.001,'good'],[225,'good'],[225.001,'miss']])
    assert.equal(gradeBeat('hoa_tieu','board',{errorMs}).grade,grade);
  const task=taskOf();
  const rec=createRecorder({task,cueProvider:pilotCueProvider(task)});
  const peak=task.ladder.firstPeakAtMs;
  for (const error of [-225,225]) {
    const r=createRecorder({task,cueProvider:pilotCueProvider(task)}).record({atMs:peak+error,kind:'tap',payload:{c:'board',id:'ladder'}});
    assert.equal(r.ok,true); assert.ok(r.event.reactionMs>=120);
  }
  assert.equal(rec.snapshot().events.length,0);
});

test('G3d ordinary ca_tau round tasks reject without exposing a pay plugin', () => {
  const result=pilotPlugin.score([],{...taskOf(),kind:'ca_tau_round'});
  assert.equal(result.valid,false); assert.ok(result.flags.includes('group_round_task'));
  assert.deepEqual(pilotPlugin.roles,['hoa_tieu','tau_keo']);
  assert.equal(makePilotRoleTask('role','tau_keo',{...ctx,rank:'tho'}).role,'tau_keo');
  assert.equal(typeof createPilotRuntime,'function'); assert.equal(typeof replayPilot,'function');
  assert.equal(typeof replayLog,'function'); assert.equal(typeof runTask,'function');
});

const fixtures=JSON.parse(fs.readFileSync(new URL('./fixtures/g3d_traces.json',import.meta.url),'utf8')).profiles;
const fixtureTask=f=>taskOf(f.rank,f.context,f.seed);
const clone=v=>structuredClone(v);
function recordAgain(task,events) {
  const recorder=createRecorder({task,cueProvider:pilotCueProvider(task)});
  for(const e of events){const r=recorder.record({atMs:e.atMs,kind:e.kind,payload:e.payload});assert.equal(r.ok,true,JSON.stringify(r));}
  return recorder.snapshot().events;
}

for(const f of fixtures) test('G3d honest '+f.name+' '+(f.context.scenario?.vesselKind??f.context.roleContext?.kind??'' )+' through own replay AND real harness', () => {
  const task=fixtureTask(f),own=replayPilot(f.events,task,{jobsTable:tables.jobs}),g0=replayLog(tables,pilotPlugin,task,f.events);
  assert.equal(own.valid,true,own.flags.join(','));assert.equal(g0.valid,true,g0.flags.join(','));
  const target=f.name.includes('sloppy')?.8:f.name.includes('average')?1:1.25;
  close(own.quality,g0.quality);close(own.quality,f.observed.quality);
  assert.ok(Math.abs(own.quality-target)<=.03,`${own.quality} target ${target}`);
  assert.ok(f.events.length<=2000);assert.ok(Object.isFrozen(own.state));
  if(task.role==='tau_keo') {assert.ok(own.state.totalImpulse>0);assert.equal(own.state.orderIndex,task.pushOrders.length);}
  else {assert.equal(own.state.passed,task.buoys.length);assert.equal(own.state.ship.grounded,false);assert.equal(own.state.tugCalled,true);}
});

test('G3d real runTask path and integer/string determinism for BOTH same-job roles', () => {
  const f=fixtures.find(f=>f.name==='pilot-tho-perfect');
  const r=runTask(tables,pilotPlugin,{seed:f.seed,rank:f.rank,ctx:{...ctx,...f.context},makeEvents:()=>clone(f.events)});
  assert.equal(r.score.valid,true);
  for(const role of pilotPlugin.roles)for(const seed of [1,'1']) {
    const context={...ctx,role};
    assert.deepEqual(pilotPlugin.makeTask(seed,'tho',context),pilotPlugin.makeTask(seed,'tho',context));
    assert.equal(pilotPlugin.makeTask(seed,'tho',context).role,role);
  }
});

test('G3d active chu actually completes both large-hull logs through G0', () => {
  for(const f of fixtures.filter(f=>f.rank==='tho_ca')) {
    const task=taskOf('chu',f.context,f.seed),result=replayLog(tables,pilotPlugin,task,f.events);
    assert.equal(result.valid,true,result.flags.join(','));assert.equal(result.quality,1.25);
  }
});

test('G3d nine-buoy apprentice course has enough real shift time to finish with honest controls', () => {
  const task=taskOf('hoc_viec',{},1),sim=createPilotRuntime(task);
  assert.equal(task.buoys.length,9);assert.ok(task.durationMs>240000&&task.durationMs<=480000);
  const rec=createRecorder({task,cueProvider:pilotCueProvider(task)});
  const go=t=>{sim.drainTo(t);while(!sim.snapshot().caughtUp)sim.advance(0);};
  const tap=(atMs,c,id)=>{go(atMs);const r=rec.record({atMs,kind:'tap',payload:{c,id}});assert.equal(r.ok,true);sim.enqueue([r.event]);};
  const board=task.ladder.firstPeakAtMs,bridge=board+317;
  tap(board,'board','ladder');tap(bridge,'bridge','handover');
  task.radio.forEach((r,i)=>tap(bridge+337*(i+1),'radio',r.correct));
  for(const b of task.buoys)tap(bridge+b.cueOffsetMs+251,'buoy',b.id);
  go(task.durationMs-501);assert.equal(sim.snapshot().state.phase,'complete');
  tap(task.durationMs-173,'finish','shift');
  const result=replayLog(tables,pilotPlugin,task,rec.snapshot().events);
  assert.equal(result.valid,true,result.flags.join(','));assert.equal(result.quality,1.25);
});

test('G3d SAME recorded stream stops on SAME tick at 20/30/60fps for all hulls and both roles', () => {
  for(const f of fixtures.filter(f=>f.name.endsWith('perfect')||f.name==='tug-real')) {
    const task=fixtureTask(f),base=replayPilot(f.events,task,{fps:20});
    for(const fps of [30,60]) {
      const replay=replayPilot(f.events,task,{fps});
      assert.equal(replay.tick,base.tick);assert.deepEqual(replay.state,base.state);assert.deepEqual(replay.beats,base.beats);
      for(const v of Object.values(replay.state.ship))if(typeof v==='number')assert.ok(Number.isFinite(v));
    }
  }
});

test('G3d all five telegraph steps, current + wind, bounded tug force, full rudder reversal and bounded ship yaw', () => {
  for(const kind of ['cargo_ship_60','cargo_ship_98','feeder_120']) {
    const task=taskOf(kind==='cargo_ship_60'?'tho':'tho_ca',{scenario:{vesselKind:kind},weather:{current:{x:.5,z:.25},wind:{x:.1,z:-.1}}});
    let s=initialPilotState(task);
    s=stepPilot(s,{telegraph:1,rudder:0,tug:0},1/120,task);close(s.vx,.6);close(s.vz,.15);
    for(let telegraph=0;telegraph<5;telegraph++) {
      const old=initialPilotState(task),next=stepPilot(old,{telegraph,rudder:0,tug:1},1/120,task);
      close(next.speedMs,task.physics.telegraphTargetsMs[telegraph]*(1-Math.exp(-1/120/10)));
      assert.ok(Math.abs(next.sideSpeedMs)<=task.physics.tugPushAccelerationMs2/120);
    }
    for(let tick=0;tick<7200;tick++)s=stepPilot(s,{telegraph:4,rudder:tick<3600?1:-1,tug:1},1/120,task);
    assert.ok(Math.abs(s.rudderDeg)<=35);assert.ok(Math.abs(s.yawRateRadS)<=.07*35*Math.PI/180);
    assert.ok(s.yawRad>=-Math.PI&&s.yawRad<=Math.PI);
    assert.equal(stepPilot(s,{telegraph:5,rudder:0,tug:0},1/120,task).fault,'invalid_input');
    assert.equal(stepPilot(s,{telegraph:1,rudder:0,tug:2},1/120,task).fault,'invalid_input');
  }
  const t=taskOf('tho',{weather:{current:{x:100,z:0},wind:{x:0,z:-100}}});
  assert.equal(t.weather.current.x,1);assert.equal(t.weather.wind.z,-1);
  assert.equal(taskOf('tho',{weather:{current:{x:NaN,z:0}}}).ok,false);
});

test('G3d D5 berth and clearance thresholds include every boundary', () => {
  for(const [speedMs,yawDeg,grade] of [[.15,3,'perfect'],[.150001,3,'good'],[.3,6,'good'],[.300001,6,'miss'],[.15,3.000001,'good'],[.3,6.000001,'miss']])
    assert.equal(gradeBeat('hoa_tieu','berth',{speedMs,yawDeg}).grade,grade);
  assert.equal(gradeBeat('hoa_tieu','buoy',{inside:true,clearanceM:15}).grade,'perfect');
  assert.equal(gradeBeat('hoa_tieu','buoy',{inside:true,clearanceM:14.999999}).grade,'good');
  assert.equal(gradeBeat('hoa_tieu','buoy',{inside:false,clearanceM:15}).grade,'miss');
  assert.equal(gradeBeat('hoa_tieu','apprentice_buoy',{correct:true,elapsedMs:4000}).grade,'perfect');
  assert.equal(gradeBeat('hoa_tieu','apprentice_buoy',{correct:true,elapsedMs:4000.001}).grade,'miss');
});

test('G3d ladder miss only waits another swell; earliest good board is a >=120ms response', () => {
  const task=taskOf(), sim=createPilotRuntime(task),rec=createRecorder({task,cueProvider:pilotCueProvider(task)});
  const tap=atMs=>{const r=rec.record({atMs,kind:'tap',payload:{c:'board',id:'ladder'}});assert.equal(r.ok,true);sim.enqueue([r.event]);sim.drainTo(atMs+1000/120);while(!sim.snapshot().caughtUp)sim.advance(0);};
  tap(task.ladder.firstPeakAtMs-500);assert.equal(sim.snapshot().state.phase,'ladder');
  assert.equal(sim.snapshot().state.flags.length,0);assert.equal(sim.snapshot().state.boardFailures,1);
  tap(task.ladder.firstPeakAtMs+task.ladder.periodMs-225);
  assert.equal(sim.snapshot().state.phase,'bridge');assert.equal(sim.snapshot().state.beats.at(-1).grade,'good');
  assert.equal(rec.snapshot().events.at(-1).reactionMs,150);
});

test('G3d original order, reaction floor120 and forged reactions pass through REAL G0 checks', () => {
  const f=fixtures.find(f=>f.name==='pilot-tho-perfect'),task=fixtureTask(f);
  const at=f.events.find(e=>e.payload.c==='bridge').atMs;
  for(const reaction of [119,120]) {
    const raw=clone(f.events),first=raw.find(e=>e.payload.c==='radio');first.atMs=at+reaction;
    const events=recordAgain(task,raw), own=replayPilot(events,task,{jobsTable:tables.jobs}),g0=replayLog(tables,pilotPlugin,task,events);
    assert.equal(own.valid,reaction===120);assert.equal(g0.valid,reaction===120);
    if(reaction===119)assert.ok(g0.flags.includes('reaction'));
  }
  const forged=clone(f.events);forged[0].reactionMs+=3;
  assert.ok(replayPilot(forged,task).flags.includes('reaction_forged'));
  const tolerance=clone(f.events);tolerance[0].reactionMs+=2;assert.equal(replayPilot(tolerance,task).valid,true);
  const reversed=clone(f.events);[reversed[1],reversed[2]]=[reversed[2],reversed[1]];
  assert.ok(replayPilot(reversed,task).flags.includes('event_order'));
  const constant=recordAgain(task,f.events.map((e,i)=>({...e,atMs:30000+i*500})));
  assert.ok(replayPilot(constant,task,{jobsTable:tables.jobs}).flags.includes('zero_jitter'));
});

test('G3d rejects duplicate/missing operations, early finish, task/role/hull substitution and fabricated berth metrics', () => {
  const f=fixtures.find(f=>f.name==='pilot-tho-perfect'),task=fixtureTask(f);
  const missing=f.events.filter(e=>!(e.payload.c==='radio'&&e.payload.id===task.radio[0].correct));
  assert.equal(replayLog(tables,pilotPlugin,task,missing).valid,false);
  const dup=clone(f.events);dup.splice(1,0,{...clone(dup[0]),atMs:dup[0].atMs+151,reactionMs:dup[0].reactionMs+151});
  assert.ok(replayPilot(dup,task).flags.includes('cue_order'));
  const early=recordAgain(task,[...f.events.slice(0,2),{atMs:f.events[1].atMs+211,kind:'tap',payload:{c:'finish',id:'shift'}}]);
  const e=replayPilot(early,task,{jobsTable:tables.jobs});assert.equal(e.valid,false);assert.ok(e.flags.includes('early_finish'));assert.ok(e.flags.includes('too_short'));
  for(const mutate of [t=>t.role='tau_keo',t=>t.seed='elsewhere',t=>t.vessel.start.z=t.berth.position.z,t=>t.vessel.beamM=1,t=>t.channel.polygon[0].x=-100000,t=>t.buoys.reverse()]) {
    const forged=clone(task);mutate(forged);assert.ok(replayPilot(f.events,forged).flags.includes('task_substitution'));
  }
  const metrics=clone(f.events);metrics.at(-1).payload.speedMs=0;metrics.at(-1).payload.yawDeg=0;
  assert.equal(replayPilot(metrics,task).valid,false);
  const teleport=clone(f.events);teleport.splice(7,0,{atMs:teleport[6].atMs+1000,reactionMs:teleport[6].atMs+1000,kind:'pt',payload:{x:task.berth.position.x*100,y:task.berth.position.z*100}});
  assert.equal(replayPilot(teleport,task).valid,false);
  const nan=clone(f.events);nan[0].atMs=NaN;assert.equal(replayLog(tables,pilotPlugin,task,nan).ok,false);
});

test('G3d replay rejects full-hull grounding, route reversal and a wrong-side/shortcut trajectory', () => {
  const f=fixtures.find(f=>f.name==='pilot-tho-perfect'),task=fixtureTask(f),bridge=f.events.find(e=>e.payload.c==='bridge').atMs;
  let raw=clone(f.events);raw.push({atMs:bridge+5000,kind:'ax',payload:{c:'rudder',v:1}},{atMs:raw.at(-1).atMs-1000,kind:'ax',payload:{c:'rudder',v:0}});raw.sort((a,b)=>a.atMs-b.atMs);
  const grounded=replayPilot(recordAgain(task,raw),task);assert.equal(grounded.valid,false);assert.ok(grounded.flags.includes('grounding'));
  raw=clone(f.events);raw.push({atMs:bridge+40000,kind:'tap',payload:{c:'telegraph',id:'astern'}});raw.sort((a,b)=>a.atMs-b.atMs);
  const reversed=replayPilot(recordAgain(task,raw),task);assert.equal(reversed.valid,false);assert.ok(reversed.flags.includes('reversed_route'));
});

test('G3d apprentice has no steering controls and cannot steer through forged input', () => {
  const f=fixtures.find(f=>f.name==='pilot-hoc_viec-perfect'),task=fixtureTask(f);
  assert.deepEqual(task.controls.axes,[]);assert.deepEqual(task.controls.keys,[]);assert.equal(task.controls.taps.telegraph,undefined);
  const events=clone(f.events);events.splice(3,0,{atMs:events[2].atMs+173,reactionMs:events[2].atMs+173,kind:'ax',payload:{c:'rudder',v:1}});
  assert.equal(replayPilot(events,task).valid,false);
});

test('G3d tug completion requires actual 1.5m hull contact and requested bounded force, including real-role context', () => {
  const f=fixtures.find(f=>f.name==='tug-perfect'),task=fixtureTask(f);
  const stationary=recordAgain(task,f.events.filter(e=>e.payload.c!=='tug_x'));
  const missing=replayPilot(stationary,task);assert.equal(missing.valid,false);assert.ok(missing.flags.includes('incomplete'));
  const reverse=clone(f.events),orders=reverse.filter(e=>e.payload.c==='order');orders[0].payload.id=task.pushOrders[1].id;
  assert.ok(replayPilot(recordAgain(task,reverse),task).flags.includes('cue_order'));
  const forged=clone(f.events);forged.find(e=>e.payload.c==='force').payload.v=2;
  assert.ok(replayPilot(forged,task).flags.includes('invalid_axis'));
  for(const seed of [42,'42'])assert.deepEqual(makePilotRoleTask(seed,'tau_keo',{...ctx,rank:'tho'}),makePilotRoleTask(seed,'tau_keo',{...ctx,rank:'tho'}));
  const real=fixtures.find(f=>f.name==='tug-real');assert.equal(replayLog(tables,pilotPlugin,fixtureTask(real),real.events).valid,true);
});

test('G3d complete eight-minute change-driven role log survives 1800-event throttle and <=2000 / complete-submit-byte budgets', () => {
  const f=fixtures.find(f=>f.name==='tug-eight-minute'),task=fixtureTask(f);
  assert.equal(task.durationMs,480000);assert.ok(f.events.at(-1).atMs>=479000);
  assert.ok(f.events.length>1800&&f.events.length<=2000);assert.ok(f.events.at(-1).atMs>=task.durationMs-100);
  for(let i=1800;i<f.events.length;i++)if(f.events[i].kind==='ax'&&f.events[i].payload.v!==0&&f.events[i-1].kind==='ax')assert.ok(f.events[i].atMs-f.events[i-1].atMs>=400);
  const events=recordAgain(task,f.events);assert.deepEqual(events,f.events);
  const submit={shiftId:'g3d',taskId:'j4:g3d',round:1,revision:1,reqId:'g3d-complete-body'};
  const rec=createRecorder({task,cueProvider:pilotCueProvider(task),submit});
  for(const e of events)assert.equal(rec.record(e).ok,true);
  assert.equal(rec.body().ok,true);assert.ok(rec.body().bytes<=262144);
  assert.equal(new TextEncoder().encode(JSON.stringify(rec.body().body)).length,rec.body().bytes);
  assert.equal(replayLog(tables,pilotPlugin,task,events).valid,true);
});

test('G3d recorder reserves real releases at 2000 events and at complete 256KiB body boundary; overflow never submits', () => {
  const task=taskOf(),rec=createRecorder({task});
  for(let i=0;i<1998;i++)assert.equal(rec.record({atMs:1000+i*173,kind:'tap',payload:{c:'centre',id:'midships'}}).ok,true);
  assert.equal(rec.record({atMs:400000,kind:'kd',payload:{c:'helm_port'}}).ok,true);
  assert.equal(rec.record({atMs:400173,kind:'tap',payload:{c:'centre',id:'midships'}}).code,'overflow');
  assert.equal(rec.releaseAll(400317).ok,true);assert.equal(rec.snapshot().events.length,2000);assert.equal(rec.snapshot().held.length,0);assert.equal(rec.body().ok,false);
  const held=createRecorder({task,submit:{reqId:'x'.repeat(261650)}});
  assert.equal(held.record({atMs:1000,kind:'kd',payload:{c:'helm_port'}}).ok,true);
  const r=held.record({atMs:1211,kind:'kd',payload:{c:'helm_stbd'}});assert.equal(r.code,'overflow');
  assert.equal(held.releaseAll(1500).ok,true);assert.ok(held.snapshot().bytes<=262144);assert.equal(held.body().ok,false);
  assert.throws(()=>createRecorder({task,submit:{reqId:'x'.repeat(262144)}}),/submit_budget/);
});

test('G3d stalled replay retains all timed controls, cannot submit while queued, and drains the boundary tick', () => {
  const f=fixtures.find(f=>f.name==='pilot-tho-perfect'),task=fixtureTask(f),sim=createPilotRuntime(task);
  sim.enqueue(f.events);let snap=sim.drainTo(f.events.at(-1).atMs+1000/120);
  assert.ok(snap.substeps<=30);assert.equal(snap.caughtUp,false);assert.ok(snap.queued>0);assert.ok(snap.backlogSeconds<=.25);
  while(!sim.snapshot().caughtUp)sim.advance(0);
  const replay=replayPilot(f.events,task);
  assert.equal(sim.snapshot().queued,0);assert.deepEqual(sim.snapshot().state,replay.state);
});
