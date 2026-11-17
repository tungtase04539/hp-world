import {randomInt,randomUUID} from 'node:crypto';
import {LIFE_POINTS,near} from '../../../js/shared/life.js';
import {MODE} from '../../../js/shared/constants.js';
import {SHUTTLE_LEVELS,SHUTTLE_STAGES,levelGate,totalStars,stageOpen,unlockedKinds} from '../../../js/shared/shuttle_levels.js';
import {replay,registerSimMode,validateInputs,MAX_SIM_MS} from '../../../js/shared/shuttle_sim.js';
import {starsOf,unionBits} from '../../../js/shared/shuttle_score.js';
import {STAR_DONG,REPEAT_CAP_DONG,achievementsFor} from '../../../js/shared/shuttle_rewards.js';
import {ledger} from './quest3_store.js';
const fail=(code,status=409)=>{throw Object.assign(Error(code),{status,code});};
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
const request=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{8,80}$/.test(s);
const clamp=v=>Math.max(0,Math.min(.25,Number(v)||0));
export const replayShuttle=replay;
export function createShuttle({db,position,now=Date.now,talent,anticheat,sessions}) {
 const actions=new Map(),extensions=new Map(),point=LIFE_POINTS.find(p=>p.id==='shuttle-opera');
 const hooks=()=>talent||db.talentHooks;
 const extension=level=>extensions.get(String(level))||extensions.get(SHUTTLE_LEVELS.find(l=>String(l.id)===String(level))?.mode);
 async function repeatableToday(q,id) {
  const row=await q.one("SELECT COALESCE(sum(amount),0) AS total FROM wallet_ledger WHERE account_id=$1 AND source IN ('shuttle_daily','shuttle_duo') AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=(to_timestamp($2/1000.0) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date",[id,now()]);return Number(row.total);
 }
 async function progress(q,id) {
  const stored=(await q.query('SELECT level,bits,best,first_clear_at FROM shuttle_progress WHERE account_id=$1 ORDER BY level',[id])).rows;
  const levels=SHUTTLE_LEVELS.map(l=>{const p=stored.find(p=>p.level===l.id);const bits=p?.bits||0;return {level:l.id,bits,stars:starsOf(bits),best:p?.best||{},cleared:!!(bits&1),...levelGate(l.id,stored)};});
  const params=hooks()?.lifeParameters?await hooks().lifeParameters(q,id,'shuttle',{shuttleWindowMs:240}):{shuttleWindowMs:240};
  const free=await q.one('SELECT best,best_streak FROM shuttle_free WHERE account_id=$1',[id]);
  return {levels,totalStars:totalStars(stored),unlockedStages:SHUTTLE_STAGES.filter(s=>stageOpen(s,stored)).map(s=>s.id),free:{best:free?.best||0,bestStreak:free?.best_streak||0},windowPct:clamp(params.shuttleWindowMs/240-1),repeatableToday:await repeatableToday(q,id),achievements:(await q.query("SELECT achievement,value FROM life_achievements WHERE account_id=$1 AND achievement LIKE 'shuttle_%' ORDER BY achievement",[id])).rows,unlockedKinds:unlockedKinds(stored)};
 }
 async function payRepeatable(q,id,key,source,amount) {
  if(!['shuttle_daily','shuttle_duo'].includes(source)||!Number.isSafeInteger(amount)||amount<0)fail('bad_reward',400);
  await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[id]);
  const old=await q.one('SELECT amount FROM wallet_ledger WHERE account_id=$1 AND idempotency_key=$2',[id,key]);if(old)return Number(old.amount);
  const pay=Math.min(amount,Math.max(0,REPEAT_CAP_DONG-await repeatableToday(q,id)));if(pay<=0)return 0;
  await ledger(q,id,key,source,pay,'shuttle','income');return pay;
 }
 async function grantBonusXp(q,id,sourceId,seconds) {return hooks()?.lifeBonus?hooks().lifeBonus(q,{id,sourceId,seconds,at:now()}):{xpDelta:0};}
 function startReply(r) {return {ok:true,runId:r.run_id,seed:Number(r.seed),level:r.level,windowPct:Number(r.window_pct),assist:r.assist,offsetMs:r.offset_ms,startedAt:new Date(r.started_at).getTime()};}
 async function start(q,id,b) {
  const level=String(b.level),ext=extension(level);
  if(!['1','2','3','4','5','6','7','8','9','10','free','daily'].includes(level))fail('bad_level',400);
  const old=await q.one('SELECT * FROM shuttle_runs WHERE account_id=$1 AND request_id=$2',[id,b.requestId]);
  if(old){if(old.level!==level||old.assist!==(b.assist===true)||old.offset_ms!==(b.offsetMs||0))fail('idempotency_conflict');return startReply(old);}
  if((level==='daily'||Number(level)>=9)&&!ext)fail('not_available');
  const p=await progress(q,id),gate=levelGate(level,p.levels);if(level!=='daily'&&!gate.open)fail(gate.code);
  const pos=position(id);if(!pos||pos.age>2500||![MODE.WALK,MODE.SIT].includes(pos.mode))fail('on_foot_only');
  if((level==='free'||Number(level)<=8)&&!near(pos,point,8))fail('come_closer');
  if(level==='daily'&&b.assist)fail('assist_not_allowed');
  const extra=await ext?.beforeStart?.(q,id,b,pos)||{};
  const seed=extra.seed??randomInt(0,4294967296);if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295)fail('bad_seed',400);
  const t=now(),runId=randomUUID();
  await q.query('UPDATE shuttle_runs SET finished_at=$2,result=$3 WHERE account_id=$1 AND finished_at IS NULL',[id,new Date(t),JSON.stringify({abandoned:true})]);
  const r=await q.one('INSERT INTO shuttle_runs(run_id,account_id,request_id,level,seed,window_pct,assist,offset_ms,started_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',[runId,id,b.requestId,level,seed,p.windowPct,b.assist===true,b.offsetMs||0,new Date(t)]);
  return startReply(r);
 }
 async function finish(q,id,b) {
  const r=await q.one('SELECT * FROM shuttle_runs WHERE run_id=$1 AND account_id=$2 FOR UPDATE',[b.runId,id]);if(!r)fail('run_missing',404);
  if(r.finished_at){if(r.result?.abandoned)fail('run_closed');return r.result;}
  try{validateInputs(b.inputs);}catch{fail('bad_inputs',400);}
  const elapsed=now()-new Date(r.started_at).getTime();if(elapsed<0||elapsed>7200000)fail('run_expired');
  const before=await progress(q,id);
  const result=replay(r.level,{seed:Number(r.seed),windowPct:Number(r.window_pct),assist:r.assist,offsetMs:r.offset_ms,unlockedKinds:before.unlockedKinds},b.inputs);
  if(!Number.isSafeInteger(result.simMs)||result.simMs<0||result.simMs>MAX_SIM_MS)fail('bad_sim',400);
  if(elapsed<result.simMs-1500)fail('finish_too_fast');
  let money=0,bonusXp=0,newBits=0;
  if(r.level==='free'){
   await q.query('INSERT INTO shuttle_free(account_id,best,best_streak,updated_at) VALUES($1,$2,$3,$4) ON CONFLICT(account_id) DO UPDATE SET best=GREATEST(shuttle_free.best,$2),best_streak=GREATEST(shuttle_free.best_streak,$3),updated_at=$4',[id,result.points,result.bestStreak,new Date(now())]);
  }else if(r.level!=='daily'){
   const level=Number(r.level),old=before.levels[level-1],bits=unionBits(old.bits,result.bits);newBits=result.bits&~old.bits;
   for(let bit=0;bit<3;bit++)if(newBits&(1<<bit)){await ledger(q,id,'shuttle:star:'+id+':'+level+':'+bit,'shuttle_star',STAR_DONG,'shuttle','income');money+=STAR_DONG;}
   if(!(old.bits&1)&&(result.bits&1)){bonusXp=(await grantBonusXp(q,id,'life:shuttle_clear:'+level,level<=5?180:300))?.xpDelta||0;}
   const best={touches:Math.max(old.best.touches||0,result.touches),perfect:Math.max(old.best.perfect||0,result.perfect),streak:Math.max(old.best.streak||0,result.bestStreak),points:Math.max(old.best.points||0,result.points)};
   await q.query('INSERT INTO shuttle_progress(account_id,level,bits,best,first_clear_at,updated_at) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(account_id,level) DO UPDATE SET bits=$3,best=$4,first_clear_at=COALESCE(shuttle_progress.first_clear_at,$5),updated_at=$6',[id,level,bits,JSON.stringify(best),bits&1?new Date(now()):null,new Date(now())]);
  }
  const gaps=[...(b.inputs.length?[b.inputs[0][0]]:[]),...b.inputs.slice(1).map((i,n)=>i[0]-b.inputs[n][0]),Math.max(0,result.simMs-(b.inputs.at(-1)?.[0]||0))];
  // Real pauses never enter this interval. The replay is the authority for active time.
  const playXp=hooks()?.lifeRun?await hooks().lifeRun(q,{id,runId:r.run_id,fromMs:now()-result.simMs,toMs:now(),afkMs:Math.max(0,...gaps)}):null;
  const stats=await q.one('INSERT INTO shuttle_stats(account_id,kicks,perfect,err_count,err_sum,err_square_sum,early_hits,late_hits) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(account_id) DO UPDATE SET kicks=shuttle_stats.kicks+$2,perfect=shuttle_stats.perfect+$3,err_count=shuttle_stats.err_count+$4,err_sum=shuttle_stats.err_sum+$5,err_square_sum=shuttle_stats.err_square_sum+$6,early_hits=shuttle_stats.early_hits+$7,late_hits=shuttle_stats.late_hits+$8 RETURNING *',[id,result.kicks,result.perfect,result.errCount,result.errSum,result.errSquareSum,result.earlyHits,result.lateHits]);
  const std=stats.err_count?Math.sqrt(Math.max(0,stats.err_square_sum/stats.err_count-(stats.err_sum/stats.err_count)**2)):Infinity;
  const reason=stats.kicks>=200&&stats.perfect/stats.kicks>=.98?'perfect_rate':stats.err_count>=100&&std<12?'error_distribution':null;
  if(reason&&!stats.flagged_at){const session=(typeof sessions==='function'?sessions():sessions)?.byAccount?.get(id);if(session&&anticheat?.recordViolation){try{await anticheat.recordViolation(session,'shuttle_precision',{reason});}catch{/* evidence must never change a reward */}}await q.query('UPDATE shuttle_stats SET flagged_at=$2 WHERE account_id=$1',[id,new Date(now())]);}
  const after=await progress(q,id),achievements=achievementsFor(after.levels,after.totalStars);
  for(const key of achievements)await q.query('INSERT INTO life_achievements(account_id,achievement) VALUES($1,$2) ON CONFLICT(account_id,achievement) DO NOTHING',[id,key]);
  const extra=await extension(r.level)?.afterFinish?.(q,id,r,result)||{};
  const receipt={...result,ok:true,newBits,newStars:starsOf(newBits),money,bonusXp,playXp:playXp?.xpDelta||0,starsBefore:before.totalStars,starsAfter:after.totalStars,stagesCleared:SHUTTLE_STAGES.filter(s=>s.levels.every(l=>after.levels[l-1].cleared)&&!s.levels.every(l=>before.levels[l-1].cleared)).map(s=>s.id),unlockedStages:after.unlockedStages.filter(s=>!before.unlockedStages.includes(s)),newAchievements:achievements.filter(k=>!before.achievements.some(a=>a.achievement===k)),newRecord:r.level==='free'&&result.points>before.free.best,chips:extra.chips||[]};
  await q.query('UPDATE shuttle_runs SET sim_ms=$2,finished_at=$3,result=$4 WHERE run_id=$1',[r.run_id,result.simMs,new Date(now()),JSON.stringify(receipt)]);return receipt;
 }
 async function command(id,b) {
  if(!b||typeof b!=='object'||Array.isArray(b)||typeof b.action!=='string')fail('bad_request',400);
  const fields={state:[],start:['level','assist','offsetMs'],finish:['runId','inputs','assist','offsetMs'],abandon:['runId']};
  if(!Object.hasOwn(fields,b.action)&&!actions.has(b.action))fail('bad_action',400);
  if(Object.hasOwn(fields,b.action)&&Object.keys(b).some(k=>!['action','requestId',...fields[b.action]].includes(k)))fail('bad_request',400);
  if(b.action!=='state'&&!request(b.requestId)||['finish','abandon'].includes(b.action)&&!uuid(b.runId)||b.action==='start'&&(b.assist!==undefined&&typeof b.assist!=='boolean'||b.offsetMs!==undefined&&(!Number.isSafeInteger(b.offsetMs)||b.offsetMs<-80||b.offsetMs>80)))fail('bad_request',400);
  return db.tx(async q=>{
   if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id]))fail('not_eligible',403);
   if(b.action==='state')return {ok:true,...await progress(q,id)};
   if(b.action==='start')return start(q,id,b);
   if(b.action==='finish')return finish(q,id,b);
   if(b.action==='abandon'){await q.query('UPDATE shuttle_runs SET finished_at=$3,result=$4 WHERE run_id=$1 AND account_id=$2 AND finished_at IS NULL',[b.runId,id,new Date(now()),JSON.stringify({abandoned:true})]);return {ok:true};}
   return actions.get(b.action)(q,id,b);
  });
 }
 // Progress, paid-star ledger and VN-day budgets live outside this receipt cache.
 async function pruneRuns() {return db.query('DELETE FROM shuttle_runs WHERE finished_at < $1',[new Date(now()-30*86400000)]);}
 async function erase(q,id) {await q.query('DELETE FROM shuttle_duo_log WHERE a=$1 OR b=$1',[id]);for(const table of ['shuttle_daily','shuttle_stats','shuttle_free','shuttle_runs','shuttle_progress'])await q.query('DELETE FROM '+table+' WHERE account_id=$1',[id]);}
 function registerLevel(levelOrMode,{sim,beforeStart,afterFinish}) {const key=String(levelOrMode);if(sim)registerSimMode(key,sim);extensions.set(key,{beforeStart,afterFinish});}
 return {command,progress,payRepeatable,grantBonusXp,registerAction:(name,fn)=>{actions.set(name,fn);},registerLevelSim:(key,factory)=>registerSimMode(String(key),factory),registerLevel,erase,pruneRuns};
}
