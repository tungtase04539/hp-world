import fs from 'node:fs';
fs.readFileSync(new URL('../../server/src/db/migrations/220_v2_core.sql',import.meta.url),'utf8');
import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {loadTables} from './harness.mjs';
for(const schema of ['public','game'])test(`migration 220: ${schema}, twice, prefix isolation, origins, constraints, cascade and RLS`,async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());
 if(schema==='game'){await db.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp;');db.schema='game';}
 const first=await migrate(db);assert.ok(first.applied.includes('220_v2_core.sql'));assert.equal(first.current,220);assert.deepEqual((await migrate(db)).applied,[]);
 const v2=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname=$1 AND tablename LIKE 'v2_%' ORDER BY tablename",[schema])).rows;assert.deepEqual(v2.map(r=>r.tablename),['v2_account','v2_day']);
 assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname=$1 AND tablename LIKE 'economy_%'",[schema])).n,8);
 assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname=$1 AND (tablename LIKE 'economy_v2%' OR tablename LIKE 'talent_v2%')",[schema])).n,0);
 assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname=$1 AND tablename LIKE 'v2_%'",[schema==='game'?'public':'game'])).n,0);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 await db.query('INSERT INTO v2_account(account_id) VALUES($1)',[id]);await db.query("INSERT INTO v2_day(account_id,vn_day) VALUES($1,'2026-11-05')",[id]);
 const row=await db.one('SELECT * FROM v2_account WHERE account_id=$1',[id]);assert.equal(row.origin,null);assert.equal(row.v2_started_at,null);assert.deepEqual(row.flags,{});
 const day=await db.one('SELECT * FROM v2_day WHERE account_id=$1',[id]);assert.equal(day.played_s,0);assert.equal(day.open_shop,false);assert.equal(day.u18_boost_s,0);
 const origins=loadTables().economy.origins;for(const origin of origins)await db.query('UPDATE v2_account SET origin=$2 WHERE account_id=$1',[id,origin.id]);
 await assert.rejects(db.query("UPDATE v2_account SET origin='other' WHERE account_id=$1",[id]),/check constraint/);
 for(const column of ['played_s','u18_boost_s'])await assert.rejects(db.query(`UPDATE v2_day SET ${column}=-1 WHERE account_id=$1`,[id]),/check constraint/);
 await assert.rejects(db.query("INSERT INTO v2_day(account_id,vn_day) VALUES($1,'2026-11-05')",[id]),/duplicate key/);
 const security=(await db.query("SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=$1 AND c.relname IN ('v2_account','v2_day')",[schema])).rows;
 assert.equal(security.length,2);for(const s of security){assert.equal(s.relrowsecurity,true);assert.equal(s.relforcerowsecurity,true);}
 assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_constraint WHERE contype='f' AND confrelid='accounts'::regclass AND confdeltype NOT IN ('c','n')")).n,0);
 if(schema==='game'){const policies=(await db.query("SELECT tablename,policyname,roles FROM pg_policies WHERE schemaname='game' AND tablename LIKE 'v2_%'")).rows;assert.equal(policies.length,2);for(const p of policies)assert.equal(p.policyname,'server_only');}
 await db.query('DELETE FROM accounts WHERE id=$1',[id]);for(const name of ['v2_account','v2_day'])assert.equal((await db.one(`SELECT count(*)::int AS n FROM ${name}`)).n,0);
});
