import test from 'node:test';
import assert from 'node:assert/strict';
import { getJson } from './helpers/client.mjs';
import { guest, joinTicket, Client, sleep, post } from './core_util.mjs';
import { loadWorldTables } from '../src/api/world_v2.js';
import { bootWorld as boot, stopWorld } from './fixtures/nx11/world_fixture.mjs';
import { ACTION, ACTION_RESULT, CAPS, EVENT, S2C, SYS } from '../../js/shared/protocol.js';
import { streetScheduleForDay } from '../../js/shared/v2/world/street.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS as EPOCH } from '../../js/shared/v2/clock.js';
import { activeBenches, setBenchesV2 } from '../../js/shared/benches.js';
import { zoneOf } from '../../js/shared/v2/world/objects.js';
const eventCount=(who,type,area=null)=>who.c.all.filter(m=>m.op===S2C.EVENT&&m.type===type&&(!area||m.args[0]===Number(area.slice(1)))).length;
const until=async fn=>{for(let k=0;k<100;k++){if(fn())return;await sleep(20);}assert.fail('accepted state/lifecycle wait timed out');};

test('G15b live flag off: 404 world routes, identical base timer/subscriber/route counts and16 benches',async()=>{
  const before=process.env.V2_ENABLED;delete process.env.V2_ENABLED;
  try{
    let baseline,baselineGraph;
    for(const includeRegistry of [false,true]){
      const s=await boot({enabled:false,includeRegistry});
      try{
        const snapshot=s.observed.snapshot();
        if(baseline){
          assert.notDeepEqual(s.graph,baselineGraph,'reference omits the registry; production keeps it gated off');
          assert.equal(s.graph.filter(name=>name==='game/v2').length,1);
          assert.equal(baselineGraph.includes('game/v2'),false);
          assert.deepEqual(snapshot,baseline);
        }else{baseline=snapshot;baselineGraph=s.graph;}
        assert.equal((await getJson(s.game+'/v1/world/state')).status,404);
        assert.equal((await post(s,'/v1/world/buy',{})).status,404);
        assert.equal(activeBenches().length,16);assert.equal(s.app.has('worldV2'),false);
        assert.equal(snapshot.provideAttempts,0);assert.deepEqual(snapshot.worldRoutes,[]);
        assert.equal(snapshot.schedulerTimers,0);assert.deepEqual(snapshot.schedulerSubscriptions,[]);
        console.log('NX11 flag-off snapshot:',JSON.stringify({includeRegistry,graph:s.graph,benches:16,...snapshot}));
      }finally{await stopWorld(s);}
    }
    console.log('G15b off parity:',JSON.stringify({timers:baseline.liveTimers,registeredTimerNames:baseline.timers.length,subscriberKinds:Object.keys(baseline.subscriptions).length,routes:baseline.routes.length,benches:16}));
  }finally{if(before===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=before;setBenchesV2(false);}
});

test('G15b REAL HTTP + connected V2 clients: accepted derived area, identical state, one start/end; unrelated/stale/cleared/reconnect excluded',async()=>{
  // Expected schedule/geometry comes from canonical data. Production's world
  // wrapper loads those tables itself; this fixture injects no tables option.
  const tables=loadWorldTables(),s=await boot(),clients=[];
  const logStart=s.app.get('v2bus').on('v2.street.start',p=>console.log('NX108 v2.street.start:',JSON.stringify(p)));
  const logEnd=s.app.get('v2bus').on('v2.street.end',p=>console.log('NX108 v2.street.end:',JSON.stringify(p)));
  try{
    assert.equal(s.startup.provideAttempts,1);assert.equal(s.startup.provided,1);assert.equal(s.startup.rejected,0);
    assert.equal(s.world,s.app.get('worldV2'));
    assert.deepEqual(s.startup.worldRoutes,['GET /v1/world/state','POST /v1/world/buy']);
    assert.equal(s.startup.schedulerTimers,1);
    assert.deepEqual(s.startup.schedulerSubscriptions,['player:join','player:leave','social:caps','conn:close']);
    assert.equal(s.startup.liveSchedulerTimers,1);assert.equal(s.startup.liveSchedulerSubscriptions,4);
    assert.equal(activeBenches().length,82);
    assert.equal((await getJson(s.game+'/v1/world/state')).status,401);
    // Boot ran the real scheduler: drain it before players or clock changes.
    const scheduler=s.world.scheduler;await scheduler.stop();
    const open=(await s.app.db.query('SELECT area,occurrence_key FROM v2_street_events WHERE ended_at IS NULL ORDER BY area,occurrence_key')).rows;
    const occupied=new Set(open.map(row=>row.area));
    const realBase=s.app.nowMs(),day=Math.ceil((realBase-EPOCH)/(GAME_DAY_S*1000))+1;
    // Keep K1/K2 preference, then try K3-K8 without altering boot history.
    const occurrence=['K1','K2','K3','K4','K5','K6','K7','K8'].filter(zone=>!occupied.has(zone))
      .flatMap(zone=>streetScheduleForDay(tables,zone,day)).find(e=>e.startHour>0);
    console.log('NX108 boot open events:',JSON.stringify(open));
    console.log('NX108 occurrence:',JSON.stringify(occurrence));
    assert.ok(occurrence);const start=Math.ceil(EPOCH+(day*24+occurrence.startHour)*GAME_DAY_S*1000/24),end=Math.ceil(EPOCH+(day*24+occurrence.endHour)*GAME_DAY_S*1000/24);
    const clock=s.clock;clock.start=start;clock.end=end;
    // Real accepted movement positions: trusted saved spawn, then STATE through
    // the unchanged gateway Validator. No direct entity/area assignment.
    async function player(name,area,caps=CAPS.V2|CAPS.SOCIAL1){
      const auth=await guest(s,name),seed=tables.transit_geo.zones.find(z=>z.id===area).seeds[0];
      await s.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0 WHERE account_id=$3',[seed[0],seed[1],auth.account.id]);
      const joined=await joinTicket(s,auth.accessToken);assert.equal(joined.status,200);
      const who={c:await Client.open(s.ws+'/play'),auth};clients.push(who);
      who.c.hello(joined.body.ticket);who.welcome=await who.c.op(S2C.WELCOME);await who.c.op(S2C.WORLD);who.c.ready();await who.c.op(S2C.SNAPSHOT);
      who.c.action(1,ACTION.CAPS,0,caps);const ack=await who.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.ACTION_RESULT&&m.args[0]===1);assert.equal(ack.args[1],ACTION_RESULT.OK);
      const session=s.app.get('sessions').get(auth.account.id);who.session=session;who.position=who.welcome.spawn;
      who.send=()=>who.c.state({x:who.position.x,z:who.position.z,clientMs:Math.floor(s.app.nowMs())&65535});who.send();await until(()=>session.lastAcceptT>=session.connectedAt);
      assert.equal(session.v.extraFlags,0);assert.equal(zoneOf(tables,session.entity.x,session.entity.z),area);return who;
    }
    const area=occurrence.zone,a=await player('PhoMot',area),b=await player('PhoHai',area),unrelated=await player('PhoXa',area==='K8'?'K7':'K8'),stale=await player('PhoCu',area),cleared=await player('PhoRoi',area),legacy=await player('PhoCuKhongV2',area,CAPS.SOCIAL1);
    // During account setup keep the good clients current without simulating a
    // vehicle or changing ownership/movement flags.
    const refreshedAt=s.app.nowMs();a.send();b.send();unrelated.send();legacy.send();
    await until(()=>[a,b,unrelated,legacy].every(w=>w.session.lastAcceptT>=refreshedAt));
    clock.phase='start';
    const heartbeatStart=s.app.nowMs();a.send();b.send();unrelated.send();legacy.send();
    await until(()=>[a,b,unrelated,legacy].every(w=>w.session.lastAcceptT>=heartbeatStart));
    // A real close enters limbo and clears its derived membership listener.
    await cleared.c.close();await until(()=>cleared.session.state==='limbo');
    // A stopped tick is a no-op. Accepted STATE above completes setup; PONGs
    // fence each connection's prior frames, including clients expecting none.
    let barrierToken=0;
    async function barrier(){
      const token=++barrierToken>>>0;
      await Promise.all(clients.map(async({c,session})=>{
        if(c.ws.readyState===3){await c.closedP;return;}
        assert.equal(c.ws.readyState,1,'protocol barrier requires a connected client');
        // Five rounds can exhaust the real four-PING burst (also on resume).
        // Observe refill eligibility without taking/resetting the server bucket.
        await until(()=>{
          const bucket=session.bPing;
          return bucket.tokens+(performance.now()-bucket.last)*bucket.rate/1000>=1;
        });
        const pong=c.wait(m=>m.op===S2C.PONG&&m.clientTime===token,3000);
        c.ping(token);await pong;
      }));
    }
    await barrier();
    const counts=new Map(clients.map(w=>[w,{start:eventCount(w,EVENT.V2_STREET_START,area),end:eventCount(w,EVENT.V2_STREET_END,area)}]));
    let starts=0,ends=0;const bus=s.app.get('v2bus'),off1=bus.on('v2.street.start',p=>{if(p.eventId===occurrence.id)starts++;}),off2=bus.on('v2.street.end',p=>{if(p.eventId===occurrence.id)ends++;});
    try{
      await scheduler.start();await barrier();
      const pa=a.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.V2_STREET_START&&m.args[0]===Number(area.slice(1))&&m.args[1]===day);
      const pb=b.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.V2_STREET_START&&m.args[0]===Number(area.slice(1))&&m.args[1]===day);
      const [ea,eb]=await Promise.all([pa,pb]);assert.deepEqual(ea.args,eb.args);assert.equal(starts,1);
      assert.equal(a.session.area,area);assert.equal(b.session.area,area);assert.equal(stale.session.area,undefined);assert.equal(cleared.session.area,undefined);
      const headers=w=>({authorization:'Bearer '+w.auth.accessToken});
      const [sa,sb]=await Promise.all([getJson(s.game+'/v1/world/state',{headers:headers(a)}),getJson(s.game+'/v1/world/state',{headers:headers(b)})]);
      assert.equal(sa.status,200);assert.deepEqual(sa.body,sb.body);assert.deepEqual(Object.keys(sa.body).sort(),['epochMs','events','version']);
      assert.ok(sa.body.events.some(e=>e.id===occurrence.id));assert.equal(starts,1);
      // Exercise the real registry with its existing service. This allocates
      // no second scheduler and must leave the first service/routes intact.
      const beforeDuplicate=s.observed.snapshot();
      assert.throws(()=>s.app.provide('worldV2',s.app.get('worldV2')),/^Error: service worldV2 already provided$/);
      assert.equal(s.app.get('worldV2'),s.world);
      const afterDuplicate=s.observed.snapshot();
      for(const key of ['routes','timers','subscriptions','liveTimers','schedulerTimers','schedulerSubscriptions'])assert.deepEqual(afterDuplicate[key],beforeDuplicate[key],`duplicate must not add ${key}`);
      const stillWorks=await getJson(s.game+'/v1/world/state',{headers:headers(a)});
      assert.equal(stillWorks.status,200);assert.deepEqual(stillWorks.body,sa.body);
      console.log('NX11 production provider:',JSON.stringify({graph:s.graph,benches:82,startup:s.startup,
        duplicate:{...afterDuplicate,sameService:s.app.get('worldV2')===s.world,httpStatus:stillWorks.status}}));
      await scheduler.tick();await barrier();
      assert.equal(eventCount(a,EVENT.V2_STREET_START,area)-counts.get(a).start,1);assert.equal(eventCount(b,EVENT.V2_STREET_START,area)-counts.get(b).start,1);
      for(const [label,w] of [['unrelated',unrelated],['stale',stale],['cleared',cleared],['legacy',legacy]])assert.equal(eventCount(w,EVENT.V2_STREET_START,area)-counts.get(w).start,0,`${label} must not receive ${area}`);
      // Resume uses the existing authority; its old accepted pose predates the
      // new connection, so CAPS alone must not revive area membership.
      await stale.c.close();await until(()=>stale.session.state==='limbo');
      clock.phase='after';const resumedClient=await Client.open(s.ws+'/play');clients.push({c:resumedClient,session:stale.session});
      resumedClient.hello(null,stale.welcome.resumeToken);await resumedClient.op(S2C.WELCOME);await resumedClient.op(S2C.WORLD);await resumedClient.wait(m=>m.op===S2C.SYSTEM&&m.code===SYS.RESUMED);
      resumedClient.action(2,ACTION.CAPS,0,CAPS.V2|CAPS.SOCIAL1);await resumedClient.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.ACTION_RESULT&&m.args[0]===2);
      scheduler.refreshAreas();assert.equal(stale.session.area,undefined);
      clock.phase='end';const at=s.app.nowMs();a.send();b.send();await until(()=>a.session.lastAcceptT>=at&&b.session.lastAcceptT>=at);
      await Promise.all([scheduler.tick(),scheduler.tick()]);await barrier();
      const enda=await a.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.V2_STREET_END&&m.args[0]===Number(area.slice(1))),endb=await b.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.V2_STREET_END&&m.args[0]===Number(area.slice(1)));
      assert.deepEqual(enda.args,endb.args);assert.equal(ends,1);
      assert.equal(eventCount(a,EVENT.V2_STREET_END,area)-counts.get(a).end,1);assert.equal(eventCount(b,EVENT.V2_STREET_END,area)-counts.get(b).end,1);
      assert.equal(resumedClient.all.filter(m=>m.op===S2C.EVENT&&m.type===EVENT.V2_STREET_END).length,0);
      for(const [label,w] of [['unrelated',unrelated],['stale',stale],['cleared',cleared],['legacy',legacy]])assert.equal(eventCount(w,EVENT.V2_STREET_END,area)-counts.get(w).end,0,`${label} must not receive end for ${area}`);
      await scheduler.stop();await scheduler.start();await Promise.all([scheduler.tick(),scheduler.tick()]);await barrier();
      assert.equal(starts,1);assert.equal(ends,1,'restart/replay must not emit a second end');
      assert.equal(eventCount(a,EVENT.V2_STREET_END,area)-counts.get(a).end,1);assert.equal(eventCount(b,EVENT.V2_STREET_END,area)-counts.get(b).end,1);
      console.log('G15b connected truth:',JSON.stringify({area,eventId:occurrence.id,clients:clients.length,identicalState:true,startPushes:starts,endPushes:ends,restartReplay:true,exclusions:['unrelated','stale','cleared','legacy','reconnect'],source:'gateway accepted STATE; no assigned area/client zone'}));
    }finally{off1();off2();await scheduler.stop();}
  }finally{logStart();logEnd();await stopWorld(s,clients);}
});
