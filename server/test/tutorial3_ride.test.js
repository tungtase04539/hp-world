import test from 'node:test';
import assert from 'node:assert/strict';
import { createTutorial3Ride } from '../src/game/tutorial3_ride.js';

function fixture() {
  let t = 10000, step = 11, moves = 0;
  const origin = { x: 10, z: 20, reachable: true }, tea = { x: 1000, z: 1000, reachable: true }, station = { x: 0, z: 0, reachable: true };
  const s = { id: 7, conn: {}, state: 'active', entity: { x: 10, z: 20, mode: 0 }, lastAcceptT: t, corrEpoch: 0, v: {} };
  let session = s;
  const ctx = { sessionId: 7, canPlay: true };
  const api = createTutorial3Ride({ sessionOf: () => session,
    state: async () => ({ onboarding: { step, finished: false } }),
    resolveTarget: target => target.npcId ? tea : target.landmarkId === 'postoffice' ? origin : station,
    now: () => t, move: (session, to) => { moves++; Object.assign(session.entity, to); session.corrEpoch++; } });
  return { s, ctx, active: () => api.active(s), call: body => api.request('account', { stepId: 'T11', ...body }, ctx),
    tick(ms) { t += ms; s.lastAcceptT = t; }, setStep(n) { step = n; }, replace() { session = { ...s, id: 8 }; }, moves: () => moves };
}

test('S30 ride requires a claimed previous chapter, fixed origin and fresh WALK; finish is replay safe', async()=>{
  let t=10000,moves=0;
  const progress=[{questId:'story.1.3',status:'done'}];
  const s={id:9,conn:{},state:'active',entity:{x:0,z:0,mode:0},lastAcceptT:t,corrEpoch:0,v:{}};
  const ctx={sessionId:9,canPlay:true};
  const api=createTutorial3Ride({sessionOf:()=>s,state:async()=>({onboarding:{step:0,finished:true},progress}),
    resolveTarget:target=>({x:target.npcId==='linh_sang'?0:100,z:0,reachable:true}),now:()=>t,
    move:(_s,to)=>{moves++;Object.assign(s.entity,to);s.corrEpoch++;}});
  const call=body=>api.request('account',{stepId:'S30_2',...body},ctx);
  await assert.rejects(call({action:'start'}),/ride_wrong_step/);
  progress[0].status='claimed';const r=await call({action:'start'});
  await assert.rejects(call({action:'finish',rideId:r.rideId}),/ride_too_soon/);
  t+=75000;s.lastAcceptT=t;
  await call({action:'finish',rideId:r.rideId});await call({action:'finish',rideId:r.rideId});assert.equal(moves,1);
  assert.deepEqual({x:s.entity.x,z:s.entity.z},{x:100,z:0});
});

test('S30 first pickup uses accepted pose, rejects client pins and cannot precede an already active C1',async()=>{
  let time=10000,moves=0;const progress=[];
  const s={id:10,conn:{},state:'active',entity:{x:570,z:120,mode:0},lastAcceptT:time,corrEpoch:0,v:{}};
  const ctx={sessionId:10,canPlay:true};
  const api=createTutorial3Ride({sessionOf:()=>s,state:async()=>({progress}),resolveTarget:()=>({x:20.1,z:68.57,reachable:true}),now:()=>time,move:(_s,to)=>{moves++;Object.assign(s.entity,to);s.corrEpoch++;}});
  const call=b=>api.request('a',{stepId:'S30_1',...b},ctx);
  await assert.rejects(call({action:'start',position:{x:0,z:0}}),/bad_request/);
  progress.push({questId:'story.1.1',status:'active'});await assert.rejects(call({action:'start'}),/ride_wrong_step/);progress.length=0;
  const r=await call({action:'start'});assert.deepEqual(r.origin,{x:570,z:120});
  time+=75000;s.lastAcceptT=time;await call({action:'finish',rideId:r.rideId});await call({action:'finish',rideId:r.rideId});assert.equal(moves,1);
});
test('fixed endpoints, minimum duration and concurrent finish replay move exactly once', async () => {
  const f = fixture(), ride = await f.call({ action: 'start' });
  assert.equal(ride.durationMs, 75000); assert.deepEqual(ride.destination, { x: 1000, z: 1000 });
  f.tick(74999);
  await assert.rejects(f.call({ action: 'finish', rideId: ride.rideId }), /ride_too_soon/);
  assert.equal((await f.call({ action: 'start' })).startedAt, ride.startedAt);
  f.tick(1);
  const replies = await Promise.all([1, 2].map(() => f.call({ action: 'finish', rideId: ride.rideId })));
  assert.deepEqual(replies[0], replies[1]); assert.equal(f.moves(), 1);
  assert.equal(replies[0].skipped, false);
  f.s.entity.x = -500; f.setStep(12);
  assert.equal((await f.call({ action: 'start' })).status, 'completed'); assert.equal(f.moves(), 1);
});
test('explicit skip is immediate and cannot replay or supply coordinates', async () => {
  const f = fixture(), ride = await f.call({ action: 'start' });
  await assert.rejects(f.call({ action: 'skip', rideId: 'wrong' }), /ride_mismatch/);
  await assert.rejects(f.call({ action: 'skip', rideId: ride.rideId, x: 2000 }), /bad_request/);
  const result = await f.call({ action: 'skip', rideId: ride.rideId });
  assert.equal(result.skipped, true); assert.equal(f.moves(), 1);
  await f.call({ action: 'skip', rideId: ride.rideId }); assert.equal(f.moves(), 1);
});
test('origin, fresh accepted state, pending correction, step and playtime fail closed', async () => {
  for (const change of [f => { f.s.entity.x = 15; }, f => { f.s.lastAcceptT -= 2001; },
    f => { f.s.v.pending = true; }, f => f.setStep(10), f => { f.ctx.canPlay = false; },
    f => { f.s.entity.mode = 4; }]) {
    const f = fixture(); change(f); await assert.rejects(f.call({ action: 'start' })); assert.equal(f.moves(), 0);
  }
});
test('transient reconnect recovers receipt; disconnect, changed epoch or session cannot finish', async () => {
  const f = fixture(), ride = await f.call({ action: 'start' });
  f.s.conn = null; f.s.state = 'limbo';
  await assert.rejects(f.call({ action: 'skip', rideId: ride.rideId }), /ride_unavailable/);
  f.s.conn = {}; f.s.state = 'active'; f.tick(76000);
  assert.equal((await f.call({ action: 'status' })).rideId, ride.rideId);
  f.s.corrEpoch++;
  await assert.rejects(f.call({ action: 'finish', rideId: ride.rideId }), /ride_mismatch/);
  f.replace(); await assert.rejects(f.call({ action: 'skip', rideId: ride.rideId }), /ride_unavailable/);
  assert.equal(f.moves(), 0);
});

test('pending STATE has a retryable code while wrong mode stays terminal and receipt expiry stays enforced', async () => {
  const f = fixture(), ride = await f.call({ action: 'start' });
  f.tick(76000); f.s.lastAcceptT -= 3000;
  await assert.rejects(f.call({ action: 'finish', rideId: ride.rideId }), { code: 'ride_state_pending', status: 409 });
  assert.equal(f.s.tutorial3Ride.id, ride.rideId); assert.equal(f.moves(), 0);
  f.s.entity.mode = 4;
  await assert.rejects(f.call({ action: 'finish', rideId: ride.rideId }), { code: 'ride_wrong_origin', status: 409 });
  f.s.entity.mode = 0; f.tick(30000);
  await assert.rejects(f.call({ action: 'finish', rideId: ride.rideId }), { code: 'ride_mismatch', status: 409 });
  assert.equal(f.s.tutorial3Ride, null); assert.equal(f.moves(), 0);
});
test('finish checks current origin and progress again; T13 uses tea to station', async () => {
  const f = fixture(), ride = await f.call({ action: 'start' }); f.tick(75000);
  f.s.entity.x += 5; await assert.rejects(f.call({ action: 'finish', rideId: ride.rideId }), /ride_wrong_origin/);
  f.s.entity.x -= 5;
  const retry = await f.call({ action: 'start' }); f.setStep(12);
  await assert.rejects(f.call({ action: 'skip', rideId: retry.rideId }), /ride_mismatch/);
  assert.equal(f.s.tutorial3Ride, null);
  const g = fixture(); g.setStep(13); Object.assign(g.s.entity, { x: 1000, z: 1000 });
  const trip = await g.call({ action: 'start', stepId: 'T13' });
  assert.deepEqual(trip.destination, { x: 0, z: 0 });
  await g.call({ action: 'skip', stepId: 'T13', rideId: trip.rideId }); assert.equal(g.moves(), 1);
});
test('abandoned ride expires synchronously without movement and releases quest guard', async () => {
  const f = fixture(); await f.call({ action: 'start' }); assert.equal(f.active(), true);
  f.tick(105001); assert.equal(f.active(), false); assert.equal(f.moves(), 0);
  assert.equal(f.s.tutorial3Ride, null); assert.equal((await f.call({ action: 'status' })).status, 'idle');
});
test('explicit cancel releases without requiring unchanged epoch, position or step; completed cancel is receipt only', async () => {
  const f = fixture(), trip = await f.call({ action: 'start' });
  f.setStep(12); f.s.entity.x += 20; f.s.corrEpoch++;
  assert.equal((await f.call({ action: 'cancel', rideId: trip.rideId })).status, 'cancelled');
  assert.equal(f.moves(), 0); assert.equal(f.active(), false);
  const g = fixture(), done = await g.call({ action: 'start' });
  await g.call({ action: 'skip', rideId: done.rideId });
  assert.equal((await g.call({ action: 'cancel', rideId: done.rideId })).status, 'completed'); assert.equal(g.moves(), 1);
});
test('rate limit rejects excess requests before queued expensive state reads', async () => {
  const f = fixture();
  const results = await Promise.allSettled(Array.from({ length: 50 }, () => f.call({ action: 'status' })));
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 10);
  assert.ok(results.filter(r => r.status === 'rejected').every(r => r.reason.status === 429));
  f.tick(1000); assert.equal((await f.call({ action: 'status' })).status, 'idle');
});
