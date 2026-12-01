import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createGroupPolicy} from '../src/game/talent/group/policy.js';
import {lockCommandAccounts} from '../src/game/talent/command-locks.js';

test('G3 group consent uses accepted party and current two-way blocks',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const ids=[];for(let i=0;i<4;i++)ids.push((await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id);
 const party=(await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id',[ids[0]])).id;
 const policy=createGroupPolicy(),check=()=>db.tx(q=>policy.canJoin(q,ids[0],ids.slice(1)));
 assert.equal(await check(),false);
 for(const id of ids)await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[id,party]);
 assert.equal(await check(),true);
 for(const [from,to] of [[ids[0],ids[1]],[ids[1],ids[0]]]){
  await db.query("INSERT INTO social_blocks(account_id,target_id,kind) VALUES($1,$2,'block')",[from,to]);
  assert.equal(await check(),false);
  await db.query('DELETE FROM social_blocks');
 }
 await db.query('DELETE FROM game.party_member WHERE account_id=$1',[ids[3]]);
 assert.equal(await check(),false);
 assert.equal(await db.tx(q=>policy.canJoin(q,ids[0],[])),true);
 // Pending invitations do not constitute consent to group play.
 await db.query("INSERT INTO game.party_invite(party_id,from_id,to_id,expires_at) VALUES($1,$2,$3,now()+interval '10 minutes')",[party,ids[0],ids[3]]);
 assert.equal(await check(),false);
});

test('G3 multi-account locks precede actor/talent locks; query uses a sorted row lock',async()=>{
 const id='00000000-0000-4000-8000-000000000002',peer='00000000-0000-4000-8000-000000000001',calls=[];
 const q={
  async query(sql,args){calls.push({sql,args});return {rows:sql.startsWith('SELECT account_id')?[{account_id:peer},{account_id:id}]:[]};},
  async one(sql,args){calls.push({sql,args});return {id};}
 };
 await lockCommandAccounts(q,id,{instanceId:'00000000-0000-4000-8000-000000000003'});
 assert.match(calls[0].sql,/pg_advisory_xact_lock/);
 assert.match(calls[2].sql,/ORDER BY id FOR UPDATE/);
 assert.deepEqual(calls[2].args[0],[peer,id]);
 assert.match(calls[3].sql,/status='active' FOR UPDATE/);
 calls.length=0;
 await lockCommandAccounts(q,id,{instanceId:'AAAAAAAA-0000-4000-8000-000000000003'});
 assert.equal(calls[0].args[0],'aaaaaaaa-0000-4000-8000-000000000003');
 calls.length=0;await lockCommandAccounts(q,id,{});
 assert.match(calls[0].sql,/status='active' FOR UPDATE/);
 assert.equal(calls.some(c=>c.sql.includes('advisory')),false);
});
