import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoloJobs4} from '../../js/v2/solo/jobs4.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createLegacyBridge} from '../../js/v2/solo/migrate.js';
import {jobEarnedToday,JOB_DAILY_CAP_SOURCES} from '../../js/shared/v2/shop_sim.js';
import {createJobHost,settle} from '../../js/shared/v2/jobs/host.js';
import {realMsUntilGameHour} from '../../js/shared/v2/clock.js';
import {loadTables,seededRandom} from './harness.mjs';
import {dummyPlugin,goodEvents} from './fixtures/dummy_plugin.mjs';

const tables=loadTables();
function fixture(){
  let at=Date.parse('2026-11-07T00:00:00Z');at=Math.ceil(at+realMsUntilGameHour(at,8));
  const disk=new Map(),storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)};
  const store=createLocalSoloStore({storage}),now=()=>at,wallet=createSoloWallet({store,tables,now});
  const bridge=createLegacyBridge({storage,store,wallet,now});
  const ctx={canPlay:true,age:'18+',accountCreatedAt:at-96*3600000,playedMinutesToday:0};
  const jobs=createSoloJobs4({store,wallet,tables,plugins:[dummyPlugin],now,rng:seededRandom(13)});
  const rows=()=>wallet.history(1000000).map(r=>({account_id:'solo',source:r.kind,amount:r.direction==='credit'?r.amount:-r.amount,idempotency_key:r.key,created_at:r.at}));
  function finish(){
    const offer=jobs.offers('solo',ctx).find(o=>o.jobId===dummyPlugin.id);
    jobs.accept('solo',{taskId:offer.taskId,reqId:1},ctx);at+=240000;
    const body={taskId:offer.taskId,reqId:2,events:goodEvents(offer.task)};
    return {offer,body,result:jobs.finish('solo',body,ctx)};
  }
  return {store,wallet,bridge,jobs,ctx,rows,finish,now,setAt:n=>at=n};
}

test('I1f shared cap reads all five G20 wage sources and the exact quest namespace once',()=>{
  const f=fixture();
  assert.deepEqual(JOB_DAILY_CAP_SOURCES,['job_wage','job4_wage','shop4_counter','svc_wage','talent_role_wage']);
  for(const [i,source] of JOB_DAILY_CAP_SOURCES.entries())assert.equal(f.wallet.credit('fixture:'+source,1000+i,source).ok,true);
  for(const [key,kind]of [['quest:solo:v2vp.fixture','quest'],['quest:other:v2vp.fixture','quest'],['quest:solo:other','quest'],['passive','shop4_passive']])
    assert.equal(f.wallet.credit(key,2000,kind).ok,true);
  assert.equal(f.jobs.state('solo',f.ctx).earnedToday,jobEarnedToday(f.rows(),'solo',f.now()));
  assert.equal(f.jobs.state('solo',f.ctx).earnedToday,7010);
});

test('I1f counter and talent wages reduce the next actual G2 settlement without counting talent twice',()=>{
  const f=fixture();
  f.wallet.credit('counter',400000,'shop4_counter');f.wallet.credit('talent',30000,'talent_role_wage');
  const before=jobEarnedToday(f.rows(),'solo',f.now()),{offer,result}=f.finish();
  const evaluation=createJobHost({tables,plugins:[dummyPlugin]}).evaluate({jobId:offer.jobId,task:offer.task,events:goodEvents(offer.task),elapsedS:240});
  const expected=settle(tables,{evaluation,rank:offer.rank,jobId:offer.jobId,modifiers:offer.modifiers,earnedToday:before,accountAgeMs:f.now()-f.ctx.accountCreatedAt});
  assert.equal(result.valid,true);assert.equal(result.money,expected.money);
  assert.equal(f.jobs.state('solo',f.ctx).earnedToday,before+result.money);
});

test('I1f pending and bridge retries preserve one wage in cap history, including a direct canonical receipt',()=>{
  const f=fixture(),{offer,body,result}=f.finish();
  const earned=()=>f.jobs.state('solo',f.ctx).earnedToday;
  assert.equal(earned(),result.money);assert.equal(f.store.get('v2.jobs4.pendingWallet'),result.money);
  const balance=f.wallet.balance();assert.equal(f.bridge.sync().ok,true);assert.equal(f.wallet.balance(),balance+result.money);
  for(let i=0;i<4;i++)assert.equal(f.bridge.sync().ok,true);
  assert.equal(f.store.get('v2.jobs4.pendingWallet'),0);assert.equal(earned(),result.money);
  assert.equal(f.jobs.finish('solo',body,f.ctx).replay,true);assert.equal(earned(),result.money);
  // Old standalone consumers can have a canonical task credit. Its task row
  // and the receipt describe one earning, even though the bridge is separate.
  assert.equal(f.wallet.credit('job4:'+offer.taskId,result.money,'job4_wage').ok,true);
  assert.equal(earned(),result.money);
  f.setAt(f.now()+86400000);assert.equal(earned(),0);
});

test('I1f a failed G20 persistence write rolls pending settlement back and a later bridge retry pays once',()=>{
  const f=fixture(),{result}=f.finish(),balance=f.wallet.balance();
  const set=f.store.set;let refusal=true;
  // This is an I/O refusal at the transaction boundary, not a replacement wallet.
  const failingStore={...f.store,set(k,v){if(k==='v2.jobs4.pendingWallet'&&v===0&&refusal)throw Error('disk_refused');return set(k,v);}};
  const bridge=createLegacyBridge({storage:{getItem:()=>null,setItem(){}},store:failingStore,wallet:f.wallet,now:f.now});
  assert.equal(bridge.sync().ok,false);assert.equal(f.wallet.balance(),balance);
  assert.equal(f.store.get('v2.jobs4.pendingWallet'),result.money);refusal=false;
  assert.equal(bridge.sync().ok,true);assert.equal(bridge.sync().ok,true);
  assert.equal(f.wallet.balance(),balance+result.money);
  assert.equal(f.jobs.state('solo',f.ctx).earnedToday,result.money);
});
