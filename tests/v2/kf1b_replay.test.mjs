import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createKiteFeatTracker,replayKiteFlight,kitePartner,kiteEnvironment,kiteModelForItem,kiteQuantize,encodeKiteTrace,decodeKiteTrace,validateKiteEnd} from '../../js/shared/v2/collectibles/kite_feats.js';
import {KITE_FEAT_IDS,KITE_MODEL_IDS} from '../../js/shared/v2/collectibles/ids.js';
import {kiteSpotById} from '../../js/shared/kite_spots.js';
import {kiteWind} from '../../js/shared/kite.js';
import {createKiteState,launchKite,stepKite,kitePosition,resolveKite} from '../../js/hobby/kite_sim.js';
import {loadSoCatalog} from '../../server/src/game/so.js';

const policy=JSON.parse(fs.readFileSync(new URL('../../content/v2/collectibles/kite_policy.json',import.meta.url)));
const cases=JSON.parse(fs.readFileSync(new URL('./fixtures/kf1b_traces.json',import.meta.url))).cases;
const idsuffix=id=>'so.dieu.'+id;
const has=(v,id)=>v.ids.includes(idsuffix(id));
function fixture(name='steady',patch={}){
  const c=cases[name],spot=kiteSpotById(patch.spotId??'square');
  const flight={flightId:crypto.randomUUID(),requestId:crypto.randomUUID(),accountId:'self',spotId:spot.id,kiteItem:'life2_kite_song',modelId:'so.dieu.dk01',
    t0:c.t0,anchor:{x:spot.x,y:0,z:spot.z},environment:kiteEnvironment(c.hour,{state:'clear',wind:c.wind,precipitation:0,windVector:{x:1,z:.3}}),...patch};
  const input=new Int8Array(c.runs.reduce((n,r)=>n+r[0],0)*2);let n=0;
  for(const [count,s,l]of c.runs)for(let i=0;i<count;i++){input[n++]=s;input[n++]=l;}
  return {flight,input};
}
const replay=(f,input=f.input,options={})=>replayKiteFlight(policy,f.flight,input,options);

test('KF1b policy preserves released numeric values and provenance; all14 model identities map by legacy, not order',()=>{
  assert.equal(policy.provenance.ownerQuote,'Đồng ý hết');assert.equal(policy.provenance.approvedOn,'2026-11-06');
  assert.equal(policy.replay.maxSamples,12000);assert.equal(policy.replay.maxBodyBytes,40960);
  const catalog=loadSoCatalog(),models=catalog.rows.filter(r=>r.page==='dieu'&&r.kind==='model');
  assert.deepEqual(models.map(r=>r.id),KITE_MODEL_IDS);assert.equal(models.length,14);
  for(const [item,model]of [['life2_kite_song','so.dieu.dk01'],['life2_kite_phuong','so.dieu.dk02'],['life2_kite_sao','so.dieu.dk03'],
    ['life2_kite_dk04','so.dieu.dk04'],['life2_kite_dk05','so.dieu.dk05'],['life2_kite_dk06','so.dieu.dk06'],
    ['life2_kite_dk07','so.dieu.dk07'],['life2_kite_dk08','so.dieu.dk08']])assert.equal(kiteModelForItem(catalog,item),model);
  assert.equal(kiteModelForItem(catalog,'so.dieu.dk04'),null);
  assert.equal(catalog.rows.length,362);assert.equal(models.filter(r=>r.legacy).length,8);
});

for(const [id,name]of [['dt01','steady'],['dt02','steady'],['dt03','turn'],['dt04','recovery'],['dt05','steady'],['dt06','steady'],['dt07','steady']]){
  test(`KF1b ${id}: actual replay positive, threshold-minus-one interval, new-launch reset`,()=>{
    const f=fixture(name),full=replay(f);assert.ok(has(full,id));
    const at=cases[name].expectedSamples[id];assert.equal(full.atSamples[idsuffix(id)],at);
    const prefix=f.input.slice(0,at*2);
    assert.ok(has(replay(f,prefix),id));assert.equal(has(replay(f,prefix.slice(0,-2)),id),false);
    const t=createKiteFeatTracker(policy).launch(f.flight);
    const run=()=>{for(let i=0;i<prefix.length-2;i+=2)assert.equal(t.step(prefix[i],prefix[i+1]),true);};
    run();assert.equal(t.provisional.includes(idsuffix(id)),false);
    t.launch({...f.flight,t0:f.flight.t0});run();assert.equal(t.provisional.includes(idsuffix(id)),false);
  });
}

test('KF1b dt08: exactly three distinct owned catalog models qualify across dt01-level replays; repeats/short launches do not',()=>{
  const f=fixture(),at=replay(f).atSamples['so.dieu.dt01'],trace=f.input.slice(0,at*2),models=[];
  for(const model of ['so.dieu.dk01','so.dieu.dk02','so.dieu.dk03']){
    const flight={...f.flight,modelId:model};
    const before=replayKiteFlight(policy,flight,trace.slice(0,-2),{qualifiedModels:models});
    assert.equal(before.qualifiedModel,null);assert.equal(has(before,'dt08'),false);
    const r=replayKiteFlight(policy,flight,trace,{qualifiedModels:models});
    assert.equal(has(r,'dt08'),models.length===2);models.push(r.qualifiedModel);
  }
  assert.equal(has(replay(f,trace,{qualifiedModels:[models[0],models[0]]}),'dt08'),false);
  assert.equal(has(replay(f,trace,{qualifiedModels:['unknown',models[0],models[1]]}),'dt08'),false);
});

test('KF1b dt09: exact player stop at line8, one sample above8 fails; automatic/teardown is never an own stop',()=>{
  const f=fixture('stop');assert.ok(has(replay(f),'dt09'));assert.equal(has(replay(f,f.input.slice(0,-2)),'dt09'),false);
  for(const reason of ['landed','tangled','cap','abort'])assert.equal(has(replay(f,f.input,{reason}),'dt09'),false);
  const short=fixture();assert.equal(has(replay(short,short.input.slice(0,100)),'dt09'),false);
  const t=createKiteFeatTracker(policy).launch(f.flight);for(let i=0;i<f.input.length;i+=2)t.step(f.input[i],f.input[i+1]);
  assert.ok(Math.abs(t.state.L-8)<1e-8);t.launch(f.flight);assert.equal(has(t.finish('stop'),'dt09'),false);
});

test('KF1b dt10: committed spot inset exactly10m qualifies with dt01; inset below10m and interrupted dt01 fail',()=>{
  const f=fixture(),s=kiteSpotById('square'),at=replay(f).atSamples['so.dieu.dt01'],trace=f.input.slice(0,at*2);
  const edge={...f,flight:{...f.flight,anchor:{...f.flight.anchor,x:s.x+s.r-10}}};
  assert.ok(has(replay(edge,trace),'dt10'));
  assert.equal(has(replay({...edge,flight:{...edge.flight,anchor:{...edge.flight.anchor,x:edge.flight.anchor.x+.001}}},trace),'dt10'),false);
  assert.equal(has(replay(edge,trace.slice(0,-2)),'dt10'),false);
  const t=createKiteFeatTracker(policy).launch(edge.flight);for(let i=0;i<trace.length-2;i+=2)t.step(trace[i],trace[i+1]);t.launch(edge.flight);
  assert.equal(has(t.finish('stop'),'dt10'),false);
});

test('KF1b uninterrupted windows do not add disconnected stable/light/heading time',()=>{
  assert.equal(has(replay(fixture('stable_reset')),'dt01'),false);
  assert.equal(has(replay(fixture('pair_reset')),'dt05'),false);
  const f=fixture('light_reset'),states=[];const r=replay(f,f.input,{onSample:s=>states.push(s)});
  let total=0,max=0,win=0;for(let i=1;i<states.length;i++){
    if(states[i-1].mode==='flying'&&states[i].mode==='flying'&&states[i-1].altitude>=10&&states[i].altitude>=10){win++;total++;max=Math.max(max,win);}else win=0;
  }
  assert.ok(total>=400);assert.ok(max<400);assert.equal(has(r,'dt06'),false);
  const h=fixture('heading_reset');assert.equal(has(replay(h),'dt02'),false);
});

test('KF1b practice partner boundary/sky/spot/range and peer gaps cannot accrue dt05',()=>{
  const s=kiteSpotById('square'),weather={state:'clear',wind:.1,precipitation:0,windVector:{x:1,z:.3}};
  for(const hour of [8,10,17.9999]){
    const p=kitePartner(s,0,hour,weather);assert.ok(p);assert.ok(Math.abs(Math.hypot(p.x-s.x,p.z-s.z)-10)<1e-9);
    assert.ok(Math.abs((p.x-s.x)*weather.windVector.x+(p.z-s.z)*weather.windVector.z)<1e-9);
  }
  for(const hour of [7.99999,18,23])assert.equal(kitePartner(s,0,hour,weather),null);
  for(const id of ['square','bai_ven_song_cam_1','bai_ven_song_cam_2','bai_ven_song_cam_3','bai_ven_song_cam_4'])assert.ok(kitePartner(id,0,8,weather));
  assert.equal(kitePartner('river',0,10,weather),null);assert.equal(kitePartner(s,0,10,{...weather,state:'showers'}),null);
  assert.equal(kitePartner(s,0,10,{...weather,precipitation:.15001}),null);
  const f=fixture(),at=replay(f).atSamples['so.dieu.dt05'],trace=f.input.slice(0,at*2);
  const boundary={...f,flight:{...f.flight,environment:kiteEnvironment(18-(at-.5)*50*24/7175000,weather)}};
  assert.equal(has(replay(boundary,trace),'dt05'),false);
  const far={...f,flight:{...f.flight,anchor:{...f.flight.anchor,x:f.flight.anchor.x+100}}};assert.equal(has(replay(far,trace),'dt05'),false);
  const peerFlight={...f.flight,spotId:'river',anchor:{...f.flight.anchor,x:-1000,z:0}};
  const peer={accountId:'other',spotId:'river',anchor:{x:-990,z:0},fromMs:0,toMs:100000};
  const run=peers=>replayKiteFlight(policy,peerFlight,trace,{peerIntervals:peers});
  assert.ok(has(run([peer]),'dt05'));
  for(const change of [{accountId:'self'},{spotId:'square'},{anchor:{x:-996.001,z:0}},{anchor:{x:-959.999,z:0}}])assert.equal(has(run([{...peer,...change}]),'dt05'),false);
  assert.equal(has(run([{...peer,toMs:12000},{...peer,fromMs:12050}]),'dt05'),false);
  assert.ok(has(run([{...peer,anchor:{x:-996,z:0}}]),'dt05'));assert.ok(has(run([{...peer,anchor:{x:-960,z:0}}]),'dt05'));
});

test('KF1b replay reuses legacy physics byte-for-byte with documented fixed left hand; no experience-event input',()=>{
  const f=fixture(),tracker=createKiteFeatTracker(policy).launch(f.flight),hand=tracker.hand;
  assert.deepEqual(hand,{x:-5.443880335933925,y:1.55,z:91.06348952070252});
  const state=createKiteState(),wind={};launchKite(state);
  for(let i=0;i<500;i++){
    kiteWind(f.flight.t0+i*50,f.flight.environment.weather,10+i*50*24/7175000,0,wind);
    stepKite(state,.05,wind.ms,f.input[i*2]/100,f.input[i*2+1]/100);kitePosition(state,wind,hand);resolveKite(state,.05,0,-Infinity);
    tracker.step(f.input[i*2],f.input[i*2+1]);assert.ok(Math.abs(tracker.state.altitude-state.altitude)<1e-10);
  }
  const fresh=createKiteFeatTracker(policy).launch(f.flight);assert.deepEqual(fresh.finish('stop').ids,[]);
  assert.equal(typeof fresh.onExperience,'undefined');
});

test('KF1b canonical interleaved int8 trace, signed quantization, cap and malformed/reordered control validation',()=>{
  assert.deepEqual([-2,-.555,.555,2,NaN].map(kiteQuantize),[-100,-56,56,100,0]);
  const bytes=new Int8Array([-100,100,0,-1,50,-50]);const packed=encodeKiteTrace(bytes,3);assert.deepEqual(decodeKiteTrace(packed,3),bytes);
  for(const p of [packed+'\n',packed.replace(/.$/,'!'),'AAAAA','AB==','/w=='])assert.throws(()=>decodeKiteTrace(p,3));
  assert.throws(()=>decodeKiteTrace(btoa(String.fromCharCode(127,0)),1));
  const cap=encodeKiteTrace(new Int8Array(24000),12000);assert.equal(cap.length,32000);
  const body={flightId:crypto.randomUUID(),packed:cap,sampleCount:12000,reason:'cap'};
  assert.equal(validateKiteEnd(body),true);assert.equal(validateKiteEnd({...body,weather:{}}),false);assert.ok(JSON.stringify(body).length<40960);
  assert.throws(()=>decodeKiteTrace(cap,12001));
  const f=fixture('stop'),reordered=new Int8Array(f.input);for(let i=0;i<reordered.length;i+=2)[reordered[i],reordered[i+1]]=[reordered[i+1],reordered[i]];
  assert.throws(()=>replay(f,reordered),/trace_after_landing/);
  assert.equal(KITE_FEAT_IDS.length,10);
});
