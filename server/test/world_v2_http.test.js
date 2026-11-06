import test from 'node:test';
import assert from 'node:assert/strict';
import { FEATURES, startServer } from '../src/main.js';
import { testConfig, getJson } from './helpers/client.mjs';
import { guest, connectPlayer, Client, clk, sleep, post } from './core_util.mjs';
import { register, loadWorldTables } from '../src/api/world_v2.js';
import { nullLogger } from '../src/log.js';
import { ACTION, ACTION_RESULT, CAPS, EVENT, S2C, SYS } from '../../js/shared/protocol.js';
import { streetScheduleForDay } from '../../js/shared/v2/world/street.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS as EPOCH } from '../../js/shared/v2/clock.js';
import { activeBenches, setBenchesV2 } from '../../js/shared/benches.js';
import { zoneOf } from '../../js/shared/v2/world/objects.js';
const eventCount=(who,type,area=null)=>who.c.all.filter(m=>m.op===S2C.EVENT&&m.type===type&&(!area||m.args[0]===Number(area.slice(1)))).length;
const until=async fn=>{for(let k=0;k<100;k++){if(fn())return;await sleep(20);}assert.fail('accepted state/lifecycle wait timed out');};

async function boot(enabled=true,include=true,tables=loadWorldTables()) {
  const config={...testConfig({TRANSPORT:'ws',INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'}),v2:{enabled}};
  let world;
  const observed={timers:[],subscriptions:{}};
  const inspect={register(app){const on=app.bus.on;app.bus.on=(key,fn)=>{observed.subscriptions[key]=(observed.subscriptions[key]??0)+1;return on(key,fn);};
    for(const method of ['every','after','loop']){const original=app.timers[method];app.timers[method]=(...args)=>{observed.timers.push([method,...args.filter(v=>typeof v!=='function')]);return original(...args);};}}};
  const features=[['g15-inspect',inspect],...FEATURES,...(include?[['api/world_v2',{register:async app=>{world=await register(app,{tables});}}]]:[])];
  const app=await startServer({config,log:nullLogger,ports:{game:0,admin:0},features});
  return {app,world,observed,game:`http://127.0.0.1:${app.ports.game}`,ws:`ws://127.0.0.1:${app.ports.game}`};
}

test('G15b live flag off: 404 world routes, identical base timer/subscriber/route counts and16 benches',async()=>{
  const before=process.env.V2_ENABLED;delete process.env.V2_ENABLED;
  try{
    let baseline;
    for(const include of [false,true]){
      const s=await boot(false,include);
      try{
        const snapshot={routes:s.app.http.routes,timers:s.observed.timers,subscriptions:s.observed.subscriptions,count:s.app.timers.count};
        if(baseline)assert.deepEqual(snapshot,baseline);else baseline=snapshot;
        assert.equal((await getJson(s.game+'/v1/world/state')).status,404);
        assert.equal((await post(s,'/v1/world/buy',{})).status,404);
        assert.equal(activeBenches().length,16);assert.equal(s.app.has('worldV2'),false);
      }finally{await s.app.stop();}
    }
    console.log('G15b off parity:',JSON.stringify({timers:baseline.count,registeredTimerNames:baseline.timers.length,subscriberKinds:Object.keys(baseline.subscriptions).length,routes:baseline.routes.length,benches:16}));
  }finally{if(before===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=before;setBenchesV2(false);}
});

test('G15b REAL HTTP + connected V2 clients: accepted derived area, identical state, one start/end; unrelated/stale/cleared/reconnect excluded',async()=>{
  const tables=loadWorldTables(),s=await boot(true,true,tables),clients=[];
  try{
    assert.equal(activeBenches().length,82);
    assert.equal((await getJson(s.game+'/v1/world/state')).status,401);
    const realBase=s.app.nowMs(),day=Math.ceil((realBase-EPOCH)/(GAME_DAY_S*1000))+1;
    const occurrence=streetScheduleForDay(tables,'K1',day).find(e=>e.startHour>0)??streetScheduleForDay(tables,'K2',day).find(e=>e.startHour>0);
    assert.ok(occurrence);const start=Math.ceil(EPOCH+(day*24+occurrence.startHour)*GAME_DAY_S*1000/24),end=Math.ceil(EPOCH+(day*24+occurrence.endHour)*GAME_DAY_S*1000/24);
    const clock={phase:'before'};
    s.app.nowMs=()=>clock.phase==='before'?realBase+(performance.now()-perfBase):clock.phase==='start'?start:clock.phase==='after'?start+3001:end;
    const perfBase=performance.now();
    // Real accepted movement positions: trusted saved spawn, then STATE through
    // the unchanged gateway Validator. No direct entity/area assignment.
    async function player(name,area,caps=CAPS.V2|CAPS.SOCIAL1){
      const auth=await guest(s,name),seed=tables.transit_geo.zones.find(z=>z.id===area).seeds[0];
      await s.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0 WHERE account_id=$3',[seed[0],seed[1],auth.account.id]);
      const who=await connectPlayer(s,name,{auth});who.auth=auth;clients.push(who);await who.c.op(S2C.SNAPSHOT);
      who.c.action(1,ACTION.CAPS,0,caps);const ack=await who.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.ACTION_RESULT&&m.args[0]===1);assert.equal(ack.args[1],ACTION_RESULT.OK);
      const session=s.app.get('sessions').get(auth.account.id);who.session=session;who.position=who.welcome.spawn;
      who.send=()=>who.c.state({x:who.position.x,z:who.position.z,clientMs:Math.floor(s.app.nowMs())&65535});who.send();await until(()=>session.lastAcceptT>=session.connectedAt);
      assert.equal(session.v.extraFlags,0);assert.equal(zoneOf(tables,session.entity.x,session.entity.z),area);return who;
    }
    const area=occurrence.zone,a=await player('PhoMot',area),b=await player('PhoHai',area),unrelated=await player('PhoXa',area==='K8'?'K7':'K8'),stale=await player('PhoCu',area),cleared=await player('PhoRoi',area),legacy=await player('PhoCuKhongV2',area,CAPS.SOCIAL1);
    // During account setup keep the good clients current without simulating a
    // vehicle or changing ownership/movement flags.
    a.send();b.send();unrelated.send();legacy.send();await sleep(60);
    await s.world.scheduler.stop();
    clock.phase='start';
    const heartbeatStart=s.app.nowMs();a.send();b.send();unrelated.send();legacy.send();
    await until(()=>[a,b,unrelated,legacy].every(w=>w.session.lastAcceptT>=heartbeatStart));
    // A real close enters limbo and clears its derived membership listener.
    await cleared.c.close();await until(()=>cleared.session.state==='limbo');
    const counts=new Map(clients.map(w=>[w,{start:eventCount(w,EVENT.V2_STREET_START,area),end:eventCount(w,EVENT.V2_STREET_END,area)}]));
    let starts=0,ends=0;const bus=s.app.get('v2bus'),off1=bus.on('v2.street.start',p=>{if(p.eventId===occurrence.id)starts++;}),off2=bus.on('v2.street.end',p=>{if(p.eventId===occurrence.id)ends++;});
    const scheduler=s.world.scheduler;await scheduler.start();
    try{
      const pa=a.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.V2_STREET_START&&m.args[0]===Number(area.slice(1))&&m.args[1]===day);
      const pb=b.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.V2_STREET_START&&m.args[0]===Number(area.slice(1))&&m.args[1]===day);
      const [ea,eb]=await Promise.all([pa,pb]);assert.deepEqual(ea.args,eb.args);assert.equal(starts,1);
      assert.equal(a.session.area,area);assert.equal(b.session.area,area);assert.equal(stale.session.area,undefined);assert.equal(cleared.session.area,undefined);
      const headers=w=>({authorization:'Bearer '+w.auth.accessToken});
      const [sa,sb]=await Promise.all([getJson(s.game+'/v1/world/state',{headers:headers(a)}),getJson(s.game+'/v1/world/state',{headers:headers(b)})]);
      assert.equal(sa.status,200);assert.deepEqual(sa.body,sb.body);assert.deepEqual(Object.keys(sa.body).sort(),['epochMs','events','version']);
      assert.ok(sa.body.events.some(e=>e.id===occurrence.id));assert.equal(starts,1);
      await scheduler.tick();await sleep(80);
      assert.equal(eventCount(a,EVENT.V2_STREET_START,area)-counts.get(a).start,1);assert.equal(eventCount(b,EVENT.V2_STREET_START,area)-counts.get(b).start,1);
      for(const [label,w] of [['unrelated',unrelated],['stale',stale],['cleared',cleared],['legacy',legacy]])assert.equal(eventCount(w,EVENT.V2_STREET_START,area)-counts.get(w).start,0,`${label} must not receive ${area}`);
      // Resume uses the existing authority; its old accepted pose predates the
      // new connection, so CAPS alone must not revive area membership.
      await stale.c.close();await until(()=>stale.session.state==='limbo');
      clock.phase='after';const resumedClient=await Client.open(s.ws+'/play');clients.push({c:resumedClient});
      resumedClient.hello(null,stale.welcome.resumeToken);await resumedClient.op(S2C.WELCOME);await resumedClient.op(S2C.WORLD);await resumedClient.wait(m=>m.op===S2C.SYSTEM&&m.code===SYS.RESUMED);
      resumedClient.action(2,ACTION.CAPS,0,CAPS.V2|CAPS.SOCIAL1);await resumedClient.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.ACTION_RESULT&&m.args[0]===2);
      scheduler.refreshAreas();assert.equal(stale.session.area,undefined);
      clock.phase='end';const at=s.app.nowMs();a.send();b.send();await until(()=>a.session.lastAcceptT>=at&&b.session.lastAcceptT>=at);
      await Promise.all([scheduler.tick(),scheduler.tick()]);
      const enda=await a.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.V2_STREET_END&&m.args[0]===Number(area.slice(1))),endb=await b.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.V2_STREET_END&&m.args[0]===Number(area.slice(1)));
      assert.deepEqual(enda.args,endb.args);assert.equal(ends,1);await sleep(80);
      assert.equal(eventCount(a,EVENT.V2_STREET_END,area)-counts.get(a).end,1);assert.equal(eventCount(b,EVENT.V2_STREET_END,area)-counts.get(b).end,1);
      assert.equal(resumedClient.all.filter(m=>m.op===S2C.EVENT&&m.type===EVENT.V2_STREET_END).length,0);
      console.log('G15b connected truth:',JSON.stringify({area,eventId:occurrence.id,clients:clients.length,identicalState:true,startPushes:starts,endPushes:ends,source:'gateway accepted STATE; no assigned area/client zone'}));
    }finally{off1();off2();await scheduler.stop();}
  }finally{for(const who of clients)await who.c.terminate();await s.app.stop();setBenchesV2(false);}
});
