import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createI1ClientJobs} from '../../js/v2/integration/jobs.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createV2Registry} from '../../js/v2/registry.js';
import {loadTables,seededRandom} from './harness.mjs';
import {V2_CLOCK_EPOCH_MS,GAME_DAY_S} from '../../js/shared/v2/clock.js';
import {createWeatherSchedule,weatherScheduleOptions} from '../../js/weather.js';
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';
import {loadGameClock} from '../../js/game_time.js';
import {createI1Content} from '../../js/v2/integration/ports.js';
import {loadSoContent} from '../../js/v2/so_http.js';
import {createSoloSo} from '../../js/v2/solo/so.js';
import {TOUR_ENTRIES} from '../../js/shared/v2/jobs/service/design.js';

export async function fixture(options={}){
  let at=Math.ceil(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3);
  const now=()=>at,tables=loadTables(undefined,['economy','ranks','jobs','shops','foods','recipes','fleet','fleet_running','events','transit_geo','world_v2']);
  tables.running=tables.fleet_running;
  Object.assign(tables,options.tables??{});
  const store=createLocalSoloStore({storage:null}),wallet=createSoloWallet({store,tables,now}),registry=createV2Registry();
  const game={net:{online:false},v2:{buildFlag:true},pState:{pos:{x:0,z:0}},tier:0,dayNight:{mode:'pho'}};
  const counts=new Map(),content={json:async path=>{counts.set(path,(counts.get(path)??0)+1);return JSON.parse(readFileSync(new URL('../../'+path,import.meta.url)));}};
  const args={tables,content,solo:{store,wallet,current:()=>true},now,rng:seededRandom(71),registry,...options,tables};
  const jobs=await createI1ClientJobs(game,args);
  return {jobs,game,args,store,wallet,counts,now,at:value=>at=value};
}

test('I1f installs one union engine over the exact shared G20 store and wallet',async()=>{
  const f=await fixture();
  assert.equal(await createI1ClientJobs(f.game,f.args),f.jobs);
  assert.equal(f.jobs.store,f.store);assert.equal(f.jobs.wallet,f.wallet);
  assert.equal(f.jobs.plugins.length,20);assert.equal(new Set(f.jobs.plugins.map(p=>p.id)).size,20);
  assert.ok([...f.counts.values()].every(n=>n===1));
  const rows=f.jobs.solo.offers(),a=rows.find(r=>r.jobId==='boc_xep'),b=rows.find(r=>r.jobId==='nghe_si');
  assert.equal(a.available,true,a.reason);assert.equal(b.available,true,b.reason);
  f.jobs.solo.accept('solo',{taskId:a.taskId,reqId:1});
  assert.throws(()=>f.jobs.solo.accept('solo',{taskId:b.taskId,reqId:2}),/not_eligible/);
  assert.throws(()=>f.jobs.tour.create({role:'huong_dan',reqId:'mixed-1'}),/not_eligible/);
  assert.equal(f.jobs.state().active.taskId,a.taskId);
  f.jobs.dispose();assert.throws(()=>f.jobs.solo.offers(),/session_unavailable/);
});

test('I1f weather follows solo display schedule, ignores debug/visual state',async()=>{
  await loadGameClock('?v2=1');
  const f=await fixture();
  f.game.weather={current:{state:'thunderstorm',precipitation:1,wind:999}};
  for(const mode of ['fast','vietnam','pho']){
    f.game.dayNight.mode=mode;
    const schedule=createWeatherSchedule(weatherScheduleOptions(false,mode));
    for(const delta of [0,60000,3600000]){
      f.at(f.now()+delta);assert.deepEqual(f.jobs.context().weather,jobWeather(schedule.sample(f.now())));
    }
  }
  f.jobs.dispose();
});

test('I1f synchronous policies precede real taxi lease; refusal rolls back and replay is free',async()=>{
  const {fixture:road}=await import('./helpers/g5g_fixture.mjs');const tr=road();let deny=true;
  const f=await fixture({tables:{jobs_transport:tr.table},transportGeometry:tr.ports,observeTransport:()=>tr.ctx.initialObservation,
    policies:{taxi:{offerContext:()=>({weather:{kind:'thunderstorm',rain:true,key:'rain'},vehicle:{kind:'car',owned:true}}),
      accept(q){q.set('i1f.policy.transaction','written');if(deny)throw Object.assign(Error('work_slot_busy'),{status:409});}}}});
  f.wallet.credit('taxi-fixture',100000,'fixture');
  const offer=f.jobs.solo.offers().find(row=>row.jobId==='taxi');assert.equal(offer.available,true,JSON.stringify(offer));
  assert.equal(offer.task.weather.rain,f.jobs.context().weather.rain,'producer weather overrides the extra policy');
  const body={taskId:offer.taskId,reqId:42},balance=f.wallet.balance();
  assert.throws(()=>f.jobs.solo.accept('solo',body),/work_slot_busy/);
  assert.equal(f.store.get('i1f.policy.transaction'),undefined);assert.equal(f.wallet.balance(),balance);
  deny=false;const first=f.jobs.solo.accept('solo',body),replay=f.jobs.solo.accept('solo',body);
  assert.deepEqual(replay,first);assert.equal(f.wallet.balance(),balance-f.args.tables.fleet.taxiApprenticeRental);
  assert.equal(f.wallet.history(1000).filter(r=>r.kind==='job4_rental').length,1);
  f.jobs.dispose();
});

test('I1f refuses asynchronous policies and station events without the matching live G23 action',async()=>{
  const f=await fixture({policies:{nghe_si:{accept:()=>Promise.resolve()}},station:()=>({place:'nha_hat_lobby',cell:'nhahat_sanh'}),
    stationActions:()=>[{id:'ticket'}]});
  const offer=f.jobs.solo.offers().find(row=>row.jobId==='nghe_si');
  assert.throws(()=>f.jobs.solo.accept('solo',{taskId:offer.taskId,reqId:1}),/policy_async/);
  assert.equal(f.jobs.state().active,null);
  assert.equal(await f.jobs.station({place:'nha_hat_lobby',station:'chup_anh'}),false);
  assert.equal(await f.jobs.station({place:'cho_sat_hall',station:'ban_hang_cho',slotId:'cs-1A-01'}),false);
  f.jobs.dispose();
});

test('I1f failed runner start releases the view lock and never records a second active engine',async()=>{
  let hobby=true;const f=await fixture({hobbyActive:()=>hobby});
  const offer=f.jobs.solo.offers().find(row=>row.jobId==='nghe_si'),first=f.jobs.runner(offer.jobId);
  await assert.rejects(first.start(offer),/hobby_active/);hobby=false;
  const next=f.jobs.runner(offer.jobId);assert.notEqual(next,first);assert.equal(f.jobs.state().active,null);
  next.dispose();f.jobs.dispose();
});

test('I1f missing transport scene refuses before acceptance or rental charge',async()=>{
  const {fixture:road}=await import('./helpers/g5g_fixture.mjs');const tr=road();
  const f=await fixture({tables:{jobs_transport:tr.table},transportGeometry:tr.ports,observeTransport:()=>tr.ctx.initialObservation});
  f.wallet.credit('taxi-fixture',100000,'fixture');
  const offer=f.jobs.solo.offers().find(row=>row.jobId==='taxi'),balance=f.wallet.balance();
  assert.equal(offer.available,true);
  const runner=f.jobs.runner('taxi');await assert.rejects(runner.start(offer),/transport_scene_port_required/);
  assert.equal(f.jobs.state().active,null);assert.equal(f.wallet.balance(),balance);
  assert.equal(f.wallet.history(1000).filter(r=>r.kind==='job4_rental').length,0);
  f.jobs.dispose();
});

test('I1f guide reads canonical G16 prose once and unlocks confirmed cards only',async()=>{
  const counts=new Map(),content=createI1Content({fetch:async url=>{
    const key=String(url);counts.set(key,(counts.get(key)??0)+1);return new Response(readFileSync(new URL(url)));
  }});
  const soContent=await loadSoContent({fetchJson:content.json});
  const tables=loadTables(undefined,['economy','ranks','jobs','shops','foods','recipes','fleet','fleet_running','events','transit_geo','world_v2']);
  tables.running=tables.fleet_running;
  const data=new Map(),storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
  const store=createLocalSoloStore({storage}),now=()=>Math.ceil(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3);
  const wallet=createSoloWallet({store,tables,now}),backend=createSoloSo({store,now,catalog:soContent.catalog});
  const [confirmed,seen]=TOUR_ENTRIES.filter(row=>row.id.startsWith('so.stories.')&&soContent.catalog.byId[row.id]?.contentRef);
  assert.ok(confirmed&&seen);
  assert.equal((await backend.command({action:'import',ids:[seen.id],requestId:'00000000-0000-4000-8000-000000000051'})).ok,true);
  assert.equal((await backend.confirm(confirmed.id,{kind:'story',serverConfirmed:true,atMs:now()})).ok,true);
  const so={content:soContent,state:(await backend.state()).data};
  assert.equal(so.state.entries[seen.id].state,'seen_unconfirmed');
  assert.equal(so.state.entries[confirmed.id].state,'confirmed');
  const game={net:{online:false},pState:{pos:{x:0,z:0}},tier:0,dayNight:{mode:'pho'}};
  const jobs=await createI1ClientJobs(game,{tables,content,so,solo:{store,wallet,current:()=>true},now,rng:seededRandom(71)});
  try{
    assert.equal(jobs.store,backend.store);
    const authored=await soContent.authored(soContent.catalog.byId[confirmed.id]);
    assert.ok(authored);assert.deepEqual(jobs.context().prose.get(confirmed.id),authored);
    const fish=soContent.catalog.rows.filter(row=>row.page==='ca');
    assert.equal(fish.length,16);
    for(const row of fish)assert.deepEqual(jobs.context().prose.get(row.id),await soContent.authored(row));
    const offer=jobs.solo.offers().find(row=>row.jobId==='huong_dan');assert.equal(offer.available,true,offer.reason);
    const ids=offer.task.stops.flatMap(stop=>stop.story?.cards??[]).map(row=>row.id);
    assert.ok(ids.includes(confirmed.id));assert.equal(ids.includes(seen.id),false);
    assert.ok([...counts.values()].every(n=>n===1),'shared I1c content loader caches authored books');
  }finally{jobs.dispose();backend.dispose();}
});


test('I1f station rechecks runner ownership after the asynchronous offer lookup',async()=>{
  const f=await fixture({station:()=>({place:'nha_hat_lobby',cell:'nhahat_khan_phong'}),
    stationActions:()=>[{id:'mark1'}]});
  try{
    const pending=f.jobs.station({station:'nghe_si',place:'nha_hat_stage',markId:'mark1'});
    const competing=f.jobs.runner('hoa_tieu');
    assert.equal(await pending,false,'an intervening runner must keep its mount root');
    assert.equal(f.jobs.state().active,null);
    competing.dispose();
  }finally{f.jobs.dispose();}
});


test('I1f missing canonical photo capture ports refuse before reserving a task',async()=>{
  const f=await fixture();
  try{
    const offer=f.jobs.solo.offers().find(row=>row.jobId==='chup_anh');
    assert.equal(offer.available,true,offer.reason);
    const runner=f.jobs.runner('chup_anh');
    await assert.rejects(runner.start(offer),/service_capture_port_required/);
    assert.equal(f.jobs.state().active,null);
    const next=f.jobs.runner('nghe_si');next.dispose();
  }finally{f.jobs.dispose();}
});
