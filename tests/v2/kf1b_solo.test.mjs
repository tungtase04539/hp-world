import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadSoCatalog} from '../../server/src/game/so.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloSo} from '../../js/v2/solo/so.js';
import {startSo} from '../../js/v2/so_boot.js';
import {createV2Registry} from '../../js/v2/registry.js';
import {createSoloKiteFeats} from '../../js/v2/solo/kite_feats.js';
import {startKiteFeats} from '../../js/v2/kite_feats.js';
import {kiteSpotById} from '../../js/shared/kite_spots.js';
import {kiteEnvironment,encodeKiteTrace,replayKiteFlight} from '../../js/shared/v2/collectibles/kite_feats.js';

const policy=JSON.parse(fs.readFileSync(new URL('../../content/v2/collectibles/kite_policy.json',import.meta.url)));
const cases=JSON.parse(fs.readFileSync(new URL('./fixtures/kf1b_traces.json',import.meta.url))).cases;
const catalog=loadSoCatalog(),KEY='hp3d.v2.kf1.kite.v1',SO='hp3d.v2.so.v1';
function trace(name='steady'){
  const runs=cases[name].runs,inputs=new Int8Array(runs.reduce((n,r)=>n+r[0],0)*2);let n=0;
  for(const [count,s,l]of runs)for(let i=0;i<count;i++){inputs[n++]=s;inputs[n++]=l;}return inputs;
}
function fixture({wind=.1,hour=10,missing=false,denied=false,albumStore}={}){
  const map=new Map();let deny=denied,at=0,identity='solo',online=false,reads=0,writes=0;
  const storage={getItem:k=>{reads++;return map.get(k)??null;},setItem(k,v){writes++;if(deny)throw Object.assign(Error('denied'),{name:'QuotaExceededError'});map.set(k,v);}};
  const store=createLocalSoloStore({storage}),spot=kiteSpotById('square'),pos={x:spot.x,y:0,z:spot.z},events=new EventTarget();
  const registry=createV2Registry();registry.init({v2:{search:'?v2=1'}});
  const game={v2:{getV2Enabled:()=>true},net:{get online(){return online;},cfg:{v2:true},economyAccountId:()=>identity},pState:{pos},dayNight:{hours:hour}};
  const timers=new Set(),items={life2_kite_song:1,life2_kite_phuong:1,life2_kite_sao:1};
  const backend=createSoloSo({store,catalog,now:()=>at,accountId:'solo',position:()=>pos,hour:()=>hour,weather:()=>({state:'clear',precipitation:0}),isCurrent:()=>identity==='solo'&&!online,
    albumStore:albumStore??{list:async()=>({ok:true,data:[]}),close(){}}});
  game.soOptions={store,catalog,backend,identity:()=>identity,registry,import:false,overlay:false,eventTarget:events,
    setInterval:fn=>{timers.add(fn);return fn;},clearInterval:fn=>timers.delete(fn)};
  let service=missing?null:startSo(game);
  const options={store,accountId:'solo',policy,catalog,so:()=>service,now:()=>at,position:()=>pos,
    environment:()=>({hour,weather:{state:'clear',wind,precipitation:0,windVector:{x:1,z:.3}}}),owned:id=>items[id]??0,isCurrent:()=>identity==='solo'&&!online};
  return {game,options,store,map,backend,events,items,timers,get service(){return service;},setService:s=>service=s,
    ready:async()=>{await service?.ready;},now:()=>at,advance:ms=>at+=ms,setTime:t=>at=t,setDeny:v=>deny=v,setIdentity:v=>identity=v,setOnline:v=>online=v,
    metrics:()=>({reads,writes}),dispose:()=>service?.dispose()};
}
async function fly(f,adapter,input,item='life2_kite_song',reason='stop'){
  const b=await adapter.begin({requestId:crypto.randomUUID(),spotId:'square',kiteItem:item});assert.equal(b.ok,true,JSON.stringify(b));
  f.advance(input.length/2*50);
  const body={flightId:b.data.flightId,packed:encodeKiteTrace(input,input.length/2),sampleCount:input.length/2,reason};
  return {begin:b,body,result:await adapter.end(body)};
}

test('KF1b solo uses actual async G16 nested in G20 and refreshes the active startSo service; all10 replay IDs agree',async t=>{
  const f=fixture({wind:.03});t.after(f.dispose);await f.ready();const adapter=createSoloKiteFeats(f.options),qualifiedModels=[];
  const before=await f.backend.state(),album=await f.backend.albumList();let union=new Set();
  for(const item of ['life2_kite_song','life2_kite_phuong','life2_kite_sao']){
    f.setTime(0);const input=trace('recovery'),{begin,body,result}=await fly(f,adapter,input,item);
    assert.equal(result.ok,true,JSON.stringify(result));
    const expected=replayKiteFlight(policy,begin.data,input,{qualifiedModels,reason:'stop'});
    assert.deepEqual(result.data.ids,expected.ids);qualifiedModels.push(expected.qualifiedModel);expected.ids.forEach(id=>union.add(id));
    for(const id of expected.ids){assert.equal(f.store.get(SO).accounts.solo.entries[id].state,'confirmed');assert.equal(f.service.state.entries[id].state,'confirmed');}
    const earned=f.store.get(KEY).accounts.solo.feats['so.dieu.dt01'].earnedAt;
    assert.deepEqual(await adapter.end(body),result);assert.equal(f.store.get(KEY).accounts.solo.feats['so.dieu.dt01'].earnedAt,earned);
  }
  // dt02 needs the longer continuous heading shift, not the reeling trace.
  f.setTime(20000);const extra=await fly(f,adapter,trace('steady'));extra.result.data.ids.forEach(id=>union.add(id));
  assert.equal(union.size,10);assert.equal(Object.keys(f.store.get(KEY).accounts.solo.models).length,3);
  assert.deepEqual((await f.backend.albumList()).data,album.data);
  assert.deepEqual((await f.backend.state()).data.rewards.frames,before.data.rewards.frames);
  assert.equal(f.store.status().persistent,true);assert.equal((await adapter.state()).data.feats.every(r=>!r.soPending),true);
});

test('KF1b solo assertion rolls back real G16 and producer together when a later G16 proof fails',async t=>{
  const f=fixture();t.after(f.dispose);await f.ready();const real=f.service,entry='so.dieu.dt01';
  let calls=0;
  f.setService({...real,backend:{store:f.store,confirm(id,p){calls++;return f.backend.confirm(id,calls===2?{...p,kind:'catch'}:p);}}});
  const adapter=createSoloKiteFeats(f.options),input=trace().slice(0,800),beg=await adapter.begin({requestId:crypto.randomUUID(),spotId:'square',kiteItem:'life2_kite_song'});
  f.advance(20000);const body={flightId:beg.data.flightId,packed:encodeKiteTrace(input,400),sampleCount:400,reason:'stop'};
  const result=await adapter.end(body);assert.equal(result.ok,false);
  assert.equal(f.store.get(KEY).accounts.solo.feats[entry],undefined);
  assert.deepEqual(f.store.get(KEY).accounts.solo.models,{});
  assert.equal(f.store.get(SO),undefined);
  assert.equal(calls,2);
  f.setService({...real,backend:{store:f.store,confirm:(id,p)=>f.backend.confirm(id,{...p,kind:'catch'})}});
  const result2=await adapter.end(body);assert.equal(result2.ok,false);assert.equal(f.store.get(KEY).accounts.solo.feats[entry],undefined);
});

test('KF1b real G20 persistence denial never publishes success before or after outer disk write',async t=>{
  const f=fixture();t.after(f.dispose);await f.ready();const adapter=createSoloKiteFeats(f.options),input=trace().slice(0,800);
  const begin=await adapter.begin({requestId:crypto.randomUUID(),spotId:'square',kiteItem:'life2_kite_song'});assert.equal(begin.ok,true);
  const disk=JSON.stringify([...f.map]);f.advance(20000);f.setDeny(true);
  const result=await adapter.end({flightId:begin.data.flightId,packed:encodeKiteTrace(input,400),sampleCount:400,reason:'stop'});
  assert.equal(result.ok,false);assert.equal(f.store.status().persistent,false);assert.equal(JSON.stringify([...f.map]),disk);
  assert.equal((await adapter.state()).ok,false);
  const denied=fixture({denied:true});t.after(denied.dispose);await denied.ready();
  assert.equal((await createSoloKiteFeats(denied.options).begin({requestId:crypto.randomUUID(),spotId:'square',kiteItem:'life2_kite_song'})).ok,false);
});

test('KF1b solo missing/not-ready Sổ defers receipts and reconciles once through real G16 without album changes',async t=>{
  const f=fixture({missing:true}),adapter=createSoloKiteFeats(f.options);t.after(()=>f.service?.dispose());
  const {result}=await fly(f,adapter,trace().slice(0,900));assert.equal(result.ok,true);
  assert.ok((await adapter.state()).data.feats.every(r=>r.soPending));assert.equal(f.store.get(SO),undefined);
  f.setService(startSo(f.game));await f.ready();const r=await adapter.state();assert.equal(r.ok,true);assert.ok(r.data.feats.every(v=>!v.soPending));
  for(const v of r.data.feats)assert.equal(f.service.state.entries[v.entryId].state,'confirmed');
  const snapshot=f.store.get(KEY);assert.deepEqual(await adapter.state(),r);assert.deepEqual(f.store.get(KEY),snapshot);
});

test('KF1b real solo G16 preserves an existing Album record and earned frame across G20 flight/reconcile/replay',async t=>{
  const photo={id:crypto.randomUUID(),capturedAtMs:0,hour:10,weather:{state:'clear',precipitation:0},landmarkId:null};
  const albumStore={list:async()=>({ok:true,data:[{photo:structuredClone(photo)}]}),close(){},
    post(){throw Error('kite must not write Album');},remove(){throw Error('kite must not remove Album');}};
  const f=fixture({albumStore});t.after(f.dispose);await f.ready();
  assert.equal((await f.backend.confirm('so.ca.ca01',{kind:'catch',serverConfirmed:true,atMs:0,weightG:2400})).ok,true);
  await f.service.refresh();const before=await f.backend.albumList(),frames=f.service.state.rewards.frames;
  assert.equal(before.ok,true);assert.equal(before.data.photos.length,1);assert.ok(frames.includes('ca_ky_luc'));
  const adapter=createSoloKiteFeats(f.options),done=await fly(f,adapter,trace().slice(0,900));
  assert.equal(done.result.ok,true);assert.equal((await adapter.end(done.body)).ok,true);await adapter.state();
  assert.deepEqual(await f.backend.albumList(),before);assert.deepEqual(f.service.state.rewards.frames,frames);
  assert.equal(f.service.state.entries['so.dieu.dt01'].state,'confirmed');
});

test('KF1b Q7 online import remains seen_unconfirmed and never transfers confirmed/items/money',async t=>{
  const f=fixture();t.after(f.dispose);await f.ready();const adapter=createSoloKiteFeats(f.options);
  await fly(f,adapter,trace().slice(0,800));assert.equal(f.service.state.entries['so.dieu.dt01'].state,'confirmed');
  const {importSoMarks}=await import('../../js/v2/so_import.js');let body;
  const r=await importSoMarks({storage:{getItem:k=>f.map.get(k)??null,setItem:(k,v)=>f.map.set(k,v)},store:f.store,catalog,accountId:'online-account',online:true,isCurrent:()=>true,
    api:{command:async b=>{body=b;return {ok:true,data:{entries:Object.fromEntries(b.ids.map(id=>[id,{id,state:'seen_unconfirmed'}]))}};}}});
  assert.equal(r.ok,true);assert.equal(body.action,'import');assert.ok(body.ids.includes('so.dieu.dt01'));
  assert.deepEqual(Object.keys(body).sort(),['action','ids','requestId']);assert.equal(body.items,undefined);assert.equal(body.money,undefined);
});

test('KF1b service fixed20Hz frame chunking, clamp/quantization and canonical end matches real solo replay',async t=>{
  const outputs=[];
  for(const chunks of [[.05],[.01,.015,.025]]){
    const f=fixture();t.after(f.dispose);await f.ready();let packed;
    const real=createSoloKiteFeats(f.options);const svc=startKiteFeats(f.game,{...f.options,identity:()=> 'solo',current:()=>true,so:()=>f.service,events:f.events,
      // All solo authority remains in real adapter; no stub grants.
    });
    t.after(()=>svc.dispose());await svc.begin('square','life2_kite_song');
    for(let i=0;i<500;i++)for(const dt of chunks){f.advance(dt*1000);svc.update(dt,0,i<300?1.5:0);}
    assert.equal(svc.sampleCount,500);const r=await svc.end('button');assert.equal(r.ok,true,JSON.stringify(r));
    const flights=Object.values(f.store.get(KEY).accounts.solo.flights);packed=flights[0];
    const expected=replayKiteFlight(policy,packed.flight,trace().slice(0,1000),{reason:'stop'});assert.deepEqual(r.data.ids,expected.ids);outputs.push(r.data.ids);
    assert.equal(real!==null,true);await svc.dispose();assert.equal(f.events.dispatchEvent(new Event('hp-game-teardown')),true);
  }
  assert.deepEqual(outputs[0],outputs[1]);
});

test('KF1b online pending begin, identity/mode switch, dispose and rejection never fall back or apply late results',async()=>{
  let owner='a',online=true,resolve,calls=0,storage=0,partners=[];
  const game={v2:{getV2Enabled:()=>true},net:{get online(){return online;},cfg:{v2:true},economyAccountId:()=>owner}};
  const ports={policy,catalog,identity:()=>owner,store:new Proxy({},{get(){storage++;throw Error('solo access');}}),partner:r=>partners.push(r),
    request:async()=>{calls++;return new Promise(r=>resolve=r);}};
  const svc=startKiteFeats(game,ports),pending=svc.begin('square','life2_kite_song');
  await Promise.resolve();await Promise.resolve();owner='b';
  resolve({ok:true,data:{requestId:'late'}});assert.equal((await pending).ok,false);await svc.dispose();assert.equal(storage,0);assert.equal(calls,1);
  const rejected=startKiteFeats(game,{...ports,request:async()=>({ok:false,status:401,error:'unauthorized'})});
  assert.equal((await rejected.begin('square','life2_kite_song')).ok,false);assert.equal(storage,0);online=false;rejected.update(.05,0,1);await rejected.whenIdle();assert.equal(rejected.current(),false);
});

test('KF1b disabled service and imports do not touch ports, storage, timers or listeners; forged experience event alone grants nothing',async()=>{
  const trap=new Proxy({},{get(){throw Error('off port touched');}}),game={v2:{getV2Enabled:()=>false}};
  const off=startKiteFeats(game,trap);assert.equal(off.enabled,false);assert.equal((await off.begin()).ok,false);off.update(.05,1,1);await off.dispose();
  const f=fixture();try{await f.ready();const svc=startKiteFeats(f.game,{...f.options,so:()=>f.service,identity:()=> 'solo',events:f.events});await svc.ready;
    f.events.dispatchEvent(new Event('hp3d:experience-complete'));assert.equal(f.store.get(KEY),undefined);await svc.dispose();
  }finally{f.dispose();}
});
