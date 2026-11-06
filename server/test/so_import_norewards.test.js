import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createSo,importLegacySo} from '../src/game/so.js';
import {LEGACY_MAPS} from '../../js/shared/v2/ids.js';
import {confirmEntry} from '../../js/shared/v2/so.js';

const at=Date.parse('2026-11-06T03:00:00Z'),now=()=>at;
const ids=Object.values(LEGACY_MAPS.passport).sort();
async function fixture(t) {
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});
  t.after(()=>db.close());
  await migrate(db);
  return db;
}
async function seedPassport(db) {
  const {id}=await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id");
  await db.query('INSERT INTO passport_stamps(account_id,landmark_id) SELECT $1,unnest($2::text[])',[id,Object.keys(LEGACY_MAPS.passport)]);
  return id;
}
const rewards=(db,id)=>db.query('SELECT kind,reward_id,data FROM v2_so_reward WHERE account_id=$1 ORDER BY kind,reward_id',[id]).then(r=>r.rows);
async function entries(db,id) {
  return Object.fromEntries((await db.query('SELECT entry_id,entry FROM v2_so_entry WHERE account_id=$1 ORDER BY entry_id',[id])).rows.map(r=>[r.entry_id,r.entry]));
}

test('G21F noRewards imports legacy confirmations only; normal Sổ state later derives and persists rewards',async t=>{
  const db=await fixture(t),id=await seedPassport(db);
  const result=await db.tx(q=>importLegacySo({...q,query(sql,args){
    assert.doesNotMatch(sql,/\bv2_so_reward\b/i);
    return q.query(sql,args);
  }},id,{now,noRewards:true}));
  assert.deepEqual(result,{added:ids,kept:[],unmapped:[]});
  // G0 consumes the legacy proof; its persisted DTO does not include proof fields.
  const expected=ids.reduce((state,entryId)=>confirmEntry(state,entryId,{kind:'legacy',serverConfirmed:true,atMs:at}),{entries:{}}).entries;
  assert.deepEqual(await entries(db,id),expected);
  assert.deepEqual(await rewards(db,id),[]);
  const again=await db.tx(q=>importLegacySo({...q,query(sql,args){
    assert.doesNotMatch(sql,/^\s*(?:INSERT|UPDATE|DELETE)\b/i);
    return q.query(sql,args);
  }},id,{now:()=>at+1000,noRewards:true}));
  assert.deepEqual(again,{added:[],kept:ids,unmapped:[]});
  assert.deepEqual(await rewards(db,id),[]);
  const service=createSo({db,now,bus:{emit(){assert.fail('already confirmed imports must not emit again');}}});
  const state=await service.state(id),stored=await rewards(db,id);
  assert.deepEqual(state.entries,expected);
  assert.equal(stored.length,6);
  assert.equal(stored.filter(r=>r.kind==='frame').length,5);
  assert.equal(stored.filter(r=>r.kind==='title').length,1);
  assert.deepEqual(stored.filter(r=>r.kind==='frame').map(r=>r.reward_id),[...state.rewards.frames].sort());
  assert.deepEqual(stored.filter(r=>r.kind==='title').map(r=>r.reward_id),[...state.rewards.titles].sort());
  await service.state(id);
  assert.deepEqual(await rewards(db,id),stored);
});

test('G21F default and explicit noRewards false preserve legacy reward grants',async t=>{
  const db=await fixture(t);
  for (const options of [{now},{now,noRewards:false}]) {
    const id=await seedPassport(db),result=await db.tx(q=>importLegacySo(q,id,options));
    assert.deepEqual(result,{added:ids,kept:[],unmapped:[]});
    assert.equal(Object.keys(await entries(db,id)).length,14);
    const stored=await rewards(db,id);
    assert.equal(stored.length,6);
    assert.equal(stored.filter(r=>r.kind==='frame').length,5);
    assert.equal(stored.filter(r=>r.kind==='title').length,1);
    const again=await db.tx(q=>importLegacySo(q,id,options));
    assert.deepEqual(again,{added:[],kept:ids,unmapped:[]});
    assert.deepEqual(await rewards(db,id),stored);
  }
});
