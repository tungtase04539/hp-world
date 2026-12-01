import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDb} from '../src/db/db.js';
test('Auth cascade scrubs LIFE1 rooms without granting the Auth role game access',async()=>{
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});
  const uid='11111111-2222-4333-8444-555555555555';
  try {
    await db.exec(`CREATE ROLE pre_c2b_auth;
      CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
      GRANT USAGE ON SCHEMA auth TO pre_c2b_auth;
      GRANT SELECT,DELETE ON auth.users TO pre_c2b_auth;
      CREATE SCHEMA game; SET search_path=game,pg_catalog;
      CREATE TABLE accounts(id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,status text DEFAULT 'active');`);
    await db.exec(fs.readFileSync(new URL('../src/db/migrations/160_street_life.sql',import.meta.url),'utf8'));
    await db.exec(fs.readFileSync(new URL('../src/db/migrations/161_life_auth_cascade.sql',import.meta.url),'utf8'));
    const fn=await db.one("SELECT prosecdef,proconfig FROM pg_proc WHERE oid='game.life_forget_account()'::regprocedure");
    assert.equal(fn.prosecdef,true,'restricted Auth cascades require the hardened cleanup trigger');
    assert.ok(fn.proconfig.includes('search_path=pg_catalog, game, pg_temp'));
    await db.query('INSERT INTO auth.users VALUES($1)',[uid]);await db.query('INSERT INTO game.accounts(id) VALUES($1)',[uid]);
    await db.query('INSERT INTO game.life_rooms VALUES($1,$2,now()),($3,$4,now())',['owned',JSON.stringify({players:{[uid]:{}}}),'other',JSON.stringify({players:{other:{}}})]);
    await db.tx(async q=>{await q.exec('SET LOCAL ROLE pre_c2b_auth');await q.query('DELETE FROM auth.users WHERE id=$1',[uid]);});
    assert.equal(await db.one('SELECT id FROM game.accounts WHERE id=$1',[uid]),null);
    assert.deepEqual((await db.query('SELECT id FROM game.life_rooms')).rows,[{id:'other'}]);
    await assert.rejects(db.tx(async q=>{await q.exec('SET LOCAL ROLE pre_c2b_auth');await q.exec('SELECT * FROM game.life_rooms');}),e=>e.message.includes('permission denied'));
  } finally {await db.close();}
});
