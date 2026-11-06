import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
fs.readFileSync(new URL('../../server/src/db/migrations/220_v2_core.sql',import.meta.url),'utf8');
import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../../server/src/db/db.js';
import {migrate,MIGRATIONS_DIR} from '../../server/src/db/migrate.js';
import {loadTables} from './harness.mjs';
// Feature migrations merged after 220; retain all core isolation/RLS checks.
const gameTables=['v2_home_active','v2_home_furniture','v2_home_layout','v2_home_owned','v2_home_presence','v2_home_receipts','v2_home_starters','v2_talent_free_respec'];
const v2TablesBase=['v2_account','v2_day','v2_fleet','v2_fleet_receipts','v2_fleet_till','v2_fleet_vehicles','v2_job_xp','v2_jobs4_group','v2_jobs4_group_member','v2_jobs4_task','v2_needs','v2_needs_cost_days','v2_needs_receipts','v2_npc_rel','v2_npc_rel_receipts','v2_origin','v2_origin_days','v2_passive_credit','v2_passive_day','v2_rep_rank','v2_rep_refresh','v2_rep_visit','v2_rep_vote','v2_service_log','v2_service_order','v2_shop4_accounts','v2_shop4_commands','v2_shop4_holders','v2_shop4_lots','v2_shop4_notices','v2_shop4_offers','v2_shop4_open_days','v2_shop4_passive_days','v2_shop4_queue','v2_shop4_reclaim_runs','v2_shop4_settlements','v2_shop4_shifts','v2_shop4_storage','v2_so_album','v2_so_claim','v2_so_entry','v2_so_evidence','v2_so_receipt','v2_so_reward','v2_so_told_story','v2_street_events','v2_till'];
for(const schema of ['public','game'])test(`migration 220: ${schema}, twice, prefix isolation, origins, constraints, cascade and RLS`,async t=>{
 const v2Tables=schema==='game'?[...v2TablesBase,...gameTables].sort():v2TablesBase;
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());
 if(schema==='game'){await db.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp;');db.schema='game';}
 const baseline=fs.mkdtempSync(path.join(os.tmpdir(),'g0a2-migrations-'));
 t.after(()=>{assert.equal(path.dirname(path.resolve(baseline)),path.resolve(os.tmpdir()));assert.ok(path.basename(baseline).startsWith('g0a2-migrations-'));fs.rmSync(baseline,{recursive:true,force:true});});
 for(const file of fs.readdirSync(MIGRATIONS_DIR))if(/^\d{3}_.*\.sql$/.test(file)&&Number(file.slice(0,3))<220)fs.copyFileSync(path.join(MIGRATIONS_DIR,file),path.join(baseline,file));
 await migrate(db,{dir:baseline});
 const oldNames=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname=$1 ORDER BY tablename",[schema])).rows.map(r=>r.tablename);
 const first=await migrate(db);assert.ok(first.applied.includes('220_v2_core.sql'));assert.equal(first.current,232);assert.deepEqual((await migrate(db)).applied,[]);
 const finalNames=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname=$1 ORDER BY tablename",[schema])).rows.map(r=>r.tablename);
 assert.deepEqual(finalNames.filter(n=>!oldNames.includes(n)),v2Tables);assert.deepEqual(finalNames.filter(n=>/^(economy|talent)_/.test(n)),oldNames.filter(n=>/^(economy|talent)_/.test(n)));
 const v2=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname=$1 AND tablename LIKE 'v2_%' ORDER BY tablename",[schema])).rows;assert.deepEqual(v2.map(r=>r.tablename),v2Tables);
 assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname=$1 AND tablename LIKE 'economy_%'",[schema])).n,8);
 assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname=$1 AND (tablename LIKE 'economy_v2%' OR tablename LIKE 'talent_v2%')",[schema])).n,0);
 const otherTables=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname=$1 AND tablename LIKE 'v2_%' ORDER BY tablename",[schema==='game'?'public':'game'])).rows.map(r=>r.tablename);
 assert.deepEqual(otherTables,schema==='public'?gameTables:[]);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 await db.query('INSERT INTO v2_account(account_id) VALUES($1)',[id]);await db.query("INSERT INTO v2_day(account_id,vn_day) VALUES($1,'2026-11-05')",[id]);
 const row=await db.one('SELECT * FROM v2_account WHERE account_id=$1',[id]);assert.equal(row.origin,null);assert.equal(row.v2_started_at,null);assert.deepEqual(row.flags,{});
 const day=await db.one('SELECT * FROM v2_day WHERE account_id=$1',[id]);assert.equal(day.played_s,0);assert.equal(day.open_shop,false);assert.equal(day.u18_boost_s,0);
 const origins=loadTables().economy.origins;for(const origin of origins)await db.query('UPDATE v2_account SET origin=$2 WHERE account_id=$1',[id,origin.id]);
 await assert.rejects(db.query("UPDATE v2_account SET origin='other' WHERE account_id=$1",[id]),/check constraint/);
 for(const column of ['played_s','u18_boost_s'])await assert.rejects(db.query(`UPDATE v2_day SET ${column}=-1 WHERE account_id=$1`,[id]),/check constraint/);
 await assert.rejects(db.query("INSERT INTO v2_day(account_id,vn_day) VALUES($1,'2026-11-05')",[id]),/duplicate key/);
 const security=(await db.query("SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=$1 AND c.relname IN ('v2_account','v2_day')",[schema])).rows;
 assert.equal(security.length,2);for(const s of security){assert.equal(s.relrowsecurity,true);assert.equal(s.relforcerowsecurity,schema==='game');}
 assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_constraint WHERE contype='f' AND confrelid='accounts'::regclass AND confdeltype NOT IN ('c','n')")).n,0);
 if(schema==='game'){const policies=(await db.query("SELECT tablename,policyname,roles FROM pg_policies WHERE schemaname='game' AND tablename LIKE 'v2_%'")).rows;assert.equal(policies.length,v2Tables.length);for(const p of policies)assert.equal(p.policyname,'server_only');}
 if(schema==='public'){await db.exec('CREATE ROLE g0a2_public_owner; ALTER TABLE v2_account OWNER TO g0a2_public_owner; ALTER TABLE v2_day OWNER TO g0a2_public_owner; SET ROLE g0a2_public_owner;');assert.equal((await db.one('SELECT count(*)::int AS n FROM v2_account')).n,1);assert.equal((await db.one('SELECT count(*)::int AS n FROM v2_day')).n,1);await db.exec('RESET ROLE');}
 await db.query('DELETE FROM accounts WHERE id=$1',[id]);for(const name of ['v2_account','v2_day'])assert.equal((await db.one(`SELECT count(*)::int AS n FROM ${name}`)).n,0);
});
