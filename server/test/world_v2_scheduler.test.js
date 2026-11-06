import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createDb } from '../src/db/db.js';
import { createBus, createServices } from '../src/app.js';
import { createV2Bus } from '../src/game/v2/bus.js';
import { createStreetScheduler } from '../src/game/street_events.js';
import { loadWorldTables, register } from '../src/api/world_v2.js';
import { streetScheduleForDay, streetEventsAt } from '../../js/shared/v2/world/street.js';
import { zoneOf } from '../../js/shared/v2/world/objects.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS as EPOCH, gameTime } from '../../js/shared/v2/clock.js';
const boundary=(e,end=false)=>Math.ceil(EPOCH+(e.gameDay*24+(end?e.endHour:e.startHour))*GAME_DAY_S*1000/24);
const currentEvent=(tables,day=0)=>streetScheduleForDay(tables,'K1',day).find(e=>e.startHour>0)??streetScheduleForDay(tables,'K2',day).find(e=>e.startHour>0);

async function fixture(t) {
  const db=await createDb({driver:'pglite'});t.after(()=>db.close());
  await db.exec(fs.readFileSync(new URL('../src/db/migrations/230_events.sql',import.meta.url),'utf8'));
  const tables=loadWorldTables(),event=currentEvent(tables),sessions=new Map(),services=createServices(),timers=new Map(),bus=createBus({error(){}}),push=createV2Bus(),events=[];
  let at=boundary(event)-1;
  for(const kind of ['v2.street.start','v2.street.end'])push.on(kind,payload=>events.push({kind,payload,recipients:[...sessions].filter(([,s])=>s.state==='active'&&s.conn&&s.area===payload.area).map(([id])=>id)}));
  services.provide('sessions',{byAccount:sessions});services.provide('v2bus',push);
  const app={...services,config:{v2:{enabled:true}},db,bus,nowMs:()=>at,
    timers:{every:(ms,name,fn)=>{assert.equal(ms,10000);assert.equal(name,'v2_street_events');assert.equal(timers.size,0);timers.set(name,fn);return()=>timers.delete(name);}}};
  let scheduler=createStreetScheduler({app,tables,db});t.after(()=>scheduler.stop());
  function session(id,area=event.zone){
    const seed=tables.transit_geo.zones.find(z=>z.id===area).seeds[0],s={conn:{},state:'active',lastAcceptT:at,entity:{x:seed[0],z:seed[1],mode:0},v:{pending:false}};
    sessions.set(id,s);assert.equal(zoneOf(tables,s.entity.x,s.entity.z),area);return s;
  }
  const fresh=()=>{for(const s of sessions.values())s.lastAcceptT=at;};
  return {app,db,tables,event,sessions,session,events,timers,fresh,now:()=>at,setNow:n=>at=n,
    get scheduler(){return scheduler;},async restart(){await scheduler.stop();scheduler=createStreetScheduler({app,tables,db});await scheduler.start();return scheduler;}};
}
const byId=(f,kind,id=f.event.id)=>f.events.filter(e=>e.kind===kind&&e.payload.eventId===id);

test('G15b scheduler: serialized overlapping ticks, shared today schedule, identical membership, committed start/end once',async t=>{
  const f=await fixture(t),a=f.session('a'),b=f.session('b'),other=f.session('other',f.event.zone==='K8'?'K7':'K8'),stale=f.session('stale');
  await f.scheduler.start();assert.equal(f.timers.size,1);assert.equal(byId(f,'v2.street.start').length,0);
  f.setNow(boundary(f.event));f.fresh();stale.lastAcceptT=f.now()-2001;stale.area=f.event.zone;
  let live=0,max=0;const tx=f.db.tx;
  f.db.tx=async fn=>{live++;max=Math.max(max,live);try{return await tx(fn);}finally{live--;}};
  const states=await Promise.all(Array.from({length:6},()=>f.scheduler.state()));f.db.tx=tx;
  assert.equal(max,1,'no overlapping async transactions');for(const s of states)assert.deepEqual(s,states[0]);
  assert.deepEqual(Object.keys(states[0]).sort(),['epochMs','events','version']);assert.equal(states[0].epochMs,EPOCH);
  const expected=Array.from({length:8},(_,i)=>streetScheduleForDay(f.tables,`K${i+1}`,gameTime(f.now()).day)).flat();
  assert.deepEqual(new Set(states[0].events.map(e=>e.id)),new Set(expected.map(e=>e.id)));
  const [push]=byId(f,'v2.street.start');assert.deepEqual(push.recipients,['a','b']);assert.equal(stale.area,undefined);
  assert.equal(other.area,zoneOf(f.tables,other.entity.x,other.entity.z));assert.deepEqual(push.payload,{area:f.event.zone,eventId:f.event.id,typeId:f.event.type,gameDay:f.event.gameDay,startHour:f.event.startHour,endHour:f.event.endHour});
  assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_street_events WHERE occurrence_key=$1',[f.event.id])).n,1);
  await f.restart();assert.equal(byId(f,'v2.street.start').length,1,'restart active does not duplicate');
  const stored=(await f.db.query('SELECT * FROM v2_street_events WHERE occurrence_key=$1',[f.event.id])).rows[0];assert.ok(stored.started_at);assert.equal(stored.ended_at,null);
  f.setNow(boundary(f.event,true));f.fresh();await Promise.all([f.scheduler.tick(),f.scheduler.tick()]);
  assert.equal(byId(f,'v2.street.end').length,1);assert.deepEqual(byId(f,'v2.street.end')[0].payload,{area:f.event.zone,eventId:f.event.id});
  assert.ok((await f.db.one('SELECT ended_at FROM v2_street_events WHERE occurrence_key=$1',[f.event.id])).ended_at);
  assert.equal(streetEventsAt(f.tables,f.event.zone,f.now()).some(e=>e.id===f.event.id),false);
  await f.restart();assert.equal(byId(f,'v2.street.end').length,1);
});

test('G15b scheduler: restart derives ended DB rows without RAM; time leap and wholly missed events are silent history',async t=>{
  const f=await fixture(t);await f.scheduler.start();f.setNow(boundary(f.event));await f.scheduler.tick();
  await f.scheduler.stop();f.setNow(boundary(f.event,true)+1);await f.restart();
  assert.equal(byId(f,'v2.street.end').length,1,'DB drives end after restart');
  const oldDay=f.event.gameDay;f.setNow(EPOCH+(oldDay+4)*GAME_DAY_S*1000+23*GAME_DAY_S/24*1000);await f.scheduler.tick();
  const state=await f.scheduler.state();assert.ok(state.events.every(e=>e.gameDay===oldDay+4));
  const miss=currentEvent(f.tables,oldDay+4);assert.ok(boundary(miss,true)<=f.now(),'fixture missed occurrence');
  assert.equal(byId(f,'v2.street.start',miss.id).length,0);assert.equal(byId(f,'v2.street.end',miss.id).length,0);
  const historical=await f.db.one('SELECT started_at,ended_at FROM v2_street_events WHERE occurrence_key=$1',[miss.id]);
  assert.equal(historical.started_at,null);assert.ok(historical.ended_at);
  assert.ok(state.events.some(e=>e.id===miss.id));await f.restart();assert.equal(byId(f,'v2.street.start',miss.id).length,0);
});

test('G15b scheduler: rollback never emits, retry emits only committed UPDATE RETURNING transition',async t=>{
  const f=await fixture(t);await f.scheduler.start();f.setNow(boundary(f.event));const tx=f.db.tx;
  f.db.tx=fn=>tx(async q=>{await fn(q);throw Error('rollback_occurrence');});
  await assert.rejects(f.scheduler.tick(),/rollback_occurrence/);assert.equal(byId(f,'v2.street.start').length,0);
  assert.equal(await f.db.one('SELECT 1 FROM v2_street_events WHERE occurrence_key=$1',[f.event.id]),null);
  f.db.tx=tx;await f.scheduler.tick();assert.equal(byId(f,'v2.street.start').length,1);
  f.setNow(boundary(f.event,true));f.db.tx=fn=>tx(async q=>{await fn(q);throw Error('rollback_end');});
  await assert.rejects(f.scheduler.tick(),/rollback_end/);assert.equal(byId(f,'v2.street.end').length,0);
  assert.equal((await f.db.one('SELECT ended_at FROM v2_street_events WHERE occurrence_key=$1',[f.event.id])).ended_at,null);
  f.db.tx=tx;await f.scheduler.tick();await f.scheduler.tick();assert.equal(byId(f,'v2.street.end').length,1);
});

test('G15b area ownership: fresh accepted entity only; clear closed/stale/reconnect/out-of-core, dispose only own assignments',async t=>{
  const f=await fixture(t),a=f.session('a'),b=f.session('b'),missing=f.session('missing');await f.scheduler.start();
  assert.equal(a.area,f.event.zone);assert.equal(b.area,f.event.zone);
  a.entity.x=2000;a.entity.z=0;missing.entity=null;f.scheduler.refreshAreas();assert.equal(a.area,undefined);assert.equal(missing.area,undefined);
  const pos=f.tables.transit_geo.zones[0].seeds[0];Object.assign(a.entity,{x:pos[0],z:pos[1]});a.lastAcceptT=f.now()-3000;f.app.bus.emit('social:caps',{session:a});assert.equal(a.area,undefined);
  a.lastAcceptT=f.now();a.state='closed';f.scheduler.refreshAreas();assert.equal(a.area,undefined);
  a.state='active';f.scheduler.refreshAreas();assert.equal(a.area,'K1');
  a.conn=null;f.app.bus.emit('conn:close',{conn:{}});assert.equal(a.area,undefined);
  a.conn={};a.lastAcceptT=f.now()-2500;f.app.bus.emit('social:caps',{session:a});assert.equal(a.area,undefined,'reconnect old pose cannot revive membership');
  a.lastAcceptT=f.now();f.app.bus.emit('social:caps',{session:a});assert.equal(a.area,'K1');
  // Another owner changes a membership after G15's last assignment.
  b.area='other-owner';await f.scheduler.stop();assert.equal(a.area,undefined);assert.equal(b.area,'other-owner');assert.equal(f.timers.size,0);
  for(const name of ['player:join','player:leave','social:caps','conn:close'])assert.equal(f.app.bus.listenerCount(name),0);
  assert.equal(await f.scheduler.tick(),null);assert.equal(await f.scheduler.state(),null);
});

test('G15b disabled register: strict enable precedence, zero app calls/subscribers/timers/routes',async t=>{
  const env=process.env.V2_ENABLED;t.after(()=>env===undefined?delete process.env.V2_ENABLED:process.env.V2_ENABLED=env);
  for(const [config,enabled,environment]of [[false,undefined,'1'],['true',undefined,'1'],[true,false,'1'],[undefined,undefined,'0'],[undefined,undefined,undefined]]){
    if(environment===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=environment;
    let calls=0;const app=new Proxy({config:{v2:{enabled:config}}},{get:(target,key)=>key==='config'?target.config:(()=>{calls++;throw Error('off app call');})});
    assert.equal(await register(app,{enabled}),undefined);assert.equal(calls,0);
  }
});
