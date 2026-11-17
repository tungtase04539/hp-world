// Worker-owned state. The host feeds serializable messages; tick returns ONE
// batch and performs no socket/DB work. Also used for deterministic replays.
import {createLobby,lobbyReduce,lobbyVals} from '../../../../js/shared/match4v4/engine.js';
import {M4_IN as I,M4_OUT as O,M4_EV as E,M4_PHASE as P,M4_CODE as C,M4_RULES as R,RULES_VERSION} from '../../../../js/shared/match4v4/consts.js';
import {canFriendByTea} from '../../../../js/shared/trust.js';
import {EXIT,DUGOUTS} from '../../../../js/shared/match4v4/field.js';
import {packStart,packResult,lo32} from '../../../../js/shared/match4v4/wire.js';
import {moments,observe,flagged} from '../../../../js/shared/match4v4/autotap.js';
import {createJudge} from './judging.js';
import {standPoint} from './placement.js';
import {PK,unpackPenalty} from '../../../../js/shared/match4v4/penalty.js';
export function createRuntime({modes,seed=7641,refBase=1}={}) {
  const lobbies=new Map(),matches=new Map(),presence=new Map(),pending=[],calibrations=new Map();let nextRef=refBase,serial=seed|0,batch;
  const lobby=ch=>{if(!lobbies.has(ch))lobbies.set(ch,createLobby(ch));return lobbies.get(ch);};
  const send=(to,kind,ref,now,vals)=>batch.sends.push({to,kind,matchRef:ref,serverMs:now,vals:vals.map(n=>n|0)});
  const find=id=>{for(const m of matches.values()){const seat=m.seats.findIndex(p=>p?.id===id);if(seat>=0)return {m,seat};}return null;};
  function point(m,seat){return standPoint(m.mode,m.slot,seat,m.mode===2?unpackPenalty(m.instance.snapshot()):null);}
  function move(id,p){batch.moves.push({id,...p});}
  function start(effect,now){
    const mode=modes.get(effect.mode);if(!mode)return;
    const ref=nextRef++,match={...effect,ref,seed:serial++>>>0,phase:P.LIVE,settled:false,resultAt:0,emptyAt:null,aborted:false,closed:false,lastTick:-Infinity,lastSpec:-Infinity,
      players:effect.seats.map(p=>p?{id:p.id,online:true,leftEarly:false,afk:false,outcome:null,rejoinUntil:0,lastInput:now,roundTaps:0,roundBeats:0,lastRound:1,judged:moments(),judge:createJudge({calibMs:p.calibMs||0,lagMs:p.lagMs||0})}:null)};
    match.instance=mode.create({seed:match.seed,seats:match.seats,slot:match.slot,startAt:now,rules:effect.rules||{}});match.modeDef=mode;
    matches.set(ref,match);
    const vals=packStart({mode:match.mode,slot:match.slot,seed:match.seed,netIds:match.seats.map(p=>p?.netId||0),npcMask:match.seats.reduce((mask,p,i)=>mask|(!p?1<<i:0),0),rulesVersion:RULES_VERSION});
    match.startVals=vals;
    match.seats.forEach((p,i)=>{if(!p)return;batch.flags.push({id:p.id,ref,seat:i,channel:match.channel,slot:match.slot,start:true});move(p.id,point(match,i));send(p.id,O.START,ref,now,vals);});
    batch.starts.push({ref,mode:match.mode,channel:match.channel,slot:match.slot,startAt:now,vals,players:match.seats.map(p=>p?.id||null)});
  }
  function effects(list,ch,now){
    for(const e of list){
      if(e.type==='send')send(e.to,e.kind,0,now,e.vals);
      else if(e.type==='start')start(e,now);
      else if(e.type==='move')move(e.id,e.exit!==undefined?EXIT[e.exit]:DUGOUTS[Math.floor(e.seat/4)].seats[e.seat%4]);
      else if(e.type==='call')batch.calls.push({...e,channel:ch});
    }
  }
  const validBand=p=>['12-13','14-15','16-17','18+'].includes(p?.ageBand);
  function admission(p,others){
    const peers=others.filter(q=>q&&q.id!==p?.id);
    if(peers.some(q=>p?.blockedIds?.includes(q.id)||q.blockedIds?.includes(p?.id)))return C.BLOCKED;
    if(!validBand(p)||peers.some(q=>!validBand(q)||!canFriendByTea(p.ageBand,q.ageBand)&&
      !(p.friends?.includes(q.id)&&q.friends?.includes(p.id))))return C.AGE;
    return 0;
  }
  function facts(players){
    for(const p of players||[])if(p?.id)presence.set(p.id,{...presence.get(p.id),...p});
  }
  function refresh(ch,now){
    const s=lobby(ch),fresh=p=>p?{...p,...presence.get(p.id)}:null;
    s.seats=s.seats.map(fresh);s.queue=s.queue.map(fresh);
    s.queue=s.queue.filter(p=>!admission(p,s.seats));
    s.holds=s.holds.filter(h=>!admission(presence.get(h.id),s.seats));
    if(s.phase===P.COUNTDOWN&&s.seats.some(p=>p&&admission(p,s.seats))){
      s.phase=P.WAITING;s.countdownAt=0;for(const p of s.seats)if(p)p.ready=false;
      s.revision++;
    }
    return s;
  }
  function reduce(ch,event,now,allowStart=false){
    const s=refresh(ch,now),deadline=s.countdownAt;
    // Consume every queued fact/input before a deadline can start a match.
    const defer=!allowStart&&s.phase===P.COUNTDOWN&&now>=deadline;
    const r=lobbyReduce(defer?{...s,countdownAt:now+1}:s,event,now);
    if(defer&&r.state.phase===P.COUNTDOWN&&r.state.countdownAt===now+1)r.state.countdownAt=deadline;
    lobbies.set(ch,r.state);effects(r.effects,ch,now);
  }
  function proxy(m,seat,now,outcome=null){
    const p=m.players[seat];if(!p||p.leftEarly)return;
    if(!p.online&&!outcome)return; // conn:close and delayed player:leave share ONE rejoin window
    p.online=false;p.rejoinUntil=now+R.rejoinMs;
    if(outcome){p.outcome=outcome;p.leftEarly=true;p.rejoinUntil=0;if(outcome==='afk')p.afk=true;}
    m.instance.toNpc(seat);
  }
  function result(m,now,aborted=false){
    if(m.phase===P.RESULT)return;
    m.aborted=aborted;m.phase=P.RESULT;m.resultAt=now;
    const r=aborted?{winner:-1,score:[0,0],perSeat:[]}:m.instance.result();
    m.result=r;
    if(aborted)m.seats.forEach(p=>p&&send(p.id,O.EVENT,m.ref,now,[E.ABORTED]));
    const participants=m.seats.filter(Boolean),counts=[0,1].map(t=>m.seats.filter((p,i)=>p&&Math.floor(i/4)===t).length);
    const eligibleCounts=counts.every(n=>n>=R.minHumans);
    const record={ref:m.ref,channel:m.channel,slot:m.slot,mode:m.mode,startedAt:m.startAt,endedAt:now,winner:r.winner,score:r.score,aborted,
      players:m.seats.map((p,i)=>{
        const stats=m.players[i],isFlagged=stats&&(flagged(stats.judged)||stats.judge.flagged(m.mode===2?.8:.85));
        if(stats)stats.flagged=isFlagged;
        return {seat:i,accountId:p?.id||null,team:Math.floor(i/4),npc:!p,outcome:stats?.outcome||(stats?.leftEarly?'left_early':r.winner===Math.floor(i/4)?'win':'loss'),
          eligible:!!p&&eligibleCounts&&!aborted&&!stats.leftEarly&&!isFlagged&&!stats.afk,leftEarly:!!stats?.leftEarly,flagged:isFlagged?'autotap':null,net:stats?.judge.stats()||{},stats:r.perSeat?.[i]||{}};
      })};
    m.record=record;
    for(let i=0;i<8;i++)if(m.seats[i]){
      send(m.seats[i].id,O.RESULT,m.ref,now,packResult({winner:r.winner,roundsR:r.score[0],roundsB:r.score[1],mySeat:i,won:r.winner===Math.floor(i/4)?1:0,
        reward:-1,todayTotal:0,capped:0,praiseLeft:3,flagged:record.players[i].flagged?1:0,leftEarly:record.players[i].leftEarly?1:0}));
    }
    batch.settle.push(record); // R18: at RESULT entry, never delayed until CLOSED
    batch.results.push({ref:m.ref,winner:r.winner,score:r.score,aborted});
    m.settled=true;
  }
  function input(e,now){
    facts(e.players); // One trusted roster per input, consumed in worker queue order.
    const p=presence.get(e.id);if(!p||!p.online)return;
    if(e.player)Object.assign(p,e.player); // channel/device facts are main-thread authority
    const f=find(e.id),m=f?.m,seat=f?.seat;
    if(e.kind===I.DEVICE){
      p.device=e.a===1?'touch':'keys';
      const stored=p.device==='touch'?p.calibTouch:p.calibKey;p.calibMs=stored||0;
      if(stored===null||stored===undefined)p.needsCalib=true;
      return;
    }
    if(e.kind===I.CALIB){
      const c=calibrations.get(e.id);if(!c||e.a<0||e.a>=10||c.samples.has(e.a)||now>c.t0+10000)return;
      const t=c.judge.press(e.tMs,e.recv),dt=t-(c.t0+e.a*900);
      if(Math.abs(dt)<=300)c.samples.set(e.a,dt);
      if(e.a===9&&c.samples.size>=6){
        p.calibMs=c.judge.calibrate([...c.samples.values()]);p.needsCalib=false;p.lagMs=c.judge.stats().smooth;
        p[p.device==='touch'?'calibTouch':'calibKey']=p.calibMs;
        // The lobby seat is a snapshot of presence. Refresh it before start so
        // THIS match uses calibration and its measured transport seed (R6).
        reduce(p.channel,{type:'presence',id:e.id,online:true,player:p},now);
        batch.profiles.push({id:e.id,device:p.device||'keys',calibMs:p.calibMs});calibrations.delete(e.id);
      }
      return;
    }
    if(e.kind===I.REJOIN){
      if(m&&m.phase!==P.RESULT){const s=m.players[seat];if(!s.leftEarly&&now<=s.rejoinUntil){s.online=true;s.rejoinUntil=0;s.lastInput=now;m.instance.toHuman(seat);move(e.id,point(m,seat));batch.flags.push({id:e.id,ref:m.ref,seat,start:true});send(e.id,O.START,m.ref,m.startAt,m.startVals);}}
      return;
    }
    if(m&&m.phase===P.RESULT){
      if(e.kind===I.PRAISE){
        const target=e.a|0,kind=e.b|0;
        m.praise??=new Map();const given=m.praise.get(e.id)||new Set();
        if(target!==seat&&m.seats[target]&&kind>=1&&kind<=3&&given.size<R.praiseMax&&!given.has(target)&&!e.blocked){
          given.add(target);m.praise.set(e.id,given);batch.praise.push({ref:m.ref,from:e.id,to:m.seats[target].id,kind});}
      }else if(e.kind===I.LEAVE_MATCH){move(e.id,EXIT[Math.floor(seat/4)]);batch.flags.push({id:e.id,ref:0});}
      return;
    }
    if(m){
      if(e.kind===I.LEAVE_MATCH){proxy(m,seat,now,'left_early');move(e.id,EXIT[Math.floor(seat/4)]);batch.flags.push({id:e.id,ref:0});return;}
      const s=m.players[seat];if(!s.online||s.leftEarly||!m.modeDef.inputs.has(e.kind))return;
      const judged=s.judge.press(e.tMs,e.recv),r=m.instance.input(seat,e.kind,e.a,e.b,judged,{recv:e.recv});
      if(r?.accepted)s.lastInput=now;
      if(r?.late)batch.stats.late++;
      if(r?.accepted&&e.kind===I.TAP&&Number.isFinite(r.dt)){observe(s.judged,r.dt,r.perfect);s.judge.observe(r.dt,r.perfect);s.roundTaps++;}
      if(r?.accepted&&e.kind===I.SHOT&&Number.isFinite(r.dt))s.judge.observe(r.dt,r.green);
      return;
    }
    const s=refresh(p.channel,now),target=presence.get(e.target?.id),candidate=e.kind===I.INVITE?target:p;
    if([I.SEAT,I.INVITE,I.QUEUE].includes(e.kind)&&candidate){
      const code=admission(candidate,s.seats);
      if(code){send(e.id,O.EVENT,0,now,[E.REFUSED,code]);return;}
    }
    reduce(p.channel,{...e,type:'input',player:{...p,...e.player},target:target||e.target,availableModes:[...modes.keys()]},now);
  }
  function event(e,now){
    if(e.type==='presence'){
      const prev=presence.get(e.id),oldCh=prev?.channel;
      presence.set(e.id,{...prev,...e.player,id:e.id,online:e.online});
      const p=presence.get(e.id),f=find(e.id);
      if(oldCh&&oldCh!==p.channel)reduce(oldCh,{type:'presence',id:e.id,online:false},now);
      reduce(p.channel||oldCh||1,{type:'presence',id:e.id,online:e.online,player:p},now);
      if(f){const {m,seat}=f,s=m.players[seat];
        if(!e.online)proxy(m,seat,now,e.reason==='playtime'?'playtime':null);
        else if(oldCh&&oldCh!==p.channel)proxy(m,seat,now,'left_early');
        else if(!s.leftEarly&&(!s.rejoinUntil||now<=s.rejoinUntil)){
          if(s.rejoinUntil)send(e.id,O.REJOIN_OFFER,m.ref,now,[m.ref,Math.ceil((s.rejoinUntil-now)/1000),m.slot]);
          s.online=true;s.rejoinUntil=0;s.lastInput=now;m.instance.toHuman(seat);move(e.id,point(m,seat));
          batch.flags.push({id:e.id,ref:m.ref,seat,start:true});send(e.id,O.START,m.ref,m.startAt,m.startVals);
        }else if(s.rejoinUntil&&now>s.rejoinUntil){s.leftEarly=true;s.outcome='left_early';}
      }
    }else if(e.type==='facts')facts(e.players);
    else if(e.type==='input')input(e,now);
    else if(e.type==='abortAll'){for(const m of matches.values())if(m.phase!==P.RESULT)result(m,now,true);}
    else if(e.type==='testStart'&&e.authorized===true)start(e,now);
  }
  function tick(now){
    batch={sends:[],spectate:[],moves:[],flags:[],settle:[],praise:[],profiles:[],calls:[],starts:[],results:[],closed:[],views:[],stats:{late:0,live:0}};
    for(const e of pending.splice(0))event(e,now);
    for(const [ch,s]of lobbies){
      const occupied=[false,false];for(const m of matches.values())if(m.channel===ch)occupied[m.slot]=true;
      reduce(ch,{type:'slots',slots:occupied},now,true);
      const current=lobby(ch);
      const changed=current.revision!==current.sentRevision;
      if(changed&&now-(current.sentAt||0)>=500||now-(current.sentAt||0)>=2000){
        current.sentAt=now;current.sentRevision=current.revision;
        batch.views.push({channel:ch,state:current,vals:lobbyVals(current,now,false),seatedVals:lobbyVals(current,now,true)});
      }
      if(current.phase===P.COUNTDOWN)for(const p of current.seats)if(p?.needsCalib&&!calibrations.has(p.id)){
        const t0=now+1000;calibrations.set(p.id,{t0,samples:new Map(),judge:createJudge({lagMs:p.lagMs||0})});
        send(p.id,O.CALIB_START,0,now,[lo32(t0),900,10]);p.needsCalib=false;
      }
    }
    for(const m of matches.values()){
      if(m.phase===P.RESULT){if(now-m.resultAt>=R.resultMs||m.aborted){
        m.seats.forEach((p,i)=>{if(!p)return;move(p.id,EXIT[Math.floor(i/4)]);batch.flags.push({id:p.id,ref:0});});
        batch.closed.push(m.ref);matches.delete(m.ref);
      }continue;}
      let online=0;
      m.players.forEach((s,i)=>{if(!s)return;
        if(s.rejoinUntil&&now>s.rejoinUntil){s.leftEarly=true;s.outcome='left_early';s.rejoinUntil=0;}
        // Penalty has paused ORDER and long waits between mandatory roles.
        // Its opportunity counters below judge AFK at a revealed turn timeout.
        if(s.online&&!s.leftEarly){online++;if(m.mode!==2&&now-s.lastInput>=R.afkInputMs)proxy(m,i,now,'afk');}
      });
      if(!online){m.emptyAt??=now;if(now-m.emptyAt>=R.emptyAbortMs){result(m,now,true);continue;}}else m.emptyAt=null;
      m.instance.tick(now);m.phase=m.instance.phase();
      if(m.mode===2){
        const state=unpackPenalty(m.instance.snapshot());
        if(state.phase===PK.phase.CHOOSE&&m.placedTurn!==state.turn){
          m.placedTurn=state.turn;
          m.seats.forEach((p,i)=>{if(p&&m.players[i].online&&!m.players[i].leftEarly)move(p.id,point(m,i));});
        }
      }
      const inspection=m.instance.inspect?.();
      if(inspection)for(let i=0;i<8;i++){
        const p=m.players[i],r=inspection.players[i];if(!p)continue;
        if(p.lastRound!==inspection.round){p.lastRound=inspection.round;p.roundTaps=0;p.roundBeats=0;}
        if(!p.afk&&p.online&&[P.PAUSED,P.RESULT].includes(inspection.phase)&&r.beats>0&&r.tapped/r.beats<R.afkTapRatio)proxy(m,i,now,'afk');
      }
      for(const e of m.instance.drainEvents()){
        for(let i=0;i<8;i++)if(m.seats[i]&&(e.to==='all'||e.to===i||e.to==='team'+Math.floor(i/4)))send(m.seats[i].id,O.EVENT,m.ref,now,e.vals);
      }
      if(m.instance.result()){m.phase=P.LIVE;result(m,now);continue;}
      const vals=m.instance.snapshot();
      if(now-m.lastTick>=100){m.lastTick=now;m.seats.forEach((p,i)=>{if(p&&m.players[i].online)send(p.id,O.TICK,m.ref,now,vals);});}
      // Both 200 ms and degraded 500 ms streams divide this cadence. The main
      // thread owns rate/AOI/fanout; sending only every 200 ms rounds 500 to 600.
      if(now-m.lastSpec>=100){m.lastSpec=now;batch.spectate.push({ref:m.ref,channel:m.channel,slot:m.slot,serverMs:now,vals,startVals:m.startVals,startAt:m.startAt});}
      batch.stats.live++;
    }
    for(const [id,c]of calibrations)if(now>c.t0+11000)calibrations.delete(id);
    return batch;
  }
  return {enqueue:e=>pending.push(e),tick,lobbies,matches,presence};
}
