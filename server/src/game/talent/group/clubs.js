import {vnDay} from '../../../../../js/shared/talent/core.js';
import {fail} from '../core.js';

// Private capability. All reads and ledger writes use the caller's transaction.
// There is deliberately no HTTP endpoint for claiming a group award.
export function createGroupClubs({now=Date.now}={}) {
 async function membership(q,id,at) {
  const row=await q.one('SELECT club_id,joined_at FROM game.club_members WHERE account_id=$1 AND joined_at<=$2',[id,new Date(at)]);
  return row?{id:row.club_id,joinedAt:new Date(row.joined_at).getTime()}:null;
 }
 async function award(q,id,{sourceId,merit,points,instanceId}) {
  if(sourceId!==`completion:${instanceId}:${id}`)fail('bad_payload');
  const row=await q.one('SELECT config FROM game.talent_instances WHERE id=$1 FOR UPDATE',[instanceId]);
  const s=row?.config?.moduleState,m=s?.members.find(m=>m.accountId===id&&!m.leftAt);
  if(!m||s.kind!=='group'||s.practice||!(s.state==='active'||s.state==='settling'&&s.authorityCompletions?.some(f=>f.accountId===id))||
   s.steps.length!==s.catalogSnapshot.steps.length||now()-s.startedAt<s.catalogSnapshot.durationMs||
   merit!==(s.fullRoles?12:10)||points!==(s.fullRoles?6:5))fail('not_eligible');
  const account=await q.one('SELECT status,age_band FROM accounts WHERE id=$1 FOR UPDATE',[id]);
  if(account?.status!=='active'||!['16-17','18+'].includes(account.age_band))fail('not_eligible');
  // D10 rewards require a linked identity; ordinary group play remains possible.
  if(!await q.one("SELECT 1 FROM identities WHERE account_id=$1 AND provider='google'",[id]))return {eligible:false};
  const current=await membership(q,id,now());
  if(!current||current.id!==m.clubAtStart?.id||current.joinedAt!==m.clubAtStart?.joinedAt||current.joinedAt>s.startedAt)return {eligible:false};
  const club=await q.one('SELECT id,dissolved_at FROM game.clubs WHERE id=$1 FOR NO KEY UPDATE',[current.id]);
  const locked=await membership(q,id,now());
  if(!club||club.dissolved_at||locked?.id!==current.id||locked.joinedAt!==current.joinedAt)return {eligible:false};
  const key='talent_group:'+sourceId;
  if(await q.one('SELECT 1 FROM game.club_ledger WHERE event_key=$1',[key+':merit']))return {duplicate:true};
  const start=new Date(vnDay(now())+'T00:00:00+07:00'),end=new Date(start.getTime()+86400000);
  const used=(await q.query("SELECT currency,COALESCE(sum(amount),0)::int AS n FROM game.club_ledger WHERE account_id=$1 AND source IN ('talent_group','tournament') AND created_at>=$2 AND created_at<$3 GROUP BY currency",[id,start,end])).rows;
  const available=(currency,cap,requested)=>Math.max(0,Math.min(requested,cap-(used.find(r=>r.currency===currency)?.n??0)));
  merit=available('merit',24,merit);points=available('points',12,points);
  await q.query('INSERT INTO game.club_merit(account_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
  const a=await q.one('UPDATE game.club_merit SET balance=balance+$2 WHERE account_id=$1 RETURNING balance',[id,merit]);
  const c=await q.one('UPDATE game.clubs SET points=points+$2 WHERE id=$1 RETURNING points AS balance',[current.id,points]);
  for(const [currency,amount,balance] of [['merit',merit,a.balance],['points',points,c.balance]])
   await q.query("INSERT INTO game.club_ledger(club_id,account_id,currency,amount,balance,source,event_key,created_at) VALUES($1,$2,$3,$4,$5,'talent_group',$6,$7)",[current.id,id,currency,amount,balance,key+':'+currency,new Date(now())]);
  return {merit,points,duplicate:false};
 }
 return {membership,award};
}
