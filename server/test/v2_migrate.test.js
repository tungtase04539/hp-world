import test, {before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runV2Migration,V2_MIGRATE_STEPS} from '../scripts/v2_migrate.mjs';
import {buildLegacyDb,openLegacyDb,dumpAll,fixtureId,FIXTURE_NOW,FIXTURE_NAMES} from './fixtures/v2_migrate_legacy.mjs';
import {createDb} from '../src/db/db.js';
import {createShop4,loadShop4Tables} from '../src/game/shop4.js';
import {LEGACY_MAPS} from '../../js/shared/v2/ids.js';
import {confirmEntry} from '../../js/shared/v2/so.js';

const root=fs.mkdtempSync(path.join(os.tmpdir(),'g21-tests-'));
const accounts=Object.fromEntries(FIXTURE_NAMES.map(name=>[name,fixtureId(name)]));
const now=()=>FIXTURE_NOW;
const evidence=(name,value)=>{
  if (!process.env.G21_EVIDENCE) return;
  fs.mkdirSync(process.env.G21_EVIDENCE,{recursive:true});
  fs.writeFileSync(path.join(process.env.G21_EVIDENCE,name+'.json'),JSON.stringify(value,null,2)+'\n');
};
const targets=['v2_job_xp','v2_home_owned','v2_home_active','v2_home_layout','v2_shop4_accounts','v2_shop4_lots','v2_shop4_holders','v2_so_entry'];
const unmapped=[
  {step:'so_legacy',accountId:accounts.collector,source:'life2_stamps',id:'g21_unmapped'},
  {step:'so_legacy',accountId:accounts.collector,source:'tour_stamps',id:'stamp.g21_unmapped'},
];
const withoutRuns=dump=>Object.fromEntries(Object.entries(dump).filter(([key])=>!key.endsWith('.v2_migrate_run')));
const nonTargets=dump=>Object.fromEntries(Object.entries(dump).filter(([key])=>!targets.includes(key.split('.')[1])&&!/\.v2_migrate_/.test(key)));
before(async()=>{
  try {
    for (const schema of ['public','game']) { const f=await buildLegacyDb({schema,dir:path.join(root,'template-'+schema)}); await f.db.close(); }
  } catch (e) { fs.rmSync(root,{recursive:true,force:true}); throw e; }
});
after(()=>fs.rmSync(root,{recursive:true,force:true}));
async function fixture(t,schema,{large=false}={}) {
  const template=path.join(root,`${large?'large':'template'}-${schema}`);
  if (!fs.existsSync(template)) { const f=await buildLegacyDb({schema,dir:template,extraAccounts:301}); await f.db.close(); }
  const dir=fs.mkdtempSync(path.join(root,'copy-'));
  fs.cpSync(template,dir,{recursive:true});
  let db;
  try { db=await openLegacyDb(dir,schema); }
  catch (e) { fs.rmSync(dir,{recursive:true,force:true}); throw e; }
  // Comparisons can close a finished copy before opening the next one. Keep
  // teardown idempotent and avoid two live PGlite engines in the 5 GB box.
  const close=db.close.bind(db); let closed=false;
  db.close=async()=>{ if (!closed) { closed=true; await close(); } };
  t.after(async()=>{ try { await db.close(); } finally { fs.rmSync(dir,{recursive:true,force:true}); } });
  return db;
}
const dry=(db,extra={})=>runV2Migration(db,{now,...extra});
const apply=(db,plan,extra={})=>runV2Migration(db,{mode:'apply',plan,now,...extra});

test('G21 frozen module contract; no automatic migrations or live registration',()=>{
  assert.deepEqual(V2_MIGRATE_STEPS,['jobs_xp','homes','quan_cart','so_legacy','talent_free_respec','origin']);
  assert.ok(Object.isFrozen(V2_MIGRATE_STEPS));
  const script=fs.readFileSync(new URL('../scripts/v2_migrate.mjs',import.meta.url),'utf8');
  assert.match(script,/export async function runV2Migration\b/);
  assert.doesNotMatch(script,/\b(?:setTimeout|setInterval|fetch|register)\s*\(|\bmigrate\s*\(/);
});
test('G21 refuses missing prerequisites without calling migrate or writing tables',async()=>{
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});
  try {
    await assert.rejects(dry(db),{code:'migrations_required'});
    assert.equal((await db.one("SELECT count(*)::int n FROM pg_tables WHERE schemaname IN ('public','game')")).n,0);
  } finally { await db.close(); }
});
for (const schema of ['public','game']) {
  test(`G21 ${schema}: exact dry run, plan refusals, apply, ownership, privacy and second-apply zero`,async t=>{
    const db=await fixture(t,schema),before=await dumpAll(db),plan=await dry(db);
    assert.ok(Object.isFrozen(plan)&&Object.isFrozen(plan.counts.jobs_xp.rows));
    assert.deepEqual(await dumpAll(db),before);
    assert.equal(plan.status,'partial');
    assert.deepEqual(plan.disabled,{});
    assert.deepEqual([...new Set(plan.followUps.map(r=>r.reason))],['no_target:ingredients']);
    assert.equal(plan.counts.jobs_xp.candidates,3); assert.equal(plan.counts.jobs_xp.kept,1);
    assert.equal(plan.counts.jobs_xp.rows[`${schema}.v2_job_xp`],9);
    assert.equal(plan.counts.homes.candidates,2); assert.equal(plan.counts.homes.kept,1);
    assert.equal(Object.values(plan.counts.homes.rows).reduce((a,b)=>a+b),3);
    assert.equal(plan.counts.quan_cart.candidates,5);
    assert.equal(plan.counts.quan_cart.skips.cart_cap,1);
    assert.equal(plan.counts.quan_cart.skips['no_target:ingredients'],3);
    assert.deepEqual(plan.counts.quan_cart.modes,{cart:2,indoor:2,mall:1});
    assert.equal(plan.counts.so_legacy.candidates,1);
    assert.deepEqual(plan.counts.so_legacy.rows,{[`${schema}.v2_so_entry`]:63});
    assert.deepEqual(plan.counts.so_legacy.skips,{});
    assert.equal(plan.counts.talent_free_respec.checks.progress_accounts,2);
    assert.deepEqual(plan.counts.origin.checks,{already_chosen:1,not_chosen:13});
    assert.equal(plan.dataRows,87);
    assert.equal(plan.sources.length,27);
    for (const s of plan.sources) assert.match(s.source_digest,/^[0-9a-f]{64}$/);
    assert.deepEqual(plan.unmapped,unmapped); assert.deepEqual(plan.unmappedNotChecked,[]);
    await assert.rejects(apply(db,undefined),{code:'plan_required'});
    await assert.rejects(runV2Migration(db,{batchSize:0}),{code:'invalid_options'});
    assert.deepEqual(await dumpAll(db),before);
    const result=await apply(db,plan);
    evidence(schema+'_first_apply',{plan,result});
    assert.equal(result.status,'partial'); assert.equal(result.dataRows,plan.dataRows);
    assert.deepEqual(result.counts,plan.counts); assert.equal(result.receiptsWritten,8);
    assert.deepEqual(result.unmapped,unmapped);
    assert.deepEqual(result.verify.changed,[]); assert.equal(result.verify.hashSkipped.length,0);
    assert.equal(result.verify.method,'pg_stat_xact_user_tables');
    const after=await dumpAll(db); assert.deepEqual(nonTargets(after),nonTargets(before));
    const jobs=(await db.query('SELECT * FROM job_levels WHERE account_id<>$1 ORDER BY account_id,job_id',[accounts.tombstone])).rows;
    for (const old of jobs) {
      const row=await db.one('SELECT * FROM v2_job_xp WHERE account_id=$1 AND job_id=$2',[old.account_id,LEGACY_MAPS.jobs[old.job_id]]);
      assert.equal(row.xp,old.account_id===accounts.preexisting_xp?9876:old.xp);
      assert.equal(row.seeded_from_legacy,old.account_id!==accounts.preexisting_xp);
    }
    const home=await db.one("SELECT * FROM game.v2_home_owned WHERE account_id=$1 AND house_id='apartment'",[accounts.home_after]);
    assert.equal(home.hold,'legacy_free'); assert.equal(home.price_paid,0);
    assert.deepEqual((await db.one('SELECT layout,revision FROM game.v2_home_layout WHERE account_id=$1',[accounts.home_after])),
      await db.one('SELECT layout,revision FROM game.homes WHERE account_id=$1',[accounts.home_after]));
    assert.equal((await db.one('SELECT revision FROM game.v2_home_active WHERE account_id=$1',[accounts.home_after])).revision,11);
    assert.equal((await db.one('SELECT guest_limit FROM game.homes WHERE account_id=$1',[accounts.home_after])).guest_limit,2);
    const bus={emit(){assert.fail('migration/closed shop must not emit');}};
    const shop=createShop4({db,now,tables:loadShop4Tables(),position:()=>null,bus});
    for (const name of ['cart','indoor','mall']) {
      const old=await db.one('SELECT * FROM player_quan WHERE account_id=$1',[accounts[name]]);
      const state=await shop.state(accounts[name]);
      assert.equal(state.places.length,1); const cart=state.places[0];
      assert.equal(cart.kind,'cart'); assert.equal(cart.hold,'buy'); assert.equal(cart.purchasePrice,0);
      assert.equal(cart.open,false); assert.equal(cart.position,undefined); assert.equal(cart.dishId,old.dish_id);
      assert.equal(cart.stock.reduce((n,s)=>n+s.quantity,0),old.stock);
      if (old.stock) assert.equal(cart.stock[0].id,old.dish_id);
      assert.equal(cart.ingredients,0); // G8 reads a missing holder balance as zero until G21KHO1 writes it.
    }
    assert.equal((await shop.state(accounts.cap)).places.length,loadShop4Tables().shops.limits.cart);
    await assert.rejects(shop.state(accounts.banned),/not_eligible/);
    assert.equal((await db.one("SELECT count(*)::int n FROM v2_shop4_holders WHERE account_id=$1 AND kind='cart'",[accounts.banned])).n,1);
    const entries=(await db.query('SELECT entry_id,entry FROM v2_so_entry WHERE account_id=$1 ORDER BY entry_id',[accounts.collector])).rows;
    assert.equal(entries.length,63);
    for (const {entry_id,entry} of entries) assert.deepEqual(entry,confirmEntry({entries:{}},entry_id,{kind:'legacy',serverConfirmed:true,atMs:FIXTURE_NOW}).entries[entry_id]);
    for (const id of ['so.landmarks.passport_opera','so.landmarks.tour_opera','so.photos.checkin_opera','so.stories.title_d4_title_1','so.stories.title_demo_pioneer']) assert.ok(entries.some(r=>r.entry_id===id),id);
    assert.equal((await db.one('SELECT count(*)::int n FROM v2_so_reward')).n,0);
    assert.deepEqual(result.verify.after[`${schema}.v2_so_reward`],result.verify.before[`${schema}.v2_so_reward`]);
    assert.equal((await db.one('SELECT count(*)::int n FROM game.v2_talent_free_respec')).n,1);
    assert.equal((await db.one('SELECT count(*)::int n FROM v2_account')).n,1);
    assert.equal((await db.one('SELECT origin FROM v2_account WHERE account_id=$1',[accounts.chosen])).origin,'tai_xe');
    assert.equal((await db.one('SELECT count(*)::int n FROM v2_origin')).n,1);
    for (const table of ['v2_job_xp','v2_shop4_holders','v2_so_entry','v2_account']) assert.equal((await db.one(`SELECT count(*)::int n FROM ${table} WHERE account_id=$1`,[accounts.tombstone])).n,0);
    const receipts=(await db.query('SELECT * FROM v2_migrate_receipt')).rows;
    const text=JSON.stringify(receipts);
    assert.doesNotMatch(text,/Quán mẫu|1061\.37|219\.83|ingredients|dishId/);
    for (const receipt of receipts) for (const keys of Object.values(receipt.written)) for (const key of keys) assert.ok(Object.keys(key).every(k=>['account_id','job_id','house_id','lot_id','entry_id'].includes(k)));
    const soReceipt=receipts.find(r=>r.step==='so_legacy');
    assert.deepEqual(Object.keys(soReceipt.written),[`${schema}.v2_so_entry`]);
    assert.deepEqual(soReceipt.written[`${schema}.v2_so_entry`],entries.map(r=>({account_id:accounts.collector,entry_id:r.entry_id})));
    const plan2=await dry(db); assert.equal(plan2.dataRows,0); assert.equal(plan2.receiptsWritten,0);
    assert.equal(plan2.counts.quan_cart.skips['no_target:ingredients'],3);
    assert.equal(plan2.counts.so_legacy.kept,63);
    assert.deepEqual(plan2.unmapped,unmapped);
    assert.deepEqual(result.verify.after[`${schema}.v2_migrate_run`],plan2.verify.before[`${schema}.v2_migrate_run`]);
    const before2=await dumpAll(db),result2=await apply(db,plan2);
    assert.equal(result2.dataRows,0); assert.equal(result2.receiptsWritten,0);
    assert.deepEqual(withoutRuns(await dumpAll(db)),withoutRuns(before2));
  });
  test(`G21 ${schema}: stale plan and missing migration refuse with an exact unchanged dump`,async t=>{
    const db=await fixture(t,schema),plan=await dry(db);
    const edited=structuredClone(plan); edited.counts.jobs_xp.candidates++;
    const original=await dumpAll(db);
    await assert.rejects(apply(db,edited),{code:'invalid_plan'});
    assert.deepEqual(await dumpAll(db),original);
    await db.query('UPDATE job_levels SET xp=xp+1 WHERE account_id=$1',[accounts.all_jobs]);
    const before=await dumpAll(db);
    await assert.rejects(apply(db,plan),{code:'stale_plan'});
    assert.deepEqual(await dumpAll(db),before);
    await db.query('DELETE FROM schema_migrations WHERE version=233');
    const missing=await dumpAll(db);
    await assert.rejects(dry(db),{code:'migrations_required'});
    assert.deepEqual(await dumpAll(db),missing);
  });
  test(`G21 ${schema}: so_legacy preserves existing entries/rewards and rollback restores the dump`,async t=>{
    const db=await fixture(t,schema),steps=['so_legacy'],id='so.landmarks.passport_opera';
    const entry=confirmEntry({entries:{}},id,{kind:'legacy',serverConfirmed:true,atMs:FIXTURE_NOW-1000}).entries[id];
    await db.query('INSERT INTO v2_so_entry(account_id,entry_id,entry) VALUES($1,$2,$3)',[accounts.collector,id,entry]);
    await db.query("INSERT INTO v2_so_reward(account_id,kind,reward_id,data) VALUES($1,'frame','existing_frame',$2)",[accounts.collector,{id:'existing_frame'}]);
    const before=await dumpAll(db),plan=await dry(db,{steps});
    assert.equal(plan.status,'done'); assert.deepEqual(plan.disabled,{});
    assert.equal(plan.dataRows,62); assert.equal(plan.counts.so_legacy.kept,1);
    assert.deepEqual(plan.unmapped,unmapped);
    assert.deepEqual(await dumpAll(db),before);
    const result=await apply(db,plan,{steps});
    assert.equal(result.status,'done'); assert.equal(result.dataRows,62); assert.equal(result.receiptsWritten,1);
    const after=await dumpAll(db);
    assert.deepEqual(nonTargets(after),nonTargets(before));
    assert.deepEqual((await db.one('SELECT entry FROM v2_so_entry WHERE account_id=$1 AND entry_id=$2',[accounts.collector,id])).entry,entry);
    const {written}=await db.one("SELECT written FROM v2_migrate_receipt WHERE run_id=$1 AND step='so_legacy'",[result.runId]);
    assert.deepEqual(Object.keys(written),[`${schema}.v2_so_entry`]);
    assert.equal(written[`${schema}.v2_so_entry`].length,62);
    assert.ok(written[`${schema}.v2_so_entry`].every(key=>key.account_id===accounts.collector&&key.entry_id!==id));
    const again=await apply(db,await dry(db,{steps}),{steps});
    assert.equal(again.status,'done'); assert.equal(again.dataRows,0); assert.equal(again.receiptsWritten,0);
    assert.deepEqual(withoutRuns(await dumpAll(db)),withoutRuns(after));
    const migrated=await dumpAll(db),rollbackPlan=await runV2Migration(db,{mode:'rollback',runId:result.runId});
    assert.deepEqual(rollbackPlan.rows,{[`${schema}.v2_so_entry`]:62});
    assert.deepEqual(await dumpAll(db),migrated);
    const restored=await runV2Migration(db,{mode:'rollback',runId:result.runId,apply:true});
    assert.equal(restored.deletedRows,62);
    assert.deepEqual(withoutRuns(await dumpAll(db)),withoutRuns(before));
  });
  test(`G21 ${schema}: so_legacy rejects a reward write before committing`,async t=>{
    const db=await fixture(t,schema),steps=['so_legacy'],plan=await dry(db,{steps}),before=await dumpAll(db),tx=db.tx.bind(db);
    let armed=false;
    const wrapper={...db,tx:fn=>tx(q=>fn({...q,async one(sql,args){
      const row=await q.one(sql,args);
      if (/INSERT INTO .*v2_migrate_run.*\(status/.test(sql)) armed=true;
      return row;
    },async query(sql,args){
      const result=await q.query(sql,args);
      if (armed&&/^\s*INSERT INTO v2_so_entry/.test(sql)) await q.query("INSERT INTO v2_so_reward(account_id,kind,reward_id,data) VALUES($1,'frame','unexpected','{}') ON CONFLICT DO NOTHING",[args[0]]);
      return result;
    }}))};
    const result=await apply(wrapper,plan,{steps});
    assert.equal(result.status,'failed'); assert.equal(result.code,'unexpected_write');
    assert.deepEqual(withoutRuns(await dumpAll(db)),withoutRuns(before));
  });
  test(`G21 ${schema}: killed run blocks writes, explicit stale recovery preserves receipts`,async t=>{
    const db=await fixture(t,schema),plan=await dry(db);
    const id=(await db.one("INSERT INTO v2_migrate_run(status,script_version,plan_digest) VALUES('running','test','test') RETURNING id")).id;
    const before=await dumpAll(db);
    await assert.rejects(apply(db,plan),{code:'already_running'});
    await assert.rejects(runV2Migration(db,{mode:'rollback',runId:id}),{code:'already_running'});
    assert.deepEqual(await dumpAll(db),before);
    const done=await apply(db,plan,{resumeStale:id}); assert.notEqual(done.status,'failed');
    assert.equal((await db.one('SELECT status FROM v2_migrate_run WHERE id=$1',[id])).status,'failed');
    assert.equal((await dry(db)).dataRows,0);
  });
  test(`G21 ${schema}: crash in batch 2 and fresh-plan resume equal one clean run (301 extras, batch 7)`,async t=>{
    const db=await fixture(t,schema,{large:true});
    const result=await apply(db,await dry(db,{batchSize:7}),{batchSize:7,onBatch(info){if (info.batch===2) throw Error('injected_batch_failure');}});
    assert.equal(result.status,'failed'); assert.equal(result.code,'batch_failed');
    assert.equal((await db.one('SELECT status FROM v2_migrate_run WHERE id=$1',[result.runId])).status,'failed');
    assert.ok(result.dataRows>0&&result.dataRows<388);
    const resumed=await apply(db,await dry(db,{batchSize:7}),{batchSize:7}); assert.notEqual(resumed.status,'failed');
    assert.equal((await dry(db)).dataRows,0);
    const resumedDump=await dumpAll(db,{stable:true}); await db.close();
    const clean=await fixture(t,schema,{large:true});
    const single=await apply(clean,await dry(clean,{batchSize:7}),{batchSize:7}); assert.notEqual(single.status,'failed');
    const cleanDump=await dumpAll(clean,{stable:true});
    assert.deepEqual(resumedDump,cleanDump);
    evidence(schema+'_crash_resume',{failedRun:result.runId,resumedRun:resumed.runId,cleanRun:single.runId,resumed:resumedDump,clean:cleanDump,equal:true});
  });
  test(`G21 ${schema}: simultaneous applies refuse or serialize and equal a single apply`,async t=>{
    const db=await fixture(t,schema),plan=await dry(db);
    const results=await Promise.allSettled([apply(db,plan),apply(db,plan)]);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
    assert.ok(['already_running','stale_plan'].includes(results.find(r=>r.status==='rejected').reason.code));
    const concurrentDump=await dumpAll(db,{stable:true}); await db.close();
    const clean=await fixture(t,schema);
    await apply(clean,await dry(clean));
    const singleDump=await dumpAll(clean,{stable:true});
    assert.deepEqual(concurrentDump,singleDump);
    evidence(schema+'_concurrency',{results:results.map(r=>({status:r.status,code:r.reason?.code})),concurrent:concurrentDump,single:singleDump,equal:true});
  });
  test(`G21 ${schema}: rollback dry is exact; apply removes exactly receipt keys and restores all rows`,async t=>{
    const db=await fixture(t,schema),before=await dumpAll(db),result=await apply(db,await dry(db));
    const migrated=await dumpAll(db);
    const projected=await runV2Migration(db,{mode:'rollback',runId:result.runId});
    assert.equal(projected.deletedRows,result.dataRows); assert.equal(projected.applied,false);
    assert.deepEqual(await dumpAll(db),migrated);
    const restored=await runV2Migration(db,{mode:'rollback',runId:result.runId,apply:true});
    assert.equal(restored.status,'rolled_back');
    const restoredDump=await dumpAll(db);
    assert.deepEqual(withoutRuns(restoredDump),withoutRuns(before));
    evidence(schema+'_rollback',{before:withoutRuns(before),restored:withoutRuns(restoredDump),equal:true});
    assert.equal((await db.one('SELECT count(*)::int n FROM v2_migrate_receipt')).n,0);
  });
  test(`G21 ${schema}: rollback refuses a missing key without deleting any other receipt or row`,async t=>{
    const db=await fixture(t,schema),result=await apply(db,await dry(db));
    await db.query('DELETE FROM v2_job_xp WHERE account_id=$1',[accounts.banned]);
    const before=await dumpAll(db);
    await assert.rejects(runV2Migration(db,{mode:'rollback',runId:result.runId,apply:true}),{code:'rollback_key_missing'});
    assert.deepEqual(await dumpAll(db),before);
  });
  test(`G21 ${schema}: upstream refusal after an insert rolls back only that account's savepoint`,async t=>{
    const db=await fixture(t,schema),tx=db.tx.bind(db),before=await dumpAll(db);
    const wrapper={...db,tx:fn=>tx(q=>fn({...q,async query(sql,args){
      const result=await q.query(sql,args);
      if (/^\s*INSERT INTO v2_job_xp/.test(sql)&&args[0]===accounts.banned) throw Error('account_unavailable');
      return result;
    }}))};
    const plan=await dry(wrapper,{steps:['jobs_xp'],batchSize:2});
    assert.deepEqual(await dumpAll(db),before);
    assert.equal(plan.counts.jobs_xp.skips['upstream_refused:account_unavailable'],1);
    assert.equal(plan.dataRows,8);
    const result=await apply(wrapper,plan,{steps:['jobs_xp'],batchSize:2});
    assert.equal(result.status,'partial'); assert.equal(result.dataRows,8); assert.equal(result.receiptsWritten,1);
    assert.equal((await db.one('SELECT count(*)::int n FROM v2_job_xp WHERE account_id=$1',[accounts.banned])).n,0);
    assert.deepEqual(nonTargets(await dumpAll(db)),nonTargets(before));
  });
  test(`G21 ${schema}: bulk homes reports and keeps a tombstone converted by G7`,async t=>{
    const db=await fixture(t,schema);
    await db.query("INSERT INTO game.homes(account_id,guest_limit,revision) VALUES($1,1,6)",[accounts.tombstone]);
    const before=await dumpAll(db),plan=await dry(db,{steps:['homes']});
    assert.deepEqual(await dumpAll(db),before);
    assert.equal(plan.counts.homes.skips.tombstone_by_upstream,1);
    assert.equal(plan.dataRows,6); assert.equal(plan.status,'partial');
    const result=await apply(db,plan,{steps:['homes']}); assert.equal(result.dataRows,6);
    assert.ok(result.followUps.some(r=>r.pkg==='G7'&&r.reason==='tombstone_by_upstream'));
    assert.equal((await db.one('SELECT hold FROM game.v2_home_owned WHERE account_id=$1',[accounts.tombstone])).hold,'legacy_free');
    assert.deepEqual(nonTargets(await dumpAll(db)),nonTargets(before));
  });
  test(`G21 ${schema}: origin check also works when optional G18 origin table is absent`,async t=>{
    const db=await fixture(t,schema); await db.exec('DROP TABLE v2_origin');
    const before=await dumpAll(db),plan=await dry(db,{steps:['origin']});
    assert.deepEqual(plan.counts.origin.checks,{already_chosen:1,not_chosen:13}); assert.equal(plan.dataRows,0);
    assert.deepEqual(await dumpAll(db),before);
  });
  test(`G21 ${schema}: importing another cart keeps existing G8 account data and rollback restores it exactly`,async t=>{
    const db=await fixture(t,schema);
    await db.query('INSERT INTO v2_shop4_accounts(account_id,level,cart_serial,data) VALUES($1,3,17,$2)',[accounts.cart,{storage:[{id:'existing_decor',kind:'decor'}]}]);
    const before=await dumpAll(db),owner=await db.one('SELECT * FROM v2_shop4_accounts WHERE account_id=$1',[accounts.cart]);
    const result=await apply(db,await dry(db,{steps:['quan_cart']}),{steps:['quan_cart']});
    assert.notEqual(result.status,'failed'); assert.equal(result.dataRows,11);
    assert.deepEqual(await db.one('SELECT * FROM v2_shop4_accounts WHERE account_id=$1',[accounts.cart]),owner);
    await runV2Migration(db,{mode:'rollback',runId:result.runId,apply:true});
    assert.deepEqual(withoutRuns(await dumpAll(db)),withoutRuns(before));
  });
  test(`G21 ${schema}: an upstream legacy-table write is detected before the batch commits`,async t=>{
    const db=await fixture(t,schema),plan=await dry(db,{steps:['jobs_xp']}),before=await dumpAll(db);
    const tx=db.tx.bind(db); let armed=false;
    // Arm only after the plan-check simulation, at the committed run header.
    const intercept={...db,tx:fn=>tx(q=>fn({...q,async query(sql,args){
      const result=await q.query(sql,args);
      if (/INSERT INTO .*v2_migrate_run.*\(status/.test(sql)) armed=true;
      if (armed&&/^\s*INSERT INTO v2_job_xp/.test(sql)) await q.query('UPDATE job_levels SET xp=xp+1 WHERE account_id=$1',[args[0]]);
      return result;
    },async one(sql,args){const row=await q.one(sql,args);if (/INSERT INTO .*v2_migrate_run.*\(status/.test(sql)) armed=true;return row;}}))};
    const rejected=await apply(intercept,plan,{steps:['jobs_xp']});
    assert.equal(rejected.status,'failed'); assert.equal(rejected.code,'unexpected_write');
    assert.deepEqual(nonTargets(await dumpAll(db)),nonTargets(before));
    assert.equal((await db.one('SELECT count(*)::int n FROM v2_job_xp')).n,1);
  });
  test(`G21 ${schema}: a critical final hash timeout still marks the run failed`,async t=>{
    const db=await fixture(t,schema),plan=await dry(db,{steps:['jobs_xp']}),tx=db.tx.bind(db); let armed=false;
    const wrapper={...db,tx:fn=>tx(q=>fn({...q,async one(sql,args){
      const result=await q.one(sql,args); if (/INSERT INTO .*v2_migrate_run.*\(status/.test(sql)) armed=true; return result;
    },async exec(sql){
      const result=await q.exec(sql);
      if (armed&&/^DECLARE g21_hash .*"wallet_ledger"/.test(sql)) throw Object.assign(Error('simulated_timeout'),{code:'57014'});
      return result;
    }}))};
    const result=await apply(wrapper,plan,{steps:['jobs_xp']});
    assert.equal(result.status,'failed'); assert.equal(result.code,'hash_failed');
    assert.deepEqual(result.verify.hashFailures,[`${schema}.wallet_ledger`]);
    assert.equal((await db.one('SELECT status FROM v2_migrate_run WHERE id=$1',[result.runId])).status,'failed');
  });
  test(`G21 ${schema}: check-only steps also reject an unexpected write before committing the batch`,async t=>{
    const db=await fixture(t,schema),plan=await dry(db,{steps:['origin']}),before=await dumpAll(db),tx=db.tx.bind(db); let armed=false;
    const wrapper={...db,tx:fn=>tx(q=>fn({...q,async one(sql,args){
      const result=await q.one(sql,args);
      if (/INSERT INTO .*v2_migrate_run.*\(status/.test(sql)) armed=true;
      if (armed&&/^SELECT origin FROM /.test(sql)) await q.query('UPDATE job_levels SET xp=xp+1 WHERE account_id=$1',[accounts.all_jobs]);
      return result;
    }}))};
    const result=await apply(wrapper,plan,{steps:['origin']});
    assert.equal(result.status,'failed'); assert.equal(result.code,'unexpected_write');
    assert.deepEqual(withoutRuns(await dumpAll(db)),withoutRuns(before));
  });
}
