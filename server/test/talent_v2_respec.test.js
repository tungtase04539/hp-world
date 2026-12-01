import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate,listMigrations} from '../src/db/migrate.js';
import {createTalents} from '../src/game/talent/core.js';
import {ledger} from '../src/game/quest3_store.js';
import {nodesA} from '../../js/shared/talent/branches-a.js';
import {nodesB} from '../../js/shared/talent/branches-b.js';
const time=Date.now(),now=()=>time;
let db;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});
after(async()=>db?.close());
const command=(kind,revision,extra={})=>({apiVersion:1,reqId:randomUUID(),expectedRevision:revision,kind,...extra});
async function fixture({v2=true,money=100000,active=false}={}){
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 const svc=createTalents({db,now,ledger,modules:{nodesA,nodesB},authority:{activeSession:async()=>active},...(v2?{v2:{enabled:true}}:{})});
 await svc.state(id);
 await db.query('UPDATE game.talent_accounts SET xp=100,level=1 WHERE account_id=$1',[id]);
 await db.query("INSERT INTO game.talent_unlocks VALUES($1,'story.1.3.claimed','fixture',0)",[id]);
 if(money)await db.tx(q=>ledger(q,id,'fixture:'+id,'fixture',money));
 await svc.command(id,command('learn',0,{nodeId:'trade.t1'}));
 return {id,svc};
}
test('G19 migration 232 applies once via runner, checksum is stable, explicit schema and cascading FK',async()=>{
 const migration=listMigrations().find(row=>row.version===232);assert.equal(migration.name,'232_talent_v2.sql');
 const sql=fs.readFileSync(new URL('../src/db/migrations/232_talent_v2.sql',import.meta.url),'utf8');
 assert.equal(migration.checksum,createHash('sha256').update(sql.replace(/\r\n/g,'\n')).digest('hex'));
 assert.match(sql,/CREATE TABLE game\.v2_talent_free_respec/);assert.doesNotMatch(sql,/ALTER\s+TABLE|CREATE\s+POLICY|GRANT\s|INSERT\s+INTO/i);
 assert.deepEqual((await migrate(db)).applied,[]);
 const receipt=await db.one('SELECT checksum FROM schema_migrations WHERE version=232');assert.equal(receipt.checksum,migration.checksum);
 const fk=await db.one("SELECT confdeltype FROM pg_constraint WHERE conrelid='game.v2_talent_free_respec'::regclass AND contype='f'");assert.equal(fk.confdeltype,'c');
});
test('G19 first respec is free, journaled and replayable; next respec debits exactly 30000',async()=>{
 const {id,svc}=await fixture(),first=command('respec_apply',1,{nodes:['trade.t1'],primaryRole:null});
 const before=await svc.state(id);assert.equal(before.freeRespecAvailable,true);
 const done=await svc.command(id,first);
 assert.deepEqual(done.result,{kind:'respec_apply',fee:0,free:true});assert.equal(done.snapshot.freeRespecAvailable,false);
 assert.equal(done.snapshot.respec.lastAppliedAt,time);assert.deepEqual(await svc.command(id,first),done);
 const row=await db.one('SELECT * FROM game.v2_talent_free_respec WHERE account_id=$1',[id]);
 assert.deepEqual(row,{account_id:id,req_id:first.reqId,used_at:time,old_nodes:['trade.t1'],new_nodes:['trade.t1'],primary_role:null});
 assert.equal((await db.one('SELECT count(*)::int AS n FROM game.talent_respecs WHERE account_id=$1',[id])).n,0);
 assert.equal((await db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1 AND source='talent_respec'",[id])).n,0);
 const next=await svc.command(id,command('respec_apply',2,{nodes:[],primaryRole:null}));assert.equal(next.snapshot.respec.lastAppliedAt,time);
 const fee=await db.one('SELECT fee FROM game.talent_respecs WHERE account_id=$1',[id]);assert.equal(fee.fee,30000);
 assert.equal((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id])).balance,70000);
 await assert.rejects(svc.command(id,{...first,nodes:[]}),/req_reused/);
 await db.query('DELETE FROM accounts WHERE id=$1',[id]);assert.equal(await db.one('SELECT 1 FROM game.v2_talent_free_respec WHERE account_id=$1',[id]),null);
});
test('G19 failed validation or active session retains gift; free respec needs no money',async()=>{
 const {id,svc}=await fixture({money:0});
 await assert.rejects(svc.command(id,command('respec_apply',1,{nodes:['craft.t2'],primaryRole:null})),/story_required/);
 await assert.rejects(svc.command(id,command('respec_apply',1,{nodes:['trade.t1'],primaryRole:'trade'})),/not_eligible/);
 assert.equal((await svc.state(id)).freeRespecAvailable,true);
 const locked=await fixture({active:true});
 await assert.rejects(locked.svc.command(locked.id,command('respec_apply',1,{nodes:[],primaryRole:null})),/active_session/);
 assert.equal((await locked.svc.state(locked.id)).freeRespecAvailable,true);
 assert.equal((await svc.command(id,command('respec_apply',1,{nodes:['trade.t1'],primaryRole:null}))).result.free,true);
 await assert.rejects(svc.command(id,command('respec_apply',2,{nodes:[],primaryRole:null})),/insufficient_money/);
 assert.equal((await svc.state(id)).freeRespecAvailable,false);
});
test('G19 flag off keeps paid first respec and exact legacy response shape even with a gifted row',async()=>{
 const {id,svc}=await fixture({v2:false});
 await db.query("INSERT INTO game.v2_talent_free_respec(account_id,req_id,used_at,old_nodes,new_nodes) VALUES($1,$2,$3,'[]','[]')",[id,randomUUID(),time+1000]);
 const before=await svc.state(id);assert.equal(Object.hasOwn(before,'freeRespecAvailable'),false);assert.equal(before.respec.lastAppliedAt,null);
 const result=await svc.command(id,command('respec_apply',1,{nodes:[],primaryRole:null}));
 assert.deepEqual(result.result,{kind:'respec_apply'});assert.equal(Object.hasOwn(result.snapshot,'freeRespecAvailable'),false);
 assert.equal((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id])).balance,70000);
});
test('G19 free respec table is forced RLS/server-only under game schema runner',async()=>{
 const secure=await createDb({driver:'pglite',pgliteDir:'memory'});
 try{
  await secure.exec('CREATE SCHEMA game;SET search_path=game,pg_catalog;CREATE ROLE hp_game;CREATE ROLE anon;CREATE ROLE authenticated;');secure.schema='game';
  await migrate(secure);assert.deepEqual((await migrate(secure)).applied,[]);
  assert.equal((await secure.one("SELECT relrowsecurity AND relforcerowsecurity AS enabled FROM pg_class WHERE oid='game.v2_talent_free_respec'::regclass")).enabled,true);
  const policies=(await secure.query("SELECT policyname FROM pg_policies WHERE schemaname='game' AND tablename='v2_talent_free_respec'")).rows;
  assert.deepEqual(policies,[{policyname:'server_only'}]);
  for(const role of ['anon','authenticated'])await assert.rejects(secure.tx(async q=>{await q.exec('SET LOCAL ROLE '+role);await q.query('SELECT * FROM game.v2_talent_free_respec');}),/permission denied/);
 }finally{await secure.close();}
});
