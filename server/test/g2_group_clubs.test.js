import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createGroupClubs} from '../src/game/talent/group/clubs.js';

test('G2 group guild adapter: transaction rollback, durable dedupe, VN day cap across guilds and membership continuity',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const id=(await db.one("INSERT INTO accounts(status,age_band) VALUES('active','18+') RETURNING id")).id;
 const clubs=[randomUUID(),randomUUID()];let time=Date.UTC(2026,9,26,10);
 for(const c of clubs)await db.query("INSERT INTO game.clubs(id,name,badge) VALUES($1,$2,'{}')",[c,c]);
 await db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'google',$2)",[id,id]);
 const joined=time-86400000;
 await db.query("INSERT INTO game.club_members(account_id,club_id,role,joined_at) VALUES($1,$2,'member',$3)",[id,clubs[0],new Date(joined)]);
 const adapter=()=>createGroupClubs({now:()=>time});
 async function mission(club=clubs[0],joinedAt=joined){
  const instanceId=randomUUID(),s={id:instanceId,kind:'group',state:'active',fullRoles:true,practice:false,startedAt:time-720000,catalogSnapshot:{durationMs:720000,steps:[{}]},steps:[{}],members:[{accountId:id,clubAtStart:{id:club,joinedAt}}]};
  await db.query("INSERT INTO game.talent_instances(id,kind,definition_id,owner_id,state,revision,config,roster_snapshot,catalog_version) VALUES($1,'group','dinner',$2,'active',1,$3,'{}','talent-1')",[instanceId,id,JSON.stringify({moduleState:s})]);
  return {instanceId,sourceId:`completion:${instanceId}:${id}`,merit:12,points:6};
 }
 const first=await mission();
 await assert.rejects(db.tx(async q=>{await adapter().award(q,id,first);throw Error('abort');}),/abort/);
 assert.equal((await db.one('SELECT count(*)::int AS n FROM game.club_ledger')).n,0);
 assert.deepEqual(await db.tx(q=>adapter().award(q,id,first)),{merit:12,points:6,duplicate:false});
 assert.deepEqual(await db.tx(q=>adapter().award(q,id,first)),{duplicate:true});
 await db.query('UPDATE game.club_members SET club_id=$2 WHERE account_id=$1',[id,clubs[1]]);
 const second=await mission(clubs[1]);
 assert.equal((await db.tx(q=>adapter().award(q,id,second))).merit,12);
 const third=await mission(clubs[1]);
 assert.deepEqual(await db.tx(q=>adapter().award(q,id,third)),{merit:0,points:0,duplicate:false});
 assert.equal((await db.one('SELECT balance FROM game.club_merit WHERE account_id=$1',[id])).balance,24);
 assert.equal((await db.one('SELECT sum(points)::int AS n FROM game.clubs')).n,12);
 await assert.rejects(db.tx(q=>adapter().award(q,id,{...third,sourceId:'forged'})),/bad_payload/);
 const changed=await mission(clubs[1]);
 await db.query('UPDATE game.club_members SET joined_at=$2 WHERE account_id=$1',[id,new Date(joined+1)]);
 assert.deepEqual(await db.tx(q=>adapter().award(q,id,changed)),{eligible:false});
 time=Date.UTC(2026,9,26,17); // midnight in Vietnam; independent cap on the next day
 const next=await mission(clubs[1],joined+1);
 assert.equal((await db.tx(q=>adapter().award(q,id,next))).merit,12);
 const stale=await mission(clubs[1],joined+1);
 const ledgerCount=(await db.one('SELECT count(*)::int n FROM game.club_ledger')).n;
 await db.tx(async q=>{
  const wrapped={...q,one:async(sql,args)=>{const r=await q.one(sql,args);if(sql.startsWith('SELECT id,dissolved_at FROM game.clubs'))await q.query('DELETE FROM game.club_members WHERE account_id=$1',[id]);return r;}};
  assert.deepEqual(await adapter().award(wrapped,id,stale),{eligible:false});
 });
 assert.equal((await db.one('SELECT count(*)::int n FROM game.club_ledger')).n,ledgerCount);
 await db.query("INSERT INTO game.club_members(account_id,club_id,role,joined_at) VALUES($1,$2,'member',$3)",[id,clubs[1],new Date(joined+1)]);
 await db.query("DELETE FROM identities WHERE account_id=$1 AND provider='google'",[id]);
 const anonymous=await mission(clubs[1],joined+1);
 assert.deepEqual(await db.tx(q=>adapter().award(q,id,anonymous)),{eligible:false});
 const before=(await db.one('SELECT count(*)::int AS n FROM game.club_ledger')).n;
 await assert.rejects(db.tx(q=>adapter().award(q,id,{...anonymous,merit:999})),/not_eligible/);
 await db.query("UPDATE accounts SET status='banned' WHERE id=$1",[id]);
 await assert.rejects(db.tx(q=>adapter().award(q,id,anonymous)),/not_eligible/);
 assert.equal((await db.one('SELECT count(*)::int AS n FROM game.club_ledger')).n,before);
});
