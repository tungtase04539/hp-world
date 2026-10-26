import {randomUUID} from 'node:crypto';
import {HISTORY_SHOTS,historyShot,historyPose} from '../../../js/shared/history7.js';

// Receipt authority is presence only. STATE has no authenticated camera pose.
export function createHistoryAuthority({db,position,canPlay,now=Date.now}){
 const leases=new Map();
 const fail=code=>{throw Object.assign(new Error(code),{code});};
 function valid(id,shot,lease){
  const p=position(id),at=now();
  return p&&p.mode===0&&Number.isFinite(p.at)&&at>=p.at&&at-p.at<=2000&&
   historyPose(shot,p).kind==='aligned'&&(!lease||(p.session===lease.session&&p.epoch===lease.epoch));
 }
 function sample(){
  const at=now();
  for(const [id,l] of leases)if(at-l.at>45000||!valid(id,historyShot(l.id),l))leases.delete(id);
 }
 async function read(id){return {completed:(await db.query('SELECT shot_id FROM history7_receipts WHERE account_id=$1 ORDER BY created_at,shot_id',[id])).rows.map(r=>r.shot_id)};}
 async function command(account,body){
  if(!body||Array.isArray(body)||Object.keys(body).some(k=>!['action','id','lease'].includes(k))||!['begin','finish'].includes(body.action)||!historyShot(body.id)||body.action==='begin'&&body.lease!==undefined||body.action==='finish'&&(typeof body.lease!=='string'||body.lease.length>64))fail('bad_request');
  if(!await canPlay(account))fail('not_eligible');
  const shot=historyShot(body.id),state=await read(account);
  // Lost successful ACK and reconnect replay return the committed receipt.
  if(state.completed.includes(shot.id))return {...state,receipt:shot.id};
  if(HISTORY_SHOTS.slice(0,shot.tier-1).some(s=>!state.completed.includes(s.id)))fail('tier_locked');
  sample();
  if(!valid(account,shot))fail('come_closer');
  if(body.action==='begin'){
   const p=position(account),old=leases.get(account);
   if(old?.id===shot.id)return {lease:old.token,holdMs:shot.holdMs};
   if(leases.size>=20000)fail('service_unavailable');
   const l={id:shot.id,at:now(),token:randomUUID(),session:p.session,epoch:p.epoch};leases.set(account,l);
   return {lease:l.token,holdMs:shot.holdMs};
  }
  const l=leases.get(account);
  if(!l||l.token!==body.lease||l.id!==shot.id||!valid(account,shot,l))fail('visit_expired');
  if(now()-l.at<shot.holdMs)fail('hold_longer');
  await db.tx(async q=>{
   const a=await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[account]);
   if(!a)fail('not_eligible');
   await q.query('INSERT INTO history7_receipts(account_id,shot_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[account,shot.id]);
   await q.query("INSERT INTO tour_stamps(account_id,stamp_id) VALUES($1,'stamp.opera') ON CONFLICT DO NOTHING",[account]);
  });
  leases.delete(account);return {...await read(account),receipt:shot.id};
 }
 return {read,command,sample,close:()=>leases.clear()};
}
