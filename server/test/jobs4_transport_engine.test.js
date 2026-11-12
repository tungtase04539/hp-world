import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {createTransportServer,register as registerTransport} from '../src/game/jobs4/transport.js';
import {register as registerJobs4} from '../src/api/jobs4.js';
import {ledger} from '../src/game/quest3_store.js';
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';
import {createSoloTransportJobs4} from '../../js/v2/solo/transport.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {fixture,tables,fleetTables,recording} from '../../tests/v2/helpers/g5g_fixture.mjs';
const start=Math.ceil(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3);
let db;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});
after(async()=>db?.close());
async function setup({balance=100000,weatherOf,onWeatherFallback,policyChange}={}) {
  let at=start;const f=fixture(),account=(await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(start-96*3600000)])).id;
  await db.tx(q=>ledger(q,account,'seed:'+account,'fixture',balance));
  const ctx={...f.ctx,canPlay:true,age:'18+',accountCreatedAt:start-96*3600000,playedMinutesToday:0,jobIdleMs:0};
  const options={tables,fleetTables,transportTable:f.table,...f.ports,weatherOf,onWeatherFallback};
  const bundle=createTransportServer(options),policies=policyChange?.(bundle.policies)??bundle.policies;
  const sessions=new Map([[account,{entity:{x:0,z:0},channel:1}]]);
  const engineOptions={db,tables,plugins:bundle.plugins,policies,now:()=>at,
    authority:{context:()=>ctx,sessionOf:id=>sessions.get(id),deviceIdOf:id=>id},playtime:{usedTodayS:()=>0}};
  const jobs=createJobs4(engineOptions);
  const routes=new Map(),services=new Map([['quest3Authority',{context:()=>ctx}],['auth',{verifyAccess:async()=>({sub:account})}],['social',{sessionOf:id=>sessions.get(id)}],['playtime',{usedTodayS:()=>0}]]);
  const app={db,nowMs:()=>at,has:n=>services.has(n),get:n=>services.get(n),provide:(n,v)=>services.set(n,v),
    http:{get:(p,h)=>routes.set(p,h),post:(p,h)=>routes.set(p,h)}};
  const call=(p,json)=>routes.get(p)({headers:{authorization:'Bearer fixture'},json});
  const offer=async id=>(await jobs.offers(account,ctx)).find(o=>o.jobId===id);
  const party=async(id='taxi')=>{
    const partyId=(await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id',[account])).id;
    await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[account,partyId]);
    return jobs.group.create(account,{jobId:id,role:'tai_xe',reqId:1},ctx);
  };
  return {f,account,ctx,options,bundle,engineOptions,jobs,offer,app,call,routes,party,sessions,at:n=>at=n,now:()=>at};
}
const balanceOf=async id=>(await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id])).balance;
const rents=async id=>(await db.query("SELECT * FROM wallet_ledger WHERE account_id=$1 AND source='job4_rental'",[id])).rows;
for(const [name,sampler,reason] of [['unbound',undefined,'unbound'],['throws',()=>{throw Error('offline');},'error'],['invalid',()=>({rain:true}),'invalid']])
 test(`G5gcFU A5 server ${name}: available dry offer and fallback`,async()=>{
  const reasons=[],f=await setup({weatherOf:sampler,onWeatherFallback:r=>reasons.push(r)}),o=await f.offer('taxi');
  assert.equal(o.available,true,JSON.stringify(o));assert.equal(o.task.weather.rain,false);assert.ok(reasons.includes(reason));
 });
test('G5gcFU A5(ii) REAL HTTP registry uses quest3Authority and same W sampler for physics/pay',async()=>{
  const W=jobWeather({kind:'showers'}),f=await setup({weatherOf:()=>W});f.ctx.weather=W;
  await registerJobs4(f.app,{enabled:true,tables,...f.bundle});
  const response=await f.call('/v1/jobs4');
  for(const id of ['xe_om','giao_hang','taxi','xe_tai']) {
    const o=response.jobs.find(o=>o.jobId===id);assert.equal(o.available,true,JSON.stringify(o));
    assert.equal(o.task.weather.rain,true);assert.ok(o.modifiers.includes(tables.jobs.rows.find(r=>r.id===id).weatherModifiers.rain));
  }
  const output=await db.tx(q=>f.bundle.policies.taxi.offerContext(q,{account:f.account,jobId:'taxi',rank:'hoc_viec',at:start,ctx:f.ctx}));
  assert.deepEqual(output.weather,W);assert.ok(Buffer.byteLength(JSON.stringify(output))<=8192);
});
test('G5gcFU G2 ordinary HTTP accept charges 30000 once, concurrent replay and exclusive 60-minute lease',async()=>{
  const f=await setup();await registerJobs4(f.app,{enabled:true,tables,...f.bundle});
  assert.throws(()=>createJobs4({...f.engineOptions,policies:{}}),/jobs4_policy_missing/);
  const o=await f.offer('taxi'),body={taskId:o.taskId,reqId:1};
  const replies=await Promise.all(Array.from({length:8},()=>f.call('/v1/jobs4/accept',body)));
  for(const r of replies)assert.deepEqual(r,replies[0]);assert.equal(await balanceOf(f.account),70000);
  assert.equal((await rents(f.account)).length,1);assert.equal((await rents(f.account))[0].idempotency_key,'job4rent:'+o.taskId);
  for(const [elapsed,count] of [[20*60000,1],[60*60000,2]]) {
    f.at(start+elapsed);const next=await f.offer('taxi');await f.call('/v1/jobs4/accept',{taskId:next.taskId,reqId:2});
    assert.equal((await rents(f.account)).length,count);assert.equal(await balanceOf(f.account),100000-count*30000);
  }
  assert.equal(f.routes.has('/v1/jobs4/transport/accept'),false);
});
test('G5gcFU G2 HTTP short wallet 409; failure after rental rolls back real ledger and offered task',async()=>{
  for(const failing of [false,true]) {
    const f=await setup({balance:failing?100000:1000,policyChange:failing?p=>({...p,taxi:{...p.taxi,accept:async(q,input)=>{await p.taxi.accept(q,input);throw Object.assign(Error('rollback'),{status:409});}}}):undefined});
    const o=await f.offer('taxi');await registerJobs4(f.app,{enabled:true,tables,plugins:f.bundle.plugins,policies:f.engineOptions.policies});
    await assert.rejects(f.call('/v1/jobs4/accept',{taskId:o.taskId,reqId:1}),e=>e.status===409&&e.message===(failing?'rollback':'insufficient_funds'));
    assert.equal(await balanceOf(f.account),failing?100000:1000);assert.equal((await rents(f.account)).length,0);
    assert.equal((await db.one('SELECT status FROM v2_jobs4_task WHERE task_id=$1',[o.taskId])).status,'offered');
  }
});
test('G5gcFU G2 taxi group start invokes real rental, replay is free and short wallet keeps group open',async()=>{
  for(const balance of [100000,1000]) {
    const f=await setup({balance}),g=await f.party();
    const startGroup=()=>f.jobs.group.start(f.account,{groupId:g.groupId,reqId:2},f.ctx);
    if(balance<30000) {
      await assert.rejects(startGroup(),{message:'insufficient_funds',status:409});
      assert.equal((await db.one('SELECT status FROM v2_jobs4_group WHERE id=$1',[g.groupId])).status,'open');
      assert.equal((await db.one('SELECT count(*)::int n FROM v2_jobs4_task WHERE group_id=$1',[g.groupId])).n,0);
      assert.equal((await rents(f.account)).length,0);
    } else {
      const r=await startGroup();assert.equal(r.tasks.length,1);assert.equal(r.tasks[0].status,'accepted');
      await startGroup();assert.equal((await rents(f.account)).length,1);assert.equal(await balanceOf(f.account),70000);
    }
  }
});
for(const id of ['xe_om','giao_hang','taxi','xe_tai'])test(`G5gcFU G1 ${id} online/solo same stored task, money, XP and replay`,async()=>{
  const W=jobWeather({kind:'showers'}),f=await setup({weatherOf:()=>W});f.ctx.weather=W;
  const o=await f.offer(id);assert.equal(o.available,true,JSON.stringify(o));
  const store=createLocalSoloStore({storage:null}),wallet=createSoloWallet({store,tables,now:f.now});wallet.credit('fixture',100000,'fixture');
  const solo=createSoloTransportJobs4({...f.options,store,wallet,now:f.now,rng:()=>o.seed/2**32});
  const so=solo.offers('solo',f.ctx).find(o=>o.jobId===id);assert.deepEqual(so.task,o.task);
  await f.jobs.accept(f.account,{taskId:o.taskId,reqId:1},f.ctx);solo.accept('solo',{taskId:so.taskId,reqId:1},f.ctx);
  const events=recording(o.task);f.at(start+Math.ceil(events.at(-1).atMs)+1);f.ctx.position=events.findLast(e=>e.kind==='tel').payload;
  const body={taskId:o.taskId,reqId:2,events},r=await f.jobs.finish(f.account,body,f.ctx);
  const s=solo.finish('solo',{...body,taskId:so.taskId},f.ctx);
  assert.equal(r.valid,true,JSON.stringify(r));for(const key of ['money','jobXp','quality','verifiedMinutes'])assert.equal(r[key],s[key],key);
  assert.ok(r.money>0);assert.ok(r.jobXp>0);assert.equal((await f.jobs.finish(f.account,body,f.ctx)).replay,true);
  const paid=(await db.query("SELECT * FROM wallet_ledger WHERE account_id=$1 AND source='job4_wage'",[f.account])).rows;
  assert.equal(paid.length,1);assert.equal(paid[0].amount,r.money);
});
for(const grouped of [false,true])test(`G5gcFU G1 HTTP ${grouped?'group':'ordinary'} far finish awards zero money/XP from REAL stored task`,async()=>{
  const f=await setup();await registerJobs4(f.app,{enabled:true,tables,...f.bundle});let o;
  if(grouped){const g=await f.party('xe_om');o=(await f.call('/v1/jobs4/group/start',{groupId:g.groupId,reqId:2})).tasks[0];}
  else{o=await f.offer('xe_om');await f.call('/v1/jobs4/accept',{taskId:o.taskId,reqId:1});}
  const events=recording(o.task);f.at(start+Math.ceil(events.at(-1).atMs)+1);f.ctx.position={x:31,z:2000};
  const r=await f.call('/v1/jobs4/finish',{taskId:o.taskId,reqId:3,events});
  assert.equal(r.valid,false,JSON.stringify(r));assert.equal(r.money,0);assert.equal(r.jobXp,0);assert.ok(r.flags.includes('pos_mismatch'));
});
test('G5gcFU flag off register makes zero app/db calls and enabled bundle is passed before HTTP registration',async()=>{
  const app=new Proxy({}, {get(_t,k){throw Error('disabled access '+String(k));}});
  await registerTransport(app,{enabled:false});
  const f=await setup(),bundle=await registerTransport(f.app,{enabled:true,...f.options});
  await registerJobs4(f.app,{enabled:true,tables,...bundle});assert.ok(f.routes.has('/v1/jobs4/accept'));
  assert.equal([...f.routes.keys()].some(p=>p.startsWith('/v1/jobs4/transport')),false);
  assert.equal(f.app.get('jobs4Transport'),bundle);assert.deepEqual(Object.keys(bundle).sort(),['plugins','policies']);
});

test('G5gcFU register enabled wires the ride provider into G11 and reports g11_absent when v2services is missing',async()=>{
  const f=await setup(),providers=[],gaps=[];
  f.app.provide('v2services',{registerProvider:(name,p)=>providers.push([name,p])});
  await registerTransport(f.app,{enabled:true,...f.options,onGap:g=>gaps.push(g)});
  assert.deepEqual(providers.map(p=>p[0]),['ride']);assert.equal(typeof providers[0][1].verify,'function');assert.deepEqual(gaps,[]);
  const g=await setup();await registerTransport(g.app,{enabled:true,...g.options,onGap:x=>gaps.push(x)});
  assert.deepEqual(gaps,['g11_absent']);assert.ok(g.app.has('jobs4Transport'));
});

test('G5gcFU flag off REAL HTTP has no transport routes or services',async()=>{
  const {bootTestServer,getJson}=await import('./helpers/client.mjs');
  const s=await bootTestServer({}, {features:[['transport',{register:app=>registerTransport(app,{enabled:false})}]]});
  try {
    assert.equal(s.app.has('jobs4Transport'),false);assert.equal(s.app.has('jobs4'),false);
    for(const path of ['/v1/jobs4/transport','/v1/jobs4/transport/accept']) {
      assert.equal((await getJson(s.game+path)).status,404);
      assert.equal((await getJson(s.game+path,{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,404);
    }
  } finally {await s.app.stop();}
});

test('G5gcFU G2 xe om apprentice acceptance is free and cannot create a rental receipt',async()=>{
  const f=await setup({balance:1000}),o=await f.offer('xe_om');
  await f.jobs.accept(f.account,{taskId:o.taskId,reqId:1},f.ctx);
  assert.equal(await balanceOf(f.account),1000);assert.equal((await rents(f.account)).length,0);
});

test('G5gcFU G1 skilled passenger requires REAL G9 ownership, not a ctx owned assertion',async()=>{
  const {createFleet}=await import('../src/game/fleet.js');
  const f=await setup({balance:1500000});f.ctx.vehicle={kind:'car',owned:true};
  await db.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,'taxi',800,4)",[f.account]);
  const denied=await f.offer('taxi');assert.equal(denied.available,false);assert.equal(denied.reason,'vehicle_required');
  await db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'xeom',100,10)",[f.account]);
  await db.query("UPDATE v2_job_xp SET xp=10000,level=10 WHERE account_id=$1 AND job_id='xe_om'",[f.account]);
  const fleet=createFleet({db,tables:fleetTables,now:f.now,bus:{emit(){}}});
  assert.equal((await fleet.transact(f.account,{action:'licence',requestId:'g5g_licence'})).ok,true);
  assert.equal((await fleet.transact(f.account,{action:'buy',kind:'car',requestId:'g5g_buy_1'})).ok,true);
  const o=await f.offer('taxi');assert.equal(o.available,true,JSON.stringify(o));assert.equal(o.task.rental,false);
  await f.jobs.accept(f.account,{taskId:o.taskId,reqId:1},f.ctx);assert.equal((await rents(f.account)).length,0);
});

for(const jobId of ['xe_om','giao_hang'])test(`G5gcFU G2 ${jobId} REAL three-role group uses owned fleet and shared seed`,async()=>{
  const {createFleet}=await import('../src/game/fleet.js');
  const f=await setup({balance:1500000}),ids=[f.account];
  for(let i=1;i<3;i++) {
    const id=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;ids.push(id);
    await db.tx(q=>ledger(q,id,'seed:'+id,'fixture',1500000));f.sessions.set(id,{entity:{x:0,z:0},channel:1});
  }
  const fleet=createFleet({db,tables:fleetTables,now:f.now,bus:{emit(){}}});
  for(const id of ids) {
    await db.query('INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,$2,3500,7)',[id,jobId]);
    await db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'taxi',100,10)",[id]);
    await fleet.transact(id,{action:'licence',requestId:'g5g_licence'});await fleet.transact(id,{action:'buy',kind:'motorbike',requestId:'g5g_buy_1'});
  }
  const g=await f.party(jobId),partyId=(await db.one('SELECT party_id FROM v2_jobs4_group WHERE id=$1',[g.groupId])).party_id;
  const roles=f.bundle.plugins.find(p=>p.id===jobId).roles;
  for(let i=1;i<3;i++) {
    await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[ids[i],partyId]);
    await f.jobs.group.join(ids[i],{groupId:g.groupId,role:roles[i],reqId:2},f.ctx);
  }
  const r=await f.jobs.group.start(f.account,{groupId:g.groupId,reqId:3},f.ctx);
  assert.equal(r.tasks.length,3);assert.deepEqual(r.tasks.map(t=>t.role).sort(),[...roles].sort());
  assert.equal(new Set(r.tasks.map(t=>t.seed)).size,1);
  for(const t of r.tasks) {
    assert.equal(t.status,'accepted');assert.equal(t.task.role,t.role);
    if(jobId==='xe_om')assert.equal(t.task.convoy.size,3);
    assert.equal((await rents(t.accountId)).length,0);
  }
});
