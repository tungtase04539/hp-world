import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createSo,loadSoCatalog} from '../src/game/so.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {validateBusEvent} from '../../js/shared/v2/bus_events.js';

async function fixture(t){
  const ids=await import('../../js/shared/v2/collectibles/ids.js');
  const {collectibleProof}=await import('../../js/shared/v2/collectibles/proof.js');
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());
  await migrate(db);
  // Test-local producer tables only: no production migration or acquisition rule.
  await db.exec(`CREATE TABLE kf1a_truth (
    account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,
    entry_id text NOT NULL, source_id text NOT NULL,
    PRIMARY KEY(account_id,entry_id));
    CREATE TABLE kf1a_evidence (
    account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,
    entry_id text NOT NULL, receipt_id text NOT NULL, source_id text NOT NULL,
    so_pending boolean NOT NULL, PRIMARY KEY(account_id,entry_id));`);
  const accountId=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  const all=[...ids.KITE_FEAT_IDS,...ids.RARE_ITEM_IDS],bus=createV2Bus(),events=[];
  const f={db,accountId,all,bus,events,trace:[],phase:'before',clock:1_790_000_000_000,...ids,collectibleProof};
  for(const kind of ['v2.so.confirmed','v2.kite.feat','v2.rare.found']){
    bus.on(kind,payload=>events.push({kind,payload,phase:f.phase}));
  }
  f.service=createSo({db,catalog:loadSoCatalog(),now:()=>f.clock,bus});
  for(const id of all){
    const source=ids.RARE_ITEM_SOURCES[id];
    const sourceId=!source?'flight-source':source.how==='side_story'?source.id:source.how==='job'?source.job:source.how==='event'?source.event+':day-1':'so';
    await db.query('INSERT INTO kf1a_truth(account_id,entry_id,source_id) VALUES($1,$2,$3)',[accountId,id,sourceId]);
  }
  return f;
}

// A concrete producer handoff, used only in this test. Caller owns the outer tx.
async function prepare(f,q,ids,{accountId=f.accountId,service=f.service}={}){
  const query=async(sql,args)=>{f.trace.push(sql);return q.query(sql,args);};
  const account=(await query('SELECT id,status FROM accounts WHERE id=$1 FOR UPDATE',[accountId])).rows[0];
  if(!account||account.status==='deleted')throw Object.assign(Error('not_eligible'),{code:'not_eligible'});
  const confirmations=[],facts=[];
  for(const entryId of ids){
    const source=(await query('SELECT source_id FROM kf1a_truth WHERE account_id=$1 AND entry_id=$2',[accountId,entryId])).rows[0];
    if(!source)throw Object.assign(Error('source_missing'),{code:'source_missing'});
    const receiptId='receipt-'+f.all.indexOf(entryId);
    const inserted=await query(`INSERT INTO kf1a_evidence(account_id,entry_id,receipt_id,source_id,so_pending)
      VALUES($1,$2,$3,$4,$5) ON CONFLICT(account_id,entry_id) DO NOTHING RETURNING entry_id`,[accountId,entryId,receiptId,source.source_id,!service]);
    if(!inserted.rows.length)continue;
    if(service){
      const wrapped=Object.fromEntries(['query','one','exec'].map(name=>[name,(sql,...args)=>{f.trace.push(sql);return q[name](sql,...args);} ]));
      confirmations.push(await service.confirm(accountId,entryId,f.collectibleProof(entryId,{lane:'server'}),wrapped));
    }
    const feat=f.KITE_FEAT_IDS.includes(entryId);
    facts.push({kind:feat?'v2.kite.feat':'v2.rare.found',payload:feat?{accountId,entryId,flightId:receiptId}:{accountId,entryId,sourceId:source.source_id,receiptId}});
  }
  let sent=false;
  return {changed:facts.length>0,confirmations,facts,afterCommit(){
    if(sent)return;sent=true;
    for(const result of confirmations)result.afterCommit();
    for(const fact of facts)assert.equal(f.bus.emit(fact.kind,fact.payload),true);
  }};
}
async function count(f,table,accountId=f.accountId){
  return (await f.db.one(`SELECT count(*)::int n FROM ${table} WHERE account_id=$1`,[accountId])).n;
}

test('KF1a server outer transaction confirms all 40, then emits 40 valid informational facts after commit',async t=>{
  const f=await fixture(t);f.phase='transaction';
  const result=await f.db.tx(async q=>{
    const out=await prepare(f,q,f.all);
    assert.equal(out.confirmations.length,40);
    assert.equal(out.confirmations.every(r=>r.changed),true);
    assert.equal(f.events.length,0);
    assert.equal((await q.one('SELECT count(*)::int n FROM v2_so_entry WHERE account_id=$1',[f.accountId])).n,40);
    return out;
  });
  assert.equal(f.events.length,0);f.phase='committed';result.afterCommit();
  assert.equal(result.changed,true);assert.equal(f.events.length,80);
  assert.deepEqual(f.events.slice(0,40).map(e=>[e.kind,e.payload.entryId]),f.all.map(id=>['v2.so.confirmed',id]));
  assert.deepEqual(f.events.slice(40).map(({kind,payload})=>({kind,payload})),result.facts);
  for(const event of f.events){assert.equal(event.phase,'committed');assert.equal(validateBusEvent(event.kind,event.payload),true);}
  assert.equal(await count(f,'kf1a_evidence'),40);assert.equal(await count(f,'v2_so_entry'),40);
  assert.equal((await f.db.one('SELECT count(*)::int n FROM kf1a_evidence WHERE so_pending')).n,0);
  for(const row of (await f.db.query('SELECT entry FROM v2_so_entry')).rows){assert.equal(row.entry.state,'confirmed');assert.equal(row.entry.confirmedAt,f.clock);}
  assert.match(f.trace[0],/FROM accounts .*FOR UPDATE/);
  const evidence=f.trace.findIndex(sql=>/INSERT INTO kf1a_evidence/.test(sql));
  const confirmation=f.trace.findIndex(sql=>/INSERT INTO v2_so_entry/.test(sql));
  assert.ok(evidence>0&&confirmation>evidence);
  assert.equal(f.trace.some(sql=>/wallet_ledger|economy_items|v2_job_xp|INSERT INTO v2_so_album/i.test(sql)),false);
  result.afterCommit();assert.equal(f.events.length,80);
});

test('KF1a server rollback discards producer rows, G16 entries and both sets of callbacks',async t=>{
  const f=await fixture(t);let discarded;
  await assert.rejects(f.db.tx(async q=>{
    discarded=await prepare(f,q,[f.all[0],f.RARE_ITEM_IDS[0]]);
    assert.equal(discarded.confirmations.length,2);assert.equal(f.events.length,0);
    throw Error('outer rollback');
  }),/outer rollback/);
  discarded=null; // Callbacks from a rolled-back transaction must be discarded.
  assert.equal(await count(f,'kf1a_evidence'),0);assert.equal(await count(f,'v2_so_entry'),0);
  assert.equal(await count(f,'v2_so_reward'),0);assert.deepEqual(f.events,[]);
  const fresh=await f.db.tx(q=>prepare(f,q,[f.all[0]]));
  f.phase='committed';fresh.afterCommit();assert.equal(f.events.length,2);
});

test('KF1a server replay writes no new evidence, keeps confirmedAt and returns changed false without facts',async t=>{
  const f=await fixture(t),ids=[f.all[0],f.RARE_ITEM_IDS[0]];
  const first=await f.db.tx(q=>prepare(f,q,ids));f.phase='committed';first.afterCommit();
  const before=(await f.db.query('SELECT entry_id,entry FROM v2_so_entry ORDER BY entry_id')).rows;
  f.events.length=0;f.clock+=10000;
  const replay=await f.db.tx(q=>prepare(f,q,ids));replay.afterCommit();
  assert.equal(replay.changed,false);assert.deepEqual(replay.facts,[]);assert.deepEqual(replay.confirmations,[]);
  for(const id of ids){
    const result=await f.db.tx(q=>f.service.confirm(f.accountId,id,f.collectibleProof(id,{lane:'server'}),q));
    assert.equal(result.changed,false);result.afterCommit();
  }
  assert.deepEqual((await f.db.query('SELECT entry_id,entry FROM v2_so_entry ORDER BY entry_id')).rows,before);
  assert.equal(await count(f,'kf1a_evidence'),2);assert.deepEqual(f.events,[]);
  const other=(await f.db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  await assert.rejects(f.db.tx(q=>prepare(f,q,ids,{accountId:other})),e=>e.code==='source_missing');
  assert.equal(await count(f,'kf1a_evidence',other),0);assert.equal(await count(f,'v2_so_entry',other),0);
});

test('KF1a real server G16 rejects deleted accounts and server proofs containing atMs',async t=>{
  const f=await fixture(t),id=f.all[0],proof=f.collectibleProof(id,{lane:'server'});
  await assert.rejects(f.db.tx(q=>f.service.confirm(f.accountId,id,{...proof,atMs:f.clock},q)),e=>e.code==='invalid_so_proof');
  assert.equal(await count(f,'v2_so_entry'),0);assert.deepEqual(f.events,[]);
  await f.db.query("UPDATE accounts SET status='deleted' WHERE id=$1",[f.accountId]);
  await assert.rejects(f.db.tx(q=>f.service.confirm(f.accountId,id,proof,q)),e=>e.code==='not_eligible');
  assert.equal(await count(f,'v2_so_entry'),0);assert.deepEqual(f.events,[]);
});

test('KF1a pending producer evidence reconciles later with G16 once and does not re-emit the KF1 fact',async t=>{
  const f=await fixture(t),id=f.RARE_ITEM_IDS[0];
  const pending=await f.db.tx(q=>prepare(f,q,[id],{service:null}));
  assert.deepEqual(f.events,[]);f.phase='committed';pending.afterCommit();
  assert.deepEqual(f.events.map(e=>e.kind),['v2.rare.found']);
  assert.equal(await count(f,'v2_so_entry'),0);
  const reconcile=()=>f.db.tx(async q=>{
    await q.query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[f.accountId]);
    const rows=(await q.query('SELECT entry_id FROM kf1a_evidence WHERE account_id=$1 AND so_pending',[f.accountId])).rows;
    const callbacks=[];
    for(const row of rows){
      callbacks.push((await f.service.confirm(f.accountId,row.entry_id,f.collectibleProof(row.entry_id,{lane:'server'}),q)).afterCommit);
      await q.query('UPDATE kf1a_evidence SET so_pending=false WHERE account_id=$1 AND entry_id=$2',[f.accountId,row.entry_id]);
    }
    return callbacks;
  });
  for(const callback of await reconcile())callback();
  assert.deepEqual(f.events.map(e=>e.kind),['v2.rare.found','v2.so.confirmed']);
  assert.deepEqual(await reconcile(),[]);
  assert.equal(f.events.length,2);assert.equal(await count(f,'v2_so_entry'),1);
});
