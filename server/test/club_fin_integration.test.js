import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createClubs} from '../src/game/clubs.js';
import {createInteriors} from '../src/game/interiors.js';

test('FIN integration: dissolution revokes HQ guests and cancels hosted/opponent tournaments while preserving history',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 let time=Date.now();
 const clubs=createClubs({db,now:()=>time,rankSnapshot:async()=>({earnedPoints:0,modifiers:{},floor:'rookie'})});
 const cmd=(id,kind,data={})=>clubs.command(id,{reqId:randomUUID(),kind,...data});
 const players=[];
 for(const name of ['Hoi Neo','Hoi Song','Hoi Hoa']){
  const id=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  await db.query("INSERT INTO identities(provider,subject,account_id) VALUES('google',$1,$2)",['fin:'+id,id]);
  players.push({id,club:(await cmd(id,'create',{name,badge:{part:'flower',color:'#168b88'}})).created,name});
 }
 const [a,b,guest]=players;
 await db.query("UPDATE game.clubs SET headquarters='front-opera',lease_until=$2 WHERE id=$1",[a.club,new Date(time+86400000)]);
 await db.query('INSERT INTO game.club_hq_guests(club_id,account_id,invited_by,expires_at) VALUES($1,$2,$3,$4)',[a.club,guest.id,a.id,new Date(time+86400000)]);
 const interiors=createInteriors({db,now:()=>time,position:async()=>({x:0,z:0,at:time}),clubPlace:()=>({x:0,z:0,wallX:0,wallZ:0,yaw:0})});
 await interiors.command(guest.id,{action:'join',location:`club:${a.club}`});
 const make=async owner=>(await cmd(owner,'tournament_create',{name:'Cup Pho',discipline:'chess',format:'knockout',startsAt:new Date(time+61000).toISOString()})).tournamentId;
 const hosted=await make(a.id),opponent=await make(b.id),history=await make(b.id);
 for(const tid of [hosted,opponent])for(const p of [a,b])await cmd(p.id,'tournament_register',{tournamentId:tid});
 await db.query("UPDATE game.club_tournaments SET state='completed' WHERE id=$1",[history]);
 time+=62000;
 await cmd(b.id,'tournament_draw',{tournamentId:opponent});
 const before=await db.one('SELECT count(*)::int AS n FROM game.club_tournament_entries');
 await db.query('INSERT INTO game.club_merit(account_id,balance) VALUES($1,42)',[a.id]);
 const challenge=await cmd(a.id,'disband_prepare');time+=10001;
 const receipt={reqId:randomUUID(),kind:'disband',token:challenge.token,name:a.name};
 await clubs.command(a.id,receipt);await clubs.command(a.id,receipt);
 for(const tid of [hosted,opponent])assert.equal((await db.one('SELECT state FROM game.club_tournaments WHERE id=$1',[tid])).state,'cancelled');
 assert.equal((await db.one('SELECT state FROM game.club_tournaments WHERE id=$1',[history])).state,'completed');
 assert.deepEqual(await db.one('SELECT count(*)::int AS n FROM game.club_tournament_entries'),before);
 assert.equal((await clubs.state(a.id)).merit,42);
 assert.equal((await clubs.state(b.id)).member.club_id,b.club);
 assert.equal((await db.one('SELECT count(*)::int AS n FROM game.club_hq_guests WHERE club_id=$1',[a.club])).n,0);
 await assert.rejects(interiors.command(guest.id,{action:'poll'}));
 await assert.rejects(cmd(b.id,'tournament_claim',{tournamentId:opponent}),{code:'tournament_closed'});
 const match=await db.one('SELECT id FROM game.club_tournament_matches WHERE tournament_id=$1',[opponent]);
 await assert.rejects(cmd(b.id,'tournament_result',{matchId:match.id}),{code:'tournament_closed'});
});
