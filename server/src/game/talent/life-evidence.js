import {createHash} from 'node:crypto';
import {canonical,groupBonusPct} from '../../../../js/shared/talent/core.js';

// Private source capability; never installed as an HTTP/WS command.
// LIFE serializes its commands before calling this, including late peer evidence.
export function createLifeEvidence({append,now=Date.now}) {
 async function verify(q,fact) {
  const row=await q.one('SELECT fact FROM game.talent_life_facts WHERE account_id=$1 AND source_id=$2',[fact.accountId,fact.sourceId]);
  return !!row&&canonical(row.fact)===canonical(fact);
 }
 async function save(q,fact,scope,club=null) {
  await q.query('INSERT INTO game.talent_life_facts(account_id,source_id,scope,from_ms,to_ms,fact,club) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING',
   [fact.accountId,fact.sourceId,scope,fact.fromMs,fact.toMs,JSON.stringify(fact),JSON.stringify(club)]);
  return append(q,fact);
 }
 async function membership(q,id,at) {
  const row=await q.one('SELECT club_id,joined_at FROM game.club_members WHERE account_id=$1 AND joined_at<=$2',[id,new Date(at)]);
  return row?{id:row.club_id,joinedAt:new Date(row.joined_at).getTime()}:null;
 }
 async function action(q,{id,requestId,kind,scope,epoch,opponentId,locationId,cursor}) {
  // A rhythm/rally needs ongoing inputs, even before the general 5min AFK limit.
  // Chess permits thinking time; walking also has LIFE's continuous route observer.
  const maxGap=kind==='rhythm'?2500:kind==='shuttle'?12000:300000;
  const to=now(),same=cursor?.scope===scope&&cursor.epoch===epoch&&to>=cursor.at&&to-cursor.at<=maxGap&&to-cursor.at<300000;
  const currentClub=await membership(q,id,to);
  const next={scope,epoch,at:to,startedAt:same?(cursor.startedAt??cursor.at):to,credited:same&&cursor.credited===true,club:same?cursor.club:currentClub};
  // Polls/joins/invalid moves never call this. An AFK gap is not credited.
  if(!same||to<=cursor.at)return next;
  // SPEC §2: chess needs a >=3min game; the other LIFE chains need >=2min.
  // Buffer only the validated chain. Rejoining/AFK/epoch changes discard it.
  if(to-next.startedAt<(kind==='chess'?180000:120000))return next;
  const from=cursor.credited?cursor.at:next.startedAt;
  next.credited=true;
  const evidence={service:'life',entityId:requestId,epoch};
  if(opponentId)evidence.opponentId=opponentId;
  if(locationId)evidence.locationId=locationId;
  const fact={accountId:id,sourceId:'life:'+requestId,category:kind==='walk'?'explore':'sport',kind,
   fromMs:from,toMs:to,activeSeconds:(to-from)/1000,evidence};
  // Joining a guild mid-interval never adds its bonus retroactively.
  const club=currentClub?.id===cursor.club?.id&&currentClub?.joinedAt===cursor.club?.joinedAt&&currentClub?.joinedAt<=from?currentClub:null;
  await save(q,fact,scope,club);
  const peers=(await q.query("SELECT * FROM game.talent_life_facts WHERE scope=$1 AND to_ms>$2 AND from_ms<$3 AND fact->>'kind'<>'group_bonus' ORDER BY account_id,source_id",[scope,fact.fromMs,fact.toMs])).rows;
  for(const target of peers) {
   const f=target.fact,from=Math.max(f.fromMs,fact.fromMs),end=Math.min(f.toMs,fact.toMs);
   const cuts=[...new Set([from,end,...peers.flatMap(p=>[Math.max(from,Number(p.from_ms)),Math.min(end,Number(p.to_ms))]).filter(t=>t>from&&t<end)])].sort((a,b)=>a-b);
   for(let n=1;n<cuts.length;n++) {
    const a=cuts[n-1],b=cuts[n];
    const members=peers.filter(p=>Number(p.from_ms)<=a&&Number(p.to_ms)>=b).map(p=>({accountId:p.account_id,verified:true,clubId:p.club?.id,clubJoinedAt:p.club?.joinedAt}));
    const pct=groupBonusPct(members,f.accountId,{startedAt:a});if(!pct)continue;
    const suffix=createHash('sha256').update(canonical([scope,a,b,pct])).digest('hex');
    await save(q,{...f,sourceId:'life:bonus:'+suffix,kind:'group_bonus',fromMs:a,toMs:b,activeSeconds:(b-a)/1000,bonusPct:pct},scope);
   }
  }
  return next;
 }
 async function run(q,{id,runId,fromMs,toMs,afkMs}) {
  if(!Number.isSafeInteger(fromMs)||!Number.isSafeInteger(toMs)||toMs-fromMs<30000)return {xpDelta:0};
  return save(q,{accountId:id,sourceId:'life:shuttle_run:'+runId,category:'sport',kind:'shuttle',fromMs,toMs,activeSeconds:(toMs-fromMs)/1000,evidence:{service:'life',entityId:runId,afkMs}},'shuttle-run:'+id);
 }
 async function bonus(q,{id,sourceId,seconds,at=now()}) {
  return save(q,{accountId:id,sourceId,category:'sport',kind:'shuttle_bonus',fromMs:at,toMs:at,activeSeconds:0,bonusSeconds:seconds,evidence:{service:'life',entityId:sourceId}},'shuttle-bonus:'+id);
 }
 return {action,verify,run,bonus};
}
