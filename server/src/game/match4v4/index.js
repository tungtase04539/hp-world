import {readFileSync} from 'node:fs';
import {randomUUID,randomInt} from 'node:crypto';
import {match4v4Config} from './config.js';
import {createHost} from './host.js';
import {createSettlement} from './settle.js';
import {registerHistory} from './http.js';
import {createPartyRoute} from './party.js';
import {createSpectators} from './spectators.js';
import {standPoint,playRectangle} from './placement.js';
import {TokenBucket} from '../ratelimit.js';
import {Writer,encodeEvent,encodeMatchState} from '../../../../js/shared/codec.js';
import {CAPS,EVENT,ACTION,ACTION_RESULT,CHANNEL,KICK_REASON} from '../../../../js/shared/protocol.js';
import {MODE} from '../../../../js/shared/constants.js';
import {landOk,inStandZone} from '../../../../js/shared/move.js';
import {canFriendByTea} from '../../../../js/shared/trust.js';
import {M4_IN as I,M4_OUT as O,M4_EV as E,M4_RULES as R,RATE_M4,RULES_VERSION} from '../../../../js/shared/match4v4/consts.js';
import {FIELD,DUGOUTS,EXIT,toField,toWorld} from '../../../../js/shared/match4v4/field.js';
// exteriorPlan().gate.centre = LT(188,9); no renderer import in the server.
export const GATE = Object.freeze({x:626.483,z:739.711,radius:3,action:ACTION.M4_ENTER,
  arrival:Object.freeze({...toWorld(0,41.5),yaw:FIELD.th+Math.PI})});
const foot=s=>!!s?.entity&&[MODE.WALK,MODE.RUN].includes(s.entity.mode)&&!s.entity.vehicleRef;
export async function register(app,options={}) {
  const cfg=match4v4Config(options.env??process.env);
  if(!cfg.enabled)return; // no worker, hooks, routes, content reads or output when OFF
  const service=createMatchService(app,{...cfg,test:options.test===true});
  app.provide('match4v4',service);registerHistory(app);
}
export function createMatchService(app,{penalty=false,test=false}={}) {
  const social=app.get('social'),sessions=app.get('sessions'),log=app.log.child({mod:'match4v4'}),w=new Writer(1024);
  const quick=JSON.parse(readFileSync(new URL('../../../../content/match4v4/quick.json',import.meta.url),'utf8'));
  const lobbies=new Map(),active=new Map(),profiles=new Map(),buckets=new WeakMap(),devices=new WeakMap(),movedAt=new WeakMap(),pendingDb=new Set(),settled=new Map();
  let seq=0,stopped=false,stopPromise=null,modes=[1],egress=0;
  const inputMetric=app.metrics.counter('m4_inputs_total','4v4 inputs by outcome'),lagMetric=app.metrics.histogram('m4_lag_ms','4v4 observed median lag'),
    lateMetric=app.metrics.counter('m4_late_total','4v4 taps received after beat close'),loopMetric=app.metrics.histogram('m4_worker_loop_ms','4v4 worker tick duration'),
    liveMetric=app.metrics.gauge('m4_live','Live 4v4 matches');
  const nextSeq=()=>seq=seq+1&65535;
  const send=(id,kind,ref,serverMs,vals)=>{
    const s=typeof id==='string'?sessions.get(id):id;
    if(!s?.conn||!(s.caps&CAPS.M4)||s.state!=='active')return;
    const bytes=encodeMatchState(w,kind,ref,nextSeq(),serverMs,vals);egress+=bytes.length;social.send(s,bytes);
  };
  const settlement=()=>createSettlement({db:app.db,economy:app.get('economy'),now:app.nowMs});
  function track(p){pendingDb.add(p);p.finally(()=>pendingDb.delete(p)).catch(()=>{});return p;}
  function metadata(s){
    const p=profiles.get(s.accountId)||{},online=sessions.active||[],friends=app.get('friends');
    const blockedIds=[],friendIds=[];
    for(const other of online){if(other===s)continue;if(social.blocked(s,other))blockedIds.push(other.accountId);
      if(friends.fnoOf(s.accountId,other.accountId)&&friends.fnoOf(other.accountId,s.accountId))friendIds.push(other.accountId);}
    return {id:s.accountId,netId:s.entity.netId,channel:s.entity.channel??s.channel??1,ageBand:s.ageBand,blockedIds,friends:friendIds,
      onFoot:foot(s),busy:!!s.inMatch4v4||!!app.get('benches').seatOf(s),
      playtimeRemaining:s.ageBand==='18+'?Infinity:Math.max(0,(p.playtimeRemaining||0)-(app.nowMs()-(p.playtimeAt||app.nowMs()))/1000),
      plays:{1:p.plays?.tug||0,2:p.plays?.penalty||0},newcomer:!(p.plays?.tug>0),partyId:p.partyId||null,
      device:devices.get(s)||'keys',calibTouch:p.calib_touch_ms??null,calibKey:p.calib_key_ms??null,
      calibMs:(devices.get(s)==='touch'?p.calib_touch_ms:p.calib_key_ms)||0};
  }
  function presence(s,online=true,reason=null){
    if(stopped||!s?.entity)return;
    host.post({type:'presence',id:s.accountId,online,reason,player:metadata(s)});
  }
  const admissionFacts=()=>[...(sessions.active||[])].filter(s=>s.conn&&s.entity&&s.state==='active'&&(s.caps&CAPS.M4))
    .map(s=>({...metadata(s),online:true}));
  async function admit(s){
    buckets.delete(s); // sequence and rate state belongs to this connection
    presence(s,true); // resume restores control immediately; profile I/O follows
    try{
      const [p,party,used]=await Promise.all([
        settlement().profile(s.accountId),app.db.one('SELECT party_id FROM game.party_member WHERE account_id=$1',[s.accountId]),
        app.get('playtime').usedTodayS(s.accountId)]);
      profiles.set(s.accountId,{...p,partyId:party?.party_id,playtimeAt:app.nowMs(),playtimeRemaining:s.ageBand==='18+'?Infinity:Math.max(0,(app.config.safety?.minorDailyS||3600)-used)});
      if(s.conn&&s.state!=='closed')presence(s,true);
    }catch(e){log.warn('match4v4 profile unavailable',{error:e.message});}
  }
  function members(id){
    const session=sessions.get(id),channel=session?.entity?.channel??session?.channel??1;
    for(const m of active.values()){
      if(m.result||m.channel!==channel)continue;
      const i=m.players.indexOf(id);if(i>=0&&sessions.get(id)?.inMatch4v4===m.ref)return {key:`m${m.channel}:${m.ref}:${Math.floor(i/4)}`,mode:m.mode||m.vals[0],team:m.players.slice(Math.floor(i/4)*4,Math.floor(i/4)*4+4).filter(Boolean).map(id=>sessions.get(id)).filter(r=>r?.inMatch4v4===m.ref)};
    }
    if(session?.inMatch4v4)return null; // RESULT/CLOSED cannot fall back to a stale lobby view
    for(const [ch,s]of lobbies){
      if(ch!==channel)continue;
      const i=s.seats.findIndex(p=>p?.id===id);if(i>=0)return {key:`l${ch}:${Math.floor(i/4)}`,mode:s.mode,team:s.seats.slice(Math.floor(i/4)*4,Math.floor(i/4)*4+4).filter(Boolean).map(p=>sessions.get(p.id)).filter(Boolean)};
    }return null;
  }
  const spectators=createSpectators({social,degrade:()=>app.get('sim').level,nextSeq});
  function restoreFlags(m,ref){
    m.players.forEach(id=>{const s=id&&sessions.get(id);if(s?.inMatch4v4===ref){s.inMatch4v4=0;app.has('voice')&&app.get('voice').sweep();}});
  }
  function abortCrash(){
    const now=app.nowMs();
    for(const [ref,m]of active){
      if(!m.result){
        for(const id of m.players)if(id)send(id,O.EVENT,ref,now,[E.ABORTED]);
        const record={id:m.id,ref,channel:m.channel,slot:m.slot,mode:m.vals[0],startedAt:m.startAt,endedAt:now,winner:-1,score:[0,0],aborted:true,
          players:m.players.map((id,seat)=>({seat,accountId:id,team:Math.floor(seat/4),npc:!id,outcome:'aborted',leftEarly:false,flagged:null,net:{}}))};
        track(settlement().settle(record).catch(e=>log.error('match4v4 abort persistence failed',{error:e.message})));
      }
      // The server closes sockets before stop hooks; a correction then has no
      // recipient. Flags still need clearing for limbo/resumable sessions.
      m.players.forEach((id,i)=>{const s=id&&sessions.get(id);if(s?.conn&&s.state==='active'&&s.inMatch4v4===ref)app.get('serverMove').move(s,EXIT[Math.floor(i/4)]);});
      restoreFlags(m,ref);
    }
    active.clear();lobbies.clear();settled.clear();spectators.clear();liveMetric.set(0);
  }
  function batch(b){
    if(stopped)return;
    loopMetric.observe(b.loopMs||0);liveMetric.set(b.stats.live);lateMetric.inc(b.stats.late||0);
    for(const m of b.starts)active.set(m.ref,{...m,id:randomUUID(),result:false});
    for(const f of b.flags){const s=sessions.get(f.id);if(!s)continue;s.inMatch4v4=f.ref;
      if(f.ref&&app.has('voice'))app.get('voice').leave(s); // end calls and revoke SFU/proximity immediately (R19)
    }
    for(const move of b.moves){const s=sessions.get(move.id);if(s)app.get('serverMove').move(s,move);}
    for(const view of b.views){
      lobbies.set(view.channel,view.state);const recipients=new Set();
      for(const p of view.state.seats)if(p){const s=sessions.get(p.id);if(s)recipients.add(s);}
      for(const d of DUGOUTS)social.sessionsNear(d.x,d.z,R.lobbyRadius,s=>recipients.add(s),view.channel);
      for(const s of recipients)send(s,O.LOBBY,0,app.nowMs(),view.state.seats.some(p=>p?.id===s.accountId)?view.seatedVals:view.vals);
    }
    for(const m of b.sends)send(m.to,m.kind,m.matchRef,m.serverMs,m.vals);
    for(const m of b.spectate)egress+=spectators.tick(m);
    for(const r of b.results){const m=active.get(r.ref);if(m)m.result=true;spectators.result(r.ref,app.nowMs(),r.winner,r.score);}
    for(const r of b.settle){const m=active.get(r.ref);if(!m)continue;
      const p=track(settlement().settle({...r,id:m.id}).then(rewards=>{
        for(const a of rewards){send(a.id,O.EVENT,r.ref,app.nowMs(),[E.REWARD,a.reward,a.todayTotal,a.capped?1:0]);if(Number.isFinite(a.todayTotal))lagMetric.observe(r.players.find(p=>p.accountId===a.id)?.net.lagMedian||0);}
        if(!r.aborted)for(const player of r.players)if(player.accountId){
          const previous=profiles.get(player.accountId)||{},mode=r.mode===1?'tug':'penalty';
          profiles.set(player.accountId,{...previous,plays:{...previous.plays,[mode]:(previous.plays?.[mode]||0)+1}});
        }
      }).catch(e=>log.error('match4v4 settle failed',{error:e.message})));
      settled.set(r.ref,p);
    }
    for(const p of b.profiles){
      profiles.set(p.id,{...profiles.get(p.id),[p.device==='touch'?'calib_touch_ms':'calib_key_ms']:p.calibMs});
      track(settlement().calibrate(p).catch(e=>log.error('match4v4 calibration failed',{error:e.message})));
    }
    for(const p of b.praise){const m=active.get(p.ref);if(!m)continue;
      track((settled.get(p.ref)||Promise.resolve()).then(()=>{
        if(social.blocked(p.from,p.to))return null;
        return settlement().praise({id:m.id,from:p.from,to:p.to,kind:p.kind});
      }).then(count=>{if(count!==null)send(p.to,O.PRAISED,p.ref,app.nowMs(),[count]);}).catch(e=>log.error('match4v4 praise failed',{error:e.message})));
    }
    for(const c of b.calls){
      const candidates=[];social.sessionsNear(FIELD.x,FIELD.z,4000,s=>{
        if(!(s.caps&CAPS.M4)||s.inMatch4v4||c.players.some(p=>p.id===s.accountId))return;
        if(c.players.some(p=>social.blocked(s,p.id)||!canFriendByTea(s.ageBand,p.ageBand)&&!(app.get('friends').fnoOf(s.accountId,p.id)&&app.get('friends').fnoOf(p.id,s.accountId))))return;
        candidates.push(s);
      },c.channel);
      candidates.sort((a,b)=>Math.hypot(a.entity.x-FIELD.x,a.entity.z-FIELD.z)-Math.hypot(b.entity.x-FIELD.x,b.entity.z-FIELD.z));
      for(const s of candidates.slice(0,200))send(s,O.CALL,0,app.nowMs(),[c.team,c.humans]);
    }
    for(const ref of b.closed){const m=active.get(ref);if(m)restoreFlags(m,ref);active.delete(ref);settled.delete(ref);spectators.close(ref);}
  }
  const host=createHost({penalty,test,onBatch:batch,onCrash:abortCrash,onReady:ids=>{modes=ids;for(const s of sessions.active||[]){presence(s,true);if(s.caps&CAPS.M4)social.send(s,encodeEvent(w,EVENT.M4_CAPS,[1,RULES_VERSION]));}},log,timers:app.timers});
  // Automatic countdown/queue ticks also need server facts when no client sends.
  app.timers.every(250,'match4v4_admission',()=>{if(!stopped&&host.live())host.post({type:'facts',players:admissionFacts()});});
  const route=createPartyRoute({social,membership:members,quick});social.onChannel(CHANNEL.PARTY,route);
  social.onAdmit(s=>track(admit(s)));
  social.onCaps(s=>{
    if(!(s.caps&CAPS.M4)||!host.live())return;
    social.send(s,encodeEvent(w,EVENT.M4_CAPS,[1,RULES_VERSION]));presence(s,true);
  });
  app.bus.on('conn:close',({conn})=>{
    const s=conn?.data?.session;if(!s||s.conn&&s.conn!==conn)return;
    presence(s,false,conn.data?.m4Playtime?'playtime':null);
  });
  app.bus.on('player:leave',({session:s})=>{presence(s,false);profiles.delete(s.accountId);});
  // Session close/leave events discard the kick reason. Preserve it at the
  // public service boundary before the existing kick path runs (R19).
  const originalKick=sessions.kick;
  sessions.kick=function(id,reason,...args){
    if(reason===KICK_REASON.PLAYTIME){const s=typeof id==='string'?sessions.get(id):id;
      if(s){if(s.conn?.data)s.conn.data.m4Playtime=true;presence(s,false,'playtime');}}
    return originalKick.call(this,id,reason,...args);
  };
  social.onState(s=>{
    const t=app.nowMs();if(!foot(s)||t-(movedAt.get(s)??-Infinity)<1000)return;
    const m=s.inMatch4v4&&active.get(s.inMatch4v4),i=m?.players.indexOf(s.accountId);
    if(m&&i>=0&&!m.result){
      if((s.entity.channel??1)!==m.channel){host.post({type:'input',id:s.accountId,kind:I.LEAVE_MATCH,recv:t,tMs:t>>>0});return;}
      const p=standPoint(m.mode,m.slot,i);
      if(Math.hypot(s.x-p.x,s.z-p.z)>1.5){movedAt.set(s,t);app.get('serverMove').move(s,p);}return;
    }
    const p=toField(s.x,s.z);
    for(const match of active.values())if(!match.result&&match.channel===(s.entity.channel??1)){
      const box=playRectangle(match.mode,match.slot);
      if(p.u>box.u0&&p.u<box.u1&&p.d>box.d0&&p.d<box.d1){
        const edges=[{u:box.u0-.6,d:p.d},{u:box.u1+.6,d:p.d},{u:p.u,d:box.d0-.6},{u:p.u,d:box.d1+.6}].sort((a,b)=>Math.hypot(a.u-p.u,a.d-p.d)-Math.hypot(b.u-p.u,b.d-p.d));
        const target=edges.map(q=>toWorld(q.u,q.d)).find(q=>landOk(q.x,q.z)&&!inStandZone(q.x,q.z));
        if(target){movedAt.set(s,t);app.get('serverMove').move(s,target);}return;
      }
    }
  });
  social.onAction(ACTION.M4_ENTER,(s,m)=>{
    const allowed=!!(s.caps&CAPS.M4)&&foot(s)&&!s.inMatch4v4&&!app.get('benches').seatOf(s)&&Math.hypot(s.x-GATE.x,s.z-GATE.z)<=GATE.radius;
    const ok=allowed&&app.get('serverMove').move(s,GATE.arrival);
    return ok?ACTION_RESULT.OK:ACTION_RESULT.DENIED;
  });
  const service={
    input(s,m,recv){
      if(stopped||!host.live()||s?.state!=='active'||!s.conn||!(s.caps&CAPS.M4))return;
      let b=buckets.get(s);if(!b){b={bucket:new TokenBucket(...RATE_M4),drops:0,lastSeq:null};buckets.set(s,b);}
      if(!b.bucket.take(recv)){
        inputMetric.inc(1,{result:'rate'});if(++b.drops%30===0&&app.has('anticheat'))app.get('anticheat').recordViolation(s,'match4v4_rate',{reason:'sustained 3x input budget'});return;
      }
      if(b.lastSeq!==null){const diff=(m.seq-b.lastSeq)&65535;if(diff===0||diff>=32768){inputMetric.inc(1,{result:'sequence'});return;}}
      b.lastSeq=m.seq;s.lastActiveMs=recv;sessions.recordActivity?.(s,recv);inputMetric.inc(1,{result:'accepted'});
      if(m.kind===I.DEVICE)devices.set(s,m.a===1?'touch':'keys');
      const framework=m.kind<16,p=framework?metadata(s):null,seat=DUGOUTS[Math.floor(m.a/4)]?.seats[m.a%4];
      if(p)p.distance=seat?Math.hypot(s.x-seat.x,s.z-seat.z):Infinity;
      let target=null;
      if(m.kind===I.INVITE){const f=app.get('friends').byFno(s.accountId,m.a),other=f&&social.sessionOf(f.friendId);if(other)target={...metadata(other),online:true};}
      let roomCode=0;if(m.kind===I.ROOM&&m.a===1)roomCode=randomInt(1000,10000);
      const match=active.get(s.inMatch4v4),targetId=match?.players[m.a];
      const event={type:'input',id:s.accountId,...m,recv,player:p,players:framework?admissionFacts():null,target,roomCode,blocked:targetId?social.blocked(s,targetId):false};
      if(m.kind===I.CALL&&m.a===1){
        const ids=lobbies.get(p.channel)?.seats.filter(Boolean).map(q=>q.id)||[];
        track(app.db.query('SELECT account_id,party_id FROM game.party_member WHERE account_id=ANY($1::uuid[])',[ids]).then(({rows})=>{
          if(s.conn&&s.state==='active')host.post({...event,partyById:Object.fromEntries(rows.map(q=>[q.account_id,q.party_id]))});
        }).catch(e=>log.warn('match4v4 party lookup unavailable',{error:e.message})));
      }else host.post(event);
    },live:()=>host.live(),stats:()=>({...host.stats(),matches:active.size,egressBytes:egress,modes:[...modes]}),
    partyCheck:(s,text)=>route.check(s,text),
    gate:()=>GATE,
    ...(test?{testHost:host,testActive:active,testLobbies:lobbies}:{}),
    stop(){
      if(stopPromise)return stopPromise;
      stopped=true;sessions.kick=originalKick;
      return stopPromise=(async()=>{
        try{abortCrash();}
        finally{await host.stop();await Promise.allSettled([...pendingDb]);}
      })();
    }
  };
  app.onStop(()=>service.stop());return service;
}
