import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {register} from '../src/game/jobs4/service.js';
import {v2bus,bindV2Bus} from '../src/game/v2/bus.js';
import {atHour} from '../../tests/v2/g6f_contract.test.mjs';
import {createJobs4} from '../src/game/jobs4/index.js';
import {servicePlugins} from '../../js/shared/v2/jobs/service/index.js';
import {tables,serviceContext,serviceLog} from '../../tests/v2/g6f_contract.test.mjs';
let db;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});after(async()=>db?.close());
test('G6f explicit disabled registration has zero app/db/bus/route/cleanup operations',async()=>{
 let calls=0;const app=new Proxy({config:{v2:{enabled:true}}},{get(target,key){if(key==='config')return target.config;calls++;throw Error('unexpected_'+String(key));}});
 await register(app,{enabled:false});assert.equal(calls,0);assert.equal(v2bus.size(),0);
});

test('G6f real v2bus duplicate events, rejected async listener and every state read repair do not affect G2 wages',async()=>{
 const unbind=bindV2Bus(),routes=new Map(),stops=[],services={},warnings=[];
 const account=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
 let at=atHour(10),failing=true,callbacks=0,notifications=0;const ctx=serviceContext();
 services.auth={verifyAccess:async()=>({sub:account})};services.quest3Authority={context:()=>ctx};services.playtime={usedTodayS:()=>0};
 const app={db,config:{v2:{enabled:true}},http:{get:(p,fn)=>routes.set(p,fn)},has:k=>k in services,get:k=>services[k],provide:(k,v)=>services[k]=v,onStop:fn=>stops.push(fn),nowMs:()=>at,log:{warn:(...a)=>warnings.push(a)}};
 try{
  await register(app,{onCatches:async(q,id)=>{
   callbacks++;await Promise.resolve();assert.ok((await q.one('SELECT count(*)::int n FROM v2_fish_catch WHERE account_id=$1',[id])).n>0);
   if(failing)throw Error('g16_retry');return()=>{notifications++;};
  }});
  const service=services.jobs4Service;
  const jobs=createJobs4({db,tables,plugins:servicePlugins,bus:v2bus,now:()=>at,policies:{ngu_dan_song:{offerContext:()=>({now:at})}}});
  const o=(await jobs.offers(account,ctx)).find(o=>o.jobId==='ngu_dan_song');await jobs.accept(account,{taskId:o.taskId,reqId:1},ctx);
  const events=serviceLog(o.task);at+=events.at(-1).atMs;
  const result=await jobs.finish(account,{taskId:o.taskId,reqId:2,events},ctx);assert.equal(result.valid,true);assert.ok(result.money>0);
  // Draining register's owned pending set also proves shutdown waits for writes.
  await stops[0]();assert.equal(v2bus.size(),0);assert.equal(warnings.length,1);assert.equal(notifications,0);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_fish_catch WHERE account_id=$1',[account])).n,0);
  failing=false;const response=await routes.get('/v1/jobs4/service/state')({headers:{authorization:'Bearer valid'}});
  assert.ok(response.todayCatches.length>0);assert.equal(response.repair.remaining,0);assert.equal(callbacks,2);assert.equal(notifications,1);
  await register(app,{onCatches:async()=>{throw Error('duplicate_confirmation');}});
  const event={accountId:account,shiftId:o.taskId,jobId:o.jobId,quality:result.quality,valid:true,amount:result.money};
  assert.equal(v2bus.emit('v2.shift.done',event),true);assert.equal(v2bus.emit('v2.shift.done',event),true);
  await Promise.all([service.syncCatches(account),service.syncCatches(account)]);await stops.at(-1)();
  assert.equal(warnings.length,1);assert.equal(notifications,1);
  assert.equal((await db.one('SELECT count(*)::int n,sum(amount)::int amount FROM wallet_ledger WHERE account_id=$1',[account])).amount,result.money);
  assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1',[account])).n,1);
 }finally{for(const stop of stops)await stop();unbind();}
});
test('G6f enabled route uses current auth/playtime, repairs reads and unsubscribes on stop; disabled route is 404',async()=>{
 const id=(await db.one("INSERT INTO accounts(age_band) VALUES('16-17') RETURNING id")).id;
 const routes=new Map(),services={};let used=0,allowed=true,sub=id;const stops=[];
 services.auth={verifyAccess:async token=>token==='valid'?{sub}:Promise.reject(Error('invalid'))};
 services.quest3Authority={context:async()=>({canPlay:allowed,dailyLimitReached:false})};services.playtime={usedTodayS:async()=>used};
 const app={db,config:{v2:{enabled:false}},http:{get:(path,fn)=>routes.set(path,fn)},has:k=>k in services,get:k=>services[k],provide:(k,v)=>services[k]=v,onStop:fn=>stops.push(fn),nowMs:()=>atHour(10),log:{warn(){}}};
 await register(app);assert.equal(routes.has('/v1/jobs4/service/state'),false);
 const unbind=bindV2Bus();try{
  await register(app,{enabled:true});assert.equal(v2bus.size(),1);assert.equal(routes.size,1);
  const route=routes.get('/v1/jobs4/service/state');
  for(const headers of [{},{authorization:'Bearer bad'}])await assert.rejects(route({headers}),e=>e.status===401);
  used=3600;await assert.rejects(route({headers:{authorization:'Bearer valid'}}),e=>e.status===403);
  used=0;allowed=false;await assert.rejects(route({headers:{authorization:'Bearer valid'}}),e=>e.status===403);
  allowed=true;const response=await route({headers:{authorization:'Bearer valid'},query:{accountId:'forged'}});
  assert.deepEqual(response.records,{});assert.deepEqual(response.todayCatches,[]);assert.equal(response.unlockedCardCount,0);assert.equal(response.repair.remaining,0);
  sub='not-an-account';await assert.rejects(route({headers:{authorization:'Bearer valid'}}),e=>e.status===401);
  for(const stop of stops)await stop();assert.equal(v2bus.size(),0);
 }finally{unbind();}
});

test('G6f real HTTP disabled404/enabled401, no upload route, and service stop removes its subscriber',async()=>{
 const {bootTestServer,testConfig}=await import('./helpers/client.mjs');
 const {FEATURES}=await import('../src/main.js');
 for(const enabled of [false,true]){
  const config={...testConfig({TRANSPORT:'ws'}),v2:{enabled}};
  let app;
  try{
   const run=await bootTestServer({}, {config,features:FEATURES});
   app=run.app;const {game}=run;
   const baselineListeners=enabled?v2bus.size():0;
   const response=await fetch(game+'/v1/jobs4/service/state');assert.equal(response.status,enabled?401:404);
   const upload=await fetch(game+'/v1/jobs4/service/catch',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});assert.equal(upload.status,404);
   if(enabled){assert.ok(app.has('jobs4Service'));assert.ok(baselineListeners>0);}else assert.equal(app.has('jobs4Service'),false);
  }finally{if(app)await app.stop();}
  assert.equal(v2bus.size(),0);
 }
});

test('G6f flag off/on preserves the real hobby sale cap and service catches write no hobby inventory or sale rows',async()=>{
 const {createLife2}=await import('../src/game/life2.js');
 const {FISH,FISH_DAILY_CAP,MARKET}=await import('../../js/shared/life2.js');
 for(const enabled of [false,true]){
  const unbind=bindV2Bus(),stops=[],services={};let at=atHour(10);
  const id=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id,fish=FISH[0];
  await db.query('INSERT INTO life2_items(account_id,item_id,quantity) VALUES($1,$2,3)',[id,fish.id]);
  const sold=FISH_DAILY_CAP-fish.price;
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'life2_sell',$3,$3,1)",[id,'hobby-cap:'+id,sold]);
  const life=createLife2({db,position:()=>({...MARKET,age:0,mode:0}),now:()=>at});
  const sell=()=>life.command(id,{action:'sell',item:fish.id,requestId:crypto.randomUUID()});
  try{
   const app={db,config:{v2:{enabled}},http:{get(){}},provide:(k,v)=>services[k]=v,onStop:fn=>stops.push(fn)};
   await register(app);
   assert.equal((await sell()).dailyTotal,FISH_DAILY_CAP);await assert.rejects(sell(),/daily_cap/);
   const beforeItems=(await db.query('SELECT * FROM life2_items WHERE account_id=$1',[id])).rows;
   const beforeSales=(await db.query("SELECT * FROM wallet_ledger WHERE account_id=$1 AND source='life2_sell' ORDER BY id",[id])).rows;
   const ctx=serviceContext(),jobs=createJobs4({db,tables,plugins:servicePlugins,bus:v2bus,now:()=>at,
    policies:{ngu_dan_song:{offerContext:()=>({now:at})}}});
   const o=(await jobs.offers(id,ctx)).find(o=>o.jobId==='ngu_dan_song');await jobs.accept(id,{taskId:o.taskId,reqId:1},ctx);
   const events=serviceLog(o.task);at+=events.at(-1).atMs;
   assert.equal((await jobs.finish(id,{taskId:o.taskId,reqId:2,events},ctx)).valid,true);
   for(const stop of stops)await stop();
   assert.deepEqual((await db.query('SELECT * FROM life2_items WHERE account_id=$1',[id])).rows,beforeItems);
   assert.deepEqual((await db.query("SELECT * FROM wallet_ledger WHERE account_id=$1 AND source='life2_sell' ORDER BY id",[id])).rows,beforeSales);
   assert.equal((await db.one('SELECT count(*)::int n FROM v2_fish_catch WHERE account_id=$1',[id])).n>0,enabled);
  }finally{for(const stop of stops)await stop();unbind();}
 }
});
