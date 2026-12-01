import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';

const path = new URL('../src/db/migrations/230_events.sql', import.meta.url);
test('G15b migration230: isolated FK-free occurrence table, twice preserves rows, constraints and indexes', async t => {
  assert.ok(fs.existsSync(path), 'target migration230 v2_street_events is missing');
  const sql = fs.readFileSync(path, 'utf8'), db = await createDb({driver:'pglite'}); t.after(() => db.close());
  assert.doesNotMatch(sql, /\b(?:ALTER|DROP|REFERENCES|CREATE SCHEMA|SET search_path)\b/i);
  await db.exec('CREATE TABLE sentinel(id integer PRIMARY KEY); INSERT INTO sentinel VALUES(7)');
  const snapshot = () => db.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name");
  const before = (await snapshot()).rows;
  await db.exec(sql);
  assert.deepEqual((await snapshot()).rows, [...before, {table_name:'v2_street_events'}]);
  const insert = (id='k1.0.0', area='K1', type='rain_shower', day=0, start=5, end=7) =>
    db.query('INSERT INTO v2_street_events(occurrence_key,area,type,game_day,start_hour,end_hour) VALUES($1,$2,$3,$4,$5,$6)', [id,area,type,day,start,end]);
  await insert();
  const rows = (await db.query('SELECT * FROM v2_street_events')).rows;
  await db.exec(sql); assert.deepEqual((await db.query('SELECT * FROM v2_street_events')).rows, rows);
  assert.equal((await db.one('SELECT id FROM sentinel')).id, 7);
  assert.equal((await db.one("SELECT count(*)::int n FROM pg_constraint WHERE conrelid='v2_street_events'::regclass AND contype='f'")).n, 0);
  const indexes = (await db.query("SELECT indexname FROM pg_indexes WHERE tablename='v2_street_events'")).rows;
  assert.equal(indexes.length, 3);
  for (const args of [['k1.0.0'],['bad'],['k2.0.0','K9'],['k2.0.0','K2','Bad'],['k2.0.0','K2','rain_shower',0,-1,2],['k2.0.0','K2','rain_shower',0,5,5],['k2.0.0','K2','rain_shower',0,22,25],['k2.0.0','K2','rain_shower',0,1,5]]) await assert.rejects(insert(...args), /check constraint|duplicate key/);
  await assert.rejects(db.query("UPDATE v2_street_events SET started_at='2026-11-06',ended_at='2026-11-05'"), /check constraint/);
  console.log('G15b230: table delta=[v2_street_events], foreign keys=0, indexes=3, reapply rows identical');
});

test('G15b migration230 game schema: runner applies twice, preserves occurrences and owns server_only RLS', async t => {
  assert.ok(fs.existsSync(path), 'target migration230 v2_street_events is missing');
  const db=await createDb({driver:'pglite'});t.after(()=>db.close());
  await db.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp');
  db.schema='game';const first=await migrate(db);assert.ok(first.applied.includes('230_events.sql'));
  await db.query("INSERT INTO v2_street_events(occurrence_key,area,type,game_day,start_hour,end_hour) VALUES('k2.0.1','K2','rain_shower',0,17,18)");
  const before=(await db.query('SELECT * FROM game.v2_street_events')).rows;
  assert.deepEqual((await migrate(db)).applied,[]);
  await db.exec(fs.readFileSync(path,'utf8'));
  assert.deepEqual((await db.query('SELECT * FROM game.v2_street_events')).rows,before);
  assert.equal(await db.one("SELECT to_regclass('public.v2_street_events') AS name").then(r=>r.name),null);
  const security=await db.one("SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid='game.v2_street_events'::regclass");
  assert.deepEqual(security,{relrowsecurity:true,relforcerowsecurity:true});
  const policies=(await db.query("SELECT policyname,roles FROM pg_policies WHERE schemaname='game' AND tablename='v2_street_events'")).rows;
  assert.equal(policies.length,1);assert.equal(policies[0].policyname,'server_only');assert.deepEqual(policies[0].roles,['hp_game']);
  console.log('G15b230 game: public table absent, occurrence preserved, runner RLS=enabled+forced, server_only policy=hp_game');
});
