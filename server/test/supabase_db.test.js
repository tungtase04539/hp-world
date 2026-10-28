import {securityRegression} from './d14b_security.mjs';
import {protectGameSchema} from '../src/db/security.js';
import {createJobs3} from '../src/game/jobs3.js';
import { privateImages } from '../src/api/private_images.js';
import { reconcileSupabaseAccounts } from '../src/api/supabase_user.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDb } from '../src/db/db.js';
import { migrate, verifyMigrations } from '../src/db/migrate.js';
import { loadConfig, publicConfig } from '../src/config.js';

test('D14 config hides URL and selects migration-free game runtime', () => {
  const c = loadConfig({envFile:null,env:{DB_URL:'postgres://u:secret@localhost:5432/test',DB_SCHEMA:'game'}});
  assert.equal(c.db.migrate,false);
  assert.equal(c.db.requireSsl,true);
  assert.equal(publicConfig(c).db.url,'[set]');
});
test('D14 game schema RLS, least privileges, future tables and runtime migrations', {skip:!process.env.D14_TEST_DB_URL}, async () => {
  const url=process.env.D14_TEST_DB_URL;
  const admin=await createDb({driver:'pg',url,schema:'game',poolMax:1});
  try {
    // Only a disposable local database is accepted by this destructive test.
    assert.ok(['127.0.0.1','localhost'].includes(new URL(url).hostname));
    assert.equal(new URL(url).pathname,'/hp_test');
    await admin.exec(`DROP SCHEMA IF EXISTS game CASCADE; DROP SCHEMA IF EXISTS auth CASCADE; CREATE SCHEMA game; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY DEFAULT gen_random_uuid());
      DO $$ BEGIN
      IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF;
      IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF;
      IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='hp_game') THEN CREATE ROLE hp_game LOGIN PASSWORD 'test-only-runtime'; END IF;
      END $$;`);
    // Roles belong to the cluster, even when the preview fixture uses another
    // database. Reset this disposable runtime credential for independent order.
    await admin.exec("ALTER ROLE hp_game WITH LOGIN PASSWORD 'test-only-runtime'");
    await migrate(admin);
    await verifyMigrations(admin);
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'d14-migration-'));
    try {
      fs.writeFileSync(path.join(dir,'990_future_branch.sql'),'CREATE TABLE future_branch(id int); GRANT SELECT ON future_branch TO anon; CREATE POLICY client_accident ON future_branch TO anon USING (true);');
      await migrate(admin,{dir});
      assert.equal((await admin.one("SELECT relrowsecurity AND relforcerowsecurity AS protected FROM pg_class WHERE oid='game.future_branch'::regclass")).protected,true);
      assert.equal((await admin.one("SELECT count(*) AS n FROM pg_policies WHERE schemaname='game' AND tablename='future_branch' AND policyname='client_accident'")).n,0);
    } finally {assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));fs.rmSync(dir,{recursive:true,force:true});}
    const tables=await admin.query(`SELECT relname FROM pg_class WHERE relnamespace='game'::regnamespace AND relkind='r' AND (NOT relrowsecurity OR NOT relforcerowsecurity)`);
    assert.deepEqual(tables.rows,[]);
    for(const role of ['anon','authenticated']) {
      const privileges=await admin.query(`SELECT tablename FROM pg_tables WHERE schemaname='game' AND has_table_privilege($1, format('%I.%I',schemaname,tablename), 'SELECT,INSERT,UPDATE,DELETE')`,[role]);
      assert.deepEqual(privileges.rows,[]);
    }
    const u=new URL(url); u.username='hp_game';u.password='test-only-runtime';
    const runtime=await createDb({driver:'pg',url:u.href,schema:'game',poolMax:1});
    try {
      await verifyMigrations(runtime);
      await securityRegression(admin,runtime);
      const cfgDir=fs.mkdtempSync(path.join(os.tmpdir(),'d14b-url-'));
      const cfgFile=path.join(cfgDir,'url');
      fs.writeFileSync(cfgFile,u.href+'?host=untrusted.invalid&hostaddr=203.0.113.1&sslmode=require&application_name=d14b');
      const rotated=await createDb({driver:'pg',schema:'game',urlFile:cfgFile,poolMax:2,backgroundOnly:true});
      try{
        assert.equal((await rotated.one('SELECT current_user AS name')).name,'hp_game');
        await rotated.tx(async()=>{
          fs.writeFileSync(cfgFile,'partial-invalid-url');
          assert.equal((await rotated.one('SELECT current_user AS name')).name,'hp_game');
        });
      }finally{await rotated.close();fs.rmSync(cfgDir,{recursive:true,force:true});}

      await assert.rejects(admin.tx(async q=>{
        await q.exec('CREATE TABLE game.bad_c2(id uuid REFERENCES game.accounts(id))');
        await protectGameSchema(q);
      }),/unsafe account deletion FK.*bad_c2/);

      const authUser=await admin.one('INSERT INTO auth.users DEFAULT VALUES RETURNING id');
      const row=await runtime.one('INSERT INTO accounts(id) VALUES($1) RETURNING id',[authUser.id]);
      assert.ok(row.id);
      await assert.rejects(runtime.exec('CREATE TABLE game.forbidden(id int)'));
      await assert.rejects(runtime.exec('DELETE FROM game.schema_migrations'));
      await assert.rejects(runtime.exec('ALTER TABLE game.accounts DISABLE ROW LEVEL SECURITY'));
      await runtime.query(`INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,'d14-test','test',1,1,1)`,[row.id]);
      const jobs=createJobs3({db:runtime,config:{enabled:true},balance:{version:1,salaries:{shipper:{1:40000}},costs:{shipper:1000}},authority:{planJob:async()=>({route:[{x:0,z:0,reachable:true,public:true}],routeDistanceM:0}),verifyJob:async()=>({verified:true,afkMs:0})}});
      const offer=(await jobs.offers(row.id,{canPlay:true})).find(o=>o.jobId==='shipper');
      await jobs.accept(row.id,offer.offerId,1,{canPlay:true});
      await runtime.query("UPDATE job_contracts SET accepted_at=now()-interval '2 minutes' WHERE offer_id=$1",[offer.offerId]);
      await admin.exec("ALTER TABLE game.economy_daily ADD CONSTRAINT d14b_reject_gross CHECK(source<>'job_gross') NOT VALID");
      try {
        await assert.rejects(jobs.finish(row.id,offer.offerId,2,{canPlay:true}),/d14b_reject_gross/);
        assert.equal((await runtime.one('SELECT status FROM job_contracts WHERE offer_id=$1',[offer.offerId])).status,'accepted');
        assert.equal((await runtime.one("SELECT count(*) AS n FROM wallet_ledger WHERE account_id=$1 AND source='job_wage'",[row.id])).n,0);
      } finally {await admin.exec('ALTER TABLE game.economy_daily DROP CONSTRAINT d14b_reject_gross');}
      assert.equal((await jobs.finish(row.id,offer.offerId,3,{canPlay:true})).finished,true);
      assert.equal((await jobs.finish(row.id,offer.offerId,4,{canPlay:true})).replay,true);
      const removed=[];
      const images=privateImages({db:runtime,timers:{every(){}}},{put:async()=>{},remove:async id=>removed.push(id)});
      const imageId='11111111111111111111111111111111.png';
      const large='22222222222222222222222222222222.png';
      await runtime.query('INSERT INTO private_images(id,account_id,bytes) VALUES($1,$2,$3)',[large,row.id,10*1024**3]);
      await assert.rejects(images.put(row.id,imageId,Buffer.from('image')),e=>e.status===507);
      await runtime.query('DELETE FROM private_images WHERE id=$1',[large]);
      await assert.rejects(images.put(row.id,imageId,Buffer.from('image')),e=>e.status===507,'queued blob still occupies total quota');
      await runtime.query('DELETE FROM storage_deletions WHERE id=$1',[large]); // fixture had no blob
      await images.put(row.id,imageId,Buffer.from('fake image'));
      const report=await runtime.one("INSERT INTO reports(target_id,target_name) VALUES($1,'legal hold') RETURNING id",[row.id]);
      await admin.exec(`DO $$ BEGIN IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='d14_auth_deleter') THEN CREATE ROLE d14_auth_deleter; END IF; END $$;
        GRANT USAGE ON SCHEMA auth TO d14_auth_deleter; GRANT SELECT,DELETE ON auth.users TO d14_auth_deleter;`);
      await admin.tx(async q=>{await q.exec('SET LOCAL ROLE d14_auth_deleter; SET LOCAL search_path=auth,pg_catalog');await q.query('DELETE FROM auth.users WHERE id=$1',[row.id]);});
      assert.equal(await runtime.one('SELECT id FROM accounts WHERE id=$1',[row.id]),null);
      const kicked=[];
      const sessionCache={byAccount:new Map([[row.id,{}]]),kick:id=>kicked.push(id)};
      assert.equal(await reconcileSupabaseAccounts({db:runtime,get:()=>sessionCache,has:()=>false,bus:{emit(){}}}),1);
      assert.deepEqual(kicked,[row.id]);
      assert.equal((await runtime.one('SELECT target_id FROM reports WHERE id=$1',[report.id])).target_id,null);
      await runtime.query('DELETE FROM reports WHERE id=$1',[report.id]);
      assert.equal((await runtime.one('SELECT count(*) AS n FROM private_images WHERE id=$1',[imageId])).n,0);
      await runtime.query('UPDATE storage_deletions SET next_attempt=now() WHERE id=$1',[imageId]);
      await images.sweep();
      assert.deepEqual(removed,[imageId]);
      assert.equal((await runtime.one('SELECT count(*) AS n FROM storage_deletions WHERE id=$1',[imageId])).n,0);
    } finally {await runtime.close();}
  } finally {await admin.close();}
});
