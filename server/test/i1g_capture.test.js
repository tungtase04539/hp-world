import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {Writable} from 'node:stream';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {ledger} from '../src/game/quest3_store.js';
import {createPassive} from '../src/game/passive.js';
import {loadTables} from '../../tests/v2/harness.mjs';
import {vnDay} from '../../js/shared/v2/clock.js';
import {createServices} from '../src/game/services.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {mechanicPlugin} from '../../js/shared/v2/jobs/service/mechanic.js';
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {V2_BOT_LOG_SCHEMA, createV2BotCapture, parseV2BotLine} from '../bots/v2_scenarios.mjs';

let db;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});
after(()=>db?.close());
const run={runId:'i1g_test',seed:37,baseHash:'1'.repeat(40),sourceHash:'2'.repeat(64),configHash:'3'.repeat(64)};
function sink(delay=0){
  const lines=[];
  const writable=new Writable({highWaterMark:8,write(chunk,_enc,done){
    lines.push(chunk.toString());if(delay)setTimeout(done,delay);else done();
  }});
  return {writable,lines,rows:()=>lines.join('').trim().split('\n').filter(Boolean).map(parseV2BotLine)};
}
async function actor(){return (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;}

test('I1g committed wallet/passive receipts roundtrip, reconcile, dedupe retries and exclude rollback',async()=>{
  const accountId=await actor(),other=await actor(),out=sink(),tables=loadTables();
  await db.tx(q=>ledger(q,accountId,'i1g:opening:'+accountId,'fixture',1000));
  const c=await createV2BotCapture({enabled:true,db,...out,run,actors:[{accountId,cohort:'adult',u18:false}],pageSize:2});
  const passive=createPassive({tables});
  passive.registerCapSource('shop',()=>({shopLevel:2,shops:[{place:'cart',open:true}]}));
  const credit={accountId,vnDay:vnDay(Date.now()),bucket:'shop',source:'shop4_passive',amount:120,key:'i1g:passive:'+accountId};
  await db.tx(async q=>{
    await ledger(q,accountId,'i1g:wage:'+accountId,'job_wage',400);
    await ledger(q,accountId,'i1g:cost:'+accountId,'economy_buy',-70);
    await passive.credit(q,credit);
  });
  await c.scan();
  // A noisy/replayed client claim cannot produce another money record.
  await db.tx(q=>ledger(q,accountId,'i1g:wage:'+accountId,'job_wage',400));
  await db.tx(q=>passive.credit(q,credit));
  await c.recordAction(accountId,{action:'finish',replay:true,gross:999999,token:'DO_NOT_LOG_TOKEN',device:'DO_NOT_LOG_DEVICE',name:'DO_NOT_LOG_NAME'});
  await assert.rejects(db.tx(async q=>{
    await ledger(q,accountId,'i1g:rolled:'+accountId,'job_wage',800);
    await passive.credit(q,{...credit,key:'i1g:rolled_passive:'+accountId});
    throw Error('rollback');
  }),/rollback/);
  await c.recordAction(accountId,{action:'finish',refusal:'not_eligible',replay:false});
  await db.tx(q=>ledger(q,other,'i1g:foreign:'+other,'job_wage',55));
  await Promise.all([c.scan(),c.scan()]);
  const final=await c.close();assert.equal(final.reconciliation.ok,true);
  assert.equal(final.walletNet,330);assert.equal(final.passiveCredits,120);
  const rows=out.rows(),wallet=rows.filter(r=>r.kind==='wallet'),credits=rows.filter(r=>r.kind==='passive');
  assert.equal(V2_BOT_LOG_SCHEMA.version,1);
  assert.equal(wallet.length,2);assert.equal(credits.length,1);
  assert.deepEqual(wallet.map(r=>[r.gross,r.net,r.balanceBefore,r.balanceAfter]),[[400,400,1000,1400],[0,-70,1400,1330]]);
  assert.deepEqual(wallet[1].costs,[{source:'economy_buy',amount:70}]);
  assert.equal(credits[0].passiveCredit,120);assert.equal(credits[0].net,0);
  assert.equal(rows.find(r=>r.replay===true).gross,null);
  assert.equal(rows.filter(r=>r.kind==='action'&&r.refusal==='not_eligible').length,1);
  assert.ok(rows.every((r,i)=>i===0||r.monotonicMs>=rows[i-1].monotonicMs));
  assert.ok(rows.every(r=>r.timeVn.endsWith('+07:00')));
  assert.equal(new Set(wallet.map(r=>r.receipt)).size,2);
  assert.equal(rows.at(-1).kind,'stop');
  const text=out.lines.join('');
  for(const secret of [accountId,other,'i1g:wage:','DO_NOT_LOG_TOKEN','DO_NOT_LOG_DEVICE','DO_NOT_LOG_NAME'])assert.equal(text.includes(secret),false,secret);
  assert.throws(()=>parseV2BotLine(JSON.stringify({...wallet[0],accountId})),/schema/);
  assert.throws(()=>parseV2BotLine(JSON.stringify({...wallet[0],net:'400'})),/schema/);
  assert.throws(()=>parseV2BotLine(JSON.stringify({...wallet[0],version:2})),/schema/);
  assert.throws(()=>parseV2BotLine(JSON.stringify({...wallet[1],costs:[]})),/schema/);
  assert.throws(()=>parseV2BotLine(JSON.stringify({...wallet[0],passiveCredit:400})),/schema/);
  assert.throws(()=>parseV2BotLine(JSON.stringify({...rows.find(r=>r.kind==='action'),costs:[{source:'fake',amount:999}]})),/schema/);
  assert.throws(()=>parseV2BotLine(' '.repeat(V2_BOT_LOG_SCHEMA.maxLineBytes+1)),/schema/);
  await assert.rejects(c.scan(),/closed/);
});

test('I1g delayed commits/backdated passive keys and zero applied cap receipts are retained once',async()=>{
  const accountId=await actor(),out=sink(),tables=loadTables();
  const c=await createV2BotCapture({enabled:true,db,...out,run,actors:[{accountId,cohort:'cap',u18:false}],pageSize:1});
  const passive=createPassive({tables,now:()=>Date.parse('2026-11-01T00:00:00Z')});
  // No owned capacity: the real G11 cap applies zero; this is still a receipt.
  for(const key of ['i1g:z','i1g:a']){
    await db.tx(q=>passive.credit(q,{accountId,vnDay:'2026-11-01',bucket:'shop',source:'shop4_passive',key:key+accountId,amount:50}));
    await c.scan();
  }
  const final=await c.close();assert.equal(final.reconciliation.ok,true);
  const rows=out.rows().filter(r=>r.kind==='passive');assert.equal(rows.length,2);
  assert.ok(rows.every(r=>r.capApplied.requested===50&&r.capApplied.applied===0&&r.capApplied.reduced===true));
  const second=sink(),next=await createV2BotCapture({enabled:true,db,...second,run,actors:[{accountId,cohort:'cap',u18:false}]});
  await next.recordAction(accountId,{action:'poll'});await next.close();
  assert.notEqual(second.rows().find(r=>r.actor).actor,rows[0].actor,'a fresh in-memory key prevents cross-run joins');
});

test('I1g bounded admission honours backpressure and close drains accepted work exactly once',async()=>{
  const accountId=await actor(),out=sink(3);
  const c=await createV2BotCapture({enabled:true,db,...out,run,actors:[{accountId,cohort:'slow',u18:false}],maxPending:3});
  const accepted=[1,2,3].map(()=>c.recordAction(accountId,{action:'poll'}));
  await assert.rejects(c.recordAction(accountId,{action:'overflow'}),/backpressure/);
  const closing=c.close();await Promise.all(accepted);const final=await closing;
  assert.equal(final.pendingPeak,3);assert.ok(final.backpressureWrites>0);
  assert.equal(out.rows().filter(r=>r.kind==='action').length,3);
  assert.equal(out.writable.writableFinished,true);assert.deepEqual(await c.close(),final);
});

test('I1g writer failures and receipt bounds fail closed without an unhandled rejection',async()=>{
  const accountId=await actor();let writes=0;
  const writable=new Writable({write(_chunk,_enc,done){done(++writes>1?Error('disk_failure'):undefined);}});
  const c=await createV2BotCapture({enabled:true,db,writable,run,actors:[{accountId,cohort:'disk',u18:false}]});
  await assert.rejects(c.recordAction(accountId,{action:'poll'}),/disk_failure/);
  await assert.rejects(c.close(),/disk_failure/);
  const out=sink(),bounded=await createV2BotCapture({enabled:true,db,...out,run,actors:[{accountId,cohort:'bound',u18:false}],maxReceipts:1});
  await db.tx(q=>ledger(q,accountId,'i1g:bound1:'+accountId,'job_wage',1));
  await db.tx(q=>ledger(q,accountId,'i1g:bound2:'+accountId,'job_wage',1));
  await assert.rejects(bounded.scan(),/receipt_limit/);
  await assert.rejects(bounded.close(),/receipt_limit/);
});

test('I1g capture is disabled without explicit harness opt-in, before touching any dependency',async()=>{
  const blocked={get tx(){throw Error('unexpected IO');},get write(){throw Error('unexpected IO');}};
  const c=await createV2BotCapture({db:blocked,writable:blocked});
  assert.equal(c.enabled,false);await c.scan();assert.deepEqual(await c.close(),{enabled:false});
});

test('I1g real G2 task settlement records durable quality/rank/group/u18/cap metadata and one wage after replay',async()=>{
  const accountId=await actor(),out=sink(),tables=loadTables();
  let at=Math.ceil(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000*10/24);
  const ctx={canPlay:true,age:'18+',accountCreatedAt:at-96*3600000,jobIdleMs:0,weather:jobWeather(null),position:{x:0,z:0}};
  const jobs=createJobs4({db,tables,plugins:[mechanicPlugin],now:()=>at,authority:{context:()=>ctx},playtime:{usedTodayS:()=>0}});
  const c=await createV2BotCapture({enabled:true,db,...out,run,actors:[{accountId,cohort:'task',u18:false}],jobGroups:{sua_xe:'service'}});
  const offer=(await jobs.offers(accountId,ctx)).find(o=>o.jobId==='sua_xe');assert.equal(offer.available,true);
  await jobs.accept(accountId,{taskId:offer.taskId,reqId:1},ctx);
  const events=[];let previous=-10000;
  for(const step of offer.task.steps){
    const cue=Math.max(step.scheduledMs,previous+offer.task.retryDelayMs),target=Math.max(step.targetAtMs,cue+offer.task.validation.minReactionMs+80);
    const payload={stepId:step.id,partId:step.partId};
    events.push({atMs:target,reactionMs:target-cue,kind:step.action==='torque'?'press':step.action,payload});previous=target;
    if(step.action==='torque'){
      previous=target+step.arcCenterDeg/offer.task.torque.rotationDeg*offer.task.torque.rotationMs;
      events.push({atMs:previous,reactionMs:previous-cue,kind:'release',payload});
    }
  }
  at+=Math.ceil(events.at(-1).atMs);
  const intent={taskId:offer.taskId,reqId:2,events},result=await jobs.finish(accountId,intent,ctx);
  assert.equal(result.valid,true,JSON.stringify(result));assert.ok(result.money>0);
  assert.equal((await jobs.finish(accountId,intent,ctx)).replay,true);
  await c.scan();const final=await c.close();assert.equal(final.reconciliation.ok,true);
  const receipt=out.rows().find(r=>r.kind==='wallet');
  assert.equal(receipt.net,result.money);assert.equal(receipt.quality,1.25);assert.equal(receipt.rank,'hoc_viec');
  assert.equal(receipt.job,'sua_xe');assert.equal(receipt.group,'service');assert.equal(receipt.groupSize,1);
  assert.equal(receipt.u18,false);assert.equal(receipt.capApplied.limit,result.dailyCap);
  assert.ok(receipt.durationS>=offer.minDurationS);assert.equal(receipt.activeS,result.verifiedMinutes*60);assert.equal(receipt.afkS,null);
  assert.equal(out.rows().filter(r=>r.kind==='wallet').length,1);
});

test('I1g G11 settlement rollback/refusal then concurrent replay reconciles both wallets and passive without counting client claims',async()=>{
  const buyer=await actor(),seller=await actor(),tables=loadTables(),out=sink();
  let at=Date.parse('2026-11-07T08:00:00Z');
  await db.tx(q=>ledger(q,buyer,'i1g:service_seed:'+buyer,'fixture',100000));
  for(const id of [buyer,seller])await db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'device',$2)",[id,'i1g_service_'+id]);
  const passive=createPassive({tables,now:()=>at});
  passive.registerCapSource('fleet',()=>({fleet:[{kind:'car',npcDriver:true}]}));
  // Test-only provider verifies an actual order through the real G11 authority;
  // the executable harness never installs/substitutes any provider.
  let refuse=true;
  const services=createServices({db,tables,passive,ledger,now:()=>at,authority:{context:()=>({canPlay:true})},
    social:{blocked:()=>false},trust:{level:()=>1}});
  services.registerProvider('fleet_rental',{bucket:'fleet',jobId:()=> 'taxi',
    quote:()=>({price:tables.economy.services.find(s=>s.id==='fleet_rental').buyerMin}),
    verify:()=>({seconds:86400,quality:1,routeVerified:true}),
    deliver:()=>{if(refuse)throw Error('deliver_rollback');}});
  const c=await createV2BotCapture({enabled:true,db,...out,run,actors:[{accountId:buyer,cohort:'buyer',u18:false},{accountId:seller,cohort:'seller',u18:false}]});
  const order=await services.start(buyer,{kind:'fleet_rental',sellerId:seller,target:{},requestId:'i1g_service'});
  await assert.rejects(services.complete(buyer,{orderId:order.id}),/deliver_rollback/);await c.scan();
  assert.equal(out.rows().filter(r=>['wallet','passive'].includes(r.kind)).length,0);
  refuse=false;at+=1000;
  const replies=await Promise.all(Array.from({length:8},()=>services.complete(buyer,{orderId:order.id})));
  const committed=replies.find(r=>!r.replay);assert.equal(replies.filter(r=>!r.replay).length,1);
  await c.scan();const final=await c.close();assert.equal(final.reconciliation.ok,true);
  assert.equal(final.walletNet,-committed.buyerPays);assert.equal(final.passiveCredits,committed.intoTill);
  const rows=out.rows(),wallet=rows.find(r=>r.kind==='wallet'),credit=rows.find(r=>r.kind==='passive');
  assert.equal(wallet.source,'svc_buy');assert.equal(wallet.service,'fleet_rental');assert.equal(wallet.job,'taxi');
  assert.deepEqual(wallet.costs,[{source:'svc_buy',amount:committed.buyerPays}]);
  assert.equal(credit.source,'service');assert.equal(credit.bucket,'fleet');assert.equal(rows.filter(r=>r.kind==='wallet').length,1);
});
