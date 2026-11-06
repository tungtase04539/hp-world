import {randomUUID} from 'node:crypto';
import {createDb} from '../../../server/src/db/db.js';
import {migrate} from '../../../server/src/db/migrate.js';
import {createClubs,clubLedgerEntry} from '../../../server/src/game/clubs.js';
import {createClubTournaments} from '../../../server/src/game/club_tournaments.js';
import {createV2Bus} from '../../../server/src/game/v2/bus.js';
import {WEEKLY_CUPS, BOARDS} from '../../../js/shared/v2/rep.js';

export const MONDAY = Date.parse('2026-11-01T17:00:00Z'), DAY = 86400000;
export async function setup(t, options = {}) {
  const db = await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());
  const migration = await migrate(db);let clock = options.at ?? MONDAY;
  const powers = new Map(), identity = async(q,id)=>(await q.one("SELECT subject FROM identities WHERE account_id=$1 AND provider='google'",[id]))?.subject;
  const rankSnapshot = async(q,id)=>({earnedPoints:powers.get(id) ?? 0,modifiers:{},floor:'rookie'});
  const bus = createV2Bus(), events=[];bus.on('v2.cup.updated', e=>events.push(e));
  const make = extra => options.factory({db,now:()=>clock,tables:{cups:WEEKLY_CUPS,boards:BOARDS},identityKey:identity,rankSnapshot,entry:clubLedgerEntry,
    tournaments:createClubTournaments({now:()=>clock,rankSnapshot,linked:identity,entry:clubLedgerEntry}),bus,...options,...extra});
  const cups = make(), clubs = createClubs({db,now:()=>clock,identity,rankSnapshot});
  const cmd = (id,kind,data={})=>clubs.command(id,{kind,reqId:randomUUID(),...data});
  async function actor({band='18+',linked=true,clubId=null,role='member',name}={}) {
    const id=randomUUID();await db.query('INSERT INTO accounts(id,age_band) VALUES($1,$2)',[id,band]);
    if(linked)await db.query("INSERT INTO identities(provider,subject,account_id) VALUES('google',$1,$2)",['g17b:'+id,id]);
    if(clubId)await db.query('INSERT INTO game.club_members(account_id,club_id,role,joined_at) VALUES($1,$2,$3,$4)',[id,clubId,role,new Date(clock-DAY)]);
    return id;
  }
  async function club(name='Hoi Neo') {const id=randomUUID();await db.query('INSERT INTO game.clubs(id,name,badge) VALUES($1,$2,$3)',[id,name,JSON.stringify({part:'flower',color:'#168b88'})]);return id;}
  async function task(accountId,jobId,acceptedAtMs,finishedAtMs,{quality=1,valid=true,flags=[],status='done'}={}) {
    const id=randomUUID();await db.query('INSERT INTO v2_jobs4_task(id,account_id,task_id,job_id,rank,seed,task,status,quality,valid,flags,accepted_at,finished_at,expires_at,min_duration_s) VALUES($1,$2,$3,$4,\'hoc_viec\',\'g17b\',\'{}\',$5,$6,$7,$8,$9,$10,$11,0)',
      [id,accountId,'j4:'+id,jobId,status,quality,valid,JSON.stringify(flags),new Date(acceptedAtMs),new Date(finishedAtMs),new Date(finishedAtMs+DAY)]);return id;
  }
  const counts = async()=>({
    awards:(await db.one('SELECT count(*)::int AS n FROM v2_cup_award')).n,
    ledger:(await db.one("SELECT count(*)::int AS n FROM game.club_ledger WHERE source='cup'")).n,
    titles:(await db.one("SELECT count(*)::int AS n FROM game.club_items WHERE item_id LIKE 'cup-%'")).n,
    wallet:(await db.one('SELECT count(*)::int AS n FROM wallet_ledger')).n,
    merit:(await db.query('SELECT * FROM game.club_merit ORDER BY account_id')).rows,
    seasons:(await db.query('SELECT * FROM game.club_seasons ORDER BY club_id,season')).rows,
    events:(await db.query('SELECT * FROM game.club_events ORDER BY id')).rows,
  });
  return {db,cups,clubs,cmd,actor,club,task,counts,powers,bus,events,identity,rankSnapshot,make,migration,
    now:()=>clock,set:at=>{clock=at;},advance:ms=>{clock+=ms;}};
}
