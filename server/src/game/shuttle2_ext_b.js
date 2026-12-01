import {createNetRun} from '../../../js/shared/shuttle_net.js';
import {createDailyRun,dailyFor,vnDay} from '../../../js/shared/shuttle_daily.js';
import {SHUTTLE_COURT} from '../../../js/shared/shuttle_court.js';
const fail=(code,status=409)=>{throw Object.assign(Error(code),{code,status});};
export function extend(svc,app) {
 const now=()=>Number(app.nowMs?.()??Date.now());
 const closeTo=(pos,p)=>pos&&Math.hypot(pos.x-p.x,pos.z-p.z)<=8;
 const atCourt=(_q,_id,_body,pos)=>{if(!closeTo(pos,SHUTTLE_COURT))fail('come_to_net_court');return {};};
 svc.registerLevelSim(9,createNetRun);svc.registerLevelSim(10,createNetRun);
 svc.registerLevel(9,{beforeStart:atCourt});svc.registerLevel(10,{beforeStart:atCourt});
 async function dailyState(q,id) {
  const daily=dailyFor(vnDay(now())),row=await q.one('SELECT attempts,best,rewarded FROM shuttle_daily WHERE account_id=$1 AND day=$2',[id,daily.day]);
  const rows=(await q.query(`SELECT d.account_id,c.display_name,d.best FROM shuttle_daily d
   JOIN accounts a ON a.id=d.account_id LEFT JOIN characters c ON c.account_id=d.account_id
   WHERE d.day=$2 AND d.attempts>0 AND a.status<>'deleted' AND
   (d.account_id=$1 OR EXISTS(SELECT 1 FROM friends f WHERE f.account_id=$1 AND f.friend_id=d.account_id)
    OR EXISTS(SELECT 1 FROM game.club_members m JOIN game.club_members me ON me.club_id=m.club_id WHERE me.account_id=$1 AND m.account_id=d.account_id))
   ORDER BY d.best DESC,d.account_id LIMIT 20`,[id,daily.day])).rows;
  const rank=await q.one('SELECT count(*)::int AS total,1+count(*) FILTER(WHERE best>$2)::int AS rank FROM shuttle_daily WHERE day=$1 AND attempts>0',[daily.day,Number(row?.best)||0]);
  return {ok:true,...daily,attemptsLeft:3-(row?.attempts||0),best:row?.best||0,rewarded:row?.rewarded===true,board:rows.map(r=>({displayName:r.display_name||'',best:r.best,self:r.account_id===id})),topPct:row?.attempts&&rank.total>=20?Math.min(100,Math.ceil(100*rank.rank/rank.total)):null};
 }
 svc.registerAction('daily_state',(q,id,b)=>{if(Object.keys(b).some(k=>!['action','requestId'].includes(k)))fail('bad_request',400);return dailyState(q,id);});
 svc.registerLevel('daily',{
  sim:createDailyRun,
  async beforeStart(q,id,b,pos) {
   if(b.assist)fail('assist_not_allowed');
   const daily=dailyFor(vnDay(now()));
   if(!closeTo(pos,daily.template===11?SHUTTLE_COURT:{x:-9,z:102}))fail(daily.template===11?'come_to_net_court':'come_closer');
   await q.query('INSERT INTO shuttle_daily(account_id,day,template) VALUES($1,$2,$3) ON CONFLICT(account_id,day) DO NOTHING',[id,daily.day,daily.template]);
   const row=await q.one('SELECT attempts FROM shuttle_daily WHERE account_id=$1 AND day=$2 FOR UPDATE',[id,daily.day]);
   if(row.attempts>=3)fail('daily_no_attempts');
   await q.query('UPDATE shuttle_daily SET attempts=attempts+1 WHERE account_id=$1 AND day=$2',[id,daily.day]);
   return {seed:daily.seed};
  },
  async afterFinish(q,id,run,result) {
   const day=vnDay(new Date(run.started_at).getTime()),row=await q.one('SELECT rewarded FROM shuttle_daily WHERE account_id=$1 AND day=$2 FOR UPDATE',[id,day]);
   if(!row)fail('daily_missing');
   let money=0,bonusXp=0;
   if(result.passed&&!row.rewarded){
    money=await svc.payRepeatable(q,id,'shuttle:daily:'+id+':'+day,'shuttle_daily',1500);
    bonusXp=(await svc.grantBonusXp(q,id,'life:shuttle_daily:'+day,120))?.xpDelta||0;
   }
   await q.query('UPDATE shuttle_daily SET best=GREATEST(best,$3),rewarded=rewarded OR $4 WHERE account_id=$1 AND day=$2',[id,day,result.best,result.passed]);
   return {chips:[...(money?[{kind:'money',amount:money}]:[]),...(bonusXp?[{kind:'xp',amount:bonusXp}]:[])]};
  }
 });
 return {dailyState};
}
