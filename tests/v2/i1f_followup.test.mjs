import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createI1ClientJobs,prepareI1JobTables} from '../../js/v2/integration/jobs.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createLegacyBridge} from '../../js/v2/solo/migrate.js';
import {soloJobHistory} from '../../js/v2/solo/jobs4.js';
import {createSoloShop4} from '../../js/v2/solo/shop4.js';
import {createSoloSo} from '../../js/v2/solo/so.js';
import {loadSoContent} from '../../js/v2/so_http.js';
import {createFoodCounterAdapter} from '../../js/shared/v2/jobs/food/counter.js';
import {canSellFood} from '../../js/shared/v2/jobs/food/recipes.js';
import {fishScore} from '../../js/shared/v2/cups/rules.js';
import {rollCatches} from '../../js/shared/v2/jobs/service/fish_catch.js';
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';
import {createWeatherSchedule,weatherScheduleOptions} from '../../js/weather.js';
import {V2_CLOCK_EPOCH_MS,GAME_DAY_S} from '../../js/shared/v2/clock.js';
import {loadGameClock} from '../../js/game_time.js';
import {loadTables,seededRandom} from './harness.mjs';
import {solution} from './g4f_fixtures.test.mjs';
import {serviceLog} from './g6f_contract.test.mjs';
import {completeOrdinary} from './g3h_acceptance.test.mjs';

const epoch=Math.ceil(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000*10/24);
const read=async path=>JSON.parse(readFileSync(new URL('../../'+path,import.meta.url)));
async function setup({xp={},position={x:0,z:0},gameInput={},jobOptions={}}={}){
  await loadGameClock('?v2=1');
  let at=epoch,depth=0,confirmCalls=0,soAvailable=true,receiptCrash=false;
  const disk=new Map(),storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)};
  const raw=createLocalSoloStore({storage});
  const store={...raw,set(key,value){
    if(receiptCrash&&key.startsWith('v2.i1.jobs.confirm.')){receiptCrash=false;throw Error('simulated_crash_before_receipt');}
    return raw.set(key,value);
  },tx(fn){depth++;try{return raw.tx(()=>fn(store));}finally{depth--;}}};
  const now=()=>at,tables=loadTables(undefined,['economy','ranks','jobs','shops','foods','recipes','fleet','fleet_running','events','transit_geo','world_v2']);
  tables.running=tables.fleet_running;
  store.set('v2.jobs4.account.solo',{serial:0,tasks:[],xp});
  const wallet=createSoloWallet({store,tables,now}),content={json:read};
  const soContent=await loadSoContent({fetchJson:read}),api=createSoloSo({store,now,catalog:soContent.catalog,isCurrent:()=>soAvailable});
  const actualConfirm=api.confirm;
  const so={content:soContent,state:(await api.state()).data,
    api:{...api,async confirm(...args){
      assert.equal(depth,0,'G16 confirm must run after the outer G2 commit');
      assert.ok(store.get('v2.jobs4.account.solo').tasks.some(t=>t.status==='done'));
      confirmCalls++;return actualConfirm(...args);
    }},async refresh(){so.state=(await api.state()).data;}};
  const game={net:{online:false},pState:{pos:position},tier:0,dayNight:{mode:'pho'},...gameInput};
  const bridge=createLegacyBridge({store,wallet,storage,now});
  const prepared=await prepareI1JobTables(tables,content,soContent);
  const jobs=await createI1ClientJobs(game,{prepared,solo:{store,wallet,bridge,current:()=>true},so,now,rng:seededRandom(73),
    context:()=>({accountCreatedAt:epoch,playedMinutesToday:0}),...jobOptions});
  return {jobs,game,store,wallet,so,api,prepared,now,setTime:n=>at=n,get calls(){return confirmCalls;},soAvailable:value=>soAvailable=value,
    crashBeforeReceipt:()=>receiptCrash=true,
    dispose(){jobs.dispose();api.dispose();}};
}
async function finish(f,id,makeLog=solution,valid=true){
  const offer=(await f.jobs.transport.offers()).jobs.find(o=>o.jobId===id);
  assert.equal(offer.available,true,offer.reason);
  const accepted=await f.jobs.transport.accept({taskId:offer.taskId,reqId:1});
  const events=makeLog(offer.task),body={taskId:offer.taskId,reqId:2,events};
  f.setTime(accepted.acceptedAt+Math.ceil(Math.max(offer.minDurationS*1000,events.at(-1).atMs)));
  const result=await f.jobs.transport.finish(body);assert.equal(result.valid,valid,JSON.stringify(result));
  return {offer,body,result};
}
async function foundAndTasted(f,offer){
  for(const id of offer.task.foodIds){const food=f.prepared.catalog.byFood[id];
    assert.equal((await f.api.confirm(food.soId,{kind:'find',serverConfirmed:true,atMs:epoch-2})).ok,true);
    assert.equal((await f.api.confirm(food.soId,{kind:'taste',serverConfirmed:true,atMs:epoch-1})).ok,true);
  }
  await f.so.refresh();
}

test('I1fBFUFU optional host talent slot rejects offers and accept with work_slot_conflict, null permits accept',async()=>{
  for(const source of ['game','options']){
    let slot={id:'host-active'};
    const reader={talentWorkSlot:()=>slot};
    const f=await setup(source==='game'?{gameInput:reader}:{jobOptions:reader});try{
      const blocked=(await f.jobs.transport.offers()).jobs.find(o=>o.jobId==='hoa_tieu');
      assert.equal(blocked.reason,'work_slot_conflict');
      slot=null;
      const offer=(await f.jobs.transport.offers()).jobs.find(o=>o.jobId==='hoa_tieu');
      slot={id:'host-active'};
      await assert.rejects(f.jobs.transport.accept({taskId:offer.taskId,reqId:1}),{message:'work_slot_conflict'});
      slot=null;
      assert.equal((await f.jobs.transport.accept({taskId:offer.taskId,reqId:1})).accepted,true);
    }finally{f.dispose();}
  }
});

test('I1fBFU solo ship and ordinary work reserve the same G2 active slot in both directions',async()=>{
  for(const shipFirst of [true,false]){
    const f=await setup();try{
      const offer=(await f.jobs.transport.offers()).jobs.find(o=>o.jobId==='hoa_tieu');
      if(!shipFirst){await f.jobs.transport.accept({taskId:offer.taskId,reqId:1});
        assert.throws(()=>f.jobs.ship.create({role:'ra_hieu',reqId:'busy'}),/not_eligible/);continue;}
      let state=f.jobs.ship.create({role:'ra_hieu',reqId:'create'}).state;
      state=f.jobs.ship.start({shiftId:state.shiftId,revision:state.revision,reqId:'start'}).state;
      const active=f.jobs.state().active;assert.equal(active.portShiftId,state.shiftId);
      await assert.rejects(f.jobs.transport.accept({taskId:offer.taskId,reqId:1}),/not_eligible/);
      f.jobs.ship.cancel({shiftId:state.shiftId,revision:state.revision,reqId:'cancel'});
      assert.equal(f.jobs.state().active,null);
      assert.equal((await f.jobs.transport.accept({taskId:offer.taskId,reqId:2})).accepted,true);
    }finally{f.dispose();}
  }
});

test('I1fBFU full food recipe confirms G16 cook once after commit, replay and reload keep its stamp',async()=>{
  const f=await setup({xp:{phu_bep:10500}});try{
    await foundAndTasted(f,(await f.jobs.transport.offers()).jobs.find(o=>o.jobId==='phu_bep'));
    const {offer,body}=await finish(f,'phu_bep'),ids=[...new Set(offer.task.orders.map(o=>o.foodId))];
    const before=(await f.api.state()).data,called=f.calls;assert.equal(called,ids.length);
    for(const id of ids){const food=f.prepared.catalog.byFood[id],entry=before.entries[food.soId];
      assert.equal(entry.state,'confirmed');assert.ok(Number.isSafeInteger(entry.stamps.hoc));
      assert.equal(entry.stamps.tim,epoch-2);assert.equal(entry.stamps.nem,epoch-1);
      assert.equal(canSellFood(f.prepared.catalog,before,id),true);}
    assert.equal((await f.jobs.transport.finish(body)).replay,true);
    assert.equal(f.calls,called);assert.deepEqual((await f.api.state()).data,before);
    const reloaded=createSoloSo({store:f.store,now:f.now,catalog:f.so.content.catalog});
    assert.deepEqual((await reloaded.state()).data,before);reloaded.dispose();
    f.jobs.dispose();
    const jobs=await createI1ClientJobs({...f.game},{prepared:f.prepared,solo:{store:f.store,wallet:f.wallet,current:()=>true},
      so:f.so,now:f.now,rng:seededRandom(73)});
    try{assert.equal((await jobs.transport.finish(body)).replay,true);assert.equal(f.calls,called);}
    finally{jobs.dispose();}
  }finally{f.dispose();}
});

test('I1fBFU seen-only, apprentice prep and invalid food logs do not learn a recipe',async()=>{
  for(const invalid of [false,true]){
    const f=await setup();try{
      const id=f.prepared.catalog.foods.find(x=>x.jobId==='phu_bep').soId;
      assert.equal((await f.api.command({action:'import',ids:[id],requestId:crypto.randomUUID()})).ok,true);
      await f.so.refresh();
      const {result}=await finish(f,'phu_bep',invalid?t=>solution(t).slice(0,1):solution,!invalid);
      assert.equal(result.valid,!invalid);assert.equal(f.calls,0);
      assert.equal((await f.api.state()).data.entries[id].state,'seen_unconfirmed');
    }finally{f.dispose();}
  }
});

test('I1fBFU full recipe after a seen-only import cannot bypass finding and tasting',async()=>{
  const f=await setup({xp:{phu_bep:10500}});try{
    const offer=(await f.jobs.transport.offers()).jobs.find(o=>o.jobId==='phu_bep');
    const ids=offer.task.foodIds.map(id=>f.prepared.catalog.byFood[id].soId);
    assert.equal((await f.api.command({action:'import',ids,requestId:crypto.randomUUID()})).ok,true);
    await f.so.refresh();await finish(f,'phu_bep');assert.equal(f.calls,0);
    const state=(await f.api.state()).data;
    for(const id of offer.task.foodIds){const food=f.prepared.catalog.byFood[id];
      assert.equal(state.entries[food.soId].state,'seen_unconfirmed');assert.equal(state.entries[food.soId].stamps,undefined);
      assert.equal(canSellFood(f.prepared.catalog,state,id),false);}
  }finally{f.dispose();}
});

test('I1fBFU failed post-commit confirmation retries without a second job wage',async()=>{
  const f=await setup({xp:{phu_bep:10500}});try{
    const offer=(await f.jobs.transport.offers()).jobs.find(o=>o.jobId==='phu_bep');
    await foundAndTasted(f,offer);
    await f.jobs.transport.accept({taskId:offer.taskId,reqId:1});
    const body={taskId:offer.taskId,reqId:2,events:solution(offer.task)};
    f.setTime(epoch+Math.ceil(offer.task.durationS*1000));f.soAvailable(false);
    await assert.rejects(f.jobs.transport.finish(body),/unavailable/);
    const balance=f.wallet.balance();assert.equal(f.jobs.state().active,null);
    f.soAvailable(true);
    assert.equal((await f.jobs.transport.finish(body)).replay,true);assert.ok(f.calls>0);
    assert.equal(f.wallet.balance(),balance);
    assert.equal(f.wallet.history(1000).filter(r=>r.kind==='solo_pending').length,1);
  }finally{f.dispose();}
});

test('I1fBFUFU crash after real G16 commit before integration receipt re-confirms once and preserves stamps and max mass',async()=>{
  for(const jobId of ['phu_bep','ngu_dan_song']){
    const f=await setup({xp:{phu_bep:10500},position:{x:-441.9,z:-58.8}});try{
      const offer=(await f.jobs.transport.offers()).jobs.find(o=>o.jobId===jobId);
      assert.equal(offer.available,true,offer.reason);
      if(jobId==='phu_bep')await foundAndTasted(f,offer);
      const accepted=await f.jobs.transport.accept({taskId:offer.taskId,reqId:1});
      const events=(jobId==='phu_bep'?solution:serviceLog)(offer.task),body={taskId:offer.taskId,reqId:2,events};
      f.setTime(accepted.acceptedAt+Math.ceil(Math.max(offer.minDurationS*1000,events.at(-1).atMs)));
      f.crashBeforeReceipt();
      await assert.rejects(f.jobs.transport.finish(body),/simulated_crash_before_receipt/);
      assert.equal(f.calls,1);assert.equal(f.store.get('v2.i1.jobs.confirm.'+offer.taskId),undefined);
      const partial=(await f.api.state()).data,balance=f.wallet.balance();
      const result=f.jobs.state().tasks.find(t=>t.taskId===offer.taskId).result;
      const ids=jobId==='phu_bep'?[...new Set(offer.task.orders.map(o=>f.prepared.catalog.byFood[o.foodId].soId))]:
        [...new Set(rollCatches({task:offer.task,quality:result.quality}).map(c=>c.soId))];
      assert.equal(partial.entries[ids[0]].state,'confirmed');
      if(jobId==='phu_bep')assert.equal(partial.entries[ids[0]].stamps.hoc,f.now());
      else assert.ok(partial.evidence.fishMaxG[ids[0]]>0);
      // Recreate the jobs host over persisted G2/G16 state, losing its in-memory map.
      f.jobs.dispose();f.setTime(f.now()+1000);
      const jobs=await createI1ClientJobs({...f.game},{prepared:f.prepared,solo:{store:f.store,wallet:f.wallet,current:()=>true},
        so:f.so,now:f.now,rng:seededRandom(73)});
      try{
        assert.equal((await jobs.transport.finish(body)).replay,true);
        assert.equal(f.calls,ids.length+1,'one extra confirm at the interrupted entry; all results come from G16');
        const state=(await f.api.state()).data;
        assert.deepEqual(state.entries[ids[0]],partial.entries[ids[0]],'G16 preserves the original stamp');
        if(jobId==='ngu_dan_song'){
          assert.equal(state.evidence.fishMaxG[ids[0]],partial.evidence.fishMaxG[ids[0]]);
          for(const c of rollCatches({task:offer.task,quality:result.quality}))assert.ok(state.evidence.fishMaxG[c.soId]>=c.weightG);
        }
        for(const id of ids)assert.equal(state.entries[id].state,'confirmed');
        assert.equal(f.wallet.balance(),balance);
        assert.equal(f.wallet.history(1000).filter(r=>r.kind==='solo_pending').length,1);
        await jobs.transport.finish(body);assert.equal(f.calls,ids.length+1);
        assert.deepEqual((await f.api.state()).data,state);
      }finally{jobs.dispose();}
    }finally{f.dispose();}
  }
});

test('I1fBFUFU concurrent finish for one task shares one real G16 confirm sequence',async()=>{
  const f=await setup({xp:{phu_bep:10500}});try{
    const offer=(await f.jobs.transport.offers()).jobs.find(o=>o.jobId==='phu_bep');
    await foundAndTasted(f,offer);
    const accepted=await f.jobs.transport.accept({taskId:offer.taskId,reqId:1});
    const body={taskId:offer.taskId,reqId:2,events:solution(offer.task)};
    f.setTime(accepted.acceptedAt+Math.ceil(offer.task.durationS*1000));
    const results=await Promise.all([f.jobs.transport.finish(body),f.jobs.transport.finish(body)]);
    assert.equal(results[0].valid,true);assert.equal(results[1].replay,true);
    assert.equal(results[0].money,results[1].money);
    const ids=[...new Set(offer.task.orders.map(o=>f.prepared.catalog.byFood[o.foodId].soId))];
    assert.equal(f.calls,ids.length,'confirming coalesces both pending finishes');
    const state=(await f.api.state()).data;
    for(const id of ids){assert.equal(state.entries[id].state,'confirmed');assert.equal(state.entries[id].stamps.hoc,f.now());}
    assert.equal(f.wallet.history(1000).filter(r=>r.kind==='solo_pending').length,1);
  }finally{f.dispose();}
});

test('I1fBFUFU real G16 confirm failure retries without a second wage',async()=>{
  const f=await setup({position:{x:-441.9,z:-58.8}});try{
    const offer=(await f.jobs.transport.offers()).jobs.find(o=>o.jobId==='ngu_dan_song');
    const accepted=await f.jobs.transport.accept({taskId:offer.taskId,reqId:1});
    const events=serviceLog(offer.task),body={taskId:offer.taskId,reqId:2,events};
    f.setTime(accepted.acceptedAt+Math.ceil(Math.max(offer.minDurationS*1000,events.at(-1).atMs)));
    f.soAvailable(false);
    await assert.rejects(f.jobs.transport.finish(body),/unavailable/);
    assert.equal(f.calls,1,'real G16 confirm returned unavailable');
    const balance=f.wallet.balance(),receipts=f.wallet.history(1000);
    f.soAvailable(true);
    assert.equal((await f.jobs.transport.finish(body)).replay,true);assert.ok(f.calls>1);
    assert.equal(f.wallet.balance(),balance);assert.deepEqual(f.wallet.history(1000),receipts);
    assert.equal(receipts.filter(r=>r.kind==='solo_pending').length,1);
  }finally{f.dispose();}
});

test('I1fBFU fish uses the same schedule wind, actual G6 catch and G16 evidence; replay preserves mass',async()=>{
  const f=await setup({position:{x:-441.9,z:-58.8}});try{
    const {offer,body,result}=await finish(f,'ngu_dan_song',serviceLog);
    const sampled=createWeatherSchedule(weatherScheduleOptions(false,'pho')).sample(epoch);
    assert.equal(offer.task.offer.weather.wind,sampled.wind);
    assert.equal(offer.task.offer.weather.state,jobWeather(sampled).kind);
    const catches=rollCatches({task:offer.task,quality:result.quality}),state=(await f.api.state()).data;
    for(const c of catches){assert.equal(state.entries[c.soId].state,'confirmed');assert.ok(state.evidence.fishMaxG[c.soId]>=c.weightG);}
    const calls=f.calls;await f.jobs.transport.finish(body);assert.equal(f.calls,calls);
    assert.deepEqual((await f.api.state()).data,state);
    const input=catches.map(c=>({id:body.taskId+':'+c.idx,massG:c.weightG,atMs:f.now(),valid:true}));
    const score=fishScore(input,{fromMs:epoch,toMs:f.now()+1,sinceMs:epoch,count:10});
    assert.equal(score.score,catches.reduce((n,c)=>n+c.weightG,0),'real G17 rule accepts the committed catch masses');
  }finally{f.dispose();}
});

test('I1fBFU job then real G4 counter and counter then job share one daily soft-cap threshold',async()=>{
  const run=async(jobFirst,fill=0)=>{
    const f=await setup();try{
      const {tables,catalog}=f.prepared,plugins=f.jobs.plugins.filter(p=>p.group==='food');
      const counter=createFoodCounterAdapter({tables,catalog,plugins});
      const food=catalog.byFood.tra_da;
      // Real G16 trusted legacy import is setup for an already learned menu.
      await f.api.importLocal({ids:[food.soId],entries:{[food.soId]:{id:food.soId,page:'am_thuc',state:'confirmed',seenAt:1,confirmedAt:3,stamps:{tim:1,nem:2,hoc:3}}}},crypto.randomUUID());
      await f.so.refresh();
      const lotId=tables.shops.lots.find(l=>l.kind==='stall').id;
      const shop=createSoloShop4({store:f.store,wallet:f.wallet,tables,now:f.now,adapter:counter,soState:()=>f.so.state,
        position:()=>({at:f.now(),room:'shop4:'+lotId})});
      f.wallet.credit('counter-funding',1500000,'fixture');
      const command=(kind,args={})=>shop.command({kind,requestId:crypto.randomUUID(),...args});
      for(const [kind,args]of [['claim',{lotId,hold:'rent'}],['menu',{lotId,shopType:'tra_da',price:3000}],['restock',{lotId,quantity:100}],['open',{lotId}]]){
        const r=command(kind,args);assert.equal(r.ok,true,JSON.stringify(r));}
      const cap=f.jobs.state().dailyCap;
      for(let left=fill,i=0;left>0;i++){
        const amount=Math.min(1500000,left);assert.equal(f.wallet.credit('prior-talent-work-'+i,amount,'talent_role_wage').ok,true);left-=amount;
      }
      const job=async()=>{
        const offer=(await f.jobs.transport.offers()).jobs.find(o=>o.jobId==='hoa_tieu');
        return (await completeOrdinary({service:{accept:f.jobs.solo.accept,finish:f.jobs.solo.finish},account:'solo',ctx:f.jobs.context(),offer,
          setTime:f.setTime,epoch:f.now(),tables})).result.money;
      };
      const serve=async()=>{
        const start=command('counter_start',{lotId});assert.equal(start.ok,true,JSON.stringify(start));
        const begin=f.now(),duration=start.task.durationS*1000;
        for(let ms=30000;ms<duration;ms+=30000){f.setTime(begin+ms);assert.equal(command('counter_heartbeat',{shiftId:start.shiftId}).ok,true);}
        f.setTime(begin+duration);assert.equal(command('counter_heartbeat',{shiftId:start.shiftId}).ok,true);
        const submit={kind:'counter_submit',requestId:crypto.randomUUID(),shiftId:start.shiftId,events:solution(start.task)};
        const result=shop.command(submit);assert.equal(result.ok,true,JSON.stringify(result));
        assert.deepEqual(shop.command(submit),result);return result.pay;
      };
      const pay=[],threshold=[];for(const work of jobFirst?[job,serve,job]:[serve,job,serve]){
        pay.push(await work());threshold.push(f.jobs.state().earnedToday);
      }
      const earned=soloJobHistory({store:f.store,wallet:f.wallet,at:f.now()}).earnedToday;
      assert.equal(earned,fill+pay.reduce((n,p)=>n+p,0));assert.equal(f.jobs.state().earnedToday,earned);
      const receipts=f.wallet.history(1000);
      const wages=receipts.filter(r=>['solo_pending','shop4_counter','talent_role_wage'].includes(r.kind));
      assert.equal(earned,wages.reduce((n,r)=>n+r.amount,0),'shared ledger total equals the actual wage receipts');
      assert.equal(f.wallet.balance(),tables.economy.startMoney+receipts.reduce((n,r)=>n+(r.direction==='credit'?r.amount:-r.amount),0));
      return {pay,cap,threshold};
    }finally{f.dispose();}
  };
  for(const order of [true,false]){
    const plain=await run(order),capped=await run(order,plain.cap-plain.pay[0]);
    assert.equal(plain.cap,capped.cap);
    assert.equal(capped.pay[0],plain.pay[0]);assert.equal(capped.threshold[0],capped.cap);
    assert.ok(Math.abs(capped.pay[1]-plain.pay[1]*.5)<=1,'one G0 soft-cap factor at exactly dailyCap: '+JSON.stringify({order,plain,capped}));
    assert.ok(Math.abs(capped.pay[2]-plain.pay[2]*.5)<=1,'third wage still has one x0.5 factor, never x0.25: '+JSON.stringify({order,plain,capped}));
  }
});

test('I1fBFU tour settlement reads G20 counter wages through the same daily history',async()=>{
  const play=async capped=>{
    const f=await setup();try{
      if(capped){const cap=f.jobs.state().dailyCap;assert.equal(f.wallet.credit('prior-counter',cap,'shop4_counter').ok,true);}
      let state=f.jobs.tour.create({role:'huong_dan',reqId:'tour-create'}).state;
      state=f.jobs.tour.start({shiftId:state.shiftId,revision:state.revision,reqId:'tour-start'}).state;
      const events=serviceLog(state.task);f.setTime(epoch+Math.ceil(events.at(-1).atMs));
      const body={shiftId:state.shiftId,revision:state.revision,reqId:'tour-submit',taskId:state.taskId,events};
      const done=f.jobs.tour.submit(body).state;assert.equal(done.result.valid,true,JSON.stringify(done));
      const balance=f.wallet.balance();assert.equal(f.jobs.tour.submit(body).replay,true);assert.equal(f.wallet.balance(),balance);
      return done.result;
    }finally{f.dispose();}
  };
  const plain=await play(false),capped=await play(true);
  assert.ok(Math.abs(capped.money-plain.money*.5)<=1);assert.equal(capped.jobXp,plain.jobXp);
});
