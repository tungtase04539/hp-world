import { randomUUID, createHash } from 'node:crypto';
import { checkNickname, analyzeChat, isPhoneDigits } from '../../../js/shared/textfilter.js';
import { CLUB_ITEMS, CLUB_ACTIVITIES, BADGE_PARTS, BADGE_COLORS, capacity, seasonAt, weekAt, WEEK, CLUB_EPOCH, CLUB_CLUES } from '../../../js/shared/club.js';
import { ledger } from './quest3_store.js';
import {createClubTournaments,tournamentCommands} from './club_tournaments.js';

const DAY = 86400000;
const UUID = /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const roles = ['member','officer','deputy','leader'];
export function clubError(code, status = 400) { throw Object.assign(new Error(code), { code, status }); }
const requireThat = (v, code, status = 400) => { if (!v) clubError(code, status); };
function text(v, max, name = false) {
 requireThat(typeof v === 'string' && v.trim().length > 0 && v.length <= max, 'bad_text');
 requireThat(name ? checkNickname(v).ok : analyzeChat(v, { maxChars:max }).action === 'pass', 'text_filtered');
 return v.normalize('NFKC').trim();
}
function badge(v) {
 requireThat(v && Object.keys(v).sort().join(',') === 'color,part' && BADGE_COLORS.includes(v.color) && BADGE_PARTS.includes(v.part), 'bad_badge');
 return {color:v.color,part:v.part};
}
const asId = id => { requireThat(typeof id==='string' && UUID.test(id),'bad_id'); return id; };
const hasRole = (m, role) => requireThat(m && roles.indexOf(m.role)>=roles.indexOf(role),'role_required',403);
const json = x => JSON.stringify(x);
export async function clubContributionBudget(q,id){return (await q.one("SELECT COALESCE(SUM(CASE WHEN source IN ('job_wage','quest') AND amount>0 THEN amount WHEN source='club_fund' THEN amount ELSE 0 END),0)::bigint AS available FROM wallet_ledger WHERE account_id=$1",[id])).available;}

export async function clubLedgerEntry(q,c,id,currency,amount,source,key) {
  let balance;
  if(currency==='merit') {
   await q.query('INSERT INTO game.club_merit(account_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
   const row = await q.one('UPDATE game.club_merit SET balance=balance+$2 WHERE account_id=$1 AND balance+$2>=0 RETURNING balance',[id,amount]);
   requireThat(row,'insufficient_merit',409); balance=row.balance;
  } else {
   const column=currency==='fund'?'fund':'points';
   const row=await q.one(`UPDATE game.clubs SET ${column}=${column}+$2 WHERE id=$1 AND ${column}+$2>=0 RETURNING ${column} AS balance`,[c.id,amount]);
   requireThat(row,'insufficient_fund',409); balance=row.balance;
  }
  await q.query('INSERT INTO game.club_ledger(club_id,account_id,currency,amount,balance,source,event_key) VALUES($1,$2,$3,$4,$5,$6,$7)',[c.id,id,currency,amount,balance,source,key]);
 }

// Every mutation locks the actor account, then a club. Membership changes lock
// all target accounts in sorted order, preventing leave/invite/transfer races.
// No DB work runs in the simulation tick. Integration adapters must use q for
// wallet writes (same transaction), never a second connection/transaction.
export function createClubs({db, now=Date.now, wallet={entry:ledger}, identity, position, points=[], fronts, chat, voice, photo, rankSnapshot}={}) {
 const chatDigits=new Map();
 const pointMap = new Map(points.map(p=>[p.id,p]));
 const headquarters = fronts??points.filter(p=>['opera','quanhoa','market'].includes(p.id)).map(p=>({id:`front-${p.id}`,point:p.id,x:p.x+12,z:p.z+8,price:10000}));
 async function linked(q,id) {
  return identity ? identity(q,id) : (await q.one("SELECT subject FROM identities WHERE account_id=$1 AND provider='google'",[id]))?.subject;
 }
 async function active(q,id) {
  const a = await q.one('SELECT status,age_band FROM accounts WHERE id=$1 FOR UPDATE',[id]);
  requireThat(a?.status==='active' && ['16-17','18+'].includes(a.age_band),'not_eligible',403);
 }
 const entry=clubLedgerEntry;
 async function roster(q,c) { return (await q.query('SELECT m.account_id,m.role,m.joined_at,GREATEST(m.active_at,a.last_seen) AS active_at,ch.display_name FROM game.club_members m JOIN accounts a ON a.id=m.account_id LEFT JOIN characters ch ON ch.account_id=m.account_id WHERE m.club_id=$1 ORDER BY m.joined_at,m.account_id',[c])).rows; }
 const tournaments=createClubTournaments({now,rankSnapshot,linked,entry});
 async function near(id,target) {
  const p=await position?.(id), t=pointMap.get(target);
  requireThat(p && t && Number.isFinite(p.x) && Number.isFinite(p.z) && now()-p.at<=2000 && Math.hypot(p.x-t.x,p.z-t.z)<=18,'checkpoint_range',403);
  return p;
 }
 async function settle(q,e) {
  if(e.settled||e.cancelled_at)return;
  const entries=(await q.query('SELECT * FROM game.club_entries WHERE event_id=$1 AND finished=true ORDER BY score DESC,account_id',[e.id])).rows;
  const totals=new Map();for(const r of entries)totals.set(r.club_id,(totals.get(r.club_id)??0)+r.score);
  if(e.ranked)for(const [cid,score]of [...totals].sort())await q.query('INSERT INTO game.club_seasons(season,club_id,score) VALUES($1,$2,$3) ON CONFLICT(season,club_id) DO UPDATE SET score=game.club_seasons.score+$3',[e.season,cid,score]);
  await q.query('UPDATE game.club_events SET settled=true WHERE id=$1',[e.id]);
 }
 // A tombstone retains ledgers, entries, votes and other players' history.
 // Unfinished events involving this club close without revoking earned rewards.
 async function archive(q,c,actor) {
  await q.query("UPDATE game.club_tournaments SET state='cancelled' WHERE state IN ('registration','active') AND (club_id=$1 OR id IN (SELECT tournament_id FROM game.club_tournament_entries WHERE club_id=$1))",[c.id]);
  await q.query('DELETE FROM game.club_hq_guests WHERE club_id=$1',[c.id]);
  const events=(await q.query('SELECT id,club_id,opponent FROM game.club_events WHERE (club_id=$1 OR opponent=$1) AND NOT settled AND cancelled_at IS NULL ORDER BY id FOR UPDATE',[c.id])).rows;
  for(const e of events){
   const ended=await q.one('SELECT * FROM game.club_events WHERE id=$1',[e.id]);
   if(now()>=+new Date(ended.ends_at))await settle(q,ended);
   else {
    await q.query('UPDATE game.club_events SET cancelled_at=$2 WHERE id=$1',[e.id,new Date(now())]);
    for(const cid of new Set([e.club_id,e.opponent].filter(Boolean)))await q.query("INSERT INTO game.club_log(club_id,actor,action,detail) VALUES($1,$2,'event_cancelled',$3)",[cid,actor,json({eventId:e.id,clubId:c.id})]);
   }
  }
  await q.query("INSERT INTO game.club_log(club_id,actor,action,detail) VALUES($1,$2,'disband',$3)",[c.id,actor,json({fund:c.fund,headquarters:c.headquarters,members:(await roster(q,c.id)).map(m=>m.account_id)})]);
  await q.query('UPDATE game.clubs SET dissolved_at=$2,headquarters=NULL,lease_until=NULL WHERE id=$1',[c.id,new Date(now())]);
  await q.query('DELETE FROM game.club_requests WHERE club_id=$1',[c.id]);
  await q.query('DELETE FROM game.club_dissolution WHERE club_id=$1',[c.id]);
  await q.query('DELETE FROM game.club_members WHERE club_id=$1',[c.id]);
 }
 async function command(id,b) {
  asId(id); requireThat(b && typeof b==='object' && !Array.isArray(b),'bad_request'); asId(b.reqId);
  requireThat(typeof b.kind==='string','bad_request');
  const allowed={create:['name','description','badge'],profile:['name','description','badge'],invite:['target'],apply:['clubId'],accept:['clubId'],approve:['target'],reject:['target'],disband_prepare:[],disband_cancel:[],disband:['token','name'],leave:[],kick:['target'],role:['target','role'],transfer:['target'],succession:[],donate:['amount'],upgrade:[],rent:['front'],buy:['item'],equip:['item'],unequip:['slot'],notice:['text'],report:['clubId','text'],weekly:[],schedule:['activity','startsAt','ranked','opponent'],enter:['eventId'],step:['eventId','answer'],settle:['eventId'],vote:['eventId','target'],submit:['eventId','photoId'],chat:['text'],mic:[]};
  Object.assign(allowed,tournamentCommands);
  requireThat(Object.hasOwn(allowed,b.kind) && Object.keys(b).every(k=>['reqId','kind',...allowed[b.kind]].includes(k)),'bad_request');
  requireThat(allowed[b.kind].filter(k=>!['description','answer','opponent'].includes(k)).every(k=>Object.hasOwn(b,k)),'bad_request');
  if(Object.hasOwn(b,'target')) asId(b.target); if(Object.hasOwn(b,'clubId'))asId(b.clubId); if(Object.hasOwn(b,'eventId'))asId(b.eventId);
  for(const key of ['tournamentId','matchId'])if(Object.hasOwn(b,key))asId(b[key]);
  const fingerprint=createHash('sha256').update(json(Object.fromEntries(Object.entries(b).sort()))).digest('hex');
  return db.tx(async q=>{
   for(const a of [...new Set([id,...(['invite','approve','kick','role','transfer','reject'].includes(b.kind)&&b.target?[b.target]:[])])].sort()) {
    if(a===id||!['kick','reject'].includes(b.kind))await active(q,a);
    else requireThat(await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[a]),'bad_target');
   }
   const prior=await q.one('SELECT fingerprint,result FROM game.club_receipts WHERE account_id=$1 AND request_id=$2',[id,b.reqId]);
   if(prior){ requireThat(prior.fingerprint===fingerprint,'idempotency_conflict',409);return prior.result; }
   const recent=await q.one("SELECT count(*)::int AS n FROM game.club_receipts WHERE account_id=$1 AND created_at>now()-interval '1 minute'",[id]);
   requireThat(recent.n<40,'rate_limited',429);
   if(b.kind==='rent')await q.query('SELECT pg_advisory_xact_lock(901002)');
   // Prevent a friendly being scheduled against a club while it is archived.
   if(['schedule','disband'].includes(b.kind)||Object.hasOwn(tournamentCommands,b.kind))await q.query('SELECT pg_advisory_xact_lock(901004)');
   let m=await q.one('SELECT * FROM game.club_members WHERE account_id=$1',[id]);
   let clubId=m?.club_id ?? b.clubId;
   let c=clubId?await q.one('SELECT * FROM game.clubs WHERE id=$1 FOR NO KEY UPDATE',[clubId]):null;
   // Membership/role can change while waiting for the club lock. Never use the stale read.
   if(m){m=await q.one('SELECT * FROM game.club_members WHERE account_id=$1',[id]);requireThat(m?.club_id===clubId,'membership_required',403);}
   if(c?.dissolved_at)c=null;
   if(m) await q.query('UPDATE game.club_members SET active_at=$2 WHERE account_id=$1',[id,new Date(now())]);
   let result={ok:true};
   if(b.kind==='create') {
    requireThat(!m,'already_member',409);
    const name=text(b.name,32,true), description=b.description ? text(b.description,240):'', emblem=badge(b.badge);
    requireThat(emblem.color===BADGE_COLORS[0],'badge_color_locked',403);
    const old=await q.one("SELECT 1 FROM game.club_receipts WHERE account_id=$1 AND result ? 'created' AND created_at>now()-interval '7 days'",[id]);
    requireThat(!old,'create_cooldown',429);
    c=await q.one('INSERT INTO game.clubs(id,name,description,badge) VALUES($1,$2,$3,$4) RETURNING *',[randomUUID(),name,description,json(emblem)]);
    clubId=c.id;
    await q.query("INSERT INTO game.club_members(account_id,club_id,role) VALUES($1,$2,'leader')",[id,c.id]); result.created=c.id;
   } else if(b.kind==='report') {
    const target=asId(b.clubId), reason=text(b.text,500);
    requireThat(await q.one('SELECT 1 FROM game.clubs WHERE id=$1',[target]),'club_missing',404);
    await q.query('INSERT INTO game.club_reports(id,club_id,reporter,reason) VALUES($1,$2,$3,$4)',[randomUUID(),target,id,reason]);
   } else if(b.kind==='unequip') {
    requireThat(['uniform','vehicle','frame','title','salute','furniture'].includes(b.slot),'bad_slot');
    await q.query('DELETE FROM game.club_loadout WHERE account_id=$1 AND slot=$2',[id,b.slot]);
   } else if(['apply','accept'].includes(b.kind)) {
    requireThat(!m && c,'already_member_or_missing',409);
    if(b.kind==='apply') await q.query("INSERT INTO game.club_requests(club_id,account_id,kind,expires_at) VALUES($1,$2,'apply',$3) ON CONFLICT(club_id,account_id,kind) DO UPDATE SET expires_at=$3",[c.id,id,new Date(now()+3*DAY)]);
    else {
     requireThat(await q.one("SELECT 1 FROM game.club_requests WHERE club_id=$1 AND account_id=$2 AND kind='invite' AND expires_at>$3",[c.id,id,new Date(now())]),'invite_required',403);
     requireThat((await roster(q,c.id)).length<capacity(c.level),'club_full',409);
     await q.query("INSERT INTO game.club_members(account_id,club_id,role) VALUES($1,$2,'member')",[id,c.id]);
     await q.query('DELETE FROM game.club_requests WHERE account_id=$1',[id]);
    }
   } else {
    requireThat(m && c,'membership_required',403);
    if(Object.hasOwn(tournamentCommands,b.kind)) {
     if(b.kind==='tournament_create')text(b.name,64);
     result=await tournaments.command(q,id,b,m,c);
    } else if(b.kind==='disband_prepare') {
     hasRole(m,'leader');
     const token=randomUUID();
     await q.query('INSERT INTO game.club_dissolution(club_id,actor,token,ready_at,expires_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT(club_id) DO UPDATE SET actor=$2,token=$3,ready_at=$4,expires_at=$5',[c.id,id,token,new Date(now()+10000),new Date(now()+300000)]);
     result={ok:true,token,readyAt:now()+10000,expiresAt:now()+300000};
    } else if(b.kind==='disband_cancel') {
     hasRole(m,'leader');await q.query('DELETE FROM game.club_dissolution WHERE club_id=$1',[c.id]);
    } else if(b.kind==='disband') {
     hasRole(m,'leader');
     const challenge=await q.one('SELECT * FROM game.club_dissolution WHERE club_id=$1',[c.id]);
     requireThat(challenge?.actor===id&&challenge.token===b.token&&now()<+new Date(challenge.expires_at),'confirmation_expired',409);
     requireThat(now()>=+new Date(challenge.ready_at),'confirmation_wait',409);
     requireThat(b.name===c.name,'confirmation_name',409);
     const affected=(await roster(q,c.id)).map(x=>x.account_id);
     await archive(q,c,id);
     result={ok:true,dissolved:c.id,members:affected.length};
    } else if(b.kind==='profile') {
     hasRole(m,'leader');
     requireThat(BADGE_COLORS.indexOf(b.badge?.color)<Math.min(c.level,6),'badge_color_locked',403);
     await q.query('UPDATE game.clubs SET name=$2,description=$3,badge=$4 WHERE id=$1',[c.id,text(b.name,32,true),b.description?text(b.description,240):'',json(badge(b.badge))]);
    } else if(['invite','approve','reject'].includes(b.kind)) {
     hasRole(m,'officer'); requireThat(b.target!==id,'bad_target');
     requireThat(!await q.one('SELECT 1 FROM game.club_members WHERE account_id=$1',[b.target]),'already_member',409);
     if(b.kind==='invite') await q.query("INSERT INTO game.club_requests VALUES($1,$2,'invite',$3) ON CONFLICT(club_id,account_id,kind) DO UPDATE SET expires_at=$3",[c.id,b.target,new Date(now()+3*DAY)]);
     else {
      requireThat(await q.one("SELECT 1 FROM game.club_requests WHERE club_id=$1 AND account_id=$2 AND kind='apply' AND expires_at>$3",[c.id,b.target,new Date(now())]),'application_required',403);
      if(b.kind==='approve') {
       requireThat((await roster(q,c.id)).length<capacity(c.level),'club_full',409);
       await q.query("INSERT INTO game.club_members(account_id,club_id,role) VALUES($1,$2,'member')",[b.target,c.id]);
      }
      await q.query('DELETE FROM game.club_requests WHERE account_id=$1',[b.target]);
     }
    } else if(['kick','role','transfer'].includes(b.kind)) {
     const target=await q.one('SELECT * FROM game.club_members WHERE account_id=$1 AND club_id=$2',[b.target,c.id]);
     requireThat(target && b.target!==id,'bad_target'); hasRole(m,'deputy');
     requireThat(roles.indexOf(m.role)>roles.indexOf(target.role),'role_required',403);
     if(b.kind==='kick') await q.query('DELETE FROM game.club_members WHERE account_id=$1',[b.target]);
     if(b.kind==='role') {
      hasRole(m,'leader'); requireThat(['member','officer','deputy'].includes(b.role),'bad_role');
      await q.query('UPDATE game.club_members SET role=$2 WHERE account_id=$1',[b.target,b.role]);
     }
     if(b.kind==='transfer') {
      hasRole(m,'leader');
      await q.query('DELETE FROM game.club_dissolution WHERE club_id=$1',[c.id]);
      await q.query("UPDATE game.club_members SET role='deputy' WHERE account_id=$1",[id]);
      await q.query("UPDATE game.club_members SET role='leader',active_at=$2 WHERE account_id=$1",[b.target,new Date(now())]);
     }
    } else if(b.kind==='succession') {
     const members=await roster(q,c.id), leader=members.find(x=>x.role==='leader');
     requireThat(leader && now()-new Date(leader.active_at).getTime()>=14*DAY,'leader_active',409);
     requireThat(!await position?.(leader.account_id),'leader_active',409);
     const eligible=members.filter(x=>x.role!=='leader' && now()-new Date(x.joined_at).getTime()>=7*DAY && now()-new Date(x.active_at).getTime()<7*DAY).sort((a,b)=>roles.indexOf(b.role)-roles.indexOf(a.role)||new Date(a.joined_at)-new Date(b.joined_at)||a.account_id.localeCompare(b.account_id));
     requireThat(eligible[0]?.account_id===id,'successor_required',403);
     await q.query('DELETE FROM game.club_dissolution WHERE club_id=$1',[c.id]);
     await q.query("UPDATE game.club_members SET role='member' WHERE account_id=$1",[leader.account_id]);
     await q.query("UPDATE game.club_members SET role='leader' WHERE account_id=$1",[id]);
    } else if(b.kind==='leave') {
     requireThat(m.role!=='leader','transfer_first',409);
     await q.query('DELETE FROM game.club_members WHERE account_id=$1',[id]);
    } else if(b.kind==='donate') {
     requireThat(Number.isSafeInteger(b.amount)&&b.amount>=100&&b.amount<=100000,'bad_amount');
     // Starter/compensation money cannot be funnelled through disposable guests.
     const budget=wallet.contributionBudget?await wallet.contributionBudget(q,id):await clubContributionBudget(q,id);
     requireThat(Number.isSafeInteger(budget)&&budget>=b.amount,'donation_earned_only',403);
     await wallet.entry(q,id,`club:${id}:${b.reqId}`,'club_fund',-b.amount,'none','expense');
     await entry(q,c,id,'fund',b.amount,'donation',`fund:${id}:${b.reqId}`);
    } else if(b.kind==='upgrade') {
     hasRole(m,'deputy'); requireThat(c.level<10 && c.points>=c.level*100,'points_required',409);
     await entry(q,c,id,'fund',-c.level*10000,'upgrade',`upgrade:${id}:${b.reqId}`);
     await q.query('UPDATE game.clubs SET level=level+1 WHERE id=$1',[c.id]);
    } else if(b.kind==='rent') {
     hasRole(m,'deputy'); const h=headquarters.find(x=>x.id===b.front);requireThat(h,'bad_front');
     await q.query('UPDATE game.clubs SET headquarters=NULL WHERE headquarters=$1 AND lease_until<=$2',[h.id,new Date(now())]);
     const occupied=await q.one('SELECT id FROM game.clubs WHERE headquarters=$1 AND id<>$2',[h.id,c.id]); requireThat(!occupied,'front_taken',409);
     await entry(q,c,id,'fund',-h.price,'rent',`rent:${id}:${b.reqId}`);
     const until=Math.max(now(),c.headquarters===h.id?new Date(c.lease_until).getTime():0)+WEEK;
     await q.query('UPDATE game.clubs SET headquarters=$2,lease_until=$3 WHERE id=$1',[c.id,h.id,new Date(until)]);
    } else if(b.kind==='buy') {
     const item=CLUB_ITEMS.find(x=>x.id===b.item);requireThat(item && c.level>=item.level,'item_locked',403);
     requireThat(!await q.one('SELECT 1 FROM game.club_items WHERE account_id=$1 AND item_id=$2',[id,item.id]),'already_owned',409);
     await entry(q,c,id,'merit',-item.cost,'shop',`buy:${id}:${b.reqId}`);
     await q.query('INSERT INTO game.club_items(account_id,item_id,badge) VALUES($1,$2,$3)',[id,item.id,json(c.badge)]);
    } else if(b.kind==='equip') {
     const owned=await q.one('SELECT item_id FROM game.club_items WHERE account_id=$1 AND item_id=$2',[id,b.item]);requireThat(owned,'item_not_owned',403);
     const slots={uniform:'uniform',decal:'vehicle',flag:'vehicle',paint:'vehicle',salute:'salute',frame:'frame',title:'title',season:'vehicle',furniture:'furniture'};
     const slot=slots[b.item]||(/^(season-|tournament-|cup-)/.test(b.item)?'title':null);requireThat(slot,'bad_item');
     await q.query('INSERT INTO game.club_loadout(account_id,slot,item_id) VALUES($1,$2,$3) ON CONFLICT(account_id,slot) DO UPDATE SET item_id=$3',[id,slot,b.item]);
    } else if(b.kind==='weekly') {
     // Completed job rows, never client counters; only work after joining counts.
     const jobs=(await q.query("SELECT id FROM job_contracts j WHERE account_id=$1 AND status='done' AND finished_at>=$2 AND finished_at<=$3 AND NOT EXISTS(SELECT 1 FROM game.club_weekly w WHERE w.job_id=j.id) ORDER BY finished_at LIMIT 100",[id,new Date(Math.max(CLUB_EPOCH+weekAt(now())*WEEK,new Date(m.joined_at).getTime())),new Date(now())])).rows;
     let earned=0;
     for(const j of jobs) {
      const added=await q.one('INSERT INTO game.club_weekly(club_id,week,account_id,job_id) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING job_id',[c.id,weekAt(now()),id,j.id]);
      if(added){await entry(q,c,id,'merit',10,'weekly',`job-merit:${j.id}`);await entry(q,c,id,'points',5,'weekly',`job-points:${j.id}`);earned++;}
     }
     const n=await q.one('SELECT count(*)::int AS n FROM game.club_weekly WHERE club_id=$1 AND week=$2',[c.id,weekAt(now())]);
     if(n.n>=20 && !await q.one('SELECT 1 FROM game.club_ledger WHERE event_key=$1',[`weekly:${c.id}:${weekAt(now())}`])) await entry(q,c,id,'points',100,'weekly_goal',`weekly:${c.id}:${weekAt(now())}`);
     result={ok:true,earned,progress:Math.min(20,n.n),target:20};
    } else if(b.kind==='notice') {
     hasRole(m,'officer'); await q.query('UPDATE game.clubs SET notice=$2 WHERE id=$1',[c.id,text(b.text,500)]);
    } else if(b.kind==='schedule') {
     hasRole(m,'officer');requireThat(CLUB_ACTIVITIES.some(x=>x.id===b.activity) && typeof b.ranked==='boolean','bad_activity');
     const start=Date.parse(b.startsAt); requireThat(Number.isFinite(start)&&start>=now()&&start<=now()+2*WEEK,'bad_schedule');
     const ranked=b.ranked;requireThat(!ranked||['race','relay','treasure','contest','quiz','reputation'].includes(b.activity),'ranked_activity');
     if(ranked)requireThat(await linked(q,id),'link_required',403);
     const count=await q.one('SELECT count(*)::int AS n FROM game.club_events WHERE club_id=$1 AND starts_at>$2',[c.id,new Date(now()-WEEK)]);requireThat(count.n<20,'schedule_limit',429);
     // One ranked race per club per calendar week. Others may schedule friendlies.
     if(ranked&&b.activity==='race')requireThat(!await q.one("SELECT 1 FROM game.club_events WHERE club_id=$1 AND kind='race' AND ranked AND starts_at>=$2 AND starts_at<$3",[c.id,new Date(CLUB_EPOCH+weekAt(start)*WEEK),new Date(CLUB_EPOCH+(weekAt(start)+1)*WEEK)]),'weekly_race_exists',409);
     if(b.opponent){asId(b.opponent);requireThat(b.activity==='friendly'&&!ranked&&b.opponent!==c.id&&await q.one('SELECT 1 FROM game.clubs WHERE id=$1 AND dissolved_at IS NULL',[b.opponent]),'bad_opponent');}
     const eid=randomUUID();await q.query('INSERT INTO game.club_events(id,club_id,kind,starts_at,ends_at,ranked,season,opponent) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[eid,c.id,b.activity,new Date(start),new Date(start+(b.activity==='contest'?DAY:20*60000)),ranked,seasonAt(start),b.opponent||null]);result.eventId=eid;
    } else if(['enter','step','settle','vote','submit'].includes(b.kind)) {
     const e=await q.one('SELECT * FROM game.club_events WHERE id=$1 FOR UPDATE',[b.eventId]);requireThat(e,'event_missing',404);
     if(e.tournament_match_id&&b.kind!=='settle'){
      await tournaments.validateRelay(q,id,e.tournament_match_id);
      const tm=await q.one('SELECT * FROM game.club_tournament_matches WHERE id=$1',[e.tournament_match_id]);
      const te=await q.one('SELECT * FROM game.club_tournament_entries WHERE id IN ($1,$2) AND account_id=$3',[tm.a,tm.b,id]);
      requireThat(tm.state==='scheduled'&&te?.club_id===c.id&&+new Date(te.joined_at)===+new Date(m.joined_at),'entry_required',403);
     }
     requireThat(e.club_id===c.id || e.opponent===c.id || e.ranked,'event_private',403);
     const started=now()>=new Date(e.starts_at).getTime(), ended=now()>=new Date(e.ends_at).getTime();
     if(b.kind==='settle') {
      requireThat(ended,'event_running',409);
      await settle(q,e);
     } else {
      requireThat(started&&!ended&&!e.settled&&!e.cancelled_at,'event_closed',409);
      const key=await linked(q,id); if(e.ranked)requireThat(key,'ranked_eligibility',403);
      if(b.kind==='enter') {
       const p=await near(id,e.kind==='music'?'opera':'station');
       if(e.kind==='race')requireThat([4,5,12,13].includes(p.mode),'vehicle_required',403);
       await q.query(`INSERT INTO game.club_entries(event_id,account_id,club_id,identity_key,progress) VALUES($1,$2,$3,$4,$5) ON CONFLICT(event_id,account_id) DO UPDATE SET progress=CASE WHEN $6 THEN game.club_entries.progress || jsonb_build_object('epoch',EXCLUDED.progress->'epoch','last',EXCLUDED.progress->'last','x',EXCLUDED.progress->'x','z',EXCLUDED.progress->'z') ELSE jsonb_set(EXCLUDED.progress,'{raceStart}',COALESCE(game.club_entries.progress->'raceStart',game.club_entries.progress->'start')) END
         WHERE (NOT game.club_entries.finished OR $6) AND game.club_entries.club_id=EXCLUDED.club_id
         AND game.club_entries.progress->'epoch' IS DISTINCT FROM EXCLUDED.progress->'epoch'`,[e.id,id,c.id,key||null,json({next:0,start:now(),last:now(),x:p.x,z:p.z,epoch:p.epoch}),e.kind==='relay']);
      } else {
       const r=await q.one('SELECT * FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[e.id,id]);requireThat(r,'entry_required',403);
       requireThat(r.club_id===c.id,'club_changed',403);
       if(b.kind==='vote') {
        requireThat(e.kind==='contest'&&key&&b.target!==id,'bad_vote',403);
        const candidate=await q.one('SELECT * FROM game.club_entries WHERE event_id=$1 AND account_id=$2 AND finished=true',[e.id,b.target]);requireThat(candidate&&candidate.identity_key!==key,'bad_vote',403);
        await q.query('INSERT INTO game.club_votes VALUES($1,$2,$3,$4)',[e.id,key,id,b.target]);
        await q.query('UPDATE game.club_entries SET score=score+1 WHERE event_id=$1 AND account_id=$2',[e.id,b.target]);
       } else if(b.kind==='submit') {
        requireThat(e.kind==='contest'&&!r.finished,'bad_submission');
        requireThat(typeof b.photoId==='string'&&b.photoId.length<=100 && await photo?.ownsInGame(q,id,b.photoId),'in_game_photo_required',403);
        await q.query('UPDATE game.club_entries SET progress=$3,finished=true WHERE event_id=$1 AND account_id=$2',[e.id,id,json({...r.progress,photoId:b.photoId})]);
       } else {
        requireThat((!r.finished||e.kind==='relay')&&e.kind!=='contest','already_finished',409);
        const route=e.kind==='race'?['station','opera','quanhoa','station']:e.kind==='music'?['opera','opera','opera']:CLUB_CLUES.map(x=>x.point);
        const n=r.progress.next??0, p=await near(id,route[e.kind==='relay'?n%route.length:n]);
        if(e.kind==='race')requireThat([4,5,12,13].includes(p.mode),'vehicle_required',403);
        const dt=now()-r.progress.last, distance=Math.hypot(p.x-r.progress.x,p.z-r.progress.z);
        requireThat(p.epoch===r.progress.epoch && dt>=1000 && distance<=dt/1000*40+5,'movement_invalid',403);
        if(e.kind==='quiz')requireThat(b.answer===route[n],'wrong_answer');
        if(e.kind==='relay')requireThat(now()-r.progress.start>=(n+1)*60000,'relay_too_fast',403);
        const finished=e.kind==='relay'||n+1===route.length;
        if(['parade','photo','music','ward_day','friendly'].includes(e.kind)) {
         const companions=await roster(q,c.id);let nearby=0;
         for(const a of companions){const ap=await position?.(a.account_id);if(ap&&now()-ap.at<2000&&Math.hypot(ap.x-p.x,ap.z-p.z)<30)nearby++;}
         requireThat(nearby>=2,'gather_together',409);
        }
        const score=finished?(e.kind==='relay'?(n+1)*10:e.kind==='race'?Math.max(1,1000-Math.floor((now()-(r.progress.raceStart??r.progress.start))/1000)):100):0;
        await q.query('UPDATE game.club_entries SET progress=$3,finished=$4,score=$5 WHERE event_id=$1 AND account_id=$2',[e.id,id,json({...r.progress,next:n+1,last:now(),x:p.x,z:p.z}),finished,score]);
        if(!e.tournament_match_id&&finished&&(e.kind!=='relay'||n===0)) {
         // Per-account weekly activity budget prevents schedule farming.
         const budget=await q.one("SELECT count(*)::int AS n FROM game.club_ledger WHERE account_id=$1 AND source IN ('activity','tournament') AND currency='merit' AND created_at>=$2",[id,new Date(CLUB_EPOCH+weekAt(now())*WEEK)]);
         if(budget.n<10){await entry(q,c,id,'merit',20,'activity',`activity:${e.id}:${id}`);await entry(q,c,id,'points',5,'activity_points',`activity-points:${e.id}:${id}`);}
        }
        result={ok:true,next:n+1,finished,score};
       }
      }
     }
    } else if(b.kind==='chat') {
     text(b.text,240);requireThat(chat,'chat_unavailable',503);
     // Apply the same 60-second split-contact rule as street chat. Check before
     // issuing a receipt; a rejected retry must never become a delivery receipt.
     const digits=analyzeChat(b.text).digits;
     if(digits){
      const recent=(chatDigits.get(id)||[]).filter(x=>now()-x.at<60000).slice(-3);
      requireThat(!recent.some((_,i)=>isPhoneDigits(recent.slice(i).map(x=>x.d).join('')+digits)),'text_filtered');
      if(chatDigits.size>=20000&&!chatDigits.has(id)){
       for(const [key,rows] of chatDigits)if(now()-rows.at(-1).at>=60000)chatDigits.delete(key);
       requireThat(chatDigits.size<20000,'chat_busy',429);
      }
      const remember=()=>{chatDigits.set(id,[...recent,{d:digits,at:now()}]);};
      if(q.beforeCommit)q.beforeCommit(remember);else remember();
     }
     // Chat is an external effect: delivery happens after COMMIT via the API.
     result={ok:true,delivery:{clubId:c.id}};
    } else if(b.kind==='mic') {
     requireThat(await linked(q,id),'link_required',403);requireThat(voice,'voice_unavailable',503);
     result={ok:true,voiceRoom:`club:${c.id}`};
    }
   }
   if(c && !['chat','mic','step','vote','disband'].includes(b.kind))await q.query('INSERT INTO game.club_log(club_id,actor,action,detail) VALUES($1,$2,$3,$4)',[c.id,id,b.kind,json({target:b.target??null,eventId:result.eventId??b.eventId??null})]);
   await q.query('INSERT INTO game.club_receipts(account_id,request_id,fingerprint,result) VALUES($1,$2,$3,$4)',[id,b.reqId,fingerprint,json(result)]);
   return result;
  });
 }
 async function state(id) {
  const m=await db.one('SELECT * FROM game.club_members WHERE account_id=$1',[id]);
  const [clubs,merit,items,invitations,ranking,leasedClubs]=await Promise.all([
   db.query("SELECT c.*,EXISTS(SELECT 1 FROM game.club_loadout l JOIN game.club_members m USING(account_id) WHERE m.club_id=c.id AND l.slot='furniture') AS furnished FROM game.clubs c WHERE c.dissolved_at IS NULL ORDER BY COALESCE(c.id=$1,false) DESC,EXISTS(SELECT 1 FROM game.club_requests r WHERE r.club_id=c.id AND r.account_id=$2 AND r.expires_at>$3) DESC,points DESC,id LIMIT 100",[m?.club_id??null,id,new Date(now())]),
   db.one('SELECT balance FROM game.club_merit WHERE account_id=$1',[id]),
   db.query('SELECT * FROM game.club_items WHERE account_id=$1',[id]),
   db.query('SELECT * FROM game.club_requests WHERE account_id=$1 AND expires_at>$2 ORDER BY expires_at LIMIT 100',[id,new Date(now())]),
   db.query('SELECT s.*,c.name,c.badge FROM game.club_seasons s JOIN game.clubs c ON c.id=s.club_id WHERE season=$1 AND c.dissolved_at IS NULL ORDER BY score DESC,club_id LIMIT 100',[seasonAt(now())]),
   db.query("SELECT c.*,EXISTS(SELECT 1 FROM game.club_loadout l JOIN game.club_members m USING(account_id) WHERE m.club_id=c.id AND l.slot='furniture') AS furnished FROM game.clubs c WHERE c.dissolved_at IS NULL AND headquarters IS NOT NULL AND lease_until>$1 ORDER BY id LIMIT 3",[new Date(now())]),
  ]);
  let members=[],events=[],log=[],requests=[],weekly={n:0};
  if(m)[members,events,log,requests,weekly]=await Promise.all([
   roster(db,m.club_id),db.query('SELECT * FROM game.club_events WHERE (club_id=$1 OR opponent=$1 OR ranked) AND ends_at>$2 ORDER BY starts_at LIMIT 100',[m.club_id,new Date(now()-WEEK)]).then(r=>r.rows),
   db.query('SELECT * FROM game.club_log WHERE club_id=$1 ORDER BY id DESC LIMIT 30',[m.club_id]).then(r=>r.rows),
   roles.indexOf(m.role)>=1?db.query('SELECT * FROM game.club_requests WHERE club_id=$1 AND expires_at>$2',[m.club_id,new Date(now())]).then(r=>r.rows):[],
   db.one('SELECT count(*)::int AS n FROM game.club_weekly WHERE club_id=$1 AND week=$2',[m.club_id,weekAt(now())]),
  ]);
  const [loadout,entries,trophies,claims]=await Promise.all([
   db.query('SELECT l.slot,l.item_id,i.badge FROM game.club_loadout l JOIN game.club_items i USING(account_id,item_id) WHERE l.account_id=$1',[id]),
   db.query('SELECT en.* FROM game.club_entries en JOIN game.club_events ev ON ev.id=en.event_id WHERE en.account_id=$1 AND ev.ends_at>$2',[id,new Date(now()-WEEK)]),
   db.query('SELECT * FROM game.club_trophies ORDER BY season DESC LIMIT 100'),
   db.query("SELECT en.club_id,c.name,c.badge,MAX((en.progress->>'next')::int) AS checkpoints FROM game.club_entries en JOIN game.club_events ev ON ev.id=en.event_id JOIN game.clubs c ON c.id=en.club_id WHERE ev.kind='reputation' AND ev.season=$1 AND c.dissolved_at IS NULL AND ev.cancelled_at IS NULL GROUP BY en.club_id,c.name,c.badge ORDER BY en.club_id LIMIT 40",[seasonAt(now())]),
  ]);
  const dissolution=m?.role==='leader'?await db.one('SELECT token,ready_at,expires_at FROM game.club_dissolution WHERE club_id=$1 AND actor=$2 AND expires_at>$3',[m.club_id,id,new Date(now())]):null;
  const archived=await db.one("SELECT c.id,c.name,l.detail,l.created_at FROM game.club_log l JOIN game.clubs c ON c.id=l.club_id WHERE l.action='disband' AND l.detail->'members' ? $1 ORDER BY l.id DESC LIMIT 1",[id]);
  const flags=claims.rows.flatMap(r=>CLUB_CLUES.slice(0,r.checkpoints??0).flatMap(clue=>{const p=pointMap.get(clue.point);return p?[{clubId:r.club_id,name:r.name,badge:r.badge,point:p.id,x:p.x,z:p.z}]:[];}));
  return {tournaments:await tournaments.state(db),accountId:id,dissolution,archived:archived?{id:archived.id,name:archived.name,at:archived.created_at,fund:archived.detail.fund}:null,member:m,clubs:clubs.rows,leasedClubs:leasedClubs.rows,merit:merit?.balance??0,items:items.rows,loadout:loadout.rows,entries:entries.rows,trophies:trophies.rows,flags,invitations:invitations.rows,members,events,log,requests,weekly:{progress:Math.min(20,weekly.n),target:20},ranking:ranking.rows,season:seasonAt(now()),headquarters,catalog:CLUB_ITEMS,activities:CLUB_ACTIVITIES,serverAt:now()};
 }
 // Safe to run on a low-frequency maintenance timer; never the game tick.
 async function rewardSeasons() {
  return db.tx(async q=>{
   await q.query('SELECT pg_advisory_xact_lock(901001)');
   const rows=(await q.query('SELECT s.* FROM game.club_seasons s WHERE season<$1 AND rewarded=false AND EXISTS(SELECT 1 FROM game.clubs c WHERE c.id=s.club_id AND c.dissolved_at IS NULL) AND NOT EXISTS(SELECT 1 FROM game.club_events e WHERE e.season=s.season AND e.ranked AND NOT e.settled AND e.cancelled_at IS NULL) ORDER BY season,club_id FOR UPDATE',[seasonAt(now())])).rows;
   for(const s of rows){
    await q.query('INSERT INTO game.club_trophies VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[s.club_id,s.season,s.score]);
    const members=(await q.query('SELECT DISTINCT en.account_id FROM game.club_entries en JOIN game.club_events ev ON ev.id=en.event_id WHERE en.club_id=$1 AND ev.season=$2 AND en.finished=true',[s.club_id,s.season])).rows;
    for(const m of members)await q.query("INSERT INTO game.club_items(account_id,item_id,badge) SELECT $1,$2,badge FROM game.clubs WHERE id=$3 ON CONFLICT DO NOTHING",[m.account_id,`season-${s.season}-title`,s.club_id]);
    await q.query("INSERT INTO game.club_log(club_id,action,detail) VALUES($1,'season_trophy',$2)",[s.club_id,json({season:s.season,score:s.score})]);
    await q.query('UPDATE game.club_seasons SET rewarded=true WHERE season=$1 AND club_id=$2',[s.season,s.club_id]);
   }
   return rows.length;
  });
 }
 async function settleExpired(){return db.tx(async q=>{await q.query('SELECT pg_advisory_xact_lock(901003)');const expired=(await q.query('SELECT * FROM game.club_events WHERE ends_at<=$1 AND NOT settled AND cancelled_at IS NULL ORDER BY ends_at,id LIMIT 100 FOR UPDATE',[new Date(now())])).rows;for(const e of expired)await settle(q,e);return expired.length;});}
 async function erase(q,id) {
  chatDigits.delete(id);
  await q.query('SELECT pg_advisory_xact_lock(901004)');
  let m=await q.one('SELECT * FROM game.club_members WHERE account_id=$1',[id]);
  if(m){await q.one('SELECT id FROM game.clubs WHERE id=$1 FOR NO KEY UPDATE',[m.club_id]);m=await q.one('SELECT * FROM game.club_members WHERE account_id=$1',[id]);}
  await q.query("UPDATE game.club_tournament_entries SET snapshot='{}',identity_key=NULL WHERE account_id=$1",[id]);
  const affected=(await q.query('SELECT e.id,e.settled FROM game.club_events e WHERE EXISTS(SELECT 1 FROM game.club_entries en WHERE en.event_id=e.id AND en.account_id=$1) OR EXISTS(SELECT 1 FROM game.club_votes v WHERE v.event_id=e.id AND (v.account_id=$1 OR v.candidate=$1)) ORDER BY e.id FOR UPDATE',[id])).rows;
  const removed=(await q.query('DELETE FROM game.club_votes WHERE account_id=$1 OR candidate=$1 RETURNING event_id,candidate',[id])).rows;
  for(const e of affected.filter(e=>!e.settled))for(const candidate of new Set(removed.filter(v=>v.event_id===e.id).map(v=>v.candidate)))
   await q.query('UPDATE game.club_entries SET score=(SELECT count(*) FROM game.club_votes WHERE event_id=$1 AND candidate=$2) WHERE event_id=$1 AND account_id=$2',[e.id,candidate]);
  if(m){
   await q.query('DELETE FROM game.club_members WHERE account_id=$1',[id]);
   if(m.role==='leader'){
    const members=(await roster(q,m.club_id)).sort((a,b)=>roles.indexOf(b.role)-roles.indexOf(a.role)||new Date(a.joined_at)-new Date(b.joined_at));
    if(members.length)await q.query("UPDATE game.club_members SET role='leader' WHERE account_id=$1",[members[0].account_id]);
    else {const c=await q.one('SELECT * FROM game.clubs WHERE id=$1',[m.club_id]);await archive(q,c,id);}
   }
  }
  for(const table of ['club_requests','club_receipts','club_merit','club_items','club_entries','club_weekly'])await q.query(`DELETE FROM game.${table} WHERE account_id=$1`,[id]);
  await q.query("UPDATE game.club_ledger SET account_id=NULL,event_key='erased:'||id::text WHERE account_id=$1",[id]);
  await q.query("UPDATE game.club_log SET actor=NULL WHERE actor=$1",[id]);
  await q.query("UPDATE game.club_log SET detail=detail-'target' WHERE detail->>'target'=$1",[id]);
  await q.query("UPDATE game.club_log SET detail=jsonb_set(detail,'{members}',(detail->'members')-$1) WHERE detail->'members' ? $1",[id]);
  await q.query('DELETE FROM game.club_reports WHERE reporter=$1',[id]);
 }
 return {command,state,tournaments,rewardSeasons,settleExpired,headquarters,erase};
}
