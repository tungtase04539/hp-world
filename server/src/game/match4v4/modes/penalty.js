import {PK,autoOrder,validOrder,packOrder,unpackOrder,unpackAim,autoPick,resolveKick,winnerAfter,unpackPenalty} from '../../../../../js/shared/match4v4/penalty.js';
import {seeded} from '../../../../../js/shared/match4v4/rng.js';
import {M4_IN as I,M4_EV as E,M4_PHASE as P} from '../../../../../js/shared/match4v4/consts.js';
import {lo32} from '../../../../../js/shared/match4v4/wire.js';

export function createPenalty({seed=1,seats=Array(PK.seats).fill(null),slot=0,startAt=0}={}) {
  const human=seats.map(Boolean),events=[],score=[0,0],kicks=[0,0],goldUsed=[false,false],orders=[0,1].map(t=>({kick:autoOrder(seats,t),keep:autoOrder(seats,t)}));
  const stats=Array.from({length:PK.seats},()=>({shots:0,keeps:0,goals:0,saves:0,green:0,beats:0,tapped:0}));
  const first=seeded(seed)()<.5?0:1;
  let phase=PK.phase.ORDER,orderLocked=0,turn=-1,team=first,kicker=-1,keeper=-1,at=startAt,end=startAt+PK.orderMs,revealAt=0,
    shot=null,dive=null,gold=false,sudden=false,finished=null,clock=startAt,lastKick=null;
  const guesses=new Map();
  const emit=(to,event,...args)=>events.push({to,vals:[event,...args].map(n=>n|0)});
  const all=(event,...args)=>emit('all',event,...args);
  function begin(now){
    phase=PK.phase.CHOOSE;turn++;team=(first+turn)%2;at=now;end=at+PK.chooseMs;revealAt=0;shot=dive=null;gold=false;guesses.clear();
    kicker=team*PK.teamSize+orders[team].kick[kicks[team]%PK.kicks];
    keeper=(1-team)*PK.teamSize+orders[1-team].keep[kicks[team]%PK.kicks];
    stats[kicker].beats++;stats[keeper].beats++;
    all(PK.event.TURN,turn,team,kicker,keeper,lo32(at),lo32(end),Number(sudden));
  }
  function reveal(now){
    const pick=autoPick(seed,turn,at);
    if(!shot){shot={ax:pick.ax,ay:pick.ay,press:pick.press};emit(kicker,PK.event.AUTO,turn);}
    if(!dive){dive={box:pick.box,press:pick.dive};emit(keeper,PK.event.AUTO,turn);}
    lastKick=resolveKick({seed,turn,...shot,box:dive.box,dive:dive.press,turnStart:at,gold});
    score[team]+=lastKick.points;kicks[team]++;
    stats[kicker].shots++;stats[kicker].goals+=Number(lastKick.points>0);stats[kicker].green+=Number(lastKick.zone===0);
    stats[keeper].keeps++;stats[keeper].saves+=Number(lastKick.outcome===PK.outcome.SAVE);
    phase=PK.phase.REVEAL;revealAt=now;end=now+PK.revealMs;
    // This is the FIRST public path containing either side's chosen values.
    all(PK.event.REVEAL,turn,lastKick.outcome,Math.round(lastKick.p.x*PK.mm),Math.round(lastKick.p.y*PK.mm),
      lastKick.zone,dive.box,lo32(dive.press),lo32(shot.press),Number(gold),lastKick.points,score[0],score[1],lo32(now),
      Math.round(lastKick.flight*PK.mm),shot.ax,shot.ay);
    const early=winnerAfter(score,kicks,goldUsed);
    if(early!==null&&kicks.some(n=>n<PK.kicks))all(PK.event.EARLY,early);
    for(const [seat,box]of guesses)if(box===Math.floor(Math.max(0,Math.min(2,lastKick.p.y/PK.height*3)))*3+Math.floor(Math.max(0,Math.min(2,(lastKick.p.x/PK.width+.5)*3))))emit(seat,PK.event.GUESS,turn);
  }
  function finishOrNext(now){
    const winner=winnerAfter(score,kicks,goldUsed);
    if(winner!==null){
      phase=PK.phase.DONE;finished={winner,score:[...score],perSeat:stats.map(p=>({...p}))};return;
    }
    if(!sudden&&kicks.every(n=>n>=PK.kicks)){sudden=true;all(PK.event.SUDDEN);}
    begin(now);
  }
  function tick(now){
    clock=now;if(finished)return;
    if(phase===PK.phase.ORDER){
      // NPC captains never hold a human team hostage. Human captains still get
      // the complete 20 seconds unless both orders have been submitted.
      for(let t=0;t<2;t++)if(!human[t*4])orderLocked|=1<<t;
      if(now>=end||orderLocked===3)begin(now);else return;
    }
    if(phase===PK.phase.CHOOSE){
      const delay=PK.npcDelayMinMs+seeded((seed^Math.imul(turn+1,PK.seedTurn)^PK.seedNpc)>>>0)()*(PK.npcDelayMaxMs-PK.npcDelayMinMs);
      const pick=autoPick(seed,turn,at,{npc:true});
      if(!human[kicker]&&!shot&&now>=at+delay){shot={ax:pick.ax,ay:pick.ay,press:at+delay};}
      if(!human[keeper]&&!dive&&now>=at+delay*.9){dive={box:pick.box,press:at+delay*.9};}
      if(shot&&dive||now>=end)reveal(Math.min(now,end));
    }else if(phase===PK.phase.REVEAL&&now>=end)finishOrNext(now);
  }
  function input(seat,kind,a,b,tJudge,meta={}){
    if(!Number.isInteger(seat)||seat<0||seat>=PK.seats||!human[seat]||finished)return {accepted:false};
    const recv=meta.recv??tJudge;
    if(!Number.isFinite(tJudge)||!Number.isFinite(recv)||recv<at||recv>=end)return {accepted:false,late:recv>=end};
    if(kind===I.ORDER){
      const t=seat>>2;
      if(phase!==PK.phase.ORDER||seat%4!==0||orderLocked&(1<<t)||!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>PK.orderWordMask||b>PK.orderWordMask)return {accepted:false};
      const kick=unpackOrder(a),keep=unpackOrder(b);if(!validOrder(kick)||!validOrder(keep))return {accepted:false};
      orders[t]={kick,keep};orderLocked|=1<<t;all(PK.event.ORDER,t,a,b,orderLocked);return {accepted:true};
    }
    if(phase!==PK.phase.CHOOSE||b!==turn||tJudge<at||tJudge>=end)return {accepted:false};
    if(kind===I.GOLD){
      if(seat!==kicker||shot||goldUsed[team]||sudden)return {accepted:false};
      gold=goldUsed[team]=true;all(PK.event.GOLD,team,turn);return {accepted:true};
    }
    if(kind===I.SHOT){
      const aim=unpackAim(a);if(seat!==kicker||shot||!aim)return {accepted:false};
      shot={...aim,press:tJudge};stats[seat].tapped++;
      // Resolve only after both locks, including NPC choices; no private echo.
      const sample=resolveKick({seed,turn,...shot,box:0,dive:at,turnStart:at,gold});
      const accepted={accepted:true,green:sample.zone===0,dt:Math.abs((tJudge-at-PK.needleDelayMs)%PK.needleMs-PK.needleMs*.25)};
      if(dive)reveal(Math.max(clock,recv));return accepted;
    }
    if(kind===I.DIVE){
      if(seat!==keeper||dive||!Number.isInteger(a)||a<0||a>=PK.boxes)return {accepted:false};
      dive={box:a,press:tJudge};stats[seat].tapped++;if(shot)reveal(Math.max(clock,recv));return {accepted:true};
    }
    if(kind===I.GUESS&&seat!==kicker&&seat!==keeper&&Number.isInteger(a)&&a>=0&&a<PK.boxes&&!guesses.has(seat)){guesses.set(seat,a);return {accepted:true};}
    return {accepted:false};
  }
  all(PK.event.ORDER,-1,lo32(end));
  const snapshot=()=>[phase,turn,first,team,kicker,keeper,...kicks,...score,goldUsed.reduce((m,v,i)=>m|(Number(v)<<i),0),Number(gold),
    Number(!!shot)|(Number(!!dive)<<1),lo32(end),lo32(at+PK.needleDelayMs),lo32(at+PK.ringDelayMs),Number(sudden),orderLocked,lo32(at),lo32(revealAt),
    packOrder(orders[0].kick),packOrder(orders[0].keep),packOrder(orders[1].kick),packOrder(orders[1].keep)].map(n=>n|0);
  return {input,tick,snapshot,drainEvents:()=>events.splice(0),phase:()=>finished?P.RESULT:phase===PK.phase.ORDER?P.PAUSED:P.LIVE,
    result:()=>finished,toNpc(seat){if(human[seat]){human[seat]=false;all(E.MATE_LOST,seat);}},
    toHuman(seat){if(!human[seat]){human[seat]=true;all(E.MATE_BACK,seat);}},
    inspect:()=>({round:1,phase:phase===PK.phase.REVEAL?P.PAUSED:P.LIVE,players:stats.map(p=>({...p})),public:unpackPenalty(snapshot()),slot})};
}
export default {id:'penalty',modeId:2,inputs:new Set([I.ORDER,I.SHOT,I.DIVE,I.GOLD,I.GUESS]),create:createPenalty};
