import test from 'node:test';
import { loadTables, createMemorySoloStore, seededRandom } from './harness.mjs';
import { portPlugins, portJobContext } from '../../js/shared/v2/jobs/port/index.js';
import { createJobHost } from '../../js/shared/v2/jobs/host.js';
import { createRunner } from '../../js/jobs4/runner.js';
import { createSoloPortJobs4 } from '../../js/v2/solo/port.js';
import { V2_CLOCK_EPOCH_MS, GAME_DAY_S } from '../../js/shared/v2/clock.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRecorder} from '../../js/shared/v2/jobs/port/common.js';
import {createStevedoreReplay,createStevedoreCueProvider} from '../../js/shared/v2/jobs/port/stevedore.js';
import {createCraneCueProvider} from '../../js/shared/v2/jobs/port/crane_physics.js';
import {pilotCueProvider,createPilotRuntime} from '../../js/shared/v2/jobs/port/pilot.js';
import {weldCues} from '../../js/shared/v2/jobs/port/welder.js';
export const craneFixture=JSON.parse(fs.readFileSync(new URL('./fixtures/g3c_controls.json', import.meta.url)));
export function inputs(task){
 const cueProvider=task.jobId==='boc_xep'?createStevedoreCueProvider(task):task.jobId==='lai_cau'?createCraneCueProvider(task):task.jobId==='hoa_tieu'?pilotCueProvider(task):weldCues;
 const recorder=createRecorder({task,cueProvider});
 let at=0;const emit=(t,kind,payload)=>{at=t;const r=recorder.record({atMs:t,kind,payload});assert.equal(r.ok,true,JSON.stringify(r));return r.event;};
 if(task.jobId==='lai_cau')for(const e of craneFixture.perfect)emit(e.atMs,e.kind,e.payload);
 if(task.jobId==='hoa_tieu'){
  const board=task.ladder.firstPeakAtMs,bridge=board+317;
  emit(board,'tap',{c:'board',id:'ladder'});emit(bridge,'tap',{c:'bridge',id:'handover'});
  task.radio.forEach((r,i)=>emit(bridge+337*(i+1),'tap',{c:'radio',id:r.correct}));
  for(const b of task.buoys)emit(bridge+b.cueOffsetMs+251,'tap',{c:'buoy',id:b.id});
  const sim=createPilotRuntime(task);sim.enqueue(recorder.snapshot().events);let snap;let end=Math.max(at+1000,task.minimumDurationS*1000+337);
  for(;end<task.durationMs-500;end+=1000){snap=sim.drainTo(end);while(!snap.caughtUp)snap=sim.advance(0);if(snap.state.phase==='complete')break;}
  assert.equal(snap.state.phase,'complete');emit(end+173,'tap',{c:'finish',id:'shift'});
 }
 if(task.jobId==='tho_han')for(let i=0;i<task.seams.length;i++){
  const seam=task.seams[i];
  for(const tool of ['grind','brush']){
   emit(at+201,'pt',{x:0,y:0});emit(at+1,'kd',{c:tool});
   for(let x=5;x<=seam.lengthCm;x+=5)emit(at+200,'pt',{x,y:0});
   emit(at+1,'ku',{c:tool});emit(at+201,'tap',{c:'action',id:tool+'_done'});
  }
  emit(i===task.seams.length-1?Math.max(at+213,task.minimumMs+213):at+213,'tap',{c:'action',id:'inspect'});
 }
 if(task.jobId==='boc_xep'){
  const sim=createStevedoreReplay(task);const go=t=>{let s=sim.drainTo(t);while(!s.caughtUp)s=sim.advance(0);return s.state;};
  const push=(t,k,p)=>{const e=emit(t,k,p);sim.enqueue([e]);return go(t+10);};
  const move=(axis,target,speed)=>{
   let s=go(at+20),delta=target-s.actor[axis];if(Math.abs(delta)<.005)return;
   const start=at+193;push(start,'ax',{c:'move_'+axis,v:Math.sign(delta)});
   push(start+Math.abs(delta)/speed*1000,'ax',{c:'move_'+axis,v:0});
  };
  for(const piece of task.pieces){
   move('x',piece.from.x,1.6);move('z',piece.from.z,1.6);
   push(at+373,'kd',{c:'lift'});go(at+780);at+=783;
   move('x',piece.slot.x,.95);move('z',piece.slot.z,.95);
   const state=go(at+20);push(at+193,'pt',{x:(piece.slot.x-state.actor.x)*100,y:(piece.slot.z-state.actor.z)*100});
   const placed=push(at+175,'ku',{c:'lift'}).pieces.find(p=>p.id===piece.id);
   assert.equal(placed.status,'placed',JSON.stringify({piece:piece.id,placed}));
   push(placed.placedAtMs+piece.glowPhaseMs+300,'tap',{c:'chock',id:piece.id+'_gap'});
  }
  push(Math.max(at+377,task.minimumS*1000+377),'tap',{c:'finish',id:task.id});
 }
 return recorder.snapshot().events;
}

// These are deterministic input drivers against the authority's ACTUAL task.
// No task, scorer, runner, clock timestamp, quality or reward is substituted.
export async function completeOrdinary({ service, account, ctx, offer, setTime, epoch, tables }) {
 const events=inputs(offer.task);let elapsed=0,submitted;
 const runner=createRunner({host:createJobHost({tables,plugins:portPlugins}),clock:()=>elapsed,transport:{
  accept:body=>service.accept(account,body,ctx),
  finish:body=>{submitted=structuredClone(body);return service.finish(account,body,ctx);}
 }});
 try{
  await runner.start(offer);
  for(const event of events){elapsed=event.atMs;setTime(epoch+Math.ceil(elapsed));assert.equal(runner.record(event),true);}
  elapsed=Math.ceil(Math.max(elapsed,offer.minDurationS*1000));setTime(epoch+elapsed);
  const result=await runner.finish();
  assert.equal(result.finished,true);assert.equal(result.valid,true,JSON.stringify(result));
  assert.ok(result.money>0,JSON.stringify(result));assert.ok(result.jobXp>0,JSON.stringify(result));
  assert.deepEqual(submitted.events,events,'complete fractional envelope is unchanged');
  const again=await service.finish(account,submitted,ctx);assert.equal(again.replay,true);assert.equal(again.money,result.money);
  return {result,submitted,events};
 }finally{runner.dispose();}
}
const tables=loadTables(),epoch=Math.ceil(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3);
if (process.argv.some(arg => arg.endsWith('g3h_acceptance.test.mjs'))) for(const jobId of Object.keys(portPlugins))test('G3h real G2 solo '+jobId+' offers/input/finish earns once in shared wallet',async()=>{
 let at=epoch;const store=createMemorySoloStore(),service=createSoloPortJobs4({store,tables,now:()=>at,rng:seededRandom(123)});
 const ctx=portJobContext(tables,{canPlay:true,age:'18+',playedMinutesToday:0,accountCreatedAt:epoch-96*3600000,...(jobId==='lai_cau'?craneFixture.context:{})});
 const offer=service.offers('solo',ctx).find(o=>o.jobId===jobId);assert.equal(offer.available,true);
 const {result}=await completeOrdinary({service,account:'solo',ctx,offer,setTime:n=>at=n,epoch,tables});
 assert.equal(store.get('v2.jobs4.pendingWallet'),result.money);
 assert.equal(store.get('v2.jobs4.account.solo').xp[jobId],result.jobXp);
 const restored=createSoloPortJobs4({store,tables,now:()=>at,rng:seededRandom(123)});
 assert.equal(restored.state().pendingWallet,result.money);
});
