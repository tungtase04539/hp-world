import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseBool} from '../v2/registry.js';
import {talentXpMul,u18Boost,freezeData,shiftPay,dailyCap,rankOf} from '../../../../js/shared/v2/econ.js';
import {vnDay} from '../../../../js/shared/v2/clock.js';
import {isMinor} from '../../../../js/shared/safety.js';
import {groupBonusPct,uuid} from '../../../../js/shared/talent/core.js';
import {chapterClaims} from '../../../../js/shared/v2/story/side_arcs.js';
import {createGroupClubs} from './group/clubs.js';
import {lockAccount} from './store.js';
import {seedLegacyXpSql} from '../jobs4/index.js';
import {history} from '../jobs4/pay.js';
import {roleDefinitions} from './roles/definitions.js';
import {fail} from './core.js';

// No shared accessor is exported by G0. Keep its exact decision in this one helper.
export const v2Enabled=app=>(app.config?.v2?.enabled??parseBool(process.env.V2_ENABLED))===true;
export function loadTalentV2Config(){
 const read=name=>JSON.parse(fs.readFileSync(new URL(`../../../../content/v2/${name}.json`,import.meta.url),'utf8'));
 const economy=read('economy'),tables={economy,jobs:read('jobs'),ranks:read('ranks')};
 const chapters=[...economy.origins.map(row=>read('story/ch0_'+row.id)),...Array.from({length:6},(_,i)=>read('story/ch'+(i+1)))];
 return freezeData({enabled:true,economy,tables,claims:chapterClaims(chapters)});
}
const timeOf=value=>value==null?NaN:new Date(value).getTime();
const afk=row=>Array.isArray(row.flags)&&row.flags.includes('afk')||Number(row.evaluation?.afkMs)>=300000;
const taskIdValid=id=>typeof id==='string'&&/^j4:[0-9a-f-]{36}$/.test(id);
const bonusPct=(economy,groupPct,u18Active)=>{
 const mul=talentXpMul(economy,{groupBonusPct:groupPct,u18Active});
 const pct=Math.round((mul-1)*100);
 return Number.isFinite(pct)&&pct>0&&pct<=100?pct:0;
};
export const u18SourceId=sourceId=>{
 const id='talent_v2:u18:'+sourceId;
 return id.length<=160?id:'talent_v2:u18:'+createHash('sha256').update(sourceId).digest('hex');
};

export function createTalentV2({economy,bridge,now=Date.now,clubs=createGroupClubs(),playedSecondsToday}={}){
 // v2_day.played_s has no current runtime writer. The persisted playtime counter
 // can lag RAM by a flush; using q avoids the PGlite cross-transaction deadlock.
 const played=playedSecondsToday??(async(q,id)=>Number((await q.one('SELECT seconds FROM playtime_daily WHERE account_id=$1 AND day=$2::date',[id,vnDay(now())]))?.seconds??0));
 const minor=async(q,id)=>{const row=await q.one('SELECT age_band FROM accounts WHERE id=$1',[id]);return !!row&&isMinor(row.age_band);};
 async function task(q,id,taskId){
  if(!uuid(id)||!taskIdValid(taskId))return null;
  const row=await q.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2',[id,taskId]);
  const from=timeOf(row?.accepted_at),to=timeOf(row?.finished_at),revision=Number(row?.revision);
  return row?.status==='done'&&row.valid===true&&Number.isSafeInteger(from)&&Number.isSafeInteger(to)&&to>=from&&to-from<=86400000&&to<=now()&&Number.isSafeInteger(revision)&&revision>=0?row:null;
 }
 async function groupPct(q,row){
  if(!row.group_id)return 0;
  const group=await q.one('SELECT roles FROM v2_jobs4_group WHERE id=$1',[row.group_id]);
  if(!Array.isArray(group?.roles)||!group.roles.every(r=>r&&typeof r==='object'&&!Array.isArray(r)&&typeof r.id==='string'))return 0;
  const roles=group.roles.map(r=>r.id);
  const humans=(await q.query(`SELECT m.account_id,m.role FROM v2_jobs4_group_member m
   JOIN v2_jobs4_task t ON t.account_id=m.account_id AND t.task_id=m.task_id AND t.group_id=m.group_id AND t.role=m.role
   WHERE m.group_id=$1 AND t.status='done' AND t.valid=true AND t.job_id=$2`,[row.group_id,row.job_id])).rows;
  const startedAt=timeOf(row.accepted_at),members=[];
  for(const human of humans){
   if(group.roles.some(r=>r.id===human.role&&r.npc===true))continue;
   const club=await clubs.membership(q,human.account_id,startedAt);
   members.push({accountId:human.account_id,verified:true,npc:false,roleId:human.role,clubId:club?.id,clubJoinedAt:club?.joinedAt});
  }
  return groupBonusPct(members,row.account_id,{fullRoles:true,startedAt,roles});
 }
 async function u18AtShiftStart(q,id,taskId){
  const row=await task(q,id,taskId);
  if(!row||afk(row)||!await minor(q,id))return false;
  const seconds=await played(q,id);
  if(!Number.isFinite(seconds)||seconds<0)return false;
  return u18Boost(economy,{playedMinutesToday:Math.max(0,seconds/60-(timeOf(row.finished_at)-timeOf(row.accepted_at))/60000)}).active===true;
 }
 async function verifyFact(q,f){
  if(f.evidence.service==='jobs4'){
   const row=await task(q,f.accountId,f.evidence.entityId);
   if(!row||Number(row.revision)!==f.evidence.revision||timeOf(row.accepted_at)!==f.fromMs||timeOf(row.finished_at)!==f.toMs||
     (afk(row)?f.evidence.afkMs!==300000:f.evidence.afkMs!==undefined&&f.evidence.afkMs!==0))return false;
   if(f.kind==='shift')return f.category==='work'&&f.sourceId==='jobs4:'+row.task_id+':1';
   if(f.kind!=='group_bonus'||f.category!=='group_bonus'||f.sourceId!=='jobs4:'+row.task_id+':group'||(f.instanceId??null)!==row.group_id)return false;
   const pct=await groupPct(q,row),plain=bonusPct(economy,pct,false);
   // The trusted delivery path decides the time window; verification retains
   // the durable source/group and minor proof, including conservative replay.
   const boosted=await minor(q,f.accountId)?bonusPct(economy,pct,true):0;
   return f.bonusPct>0&&(f.bonusPct===plain||f.bonusPct===boosted);
  }
  if(f.evidence.service==='talent_v2'){
   if(f.kind!=='group_bonus'||f.category!=='group_bonus'||f.sourceId!==u18SourceId(f.evidence.entityId)||!await minor(q,f.accountId)||f.bonusPct!==bonusPct(economy,0,true))return false;
   const original=await q.one(`SELECT o.fact FROM game.talent_activity_intervals i JOIN game.talent_outbox o
    ON o.account_id=i.account_id AND o.source_id=i.source_id WHERE i.account_id=$1 AND i.source_id=$2 AND i.category<>'group_bonus'`,[f.accountId,f.evidence.entityId]);
   const source=original?.fact;
   return !!source&&source.kind!=='group_bonus'&&source.evidence?.service!=='jobs4'&&source.fromMs===f.fromMs&&source.toMs===f.toMs&&source.activeSeconds>0&&!(source.evidence?.afkMs>=300000);
  }
  return false;
 }
 async function jobs4Finished(q,id,taskId,{u18Active=false}={}){
  const row=await task(q,id,taskId);
  if(!row)return null;
  await lockAccount(q,id);
  const sourceId='jobs4:'+taskId+':1';
  if(await q.one('SELECT 1 FROM game.talent_activity_intervals WHERE account_id=$1 AND source_id=$2',[id,sourceId]))return null;
  const fromMs=timeOf(row.accepted_at),toMs=timeOf(row.finished_at),activeSeconds=(toMs-fromMs)/1000;
  const evidence={service:'jobs4',entityId:taskId,revision:Number(row.revision),...(afk(row)?{afkMs:300000}:{})};
  const fact={sourceId,accountId:id,category:'work',kind:'shift',fromMs,toMs,activeSeconds,evidence};
  const result=await bridge.append(q,fact);
  const pct=bonusPct(economy,await groupPct(q,row),u18Active===true&&await minor(q,id));
  if(pct>0&&!afk(row))await bridge.append(q,{...fact,sourceId:'jobs4:'+taskId+':group',kind:'group_bonus',category:'group_bonus',bonusPct:pct,...(row.group_id?{instanceId:row.group_id}:{})});
  return result;
 }
 async function afterAppend(q,f,result){
  if(result?.duplicate||f.kind==='group_bonus'||f.category==='group_bonus'||['jobs4','talent_v2'].includes(f.evidence.service)||!(f.activeSeconds>0)||f.evidence.afkMs>=300000||!await minor(q,f.accountId))return;
  const seconds=await played(q,f.accountId);
  if(!Number.isFinite(seconds)||seconds<0||u18Boost(economy,{playedMinutesToday:Math.max(0,seconds/60-f.activeSeconds/60)}).active!==true)return;
  const pct=bonusPct(economy,0,true);if(!pct)return;
  await bridge.append(q,{sourceId:u18SourceId(f.sourceId),accountId:f.accountId,category:'group_bonus',kind:'group_bonus',
   fromMs:f.fromMs,toMs:f.toMs,activeSeconds:f.activeSeconds,bonusPct:pct,evidence:{service:'talent_v2',entityId:f.sourceId}});
 }
 async function reconcile(q,id){
  const since=new Date(Date.parse(vnDay(now())+'T00:00:00+07:00')-86400000);
  const rows=(await q.query(`SELECT task_id FROM v2_jobs4_task t WHERE account_id=$1 AND status='done' AND valid=true AND finished_at>=$2 AND finished_at<=$3
   AND NOT EXISTS(SELECT 1 FROM game.talent_activity_intervals i WHERE i.account_id=t.account_id AND i.source_id='jobs4:'||t.task_id||':1')
   ORDER BY finished_at,task_id LIMIT 50`,[id,since,new Date(now())])).rows;
  for(const row of rows)await jobs4Finished(q,id,row.task_id,{u18Active:false});
 }
 return Object.freeze({jobs4Finished,verifyFact,afterAppend,reconcile,u18AtShiftStart});
}

export function subscribeJobs4({bus,db,jobs4Finished,u18AtShiftStart=async()=>false,log}={}){
 const caught=error=>{try{log?.(error);}catch{}};
 return bus.on('v2.shift.done',payload=>{
  Promise.resolve().then(()=>db.tx(async q=>jobs4Finished(q,payload.accountId,payload.shiftId,
   {u18Active:await u18AtShiftStart(q,payload.accountId,payload.shiftId)}))).catch(caught);
 });
}

// GDD §4.4/4.5 mapping proposal; role entitlement remains with ROLES.
export const ROLE_JOBS=Object.freeze({drive:'xe_om',river:'ngu_dan_song',heritage:'huong_dan'});
export function createRoleWage({economy,ledger,authority,now=Date.now,tables}={}){
 tables??={economy,...Object.fromEntries(['jobs','ranks'].map(name=>[name,
  JSON.parse(fs.readFileSync(new URL(`../../../../content/v2/${name}.json`,import.meta.url),'utf8'))]))};
 return async function payWork(q,id,slot,_sourceId){
  const zero={wage:0,ledgerId:null},key='talent_role:'+slot.slot_id;
  const prior=await q.one('SELECT id,account_id,source,amount FROM wallet_ledger WHERE idempotency_key=$1',[key]);
  if(prior){if(prior.account_id!==id||prior.source!=='talent_role_wage')fail('req_reused');return {wage:Number(prior.amount),ledgerId:prior.id};}
  // Zero pay and release are durable through settled_source too, so retries
  // cannot start paying after a limit/session condition later changes.
  if(slot.settled_source)return zero;
  const instance=await q.one("SELECT definition_id FROM game.talent_instances WHERE id::text=$1 AND kind='role'",[slot.instance_id]);
  const definition=roleDefinitions.find(row=>row.id===instance?.definition_id);
  const jobId=ROLE_JOBS[definition?.id],job=tables.jobs.rows.find(row=>row.id===jobId);
  if(!definition?.wage||!job)return zero;
  const context=await authority?.context?.(id);
  if(!context||context.canPlay!==true||context.dailyLimitReached===true)return zero;
  const at=now(),account=await q.one('SELECT created_at FROM accounts WHERE id=$1',[id]);
  if(!account)return zero;
  const xp=await q.one('SELECT xp,level FROM v2_job_xp WHERE account_id=$1 AND job_id=$2',[id,jobId])??await seedLegacyXpSql(q,id,jobId,tables,at);
  const rank=rankOf(Number(xp.level),{hasVenue:context.venues?.includes(jobId)===true,rankCap:job.rankCap});
  const h=await history(q,id,jobId,at);
  const start=new Date(vnDay(at)+'T00:00:00+07:00'),end=new Date(start.getTime()+86400000);
  const own=await q.one("SELECT COALESCE(sum(amount),0) AS amount FROM wallet_ledger WHERE account_id=$1 AND source='talent_role_wage' AND amount>0 AND created_at>=$2 AND created_at<$3",[id,start,end]);
  const money=shiftPay(economy,{rank,seconds:Math.min((slot.to_ms-slot.from_ms)/1000,job.shiftMinutes[1]*60),quality:1,
   modifiers:[],groupRealPlayers:1,minutesWorkedToday:h.minutesWorkedToday,earnedToday:h.earnedToday+Number(own.amount),
   dailyCap:dailyCap(economy,Math.max(0,at-timeOf(account.created_at))),afkMs:context.jobIdleMs??0});
  if(!(money>0))return zero;
  await ledger(q,id,key,'talent_role_wage',money,jobId,'income');
  const paid=await q.one('SELECT id FROM wallet_ledger WHERE account_id=$1 AND idempotency_key=$2',[id,key]);
  return {wage:money,ledgerId:paid.id};
 };
}
