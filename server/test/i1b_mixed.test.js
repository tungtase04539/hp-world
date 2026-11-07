import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createServices} from '../src/app.js';
import {i1Server,I1_FEATURES} from '../src/game/v2/integration/server.js';
import {register as portAdapter} from '../src/game/v2/features/port.js';
import {register as tourAdapter} from '../src/game/v2/features/service_tour.js';
import {register as serviceAdapter} from '../src/game/v2/features/service_jobs.js';
import {register as ordinaryAdapter} from '../src/game/v2/features/jobs4.js';
import {register as registerTalents} from '../src/api/talents.js';
import {createSo} from '../src/game/so.js';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';

test('I1b real mixed adapters reserve the ordinary engine and reject competing starts',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);t.after(()=>db.close());
 let at=Math.ceil(V2_CLOCK_EPOCH_MS+10/24*GAME_DAY_S*1000);
 const ids=[],sessions=new Map();for(let i=0;i<2;i++){
  const id=(await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(at-7*86400000)])).id;ids.push(id);
  sessions.set(id,{accountId:id,state:'active',lastAcceptT:at,channel:1,deviceId:'mixed:'+i,entity:{x:i,z:0,spd:0,yaw:0}});
 }
 const party=(await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id',[ids[0]])).id;
 for(const id of ids)await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[id,party]);
 const callbacks=new Map(),stops=[],routes=new Map(),bus={on:()=>()=>{},emit(){}},app={...createServices(),db,nowMs:()=>at,config:{v2:{enabled:true}},bus,
  onStop:fn=>stops.push(fn),timers:{every:(ms,name,fn)=>{assert.ok(ms>=1000);callbacks.set(name,fn);return()=>callbacks.delete(name);}},http:{get:(p,h)=>routes.set(p,h),post:(p,h)=>routes.set(p,h)}};
 t.after(async()=>{for(const fn of stops.reverse())await fn();assert.equal(callbacks.size,0);});
 const context=id=>({canPlay:true,dailyLimitReached:false,age:'18+',accountCreatedAt:at-7*86400000,position:{x:sessions.get(id).entity.x,z:0},jobIdleMs:0});
 // The warm port reads global DB only before the producer takes q. An accidental
 // nested call would deadlock PGlite and fail the bounded test, not get mocked away.
 app.provide('quest3Authority',{context:async id=>{await db.one('SELECT id FROM accounts WHERE id=$1',[id]);return context(id);}});
 app.provide('playtime',{usedTodayS:async id=>Number((await db.one('SELECT seconds FROM playtime_daily WHERE account_id=$1 LIMIT 1',[id]))?.seconds??0)});
 app.provide('sessions',{byAccount:sessions});app.provide('social',{sessionOf:id=>sessions.get(id)});
 app.provide('so',createSo({db,now:()=>at}));await registerTalents(app);
 for(const adapter of [tourAdapter,portAdapter,ordinaryAdapter,serviceAdapter])await adapter(app,{enabled:true,bus});
 const jobs=app.get('jobs4'),port=app.get('portShips'),tour=app.get('tourPhoto');
 const accepted=(await jobs.offers(ids[0],context(ids[0]))).find(o=>o.jobId==='phu_bep');await jobs.accept(ids[0],{taskId:accepted.taskId,reqId:1},context(ids[0]));
 await assert.rejects(port.create(ids[0],{role:'ra_hieu',reqId:'blocked:port'}),/not_eligible/);
 await assert.rejects(tour.create(ids[0],{role:'huong_dan',reqId:'blocked:tour'}),/not_eligible/);
 at+=21*60000;await jobs.offers(ids[0],context(ids[0]));
 let state=(await tour.create(ids[0],{role:'huong_dan',reqId:'tour:create'})).state;
 state=(await tour.start(ids[0],{shiftId:state.shiftId,revision:state.revision,reqId:'tour:start'})).state;
 const slot=await db.one("SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND status='accepted'",[ids[0]]);assert.equal(slot.job_id,'tour_photo');
 const offer=(await jobs.offers(ids[0],context(ids[0]))).find(o=>o.jobId==='phu_bep');
 await assert.rejects(jobs.accept(ids[0],{taskId:offer.taskId,reqId:2},context(ids[0])),/not_eligible/);
 await assert.rejects(port.create(ids[0],{role:'ra_hieu',reqId:'tour:blocks:port'}),/not_eligible/);
 await assert.rejects(jobs.finish(ids[0],{taskId:slot.task_id,reqId:3,events:[]},context(ids[0])),/not_eligible/);
 assert.deepEqual(await db.one('SELECT * FROM v2_jobs4_task WHERE id=$1',[slot.id]),slot);
 assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE source='job4_wage'")).n,0);
 assert.equal(callbacks.has('i1_port_finalize'),true);assert.equal(callbacks.has('i1_tour_finalize'),true);
 assert.equal(I1_FEATURES.filter(r=>['port','service_tour','jobs4'].includes(r.name)).length,3);assert.equal(i1Server(app).linked,false,'partial fixture intentionally has no economy providers');
});
