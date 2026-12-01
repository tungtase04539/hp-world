import {seasonAt} from '../../js/shared/club.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {lockRank,instanceStore} from '../src/game/talent/store.js';
import {createTalents} from '../src/game/talent/core.js';
test('TAL CORE: D14 runner forces RLS, denies clients, restricted Auth deletion cascades without game grants',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());
 await db.exec(`CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE ROLE talent_auth;GRANT USAGE ON SCHEMA auth TO talent_auth;GRANT SELECT,DELETE ON auth.users TO talent_auth;CREATE SCHEMA game;SET search_path=game,pg_catalog;CREATE ROLE hp_game;CREATE ROLE anon;CREATE ROLE authenticated;`);db.schema='game';await migrate(db);await migrate(db);
 const id=crypto.randomUUID();await db.query('INSERT INTO auth.users VALUES($1)',[id]);await db.query('INSERT INTO accounts(id) VALUES($1)',[id]);
 const svc=createTalents({db});await svc.state(id);
 const tables=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname='game' AND tablename LIKE 'talent_%'")).rows;
 for(const {tablename} of tables){assert.equal((await db.one('SELECT relrowsecurity AND relforcerowsecurity AS enabled FROM pg_class WHERE oid=$1::regclass',['game.'+tablename])).enabled,true);
  for(const role of ['anon','authenticated'])await assert.rejects(db.tx(async q=>{await q.exec('SET LOCAL ROLE '+role);await q.exec('SELECT * FROM game.'+tablename);}),/permission denied/);
 }
 const other=crypto.randomUUID(),groupId=crypto.randomUUID();await db.query('INSERT INTO auth.users VALUES($1)',[other]);await db.query('INSERT INTO accounts(id) VALUES($1)',[other]);
 await db.query("INSERT INTO game.talent_instances(id,kind,definition_id,owner_id,state,config) VALUES($1,'group','dinner',$2,'forming',$3)",[groupId,other,JSON.stringify({privateMember:id})]);
 await db.query("INSERT INTO game.talent_members(instance_id,account_id,role_id,consented_at,joined_at) VALUES($1,$2,'craft',0,0)",[groupId,id]);
 await db.tx(q=>lockRank(q,id,String(seasonAt(Date.now())),'chess','expert',14,'effect-hash'));
 assert.equal(await db.tx(q=>lockRank(q,id,String(seasonAt(Date.now())),'chess','rookie',14,'new-effects')),'expert');
 assert.equal((await svc.state(id)).rank.chess.floor,'expert');
 await db.query('INSERT INTO game.life_rooms VALUES($1,$2,now())',['talent-room',JSON.stringify({players:{[id]:{}}})]);
 await db.tx(async q=>{await q.exec('SET LOCAL ROLE talent_auth');await q.query('DELETE FROM auth.users WHERE id=$1',[id]);});
 assert.equal(await db.one('SELECT * FROM game.talent_instances WHERE id=$1',[groupId]),null);assert.ok(await db.one('SELECT id FROM accounts WHERE id=$1',[other]));
 assert.equal(await db.one('SELECT id FROM accounts WHERE id=$1',[id]),null);assert.equal((await db.one('SELECT count(*)::int n FROM game.talent_accounts')).n,0);assert.equal((await db.one('SELECT count(*)::int n FROM game.talent_rank_floors')).n,0);
 await assert.rejects(db.tx(async q=>{await q.exec('SET LOCAL ROLE talent_auth');await q.exec('SELECT * FROM game.talent_accounts');}),/permission denied/);
});
test('TAL CORE: durable roster state and monotonic terminal state',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id,instanceId=crypto.randomUUID(),store=instanceStore();
 const s={id:instanceId,kind:'group',definitionId:'dinner',ownerId:id,state:'forming',revision:0,catalogVersion:'talent-1',createdAt:Date.now(),members:[{accountId:id,roleId:'craft',joinedAt:Date.now()}],steps:[]};
 await db.tx(q=>store.save(q,s));assert.deepEqual(await db.tx(q=>instanceStore().load(q,instanceId)),s);
 await db.tx(q=>store.save(q,{...s,state:'completed',revision:1}));await assert.rejects(db.tx(q=>store.save(q,{...s,state:'active',revision:2})),/active_session/);
});
