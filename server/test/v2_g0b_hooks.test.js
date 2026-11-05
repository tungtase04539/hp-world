import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startServer, FEATURES } from '../src/main.js';
import { loadConfig } from '../src/config.js';
import { nullLogger } from '../src/log.js';
import { register as registerV2 } from '../src/game/v2/registry.js';
import { v2bus } from '../src/game/v2/bus.js';
import { BUS_EVENTS } from '../../js/shared/v2/bus_events.js';
import { Writer, encodeHello, encodeReady, encodeAction, encodeEvent, decodeS2C } from '../../js/shared/codec.js';
import { S2C, SYS, CAPS, ACTION, EVENT } from '../../js/shared/protocol.js';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { ledger } from '../src/game/quest3_store.js';
import { createLife } from '../src/game/life.js';
import { createLife2 } from '../src/game/life2.js';
import { createQuan } from '../src/game/quan.js';
import { createInteriors } from '../src/game/interiors.js';
import { createJobs3 } from '../src/game/jobs3.js';
import { createEconomy } from '../src/game/economy.js';
import { LIFE_POINTS, DRINKS } from '../../js/shared/life.js';
import { CHECKINS } from '../../js/shared/life2.js';
import { QUAN_ZONE, DISHES } from '../../js/shared/quan.js';
import { interiorPlaces } from '../../js/shared/interior.js';
import { CATALOG } from '../../js/shared/economy.js';

async function enabledHost(t) {
  const stops = [];
  await registerV2({config:{v2:{enabled:true}},provide(){},onStop:f=>stops.push(f),bus:{emit(){}}});
  const stop = () => stops.splice(0).forEach(f=>f());
  t.after(stop);
  return stop;
}

async function server({withoutV2=false, enabled}={}) {
  const counts = new Map(), timers = [];
  const inspect = { register(app) {
    const on = app.bus.on;
    app.bus.on = (name,fn) => { counts.set(name,(counts.get(name)||0)+1); return on(name,fn); };
    for (const method of ['every','after','loop']) {
      const original=app.timers[method];
      app.timers[method]=(...args)=>{timers.push([method,...args.filter(x=>typeof x!=='function')]);return original(...args);};
    }
  }};
  const config={...loadConfig({env:{},envFile:null,overrides:{NODE_ENV:'test',PGLITE_DIR:'memory',LOG_LEVEL:'silent',TRANSPORT:'ws',GAME_HOST:'127.0.0.1',ADMIN_HOST:'127.0.0.1'}})};
  if (enabled !== undefined) config.v2={enabled};
  const app=await startServer({config,log:nullLogger,ports:{game:18260,admin:18261},features:[['g0b/inspect',inspect],...FEATURES.filter(([name])=>!withoutV2||name!=='game/v2')]});
  app.g0bSnapshot=()=>({routes:app.http.routes,admin:app.admin.routes,subscribers:[...counts].sort(),timers,liveTimers:app.timers.count});
  return app;
}

let connSerial=0;
async function connect(app, accountId, resumeToken) {
  const gw=app.get('gateway').handlers,w=new Writer(256),frames=[];
  if (!accountId) {
    accountId=(await app.db.one("INSERT INTO accounts(kind,age_band) VALUES('guest','18+') RETURNING id")).id;
    await app.db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,1000,$2)",[accountId,'G0b'+connSerial]);
  }
  const c={id:++connSerial,ip:'127.0.0.1',origin:'',path:'/play',openedAt:Date.now(),data:null,
    send(b){frames.push(Buffer.from(b));return 1;},cork(fn){fn();},bufferedAmount(){return 0;},
    close(code){gw.close(c,code);},terminate(){this.close(1006);}};
  gw.open(c);gw.message(c,encodeHello(w,resumeToken?{resumeToken,tier:2}:{ticket:app.get('tickets').issue(accountId).ticket,tier:2}),true);
  const limit=Date.now()+10000;
  while(!frames.some(b=>b[0]===S2C.WELCOME || b[0]===S2C.SYSTEM&&decodeS2C(b).code===SYS.RESUMED)&&Date.now()<limit)await new Promise(r=>setTimeout(r,10));
  assert.ok(frames.some(b=>b[0]===S2C.WELCOME || b[0]===S2C.SYSTEM&&decodeS2C(b).code===SYS.RESUMED),'HELLO completed');
  if(!resumeToken)gw.message(c,encodeReady(w),true);
  return {accountId,c,frames,session:app.get('sessions').get(accountId),caps(bits){gw.message(c,encodeAction(w,41,ACTION.CAPS,0,bits),true);},v2(){return frames.filter(b=>b[0]===S2C.EVENT&&decodeS2C(b).type>=64);}};
}

test('G0b full FEATURES ends in game/v2; unset and explicit 0 preserve routes, subscribers, timers and wire',async()=>{
  assert.equal(FEATURES.at(-1)[0],'game/v2');
  const before=process.env.V2_ENABLED;
  try {
    for(const value of [undefined,'0']) {
      if(value===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=value;
      let expected;
      for(const withoutV2 of [true,false]) {
        const app=await server({withoutV2});
        try {
          const snapshot=app.g0bSnapshot();
          assert.equal(app.bus.listenerCount('v2push'),0);
          assert.equal(app.has('v2bus'),false);
          if(withoutV2)expected=snapshot;else assert.deepEqual(snapshot,expected);
          const client=await connect(app);client.caps(CAPS.SOCIAL1|CAPS.V2);
          assert.equal(client.session.caps,CAPS.SOCIAL1);
          const bytes=client.frames.length;
          for(const [kind,row] of Object.entries(BUS_EVENTS).filter(([k])=>k.startsWith('v2.legacy.')))assert.equal(v2bus.emit(kind,row.sample),false);
          app.bus.emit('v2push',{target:{accountId:client.accountId},type:EVENT.V2_TILL_FILLED,args:[9],caps:CAPS.V2});
          assert.equal(client.frames.length,bytes);
          assert.deepEqual(client.v2(),[]);
        } finally {await app.stop('g0b');}
      }
    }
  } finally {if(before===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=before;}
});

test('G0b enabled v2push is personal, negotiated, int32 bounded, isolated and reset on RESUME',async()=>{
  const app=await server({enabled:true});
  try {
    assert.equal(app.bus.listenerCount('v2push'),1);
    const a=await connect(app),b=await connect(app),legacy=await connect(app);
    a.caps(CAPS.SOCIAL1|CAPS.V2);b.caps(CAPS.SOCIAL1|CAPS.V2);legacy.caps(CAPS.SOCIAL1);
    assert.equal(a.session.caps&CAPS.V2,CAPS.V2);
    const message={target:{accountId:a.accountId},type:EVENT.V2_TILL_FILLED,args:[2147483647,-2147483648],caps:CAPS.V2};
    app.bus.emit('v2push',message);
    assert.deepEqual(a.v2(),[Buffer.from(encodeEvent(new Writer(128),EVENT.V2_TILL_FILLED,message.args))]);
    assert.deepEqual(b.v2(),[]);assert.deepEqual(legacy.v2(),[]);
    for(const change of [{type:63},{type:81},{type:64.5},{args:Array(9).fill(0)},{args:[2147483648]},{args:[NaN]},{args:[1.1]},{args:Array(1)},{args:null},{caps:0},{target:{}},{target:{accountId:a.accountId,area:'K1'}}])assert.doesNotThrow(()=>app.bus.emit('v2push',{...message,...change}));
    assert.doesNotThrow(()=>app.bus.emit('v2push',new Proxy({},{get(){throw Error('bad envelope');}})));
    assert.equal(a.v2().length,1);
    v2bus.emit('v2.till.filled',{accountId:b.accountId,shopId:'shop-a',amount:123});
    assert.deepEqual(b.v2().map(decodeS2C).map(x=>[x.type,x.args]),[[66,[123]]]);
    app.bus.emit('v2push',{...message,target:{accountId:legacy.accountId}});assert.deepEqual(legacy.v2(),[]);
    // Area producer is a downstream contract: unset/other areas must fail closed.
    a.session.area='K1';b.session.area='K2';legacy.session.area='K1';
    app.bus.emit('v2push',{...message,target:{area:'K1'}});
    assert.equal(a.v2().length,2);assert.equal(b.v2().length,1);assert.equal(legacy.v2().length,0);
    const token=decodeS2C(a.frames.find(x=>x[0]===S2C.WELCOME)).resumeToken;
    a.c.close(1006);
    const resumed=await connect(app,a.accountId,token);
    assert.equal(resumed.session.caps,0);
    app.bus.emit('v2push',message);assert.equal(resumed.v2().length,0);
    resumed.caps(CAPS.SOCIAL1|CAPS.V2);app.bus.emit('v2push',message);assert.equal(resumed.v2().length,1);
  } finally {await app.stop('g0b');}
  assert.equal(v2bus.size(),0);
});

test('G0b explicit config false overrides env opt-in for gateway and singleton',async()=>{
  const previous=process.env.V2_ENABLED;process.env.V2_ENABLED='true';
  try {const app=await server({enabled:false});try{assert.equal(app.bus.listenerCount('v2push'),0);assert.equal(v2bus.size(),0);}finally{await app.stop('g0b');}}
  finally{if(previous===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=previous;}
});

async function database(t) {
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);return db;
}
async function account(db,balance=100_000_000) {
  const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',$3,$3,1)",[id,'fixture:'+id,balance]);
  return id;
}
const post=(db,id,key,source,amount,flow='grant',reference=null)=>db.tx(async q=>{
  await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[id]);
  return ledger(q,id,key,source,amount,'none',flow,reference);
});

test('G0b ledger keeps legacy edges off/on, widens only directed table kinds and loads JSON lazily',async t=>{
  const db=await database(t),id=await account(db);
  let reads=0;
  const read=fs.readFileSync;
  t.mock.method(fs,'readFileSync',function(file,...rest){if(String(file).endsWith('/content/v2/economy.json'))reads++;return read.call(this,file,...rest);});
  for(const source of ['job_wage','house_buy','front_buy','shop_upgrade','fleet_buy','front_refund']){
    for(const n of [-1_500_000,1_500_000])assert.equal((await post(db,id,`off:${source}:${n}`,source,n)).already,false);
    for(const n of [-1_500_001,1_500_001,0])await assert.rejects(post(db,id,`off:${source}:${n}`,source,n),/bad_amount/);
  }
  await assert.rejects(post(db,id,'off:large','house_buy',-12_000_000),/bad_amount/);assert.equal(reads,0);
  const stop=await enabledHost(t);
  for(const n of [-1_500_000,1_500_000])await post(db,id,`on:old:${n}`,'job_wage',n);
  for(const n of [-1_500_001,1_500_001,0])await assert.rejects(post(db,id,`on:old:${n}`,'job_wage',n),/bad_amount/);
  assert.equal(reads,0,'old sources do not read v2 JSON even when enabled');
  for(const kind of ['house_buy','front_buy','shop_upgrade','fleet_buy']) {
    await post(db,id,`on:${kind}`,kind,-12_000_000,'expense');
    await assert.rejects(post(db,id,`limit:${kind}`,kind,-50_000_001,'expense'),/bad_amount/);
    await assert.rejects(post(db,id,`credit:${kind}`,kind,1_500_001),/bad_amount/);
  }
  assert.equal(reads,1);
  const rich=await account(db);
  assert.equal(Number((await post(db,rich,'limit:inclusive','front_buy',-50_000_000)).balance),50_000_000);
  stop();await assert.rejects(post(db,id,'stopped:large','house_buy',-12_000_000),/bad_amount/);
});

test('G0b front refund requires canonical durable same-account/lot debit, full amount and one receipt',async t=>{
  const db=await database(t),id=await account(db),other=await account(db);await enabledHost(t);
  const ref={lotId:'lot.k1.a',purchaseKey:'purchase:lot.k1.a:42'},key='refund:'+ref.purchaseKey;
  await post(db,id,ref.purchaseKey,'front_buy',-30_000_000,'expense');
  const refund=(amount=30_000_000,k=key,r=ref,who=id,flow='refund')=>post(db,who,k,'front_refund',amount,flow,r);
  await assert.rejects(refund(1_000_000),/refund_mismatch/);
  await assert.rejects(refund(30_000_000,key,ref,other),/refund_mismatch/);
  for(const reference of [null,{...ref,lotId:'lot.k2.a'},{...ref,extra:true},{...ref,purchaseKey:'purchase:lot.k1.a:0'},{...ref,purchaseKey:'purchase:lot.k1.a:042'},{...ref,purchaseKey:'purchase:lot.k1.a:9007199254740992'},{...ref,purchaseKey:'purchase:lot.k1.a:43'}])await assert.rejects(refund(30_000_000,reference?.purchaseKey?'refund:'+reference.purchaseKey:key,reference),/refund_mismatch/);
  await assert.rejects(refund(30_000_000,key,ref,id,'grant'),/refund_mismatch/);
  await assert.rejects(refund(50_000_001),/bad_amount/);
  await assert.rejects(refund(-1),/bad_amount/);
  const result=await refund();assert.equal(result.already,false);assert.equal(Number(result.balance),100_000_000);
  const replay=await refund();assert.equal(replay.already,true);assert.equal(replay.balance,result.balance);
  await assert.rejects(refund(30_000_000,key+':other'),/refund_mismatch/);
  await assert.rejects(refund(1_000_000),/idempotency_conflict/);
  assert.equal((await db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE source='front_refund'")).n,1);
  const smallRef={lotId:'lot.k1.small',purchaseKey:'purchase:lot.k1.small:1'};
  await post(db,id,smallRef.purchaseKey,'front_buy',-1000,'expense');
  await assert.rejects(post(db,id,'refund:'+smallRef.purchaseKey,'front_refund',999,'refund',smallRef),/refund_mismatch/);
  await post(db,id,'refund:'+smallRef.purchaseKey,'front_refund',1000,'refund',smallRef);
  const wrongRef={lotId:'lot.k1.other',purchaseKey:'purchase:lot.k1.other:1'};
  await post(db,id,wrongRef.purchaseKey,'house_buy',-1000,'expense');
  await assert.rejects(post(db,id,'refund:'+wrongRef.purchaseKey,'front_refund',1000,'refund',wrongRef),/refund_mismatch/);
  // A previously occupied canonical key must match source as well as amount/account.
  const conflictRef={lotId:'lot.k1.conflict',purchaseKey:'purchase:lot.k1.conflict:1'};
  await post(db,id,conflictRef.purchaseKey,'front_buy',-1000,'expense');
  await post(db,id,'refund:'+conflictRef.purchaseKey,'fixture',1000);
  await assert.rejects(post(db,id,'refund:'+conflictRef.purchaseKey,'front_refund',1000,'refund',conflictRef),/idempotency_conflict/);
});

test('G0b ledger retains nonnegative and 2 billion cap; failed refund can retry after room exists',async t=>{
  const db=await database(t),poor=await account(db,1),full=await account(db,2_000_000_000);await enabledHost(t);
  await assert.rejects(post(db,poor,'poor:buy','house_buy',-12_000_000),/insufficient_funds/);
  await assert.rejects(post(db,full,'full:credit','job_wage',1),/insufficient_funds/);
  const ref={lotId:'lot.k8.a',purchaseKey:'purchase:lot.k8.a:1'},key='refund:'+ref.purchaseKey;
  await post(db,full,ref.purchaseKey,'front_buy',-1_000_000,'expense');
  await post(db,full,'refill','job_wage',1_000_000);
  await assert.rejects(post(db,full,key,'front_refund',1_000_000,'refund',ref),/insufficient_funds/);
  assert.equal(await db.one('SELECT 1 FROM wallet_ledger WHERE idempotency_key=$1',[key]),null);
  await post(db,full,'make:room','house_buy',-1_000_000,'expense');
  assert.equal(Number((await post(db,full,key,'front_refund',1_000_000,'refund',ref)).balance),2_000_000_000);
});

test('G0b all six legacy facts occur once after commit, never on rollback/replay, with identical off/on returns',async t=>{
  const db=await database(t),id='10000000-0000-4000-8000-000000000001',seller='10000000-0000-4000-8000-000000000002';
  const at=Date.now(),requestId='g0b-request-0001',events=[];
  const state={inside:false,committed:false,rollback:false};
  const tracked={...db,async tx(work){
    state.inside=true;state.committed=false;
    try {const result=await db.tx(async q=>{
      const value=await work(q);
      if(state.rollback&&value!==undefined)throw Error('g0b_forced_rollback');
      return value;
    });state.committed=true;return result;}finally{state.inside=false;}
  }};
  const cases=[
    ['life','v2.legacy.life.drink',async()=>{
      await db.query('DELETE FROM life_rooms');
      const point=LIFE_POINTS.find(p=>p.kind==='cafe'),item=DRINKS[0];
      const service=createLife({db:tracked,position:()=>({...point,channel:1}),now:()=>at,hour:()=>9});
      await service.command(id,{action:'join',point:point.id,requestId:'g0b-join-0001'});
      return {run:()=>service.command(id,{action:'drink',point:point.id,item:item.id,requestId}),expected:{accountId:id,pointId:point.id,itemId:item.id,amount:item.price,requestId}};
    }],
    ['life2','v2.legacy.life2.checkin',async()=>{
      const point=CHECKINS.find(p=>!p.night),service=createLife2({db:tracked,position:()=>({...point,age:0,mode:0}),now:()=>at,hour:()=>21});
      return {run:()=>service.command(id,{action:'stamp',item:point.id,requestId}),expected:{accountId:id,pointId:point.id,requestId}};
    }],
    ['quan','v2.legacy.quan.sale',async()=>{
      const d=DISHES[0],service=createQuan({db:tracked,position:()=>({...QUAN_ZONE,at}),now:()=>at});
      await service.command(seller,{kind:'open',name:'Quán nhỏ',dishId:d.id,requestId:'g0b-open-0001'});
      await db.query('UPDATE player_quan SET stock=3 WHERE account_id=$1',[seller]);
      return {run:()=>service.command(id,{kind:'buy',sellerId:seller,quantity:1,requestId}),expected:{accountId:seller,buyerId:id,dishId:d.id,quantity:1,amount:d.price,requestId}};
    }],
    ['interiors','v2.legacy.interiors.enter',async()=>{
      const place=interiorPlaces().find(p=>p.kind==='mall'),service=createInteriors({db:tracked,position:()=>({...place,at}),now:()=>at});
      return {run:()=>service.command(id,{action:'join',location:place.id}),expected:{accountId:id,locationId:place.id}};
    }],
    ['jobs3','v2.legacy.jobs3.shift_paid',async()=>{
      let time=at;
      const service=createJobs3({db:tracked,config:{enabled:true},now:()=>time,balance:{version:1,salaries:{guide:{1:40000}},costs:{guide:0}},authority:{planJob:async()=>({route:[{x:0,z:0,reachable:true,public:true}],routeDistanceM:0}),verifyJob:async()=>({verified:true,afkMs:0})}});
      const offer=(await service.offers(id,{canPlay:true})).find(o=>o.jobId==='guide');
      const offerId='g0b-offer-0001';await db.query('UPDATE job_contracts SET offer_id=$2 WHERE offer_id=$1',[offer.offerId,offerId]);
      await service.accept(id,offerId,1,{canPlay:true});time+=120000;
      return {run:()=>service.finish(id,offerId,2,{canPlay:true}),expected:{accountId:id,offerId,jobId:'guide',amount:40000,xp:40},job:true};
    }],
    ['economy','v2.legacy.economy.purchase',async()=>{
      const item=CATALOG.find(r=>r.kind==='outfit'),service=createEconomy({db:tracked,now:()=>at,random:()=>0});
      return {run:()=>service.transact(id,{action:'buy',item:item.id,requestId}),expected:{accountId:id,itemId:item.id,amount:item.price,requestId}};
    }],
  ];
  for(const [name,kind,prepare] of cases)await t.test(name,async()=>{
    let offResult;
    for(const enabled of [false,true]){
      await db.query('DELETE FROM accounts WHERE id=ANY($1::uuid[])',[[id,seller]]);
      for(const who of [id,seller]){
        await db.query("INSERT INTO accounts(id,kind) VALUES($1,'guest')",[who]);
        await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000000,100000000,1)",[who,'fixture:'+who]);
      }
      const scenario=await prepare();events.length=0;
      let stop=()=>{};
      if(enabled){stop=await enabledHost(t);v2bus.on(kind,payload=>{events.push({payload,inside:state.inside,committed:state.committed});});v2bus.on(kind,()=>{throw Error('subscriber_isolated');});}
      try{
        state.rollback=true;await assert.rejects(scenario.run(),/g0b_forced_rollback/);assert.deepEqual(events,[]);
        state.rollback=false;const result=await scenario.run();
        if(enabled){assert.deepEqual(events,[{payload:scenario.expected,inside:false,committed:true}]);assert.deepEqual(result,offResult);}
        else {assert.deepEqual(events,[]);offResult=result;}
        const replay=await scenario.run();if(scenario.job)assert.equal(replay.replay,true);else assert.deepEqual(JSON.parse(JSON.stringify(replay)),JSON.parse(JSON.stringify(result)));
        assert.equal(events.length,enabled?1:0);
      }finally{state.rollback=false;stop();}
    }
  });
});
