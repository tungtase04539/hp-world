// Pure lobby reducer. Authoritative presence/policy facts are supplied by the
// host, never client fields. Effects are data; this module has no I/O or clock.
import {M4_IN as I,M4_OUT as O,M4_EV as E,M4_PHASE as P,M4_MODE,M4_CODE as C,M4_RULES as R} from './consts.js';
import {packLobby,seatWord} from './wire.js';
import {canFriendByTea} from '../trust.js';
export function createLobby(channel=1) {
  return {channel,phase:P.WAITING,mode:M4_MODE.TUG,seats:Array(8).fill(null),holds:[],queue:[],host:null,
    roomCode:0,calling:false,lastCall:-Infinity,inviteAt:{},slots:[false,false],countdownAt:0,revision:0};
}
export function compatible(a,b,random=false) {
  if(!a||!b||a.id===b.id)return true;
  if(a.blockedIds?.includes(b.id)||b.blockedIds?.includes(a.id))return false;
  return !random || canFriendByTea(a.ageBand,b.ageBand) || (a.friends?.includes(b.id)&&b.friends?.includes(a.id));
}
export function lobbyVals(s,now,seated=false) {
  return packLobby({phase:s.phase,mode:s.mode,flags:(s.roomCode?1:0)|(s.phase===P.READY&&s.slots.every(Boolean)?2:0)|(s.calling?4:0),
    countdownMsLeft:Math.max(0,s.countdownAt-now),roomCode:seated?s.roomCode:0,queueLen:s.queue.length,
    seats:s.seats.map((p,i)=>seatWord(p?.netId||0,(p?1:0)|(p?.ready?2:0)|(p&&i%4===0?4:0)|(p?.id===s.host?8:0)|
      (s.holds.some(h=>h.seat===i)?16:0)|(p?.newcomer?32:0)|(!p&&s.phase===P.COUNTDOWN?64:0)))});
}
export function lobbyReduce(state,event,now) {
  const s={...state,seats:state.seats.map(p=>p?{...p}:null),holds:state.holds.map(h=>({...h})),queue:state.queue.map(q=>({...q})),inviteAt:{...state.inviteAt},slots:[...state.slots]};
  const effects=[],send=(to,kind,vals)=>effects.push({type:'send',to,kind,vals});
  const refuse=code=>send(event.id,O.EVENT,[E.REFUSED,code]);
  const seated=()=>s.seats.findIndex(p=>p?.id===event.id);
  const remove=id=>{
    const i=s.seats.findIndex(p=>p?.id===id);if(i<0)return;
    s.seats[i]=null; effects.push({type:'move',id,exit:Math.floor(i/4)});
    if(s.host===id){s.host=s.seats.find(Boolean)?.id||null;s.roomCode=0;s.calling=false;s.holds=[];}
  };
  s.holds=s.holds.filter(h=>h.until>now);
  if(event.type==='slots')s.slots=[...event.slots];
  if(event.type==='presence'){
    if(!event.online){remove(event.id);s.queue=s.queue.filter(q=>q.id!==event.id);s.holds=s.holds.filter(h=>h.id!==event.id);}
    else {const i=seated();if(i>=0)s.seats[i]={...s.seats[i],...event.player,id:event.id};}
  }
  if(event.type==='input'){
    const i=seated(),p=i>=0?s.seats[i]:null,a=event.a|0;
    if(p&&event.player)Object.assign(p,event.player,{newcomer:!event.player.plays?.[s.mode]});
    if(event.partyById)for(const q of s.seats)if(q)q.partyId=event.partyById[q.id]||null;
    switch(event.kind){
      case I.SEAT: {
        if(a<0||a>7){refuse(C.INVALID);break;}
        if(i>=0){refuse(C.BUSY);break;}
        if(!event.player?.onFoot){refuse(C.ON_FOOT);break;}
        if(event.player.busy){refuse(C.BUSY);break;}
        if(event.player.distance>R.seatRadius){refuse(C.TOO_FAR);break;}
        if(event.player.playtimeRemaining<R.playtimeMinS){refuse(C.PLAYTIME);break;}
        if(s.seats.some(q=>q&&!compatible(event.player,q))){refuse(C.BLOCKED);break;}
        if(s.roomCode&&event.b!==s.roomCode){refuse(C.ROOM_CODE);break;}
        const hold=s.holds.find(h=>h.seat===a);
        if(hold&&hold.id!==event.id){refuse(C.HOLD);break;}
        if(s.seats[a]){refuse(C.TEAM_FULL);break;}
        s.seats[a]={...event.player,id:event.id,ready:s.phase===P.COUNTDOWN,seatedAt:now,waitingAt:null,warned:false};
        s.holds=s.holds.filter(h=>h.seat!==a);s.queue=s.queue.filter(q=>q.id!==event.id);
        if(!s.host)s.host=event.id;
        effects.push({type:'move',id:event.id,seat:a});break;
      }
      case I.STAND: remove(event.id);break;
      case I.READY:
        if(!p)refuse(C.NOT_SEATED);else if(s.phase!==P.COUNTDOWN)p.ready=a===1;
        break;
      case I.PICK_MODE:
        if(event.id!==s.host)refuse(C.HOST_ONLY);
        else if(!event.availableModes?.includes(a))refuse(C.UNAVAILABLE);
        else if(s.phase===P.COUNTDOWN)refuse(C.BUSY);
        else{s.mode=a;for(const q of s.seats)if(q){q.ready=false;q.newcomer=!q.plays?.[a];}}
        break;
      case I.CAPTAIN:
        if(!p||a<0||a>7||Math.floor(a/4)!==Math.floor(i/4)||!s.seats[a])refuse(C.INVALID);
        else if(i%4!==0)refuse(C.HOST_ONLY);
        else{const first=Math.floor(i/4)*4;[s.seats[first],s.seats[a]]=[s.seats[a],s.seats[first]];
          effects.push({type:'move',id:s.seats[first].id,seat:first},{type:'move',id:s.seats[a].id,seat:a});}break;
      case I.ROOM:
        if(event.id!==s.host)refuse(C.HOST_ONLY);
        else if(a===1){const code=event.roomCode|0;if(code<1000||code>9999)refuse(C.INVALID);else s.roomCode=code;}
        else if(a===0)s.roomCode=0;break;
      case I.INVITE: {
        if(!p){refuse(C.NOT_SEATED);break;}
        if(now-(s.inviteAt[event.id]??-Infinity)<R.inviteRateMs){refuse(C.RATE);break;}
        if(!event.target||!p.friends?.includes(event.target.id)||!event.target.friends?.includes(p.id)){refuse(C.NOT_FRIEND);break;}
        if(event.target.channel!==s.channel||!event.target.online){refuse(C.OFFLINE);break;}
        if(s.seats.some(q=>q&&!compatible(event.target,q))){refuse(C.BLOCKED);break;}
        const seat=s.seats.findIndex((q,j)=>!q&&Math.floor(j/4)===Math.floor(i/4)&&!s.holds.some(h=>h.seat===j));
        if(seat<0||s.holds.length>=R.holdsMax||s.holds.some(h=>h.id===event.target.id)){refuse(C.TEAM_FULL);break;}
        s.inviteAt[event.id]=now;s.holds.push({seat,id:event.target.id,until:now+R.inviteMs});
        effects.push({type:'hold',id:event.target.id,seat,until:now+R.inviteMs});
        send(event.target.id,O.INVITE,[p.netId,seat,R.inviteMs/1000]);break;
      }
      case I.CALL: {
        if(!p){refuse(C.NOT_SEATED);break;}
        if(!a){s.calling=false;break;}
        const team=s.seats.filter((q,j)=>q&&Math.floor(j/4)===Math.floor(i/4));
        if(team.length<2||!p.partyId||team.some(q=>q.partyId!==p.partyId)){refuse(C.NOT_PARTY);break;}
        if(now-s.lastCall<R.callMs){refuse(C.RATE);break;}
        s.calling=true;s.lastCall=now;effects.push({type:'call',team:Math.floor(i/4),humans:team.length,players:s.seats.filter(Boolean)});break;
      }
      case I.QUEUE:
        if(!a)s.queue=s.queue.filter(q=>q.id!==event.id);
        else if(i>=0||!s.seats.every(Boolean))refuse(C.BUSY);
        else if(!event.player?.onFoot)refuse(C.ON_FOOT);
        else if(event.player.busy)refuse(C.BUSY);
        else if(event.player.playtimeRemaining<R.playtimeMinS)refuse(C.PLAYTIME);
        else if(s.queue.some(q=>q.id===event.id))break;
        else if(s.queue.length>=R.queueMax)refuse(C.QUEUE_FULL);
        else if(s.seats.some(q=>!compatible(event.player,q)))refuse(C.BLOCKED);
        else if(s.seats.some(q=>!compatible(event.player,q,true)))refuse(C.AGE);
        else s.queue.push({...event.player,id:event.id});
        break;
      default:break;
    }
  }
  // R12: one unready player cannot hold a partially filled lobby indefinitely.
  if(s.phase!==P.COUNTDOWN){
    const humans=s.seats.filter(Boolean);
    for(const p of humans){
      const waiting=!p.ready&&humans.length>1&&humans.every(q=>q===p||q.ready);
      if(!waiting){p.waitingAt=null;p.warned=false;continue;}
      p.waitingAt??=now;
      if(now-p.waitingAt>=R.afkStandMs)remove(p.id);
      else if(now-p.waitingAt>=R.afkWarnMs&&!p.warned){p.warned=true;send(p.id,O.EVENT,[E.AFK_WARNING,15]);}
    }
  }
  while(s.queue.length){
    const seat=s.seats.findIndex((p,i)=>!p&&!s.holds.some(h=>h.seat===i));if(seat<0)break;
    const q=s.queue.shift();
    if(s.seats.some(p=>p&&!compatible(q,p,true)))continue;
    s.holds.push({seat,id:q.id,until:now+R.queueHoldMs});send(q.id,O.QUEUE_TURN,[seat,R.queueHoldMs/1000]);
  }
  const humans=s.seats.filter(Boolean);
  if(!humans.length){s.phase=P.WAITING;s.countdownAt=0;s.host=null;s.roomCode=0;s.calling=false;}
  else if(s.phase!==P.COUNTDOWN){
    s.phase=humans.every(p=>p.ready)?P.READY:P.WAITING;
    if(s.phase===P.READY&&!s.slots.every(Boolean)){s.phase=P.COUNTDOWN;s.countdownAt=now+(humans.some(p=>p.newcomer)?R.newcomerMs:R.countdownMs);}
  }
  if(s.phase===P.COUNTDOWN&&now>=s.countdownAt){
    const slot=s.slots.indexOf(false);
    if(slot<0){s.phase=P.READY;s.countdownAt=0;}
    else{effects.push({type:'start',channel:s.channel,slot,mode:s.mode,seats:s.seats.map(p=>p?{...p}:null),startAt:now});
      s.slots[slot]=true;s.seats=Array(8).fill(null);s.phase=P.WAITING;s.host=null;s.roomCode=0;s.calling=false;s.countdownAt=0;s.holds=[];}
  }
  // Revision excludes tick time: heartbeat/rate decisions belong to the runtime.
  const before=JSON.stringify({...state,revision:0}),after=JSON.stringify({...s,revision:0});
  if(before!==after)s.revision++;
  return {state:s,effects};
}
