import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createServices as serviceRegistry} from '../src/app.js';
import {createServices,settleRequest} from '../src/game/services.js';
import {createPassive} from '../src/game/passive.js';
import {createNeeds} from '../src/game/needs.js';
import {createSo} from '../src/game/so.js';
import {ledger} from '../src/game/quest3_store.js';
import * as shopModule from '../src/game/shop4.js';
import {createI1EatProvider,createI1FoodPorts} from '../src/game/v2/integration/providers.js';
import {solution} from '../../tests/v2/g4f_fixtures.test.mjs';
import {loadTables} from '../../tests/v2/harness.mjs';
import {counterShiftPay,dailyCap,shiftPay} from '../../js/shared/v2/econ.js';
import {counterShift,shopFingerprint,basePrice} from '../../js/shared/v2/shop_sim.js';
import {eventsHash} from '../../js/shared/v2/jobs/score_util.js';
import {vnDay} from '../../js/shared/v2/clock.js';

// Inline nxw.parity.v1 cases: the merged tests have no attachment dependency.
const semantics=Object.freeze({effectCount:1,servicePaymentCount:1,committedRollbackChanges:0,
 quality:{min:.8,max:1.25},realBonus:{eat:.2,ride:.1,afterQualityClamp:true},
 pairCaps:{eat:2,ride:3,repair:3,photo:2,tour:2},seam:'g8u1',intent:'g8u_seam',prefix:'g8u:',
 legacyRefusal:'food_shift_already_paid',servicesOnlineOnly:true});

async function fixture(t,{taskTransform=x=>x,shiftLeadMs=0,zeroCounterRate=false,foodId='tra_da',shopType='tra_da'}={}){
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);t.after(()=>db.close());
 let at=Date.parse('2026-11-07T08:00:00Z'),failAfterDelivery=false;const now=()=>at;
 async function account(){
  const id=(await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(at-96*3600000)])).id;
  await db.tx(q=>ledger(q,id,'seed:'+id,'fixture',1000000));
  await db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'device',$2)",[id,'nx91:'+id]);
  return id;
 }
 const buyer=await account(),seller=await account(),tables=loadTables(undefined,['economy','jobs','ranks','shops','fleet','needs','foods']);
 const passive=createPassive({tables,now}),events=[];
 const svc=createServices({db,tables,now,passive:{...passive,async applySettled(...args){
  const result=await passive.applySettled(...args);if(failAfterDelivery)throw Error('nx91_after_delivery');return result;
 }},ledger,social:{blocked:()=>false},trust:{level:()=>1},authority:{context:()=>({canPlay:true})},bus:{emit:(k,p)=>events.push([k,p])}});
 const app={...serviceRegistry(),db,nowMs:now};
 for(const [name,value]of Object.entries({needs:createNeeds({db,tables,now}),so:createSo({db,now}),v2services:svc}))app.provide(name,value);
 const food=createI1FoodPorts(app),provider=createI1EatProvider({app,food});svc.registerProvider('eat',provider);
 const dish=food.catalog.byFood[foodId];
 for(const [kind,stamp]of [['find','tim'],['taste','nem'],['cook','hoc']])await app.get('so').confirm(seller,dish.soId,{kind,stamp});
 await db.query("INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,'quancoc',7,0)",[seller]);
 const legacyId=tables.jobs.rows.find(j=>j.id===dish.jobId).legacyId;
 if(legacyId&&legacyId!=='quancoc')await db.query('INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,$2,7,0)',[seller,legacyId]);
 const shopTables=shopModule.loadShop4Tables(),lot='lot.k3.nx91';shopTables.shops.lots=[{id:lot,kind:'stall',zone:shopTables.shops.queue.stallZone}];
 if(zeroCounterRate)shopTables.economy.rates.chu=0;
 // Only the trusted task factory is varied for boundary windows. Every case
 // still uses the real, unchanged G4 evaluateShift/serveCustomer verifier.
 const adapter={...food.counter,makeCounterTask:args=>taskTransform(food.counter.makeCounterTask({...args,seed:'nx91:fixed'}))};
 const shop=shopModule.createShop4({db,tables:shopTables,now,passive,adapter,soState:food.read,position:async()=>({at:now(),room:'shop4:'+lot}),bus:{emit:(k,p)=>events.push([k,p])}});
 const command=(kind,args={})=>shop.command(seller,{kind,requestId:randomUUID(),...args});
 await command('claim',{lotId:lot,hold:'rent'});await command('menu',{lotId:lot,shopType,price:basePrice(shopTables,shopType)});await command('open',{lotId:lot});
 const shift=await command('counter_start',{lotId:lot});
 if(shiftLeadMs)await db.query('UPDATE v2_shop4_shifts SET started_at=started_at+$2,last_seen_at=last_seen_at+$2 WHERE shift_id=$1',[shift.shiftId,shiftLeadMs]);
 const target=(order=shift.task.orders[0])=>({food_id:order.foodId,lot_id:lot,order_id:order.id,shift_id:shift.shiftId,seam:'g8u1'});
 const start=(args={})=>svc.start(buyer,{kind:'eat',sellerId:seller,target:target(),requestId:randomUUID(),...args});
 async function finish(){
  const end=Number((await db.one('SELECT started_at FROM v2_shop4_shifts WHERE shift_id=$1',[shift.shiftId])).started_at)+shift.task.durationS*1000;
  while(at<end){at=Math.min(end,at+30000);await command('counter_heartbeat',{shiftId:shift.shiftId});}
 }
 async function submit(log=solution(shift.task)){await finish();return command('counter_submit',{shiftId:shift.shiftId,events:log});}
 const startFor=(id,order)=>svc.start(id,{kind:'eat',sellerId:seller,target:target(order),requestId:randomUUID()});
 const seam=async()=> (await db.one('SELECT intent,result FROM v2_shop4_commands WHERE account_id=$1 AND request_id=$2',[seller,semantics.prefix+shift.shiftId]));
 const locked=work=>db.tx(async q=>{
  await q.query('SELECT id FROM accounts WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[buyer,seller].sort()]);return work(q);
 });
 const balance=async id=>Number((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id])).balance);
 await app.get('needs').state(buyer);await db.query('UPDATE v2_needs SET hunger=10 WHERE account_id=$1',[buyer]);
 return {db,buyer,seller,app,tables,food,provider,passive,svc,shop,lot,shift,target,start,startFor,submit,finish,command,events,now,balance,account,seam,locked,
  failAfterDelivery:value=>failAfterDelivery=value,advance:ms=>at+=ms};
}

const snapshotTables=['wallet_ledger','v2_service_order','v2_service_log','v2_needs','v2_needs_receipts',
 'v2_passive_credit','v2_passive_day','v2_till','v2_shop4_commands','v2_shop4_shifts','v2_shop4_holders','v2_shop4_lots',
 'v2_shop4_accounts','v2_shop4_open_days','v2_shop4_passive_days'];
async function snapshot(f){
 const out={};for(const name of snapshotTables)out[name]=(await f.db.query(`SELECT * FROM ${name} ORDER BY to_jsonb(${name})::text`)).rows;
 return JSON.stringify(out);
}
async function unchangedRejection(f,work,code){
 const before=await snapshot(f),events=JSON.stringify(f.events);
 await assert.rejects(work,e=>e.message===code&&e.status===409);
 assert.equal(await snapshot(f),before,'all persisted rows remain byte-identical');assert.equal(JSON.stringify(f.events),events);
}
async function oneEffect(f,order,receipt){
 const rows=async(sql,args=[])=> (await f.db.query(sql,args)).rows;
 assert.equal((await rows('SELECT * FROM v2_needs_receipts WHERE account_id=$1 AND key=$2',[order.buyerId,'i1:eat:'+order.id])).length,semantics.effectCount);
 const logs=await rows('SELECT * FROM v2_service_log WHERE order_id=$1',[order.id]);assert.equal(logs.length,semantics.servicePaymentCount);
 assert.equal(logs[0].seller_got,receipt.sellerGets);assert.equal(logs[0].seconds,receipt.seconds);
 const credits=await rows('SELECT * FROM v2_passive_credit WHERE account_id=$1 AND key=$2',[f.seller,'svc:'+order.id]);
 assert.equal(credits.length,1);assert.equal(credits[0].bucket,'shop');assert.equal(credits[0].applied,receipt.intoTill);
 const money=await rows("SELECT * FROM wallet_ledger WHERE idempotency_key=ANY($1::text[])",[['svc_buy:'+order.id,'svc_wage:'+order.id]]);
 assert.deepEqual(money.map(r=>[r.source,r.amount]),[['svc_buy',-receipt.buyerPays]],'eat income goes to till, with no second wallet wage');
}
function windowTask(mode){return original=>{
 const task=structuredClone(original);let previousEnd=0;
 for(const [i,o]of task.orders.entries()){
  const plan=task.params.plan.filter(p=>p.orderId===o.id),first=plan[0],last=plan.at(-1);
  if(mode==='full'||i>0){first.visibleAtMs=mode==='full'?previousEnd:previousEnd-5000;task.cues.find(c=>c.id===first.cueId).visibleAtMs=first.visibleAtMs;}
  if(mode==='full'&&i===task.orders.length-1){
   last.targetAtMs=last.startAtMs=task.durationS*1000;last.visibleAtMs=last.startAtMs-task.params.leadMs;last.deadlineMs=last.targetAtMs;
   Object.assign(task.cues.find(c=>c.id===last.cueId),{targetAtMs:last.targetAtMs,visibleAtMs:last.visibleAtMs});o.dueAtMs=last.targetAtMs;
  }
  previousEnd=last.targetAtMs;
 }
 return task;
};}
function unionSeconds(windows){
 const points=[...new Set(windows.flatMap(w=>[w.fromMs,w.toMs]))].sort((a,b)=>a-b);
 let ms=0;for(let i=1;i<points.length;i++)if(windows.some(w=>w.fromMs<=points[i-1]&&w.toMs>=points[i]))ms+=points[i]-points[i-1];
 return ms/1000;
}
async function counterControl(f,result,log=solution(f.shift.task)){
 const seam=(await f.seam()).result,task=f.shift.task,real=seam.realOrders;
 assert.equal(seam.version,shopModule.G8_UNPAID_CUSTOMER_ORDER);
 assert.ok(Math.abs(seam.npcSeconds-(task.durationS-unionSeconds(real)))<1e-10);
 assert.ok(Math.abs(seam.npcSeconds+real.reduce((s,o)=>s+o.seconds,0)-task.durationS)<1e-10);
 assert.ok(seam.npcSeconds+real.reduce((s,o)=>s+o.seconds,0)<=task.durationS,'floating point representation must also respect the strict work budget');
 for(const r of real){
  assert.ok(r.seconds>=0&&r.seconds<=(r.toMs-r.fromMs)/1000);
  assert.equal(r.fromMs,Math.min(...task.cues.filter(c=>c.orderId===r.orderId).map(c=>c.visibleAtMs)));
  const events=log.filter(e=>e.payload.orderId===r.orderId);assert.equal(r.toMs,events.at(-1).atMs);assert.equal(r.eventsHash,eventsHash(events));
 }
 const ids=new Set(real.map(o=>o.orderId)),npc=task.orders.filter(o=>!ids.has(o.id)),soState=await f.db.tx(q=>f.food.read(q,f.seller));
 const counters={seconds:seam.npcSeconds,quality:result.quality,customers:npc.length,dailyCap:dailyCap(f.tables.economy,96*3600000),earnedToday:0,minutesWorkedToday:0,afkMs:0};
 assert.equal(result.pay,counterShiftPay(f.shop.tables.economy,counters),'same seconds, score and counters retain the NPC pay formula');
 const control=counterShift(f.shop.tables,f.food.counter,{...counters,task,events:log,elapsedS:task.durationS,
  orders:npc.map(o=>({orderId:o.id,foodId:o.foodId,jobId:task.jobId,task,events:log,elapsedS:task.durationS,soState}))});
 assert.deepEqual({...result,shiftId:undefined},{...control,shiftId:undefined});
 assert.equal(result.customers,npc.length);assert.equal(result.reputation,2*npc.length);
 return seam;
}

test('NX91 real learned G4/G8/G11 opt-in order feeds the buyer and credits the seller once',async t=>{
 const f=await fixture(t,{foodId:'banh_mi_que',shopType:'banh_mi'}),firstCue=Math.min(...f.shift.task.cues.filter(c=>c.orderId===f.target().order_id).map(c=>c.visibleAtMs));
 assert.ok(firstCue>0,'buyer starts strictly before the first visible cue');
 const order=await f.start();
 const submitted=await f.submit();assert.equal(submitted.quality,1.25);
 const seam=await counterControl(f,submitted);assert.equal(seam.realOrders.length,1);
 assert.deepEqual(Object.keys(submitted).sort(),['customers','ok','pay','quality','reputation','shiftId']);
 const stored=await f.db.one('SELECT * FROM v2_service_order WHERE id=$1',[order.id]);
 const verified=await f.locked(q=>f.provider.verify(q,stored));assert.equal(verified.quality,semantics.quality.max);
 assert.equal(verified.seconds,seam.realOrders[0].seconds);assert.ok(verified.seconds<f.shift.task.durationS);
 const xp=await f.db.one("SELECT to_regclass('v2_job_xp') AS name"),level=xp.name?
  (await f.db.one('SELECT level FROM v2_job_xp WHERE account_id=$1 AND job_id=$2',[f.seller,stored.job_id]))?.level||1:7;
 const before=await f.balance(f.buyer),receipt=await f.svc.complete(f.buyer,{orderId:order.id});
 assert.ok(receipt.sellerGets>0);assert.equal(receipt.intoTill,receipt.sellerGets);
 assert.equal(await f.balance(f.buyer),before-receipt.buyerPays);
 const request=settleRequest({tables:f.tables,order:stored,verify:verified,now:f.now(),sameDevice:false,level,earnedToday:receipt.earnedToday,sellerCreatedAt:Date.parse('2026-11-03T08:00:00Z')});
 const npc=shiftPay(f.tables.economy,{...request,rank:request.sellerRank});assert.equal(receipt.sellerGets,Math.floor(npc*(1+semantics.realBonus.eat)));
 const committed=await snapshot(f),replay=await f.svc.complete(f.buyer,{orderId:order.id});assert.equal(replay.replay,true);assert.equal(replay.sellerGets,receipt.sellerGets);
 assert.equal(await snapshot(f),committed);assert.equal(receipt.seconds,Math.floor(verified.seconds));
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_needs_receipts WHERE account_id=$1 AND key=$2',[f.buyer,'i1:eat:'+order.id])).n,1);
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_service_log WHERE order_id=$1',[order.id])).n,1);
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_passive_credit WHERE account_id=$1 AND key=$2',[f.seller,'svc:'+order.id])).n,1);
 await oneEffect(f,order,receipt);
 const nutrition=await f.db.one('SELECT hunger,buff_until FROM v2_needs WHERE account_id=$1',[f.buyer]);assert.ok(nutrition.hunger>10);assert.ok(Number(nutrition.buff_until)>f.now());
 assert.equal(f.events.filter(([k,p])=>k==='v2.service.done'&&p.receiptId===order.id).length,2,'one committed fact for each participant');
 assert.equal((await f.db.one('SELECT amount FROM v2_till WHERE account_id=$1 AND bucket=$2',[f.seller,'shop'])).amount,receipt.intoTill);
 assert.equal((await f.db.one('SELECT earned FROM v2_passive_day WHERE account_id=$1 AND vn_day=$2',[f.seller,vnDay(f.now())])).earned,receipt.intoTill);
 t.diagnostic('NX91_TRACE '+JSON.stringify({case:'food_delivery',seam,counter:submitted,npcServicePay:npc,receipt,nutrition}));
});

test('NX91 mixed real and NPC orders count only NPC customers and reputation',async t=>{
 const f=await fixture(t),order=await f.start(),submitted=await f.submit(),seam=await counterControl(f,submitted);
 assert.equal(seam.realOrders.length,1);assert.equal(submitted.customers,f.shift.task.orders.length-1);assert.ok(submitted.customers>0);
 assert.ok(submitted.pay>0);assert.ok(seam.npcSeconds>0);
 const receipt=await f.svc.complete(f.buyer,{orderId:order.id});await oneEffect(f,order,receipt);
 t.diagnostic('NX91_TRACE '+JSON.stringify({case:'mixed',seam,counter:submitted,receipt}));
});

for(const mode of ['uncovered','full','overlap'])test('NX91 real-only '+mode+' windows conserve work and match NPC counter pay',async t=>{
 const f=await fixture(t,{taskTransform:mode==='uncovered'?x=>x:windowTask(mode),shiftLeadMs:mode==='full'?1:0}),orders=[];
 for(const [i,order]of f.shift.task.orders.entries())orders.push(await f.startFor(i===0?f.buyer:await f.account(),order));
 const taskBefore=shopFingerprint(f.shift.task),log=solution(f.shift.task),submitted=await f.submit(log),seam=await counterControl(f,submitted,log);
 assert.equal(seam.realOrders.length,orders.length);assert.equal(submitted.customers,0);assert.equal(submitted.reputation,0);
 assert.equal(shopFingerprint((await f.db.one('SELECT task FROM v2_shop4_shifts WHERE shift_id=$1',[f.shift.shiftId])).task),taskBefore);
 if(mode==='full'){assert.equal(seam.npcSeconds,0);assert.equal(submitted.pay,0);}
 else{assert.ok(seam.npcSeconds>0);assert.ok(submitted.pay>0,'zero NPC customers still earns for uncovered time');}
 if(mode==='overlap')assert.ok(seam.realOrders.reduce((s,o)=>s+(o.toMs-o.fromMs)/1000,0)>unionSeconds(seam.realOrders));
 const receipts=[];
 for(const order of orders){
  const stored=await f.db.one('SELECT * FROM v2_service_order WHERE id=$1',[order.id]),p=await f.locked(q=>f.provider.verify(q,stored));
  assert.equal(p.seconds,seam.realOrders.find(o=>o.serviceOrderId===order.id).seconds);
  const receipt=await f.svc.complete(order.buyerId,{orderId:order.id});await oneEffect(f,order,receipt);receipts.push(receipt);
 }
 assert.ok(seam.npcSeconds+receipts.reduce((s,r)=>s+r.seconds,0)<=f.shift.task.durationS+1e-10);
 t.diagnostic('NX91_TRACE '+JSON.stringify({case:mode,seam,counter:submitted,receipts}));
});

test('NX91 pure NPC control keeps full time, full customers and its original pay',async t=>{
 const f=await fixture(t),submitted=await f.submit(),seam=await counterControl(f,submitted);
 assert.deepEqual(seam.realOrders,[]);assert.equal(seam.npcSeconds,f.shift.task.durationS);
 assert.equal(submitted.customers,f.shift.task.orders.length);assert.ok(submitted.pay>0);
 assert.equal((await f.db.one("SELECT count(*)::int n FROM v2_shop4_commands WHERE account_id=$1 AND intent->>'kind'='counter_submit'",[f.seller])).n,1);
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_service_log')).n,0);
 t.diagnostic('NX91_TRACE '+JSON.stringify({case:'npc_control',seam,counter:submitted}));
});

test('NX91 each real order retains its own verified quality',async t=>{
 const f=await fixture(t),order=await f.start(),log=solution(f.shift.task),event=log.find(e=>e.kind==='reply'&&e.payload.orderId===f.target().order_id);
 const step=f.shift.task.params.plan.find(p=>p.cueId===event.payload.cueId);event.payload.value=step.replies.find(r=>r.fit==='neutral').id;
 const submitted=await f.submit(log),seam=await counterControl(f,submitted,log),real=seam.realOrders[0];
 assert.ok(real.quality>=semantics.quality.min&&real.quality<semantics.quality.max);assert.notEqual(real.quality,submitted.quality);
 const p=await f.locked(q=>f.provider.verify(q,{...order,buyer_id:order.buyerId,seller_id:order.sellerId,quote_details:{claimSerial:'1'}}));
 assert.equal(p.quality,real.quality);assert.equal(p.seconds,real.seconds);
});

test('NX91 start at or after the first visible cue is refused, while one millisecond before is eligible',async t=>{
 const f=await fixture(t),cue=Math.min(...f.shift.task.cues.filter(c=>c.orderId===f.target().order_id).map(c=>c.visibleAtMs));
 f.advance(cue-1);const accepted=await f.start();await f.svc.cancel(f.buyer,{orderId:accepted.id});
 f.advance(1);await unchangedRejection(f,()=>f.start(),'food_order_started');
 f.advance(1);await unchangedRejection(f,()=>f.start(),'food_order_started');
 const submitted=await f.submit(),seam=await counterControl(f,submitted);assert.deepEqual(seam.realOrders,[]);
});

for(const state of ['cancelled','expired','late'])test('NX91 '+state+' service orders leave all work in NPC counter time',async t=>{
 const f=await fixture(t),order=await f.start();
 if(state==='cancelled')await f.svc.cancel(f.buyer,{orderId:order.id});
 if(state==='expired')await f.db.query('UPDATE v2_service_order SET expires_at=$2 WHERE id=$1',[order.id,new Date(f.now()+1000)]);
 if(state==='late'){
  const shift=await f.db.one('SELECT started_at FROM v2_shop4_shifts WHERE shift_id=$1',[f.shift.shiftId]);
  const cue=Math.min(...f.shift.task.cues.filter(c=>c.orderId===f.target().order_id).map(c=>c.visibleAtMs));
  await f.db.query('UPDATE v2_service_order SET created_at=$2 WHERE id=$1',[order.id,new Date(Number(shift.started_at)+cue)]);
 }
 const submitted=await f.submit(),seam=await counterControl(f,submitted);assert.deepEqual(seam.realOrders,[]);assert.equal(seam.npcSeconds,f.shift.task.durationS);
 if(state==='expired')await f.svc.state(f.buyer);
 await unchangedRejection(f,()=>f.svc.complete(f.buyer,{orderId:order.id}),state==='cancelled'?'order_closed':state==='expired'?'expired':'not_served');
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_needs_receipts')).n,0);
});

test('NX91 unserved and invalid logs cannot produce a seam or settle any money',async t=>{
 const f=await fixture(t),order=await f.start();await f.finish();
 const log=solution(f.shift.task),unserved=log.filter(e=>!(e.payload.orderId===f.target().order_id&&e.kind==='collect'));
 await unchangedRejection(f,()=>f.command('counter_submit',{shiftId:f.shift.shiftId,events:unserved}),'not_served');
 const invalid=structuredClone(log);invalid[0].reactionMs++;
 await unchangedRejection(f,()=>f.command('counter_submit',{shiftId:f.shift.shiftId,events:invalid}),'invalid_log');
 assert.equal(await f.seam(),null);
 await unchangedRejection(f,()=>f.svc.complete(f.buyer,{orderId:order.id}),'not_served');
});

test('NX91 ambiguous task order bindings fail closed for both buyers',async t=>{
 const f=await fixture(t),one=await f.start(),other=await f.account(),two=await f.startFor(other,f.shift.task.orders[0]);
 const submitted=await f.submit(),seam=await counterControl(f,submitted);assert.deepEqual(seam.realOrders,[]);
 for(const order of [one,two])await unchangedRejection(f,()=>f.svc.complete(order.buyerId,{orderId:order.id}),'not_served');
});

test('NX91 wrong dish, unknown target keys and private receipt request IDs are rejected',async t=>{
 const f=await fixture(t);
 await unchangedRejection(f,()=>f.start({target:{...f.target(),food_id:'banh_mi_que'}}),'unknown_order');
 for(const target of [{...f.target(),seam:'g8u2'},{...f.target(),seconds:300}])await unchangedRejection(f,()=>f.start({target}),'invalid_food_target');
 const before=await snapshot(f);await assert.rejects(f.shop.command(f.seller,{kind:'counter_heartbeat',shiftId:f.shift.shiftId,requestId:'g8u:'+f.shift.shiftId}),/bad_request/);
 assert.equal(await snapshot(f),before);
});

test('NX91 duplicate, replayed and concurrent complete calls commit one receipt and one effect',async t=>{
 const f=await fixture(t,{foodId:'banh_mi_que',shopType:'banh_mi'}),order=await f.start();await f.submit();
 // PGlite serializes transactions. This proves API idempotency under scheduled
 // concurrent calls, not multi-connection PostgreSQL row-lock behaviour.
 const receipts=await Promise.all(Array.from({length:8},(_,i)=>f.svc.complete(i%2?f.seller:f.buyer,{orderId:order.id})));
 assert.equal(receipts.filter(r=>!r.replay).length,1);assert.equal(receipts.filter(r=>r.replay).length,7);
 for(const r of receipts)assert.deepEqual({...r,replay:false},{...receipts[0],replay:false});
 await oneEffect(f,order,receipts[0]);
 const committed=await snapshot(f);for(let i=0;i<3;i++)assert.equal((await f.svc.complete(f.buyer,{orderId:order.id})).replay,true);
 assert.equal(await snapshot(f),committed);
 const stored=await f.db.one('SELECT * FROM v2_service_order WHERE id=$1',[order.id]);
 await assert.rejects(f.locked(q=>f.provider.verify(q,stored)),/order_already_served/);
 await unchangedRejection(f,()=>f.start(),'order_already_served');
});

test('NX91 two paid eats reach the third daily pair cap',async t=>{
 const f=await fixture(t);let shift=f.shift;
 for(let i=0;i<semantics.pairCaps.eat;i++){
  if(i)shift=await f.command('counter_start',{lotId:f.lot});
  const o=shift.task.orders[0],order=await f.start({target:{food_id:o.foodId,lot_id:f.lot,order_id:o.id,shift_id:shift.shiftId,seam:semantics.seam}});
  const started=await f.db.one('SELECT started_at FROM v2_shop4_shifts WHERE shift_id=$1',[shift.shiftId]),end=Number(started.started_at)+shift.task.durationS*1000;
  while(f.now()<end){f.advance(Math.min(30000,end-f.now()));await f.command('counter_heartbeat',{shiftId:shift.shiftId});}
  await f.command('counter_submit',{shiftId:shift.shiftId,events:solution(shift.task)});
  const receipt=await f.svc.complete(f.buyer,{orderId:order.id});assert.equal(receipt.counted,true);assert.ok(receipt.sellerGets>0);await oneEffect(f,order,receipt);
 }
 shift=await f.command('counter_start',{lotId:f.lot});const o=shift.task.orders[0];
 const input={kind:'eat',sellerId:f.seller,target:{food_id:o.foodId,lot_id:f.lot,order_id:o.id,shift_id:shift.shiftId,seam:semantics.seam},requestId:randomUUID()};
 const quote=await f.svc.quote(f.buyer,input);assert.equal(quote.pairLeft,0);assert.equal(quote.blocked,'pair_cap');
 await unchangedRejection(f,()=>f.svc.start(f.buyer,input),'pair_cap');
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_service_log WHERE counted')).n,2);
});

test('NX91 full shared passive till still delivers food and cannot overcredit',async t=>{
 const f=await fixture(t,{foodId:'banh_mi_que',shopType:'banh_mi'}),order=await f.start();await f.submit();
 const day=vnDay(f.now()),cap=await f.locked(q=>f.passive.capOf(q,f.seller,day));
 await f.locked(q=>f.passive.credit(q,{accountId:f.seller,vnDay:day,bucket:'fleet',source:'fixture',amount:cap,key:'nx91:full'}));
 const receipt=await f.svc.complete(f.buyer,{orderId:order.id});assert.equal(receipt.sellerGets,0);assert.equal(receipt.intoTill,0);await oneEffect(f,order,receipt);
 const state=await f.locked(q=>f.passive.load(q,f.seller,day));assert.equal(state.earned,cap);assert.equal(state.till.total,cap);assert.equal(state.room,0);
 assert.ok((await f.db.one('SELECT hunger FROM v2_needs WHERE account_id=$1',[f.buyer])).hunger>10);
 t.diagnostic('NX91_TRACE '+JSON.stringify({case:'full_shared_till',cap,state,receipt}));
});

test('NX91 insufficient funds at completion roll back proof, effect, money, day and till together',async t=>{
 const f=await fixture(t),order=await f.start();await f.submit();
 const money=await f.balance(f.buyer);await f.db.tx(q=>ledger(q,f.buyer,'nx91:spend','fixture',-money,'none','expense'));
 await unchangedRejection(f,()=>f.svc.complete(f.buyer,{orderId:order.id}),'insufficient_funds');
 await f.db.tx(q=>ledger(q,f.buyer,'nx91:restore','fixture',money));
 const receipt=await f.svc.complete(f.buyer,{orderId:order.id});await oneEffect(f,order,receipt);
});

test('NX91 failure after delivery and passive credit leaves byte-identical state, then retries once',async t=>{
 const f=await fixture(t),order=await f.start();await f.submit();f.failAfterDelivery(true);
 const before=await snapshot(f),emits=JSON.stringify(f.events);
 for(let i=0;i<2;i++){
  await assert.rejects(f.svc.complete(f.buyer,{orderId:order.id}),/nx91_after_delivery/);
  assert.equal(await snapshot(f),before);assert.equal(JSON.stringify(f.events),emits);
 }
 f.failAfterDelivery(false);const receipt=await f.svc.complete(f.buyer,{orderId:order.id});await oneEffect(f,order,receipt);
 t.diagnostic('NX91_TRACE '+JSON.stringify({case:'rollback',committedChanges:semantics.committedRollbackChanges,protectedTables:snapshotTables,receipt}));
});

test('NX91 wrong buyer and substituted service-order or dish bindings cannot steal delivery',async t=>{
 const f=await fixture(t),order=await f.start(),stranger=await f.account();await f.submit();
 const stored=await f.db.one('SELECT * FROM v2_service_order WHERE id=$1',[order.id]),before=await snapshot(f);
 await assert.rejects(f.svc.complete(stranger,{orderId:order.id}),e=>e.status===404&&e.code==='order_missing');assert.equal(await snapshot(f),before);
 for(const changed of [{buyer_id:stranger},{id:randomUUID()},{target:{...stored.target,food_id:'banh_mi_que'}},{target:{...stored.target,order_id:f.shift.task.orders[1].id}}]){
  await assert.rejects(f.locked(q=>f.provider.verify(q,{...stored,...changed})),e=>e.status===409);assert.equal(await snapshot(f),before);
 }
 const receipt=await f.svc.complete(f.buyer,{orderId:order.id});await oneEffect(f,order,receipt);
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_needs_receipts WHERE account_id=$1',[stranger])).n,0);
});

test('NX91 changed or forged seam fields fail closed without modifying any settlement row',async t=>{
 const f=await fixture(t),order=await f.start();await f.submit();const original=await f.seam();
 const corruptions=[
  x=>x.version='forged',x=>x.npcSeconds++,x=>x.realOrders[0].quality=1,x=>x.realOrders[0].seconds++,
  x=>x.realOrders[0].fromMs++,x=>x.realOrders[0].toMs--,x=>x.realOrders[0].eventsHash='0000000000000000',
  x=>x.realOrders[0].buyerId=f.seller,x=>x.realOrders[0].serviceOrderId=randomUUID(),x=>x.realOrders[0].foodId='banh_mi_que',
  x=>x.realOrders.push(structuredClone(x.realOrders[0])),x=>x.realOrders[0].untrusted=true,
 ];
 for(const corrupt of corruptions){
  const result=structuredClone(original.result);corrupt(result);
  await f.db.query('UPDATE v2_shop4_commands SET result=$3 WHERE account_id=$1 AND request_id=$2',[f.seller,semantics.prefix+f.shift.shiftId,result]);
  const before=await snapshot(f);await assert.rejects(f.svc.complete(f.buyer,{orderId:order.id}),e=>e.status===409);assert.equal(await snapshot(f),before);
 }
 await f.db.query('UPDATE v2_shop4_commands SET result=$3,intent=$4 WHERE account_id=$1 AND request_id=$2',[f.seller,semantics.prefix+f.shift.shiftId,original.result,{kind:'counter_submit',shiftId:f.shift.shiftId}]);
 await unchangedRejection(f,()=>f.svc.complete(f.buyer,{orderId:order.id}),'invalid_food_proof');
 await f.db.query('UPDATE v2_shop4_commands SET intent=$3 WHERE account_id=$1 AND request_id=$2',[f.seller,semantics.prefix+f.shift.shiftId,original.intent]);
 const receipt=await f.svc.complete(f.buyer,{orderId:order.id});await oneEffect(f,order,receipt);
});

test('NX91 immutable proof rejects changed task, event bytes and multiple submit receipts',async t=>{
 const f=await fixture(t),order=await f.start();await f.submit();
 const submit=await f.db.one("SELECT * FROM v2_shop4_commands WHERE account_id=$1 AND intent->>'kind'='counter_submit'",[f.seller]);
 const intent=structuredClone(submit.intent);intent.events[0].reactionMs++;
 await f.db.query('UPDATE v2_shop4_commands SET intent=$3 WHERE account_id=$1 AND request_id=$2',[f.seller,submit.request_id,intent]);
 await unchangedRejection(f,()=>f.svc.complete(f.buyer,{orderId:order.id}),'invalid_food_proof');
 await f.db.query('UPDATE v2_shop4_commands SET intent=$3 WHERE account_id=$1 AND request_id=$2',[f.seller,submit.request_id,submit.intent]);
 const task=structuredClone(f.shift.task);task.seed='changed';
 await f.db.query('UPDATE v2_shop4_shifts SET task=$2 WHERE shift_id=$1',[f.shift.shiftId,task]);
 await unchangedRejection(f,()=>f.svc.complete(f.buyer,{orderId:order.id}),'shop_changed');
 await f.db.query('UPDATE v2_shop4_shifts SET task=$2 WHERE shift_id=$1',[f.shift.shiftId,f.shift.task]);
 await f.db.query('INSERT INTO v2_shop4_commands VALUES($1,$2,$3,$4)',[f.seller,'nx91_duplicate_submit',submit.intent,submit.result]);
 await unchangedRejection(f,()=>f.svc.complete(f.buyer,{orderId:order.id}),'invalid_food_proof');
 await f.db.query('DELETE FROM v2_shop4_commands WHERE account_id=$1 AND request_id=$2',[f.seller,'nx91_duplicate_submit']);
 const receipt=await f.svc.complete(f.buyer,{orderId:order.id});await oneEffect(f,order,receipt);
});

test('NX91 changed menu before submit creates no unpaid proof and after submit blocks delivery',async t=>{
 const f=await fixture(t),order=await f.start();
 await f.command('menu',{lotId:f.lot,shopType:'tra_da',price:3300});
 const submitted=await f.submit(),seam=await counterControl(f,submitted);assert.deepEqual(seam.realOrders,[]);
 await unchangedRejection(f,()=>f.svc.complete(f.buyer,{orderId:order.id}),'shop_changed');
});

test('NX91 stale holder, claim, closure and menu invalidate an already submitted real order',async t=>{
 const f=await fixture(t),order=await f.start(),other=await f.account();await f.submit();
 const holder=await f.db.one('SELECT * FROM v2_shop4_holders WHERE lot_id=$1',[f.lot]);
 for(const [field,value,code]of [['claim_serial',Number(holder.claim_serial)+1,'shop_closed'],['account_id',other,'shop_closed'],['open',false,'shop_closed'],
  ['data',{...holder.data,temporaryClosed:true},'shop_closed'],['data',{...holder.data,shopType:'ca_phe'},'shop_changed'],['data',{...holder.data,price:3300,priceFactor:1.1},'shop_changed']]){
  await f.db.query(`UPDATE v2_shop4_holders SET ${field}=$2 WHERE lot_id=$1`,[f.lot,value]);
  await unchangedRejection(f,()=>f.svc.complete(f.buyer,{orderId:order.id}),code);
  await f.db.query(`UPDATE v2_shop4_holders SET ${field}=$2 WHERE lot_id=$1`,[f.lot,holder[field]]);
 }
 const receipt=await f.svc.complete(f.buyer,{orderId:order.id});await oneEffect(f,order,receipt);
});

test('NX91 a zero counter wage without a bound seam never proves unpaid legacy work',async t=>{
 const f=await fixture(t,{zeroCounterRate:true}),target=f.target();delete target.seam;
 const legacy=await f.start({target}),result=await f.submit();assert.equal(result.pay,0);assert.deepEqual((await f.seam()).result.realOrders,[]);
 const binding=await f.locked(q=>shopModule.readUnpaidCustomerOrder(q,{sellerId:f.seller,lotId:f.lot,shiftId:f.shift.shiftId,orderId:target.order_id,foodId:target.food_id}));
 await f.db.query('UPDATE v2_service_order SET target=$2,quote_details=$3 WHERE id=$1',[legacy.id,f.target(),binding.binding]);
 await unchangedRejection(f,()=>f.svc.complete(f.buyer,{orderId:legacy.id}),'not_served');
});

test('NX91 G11 locks accounts before advisory 223001, and delivery uses that same transaction',async t=>{
 const f=await fixture(t),order=await f.start();await f.submit();const trace=[],consumed=[];
 const needs=f.app.get('needs');f.app.replace('needs',{...needs,consumeTx(q,id,intent){consumed.push({q,id,intent});return needs.consumeTx(q,id,intent);}});
 const tx=f.db.tx;let activeQ;
 f.db.tx=(work,...rest)=>tx(async q=>{
  const wrapped={...q};for(const name of ['query','one'])wrapped[name]=(sql,args)=>{trace.push({sql,args});return q[name](sql,args);};activeQ=wrapped;return work(wrapped);
 },...rest);
 try{await f.svc.complete(f.buyer,{orderId:order.id});}finally{f.db.tx=tx;}
 const account=trace.findIndex(x=>/ORDER BY id FOR UPDATE/.test(x.sql)),shop=trace.findIndex(x=>x.sql.includes('pg_advisory_xact_lock(223001)'));
 assert.ok(account>=0&&shop>account);assert.deepEqual(trace[account].args[0],[f.buyer,f.seller].sort());
 assert.equal(consumed.length,1);assert.equal(consumed[0].q,activeQ);assert.equal(consumed[0].id,f.buyer);assert.equal(consumed[0].intent.key,'i1:eat:'+order.id);
 assert.equal(consumed[0].intent.id,f.target().food_id);assert.equal(consumed[0].intent.tasty,true);
});

test('NX91 failure while inserting the private seam rolls back counter pay and its command receipt',async t=>{
 const f=await fixture(t);await f.start();await f.finish();const before=await snapshot(f),emits=JSON.stringify(f.events),tx=f.db.tx;
 f.db.tx=(work,...rest)=>tx(q=>work({...q,async query(sql,args){
  const result=await q.query(sql,args);if(sql==='INSERT INTO v2_shop4_commands VALUES($1,$2,$3,$4)'&&args?.[1]===semantics.prefix+f.shift.shiftId)throw Error('nx91_seam_insert');return result;
 }}),...rest);
 try{await assert.rejects(f.command('counter_submit',{shiftId:f.shift.shiftId,events:solution(f.shift.task)}),/nx91_seam_insert/);}finally{f.db.tx=tx;}
 assert.equal(await snapshot(f),before);assert.equal(JSON.stringify(f.events),emits);assert.equal(await f.seam(),null);
 const result=await f.command('counter_submit',{shiftId:f.shift.shiftId,events:solution(f.shift.task)});assert.ok(result.pay>0);assert.equal((await f.seam()).result.realOrders.length,1);
});
