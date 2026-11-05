import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
fs.readFileSync(new URL('../src/db/migrations/226_services.sql', import.meta.url));
const names=['v2_passive_credit','v2_passive_day','v2_service_log','v2_service_order','v2_till'];
for(const schema of ['public','game'])test(`G11 migration: ${schema}, twice, checks, uniqueness, cascade, C2 and RLS`,async t=>{
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());
  if(schema==='game'){await db.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp;');db.schema='game';}
  const first=await migrate(db);assert.ok(first.applied.includes('226_services.sql'));assert.deepEqual((await migrate(db)).applied,[]);
  assert.deepEqual((await db.query('SELECT tablename FROM pg_tables WHERE schemaname=$1 AND tablename=ANY($2) ORDER BY tablename',[schema,names])).rows.map(r=>r.tablename),names);
  assert.equal((await db.one("SELECT count(*)::int n FROM pg_tables WHERE schemaname=$1 AND tablename LIKE 'economy_%'",[schema])).n,8);
  const a=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id,b=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  await db.query("INSERT INTO v2_passive_day VALUES($1,'2026-11-05',0)",[a]);
  await db.query("INSERT INTO v2_till(account_id,bucket) VALUES($1,'shop')",[a]);
  await db.query("INSERT INTO v2_passive_credit(key,account_id,vn_day,bucket,source,requested,applied,created_at) VALUES('credit:a',$1,'2026-11-05','shop','accrual',1,1,'2026-11-05')",[a]);
  const order=(await db.one("INSERT INTO v2_service_order(buyer_id,seller_id,kind,job_id,quoted_price,price_factor,target,start_request,created_at,expires_at) VALUES($1,$2,'eat','phu_bep',15000,1,'{}','request_0001','2026-11-05','2026-11-06') RETURNING id",[a,b])).id;
  await db.query("INSERT INTO v2_service_log(order_id,buyer_id,seller_id,kind,vn_day,counted,buyer_paid,seller_got,into_till,seconds,receipt,created_at) VALUES($1,$2,$3,'eat','2026-11-05',true,15000,1000,1000,60,'{}','2026-11-05')",[order,a,b]);
  const bad=sql=>assert.rejects(db.query(sql,[a]),/check constraint/);
  for(const sql of ["UPDATE v2_passive_day SET earned=-1 WHERE account_id=$1","UPDATE v2_till SET amount=-1 WHERE account_id=$1","UPDATE v2_till SET bucket='bad' WHERE account_id=$1","UPDATE v2_passive_credit SET key='UPPER' WHERE account_id=$1","UPDATE v2_passive_credit SET source='bad-source' WHERE account_id=$1","UPDATE v2_passive_credit SET bucket='bad' WHERE account_id=$1","UPDATE v2_passive_credit SET requested=-1 WHERE account_id=$1","UPDATE v2_passive_credit SET applied=-1 WHERE account_id=$1","UPDATE v2_passive_credit SET applied=2 WHERE account_id=$1","UPDATE v2_service_order SET seller_id=buyer_id WHERE buyer_id=$1","UPDATE v2_service_order SET kind='bad' WHERE buyer_id=$1","UPDATE v2_service_order SET job_id='UPPER' WHERE buyer_id=$1","UPDATE v2_service_order SET status='bad' WHERE buyer_id=$1","UPDATE v2_service_order SET quoted_price=-1 WHERE buyer_id=$1","UPDATE v2_service_order SET price_factor=0.799 WHERE buyer_id=$1","UPDATE v2_service_order SET price_factor=1.201 WHERE buyer_id=$1","UPDATE v2_service_order SET target=jsonb_build_object('id',repeat('a',513)) WHERE buyer_id=$1","UPDATE v2_service_log SET kind='bad' WHERE buyer_id=$1","UPDATE v2_service_log SET buyer_paid=-1 WHERE buyer_id=$1","UPDATE v2_service_log SET seller_got=-1 WHERE buyer_id=$1","UPDATE v2_service_log SET into_till=-1 WHERE buyer_id=$1","UPDATE v2_service_log SET into_till=1001 WHERE buyer_id=$1","UPDATE v2_service_log SET seconds=-1 WHERE buyer_id=$1"] )await bad(sql);
  for(const sql of ["UPDATE v2_passive_credit SET accrual='[]' WHERE account_id=$1","UPDATE v2_service_order SET target='[]' WHERE buyer_id=$1","UPDATE v2_service_order SET quote_details='[]' WHERE buyer_id=$1","UPDATE v2_service_order SET quote_details=jsonb_build_object('a',repeat('a',4097)) WHERE buyer_id=$1","UPDATE v2_service_order SET start_request='UPPER' WHERE buyer_id=$1","UPDATE v2_service_log SET lease_from='2026-11-06',lease_until='2026-11-05' WHERE buyer_id=$1","UPDATE v2_service_log SET lease_from='2026-11-06',lease_until=NULL WHERE buyer_id=$1"] )await bad(sql);
  await assert.rejects(db.query("INSERT INTO v2_service_order(buyer_id,seller_id,kind,quoted_price,price_factor,target,start_request,created_at,expires_at) SELECT buyer_id,seller_id,kind,quoted_price,price_factor,target,'other_0001',created_at,expires_at FROM v2_service_order WHERE id=$1",[order]),/duplicate key/);
  await db.query("UPDATE v2_service_order SET status='done' WHERE id=$1",[order]);
  await assert.rejects(db.query("INSERT INTO v2_service_order(buyer_id,seller_id,kind,quoted_price,price_factor,target,start_request,created_at,expires_at) SELECT buyer_id,seller_id,kind,quoted_price,price_factor,target,start_request,created_at,expires_at FROM v2_service_order WHERE id=$1",[order]),/duplicate key/);
  const rows=(await db.query('SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=$1 AND relname=ANY($2)',[schema,names])).rows;
  assert.equal(rows.length,5);for(const r of rows){assert.equal(r.relrowsecurity,true);assert.equal(r.relforcerowsecurity,schema==='game');}
  assert.equal((await db.one("SELECT count(*)::int n FROM pg_constraint WHERE contype='f' AND confrelid='accounts'::regclass AND confdeltype NOT IN ('c','n')")).n,0);
  if(schema==='game')assert.equal((await db.one("SELECT count(*)::int n FROM pg_policies WHERE schemaname='game' AND tablename=ANY($1) AND policyname='server_only'",[names])).n,5);
  if(schema==='public'){await db.exec('CREATE ROLE g11_public_owner;');for(const name of names)await db.exec(`ALTER TABLE ${name} OWNER TO g11_public_owner`);await db.exec('SET ROLE g11_public_owner');assert.equal((await db.one('SELECT count(*)::int n FROM v2_till')).n,1);await db.exec('RESET ROLE');}
  await db.query('DELETE FROM accounts WHERE id=$1',[a]);for(const name of names)assert.equal((await db.one(`SELECT count(*)::int n FROM ${name}`)).n,0);
});
