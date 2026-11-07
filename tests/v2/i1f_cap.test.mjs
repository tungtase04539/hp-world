import test from 'node:test';
import assert from 'node:assert/strict';
import {loadTables,seededRandom} from './harness.mjs';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createLegacyBridge} from '../../js/v2/solo/migrate.js';
import {createSoloJobs4} from '../../js/v2/solo/jobs4.js';
import {jobEarnedToday,JOB_DAILY_CAP_SOURCES} from '../../js/shared/v2/shop_sim.js';
import {V2_CLOCK_EPOCH_MS,GAME_DAY_S} from '../../js/shared/v2/clock.js';
import {portPlugins,portJobContext} from '../../js/shared/v2/jobs/port/index.js';
import {completeOrdinary} from './g3h_acceptance.test.mjs';

const tables=loadTables();
const epoch=Math.ceil(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3);
test('I1f shared wage history includes all five sources and quest, excludes bridge and passive receipts',()=>{
  const store=createLocalSoloStore({storage:null}),now=()=>epoch;
  const wallet=createSoloWallet({store,tables,now});
  for(const kind of JOB_DAILY_CAP_SOURCES)assert.equal(wallet.credit(kind,1000,kind).ok,true);
  wallet.credit('quest:solo:v2vp.test',700,'quest');
  wallet.credit('quest:solo:legacy',900,'quest');
  wallet.credit('passive',5000,'till_collect');
  const jobs=createSoloJobs4({store,wallet,tables,now,rng:seededRandom(1)});
  assert.equal(jobs.state().earnedToday,5700);
  assert.equal(jobEarnedToday(wallet.history(1000).map(r=>({account_id:'solo',source:r.kind,
    idempotency_key:r.key,amount:r.direction==='credit'?r.amount:-r.amount,created_at:r.at})),'solo',epoch),5700);
});

test('I1f completed task wages count once before and after G20 bridge retry and reload',()=>{
  const store=createLocalSoloStore({storage:null}),now=()=>epoch;
  const wallet=createSoloWallet({store,tables,now});
  const storage={getItem:()=>null,setItem(){},removeItem(){}};
  store.set('v2.jobs4.account.solo',{serial:1,xp:{},tasks:[{taskId:'fixture',jobId:'boc_xep',status:'done',
    finishedAt:epoch,result:{money:2400,verifiedMinutes:4}}]});
  store.set('v2.jobs4.pendingWallet',2400);
  wallet.credit('counter:1',1100,'shop4_counter');
  const make=()=>createSoloJobs4({store,wallet,tables,now,rng:seededRandom(1)});
  assert.equal(make().state().earnedToday,3500);
  const bridge=createLegacyBridge({store,wallet,storage,now});
  assert.equal(bridge.sync().ok,true);
  assert.equal(bridge.sync().ok,true);
  assert.equal(store.get('v2.jobs4.pendingWallet'),0);
  assert.equal(make().state().earnedToday,3500);
  assert.equal(wallet.history(1000).filter(r=>r.kind==='solo_pending').length,1);
});

test('I1f honest job settlement uses counter and talent wages; rolled-back G20 collection retries exactly once',async()=>{
  const complete=async capped=>{
    let at=epoch;const now=()=>at,store=createLocalSoloStore({storage:null}),wallet=createSoloWallet({store,tables,now});
    const service=createSoloJobs4({store,wallet,tables,plugins:portPlugins,now,rng:seededRandom(123)});
    const ctx=portJobContext(tables,{canPlay:true,age:'18+',accountCreatedAt:epoch,playedMinutesToday:0});
    const cap=service.state('solo',ctx).dailyCap;
    if(capped){
      assert.equal(wallet.credit('counter',cap-1000,'shop4_counter').ok,true);
      assert.equal(wallet.credit('talent',1000,'talent_role_wage').ok,true);
      assert.equal(service.state('solo',ctx).earnedToday,cap);
    }
    const offer=service.offers('solo',ctx).find(row=>row.jobId==='hoa_tieu');
    const {result}=await completeOrdinary({service,account:'solo',ctx,offer,setTime:n=>at=n,epoch,tables});
    const bridge=createLegacyBridge({store,wallet,now,storage:{getItem:()=>null,setItem(){},removeItem(){}}});
    const before=wallet.balance(),earned=(capped?cap:0)+result.money;
    assert.equal(service.state('solo',ctx).earnedToday,earned);
    assert.throws(()=>store.tx(()=>{assert.equal(bridge.sync().ok,true);throw Error('collection_rollback');}),/collection_rollback/);
    assert.equal(wallet.balance(),before);assert.equal(store.get('v2.jobs4.pendingWallet'),result.money);
    assert.equal(service.state('solo',ctx).earnedToday,earned);
    assert.equal(bridge.sync().ok,true);assert.equal(bridge.sync().ok,true);
    assert.equal(wallet.balance(),before+result.money);assert.equal(store.get('v2.jobs4.pendingWallet'),0);
    assert.equal(wallet.history(1000).filter(r=>r.kind==='solo_pending').length,1);
    assert.equal(service.state('solo',ctx).earnedToday,earned);
    return result;
  };
  const regular=await complete(false),capped=await complete(true);
  assert.equal(capped.jobXp,regular.jobXp);assert.equal(capped.quality,regular.quality);
  assert.ok(capped.money<regular.money);
  assert.ok(Math.abs(capped.money-regular.money*tables.economy.softCapFactor)<=1,'one soft-cap application');
});
