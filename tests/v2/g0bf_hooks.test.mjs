import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {register} from '../../server/src/game/v2/registry.js';
import {createLife} from '../../server/src/game/life.js';
import {createLife2} from '../../server/src/game/life2.js';
import {createQuan} from '../../server/src/game/quan.js';
import {createInteriors} from '../../server/src/game/interiors.js';
import {createEconomy} from '../../server/src/game/economy.js';
import {createJobs3} from '../../server/src/game/jobs3.js';
import {LIFE_POINTS} from '../../js/shared/life.js';
import {CHECKINS} from '../../js/shared/life2.js';
import {QUAN_ZONE} from '../../js/shared/quan.js';
import {interiorPlaces} from '../../js/shared/interior.js';
import {BUS_EVENTS} from '../../js/shared/v2/bus_events.js';

for(const enabled of [false,true])test(`G0b legacy hooks: enabled=${enabled}, commit/replay/rollback, all six producers`,async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const ids=[];for(let i=0;i<2;i++){
  const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;ids.push(id);
  await db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,'Demo',$2,$3)",[id,1234+i,'Demo#'+(1234+i)]);
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',10000000,10000000,1)",[id,id]);
 }
 const [id,sellerId]=ids,events=[],positions=new Map(),now=Date.now();let commitDone=true,bus;
 await register({config:{v2:{enabled}},provide:(_k,v)=>{bus=v;},onStop:fn=>t.after(fn)},{send:()=>{}});
 if(bus)for(const kind of Object.keys(BUS_EVENTS).filter(k=>k.startsWith('v2.legacy.')))bus.on(kind,payload=>{assert.equal(commitDone,true,'must publish after db.tx resolves');events.push({kind,payload});});
 const trackedDb={...db,tx:async work=>{commitDone=false;try{return await db.tx(work);}finally{commitDone=true;}}};
 const opts={db:trackedDb,now:()=>now,position:account=>positions.get(account)};
 const drink=async()=>{
  const life=createLife({...opts,hour:()=>9}),point=LIFE_POINTS.find(p=>p.kind==='cafe');positions.set(id,{...point,mode:0});
  await life.command(id,{action:'join',point:point.id,requestId:crypto.randomUUID()});
  const body={action:'drink',point:point.id,item:'brown',requestId:crypto.randomUUID()};
  return {run:()=>life.command(id,body),rollback:failing=>createLife({...opts,db:failing,hour:()=>9}).command(id,{...body,requestId:crypto.randomUUID()}),kind:'life.drink'};
 };
 const stamp=async()=>{
  const life2=createLife2({...opts,hour:()=>21}),point=CHECKINS[0];positions.set(id,{...point,mode:0,age:0});
  const body={action:'stamp',item:point.id,requestId:crypto.randomUUID()};
  return {run:()=>life2.command(id,body),rollback:failing=>createLife2({...opts,db:failing,hour:()=>21}).command(id,{...body,requestId:crypto.randomUUID()}),kind:'life2.checkin'};
 };
 const sale=async()=>{
  const quan=createQuan(opts);for(const account of ids)positions.set(account,{x:QUAN_ZONE.x,z:QUAN_ZONE.z,at:now});
  await quan.command(sellerId,{kind:'open',name:'Quán nhà mình',dishId:'che',requestId:crypto.randomUUID()});
  await db.query('UPDATE player_quan SET stock=10 WHERE account_id=$1',[sellerId]);
  const body={kind:'buy',sellerId,quantity:1,requestId:crypto.randomUUID()};
  return {run:()=>quan.command(id,body),rollback:failing=>createQuan({...opts,db:failing}).command(id,{...body,requestId:crypto.randomUUID()}),kind:'quan.sale'};
 };
 const enter=async()=>{
  const interiors=createInteriors(opts),place=interiorPlaces().find(p=>p.kind==='mall');positions.set(id,{...place,at:now});
  const body={action:'join',location:place.id};
  return {run:()=>interiors.command(id,body),rollback:async failing=>{await interiors.command(id,{action:'leave'});return createInteriors({...opts,db:failing}).command(id,body);},kind:'interiors.enter'};
 };
 const buy=async()=>{
  const economy=createEconomy(opts),body={action:'buy',item:'n2_phuong_do',requestId:crypto.randomUUID()};
  return {run:()=>economy.transact(id,body),rollback:failing=>createEconomy({...opts,db:failing}).transact(id,{...body,item:'n2_hai_dang',requestId:crypto.randomUUID()}),kind:'economy.purchase'};
 };
 for(const setup of [drink,stamp,sale,enter,buy]){
  const {run,rollback,kind}=await setup(),before=events.length;
  const first=await run();await run();assert.equal(events.length,before+Number(enabled),kind);
  if(enabled){assert.equal(events.at(-1).kind,'v2.legacy.'+kind);assert.equal(events.at(-1).payload.accountId,kind==='quan.sale'?sellerId:id);}
  const failing={...db,tx:work=>db.tx(async q=>{await work(q);throw Error('injected rollback');})};
  await assert.rejects(rollback(failing),/injected rollback/);assert.equal(events.length,before+Number(enabled),kind+' rollback');
  assert.ok(first);
 }
 const jobs=createJobs3({db:trackedDb,config:{enabled:true},balance:{version:1,salaries:{shipper:{1:40000}},costs:{shipper:1000}},authority:{planJob:async()=>({route:[{x:0,z:0,reachable:true,public:true}],routeDistanceM:0}),verifyJob:async()=>({verified:true,afkMs:0})}});
 const ctx={canPlay:true},offer=(await jobs.offers(id,ctx)).find(j=>j.jobId==='shipper');
 await jobs.accept(id,offer.offerId,1,ctx);await db.query("UPDATE job_contracts SET accepted_at=now()-interval '2 minutes' WHERE account_id=$1",[id]);
 const before=events.length;await jobs.finish(id,offer.offerId,2,ctx);assert.equal((await jobs.finish(id,offer.offerId,3,ctx)).replay,true);
 assert.equal(events.length,before+Number(enabled));if(enabled)assert.equal(events.at(-1).kind,'v2.legacy.jobs3.shift_paid');
 assert.equal(events.length,enabled?6:0);
});
