import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildSoCatalog} from '../../js/shared/v2/so16/catalog.js';
import {createSoloSo} from '../../js/v2/solo/so.js';
import {createMemorySoloStore} from './harness.mjs';

const modules=async()=>({...await import('../../js/shared/v2/collectibles/ids.js'),...await import('../../js/shared/v2/collectibles/proof.js')});
const json=file=>JSON.parse(fs.readFileSync(new URL('../../content/v2/'+file,import.meta.url),'utf8').replaceAll('\r\n','\n'));
function catalog(){
  const get=name=>json('so16/'+name+'.json');
  return buildSoCatalog({index:json('so_index.json'),rows16:get('rows'),overlay:get('overlay'),missions:get('missions_src'),kites:get('kites_extra'),
    art:{...get('art'),layout:get('layout'),frames:get('frames'),rewards:get('rewards')}});
}
const error={ok:false,code:'invalid_collectible_proof'};
const key='hp3d.v2.so.v1';

test('KF1a proof formats exactly the server and solo DTO table for all 40 collectible IDs',async()=>{
  const {KITE_FEAT_IDS,RARE_ITEM_IDS,collectibleProof}=await modules();
  assert.equal(Object.isFrozen(collectibleProof),true);
  for(const [ids,kind] of [[KITE_FEAT_IDS,'flight_feat'],[RARE_ITEM_IDS,'find']])for(const id of ids){
    const server=collectibleProof(id,{lane:'server'});
    assert.deepEqual(server,{kind});assert.equal(Object.isFrozen(server),true);
    assert.throws(()=>{server.atMs=0;},TypeError);
    for(const atMs of [0,1_790_000_000_000,Number.MAX_SAFE_INTEGER]){
      const solo=collectibleProof(id,{lane:'solo',atMs});
      assert.deepEqual(solo,{kind,serverConfirmed:true,atMs});
      assert.equal(Object.isFrozen(solo),true);
      assert.throws(()=>{solo.serverConfirmed=false;},TypeError);
    }
  }
});

test('KF1a proof rejects malformed options, lanes, times and unsupported IDs with its own error code',async()=>{
  const {KITE_FEAT_IDS,KITE_MODEL_IDS,RARE_ITEM_IDS,collectibleProof}=await modules();
  const id=KITE_FEAT_IDS[0];
  function rejects(entryId,options){
    let result;assert.doesNotThrow(()=>{result=collectibleProof(entryId,options);});
    assert.deepEqual(result,error);assert.equal(Object.isFrozen(result),true);
  }
  for(const options of [undefined,null,[],['server'],'server',0,true,()=>{},new Date(),new Map(),new Set(),{},
    {lane:'unknown'},{lane:null},{lane:1},{lane:'solo'},
    {lane:'server',atMs:undefined},{lane:'server',atMs:0},
    {lane:'server',serverConfirmed:true},{lane:'solo',atMs:0,extra:true},
    Object.create({lane:'server'}),Object.assign(Object.create({extra:true}),{lane:'server'}),
    {lane:'server',[Symbol('extra')]:true},Object.defineProperty({lane:'server'},'extra',{value:true}),
    {get lane(){throw Error('malformed options');}}])rejects(id,options);
  const revoked=Proxy.revocable({},{});revoked.revoke();rejects(id,revoked.proxy);
  for(const atMs of [undefined,null,-1,0.5,NaN,Infinity,-Infinity,'0',true,0n,Number.MAX_SAFE_INTEGER+1])rejects(id,{lane:'solo',atMs});
  for(const entryId of [null,undefined,42,{},[],new String(id),'dt1','dt01','r18','r18_khung_dieu_tre','so.dieu.dt1','so.rare.r18',
    'so.photos.m_opera','so.ca.ca01','so.am_thuc.mon01','so.landmarks.passport_opera','so.stories.cc01',...KITE_MODEL_IDS,
    ...Array.from({length:10},(_,i)=>'so.rare.flower_'+i)]){
    rejects(entryId,{lane:'server'});rejects(entryId,{lane:'solo',atMs:0});
  }
  for(const entryId of [id,RARE_ITEM_IDS[0]])assert.deepEqual(collectibleProof(entryId,{lane:'server'}),{kind:entryId===id?'flight_feat':'find'});
});

test('KF1a proof confirms all 40 through real solo G16 inside a synchronous shared store transaction',async t=>{
  const {KITE_FEAT_IDS,RARE_ITEM_IDS,collectibleProof}=await modules();
  const ids=[...KITE_FEAT_IDS,...RARE_ITEM_IDS],store=createMemorySoloStore(),cat=catalog();
  let clock=1_790_000_000_000;
  const solo=createSoloSo({store,catalog:cat,now:()=>clock});t.after(()=>solo.dispose());
  const promises=[];
  store.tx(tx=>{
    tx.set('kf1a.producer.evidence',ids);
    for(const id of ids)promises.push(solo.confirm(id,collectibleProof(id,{lane:'solo',atMs:clock})));
    assert.equal(Object.keys(tx.get(key).accounts.solo.entries).length,40);
  });
  for(const result of await Promise.all(promises))assert.equal(result.ok,true,JSON.stringify(result));
  const first=(await solo.state()).data;
  assert.deepEqual(Object.keys(first.entries),ids);
  for(const id of ids){assert.equal(first.entries[id].state,'confirmed');assert.equal(first.entries[id].confirmedAt,clock);}
  clock+=12345;
  for(const id of ids){
    const replay=await solo.confirm(id,collectibleProof(id,{lane:'solo',atMs:clock}));
    assert.equal(replay.ok,true);assert.equal(replay.data.entries[id].confirmedAt,first.entries[id].confirmedAt);
  }
  assert.deepEqual((await solo.state()).data.entries,first.entries);
  assert.deepEqual(first.evidence,{fishMaxG:{},missions:{}});
});

test('KF1a helper rejects models and flowers before G16 and real solo writes roll back with the producer',async t=>{
  const {KITE_FEAT_IDS,KITE_MODEL_IDS,collectibleProof}=await modules();
  const store=createMemorySoloStore(),solo=createSoloSo({store,catalog:catalog(),now:()=>123});
  t.after(()=>solo.dispose());let calls=0;
  const producer=id=>{
    const proof=collectibleProof(id,{lane:'solo',atMs:123});
    if(proof.ok===false)return proof;
    calls++;return solo.confirm(id,proof);
  };
  for(const id of [...KITE_MODEL_IDS,...Array.from({length:10},(_,i)=>'so.rare.flower_'+i)])assert.deepEqual(producer(id),error);
  assert.equal(calls,0);assert.equal(store.get(key),undefined);
  let pending;
  assert.throws(()=>store.tx(tx=>{
    tx.set('kf1a.producer.evidence',[KITE_FEAT_IDS[0]]);pending=producer(KITE_FEAT_IDS[0]);
    assert.equal(tx.get(key).accounts.solo.entries[KITE_FEAT_IDS[0]].state,'confirmed');
    throw Error('producer rollback');
  }),/producer rollback/);
  await pending;assert.equal(calls,1);
  assert.equal(store.get('kf1a.producer.evidence'),undefined);assert.equal(store.get(key),undefined);
  assert.deepEqual((await solo.state()).data.entries,{});
});
