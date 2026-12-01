import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
test('account cascade preserves anonymous deletion audit and sanction history',async()=>{
 const db=await createDb({driver:'pglite'});
 try{
 await migrate(db);const {id}=await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
 await db.query("INSERT INTO deletion_requests(account_id,status,done_at,done_by) VALUES($1,'done',now(),'owner')",[id]);
 await db.query("INSERT INTO sanctions(account_id,kind) VALUES($1,'warn')",[id]);
 await db.query('DELETE FROM accounts WHERE id=$1',[id]);
 const audit=await db.one('SELECT * FROM deletion_requests');
 assert.ok(audit);assert.equal(audit.account_id,null);assert.equal(audit.status,'done');assert.ok(audit.done_at);
 const sanction=await db.one('SELECT * FROM sanctions');assert.ok(sanction);assert.equal(sanction.account_id,null);
 }finally{await db.close();}
});
test('restricted Auth cascade preserves detached audit under forced game RLS',async()=>{
 const db=await createDb({driver:'pglite'});
 try{
 await db.exec(`CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE ROLE fixture_auth;GRANT USAGE ON SCHEMA auth TO fixture_auth;GRANT SELECT,DELETE ON auth.users TO fixture_auth;CREATE SCHEMA game;SET search_path=game,pg_catalog;CREATE ROLE hp_game;CREATE ROLE anon;CREATE ROLE authenticated;`);
 db.schema='game';await migrate(db);await migrate(db);
 const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';await db.query('INSERT INTO auth.users VALUES($1)',[id]);await db.query('INSERT INTO accounts(id) VALUES($1)',[id]);
 await db.query("INSERT INTO deletion_requests(account_id,status,done_at) VALUES($1,'done',now())",[id]);await db.query("INSERT INTO sanctions(account_id,kind) VALUES($1,'warn')",[id]);
 await db.tx(async q=>{await q.exec('SET LOCAL ROLE fixture_auth');await q.query('DELETE FROM auth.users WHERE id=$1',[id]);});
 assert.equal((await db.one('SELECT * FROM deletion_requests')).account_id,null);assert.equal((await db.one('SELECT * FROM sanctions')).account_id,null);
 assert.equal(await db.one('SELECT * FROM accounts'),null);
 for(const table of ['deletion_requests','sanctions'])await assert.rejects(db.tx(async q=>{await q.exec('SET LOCAL ROLE fixture_auth');await q.exec('SELECT * FROM game.'+table);}),/permission denied/);
 }finally{await db.close();}
});
test('direct Auth/account deletion completes pending request rather than leaving an unserviceable queue item',async()=>{
 const db=await createDb({driver:'pglite'});
 try{await migrate(db);const {id}=await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
 await db.query('INSERT INTO deletion_requests(account_id) VALUES($1)',[id]);await db.query('DELETE FROM accounts WHERE id=$1',[id]);
 const r=await db.one('SELECT * FROM deletion_requests');assert.equal(r.status,'done');assert.equal(r.account_id,null);assert.ok(r.done_at);assert.equal(r.done_by,'auth');
 }finally{await db.close();}
});
