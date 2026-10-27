import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readMigrationPlan} from '../scripts/migration-plan.mjs';
import {listMigrations} from '../src/db/migrate.js';
import {createDb} from '../src/db/db.js';

function fixture(rows=[],{roleUnsafe=false,rlsUnsafe=0}={}) {
  const statements=[];
  const q={
    exec:async sql=>{statements.push(sql);assert.match(sql,/^SET TRANSACTION .*READ ONLY$/);},
    query:async sql=>{statements.push(sql);assert.match(sql,/^SELECT /);return {rows};},
    one:async sql=>{
      statements.push(sql);assert.match(sql,/^SELECT /);
      if(sql.includes('transaction_read_only'))return {read_only:'on',server_version_num:'170011',has_ledger:true};
      if(sql.includes('rolsuper'))return {rolsuper:roleUnsafe,rolcreatedb:false,rolcreaterole:false,rolreplication:false,rolbypassrls:false};
      if(sql.includes('pg_auth_members'))return {n:0};
      if(sql.includes('relrowsecurity'))return {unsafe:rlsUnsafe};
      throw new Error('Unexpected query');
    },
  };
  return {db:{tx:async fn=>fn(q)},statements};
}
test('production migration preview is read-only and lists all unapplied files without executing SQL',async()=>{
  const all=listMigrations(),{db,statements}=fixture(all.slice(0,-2));
  const p=await readMigrationPlan(db);
  assert.deepEqual(p.pending,all.slice(-2).map(m=>m.name));assert.deepEqual(p.conflicts,[]);assert.equal(p.roleSafe,true);
  assert.match(statements[0],/READ ONLY$/);assert.equal(p.transactionReadOnly,true);
});
test('preview reports checksum drift and unknown production migrations rather than silently applying',async()=>{
  const all=listMigrations(),row={...all[0],checksum:'changed'};
  const {db}=fixture([row,{version:999,name:'999_unknown.sql',checksum:'unknown'}]);
  const p=await readMigrationPlan(db);assert.deepEqual(p.conflicts.map(r=>r.version),[all[0].version,999]);
});
test('preview reports unsafe role and tables missing FORCE RLS',async()=>{
  const {db}=fixture([],{roleUnsafe:true,rlsUnsafe:2});const p=await readMigrationPlan(db);
  assert.equal(p.roleSafe,false);assert.equal(p.tablesWithoutForcedRls,2);
});

test('PG17 enforces preview READ ONLY, preserves ledger and rejects an actual write', {skip:!process.env.PROD_PREVIEW_TEST_DB_URL},async()=>{
  const url=new URL(process.env.PROD_PREVIEW_TEST_DB_URL);
  assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'12504');assert.equal(url.pathname,'/hp_prod_prep_test');
  const db=await createDb({driver:'pg',schema:'game',url:url.href,poolMax:1,backgroundOnly:true});
  try {
    await db.exec('CREATE SCHEMA game; CREATE ROLE hp_game LOGIN; CREATE TABLE game.schema_migrations(version int PRIMARY KEY,name text,checksum text); ALTER TABLE game.schema_migrations ENABLE ROW LEVEL SECURITY; ALTER TABLE game.schema_migrations FORCE ROW LEVEL SECURITY');
    const first=listMigrations()[0];
    await db.query('INSERT INTO game.schema_migrations VALUES($1,$2,$3)',[first.version,first.name,first.checksum]);
    const plan=await readMigrationPlan(db);
    assert.equal(plan.current,first.version);assert.equal(plan.pending.length,listMigrations().length-1);assert.deepEqual(plan.conflicts,[]);assert.equal(plan.roleSafe,true);
    await assert.rejects(db.tx(async q=>{
      await q.exec('SET TRANSACTION READ ONLY');
      await q.query('INSERT INTO game.schema_migrations VALUES(999,$1,$2)',['forbidden','forbidden']);
    }),e=>e.code==='25006');
    assert.equal((await db.one('SELECT count(*)::int AS n FROM game.schema_migrations')).n,1);
  } finally {await db.close();}
});
