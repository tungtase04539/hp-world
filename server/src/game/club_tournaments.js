import {randomUUID,createHash} from 'node:crypto';
import {tournamentFixtures,tournamentStandings,CLUB_BRACKETS} from '../../../js/shared/club_tournament.js';
import {rankFor} from '../../../js/talent/group/rank.js';
import {lockRank,lockAccount} from './talent/store.js';
import {seasonAt,weekAt,CLUB_EPOCH,WEEK} from '../../../js/shared/club.js';
import {vnDay} from '../../../js/shared/talent/core.js';
const need=(v,code='tournament_invalid',status=409)=>{if(!v)throw Object.assign(Error(code),{code,status});};
export const tournamentCommands={tournament_create:['name','discipline','format','startsAt'],tournament_register:['tournamentId'],tournament_draw:['tournamentId'],tournament_result:['matchId'],tournament_claim:['tournamentId']};
// G17b system tournaments reuse the existing chess lifecycle; only the cup marker grants system draw rights.
export async function createSystem(q,{name,startsAt}) {
 const at=+new Date(startsAt);need(typeof name==='string'&&name.trim()&&name.length<=128&&Number.isFinite(at),'tournament_invalid',400);
 const tid=randomUUID();
 await q.query("INSERT INTO game.club_tournaments(id,club_id,name,discipline,format,starts_at) VALUES($1,NULL,$2,'chess','knockout',$3)",[tid,name,new Date(at)]);
 return {ok:true,tournamentId:tid};
}
export function createClubTournaments({now=Date.now,rankSnapshot,linked,entry}={}) {
 async function rank(q,id,discipline,lock=false){
  need(rankSnapshot,'service_unavailable',503);
  if(lock)await lockAccount(q,id);
  const s=await rankSnapshot(q,id,discipline),bracket=rankFor({earnedPoints:s.earnedPoints,modifiers:s.modifiers,rankFloor:s.floor||'rookie',discipline});
  if(lock)await lockRank(q,id,String(seasonAt(now())),discipline,bracket,s.earnedPoints,createHash('sha256').update(JSON.stringify(s.modifiers)).digest('hex'));
  return {bracket,snapshot:s};
 }
 async function continuity(q,e){
  const m=e?.account_id&&await q.one('SELECT * FROM game.club_members WHERE account_id=$1',[e.account_id]);
  need(m&&m.club_id===e.club_id&&+new Date(m.joined_at)===+new Date(e.joined_at),'club_changed',403);
  const a=await q.one('SELECT status,age_band FROM accounts WHERE id=$1',[e.account_id]);
  need(a?.status==='active'&&['16-17','18+'].includes(a.age_band)&&await linked(q,e.account_id)===e.identity_key,'not_eligible',403);
 }
 const entrants=async(q,tid)=>(await q.query('SELECT * FROM game.club_tournament_entries WHERE tournament_id=$1 ORDER BY id',[tid])).rows;
 const matches=async(q,tid)=>(await q.query('SELECT * FROM game.club_tournament_matches WHERE tournament_id=$1 ORDER BY bracket,round,slot',[tid])).rows;
 async function fixture(q,t,bracket,f,start){
  const id=randomUUID(),state=f.b?'scheduled':'bye';
  await q.query('INSERT INTO game.club_tournament_matches(id,tournament_id,bracket,round,slot,a,b,winner,state,starts_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[id,t.id,bracket,f.round,f.slot,f.a,f.b,f.b?null:f.a,state,new Date(start)]);
  if(t.discipline==='relay'&&f.b){
   const es=await entrants(q,t.id),a=es.find(e=>e.id===f.a),b=es.find(e=>e.id===f.b),eid=randomUUID();
   await q.query("INSERT INTO game.club_events(id,club_id,opponent,kind,starts_at,ends_at,ranked,season,tournament_match_id) VALUES($1,$2,$3,'relay',$4,$5,false,$6,$7)",[eid,a.club_id,b.club_id,new Date(start),new Date(start+1200000),seasonAt(start),id]);
   await q.query('UPDATE game.club_tournament_matches SET event_id=$2 WHERE id=$1',[id,eid]);
  }
 }
 async function advance(q,t){
  let all=await matches(q,t.id),done=true;
  for(const [bracket] of CLUB_BRACKETS){
   const group=all.filter(m=>m.bracket===bracket);if(!group.length)continue;
   if(group.some(m=>m.state==='scheduled')){done=false;continue;}
   if(t.format==='knockout'){
    const last=group.filter(m=>m.round===Math.max(...group.map(m=>m.round)));
    if(last.length>1){
     done=false;const start=Math.max(now()+60000,...last.map(m=>+new Date(m.starts_at)+1800000));
     for(let i=0;i<last.length;i+=2)await fixture(q,t,bracket,{round:last[0].round+1,slot:i/2,a:last[i].winner,b:last[i+1].winner},start);
    }
   }
  }
  if(done)await q.query("UPDATE game.club_tournaments SET state='completed' WHERE id=$1",[t.id]);
 }
 async function draw(q,t,system=false){
  need(t.state==='registration'&&now()>=+new Date(t.starts_at),'registration_open');
  const all=await entrants(q,t.id),es=[];let count=0;
  // Normal draws retain the existing continuity failure. System cups omit void entries.
  for(const e of all){if(system){if(await entryStillValid(q,e))es.push(e);}else {await continuity(q,e);es.push(e);}}
  for(const [bracket] of CLUB_BRACKETS){const ids=es.filter(e=>e.bracket===bracket).map(e=>e.id);need(ids.length<=16,'bracket_full');if(ids.length<2)continue;
   for(const f of tournamentFixtures(ids,t.format))await fixture(q,t,bracket,f,now()+60000+(f.round-1)*1800000);count++;
  }
  if(system&&!count){await q.query("UPDATE game.club_tournaments SET state='cancelled' WHERE id=$1",[t.id]);return {ok:true,cancelled:true};}
  need(count,'not_enough_entries');await q.query("UPDATE game.club_tournaments SET state='active' WHERE id=$1",[t.id]);return {ok:true};
 }
 async function entryStillValid(q,e){
  try{await continuity(q,e);return true;}catch(error){if(['club_changed','not_eligible'].includes(error.code))return false;throw error;}
 }
 async function systemDraw(q,tid){
  need(await q.one('SELECT 1 FROM v2_cup_chess WHERE tournament_id=$1',[tid]),'system_tournament_required',403);
  const t=await q.one('SELECT * FROM game.club_tournaments WHERE id=$1 FOR UPDATE',[tid]);need(t,'tournament_missing',404);
  if(t.state!=='registration')return {ok:true};return draw(q,t,true);
 }
 async function command(q,id,b,m,c){
  if(b.kind==='tournament_create'){
   need(m.role!=='member','role_required',403);need(typeof b.name==='string'&&b.name.length<=64&&b.name.trim(),'bad_text',400);
   need(['chess','shuttle','relay'].includes(b.discipline)&&['knockout','round_robin'].includes(b.format),'tournament_invalid',400);
   const at=Date.parse(b.startsAt);need(at>=now()+60000&&at<=now()+2*WEEK,'bad_schedule',400);
   need((await q.one('SELECT count(*)::int AS n FROM game.club_tournaments WHERE club_id=$1 AND starts_at>$2',[c.id,new Date(now()-WEEK)])).n<20,'schedule_limit',429);
   const tid=randomUUID();await q.query('INSERT INTO game.club_tournaments(id,club_id,name,discipline,format,starts_at) VALUES($1,$2,$3,$4,$5,$6)',[tid,c.id,b.name.trim(),b.discipline,b.format,new Date(at)]);return {ok:true,tournamentId:tid};
  }
  const match=b.matchId?await q.one('SELECT * FROM game.club_tournament_matches WHERE id=$1',[b.matchId]):null;
  const t=await q.one('SELECT * FROM game.club_tournaments WHERE id=$1 FOR UPDATE',[b.tournamentId||match?.tournament_id]);need(t,'tournament_missing',404);
  const cup=await q.one('SELECT division FROM v2_cup_chess WHERE tournament_id=$1',[t.id]);
  if(b.kind==='tournament_claim')need(!cup,'cup_reward_auto');
  need(t.state!=='cancelled','tournament_closed');
  if(b.kind==='tournament_register'){
   need(t.state==='registration'&&now()<+new Date(t.starts_at),'registration_closed');
   const key=await linked(q,id);need(key,'link_required',403);
   const r=await rank(q,id,t.discipline,true);
   if(cup)need(r.bracket===cup.division,'wrong_division');
   need((await q.one('SELECT count(*)::int AS n FROM game.club_tournament_entries WHERE tournament_id=$1 AND bracket=$2',[t.id,r.bracket])).n<16,'bracket_full');
   await q.query('INSERT INTO game.club_tournament_entries(id,tournament_id,club_id,account_id,identity_key,joined_at,bracket,snapshot) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[randomUUID(),t.id,c.id,id,key,m.joined_at,r.bracket,JSON.stringify(r.snapshot)]);
  }else if(b.kind==='tournament_draw'){
   need(t.club_id===c.id&&m.role!=='member','role_required',403);need(t.state==='registration'&&now()>=+new Date(t.starts_at),'registration_open');
   await draw(q,t);
  }else if(b.kind==='tournament_result'){
   const current=await q.one('SELECT * FROM game.club_tournament_matches WHERE id=$1 FOR UPDATE',[b.matchId]);need(current,'match_missing',404);
   if(current.state!=='scheduled')return {ok:true};
   need(t.state==='active','tournament_closed');
   const es=await entrants(q,t.id),a=es.find(e=>e.id===current.a),other=es.find(e=>e.id===current.b);
   let r=await q.one('SELECT * FROM game.club_tournament_results WHERE match_id=$1 AND attempt=$2',[current.id,current.attempt]);
   if(t.discipline==='relay'&&!r){
    const ev=await q.one('SELECT * FROM game.club_events WHERE id=$1',[current.event_id]);need(ev?.settled,'result_pending');
    const scores=(await q.query('SELECT account_id,score,finished FROM game.club_entries WHERE event_id=$1',[ev.id])).rows,sa=scores.find(s=>s.account_id===a?.account_id),sb=scores.find(s=>s.account_id===other?.account_id);
    need(sa?.finished&&sb?.finished,'result_pending');r={winner:sa.score===sb.score?null:sa.score>sb.score?a.id:other.id,score_a:sa.score,score_b:sb.score};
   }
   need(r,'result_pending');need(a?.account_id&&other?.account_id,'entrant_unavailable');
   if(!r.winner&&t.format==='knockout'){
    if(t.discipline==='relay'){
     await q.query('INSERT INTO game.club_tournament_results(match_id,attempt,winner,score_a,score_b,source) VALUES($1,$2,NULL,$3,$4,$5) ON CONFLICT DO NOTHING',[current.id,current.attempt,r.score_a,r.score_b,`relay:${current.event_id}`]);
     const eid=randomUUID(),start=now()+60000;
     await q.query("INSERT INTO game.club_events(id,club_id,opponent,kind,starts_at,ends_at,ranked,season,tournament_match_id) VALUES($1,$2,$3,'relay',$4,$5,false,$6,$7)",[eid,a.club_id,other.club_id,new Date(start),new Date(start+1200000),seasonAt(start),current.id]);
     await q.query('UPDATE game.club_tournament_matches SET event_id=$2 WHERE id=$1',[current.id,eid]);
    }
    await q.query('UPDATE game.club_tournament_matches SET attempt=attempt+1,starts_at=$2 WHERE id=$1',[current.id,new Date(now()+60000)]);return {ok:true,replay:true};
   }
   await q.query("UPDATE game.club_tournament_matches SET state='completed',winner=$2,score_a=$3,score_b=$4 WHERE id=$1",[current.id,r.winner,r.score_a,r.score_b]);await advance(q,t);
  }else if(b.kind==='tournament_claim'){
   need(t.state==='completed','tournament_running');const es=await entrants(q,t.id),e=es.find(e=>e.account_id===id);need(e,'entry_required',403);await continuity(q,e);
   if(e.claimed)return {ok:true,duplicate:true};
   const ms=(await matches(q,t.id)).filter(x=>x.bracket===e.bracket),real=ms.filter(x=>x.state==='completed');
   const champion=t.format==='knockout'?ms.at(-1)?.winner:tournamentStandings(es.filter(x=>x.bracket===e.bracket),ms)[0]?.id;
   need(champion===e.id&&real.some(x=>x.winner===e.id),'prize_unavailable');
   const day=new Date(vnDay(now())+'T00:00:00+07:00'),used=(await q.query("SELECT currency,COALESCE(sum(amount),0)::int AS n FROM game.club_ledger WHERE account_id=$1 AND source IN ('talent_group','tournament') AND created_at>=$2 GROUP BY currency",[id,day])).rows;
   const weekly=await q.one("SELECT count(*)::int AS n FROM game.club_ledger WHERE account_id=$1 AND source IN ('activity','tournament') AND currency='merit' AND created_at>=$2",[id,new Date(CLUB_EPOCH+weekAt(now())*WEEK)]);
   if(weekly.n<10)for(const [currency,cap,amount]of [['merit',24,20],['points',12,5]])await entry(q,c,id,currency,Math.max(0,Math.min(amount,cap-(used.find(x=>x.currency===currency)?.n||0))),'tournament',`tournament:${t.id}:${id}:${currency}`);
   await q.query('INSERT INTO game.club_items(account_id,item_id,badge) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[id,`tournament-${t.id}-title`,JSON.stringify(c.badge)]);
   await q.query('UPDATE game.club_tournament_entries SET claimed=true WHERE id=$1',[e.id]);
  }
  return {ok:true};
 }
 async function validateLife(q,id,matchId,point){
  const match=await q.one('SELECT * FROM game.club_tournament_matches WHERE id=$1',[matchId]),t=match&&await q.one('SELECT * FROM game.club_tournaments WHERE id=$1',[match.tournament_id]);
  need(match?.state==='scheduled'&&t?.state==='active'&&now()>=+new Date(match.starts_at),'match_not_ready');
  need(point.kind===t.discipline&&point.id===(t.discipline==='chess'?'chess-opera':'shuttle-opera'),'wrong_activity');
  const es=await entrants(q,t.id),a=es.find(e=>e.id===match.a),b=es.find(e=>e.id===match.b),self=[a,b].find(e=>e?.account_id===id);need(self,'entry_required',403);
  for(const e of [a,b])await continuity(q,e);
  return {matchId,attempt:match.attempt,a:a.account_id,b:b.account_id,entryA:a.id,entryB:b.id,modifiers:{[a.account_id]:a.snapshot.modifiers,[b.account_id]:b.snapshot.modifiers}};
 }
 async function recordLife(q,room,kind){
  const bound=room.tournament;if(!bound||!(room.tournamentWinner||room.game?.winner))return;
  // Abandoned/left games cannot manufacture a win; knockout draws schedule a replay.
  const outcome=room.tournamentWinner||room.game?.winner,winner=outcome==='red'?bound.entryA:outcome==='black'?bound.entryB:null;
  await q.query('INSERT INTO game.club_tournament_results(match_id,attempt,winner,score_a,score_b,source) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',[bound.matchId,bound.attempt,winner,winner===bound.entryA?1:0,winner===bound.entryB?1:0,`life:${kind}:${bound.matchId}:${bound.attempt}`]);
 }
 async function state(q){
  const ts=(await q.query('SELECT * FROM game.club_tournaments ORDER BY starts_at DESC LIMIT 30')).rows;
  if(!ts.length)return ts;
  const ids=ts.map(t=>t.id),es=(await q.query('SELECT e.id,e.tournament_id,e.club_id,e.account_id,e.bracket,e.claimed,c.name FROM game.club_tournament_entries e LEFT JOIN game.clubs c ON c.id=e.club_id WHERE tournament_id=ANY($1::uuid[]) ORDER BY e.id',[ids])).rows;
  const ms=(await q.query('SELECT * FROM game.club_tournament_matches WHERE tournament_id=ANY($1::uuid[]) ORDER BY bracket,round,slot',[ids])).rows;
  for(const t of ts){t.entries=es.filter(e=>e.tournament_id===t.id);t.matches=ms.filter(m=>m.tournament_id===t.id);}
  return ts;
 }
 async function validateRelay(q,id,matchId){
   const m=await q.one('SELECT * FROM game.club_tournament_matches WHERE id=$1',[matchId]);
   const t=m&&await q.one('SELECT * FROM game.club_tournaments WHERE id=$1',[m.tournament_id]);need(m?.state==='scheduled'&&t?.state==='active','match_not_ready');
   const e=await q.one('SELECT * FROM game.club_tournament_entries WHERE id IN ($1,$2) AND account_id=$3',[m.a,m.b,id]);need(e,'entry_required',403);await continuity(q,e);
 }
 return {command,state,validateLife,recordLife,validateRelay,createSystem,systemDraw,entryStillValid};
}
