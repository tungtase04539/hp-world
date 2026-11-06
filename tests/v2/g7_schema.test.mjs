import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';

const homes=['v2_home_active','v2_home_furniture','v2_home_layout','v2_home_owned','v2_home_presence','v2_home_receipts','v2_home_starters'];

// 222 is already applied and deliberately schema-qualified. Moving these tables
// to the migration search_path requires a NEW migration, not an edit to 222.
for(const mode of ['public','game'])test(`G7 schema: ${mode} migrations keep all seven homes in game; game mode installs server_only`,async t=>{
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());
  if(mode==='game'){
    await db.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp;');
    db.schema='game';
  }
  await migrate(db);
  assert.deepEqual((await migrate(db)).applied,[]);
  const tables=(await db.query("SELECT schemaname,tablename FROM pg_tables WHERE tablename LIKE 'v2_home_%' ORDER BY tablename")).rows;
  assert.deepEqual(tables,homes.map(tablename=>({schemaname:'game',tablename})));
  const security=(await db.query("SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='game' AND c.relname=ANY($1::text[]) ORDER BY c.relname",[homes])).rows;
  assert.equal(security.length,7);
  for(const row of security){assert.equal(row.relrowsecurity,true,row.relname);assert.equal(row.relforcerowsecurity,mode==='game',row.relname);}
  const policies=(await db.query("SELECT tablename,policyname,roles,cmd,qual,with_check FROM pg_policies WHERE schemaname='game' AND tablename=ANY($1::text[]) ORDER BY tablename",[homes])).rows;
  if(mode==='game')assert.deepEqual(policies,homes.map(tablename=>({tablename,policyname:'server_only',roles:['hp_game'],cmd:'ALL',qual:'true',with_check:'true'})));
  // Public development mode enables RLS in 222 but does not run the game-role
  // hardening hook. Document this exception instead of inventing a policy.
  else assert.deepEqual(policies,[]);
});
