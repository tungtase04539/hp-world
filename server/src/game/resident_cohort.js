import {nextStep} from '../../../js/coach/progress.js';
// Explicit opt-in presence only; no position/chat/mic or persistent roster.
export function createResidentCohort({db,progress,social,canPlay=async()=>true,now=Date.now}){
 const pool=new Map(),TTL=120000;
 const eligible=a=>a?.status==='active'&&['16-17','18+'].includes(a.age_band);
 async function account(id){return db.one('SELECT a.id,c.display_name,a.status,a.age_band FROM accounts a LEFT JOIN characters c ON c.account_id=a.id WHERE a.id=$1',[id]);}
 async function stage(id){return nextStep((await progress.read(id)).progress,{online:true})?.chapter??null;}
 return {async find(id){
  const me=await account(id),session=social.sessionOf(id);
  if(!eligible(me)||!session||!await canPlay(id))throw Error('not_eligible');
  const chapter=await stage(id),time=now();
  for(const [key,value] of pool)if(time-value.at>TTL)pool.delete(key);
  if(!pool.has(id)&&pool.size>=1000)throw Error('service_unavailable');
  pool.set(id,{at:time,chapter,band:me.age_band});const members=[];
  const candidates=[...pool].filter(([peer,p])=>peer!==id&&p.chapter===chapter&&p.band===me.age_band).slice(0,32);
  for(const [peer] of candidates){
   if(peer===id)continue;const other=await account(peer),otherSession=social.sessionOf(peer);
   if(!eligible(other)||other.age_band!==me.age_band||!otherSession||social.blocked(session,otherSession)!==false)continue;
   if(await stage(peer)!==chapter||!await canPlay(peer))continue;
   // Recheck after asynchronous reads, including erasure/reconnect/block changes.
   if(social.sessionOf(id)!==session||social.sessionOf(peer)!==otherSession||social.blocked(session,otherSession)!==false)continue;
   members.push({id:peer,displayName:other.display_name});if(members.length===3)break;
  }
  const playable=await canPlay(id);
  if(!playable||social.sessionOf(id)!==session)throw Error('not_eligible');
  return {members,npc:members.length===0,expiresInMs:TTL};
 },leave:id=>pool.delete(id)};
}
