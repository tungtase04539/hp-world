import {randomUUID} from 'node:crypto';
import {seasonAt} from '../../../../js/shared/club.js';
import {CATALOG_VERSION,levelFor,threshold,vnDay,unlocked,masteryFor,masteryRewards} from '../../../../js/shared/talent/core.js';
export async function lockAccount(q,id){
 const a=await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id]);
 if(!a)throw Object.assign(Error('not_eligible'),{status:403});
 await q.query('INSERT INTO game.talent_accounts(account_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
 return q.one('SELECT * FROM game.talent_accounts WHERE account_id=$1 FOR UPDATE',[id]);
}
export async function snapshot(q,id,time){
 const a=await q.one('SELECT * FROM game.talent_accounts WHERE account_id=$1',[id]);
 const nodes=(await q.query('SELECT node_id FROM game.talent_nodes WHERE account_id=$1 ORDER BY node_id',[id])).rows.map(r=>r.node_id);
 const milestones=(await q.query('SELECT milestone_id FROM game.talent_unlocks WHERE account_id=$1 ORDER BY milestone_id',[id])).rows.map(r=>r.milestone_id);
 const daily=await q.one('SELECT * FROM game.talent_daily WHERE account_id=$1 AND vn_day=$2',[id,vnDay(time)]);
 const respec=await q.one("SELECT applied_at FROM game.talent_respecs WHERE account_id=$1 ORDER BY applied_at DESC LIMIT 1",[id]);
 const rank={};for(const r of (await q.query('SELECT * FROM game.talent_rank_floors WHERE account_id=$1 AND season_id=$2',[id,String(seasonAt(time))])).rows)rank[r.discipline]={floor:r.bracket,effective:r.bracket};
 const level=levelFor(a?.xp||0);
 // Read the last positive, committed co-play award; proximity and party
 // membership alone never advertise a bonus. This adds no reward mutation.
 const bonus=await q.one("SELECT segments,completed_at FROM game.talent_activity_intervals WHERE account_id=$1 AND category='group_bonus' AND group_bonus_xp>0 AND completed_at>$2 AND completed_at<=$3 ORDER BY completed_at DESC LIMIT 1",[id,time-15000,time]);
 const latest=(bonus?.segments??[]).reduce((a,b)=>!a||b.to>a.to?b:a,null);
 const groupXpBonusPct=Number.isInteger(latest?.bonusPct)&&latest.bonusPct>0&&latest.bonusPct<=100?latest.bonusPct:0;
 return {apiVersion:1,catalogVersion:CATALOG_VERSION,revision:Number(a?.revision||0),serverNow:time,level,xpTotal:a?.xp||0,mastery:masteryFor(a?.xp||0),masteryRewards:masteryRewards(a?.xp||0),xp:a?.xp||0,nextXp:level===20?null:threshold(level+1),earnedPoints:level,spentPoints:nodes.reduce((s,id)=>s+[1,2,2,2,3][Number(id.at(-1))-1],0),unlockedBranches:unlocked(milestones),nodes,milestones:milestones.filter(m=>!m.startsWith('talent.trial.chosen:')),primaryRole:a?.primary_role||null,showRoleIcon:a?.show_icon??true,daily:{vnDay:vnDay(time),xp:daily?.xp||0,eligibleSeconds:daily?.eligible_seconds||0},respec:{fee:30000,lastAppliedAt:respec?.applied_at||null},rank,groupXpBonusPct,groupXpBonusUntil:groupXpBonusPct?Number(bonus.completed_at)+15000:null};
}
export const TALENT_TABLES=['talent_life_facts','talent_instance_steps','talent_members','talent_instances','talent_group_inventory_reservations','talent_rank_floors','talent_work_slots','talent_outbox','talent_receipts','talent_respecs','talent_activity_intervals','talent_daily','talent_unlocks','talent_nodes','talent_accounts'];
export async function erase(q,id){
 await q.query('DELETE FROM game.talent_instances WHERE owner_id=$1 OR id IN (SELECT instance_id FROM game.talent_members WHERE account_id=$1)',[id]);
 for(const table of TALENT_TABLES.filter(t=>t!=='talent_instances'))await q.query(`DELETE FROM game.${table} WHERE account_id=$1`,[id]);
}

export async function lockRank(q,id,season,discipline,bracket,points,effectHash){
 const ranks=['rookie','skilled','expert'];if(!ranks.includes(bracket))throw Error('bad_payload');await lockAccount(q,id);
 const old=await q.one('SELECT bracket FROM game.talent_rank_floors WHERE account_id=$1 AND season_id=$2 AND discipline=$3 FOR UPDATE',[id,season,discipline]);
 const value=ranks[Math.max(ranks.indexOf(bracket),ranks.indexOf(old?.bracket))];
 await q.query('INSERT INTO game.talent_rank_floors VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(account_id,season_id,discipline) DO UPDATE SET bracket=$4,earned_points_at_entry=$5,effect_hash=$6',[id,season,discipline,value,points,effectHash]);
 if(!old||old.bracket!==value){
  const account=await q.one('UPDATE game.talent_accounts SET revision=revision+1 WHERE account_id=$1 RETURNING revision',[id]);
  const sourceId='rank:'+season+':'+discipline+':'+value;
  await q.query('INSERT INTO game.talent_outbox(account_id,source_id,fact) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[id,sourceId,JSON.stringify({event:{name:'talent:rank_locked',eventId:randomUUID(),accountId:id,sourceId,catalogVersion:'talent-1',revision:account.revision,at:Date.now(),payload:{discipline,bracket:value}}})]);
 }
 return value;
}

// Durable module state plus normalized consent/step indexes. No module RAM truth.
export function instanceStore(now=Date.now){
 const terminal=new Set(['completed','cancelled','expired']);
 async function load(q,id){const r=await q.one('SELECT * FROM game.talent_instances WHERE id=$1 FOR UPDATE',[id]);return r?.config?.moduleState||null;}
 async function claim(q,id,instanceId,roleId='pending'){
  await lockAccount(q,id);const old=await q.one('SELECT instance_id FROM game.talent_members WHERE account_id=$1 AND left_at IS NULL FOR UPDATE',[id]);
  if(old&&old.instance_id!==instanceId)throw Error('active_session');
  if(await q.one("SELECT 1 FROM job_contracts WHERE account_id=$1 AND status='accepted' AND expires_at>now()",[id]))throw Error('active_session');
  // create() may claim before instance save; account lock provides reservation.
  if(await q.one('SELECT 1 FROM game.talent_instances WHERE id=$1',[instanceId]))await q.query('INSERT INTO game.talent_members(instance_id,account_id,role_id,consented_at,joined_at) VALUES($1,$2,$3,$4,$4) ON CONFLICT(instance_id,account_id) DO UPDATE SET left_at=NULL',[instanceId,id,roleId,now()]);
 }
 async function save(q,s){
  const old=await q.one('SELECT state,revision FROM game.talent_instances WHERE id=$1 FOR UPDATE',[s.id]);
  if(old&&(terminal.has(old.state)&&old.state!==s.state||s.revision<old.revision))throw Error('active_session');
  const kind=s.kind||'role',definition=s.definitionId||s.roleId;
  await q.query('INSERT INTO game.talent_instances(id,kind,definition_id,owner_id,state,revision,config,roster_snapshot,catalog_version,lease_until,ended_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(id) DO UPDATE SET state=$5,revision=$6,config=$7,roster_snapshot=$8,lease_until=$10,ended_at=$11',[s.id,kind,definition,s.ownerId,s.state,s.revision,JSON.stringify({moduleState:s}),JSON.stringify(s.roster||null),s.catalogVersion,s.leaseUntil||null,s.endedAt||null]);
  for(const m of [...s.members].sort((a,b)=>a.accountId.localeCompare(b.accountId))){
   if(!terminal.has(s.state)&&!m.leftAt)await claim(q,m.accountId,s.id,m.roleId||s.roleId||'pending');
   await q.query('INSERT INTO game.talent_members(instance_id,account_id,role_id,consented_at,joined_at,left_at) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(instance_id,account_id) DO UPDATE SET role_id=$3,left_at=$6',[s.id,m.accountId,m.roleId||s.roleId||'pending',m.consentedAt||m.joinedAt||s.createdAt,m.joinedAt||s.createdAt,terminal.has(s.state)?now():m.leftAt||null]);
  }
  for(const step of s.steps||[]){if(!step.accountId)continue;await q.query('INSERT INTO game.talent_instance_steps(instance_id,step_id,account_id,source_id,result) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[s.id,step.stepId||step.id,step.accountId,step.sourceId||step.id,JSON.stringify(step)]);}
 }
 const release=(q,id,instanceId)=>q.query('UPDATE game.talent_members SET left_at=$3 WHERE account_id=$1 AND instance_id=$2',[id,instanceId,now()]);
 const forAccount=async(q,id)=>(await q.query('SELECT i.config FROM game.talent_instances i JOIN game.talent_members m ON m.instance_id=i.id WHERE m.account_id=$1',[id])).rows.map(r=>r.config.moduleState);
 return {load,lock:load,save,insert:save,claim,release,forAccount,erase,
  activeFor:async(q,id)=>!!await q.one('SELECT 1 FROM game.talent_members WHERE account_id=$1 AND left_at IS NULL',[id]),
  live:async q=>(await q.query("SELECT id FROM game.talent_instances WHERE state NOT IN ('completed','cancelled','expired')")).rows};
}
