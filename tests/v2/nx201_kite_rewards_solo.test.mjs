import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadSoCatalog} from '../../server/src/game/so.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloSo} from '../../js/v2/solo/so.js';
import {createSoloKiteFeats} from '../../js/v2/solo/kite_feats.js';
import {kiteSpotById} from '../../js/shared/kite_spots.js';
import {encodeKiteTrace} from '../../js/shared/v2/collectibles/kite_feats.js';

const policy=JSON.parse(fs.readFileSync(new URL('../../content/v2/collectibles/kite_policy.json',import.meta.url)));
const cases=JSON.parse(fs.readFileSync(new URL('./fixtures/kf1b_traces.json',import.meta.url))).cases;
const catalog=loadSoCatalog(),KEY='hp3d.v2.kf1.kite.v1',SO='hp3d.v2.so.v1',feat='so.dieu.dt02',reward='so.dieu.dkx_canh_cop';
const proposal=()=>({format:'nx201.kite-rewards/1',status:'PROPOSAL',note:'decision desk; data-only flip',rows:[
  {feat,reward},{feat:'so.dieu.dt03',reward:'so.dieu.dkx_buom'},
  {feat:'so.dieu.dt04',reward:'so.dieu.dkx_ca_chep'},{feat:'so.dieu.dt05',reward:'so.dieu.dkx_sao'},
  {feat:'so.dieu.dt06',reward:'so.dieu.dkx_con_cua'},{feat:'so.dieu.dt07',reward:'so.dieu.dkx_hai_au'},
]});
function trace(name='steady'){
  const runs=cases[name].runs,input=new Int8Array(runs.reduce((n,r)=>n+r[0],0)*2);let i=0;
  for(const [n,steer,line]of runs)for(let j=0;j<n;j++){input[i++]=steer;input[i++]=line;}
  return input;
}
function fixture({missing=false,wind=.1,rewards,disk=new Map(),accountId='solo'}={}){
  let at=0,provider,broken=false,denied=false,refreshes=0;
  const calls=[],store=createLocalSoloStore({storage:{getItem:k=>disk.get(k)??null,setItem(k,v){if(denied)throw Error('denied');disk.set(k,v);}}});
  const spot=kiteSpotById('square'),pos={x:spot.x,y:0,z:spot.z},weather={state:'clear',wind,precipitation:0,windVector:{x:1,z:.3}};
  const backend=createSoloSo({store,catalog,accountId,now:()=>at,position:()=>pos,hour:()=>10,weather:()=>weather,isCurrent:()=>true,
    albumStore:{list:async()=>({ok:true,data:[]}),close(){}}});
  const service={current:()=>true,status:'ready',online:false,identityKey:'solo:'+accountId,
    backend:{store,confirm(entryId,proof){
      calls.push({entryId,proof:structuredClone(proof)});
      // Use the real backend for rejection too: it refuses this proof before
      // the producer checks staged state and rolls back the outer atom.
      return backend.confirm(entryId,broken&&entryId===reward?{...proof,kind:'catch'}:proof);
    }},refresh:async()=>{refreshes++;}};
  provider=missing?null:service;
  const options={store,accountId,policy,catalog,now:()=>at,position:()=>pos,environment:()=>({hour:10,weather}),owned:()=>1,
    so:()=>provider,...(rewards===undefined?{}:{rewards})};
  return {options,api:createSoloKiteFeats(options),store,disk,backend,service,calls,accountId,
    setProvider:p=>provider=p,setBroken:v=>broken=v,setDenied:v=>denied=v,setTime:v=>at=v,advance:ms=>at+=ms,refreshes:()=>refreshes};
}
async function flight(f,input=trace(),api=f.api){
  const begun=await api.begin({requestId:crypto.randomUUID(),spotId:'square',kiteItem:'life2_kite_song'});
  assert.equal(begun.ok,true,JSON.stringify(begun));f.advance(input.length/2*50);
  const body={flightId:begun.data.flightId,packed:encodeKiteTrace(input,input.length/2),sampleCount:input.length/2,reason:'stop'};
  return {body,result:await api.end(body)};
}
const entry=(f,id)=>f.store.get(SO)?.accounts?.[f.accountId]?.entries?.[id];
const rewardCalls=f=>f.calls.filter(c=>c.entryId.startsWith('so.dieu.dkx_'));

test('NX201 solo verified dt02 grants the model once; replay, later earning and disk reload add no grants',async()=>{
  const f=fixture(),done=await flight(f);assert.equal(done.result.ok,true,JSON.stringify(done.result));
  assert.ok(done.result.data.ids.includes(feat),'real trace earns dt02');
  assert.equal(entry(f,reward)?.state,'confirmed','verified dt02 must confirm its mapped model');
  assert.deepEqual(f.calls.find(c=>c.entryId===reward).proof,{kind:'model',serverConfirmed:true,atMs:75000});
  const before=entry(f,reward),count=rewardCalls(f).length;
  assert.deepEqual(await f.api.end(done.body),done.result);f.setTime(0);
  assert.ok((await flight(f)).result.data.ids.includes(feat));await f.api.state();await f.api.state();
  assert.equal(rewardCalls(f).length,count);assert.deepEqual(entry(f,reward),before);
  const reloaded=fixture({disk:f.disk});assert.equal(reloaded.store.status().persistent,true);
  assert.equal((await reloaded.api.state()).ok,true);assert.equal(reloaded.calls.length,0);
  assert.deepEqual(entry(reloaded,reward),before);assert.equal(catalog.byId[reward].countsTowardProgress,false);
});

test('NX201 solo unmapped verified feats grant no models and another account sharing the persistent store is unchanged',async()=>{
  const f=fixture();f.store.set(SO,{accounts:{other:{entries:{'so.dieu.dk01':{id:'so.dieu.dk01',state:'seen_unconfirmed',seenAt:0}}}}});
  const other=f.store.get(SO).accounts.other;
  const short=await flight(f,trace().slice(0,800));assert.equal(short.result.ok,true);
  assert.ok(short.result.data.ids.includes('so.dieu.dt01'));
  assert.ok(short.result.data.ids.every(id=>!proposal().rows.some(r=>r.feat===id)));assert.equal(rewardCalls(f).length,0);
  f.setTime(0);assert.equal((await flight(f)).result.ok,true);assert.equal(entry(f,reward)?.state,'confirmed');
  assert.deepEqual(f.store.get(SO).accounts.other,other);assert.equal(f.store.get(KEY).accounts.other,undefined);
});

test('NX201 solo missing provider persists pending feats then reconciles feat plus reward once',async()=>{
  const f=fixture({missing:true}),done=await flight(f);assert.equal(done.result.ok,true);
  const pending=await f.api.state();assert.ok(pending.data.feats.every(r=>r.soPending));assert.equal(f.store.get(SO),undefined);
  f.setProvider(f.service);const state=await f.api.state();assert.equal(state.ok,true);
  assert.ok(state.data.feats.every(r=>!r.soPending));assert.equal(entry(f,feat)?.state,'confirmed');
  assert.equal(entry(f,reward)?.state,'confirmed','pending dt02 must reconcile its mapped reward');
  assert.deepEqual(state.data.feats.map(r=>r.earnedAt),pending.data.feats.map(r=>r.earnedAt));
  const calls=f.calls.length,refreshes=f.refreshes();assert.deepEqual(await f.api.state(),state);
  assert.equal(f.calls.length,calls);assert.equal(f.refreshes(),refreshes);
});

test('NX201 solo rejected reward rolls back real Sổ and feat/model/flight writes in the same persistent atom',async()=>{
  const f=fixture();f.setBroken(true);
  const input=trace(),begun=await f.api.begin({requestId:crypto.randomUUID(),spotId:'square',kiteItem:'life2_kite_song'});
  const before=f.store.get(KEY),disk=JSON.stringify([...f.disk]);f.advance(input.length/2*50);
  const body={flightId:begun.data.flightId,packed:encodeKiteTrace(input,input.length/2),sampleCount:input.length/2,reason:'stop'};
  assert.equal((await f.api.end(body)).ok,false,'a rejected mapped reward must reject the entire flight transaction');
  assert.deepEqual(f.store.get(KEY),before);assert.equal(f.store.get(SO),undefined);assert.equal(JSON.stringify([...f.disk]),disk);
  assert.equal(f.refreshes(),0);f.setBroken(false);assert.equal((await f.api.end(body)).ok,true);
  assert.equal(entry(f,reward)?.state,'confirmed');
});

test('NX201 solo pending reward rejection leaves receipts pending and rolls back all staged Sổ entries',async()=>{
  const f=fixture({missing:true});await flight(f);const before=f.store.get(KEY),disk=JSON.stringify([...f.disk]);
  f.setProvider(f.service);f.setBroken(true);assert.equal((await f.api.state()).ok,false);
  assert.deepEqual(f.store.get(KEY),before);assert.equal(f.store.get(SO),undefined);assert.equal(JSON.stringify([...f.disk]),disk);
  assert.equal(f.refreshes(),0);f.setBroken(false);assert.equal((await f.api.state()).ok,true);assert.equal(entry(f,reward)?.state,'confirmed');
});

test('NX201 solo confirmed rewards are never resent during earning or pending reconciliation',async()=>{
  for(const missing of [false,true]){
    const f=fixture({missing});assert.equal((await f.backend.confirm(reward,{kind:'model',serverConfirmed:true,atMs:0})).ok,true);
    const before=entry(f,reward);await flight(f);f.setProvider(f.service);await f.api.state();
    assert.equal(f.calls.filter(c=>c.entryId===reward).length,0);assert.deepEqual(entry(f,reward),before);
  }
});

test('NX201 solo reconciliation grants missing rewards for already earned confirmed feats once after reload',async()=>{
  const f=fixture({rewards:{...proposal(),rows:[]}});assert.equal((await flight(f)).result.ok,true);
  assert.equal(entry(f,feat)?.state,'confirmed');assert.equal(entry(f,reward),undefined);
  const reloaded=fixture({disk:f.disk}),before=reloaded.store.get(KEY);
  assert.equal((await reloaded.api.state()).ok,true);assert.equal(entry(reloaded,reward)?.state,'confirmed');
  const calls=reloaded.calls.length;await reloaded.api.state();assert.equal(reloaded.calls.length,calls);
  assert.deepEqual(reloaded.store.get(KEY),before);
  assert.equal(reloaded.calls.filter(c=>c.entryId===feat).length,0);
});

test('NX201 solo all six default pairs grant from real KF1 fixture traces',async()=>{
  const earned=new Set();
  for(const [name,wind]of [['steady',.1],['turn',.1],['recovery',.03]]){
    const f=fixture({wind}),done=await flight(f,trace(name));assert.equal(done.result.ok,true,JSON.stringify(done.result));
    for(const row of proposal().rows)if(done.result.data.ids.includes(row.feat)){
      assert.equal(entry(f,row.reward)?.state,'confirmed',row.reward);earned.add(row.reward);
    }
  }
  assert.equal(earned.size,6);
});

test('NX201 solo injected rewards are snapshotted and confirm next to their mapped feat',async()=>{
  const rewards=proposal();[rewards.rows[0].reward,rewards.rows[5].reward]=[rewards.rows[5].reward,rewards.rows[0].reward];
  const f=fixture({rewards});rewards.rows[0].reward='so.dieu.dk01';assert.equal((await flight(f)).result.ok,true);
  const i=f.calls.findIndex(c=>c.entryId===feat);assert.equal(f.calls[i+1]?.entryId,'so.dieu.dkx_hai_au');
  assert.equal(f.calls.filter(c=>c.entryId==='so.dieu.dk01').length,0);
});

test('NX201 solo storage denial never publishes a successful reward or durable partial grant',async()=>{
  const f=fixture(),input=trace(),begun=await f.api.begin({requestId:crypto.randomUUID(),spotId:'square',kiteItem:'life2_kite_song'});
  const disk=JSON.stringify([...f.disk]);f.advance(input.length/2*50);f.setDenied(true);
  const result=await f.api.end({flightId:begun.data.flightId,packed:encodeKiteTrace(input,input.length/2),sampleCount:input.length/2,reason:'stop'});
  assert.equal(result.ok,false);assert.equal(JSON.stringify([...f.disk]),disk);assert.equal(f.refreshes(),0);
  const reloaded=fixture({disk:f.disk,missing:true});assert.equal(entry(reloaded,reward),undefined);
  assert.deepEqual(reloaded.store.get(KEY).accounts.solo.feats,{});
});

test('NX201 solo malformed mappings fail closed during construction without reading or writing storage',async t=>{
  const f=fixture(),cases=[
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
    const store=new Proxy({},{get(){throw Error('storage_touched');}});
    assert.throws(()=>createSoloKiteFeats({...f.options,store,rewards:change(proposal())}),/invalid_kite_rewards/);
  });
  assert.equal(f.disk.size,0);
});
