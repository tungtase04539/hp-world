import test from 'node:test';
import assert from 'node:assert/strict';
import { rideDefinition, rideRoute, ridePoint } from '../js/shared/tutorial3_ride.js';
import { quest3PublicPoints, createQuest3World } from '../server/src/game/quest3_world.js';
import { loadQuest3Content } from '../server/src/game/quest3_engine.js';

test('scripted routes follow directed public road edges and right-hand lanes deterministically', async () => {
  const world = createQuest3World({ points: quest3PublicPoints(), content: await loadQuest3Content() });
  const points = { station: world.resolveTarget({ landmarkId: 'station' }), postoffice: world.resolveTarget({ landmarkId: 'postoffice' }), tea: world.resolveTarget({ npcId: 'yen_tra' }) };
  assert.equal(rideDefinition('T10', points), null);
  for (const step of ['T11', 'T13']) {
    const def = rideDefinition(step, points), route = rideRoute(def.from, def.to);
    assert.equal(def.durationMs, 75000);
    assert.ok(route.length > 1500 && route.length < 2200);
    assert.deepEqual(route.legs.map(l => l.code), rideRoute(def.from, def.to).legs.map(l => l.code));
    for (const leg of route.legs) {
      const reverse = leg.code & 1;
      assert.ok(!leg.edge.oneway || leg.edge.oneway === (reverse ? 2 : 1));
      const p = ridePoint(route, (leg.start + leg.edge.L / 2) / route.length);
      assert.ok([p.x, p.z, p.tx, p.tz].every(Number.isFinite));
      assert.ok(Math.abs(Math.hypot(p.tx, p.tz) - 1) < 1e-5);
    }
    assert.deepEqual(ridePoint(route, -1), ridePoint(route, 0));
    assert.deepEqual(ridePoint(route, 2), ridePoint(route, 1));
  }
});

test('ride routing skips orphan graph nodes after sub-metre node contraction', () => {
  const route = rideRoute({ x: 564.3, z: 138 }, { x: 0, z: 0 });
  assert.ok(route.length > 800 && route.length < 1000, `unexpected route length ${route.length}`);
  assert.ok(route.legs.length > 0);
  assert.ok(route.legs.every(({ edge }) => edge && edge.L > 0));
});
import fs from 'node:fs';
import { createTutorial3Ride } from '../server/src/game/tutorial3_ride.js';

test('C1b T11/T13 finish and skip wait for accepted state after RESUME without cancelling', async () => {
  const source = fs.readFileSync(new URL('../js/ui/tutorial3_ride.js', import.meta.url), 'utf8');
  const body = source.slice(source.indexOf('  async function finish(action)'), source.indexOf('  const offCamera ='));
  const make = new Function('qnet', 'ctx', 'performance', 'receipt', 'step', `
    let busy=false,done=false,retryAt=0,requestedAction=null,cleaned=0;
    const cleanup=()=>{cleaned++;done=true;}, tr=(vi,en)=>en;
    ${body}
    return {finish,cleaned:()=>cleaned};
  `);
  for (const step of ['T11', 'T13']) for (const action of ['finish', 'skip']) {
    let time = 0, moves = 0, cancels = 0;
    const s = { id: 1, state: 'active', conn: {}, entity: { x: 0, z: 0, mode: 0 }, corrEpoch: 0, lastAcceptT: 0, v: {} };
    const ctx = { sessionId: 1, canPlay: true };
    const api = createTutorial3Ride({ sessionOf: () => s, now: () => time,
      state: async () => ({ onboarding: { step: Number(step.slice(1)) } }),
      resolveTarget: () => ({ x: 0, z: 0, reachable: true }),
      move: () => { moves++; s.corrEpoch++; } });
    const request = (action, rideId) => api.request('account', { action, stepId: step, ...(rideId ? { rideId } : {}) }, ctx);
    const receipt = await request('start');
    s.state = 'limbo'; s.conn = null; time = 76000;
    s.state = 'active'; s.conn = {}; // RESUME/CAPS ready, no accepted WALK yet.
    const errors = [], actions = [];
    const qnet = { async ride(a, st, id) {
      assert.equal(st, step); assert.equal(id, receipt.rideId); actions.push(a);
      if (a === 'cancel') cancels++;
      try { return { ok: true, data: await request(a, id) }; }
      catch (e) { errors.push(e.code); return { ok: false, status: e.status, error: e.code }; }
    } };
    const scene = make(qnet, { ui: { toast() {} } }, { now: () => time }, receipt, step);
    await scene.finish(action);
    assert.deepEqual(errors, ['ride_state_pending']);
    assert.equal(scene.cleaned(), 0); assert.equal(s.tutorial3Ride.id, receipt.rideId); assert.equal(moves, 0);
    time += 1000; s.lastAcceptT = time; s.v.pending = true;
    await scene.finish('skip'); // The original action must survive retries.
    assert.equal(errors.at(-1), 'ride_state_pending'); assert.equal(scene.cleaned(), 0);
    time += 1000; s.lastAcceptT = time; s.v.pending = false;
    await scene.finish('skip');
    assert.equal(scene.cleaned(), 1); assert.equal(moves, 1); assert.equal(cancels, 0);
    assert.deepEqual(actions, [action, action, action]);
    const replay = await request(action, receipt.rideId);
    assert.equal(replay.status, 'completed'); assert.equal(replay.skipped, action === 'skip'); assert.equal(moves, 1);
  }
});

test('C1b protected scene suppresses real physics dispatch but resumes it on cleanup', () => {
  const source=fs.readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  const body=source.slice(source.indexOf('      const pv = pState.mounted ? null : gamehooks.pose(gameCtx);'),source.indexOf('    clampToPlayArea(pState.pos);'));
  const dispatch=new Function('pState','gamehooks','gameCtx','applyPose','clearPose','modal','updateMounted','dt','time','updatePlayerOnFoot','player','{'+body);
  const pState={mounted:null,pos:{x:0,z:0}},gameCtx={tutorialRide:true};
  let collisions=0;
  const physics=()=>{collisions++;pState.pos.x+=.7;};
  const tick=()=>dispatch(pState,{pose:()=>null},gameCtx,()=>{},()=>{},false,physics,.05,0,physics,{animate(){}});
  for(let i=0;i<1500;i++)tick();
  assert.equal(collisions,0);assert.equal(pState.pos.x,0);
  gameCtx.tutorialRide=false;tick();assert.equal(collisions,1);
});

test('C1b finish keeps receipt on transport/CAPS failure and replays after a lost committed response',async()=>{
  const source=fs.readFileSync(new URL('../js/ui/tutorial3_ride.js',import.meta.url),'utf8');
  const body=source.slice(source.indexOf('  async function finish(action)'),source.indexOf("  const offCamera ="));
  const make=new Function('qnet','ctx','performance','receipt',`
    let busy=false,done=false,retryAt=0,requestedAction=null,cleaned=0;
    const step='T11', cleanup=()=>{cleaned++;done=true;}, tr=(vi,en)=>en;
    ${body}
    return {finish,cleaned:()=>cleaned};
  `);
  let time=75000,moves=0,calls=0,cancels=0;
  const qnet={async ride(action,step,id){
    if(action==='cancel'){cancels++;return;}
    assert.equal(id,'receipt');calls++;
    if(calls===1)return {ok:false,error:'unsupported'};
    if(calls===2){moves++;return {ok:false,error:'service_unavailable'};}
    return {ok:true,data:{status:'completed'}};
  }};
  const scene=make(qnet,{ui:{toast(){}}},{now:()=>time},{rideId:'receipt'});
  await scene.finish('finish');assert.equal(scene.cleaned(),0);
  await scene.finish('finish');assert.equal(calls,1);
  time+=1000;await scene.finish('finish');assert.equal(scene.cleaned(),0);
  time+=1000;await scene.finish('finish');assert.equal(scene.cleaned(),1);
  assert.equal(moves,1);assert.equal(cancels,0);
});
