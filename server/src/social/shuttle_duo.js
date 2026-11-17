import {randomInt,randomUUID} from 'node:crypto';
import {ACTION,ACTION_RESULT as RESULT,CAPS,EVENT} from '../../../js/shared/protocol.js';
import {Writer,encodeEvent} from '../../../js/shared/codec.js';
import {teaInviteAllowed} from '../../../js/shared/trust.js';
import {vnDay} from '../../../js/shared/talent/core.js';
import {SHUTTLE_COURT} from '../../../js/shared/shuttle_court.js';
import {netTouch,netFault,netFar,NET_CELLS} from '../../../js/shared/shuttle_net.js';
import {unpackKick,packShot,duoWindows,packEvent,packEvent as eventArgs,DUO_INVITE,DUO_END,duoFlight,acceptKick,medianRtt,netMatchOver,duoRewardEligible} from '../../../js/shared/shuttle_duo.js';
const capable=s=>!!(s?.conn&&s.state==='active'&&s.entity&&(s.caps&CAPS.SHUTTLE2));
const band=s=>({band:s.ageBand??null,level:Number(s.trust?.level)||0});
export const duoTrustAllowed=(a,b)=>teaInviteAllowed(band(a),b.ageBand??null)&&teaInviteAllowed(band(b),a.ageBand??null);
const near=(a,b,r)=>Math.hypot(a.x-b.x,a.z-b.z)<=r;
const courtAngle=SHUTTLE_COURT.yaw*Math.PI/180,courtCos=Math.cos(courtAngle),courtSin=Math.sin(courtAngle);
function receiverPosition(entity,side) {
 const dx=entity.x-SHUTTLE_COURT.x,dz=entity.z-SHUTTLE_COURT.z,sign=side===0?1:-1;
 return {xMm:Math.round(sign*(courtCos*dx-courtSin*dz)*1000),zMm:Math.round(sign*(courtSin*dx+courtCos*dz)*1000)};
}
export function createShuttleDuo({app,social,now=()=>Number(app.nowMs()),seed=()=>randomInt(0,4294967296)}) {
 const matches=new Map(),byAccount=new Map(),invites=new Map(),waiting=new Map(),rates=new Map(),quickAt=new Map(),watchAt=new Map(),lastInvite=new Map();
 let handle=1;
 const nextHandle=()=>{while(invites.has(handle)||matches.has(handle)){handle=handle%2147483646+1;}return handle++;};
 const current=id=>social.sessionOf(id),service=()=>app.has('shuttle')?app.get('shuttle'):null;
 const emit=(s,type,args)=>{if(!capable(s))return;const w=new Writer(80);social.send(s,encodeEvent(w,type,args));};
 const pair=m=>m.accounts.map(current);
 const notify=(s,kind,other,h,mode,seconds=0)=>emit(s,EVENT.SHUTTLE_INVITE,packEvent('invite',[kind,other?.entity?.netId||0,h,mode==='net'?1:0,seconds]));
 async function eligible(s) {if(!capable(s))return false;const a=app.has('quest3Authority')?await app.get('quest3Authority').context(s.accountId):null;return a?.canPlay===true&&!a.dailyLimitReached;}
 async function allowed(a,b) {return capable(a)&&capable(b)&&a.accountId!==b.accountId&&(a.channel||1)===(b.channel||1)&&duoTrustAllowed(a,b)&&social.blocked(a,b)===false&&await eligible(a)&&await eligible(b);}
 const atSpot=(s,mode)=>capable(s)&&[0,1].includes(s.entity.mode??0)&&near(s.entity,mode==='net'?SHUTTLE_COURT:{x:-9,z:102},10);
 function takeRate(s) {const t=now(),a=(rates.get(s.accountId)||[]).filter(v=>v>t-1000);if(a.length>=5)return false;a.push(t);rates.set(s.accountId,a);return true;}
 async function modifiers(s) {const p=app.db.talentHooks?.lifeParameters?await app.db.talentHooks.lifeParameters(app.db,s.accountId,'shuttle',{shuttleWindowMs:240}):{shuttleWindowMs:240};return Math.max(0,Math.min(.25,p.shuttleWindowMs/240-1));}
 function flight(m,from,to,shot={kind:0,grade:3,aim:1}) {
  if(m.ended||m.pendingResult)return;
  const recv=current(m.accounts[to]),rtt=medianRtt(m.rtts[to]),f=duoFlight({seed:m.seed,seq:m.seq,kind:shot.kind,grade:shot.grade,aim:shot.aim,rtt});
  const cell=NET_CELLS[Math.min(5,shot.aim)],landing={xMm:from===to?cell[0]:-cell[0],zMm:cell[1]};
  const far=m.mode==='net'&&!!recv&&netFar(receiverPosition(recv.entity,to),landing,f.Tdisplay);
  const mode=m.mode==='net'?1:0,win=duoWindows({...shot,mode,far,windowPct:m.windowPct[to]});
  m.flight={...f,...win,far,landing,seq:m.seq,sentAt:now(),from,to,deadline:now()+f.T+win.ok+Math.min(200,rtt)+100};m.seq=(m.seq+1)&65535;
  const s=pair(m),word=packShot({...shot,mode,far,windowPct:m.windowPct[to]});
  const args=eventArgs('flight',[m.handle,m.flight.seq,s[from]?.entity?.netId||m.netIds[from],recv?.entity?.netId||m.netIds[to],word,f.Tdisplay,f.T,m.seed|0]);
  for(const session of s)emit(session,EVENT.SHUTTLE_FLIGHT,args);
  // Server-wide per-spectator limiter, shared across nearby matches.
  const origin=s[from]?.entity||m.origin;
  social.sessionsNear(origin.x,origin.z,120,spectator=>{if(m.accounts.includes(spectator.accountId))return;const t=now(),old=(watchAt.get(spectator.accountId)||[]).filter(at=>at>t-1000);if(old.length>=2)return;old.push(t);watchAt.set(spectator.accountId,old);emit(spectator,EVENT.SHUTTLE_FLIGHT,args);},s[from]?.channel||m.channel);
 }
 function broadcastPoint(m,reason=0) {const badge=[100,50,20].find(n=>m.rally>=n)||0,args=eventArgs('point',[m.handle,...m.score,m.rally,m.netIds[m.serve],badge,reason]);for(const s of pair(m))emit(s,EVENT.SHUTTLE_POINT,args);}
 async function start(a,b,mode) {
  if(byAccount.has(a.accountId)||byAccount.has(b.accountId)||!atSpot(a,mode)||!atSpot(b,mode)||!await allowed(a,b))return RESULT.DENIED;
  const windowPct=await Promise.all([modifiers(a),modifiers(b)]);
  // Recheck after asynchronous authority/talent work.
  if(byAccount.has(a.accountId)||byAccount.has(b.accountId)||!capable(a)||!capable(b))return RESULT.ALREADY;
  const m={id:randomUUID(),handle:nextHandle(),accounts:[a.accountId,b.accountId],netIds:[a.entity.netId,b.entity.netId],seed:seed()>>>0,mode,windowPct,score:[0,0],touch:{side:0,player:-1,count:0},rally:0,bestRally:0,acceptedKicks:0,kicks:[0,0],perfect:[0,0],evidence:[false,false],seq:0,rtts:[[],[]],serve:0,startedAt:now(),day:vnDay(now()),origin:{x:a.entity.x,z:a.entity.z},channel:a.channel||1,disconnect:[null,null],busy:false,ended:false};
  matches.set(m.handle,m);for(const s of [a,b]){byAccount.set(s.accountId,m);waiting.delete(s.accountId);}notify(a,DUO_INVITE.ACCEPTED,b,m.handle,mode);notify(b,DUO_INVITE.ACCEPTED,a,m.handle,mode);broadcastPoint(m);flight(m,1,0);return RESULT.OK;
 }
 async function invite(s,msg) {
  if(!takeRate(s))return RESULT.RATE;
  if(![0,1].includes(msg.arg)||!await eligible(s))return RESULT.DENIED;
  const mode=msg.arg===1?'net':'rally';if(byAccount.has(s.accountId))return RESULT.ALREADY;if(!atSpot(s,mode))return RESULT.TOO_FAR;
  if(msg.target===0){
   for(const [id,w]of waiting){const partner=current(id);if(id!==s.accountId&&w.mode===mode&&w.expiresAt>now()&&atSpot(partner,mode)&&near(s.entity,partner.entity,10)&&await allowed(s,partner))return start(partner,s,mode);}
   waiting.set(s.accountId,{mode,expiresAt:now()+60000});notify(s,DUO_INVITE.WAITING,null,0,mode,60);return RESULT.OK;
  }
  const S=app.has('sessions')?app.get('sessions'):null,friends=app.has('friends')?app.get('friends'):null;
  const friend=msg.target>>>31?friends?.byFno(s.accountId,msg.target&0x7fffffff):null;
  const target=msg.target>>>31?friend&&current(friend.friendId):S?.byNetId?.(msg.target);
  if(friends&&target&&(friends.prefsOf(target.accountId).teaInvites===false||(friend&&friends.prefsOf(target.accountId).showOnline===false)))return RESULT.DENIED;
  if(!target||!await allowed(s,target))return RESULT.DENIED;
  if(!atSpot(target,mode)||!near(s.entity,target.entity,20))return RESULT.TOO_FAR;
  if(byAccount.has(target.accountId))return RESULT.ALREADY;
  if(invites.size>=4096||[...invites.values()].some(i=>i.from===s.accountId)||now()-(lastInvite.get(s.accountId)??-Infinity)<2000)return RESULT.RATE;
  const h=nextHandle(),inv={handle:h,from:s.accountId,to:target.accountId,mode,expiresAt:now()+60000};invites.set(h,inv);lastInvite.set(s.accountId,now());notify(target,DUO_INVITE.INVITE,s,h,mode,60);return RESULT.OK;
 }
 async function rewardRally(m) {
  if(m.bestRally<30||m.acceptedKicks<30)return;
  const svc=service();if(!svc)return;
  await app.db.tx(async q=>{for(const id of [...m.accounts].sort()){await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[id]);await svc.payRepeatable(q,id,'shuttle:duo:rally:'+id+':'+m.day,'shuttle_duo',500);}});
 }
 async function persistResult(m,winner,reason) {
  const svc=service(),pay=[0,0];
  await app.db.tx(async q=>{
   for(const id of [...m.accounts].sort())await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[id]);
   if(await q.one('SELECT match_id FROM shuttle_duo_log WHERE match_id=$1',[m.id]))return;
   const enough=duoRewardEligible({points:m.score[0]+m.score[1],elapsedMs:now()-m.startedAt,acceptedKicks:m.acceptedKicks,mode:m.mode});
   if(m.mode==='net'&&enough&&svc){
    for(let i=0;i<2;i++){
     const id=m.accounts[i],other=m.accounts[1-i];
     const counts=await q.one(`SELECT count(*) FILTER(WHERE (a=$1 AND rewarded_a) OR (b=$1 AND rewarded_b))::int AS games,
      count(*) FILTER(WHERE ((a=$1 AND b=$2) OR (a=$2 AND b=$1)) AND ((a=$1 AND rewarded_a) OR (b=$1 AND rewarded_b)))::int AS pair
      FROM shuttle_duo_log WHERE day=$3 AND mode='net' AND (a=$1 OR b=$1)`,[id,other,m.day]);
     if(counts.games<3&&counts.pair<2)pay[i]=await svc.payRepeatable(q,id,'shuttle:duo:net:'+m.id+':'+id,'shuttle_duo',winner===i?600:300);
    }
   }
   await q.query('INSERT INTO shuttle_duo_log(match_id,day,mode,a,b,winner,score,rewarded_a,rewarded_b) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[m.id,m.day,m.mode,...m.accounts,winner===null?null:m.accounts[winner],JSON.stringify({points:m.score,rally:m.bestRally,kicks:m.acceptedKicks,elapsedMs:Math.max(0,now()-m.startedAt),reason}),pay[0]>0,pay[1]>0]);
  });
  m.ended=true;for(let i=0;i<2;i++){emit(current(m.accounts[i]),EVENT.SHUTTLE_END,eventArgs('end',[m.handle,winner===null?0:m.netIds[winner],...m.score,reason,pay[i]]));byAccount.delete(m.accounts[i]);}matches.delete(m.handle);
 }
 async function end(m,winner,reason) {if(m.ended)return;m.pendingResult={winner,reason};if(m.busy)return;m.busy=true;try{await persistResult(m,winner,reason);}finally{m.busy=false;}}
 async function answer(s,msg) {
  if(!takeRate(s))return RESULT.RATE;
  if(msg.arg===3&&msg.target===0){waiting.delete(s.accountId);return RESULT.OK;}
  const m=byAccount.get(s.accountId);
  if(msg.arg===2&&m?.handle===msg.target){await end(m,m.accounts.indexOf(s.accountId)===0?1:0,DUO_END.LEAVE);return RESULT.OK;}
  const inv=invites.get(msg.target);if(!inv||inv.to!==s.accountId||![0,1].includes(msg.arg))return RESULT.INVALID;
  invites.delete(inv.handle);const from=current(inv.from);
  if(now()>=inv.expiresAt){notify(from,DUO_INVITE.EXPIRED,s,inv.handle,inv.mode);return RESULT.INVALID;}
  if(!msg.arg){notify(from,DUO_INVITE.DECLINED,s,inv.handle,inv.mode);return RESULT.OK;}
  if(!await allowed(from,s))return RESULT.DENIED;return start(from,s,inv.mode);
 }
 async function point(m,winner,reason) {
  m.score[winner]++;m.serve=winner;m.rally=0;m.touch={side:winner,player:-1,count:0};broadcastPoint(m,reason);
  if(m.mode==='net'&&netMatchOver(m.score))await end(m,winner,DUO_END.COMPLETE);else flight(m,1-winner,winner);
 }
 async function kick(s,msg) {
  if(!takeRate(s))return RESULT.RATE;const m=byAccount.get(s.accountId);if(!m||m.ended||m.busy||m.pendingResult||m.disconnect.some(t=>t!==null))return RESULT.INVALID;
  const index=m.accounts.indexOf(s.accountId),f=m.flight;let k;try{k=unpackKick(msg);}catch{return RESULT.INVALID;}
  if(!f||f.to!==index||k.seq!==f.seq)return RESULT.INVALID;
  if(m.mode==='net'&&k.kind===5&&f.kind!==4)return RESULT.INVALID;
  const v=acceptKick({...f,arrival:now(),dtLocal:k.dtLocal,declaredGrade:k.grade,rtts:m.rtts[index]});
  if(!v.accepted||v.grade===0){await point(m,1-index,1);return RESULT.INVALID;}
  m.flight=null;m.rtts[index].push(v.sample);m.rtts[index]=m.rtts[index].slice(-5);m.acceptedKicks++;m.kicks[index]++;if(v.grade===3)m.perfect[index]++;
  m.rally++;m.bestRally=Math.max(m.bestRally,m.rally);
  if(m.kicks[index]>=200&&m.perfect[index]/m.kicks[index]>=.98&&!m.evidence[index]){m.evidence[index]=true;try{await (app.has('anticheat')?app.get('anticheat').recordViolation(s,'shuttle_precision',{reason:'perfect_rate',kicks:m.kicks[index]}):null);}catch{/* evidence only */}}
  if(m.mode==='net'){const fault=netFault({aim:k.aim,grade:['miss','ok','good','perfect'][v.grade],kind:k.kind===5?'smash':'inside',lift:k.kind===4});if(fault){await point(m,1-index,fault==='out'?2:3);return RESULT.OK;}}
  if(m.mode==='net'){m.touch=netTouch(m.touch,{side:index,player:0,cross:k.kind!==4});if(m.touch.fault){await point(m,1-index,4);return RESULT.OK;}}
  if(m.mode==='rally'&&m.rally===30){m.busy=true;try{await rewardRally(m);}finally{m.busy=false;}}
  broadcastPoint(m);flight(m,index,m.mode==='net'&&k.kind===4?index:1-index,{kind:k.kind,grade:v.grade,aim:k.aim});return RESULT.OK;
 }
 async function quick(s,msg) {
  if(!takeRate(s))return RESULT.RATE;const m=byAccount.get(s.accountId);if(!m||msg.target!==m.handle||!Number.isInteger(msg.arg)||msg.arg<1||msg.arg>6)return RESULT.INVALID;
  if(now()-(quickAt.get(s.accountId)??-Infinity)<2000)return RESULT.RATE;quickAt.set(s.accountId,now());const other=current(m.accounts.find(id=>id!==s.accountId));emit(other,EVENT.SHUTTLE_QUICK,eventArgs('quick',[m.handle,s.entity.netId,msg.arg]));return RESULT.OK;
 }
 async function tick() {
  const t=now();for(const [h,i]of invites)if(t>=i.expiresAt){invites.delete(h);notify(current(i.from),DUO_INVITE.EXPIRED,current(i.to),h,i.mode);}
  for(const [id,w]of waiting)if(t>=w.expiresAt||!capable(current(id))){waiting.delete(id);notify(current(id),DUO_INVITE.EXPIRED,null,0,w.mode);}
  for(const m of matches.values()){
   if(m.busy)continue;if(m.pendingResult){await end(m,m.pendingResult.winner,m.pendingResult.reason);continue;}
   for(let i=0;i<2;i++){const s=current(m.accounts[i]);if(!capable(s)){if(m.disconnect[i]===null)m.disconnect[i]=t;const other=current(m.accounts[1-i]);notify(other,DUO_INVITE.WAITING_RECONNECT,s||{entity:{netId:m.netIds[i]}},m.handle,m.mode,Math.max(0,Math.ceil((15000-t+m.disconnect[i])/1000)));}else if(m.disconnect[i]!==null){m.disconnect[i]=null;if(!m.disconnect.some(v=>v!==null))flight(m,1-i,i);}}
   const absent=m.disconnect.findIndex(at=>at!==null&&t-at>=15000);if(absent>=0){await end(m,1-absent,DUO_END.DISCONNECT);continue;}
   if(!m.disconnect.some(v=>v!==null)&&m.flight&&t>m.flight.deadline)await point(m,1-m.flight.to,1);
  }
  for(const [id,times]of rates)if(!times.some(v=>v>t-60000))rates.delete(id);
  for(const map of [quickAt,lastInvite])for(const [id,at]of map)if(t-at>60000)map.delete(id);
  for(const [id,times]of watchAt)if(!times.some(v=>v>t-1000))watchAt.delete(id);
 }
 function leave(s) {waiting.delete(s.accountId);const m=byAccount.get(s.accountId);if(m)m.disconnect[m.accounts.indexOf(s.accountId)]=now();}
 return {invite,answer,kick,quick,tick,leave,matches,waiting,invites,byAccount};
}
export function register(app,social) {
 const svc=createShuttleDuo({app,social});app.provide('shuttleDuo',svc);
 for(const [action,name]of [[ACTION.SHUTTLE_INVITE,'invite'],[ACTION.SHUTTLE_ANSWER,'answer'],[ACTION.SHUTTLE_KICK,'kick'],[ACTION.SHUTTLE_QUICK,'quick']])social.onAction(action,(s,m)=>svc[name](s,m));
 social.onLeave(svc.leave);
 app.bus.on('start',()=>app.timers.every(250,'shuttle_duo',()=>svc.tick().catch(e=>app.log.warn('shuttle duo tick',{err:e.message}))));
}
