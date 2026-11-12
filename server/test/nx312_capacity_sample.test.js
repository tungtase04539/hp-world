import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as nextTurn} from 'node:timers/promises';
import {capacitySnapshot,register} from '../src/api/capacity.js';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';

const NOW=Date.parse('2026-11-12T12:00:00.000Z');
const RECEIPT_LIMIT=256*1024**2;
const HOUR=3600000;
const receipt=(name='batch_receipts',bytes=128)=>({name,estimated_rows:3,bytes});
const outbox=(overrides={})=>({auth_pending:0,storage_pending:0,auth_retries:0,storage_retries:0,...overrides});

function deferred(){
 let resolve,reject;
 const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
 return {promise,resolve,reject};
}

function mount(db,{emit}={}){
 const services=new Map(),listeners=new Map(),alerts=[],timers=[];
 const app={db,
  provide:(name,service)=>services.set(name,service),
  bus:{on:(name,handler)=>listeners.set(name,handler),emit(name,event){
   emit?.(name,event);alerts.push({name,event});
  }},
  timers:{every:(...args)=>timers.push(args)},
 };
 register(app);
 return {service:services.get('capacity'),alerts,timers,start:()=>listeners.get('start')()};
}

test('overlapping samples wait for the blocked batch and receive its new snapshot',async t=>{
 t.mock.timers.enable({apis:['Date'],now:NOW});
 const entered=deferred(),release=deferred();
 let receiptQueries=0,outboxQueries=0;
 const {service}=mount({
  async query(){receiptQueries++;entered.resolve();await release.promise;return {rows:[receipt()]};},
  async one(){outboxQueries++;return outbox({auth_pending:2});},
 });
 assert.equal(service.snapshot(),null);
 const first=service.sample();
 await entered.promise;
 const second=service.sample();
 let firstSettled=false,secondSettled=false;
 first.then(()=>{firstSettled=true;},()=>{firstSettled=true;});
 second.then(()=>{secondSettled=true;},()=>{secondSettled=true;});
 try{
  await nextTurn();
  assert.deepEqual([firstSettled,secondSettled],[false,false],
   'both samples must remain pending until the blocked receipt query is released');
  assert.equal(service.snapshot(),null);
 }finally{
  release.resolve();
  await Promise.allSettled([first,second]);
 }
 const [a,b]=await Promise.all([first,second]);
 assert.deepEqual(a,{at:new Date(NOW).toISOString(),receipts:[receipt()],outbox:outbox({auth_pending:2}),warnings:[]});
 assert.deepEqual(b,a);
 assert.deepEqual(service.snapshot(),a);
 assert.equal(receiptQueries,1);
 assert.equal(outboxQueries,1);
});

function scriptedDb(batches){
 const calls={receipts:0,outbox:0,maxActive:0};
 let current=null,cursor=0,active=0;
 const finish=()=>{current=null;active--;};
 const db={
  async query(sql){
   assert.match(sql,/SELECT c\.relname AS name/);
   assert.equal(current,null,'receipt/outbox batches must never overlap');
   const batch=batches[cursor++];
   assert.ok(batch,'unexpected extra sampling batch');
   current=batch;calls.receipts++;active++;calls.maxActive=Math.max(calls.maxActive,active);
   batch.receiptEntered?.resolve();
   try{
    await batch.receiptGate?.promise;
    if(batch.receiptError)throw batch.receiptError;
    return {rows:structuredClone(batch.receipts??[receipt()])};
   }catch(error){finish();throw error;}
  },
  async one(sql){
   assert.match(sql,/auth_deletions/);assert.match(sql,/storage_deletions/);
   const batch=current;
   assert.ok(batch,'outbox query must belong to a receipt query');calls.outbox++;
   batch.outboxEntered?.resolve();
   try{
    await batch.outboxGate?.promise;
    if(batch.outboxError)throw batch.outboxError;
    return structuredClone(batch.outbox??outbox());
   }finally{finish();}
  },
 };
 return {db,calls};
}

test('callers during the outbox query share the fresh batch instead of a stale success',async t=>{
 t.mock.timers.enable({apis:['Date'],now:NOW});
 const gate=deferred(),entered=deferred();
 const {db,calls}=scriptedDb([{},
  {receipts:[receipt('new_receipts',RECEIPT_LIMIT)],outbox:outbox({storage_retries:1}),outboxGate:gate,outboxEntered:entered},
  {receipts:[receipt('next_receipts')]},
 ]);
 const {service,alerts}=mount(db);
 const old=await service.sample();
 t.mock.timers.tick(1);
 const first=service.sample();await entered.promise;
 const second=service.sample(),third=service.sample();
 const completed=Promise.all([first,second,third]);
 let settled=false;completed.then(()=>{settled=true;},()=>{settled=true;});
 try{
  await nextTurn();
  assert.equal(settled,false);
  assert.equal(first,second);assert.equal(second,third);
  assert.deepEqual(service.snapshot(),old);
  assert.deepEqual(calls,{receipts:2,outbox:2,maxActive:1});
 }finally{gate.resolve();await Promise.allSettled([completed]);}
 const results=await completed;
 for(const result of results){
  assert.equal(result.at,new Date(NOW+1).toISOString());
  assert.deepEqual(result.receipts,[receipt('new_receipts',RECEIPT_LIMIT)]);
  assert.deepEqual(result.outbox,outbox({storage_retries:1}));
  assert.deepEqual(result.warnings,['receipt_bytes:new_receipts','storage_outbox_retries']);
  assert.deepEqual(result,service.snapshot());
 }
 assert.equal(alerts.length,1);
 assert.deepEqual(alerts[0],{name:'alert',event:{kind:'capacity',text:'receipt_bytes:new_receipts, storage_outbox_retries'}});
 assert.equal((await service.sample()).receipts[0].name,'next_receipts');
 assert.deepEqual(calls,{receipts:3,outbox:3,maxActive:1});
});

test('a failed first query rejects every waiter and the next sample retries',async t=>{
 t.mock.timers.enable({apis:['Date'],now:NOW});
 const gate=deferred(),entered=deferred(),failure=new Error('receipt query failed');
 const {db,calls}=scriptedDb([{receiptGate:gate,receiptEntered:entered,receiptError:failure},{}]);
 const {service,alerts}=mount(db);
 const first=service.sample();await entered.promise;
 const second=service.sample(),third=service.sample();
 const completed=Promise.allSettled([first,second,third]);
 try{
  await nextTurn();assert.equal(service.snapshot(),null);
  assert.deepEqual(calls,{receipts:1,outbox:0,maxActive:1});
 }finally{gate.resolve();}
 for(const result of await completed){assert.equal(result.status,'rejected');assert.equal(result.reason,failure);}
 assert.equal(service.snapshot(),null);assert.deepEqual(alerts,[]);
 const retried=await service.sample();
 assert.deepEqual(retried.receipts,[receipt()]);
 assert.deepEqual(service.snapshot(),retried);
 assert.deepEqual(calls,{receipts:2,outbox:1,maxActive:1});
});

test('a later outbox failure preserves the last good snapshot and retries the whole batch',async t=>{
 t.mock.timers.enable({apis:['Date'],now:NOW});
 const gate=deferred(),entered=deferred(),failure=new Error('outbox query failed');
 const fresh={receipts:[receipt('replacement_receipts',RECEIPT_LIMIT)],outbox:outbox({auth_retries:1})};
 const {db,calls}=scriptedDb([{},
  {...fresh,outboxGate:gate,outboxEntered:entered,outboxError:failure},fresh,
 ]);
 const {service,alerts}=mount(db);
 const old=await service.sample();t.mock.timers.tick(HOUR);
 const first=service.sample();await entered.promise;
 const second=service.sample(),completed=Promise.allSettled([first,second]);
 let secondSettled=false;second.then(()=>{secondSettled=true;},()=>{secondSettled=true;});
 try{
  await nextTurn();assert.equal(secondSettled,false);
  assert.deepEqual(service.snapshot(),old);assert.deepEqual(alerts,[]);
 }finally{gate.resolve();}
 for(const result of await completed){assert.equal(result.status,'rejected');assert.equal(result.reason,failure);}
 assert.deepEqual(service.snapshot(),old);assert.deepEqual(alerts,[]);
 const retried=await service.sample();
 assert.deepEqual(retried,{at:new Date(NOW+HOUR).toISOString(),...fresh,warnings:['receipt_bytes:replacement_receipts','auth_outbox_retries']});
 assert.deepEqual(service.snapshot(),retried);assert.equal(alerts.length,1);
 assert.deepEqual(calls,{receipts:3,outbox:3,maxActive:1});
});

test('registered services have independent work and alerts, prefer background DB and keep the cadence',async t=>{
 t.mock.timers.enable({apis:['Date'],now:NOW});
 const gateA=deferred(),enteredA=deferred(),gateB=deferred(),enteredB=deferred();
 const a=scriptedDb([{receiptGate:gateA,receiptEntered:enteredA,receipts:[receipt('a_receipts',RECEIPT_LIMIT)]}]);
 const b=scriptedDb([{receiptGate:gateB,receiptEntered:enteredB,receipts:[receipt('b_receipts',RECEIPT_LIMIT)]}]);
 const first=mount({background:a.db,query(){assert.fail('foreground query must not run');},one(){assert.fail('foreground query must not run');}});
 const second=mount(b.db);
 first.start();second.start();
 for(const fixture of [first,second]){
  assert.equal(fixture.timers.length,1);
  assert.deepEqual(fixture.timers[0].slice(0,2),[60000,'durable_capacity']);
  assert.equal(typeof fixture.timers[0][2],'function');assert.equal(fixture.service.snapshot(),null);
 }
 const sampleA=first.timers[0][2](),sampleB=second.service.sample();
 const completed=Promise.allSettled([sampleA,sampleB]);
 try{
  await Promise.all([enteredA.promise,enteredB.promise]);
  assert.equal(first.service.sample(),sampleA);
  assert.notEqual(sampleA,sampleB);
  gateB.resolve();const resultB=await sampleB;
  assert.equal(resultB.receipts[0].name,'b_receipts');
  assert.equal(first.service.snapshot(),null);assert.equal(first.alerts.length,0);assert.equal(second.alerts.length,1);
 }finally{gateA.resolve();gateB.resolve();await completed;}
 assert.equal((await sampleA).receipts[0].name,'a_receipts');
 assert.equal(first.alerts.length,1);
 for(const fixture of [a,b])assert.deepEqual(fixture.calls,{receipts:1,outbox:1,maxActive:1});
});

test('sample and snapshot expose deeply frozen values that cannot change later reads or alerts',async t=>{
 t.mock.timers.enable({apis:['Date'],now:NOW});
 const batch={receipts:[receipt('protected_receipts',RECEIPT_LIMIT)],outbox:outbox({auth_pending:2,storage_pending:3,auth_retries:1,storage_retries:1})};
 const {db,calls}=scriptedDb([batch,batch,batch]);
 const {service,alerts}=mount(db),value=await service.sample();
 const expected=structuredClone(value);
 const mutate=target=>{
  for(const part of [target,target.receipts,target.receipts[0],target.outbox,target.warnings])assert.equal(Object.isFrozen(part),true);
  for(const change of [
   ()=>{target.at='changed';},
   ()=>{target.receipts=[];},
   ()=>{target.receipts[0].name='changed';},
   ()=>{target.receipts[0].estimated_rows=0;},
   ()=>{target.receipts[0].bytes=0;},
   ()=>target.receipts.push(receipt('extra_receipts')),
   ()=>{target.outbox.auth_pending=0;},
   ()=>{target.outbox.auth_retries=0;},
   ()=>{target.outbox.storage_retries=0;},
   ()=>target.warnings.splice(0),
   ()=>target.warnings.push('changed'),
  ])assert.throws(change,TypeError);
 };
 mutate(value);mutate(service.snapshot());
 assert.deepEqual(service.snapshot(),expected);
 t.mock.timers.tick(HOUR-1);await service.sample();assert.equal(alerts.length,1);
 t.mock.timers.tick(1);const next=await service.sample();assert.equal(alerts.length,2);
 assert.deepEqual(next.warnings,expected.warnings);
 assert.equal(alerts[1].event.text,expected.warnings.join(', '));
 assert.deepEqual(calls,{receipts:3,outbox:3,maxActive:1});
});

test('idle samples and exact thresholds retain counters and hourly alert suppression',async t=>{
 t.mock.timers.enable({apis:['Date'],now:NOW});
 const idle={receipts:[{...receipt('below_receipts',RECEIPT_LIMIT-1),estimated_rows:1000000000}],outbox:outbox({auth_pending:7,storage_pending:9})};
 const warnings={receipts:[receipt('at_receipts',String(RECEIPT_LIMIT)),receipt('above_receipts',RECEIPT_LIMIT+1)],outbox:outbox({auth_pending:7,storage_pending:9,auth_retries:'1',storage_retries:2})};
 const expected=['receipt_bytes:at_receipts','receipt_bytes:above_receipts','auth_outbox_retries','storage_outbox_retries'];
 const {db,calls}=scriptedDb([{receipts:[]},idle,warnings,warnings,idle,warnings]);
 const {service,alerts}=mount(db);
 assert.deepEqual(await service.sample(),{at:new Date(NOW).toISOString(),receipts:[],outbox:outbox(),warnings:[]});
 assert.deepEqual(alerts,[]);
 const quiet=await service.sample();assert.deepEqual(quiet.warnings,[]);assert.deepEqual(quiet.outbox,idle.outbox);assert.deepEqual(alerts,[]);
 t.mock.timers.tick(1000);const warned=await service.sample();
 assert.deepEqual(warned.warnings,expected);assert.deepEqual(warned.outbox,warnings.outbox);assert.equal(alerts.length,1);
 t.mock.timers.tick(HOUR-1);await service.sample();assert.equal(alerts.length,1);
 t.mock.timers.tick(1);assert.deepEqual((await service.sample()).warnings,[]);assert.equal(alerts.length,1);
 assert.deepEqual((await service.sample()).warnings,expected);assert.equal(alerts.length,2);
 for(const alert of alerts)assert.deepEqual(alert,{name:'alert',event:{kind:'capacity',text:expected.join(', ')}});
 assert.deepEqual(calls,{receipts:6,outbox:6,maxActive:1});
});

test('a failed warning emission rejects its waiters without consuming the alert hour',async t=>{
 t.mock.timers.enable({apis:['Date'],now:NOW});
 const failure=new Error('warning emission failed'),batch={outbox:outbox({auth_retries:1})};
 const {db,calls}=scriptedDb([batch,batch]);let attempts=0;
 const {service,alerts}=mount(db,{emit(){if(++attempts===1)throw failure;}});
 const first=service.sample(),second=service.sample();
 for(const result of await Promise.allSettled([first,second])){
  assert.equal(result.status,'rejected');assert.equal(result.reason,failure);
 }
 assert.deepEqual(service.snapshot().warnings,['auth_outbox_retries']);assert.deepEqual(alerts,[]);
 await service.sample();assert.equal(attempts,2);assert.equal(alerts.length,1);
 assert.deepEqual(calls,{receipts:2,outbox:2,maxActive:1});
});

test('capacitySnapshot uses current migrations in real PGlite and leaves durable data intact',{timeout:120000},async()=>{
 const db=await createDb({driver:'pglite'});
 try{
  const migrations=await migrate(db);assert.ok(migrations.applied.length>0);
  await db.query("INSERT INTO auth_deletions(account_id,attempts) VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',4),('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',5)");
  await db.query("INSERT INTO storage_deletions(id,attempts) VALUES ('capacity-low',4),('capacity-retry',5)");
  const before=await db.one('SELECT (SELECT count(*)::int FROM auth_deletions) AS auth,(SELECT count(*)::int FROM storage_deletions) AS storage');
  const result=await capacitySnapshot(db);
  assert.deepEqual(Object.keys(result),['at','receipts','outbox','warnings']);
  assert.ok(Number.isFinite(Date.parse(result.at)));
  const names=result.receipts.map(row=>row.name);
  for(const name of ['economy_receipts','talent_receipts','wallet_ledger','race_flag'])assert.ok(names.includes(name),name);
  assert.ok(!names.includes('accounts'));assert.deepEqual(names,[...names].sort());
  for(const row of result.receipts){
   assert.deepEqual(Object.keys(row),['name','estimated_rows','bytes']);
   assert.ok(Number.isFinite(row.estimated_rows)&&row.estimated_rows>=0);
   assert.ok(Number.isFinite(row.bytes)&&row.bytes>=0);
  }
  assert.deepEqual(result.outbox,outbox({auth_pending:2,storage_pending:2,auth_retries:1,storage_retries:1}));
  assert.deepEqual(result.warnings,['auth_outbox_retries','storage_outbox_retries']);
  assert.deepEqual(await db.one('SELECT (SELECT count(*)::int FROM auth_deletions) AS auth,(SELECT count(*)::int FROM storage_deletions) AS storage'),before);
  assert.equal((await db.one('SELECT max(version) AS v FROM schema_migrations')).v,migrations.current);
 }finally{await db.close();}
});
