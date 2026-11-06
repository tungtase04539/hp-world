import {fail} from './core.js';
import {lockAccount} from './store.js';
import {v2ChapterMilestone} from '../../../../js/shared/talent/core.js';
// This capability is private to server code. No HTTP/WS method accepts a fact.
export function createTalentBridge({db,talents,now=Date.now,payWork,publish,v2,afterAppend}={}){
 const chapters=v2?.enabled===true?new Map((v2.claims||[]).map(row=>[row.lastQuestId,Number(/^ch([0-6])(?:_|$)/.exec(row.chapter)?.[1])])):null;
 async function chapterDone(q,id,n,sourceId){
  const milestone=v2ChapterMilestone(n);
  if(!chapters||!milestone||typeof sourceId!=='string'||!sourceId.length||sourceId.length>160)fail('bad_payload');
  await lockAccount(q,id);
  const inserted=await q.one('INSERT INTO game.talent_unlocks VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING milestone_id',[id,milestone,sourceId,now()]);
  if(inserted)await q.query('UPDATE game.talent_accounts SET revision=revision+1 WHERE account_id=$1',[id]);
  return {chapter:n,changed:!!inserted};
 }
 async function append(q,fact){if(q===db||q===db?.background)fail('bad_payload');await q.query('INSERT INTO game.talent_outbox(account_id,source_id,fact) VALUES($1,$2,$3) ON CONFLICT(account_id,source_id) DO NOTHING',[fact.accountId,fact.sourceId,JSON.stringify(fact)]);const result=await talents.observe(q,fact);await q.query("UPDATE game.talent_outbox SET status='done' WHERE account_id=$1 AND source_id=$2",[fact.accountId,fact.sourceId]);if(afterAppend)await afterAppend(q,fact,result);return result;}
 async function replay(limit=50){
  const rows=(await db.query("SELECT id,account_id FROM game.talent_outbox WHERE status='pending' AND next_at<=$1 ORDER BY next_at LIMIT $2",[now(),Math.max(1,Math.min(100,limit))])).rows;
  for(const r of rows){try{
   const event=await db.tx(async q=>{await lockAccount(q,r.account_id);const row=await q.one("SELECT * FROM game.talent_outbox WHERE id=$1 AND status='pending' FOR UPDATE",[r.id]);if(!row)return;
    if(row.fact.event)return row.fact.event;
    await talents.observe(q,row.fact);await q.query("UPDATE game.talent_outbox SET status='done',attempts=attempts+1 WHERE id=$1",[r.id]);});
   if(event){if(!publish)fail('service_unavailable');await publish(event);await db.query("UPDATE game.talent_outbox SET status='done',attempts=attempts+1 WHERE id=$1",[r.id]);}
  }catch{await db.query('UPDATE game.talent_outbox SET attempts=attempts+1,next_at=$2 WHERE id=$1',[r.id,now()+30000]);}}
  return rows.length;
 }

 async function reserve(q,id,instanceId,fromMs,toMs){
  if(!Number.isSafeInteger(fromMs)||!Number.isSafeInteger(toMs)||toMs<=fromMs||typeof instanceId!=='string')fail('bad_payload');await lockAccount(q,id);
  const old=await q.one('SELECT * FROM game.talent_work_slots WHERE account_id=$1 FOR UPDATE',[id]);
  if(old&&!old.settled_source&&old.to_ms>fromMs&&old.instance_id!==instanceId)fail('active_session');
  if(!instanceId.startsWith('jobs3:')&&await q.one("SELECT 1 FROM job_contracts WHERE account_id=$1 AND status='accepted' AND expires_at>now()",[id]))fail('active_session');
  if(v2?.enabled===true&&await q.one("SELECT 1 FROM v2_jobs4_task WHERE account_id=$1 AND status='accepted' AND expires_at>$2",[id,new Date(now())]))fail('active_session');
  if(old?.instance_id===instanceId&&!old.settled_source)return {slotId:old.slot_id};
  const row=await q.one('INSERT INTO game.talent_work_slots(account_id,instance_id,from_ms,to_ms) VALUES($1,$2,$3,$4) ON CONFLICT(account_id) DO UPDATE SET slot_id=gen_random_uuid(),instance_id=$2,from_ms=$3,to_ms=$4,settled_source=NULL RETURNING slot_id',[id,instanceId,fromMs,toMs]);return {slotId:row.slot_id};
 }
 async function settle(q,id,slotId,sourceId){await lockAccount(q,id);const s=await q.one('SELECT * FROM game.talent_work_slots WHERE account_id=$1 AND slot_id=$2 FOR UPDATE',[id,slotId]);if(!s)fail('not_eligible');if(!payWork)fail('service_unavailable');if(now()<s.to_ms)fail('not_eligible');if(s.settled_source&&s.settled_source!==sourceId)fail('req_reused');const result=await payWork(q,id,s,sourceId);await q.query('UPDATE game.talent_work_slots SET settled_source=$2 WHERE account_id=$1',[id,sourceId]);return result;}
 async function release(q,id,slotId,sourceId){
  if(typeof sourceId!=='string'||!sourceId.length||sourceId.length>160)fail('bad_payload');
  await lockAccount(q,id);
  const slot=await q.one('SELECT settled_source FROM game.talent_work_slots WHERE account_id=$1 AND slot_id=$2 FOR UPDATE',[id,slotId]);
  if(!slot)fail('not_eligible');
  if(!slot.settled_source)await q.query('UPDATE game.talent_work_slots SET settled_source=$3 WHERE account_id=$1 AND slot_id=$2',[id,slotId,sourceId]);
  return {released:true};
 }
 async function jobFinished(q,id,offerId){const c=await q.one("SELECT * FROM job_contracts WHERE account_id=$1 AND offer_id=$2 AND status='done'",[id,offerId]);if(!c)fail('not_eligible');const from=new Date(c.accepted_at).getTime(),to=new Date(c.finished_at).getTime();await append(q,{sourceId:'jobs3:'+offerId+':1',accountId:id,category:'work',kind:'contract',fromMs:from,toMs:to,activeSeconds:(to-from)/1000,evidence:{service:'jobs3',entityId:offerId,revision:Number(c.revision)}});await q.query('UPDATE game.talent_work_slots SET settled_source=$2 WHERE account_id=$1 AND instance_id=$3',[id,'jobs3:'+offerId+':1','jobs3:'+offerId]);}
 async function questClaimed(q,id,questId,cycle){if(chapters?.has(questId))return chapterDone(q,id,chapters.get(questId),'quest3:'+questId+':'+cycle);if(!/^story\.[1-6]\.3$/.test(questId))return;const t=now();return append(q,{sourceId:'quest3:'+questId+':'+cycle,accountId:id,category:'story',kind:'claim',fromMs:t,toMs:t,activeSeconds:0,milestone:questId+'.claimed',evidence:{service:'quest3',entityId:questId}});}
 async function fishFinished(q,id,cast,requestId){const t=Math.min(now(),new Date(cast.expires_at).getTime()),from=new Date(cast.cast_at).getTime();return append(q,{sourceId:'life2:'+requestId+':1',accountId:id,category:'leisure',kind:'reel',fromMs:from,toMs:Math.max(from,t),activeSeconds:Math.max(0,t-from)/1000,evidence:{service:'life2',entityId:requestId}});}
 return {append,replay,jobFinished,questClaimed,fishFinished,workSlots:{reserve,settle,release},...(chapters?{chapterDone}:{})};
}
