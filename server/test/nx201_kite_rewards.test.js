import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createKiteFeats} from '../src/game/kite_feats.js';
import {createSo,loadSoCatalog} from '../src/game/so.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {kiteSpotById} from '../../js/shared/kite_spots.js';
import {encodeKiteTrace} from '../../js/shared/v2/collectibles/kite_feats.js';

const policy=JSON.parse(fs.readFileSync(new URL('../../content/v2/collectibles/kite_policy.json',import.meta.url)));
const cases=JSON.parse(fs.readFileSync(new URL('../../tests/v2/fixtures/kf1b_traces.json',import.meta.url))).cases;
const catalog=loadSoCatalog(),feat='so.dieu.dt02',reward='so.dieu.dkx_canh_cop';
const proposal=()=>({format:'nx201.kite-rewards/1',status:'PROPOSAL',note:'decision desk; data-only flip',rows:[
  {feat,reward},{feat:'so.dieu.dt03',reward:'so.dieu.dkx_buom'},
  {feat:'so.dieu.dt04',reward:'so.dieu.dkx_ca_chep'},{feat:'so.dieu.dt05',reward:'so.dieu.dkx_sao'},
  {feat:'so.dieu.dt06',reward:'so.dieu.dkx_con_cua'},{feat:'so.dieu.dt07',reward:'so.dieu.dkx_hai_au'},
]});
let db;
test.before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});
test.after(async()=>db?.close());
function trace(name='steady'){
  const runs=cases[name].runs,input=new Int8Array(runs.reduce((n,r)=>n+r[0],0)*2);let i=0;
  for(const [n,steer,line]of runs)for(let j=0;j<n;j++){input[i++]=steer;input[i++]=line;}
  return input;
}
async function fixture({missing=false,wind=.1,rewards}={}){
  let at=0,provider,broken=false;
  const calls=[],afterCommits=[],events=[],bus=createV2Bus();
  for(const kind of ['v2.so.confirmed','v2.kite.feat'])bus.on(kind,payload=>events.push({kind,payload}));
  const id=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  await db.query('INSERT INTO life2_items(account_id,item_id,quantity) VALUES($1,$2,1)',[id,'life2_kite_song']);
  const spot=kiteSpotById('square'),pos={x:spot.x,y:0,z:spot.z,age:0,mode:0,sessionId:randomUUID()};
  const weather={state:'clear',wind,precipitation:0,windVector:{x:1,z:.3}};
  const real=createSo({db,catalog,now:()=>at,bus,position:()=>pos,hour:()=>10,weather:()=>weather});
  const service={confirm:async(accountId,entryId,proof,q)=>{
    assert.ok(q?.one,'Sổ confirmation shares the producer transaction');
    calls.push({accountId,entryId,proof:structuredClone(proof)});
    const result=await real.confirm(accountId,entryId,proof,q);
    if(broken&&entryId===reward)throw Error('forced_reward_failure');
    return {...result,afterCommit(){afterCommits.push(entryId);result.afterCommit();}};
  }};
  provider=missing?null:service;
  const options={db,policy,catalog,now:()=>at,bus,position:who=>who===id?pos:null,
    environment:()=>({hour:10,weather}),so:()=>provider,...(rewards===undefined?{}:{rewards})};
  return {id,options,api:createKiteFeats(options),real,service,calls,afterCommits,events,
    setProvider:p=>provider=p,setBroken:v=>broken=v,setTime:v=>at=v,advance:ms=>at+=ms};
}
async function flight(f,input=trace(),api=f.api){
  const begun=await api.begin(f.id,{requestId:randomUUID(),spotId:'square',kiteItem:'life2_kite_song'});
  f.advance(input.length/2*50);
  const body={flightId:begun.data.flightId,packed:encodeKiteTrace(input,input.length/2),sampleCount:input.length/2,reason:'stop'};
  return {body,result:await api.end(f.id,body)};
}
const entry=async(f,id)=>(await db.one('SELECT entry FROM v2_so_entry WHERE account_id=$1 AND entry_id=$2',[f.id,id]))?.entry;
const rewardCalls=f=>f.calls.filter(c=>c.entryId.startsWith('so.dieu.dkx_'));
const items=f=>db.query('SELECT item_id,quantity FROM life2_items WHERE account_id=$1 ORDER BY item_id',[f.id]).then(r=>r.rows);

test('NX201 verified dt02 grants its model once; receipt replay, later earning and restart add no grants or facts',async()=>{
  const f=await fixture(),beforeItems=await items(f),done=await flight(f);
  assert.ok(done.result.data.ids.includes(feat),'real trace earns dt02');
  assert.equal((await entry(f,reward))?.state,'confirmed','verified dt02 must confirm its mapped model');
  const call=f.calls.find(c=>c.entryId===reward);assert.equal(call.accountId,f.id);assert.deepEqual(call.proof,{kind:'model'});
  const first=await entry(f,reward),count=rewardCalls(f).length,facts=f.events.filter(e=>e.kind==='v2.kite.feat');
  assert.equal(f.calls.filter(c=>c.entryId===reward).length,1);
  const rewardEvents=()=>f.events.filter(e=>e.kind==='v2.so.confirmed'&&e.payload.entryId===reward);
  assert.equal(f.afterCommits.filter(id=>id===reward).length,1,'reward afterCommit runs exactly once');
  assert.deepEqual(rewardEvents().map(e=>e.payload),[{accountId:f.id,entryId:reward}],'reward emits its own Sổ notification');
  const eventCount=f.events.length,callbackCount=f.afterCommits.length;
  assert.deepEqual(await f.api.end(f.id,done.body),done.result);
  assert.equal(f.afterCommits.length-callbackCount,0,'receipt replay runs no afterCommit callbacks');
  assert.equal(f.events.length-eventCount,0,'receipt replay emits no notifications or facts');
  assert.equal(f.events.filter(e=>e.kind==='v2.kite.feat').length,facts.length);
  for(const fact of facts)assert.deepEqual(Object.keys(fact.payload).sort(),['accountId','entryId','flightId']);
  f.setTime(0);const later=await flight(f);assert.ok(later.result.data.ids.includes(feat));
  const restarted=createKiteFeats(f.options);await restarted.state(f.id);await restarted.state(f.id);
  assert.equal(rewardCalls(f).length,count);assert.deepEqual(await entry(f,reward),first);
  assert.equal(f.afterCommits.filter(id=>id===reward).length,1,'later earning and restart never repeat the reward callback');
  assert.equal(rewardEvents().length,1,'later earning and restart never repeat the reward notification');
  assert.equal(f.events.filter(e=>e.kind==='v2.kite.feat').length,facts.length);
  assert.deepEqual(await items(f),beforeItems);
  assert.equal(catalog.byId[reward].countsTowardProgress,false);
  const events=f.events.map(e=>e.kind);assert.ok(events.lastIndexOf('v2.so.confirmed')<events.indexOf('v2.kite.feat'));
});

test('NX201 unmapped verified feats grant no extra models and another account remains untouched',async()=>{
  const f=await fixture(),other=await fixture(),before=await items(other);
  const short=await flight(f,trace().slice(0,800));assert.ok(short.result.data.ids.includes('so.dieu.dt01'));
  assert.ok(short.result.data.ids.every(id=>!proposal().rows.some(r=>r.feat===id)));
  assert.equal(rewardCalls(f).length,0);
  f.setTime(0);await flight(f);assert.equal((await entry(f,reward))?.state,'confirmed');
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_kf1_kite_feat WHERE account_id=$1',[other.id])).n,0);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_so_entry WHERE account_id=$1',[other.id])).n,0);
  assert.deepEqual(await items(other),before);assert.equal(other.events.length,0);
});

test('NX201 absent Sổ leaves pending receipts; reconciliation grants feat and reward once in the original transaction',async()=>{
  const f=await fixture({missing:true}),done=await flight(f);
  assert.ok(done.result.data.ids.includes(feat));assert.equal(await entry(f,reward),undefined);
  const pending=await f.api.state(f.id);assert.ok(pending.data.feats.every(r=>r.soPending));
  const facts=f.events.filter(e=>e.kind==='v2.kite.feat').length;
  f.setProvider(f.service);const state=await f.api.state(f.id);
  assert.ok(state.data.feats.every(r=>!r.soPending));assert.equal((await entry(f,feat))?.state,'confirmed');
  assert.equal((await entry(f,reward))?.state,'confirmed','pending dt02 must reconcile its mapped reward');
  assert.deepEqual(state.data.feats.map(r=>r.earnedAt),pending.data.feats.map(r=>r.earnedAt));
  const calls=f.calls.length;assert.deepEqual(await f.api.state(f.id),state);assert.equal(f.calls.length,calls);
  assert.equal(f.events.filter(e=>e.kind==='v2.kite.feat').length,facts);
});

test('NX201 a reward failure after real Sổ writes rolls back feat, reward, model and flight verdict; retry succeeds',async()=>{
  const f=await fixture();f.setBroken(true);
  const input=trace(),begin=await f.api.begin(f.id,{requestId:randomUUID(),spotId:'square',kiteItem:'life2_kite_song'});
  f.advance(input.length/2*50);
  const body={flightId:begin.data.flightId,packed:encodeKiteTrace(input,input.length/2),sampleCount:input.length/2,reason:'stop'};
  await assert.rejects(f.api.end(f.id,body),/forced_reward_failure/);
  for(const table of ['v2_so_entry','v2_kf1_kite_feat','v2_kf1_kite_model'])
    assert.equal((await db.one(`SELECT count(*)::int n FROM ${table} WHERE account_id=$1`,[f.id])).n,0,table);
  assert.equal((await db.one('SELECT ended_at FROM v2_kf1_kite_flight WHERE flight_id=$1',[body.flightId])).ended_at,null);
  assert.equal(f.events.length,0);f.setBroken(false);
  assert.equal((await f.api.end(f.id,body)).ok,true);assert.equal((await entry(f,reward))?.state,'confirmed');
});

test('NX201 pending reconciliation also rolls back all confirmations when the reward fails',async()=>{
  const f=await fixture({missing:true});await flight(f);f.setProvider(f.service);f.setBroken(true);
  const facts=f.events.slice();await assert.rejects(f.api.state(f.id),/forced_reward_failure/);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_so_entry WHERE account_id=$1',[f.id])).n,0);
  assert.ok((await db.query('SELECT so_pending FROM v2_kf1_kite_feat WHERE account_id=$1',[f.id])).rows.every(r=>r.so_pending));
  assert.deepEqual(f.events,facts);f.setBroken(false);await f.api.state(f.id);
  assert.equal((await entry(f,reward))?.state,'confirmed');
});

test('NX201 an already confirmed reward is never sent again, including pending reconciliation',async()=>{
  for(const missing of [false,true]){
    const f=await fixture({missing});await f.real.confirm(f.id,reward,{kind:'model'});
    const before=await entry(f,reward);await flight(f);f.setProvider(f.service);await f.api.state(f.id);
    assert.equal(f.calls.filter(c=>c.entryId===reward).length,0);assert.deepEqual(await entry(f,reward),before);
  }
});

test('NX201 reconciliation backfills rewards for already confirmed earned feats once',async()=>{
  const f=await fixture({rewards:{...proposal(),rows:[]}});await flight(f);
  assert.equal((await entry(f,feat))?.state,'confirmed');assert.equal(await entry(f,reward),undefined);
  const api=createKiteFeats({...f.options,rewards:proposal()}),before=(await f.api.state(f.id)).data;
  await api.state(f.id);assert.equal((await entry(f,reward))?.state,'confirmed');
  const calls=f.calls.length;await api.state(f.id);assert.equal(f.calls.length,calls);
  assert.deepEqual((await api.state(f.id)).data,before);
});

test('NX201 every proposed pair is earned from the existing verified traces',async()=>{
  const earned=new Set();
  for(const [name,wind]of [['steady',.1],['turn',.1],['recovery',.03]]){
    const f=await fixture({wind}),done=await flight(f,trace(name));
    for(const row of proposal().rows)if(done.result.data.ids.includes(row.feat)){
      assert.equal((await entry(f,row.reward))?.state,'confirmed',row.reward);earned.add(row.reward);
    }
  }
  assert.equal(earned.size,6);
});

test('NX201 injected reward mapping is a construction snapshot and controls the grant',async()=>{
  const rewards=proposal();[rewards.rows[0].reward,rewards.rows[5].reward]=[rewards.rows[5].reward,rewards.rows[0].reward];
  const f=await fixture({rewards});rewards.rows[0].reward='so.dieu.dk01';
  await flight(f);const call=f.calls.find(c=>c.entryId==='so.dieu.dkx_hai_au');assert.ok(call);
  assert.equal(f.calls[f.calls.findIndex(c=>c.entryId===feat)+1],call);
  assert.equal(f.calls.filter(c=>c.entryId==='so.dieu.dk01').length,0);
});

test('NX201 malformed reward data is refused at construction before any authority work',async t=>{
  const f=await fixture(),cases=[
    ['null',()=>null],['format',r=>({...r,format:'other'})],['status',r=>({...r,status:'released'})],
    ['note',r=>({...r,note:1})],['root key',r=>({...r,extra:true})],['missing rows',r=>{delete r.rows;return r;}],
    ['rows type',r=>({...r,rows:{}})],['row type',r=>{r.rows[0]=null;return r;}],
    ['row key',r=>{r.rows[0].extra=true;return r;}],['unknown feat',r=>{r.rows[0].feat='so.dieu.dt99';return r;}],
    ['unknown model',r=>{r.rows[0].reward='so.dieu.dkx_unknown';return r;}],
    ['non-dkx model',r=>{r.rows[0].reward='so.dieu.dk01';return r;}],
    ['duplicate feat',r=>{r.rows[1].feat=r.rows[0].feat;return r;}],
    ['duplicate reward',r=>{r.rows[1].reward=r.rows[0].reward;return r;}],
  ];
  for(const [name,change]of cases)await t.test(name,()=>{
    assert.throws(()=>createKiteFeats({...f.options,rewards:change(proposal())}),/invalid_kite_rewards/);
  });
  assert.equal(f.calls.length,0);
});
