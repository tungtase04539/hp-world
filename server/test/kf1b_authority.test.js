import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate,MIGRATIONS_DIR} from '../src/db/migrate.js';
import {createKiteFeats} from '../src/game/kite_feats.js';
import {createSo,loadSoCatalog,soHttp} from '../src/game/so.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {createSoloKiteFeats} from '../../js/v2/solo/kite_feats.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {startSo} from '../../js/v2/so_boot.js';
import {createV2Registry} from '../../js/v2/registry.js';
import {kiteSpotById} from '../../js/shared/kite_spots.js';
import {encodeKiteTrace,replayKiteFlight,kiteEnvironment} from '../../js/shared/v2/collectibles/kite_feats.js';

const policy=JSON.parse(fs.readFileSync(new URL('../../content/v2/collectibles/kite_policy.json',import.meta.url)));
const cases=JSON.parse(fs.readFileSync(new URL('../../tests/v2/fixtures/kf1b_traces.json',import.meta.url))).cases;
const catalog=loadSoCatalog(),tables=['v2_kf1_kite_flight','v2_kf1_kite_feat','v2_kf1_kite_model'];
let db;
test.before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});
test.after(async()=>db?.close());
function trace(name='steady'){
  const runs=cases[name].runs,inputs=new Int8Array(runs.reduce((n,r)=>n+r[0],0)*2);let n=0;
  for(const [count,s,l]of runs)for(let i=0;i<count;i++){inputs[n++]=s;inputs[n++]=l;}return inputs;
}
async function fixture({missing=false,wind=.1,hour=10,spotId='square',database=db}={}){
  let at=0,sky={state:'clear',wind,precipitation:0,windVector:{x:1,z:.3}},provider;
  const bus=createV2Bus(),events=[];for(const kind of ['v2.so.confirmed','v2.kite.feat'])bus.on(kind,payload=>events.push({kind,payload}));
  const id=(await database.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  for(const item of ['life2_kite_song','life2_kite_phuong','life2_kite_sao'])await database.query('INSERT INTO life2_items(account_id,item_id,quantity) VALUES($1,$2,1)',[id,item]);
  const spot=kiteSpotById(spotId);let pose={x:spot.x,y:0,z:spot.z,age:0,mode:0,sessionId:randomUUID()};
  const so=createSo({db:database,catalog,now:()=>at,bus,position:()=>pose,hour:()=>hour,weather:()=>sky});provider=missing?null:so;
  const options={db:database,policy,catalog,now:()=>at,bus,position:who=>who===id?pose:null,environment:()=>({hour,weather:sky}),so:()=>provider};
  const api=createKiteFeats(options);
  return {id,db:database,api,options,so,bus,events,spot,now:()=>at,advance:ms=>at+=ms,setTime:t=>at=t,setSky:s=>sky=s,setPose:p=>pose=p,get pose(){return pose;},setSo:p=>provider=p};
}
const beginBody=(patch={})=>({requestId:randomUUID(),spotId:'square',kiteItem:'life2_kite_song',...patch});
const endBody=(flight,input,reason='stop')=>({flightId:flight.flightId,packed:encodeKiteTrace(input,input.length/2),sampleCount:input.length/2,reason});
async function flight(f,input=trace().slice(0,900),patch={}){
  const b=await f.api.begin(f.id,beginBody(patch));f.advance(input.length/2*50);const body=endBody(b.data,input);return {flight:b.data,body,result:await f.api.end(f.id,body)};
}
const count=async(f,table)=>(await f.db.one(`SELECT count(*)::int n FROM ${table} WHERE account_id=$1`,[f.id])).n;

test('KF1b real authority/G16 and solo/G20/active G16 replay identical traces, all10 feats and three legacy models',async t=>{
  const union=new Set();
  for(const [name,c]of Object.entries(cases)){
    const f=await fixture({wind:c.wind,hour:c.hour});f.setTime(c.t0);
    const disk=new Map(),store=createLocalSoloStore({storage:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)}}),registry=createV2Registry();registry.init({v2:{search:'?v2=1'}});
    let soloTime=c.t0;
    const game={v2:{getV2Enabled:()=>true},net:{online:false},pState:{pos:{x:f.spot.x,y:0,z:f.spot.z}},soOptions:{store,catalog,registry,identity:()=>f.id,
      now:()=>soloTime,import:false,overlay:false,eventTarget:new EventTarget(),setInterval:()=>0,clearInterval(){}}};
    const active=startSo(game);t.after(()=>active.dispose());await active.ready;
    const solo=createSoloKiteFeats({store,accountId:f.id,policy,catalog,so:()=>active,now:()=>soloTime,position:()=>game.pState.pos,
      environment:()=>({hour:c.hour,weather:{state:'clear',wind:c.wind,precipitation:0,windVector:{x:1,z:.3}}}),owned:()=>1});
    const models=[];
    for(const item of name==='recovery'?['life2_kite_song','life2_kite_phuong','life2_kite_sao']:['life2_kite_song']){
      const input=trace(name),b=beginBody({kiteItem:item}),serverBegin=await f.api.begin(f.id,b),soloBegin=await solo.begin(b);
      assert.equal(soloBegin.ok,true,JSON.stringify(soloBegin));f.advance(input.length/2*50);soloTime=f.now();
      const a=await f.api.end(f.id,endBody(serverBegin.data,input)),s=await solo.end(endBody(soloBegin.data,input));
      assert.equal(s.ok,true,JSON.stringify(s));assert.deepEqual(s.data.ids,a.data.ids,name);
      const expected=replayKiteFlight(policy,serverBegin.data,input,{qualifiedModels:models});assert.deepEqual(a.data.ids,expected.ids);a.data.ids.forEach(id=>union.add(id));
      if(expected.qualifiedModel)models.push(expected.qualifiedModel);
      for(const id of a.data.ids){assert.equal((await f.db.one('SELECT entry FROM v2_so_entry WHERE account_id=$1 AND entry_id=$2',[f.id,id])).entry.state,'confirmed');assert.equal(active.state.entries[id].state,'confirmed');}
      f.setTime(c.t0);soloTime=c.t0;
    }
    // Each exact/minus-one threshold trace also crosses BOTH real adapters.
    for(const [id,n]of Object.entries(c.expectedSamples??{}))for(const count of [n-1,n]){
      f.setTime(c.t0);soloTime=c.t0;
      const input=trace(name).slice(0,count*2),body=beginBody(),a=await f.api.begin(f.id,body),s=await solo.begin(body);
      f.advance(count*50);soloTime=f.now();
      const ar=await f.api.end(f.id,endBody(a.data,input)),sr=await solo.end(endBody(s.data,input));
      assert.equal(sr.ok,true,JSON.stringify(sr));assert.deepEqual(sr.data.ids,ar.data.ids,name+':'+id+':'+count);
      assert.equal(ar.data.ids.includes('so.dieu.'+id),count===n);
    }
    assert.equal((await soHttp(f.so).albumList(f.id)).photos.length,0);assert.deepEqual((await f.so.state(f.id)).rewards.frames,(await active.backend.state()).data.rewards.frames);
  }
  assert.equal(union.size,10);
});

test('KF1b account/pose/session/sky/model/positive ownership precede replay; exact begin keys and durable idempotent attempt',async()=>{
  const f=await fixture();
  for(const extra of ['weather','hour','anchor','earnedIds','modelId','accountId','peerIntervals','t0'])await assert.rejects(f.api.begin(f.id,{...beginBody(),[extra]:{}}),/invalid_request/);
  const pose=f.pose;
  for(const change of [{age:2501},{age:-1},{mode:7},{sessionId:''},{x:999999}]){
    f.setPose({...pose,...change});await assert.rejects(f.api.begin(f.id,beginBody()),change.x?/kite_field_required/:/position_unavailable/);
  }
  f.setPose(pose);f.setSky({state:'showers',wind:.1,precipitation:.5});await assert.rejects(f.api.begin(f.id,beginBody()),/kite_weather_required/);
  f.setSky({state:'clear',wind:.1,precipitation:0});
  for(const quantity of [0,-1]){
    if(quantity===-1)break; // legacy table rejects negative stock independently
    await f.db.query('UPDATE life2_items SET quantity=$2 WHERE account_id=$1',[f.id,quantity]);await assert.rejects(f.api.begin(f.id,beginBody()),/gear_required/);
  }
  await f.db.query('UPDATE life2_items SET quantity=1 WHERE account_id=$1',[f.id]);
  await assert.rejects(f.api.begin(f.id,beginBody({kiteItem:'so.dieu.dk04'})),/gear_required/);
  const body=beginBody(),one=await f.api.begin(f.id,body);assert.deepEqual(await f.api.begin(f.id,body),one);assert.equal(await count(f,'v2_kf1_kite_flight'),1);
  await assert.rejects(f.api.begin(f.id,{...body,kiteItem:'life2_kite_phuong'}),/idempotency_conflict/);
  await assert.rejects(f.api.begin(f.id,beginBody()),/flight_open/);
  assert.deepEqual(one.data.anchor,{x:f.spot.x,y:0,z:f.spot.z});assert.equal(one.data.modelId,'so.dieu.dk01');
});

test('KF1b malformed/extra/oversized int8/canonical/count trace failures close attempts; no extension by retry',async()=>{
  for(const mutate of [b=>({...b,packed:'!!!!'}),b=>({...b,packed:'AAAA',sampleCount:1}),b=>({...b,packed:'fwA=',sampleCount:1}),
    b=>({...b,packed:'AAA=',sampleCount:2}),b=>({...b,weather:{wind:.1}}),b=>({...b,reason:'button'})]){
    const f=await fixture(),input=trace().slice(0,800),b=await f.api.begin(f.id,beginBody());f.advance(20000);
    const changed=mutate(endBody(b.data,input));f.setTime(changed.sampleCount*50);
    await assert.rejects(f.api.end(f.id,changed),/invalid_trace/);
    await assert.rejects(f.api.end(f.id,endBody(b.data,input)),/idempotency_conflict/);
    assert.equal(await count(f,'v2_kf1_kite_feat'),0);assert.equal(f.events.length,0);
  }
  const f=await fixture(),b=await f.api.begin(f.id,beginBody());
  await assert.rejects(f.api.end(f.id,{...endBody(b.data,new Int8Array()),packed:'A'.repeat(41000)}),/invalid_request/);
});

test('KF1b elapsed, stale/foreign session and ownership changes fail closed; retries conflict and old begin cannot reopen',async()=>{
  const f=await fixture(),input=trace().slice(0,800),body=beginBody(),b=await f.api.begin(f.id,body);
  const other=await fixture();await assert.rejects(f.api.end(other.id,endBody(b.data,input)),/not_found/);
  f.advance(23000);await assert.rejects(f.api.end(f.id,endBody(b.data,input)),/elapsed_mismatch/);
  await assert.rejects(f.api.end(f.id,endBody(b.data,input)),/elapsed_mismatch/);await assert.rejects(f.api.begin(f.id,body),/idempotency_conflict/);
  const expired=await fixture(),request=beginBody(),old=await expired.api.begin(expired.id,request);expired.advance(600001);
  await assert.rejects(expired.api.begin(expired.id,request),/flight_expired/);await assert.rejects(expired.api.end(expired.id,endBody(old.data,input)),/idempotency_conflict/);
  assert.equal(await count(f,'v2_kf1_kite_feat'),0);
  for(const change of [{age:2501},{sessionId:randomUUID()},{unowned:true}]){
    const bad=await fixture(),b=await bad.api.begin(bad.id,beginBody()),oldPose=bad.pose;bad.advance(20000);
    if(change.unowned)await bad.db.query('UPDATE life2_items SET quantity=0 WHERE account_id=$1',[bad.id]);else bad.setPose({...oldPose,...change});
    const error=change.age?/position_unavailable/:change.sessionId?/session_mismatch/:/gear_required/;
    await assert.rejects(bad.api.end(bad.id,endBody(b.data,input)),error);
    bad.setPose(oldPose);await bad.db.query('UPDATE life2_items SET quantity=1 WHERE account_id=$1',[bad.id]);
    await assert.rejects(bad.api.end(bad.id,endBody(b.data,input)),error);assert.equal(await count(bad,'v2_kf1_kite_feat'),0);
  }
});

test('KF1b concurrent ends/restart store one immutable verdict/hash; G16 callbacks precede facts; no precommit or duplicate rewards/timestamps',async()=>{
  const f=await fixture(),input=trace().slice(0,900),b=await f.api.begin(f.id,beginBody());f.advance(input.length/2*50);
  const body=endBody(b.data,input),results=await Promise.all(Array.from({length:6},()=>f.api.end(f.id,body)));
  for(const r of results)assert.deepEqual(r,results[0]);
  assert.equal(await count(f,'v2_kf1_kite_flight'),1);assert.equal(await count(f,'v2_kf1_kite_feat'),results[0].data.ids.length);
  const kinds=f.events.map(e=>e.kind),first=kinds.indexOf('v2.kite.feat');assert.ok(first>0);assert.ok(kinds.slice(0,first).every(k=>k==='v2.so.confirmed'));assert.ok(kinds.slice(first).every(k=>k==='v2.kite.feat'));
  const snapshot=(await f.db.query('SELECT * FROM v2_kf1_kite_feat WHERE account_id=$1',[f.id])).rows;
  const restarted=createKiteFeats(f.options);assert.deepEqual(await restarted.end(f.id,body),results[0]);assert.deepEqual((await f.db.query('SELECT * FROM v2_kf1_kite_feat WHERE account_id=$1',[f.id])).rows,snapshot);
  const row=await f.db.one('SELECT * FROM v2_kf1_kite_flight WHERE account_id=$1',[f.id]);assert.match(row.trace_hash,/^[a-f0-9]{64}$/);assert.ok(JSON.stringify(row.verdict).length<2048);assert.equal(row.packed,undefined);
  await assert.rejects(restarted.end(f.id,{...body,reason:'landed'}),/idempotency_conflict/);
  await assert.rejects(f.db.query('UPDATE v2_kf1_kite_flight SET t0=t0+1 WHERE account_id=$1',[f.id]),/immutable_kite_flight/);
  // NX201 rewards emit their own Sổ model callbacks; count feat callbacks and facts separately.
  const featCallbacks=f.events.filter(e=>e.kind==='v2.so.confirmed'&&results[0].data.ids.includes(e.payload.entryId));
  assert.deepEqual(featCallbacks.map(e=>e.payload.entryId).sort(),[...results[0].data.ids].sort());
  assert.equal(f.events.filter(e=>e.kind==='v2.kite.feat').length,results[0].data.ids.length);
});

test('KF1b rollback discards staged real G16 writes, models, callbacks and facts; pending provider reconciles without repeating facts',async()=>{
  const f=await fixture(),input=trace().slice(0,900),b=await f.api.begin(f.id,beginBody());f.advance(input.length/2*50);let calls=0;
  f.setSo({async confirm(...args){const r=await f.so.confirm(...args);calls++;if(calls===2)throw Error('injected rollback');return r;}});
  await assert.rejects(f.api.end(f.id,endBody(b.data,input)),/injected rollback/);
  for(const table of ['v2_kf1_kite_feat','v2_kf1_kite_model','v2_so_entry','v2_so_reward'])assert.equal(await count(f,table),0);
  assert.equal(f.events.length,0);assert.equal((await f.db.one('SELECT ended_at FROM v2_kf1_kite_flight WHERE account_id=$1',[f.id])).ended_at,null);
  f.setSo(null);const result=await f.api.end(f.id,endBody(b.data,input));assert.equal(result.ok,true);
  assert.equal(f.events.filter(e=>e.kind==='v2.kite.feat').length,result.data.ids.length);assert.ok((await f.api.state(f.id)).data.feats.every(r=>r.soPending));
  const earned=(await f.api.state(f.id)).data.feats.map(r=>r.earnedAt);f.setSo(f.so);const state=await f.api.state(f.id);
  assert.ok(state.data.feats.every(r=>!r.soPending));assert.deepEqual(state.data.feats.map(r=>r.earnedAt),earned);await f.api.state(f.id);
  assert.equal(f.events.filter(e=>e.kind==='v2.kite.feat').length,result.data.ids.length);
});

test('KF1b real G16 existing Album JPEG/metadata, earned frame and inventory survive flight and receipt replay',async()=>{
  const f=await fixture(),http=soHttp(f.so),photoId=randomUUID();
  // Original uniform grayscale JPEG, test-only prior Album content.
  const jpeg=(w,h)=>{
    const table=k=>[k,1,...Array(15).fill(0),0],bits=2*Math.ceil(w/8)*Math.ceil(h/8),entropy=Buffer.alloc(Math.ceil(bits/8));
    if(bits%8)entropy[entropy.length-1]=(1<<(8-bits%8))-1;
    return Buffer.concat([Buffer.from([255,216,255,219,0,67,0,...Array(64).fill(1),255,192,0,11,8,h>>8,h&255,w>>8,w&255,1,1,17,0,
      255,196,0,38,...table(0),...table(16),255,218,0,8,1,1,0,0,63,0]),entropy,Buffer.from([255,217])]).toString('base64');
  };
  const shot={capturedAtMs:f.now(),width:320,height:240,position:{x:f.pose.x,y:0,z:f.pose.z},
    camera:{x:f.pose.x,y:2,z:f.pose.z,qx:0,qy:0,qz:0,qw:1,fov:60},landmarkId:null,tags:[]};
  await http.albumPost(f.id,{requestId:randomUUID(),photoId,shot,image:jpeg(320,240),tile:jpeg(160,160)});
  await f.so.confirm(f.id,'so.ca.ca01',{kind:'catch',weightG:2400});
  const album=(await f.db.query('SELECT * FROM v2_so_album WHERE account_id=$1',[f.id])).rows;
  const frames=(await f.so.state(f.id)).rewards.frames,items=(await f.db.query('SELECT * FROM life2_items WHERE account_id=$1 ORDER BY item_id',[f.id])).rows;
  assert.ok(frames.includes('ca_ky_luc'));assert.equal(album.length,1);
  const done=await flight(f);await f.api.end(f.id,done.body);await f.api.state(f.id);
  assert.deepEqual((await f.db.query('SELECT * FROM v2_so_album WHERE account_id=$1',[f.id])).rows,album);
  assert.deepEqual((await f.so.state(f.id)).rewards.frames,frames);
  assert.deepEqual((await f.db.query('SELECT * FROM life2_items WHERE account_id=$1 ORDER BY item_id',[f.id])).rows,items);
  assert.equal((await http.albumList(f.id)).photos[0].id,photoId);
});

test('KF1b trusted other-account same-spot flight intervals are clamped to lifetime and session, never caller peers',async()=>{
  const f=await fixture({spotId:'river'}),peer=await fixture({spotId:'river'});peer.setPose({...peer.pose,x:f.pose.x+10,z:f.pose.z});
  const positions=id=>id===f.id?f.pose:id===peer.id?peer.pose:null;
  const options={...f.options,position:positions,activityIntervals:(id,fromMs,toMs)=>[{fromMs,toMs}]};
  const service=createKiteFeats(options),peerService=createKiteFeats({...peer.options,position:positions});
  const other=await peerService.begin(peer.id,beginBody({spotId:'river'})),own=await service.begin(f.id,beginBody({spotId:'river'}));
  const input=trace().slice(0,900);f.advance(22500);peer.advance(22500);
  const ended=await service.end(f.id,endBody(own.data,input));assert.ok(ended.data.ids.includes('so.dieu.dt05'));
  // Ending or disconnecting the companion preserves its already accepted
  // history, but the receipt lifetime must truncate every later sample.
  const past=await fixture({spotId:'river'}),pastApi=createKiteFeats({...past.options,position:id=>id===past.id?past.pose:null,
    activityIntervals:(_id,fromMs,toMs)=>[{fromMs,toMs}]});
  const beforeStop=await pastApi.begin(past.id,beginBody({spotId:'river'}));
  await peerService.abortSession(peer.id,peer.pose.sessionId);
  past.advance(22500);assert.ok((await pastApi.end(past.id,endBody(beforeStop.data,input))).data.ids.includes('so.dieu.dt05'));
  const gap=await fixture({spotId:'river'}),gapApi=createKiteFeats({...gap.options,position:id=>id===gap.id?gap.pose:id===peer.id?peer.pose:null,
    activityIntervals:()=>[{fromMs:0,toMs:12000},{fromMs:12050,toMs:22000}]});
  const g=await gapApi.begin(gap.id,beginBody({spotId:'river'}));gap.advance(22500);const gr=await gapApi.end(gap.id,endBody(g.data,input));assert.equal(gr.data.ids.includes('so.dieu.dt05'),false);
  await assert.rejects(peerService.end(peer.id,endBody(other.data,input)),/idempotency_conflict/);
});

test('KF1b migration241 applies/reruns with RLS, account cascade/tombstone and bounded receipt in public/game schemas',async()=>{
  for(const schema of ['public','game']){
    const target=await createDb({driver:'pglite',pgliteDir:'memory'});
    try{
      if(schema==='game'){await target.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp;');target.schema='game';}
      const first=await migrate(target);assert.ok(first.applied.includes('241_kite_feats.sql'));assert.deepEqual((await migrate(target)).applied,[]);
      for(const row of (await target.query('SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class WHERE relname=ANY($1)',[tables])).rows){assert.equal(row.relrowsecurity,true);assert.equal(row.relforcerowsecurity,schema==='game');}
      for(const physical of [true,false]){
        const f=await fixture({database:target});await flight(f);for(const table of tables)assert.ok(await count(f,table)>0);
        if(physical)await target.query('DELETE FROM accounts WHERE id=$1',[f.id]);else await target.query("UPDATE accounts SET status='deleted' WHERE id=$1",[f.id]);
        for(const table of tables)assert.equal(await count(f,table),0);
        await assert.rejects(f.api.begin(f.id,beginBody()),/not_eligible/);
      }
    }finally{await target.close();}
  }
});

test('KF1b account tombstone serializes before/after an in-flight writer and never resurrects deleted data',async()=>{
  for(const writerFirst of [true,false]){
    const f=await fixture(),input=trace().slice(0,900),b=await f.api.begin(f.id,beginBody());f.advance(22500);
    const work=()=>f.api.end(f.id,endBody(b.data,input)),erase=()=>f.db.query("UPDATE accounts SET status='deleted' WHERE id=$1",[f.id]);
    const results=await Promise.allSettled(writerFirst?[work(),erase()]:[erase(),work()]);assert.equal(results[writerFirst?1:0].status,'fulfilled');
    for(const table of tables)assert.equal(await count(f,table),0);await assert.rejects(work(),/not_eligible/);
  }
});
