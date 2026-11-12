import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,front} from '../../tests/v2/fixtures/g8_server.mjs';
import {REL_LEVELS} from '../../js/shared/v2/npc.js';
import {shopFingerprint,openDayCost} from '../../js/shared/v2/shop_sim.js';

const IDS=['npc.n02_chi_thao','npc.n04_chi_mai','npc.n21_chi_yen'];
const MIN=REL_LEVELS.find(row=>row.id==='tri_ky').min;
const withoutNames=value=>JSON.parse(JSON.stringify(value,(key,row)=>key==='helperNpcIds'?undefined:row));
async function prepare(t){
 const f=await fixture(t),id=await f.account();
 await f.cmd(id,'upgrade');await f.cmd(id,'upgrade');await f.cmd(id,'upgrade');
 await f.cmd(id,'claim',{lotId:front,hold:'rent'});await f.cmd(id,'helpers',{lotId:front,count:2});
 for(const [npc,points]of [[IDS[2],MIN],[IDS[0],MIN],[IDS[1],MIN-1]])
  await f.db.query('INSERT INTO v2_npc_rel(account_id,npc_id,points) VALUES($1,$2,$3)',[id,npc,points]);
 return {...f,id};
}
async function durable(f){
 const tables=['v2_shop4_holders','wallet_ledger','v2_till','v2_passive_day','v2_passive_credit','v2_shop4_commands','v2_player_rep_ledger'];
 return Object.fromEntries(await Promise.all(tables.map(async table=>[table,(await f.db.query('SELECT * FROM '+table)).rows])));
}

test('NX208 online names use holder relationships in q; every view lists sorted candidates; downgrade hides eligibility only',async t=>{
 const f=await prepare(t);
 assert.deepEqual((await f.shop.state(f.id)).helperCandidates,[IDS[0],IDS[2]]);
 const originalQuery=f.db.tx;let depth=0,relReads=0;
 f.db.tx=fn=>originalQuery(async q=>{
  const query=q.query.bind(q),wrapped=Object.create(q);
  wrapped.query=(sql,args)=>{if(/FROM v2_npc_rel/.test(sql)){assert.deepEqual(args,[f.id]);assert.ok(depth>0);relReads++;}return query(sql,args);};
  depth++;try{return await fn(wrapped);}finally{depth--;}
 });
 const response=await f.cmd(f.id,'helper_npcs',{lotId:front,npcIds:[IDS[2],IDS[0]]});
 assert.deepEqual(response.state.helperCandidates,[IDS[0],IDS[2]]);assert.deepEqual(response.state.places[0].helperNpcIds,[IDS[0],IDS[2]]);
 assert.equal(response.state.places[0].helpers,2);assert.ok(relReads>0);
 const before=await f.shop.state(f.id);assert.deepEqual(before.helperCandidates,[IDS[0],IDS[2]]);
 const body=f.body('helper_npcs',{lotId:front,npcIds:[IDS[0]]}),first=await f.shop.command(f.id,body);
 assert.deepEqual(await f.shop.command(f.id,body),first,'naming receipt replays exactly');
 const saved=await f.db.one('SELECT data FROM v2_shop4_holders WHERE lot_id=$1',[front]);
 await f.db.query('UPDATE v2_npc_rel SET points=$3 WHERE account_id=$1 AND npc_id=$2',[f.id,IDS[0],MIN-1]);
 const after=await f.shop.state(f.id);assert.deepEqual(after.helperCandidates,[IDS[2]]);assert.deepEqual(after.places[0].helperNpcIds,[IDS[0]]);
 assert.deepEqual(await f.db.one('SELECT data FROM v2_shop4_holders WHERE lot_id=$1',[front]),saved);
 const cost=view=>openDayCost(f.tables,{...view.places[0],placeKind:'front',level:view.level});assert.equal(cost(before),cost(after));
 await f.cmd(f.id,'release',{lotId:front});const claimed=await f.cmd(f.id,'claim',{lotId:front,hold:'rent'});
 assert.equal(claimed.state.places[0].helpers,0);assert.deepEqual(claimed.state.places[0].helperNpcIds,[]);
});

test('NX208 online rejects Than, overflow, duplicate/invalid ids and forged facts without any durable write',async t=>{
 const f=await prepare(t),other=await f.account();
 await f.db.query('INSERT INTO v2_npc_rel(account_id,npc_id,points) VALUES($1,$2,$3)',[other,IDS[1],MIN]);
 for(const [npcIds,error]of [[[IDS[1]],'helper_not_tri_ky'],[IDS,'helper_limit'],[[IDS[0],IDS[0]],'bad_request'],[['invalid'],'bad_request']]){
  const before=await durable(f);await assert.rejects(f.cmd(f.id,'helper_npcs',{lotId:front,npcIds}),new RegExp(error));assert.deepEqual(await durable(f),before,error);
 }
 const before=await durable(f);
 await assert.rejects(f.cmd(f.id,'helper_npcs',{lotId:front,npcIds:[IDS[1]],triKyNpcIds:IDS}),/bad_request/);assert.deepEqual(await durable(f),before);
 await assert.rejects(f.cmd(other,'helper_npcs',{lotId:front,npcIds:[IDS[1]]}),/not_owned/);assert.deepEqual(await durable(f),before);
});

test('NX208 online named and anonymous runs have identical wallet, till, passive usage, caps, stock and reputation',async t=>{
 const f=await prepare(t);
 for(const [kind,args]of [['menu',{lotId:front,shopType:'tra_da',price:3000}],['restock',{lotId:front,quantity:100}],['open',{lotId:front}]])await f.cmd(f.id,kind,args);
 const start=f.now(),snapshot=await durable(f);
 // Restore only fixture-owned tables to replay the same account, lot, receipts and clock.
 const restore=async()=>f.db.tx(async q=>{
  for(const table of ['v2_player_rep_ledger','v2_shop4_commands','v2_shop4_holders','v2_passive_credit','v2_till','v2_passive_day','wallet_ledger']){
   await q.query('DELETE FROM '+table);
   for(const row of snapshot[table]){
    const keys=Object.keys(row);await q.query('INSERT INTO '+table+'('+keys.join(',')+') VALUES('+keys.map((_,i)=>'$'+(i+1)).join(',')+')',keys.map(key=>row[key]));
   }
  }
  await q.query('DELETE FROM v2_shop4_open_days');await q.query('DELETE FROM v2_shop4_passive_days');
 });
 const observe=async()=>({view:await f.shop.state(f.id),wallet:(await f.db.query('SELECT account_id,idempotency_key,source,amount,balance FROM wallet_ledger ORDER BY id')).rows,
  till:(await f.db.query('SELECT * FROM v2_till ORDER BY account_id,bucket')).rows,
  passive:(await f.db.query('SELECT * FROM v2_passive_day')).rows,
  rep:(await f.db.query('SELECT account_id,receipt_key,lot_id,zone,delta FROM v2_player_rep_ledger')).rows});
 f.advance(600000);const anonymous=await observe();assert.ok(anonymous.view.places[0].till>0);
 await restore();f.setNow(start);await f.cmd(f.id,'helper_npcs',{lotId:front,npcIds:[IDS[2],IDS[0]]});
 f.advance(600000);const named=await observe();
 assert.equal(shopFingerprint(withoutNames(named)),shopFingerprint(withoutNames(anonymous)));
 assert.ok(named.wallet.some(row=>row.source==='shop4_open_day'));assert.ok(named.till.some(row=>row.amount>0));
 t.diagnostic('NX208_ONLINE_SAME_COST '+JSON.stringify({wallet:named.wallet.map(({source,amount,balance})=>({source,amount,balance})),till:named.till,cap:named.view.cap}));
});

test('NX208 online receipt views refresh candidates, including legacy receipts, without rewriting saved results',async t=>{
 const f=await prepare(t),body=f.body('helper_npcs',{lotId:front,npcIds:[IDS[2],IDS[0]]});
 const first=await f.shop.command(f.id,body),legacy=structuredClone(first);delete legacy.state.helperCandidates;
 await f.db.query('UPDATE v2_shop4_commands SET result=$3 WHERE account_id=$1 AND request_id=$2',[f.id,body.requestId,legacy]);
 await f.db.query('UPDATE v2_npc_rel SET points=$3 WHERE account_id=$1 AND npc_id=$2',[f.id,IDS[2],MIN-1]);
 const before=await durable(f),replay=await f.shop.command(f.id,body);
 assert.deepEqual(replay.state.helperCandidates,[IDS[0]]);assert.deepEqual(replay.state.places,first.state.places);
 assert.deepEqual(await durable(f),before,'receipt, lot, wallet and till are unchanged');
});
