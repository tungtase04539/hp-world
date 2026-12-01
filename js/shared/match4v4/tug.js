import {M4_IN as I,M4_EV as E,M4_PHASE as P} from './consts.js';
import {seeded} from './rng.js';
import {createNpc} from './npc.js';
import {lo32,packTug} from './wire.js';
export const TUG = Object.freeze({line:2,near:1,bestOf:3,roundMs:75000,restMs:10000,periods:Object.freeze([1200,900,700]),
  perfectMs:80,okayMs:180,okayForce:.6,unity:1.5,step:.08,drains:Object.freeze([1,3,6]),
  braceRecovery:8,braceMax:3,braceReduction:1/8,holdReduction:7/40,exhaustedForce:.5,recoverAt:30,
  paceNoticeMs:2000,paceGapMs:3000,closeMs:580}); // 180 ms judgement window + 400 ms transit allowance (R4)
export function judgeTap(dtMs) { const d=Math.abs(dtMs);return d<=TUG.perfectMs?1:d<=TUG.okayMs?TUG.okayForce:0; }
export function beatTime(team,k) {
  let seg=team.segments[0];for(const s of team.segments){if(s.fromBeat>k)break;seg=s;}
  return seg.t0+(k-seg.fromBeat)*seg.period;
}
export function createTug({seed=1,seats=Array(8).fill(null),slot=0,startAt=0,rules={}}={}) {
  const cfg={...TUG,...rules},random=seeded(seed),events=[],score=[0,0];
  let round=0,marker=0,phase=P.LIVE,roundAt=startAt,endAt=0,restAt=0,finished=null,clock=startAt;
  let teams,players;
  const human=seats.map(Boolean),npc=Array.from({length:8},(_,i)=>createNpc(seed,i));
  const emit=(to,event,...args)=>events.push({to,vals:[event,...args].map(n=>n|0)});
  function begin(at){
    round++;roundAt=at;endAt=at+cfg.roundMs;marker=0;phase=P.LIVE;
    players=Array.from({length:8},()=>({stamina:100,tired:false,brace:[],streak:0,taps:new Map(),judgement:0,perfect:0,tapped:0,beats:0}));
    teams=[0,1].map(team=>{
      const hs=human.map((h,i)=>h&&Math.floor(i/4)===team?i:-1).filter(i=>i>=0);
      const caller=hs.length?hs[(round-1)%hs.length]:team*4;
      emit('team'+team,E.CALLER,caller);
      return {segments:[{fromBeat:0,t0:at+1000,period:cfg.periods[1],pace:1}],pace:1,next:null,nextBeat:0,npcBeat:0,lastPace:-Infinity,caller,unity:false};
    });
    emit('all',E.ROUND_START,round,lo32(endAt));
  }
  function requestPace(team,pace,now){
    const t=teams[team];
    if(t.next&&now>=t.next.at){t.pace=t.next.pace;t.next=null;}
    if(pace<0||pace>2||pace===t.pace||t.next||now-t.lastPace<cfg.paceGapMs)return false;
    let k=t.nextBeat;while(beatTime(t,k)<now+cfg.paceNoticeMs)k++;
    const at=beatTime(t,k);t.next={pace,at,beat:k};t.lastPace=now;
    t.segments.push({fromBeat:k,t0:at,period:cfg.periods[pace],pace});
    emit('all',E.PACE_NOTICE,team,pace,lo32(at));return true;
  }
  const braceAt=(p,t)=>{let held=false;for(const b of p.brace)if(b.t<=t)held=b.down;return held;};
  function close(team,k,t){
    const tm=teams[team],base=team*4,values=[],braces=[];
    let segment=tm.segments[0];for(const s of tm.segments)if(s.fromBeat<=k)segment=s;
    for(let i=base;i<base+4;i++){
      const p=players[i],tap=p.taps.get(k);p.beats++;
      const held=braceAt(p,t);
      if(!held)p.streak=0;
      const brace=held&&p.streak<cfg.braceMax;
      if(held){p.streak++;if(p.streak===cfg.braceMax+1)emit(i,E.BRACE_MAX);}
      braces.push(brace);
      p.judgement=0;
      if(brace){p.stamina=Math.min(100,p.stamina+cfg.braceRecovery);if(p.stamina>=cfg.recoverAt)p.tired=false;values.push(0);}
      else if(held)values.push(0); // release is required to reset the streak (R17)
      else {
        const j=tap?.j||0;p.judgement=j===1?2:j>0?1:0;p.tapped+=tap?1:0;if(j===1)p.perfect++;
        values.push(j*(p.tired?cfg.exhaustedForce:1));
        // Drain on every attempted pull, including a miss, so idle does not bank stamina.
        p.stamina=Math.max(0,p.stamina-cfg.drains[segment.pace]);
        if(p.stamina===0&&!p.tired){p.tired=true;emit(i,E.TIRED);}
      }
      p.taps.delete(k);
    }
    tm.unity=Array.from({length:4},(_,j)=>players[base+j].judgement===2&&!braces[j]).every(Boolean);
    if(tm.unity)emit('all',E.UNITY,team,k);
    // Opponent BRACE is sampled at THIS team's beat time, independent schedules.
    const other=1-team,hold=other===0?marker>=cfg.line-cfg.near:marker<=-cfg.line+cfg.near;
    const pending=beatTime(teams[other],teams[other].nextBeat)===t;
    let n=0;for(let i=other*4;i<other*4+4;i++)if(braceAt(players[i],t)&&(pending?players[i].streak<cfg.braceMax:players[i].streak<=cfg.braceMax))n++;
    const impulse=values.reduce((a,b)=>a+b,0)*(tm.unity?cfg.unity:1)*(1-n*(hold?cfg.holdReduction:cfg.braceReduction));
    marker+=(team===0?-1:1)*impulse*cfg.step;
    if(hold&&n)emit('team'+other,E.HOLD,n);
    if(Math.abs(marker)>=cfg.line-cfg.near)emit('team'+(marker<0?0:1),E.NEAR,Math.round((cfg.line-Math.abs(marker))*1000));
  }
  function win(winner,at){
    score[winner]++;emit('all',E.ROUND_WIN,winner,score[0],score[1]);
    if(score[winner]>=2){phase=P.RESULT;finished={winner,score:[...score],perSeat:players.map(p=>({perfect:p.perfect,tapped:p.tapped,beats:p.beats,stamina:p.stamina}))};}
    else{phase=P.PAUSED;restAt=at+cfg.restMs;emit('all',E.REST,lo32(restAt));}
  }
  function refreshCaller(team){
    const t=teams[team];if(human[t.caller])return;
    const next=human.findIndex((h,i)=>h&&Math.floor(i/4)===team);
    if(next>=0){t.caller=next;emit('team'+team,E.CALLER,next);}
  }
  begin(startAt);
  const api={id:1,modeId:1,
    input(seat,kind,a,b,tJudge,meta={}){
      if(!human[seat]||phase!==P.LIVE||tJudge<roundAt)return {accepted:false};
      const p=players[seat],team=Math.floor(seat/4),tm=teams[team];
      if(kind===I.TAP){
        const k=a|0;if(k<tm.nextBeat||k>tm.nextBeat+2||p.taps.has(k))return {accepted:false,late:k<tm.nextBeat};
        const dt=tJudge-beatTime(tm,k);if(Math.abs(dt)>400)return {accepted:false};
        const j=judgeTap(dt);p.taps.set(k,{j,dt});emit(seat,E.JUDGE,k,j===1?2:j>0?1:0,Math.round(dt));
        return {accepted:true,dt,perfect:j===1};
      }
      if(kind===I.BRACE){p.brace.push({t:tJudge,down:a===1});p.brace.sort((a,b)=>a.t-b.t);return {accepted:true};}
      if(kind===I.PACE&&tm.caller===seat)return {accepted:requestPace(team,a,tJudge)};
      return {accepted:false};
    },
    tick(now){
      clock=now;if(finished)return;
      if(phase===P.PAUSED){if(now>=restAt)begin(restAt);else return;}
      for(let team=0;team<2;team++){
        const tm=teams[team];
        if(tm.next&&now>=tm.next.at){tm.pace=tm.next.pace;tm.next=null;}
        if(!human[tm.caller]){
          const avg=players.slice(team*4,team*4+4).reduce((a,p)=>a+p.stamina,0)/4;
          const nearWin=team===0?marker<=-cfg.line+.8:marker>=cfg.line-.8;
          requestPace(team,avg<25?0:nearWin&&avg>50?2:1,now);
        }
        while(beatTime(tm,tm.npcBeat)<=Math.min(now,endAt)){
          const k=tm.npcBeat++,t=beatTime(tm,k);
          for(let i=team*4;i<team*4+4;i++)if(!human[i]){
            const p=players[i],v=npc[i].beat(p.stamina,p.streak);p.brace.push({t,down:v.brace});
            if(v.dt!==null)p.taps.set(k,{j:judgeTap(v.dt),dt:v.dt});
          }
        }
      }
      // Equal-time team impulses are simultaneous: never award red solely
      // because its array index is first in the loop.
      while(phase===P.LIVE){
        const ts=teams.map(t=>beatTime(t,t.nextBeat)),t=Math.min(...ts);
        if(t>endAt||t+cfg.closeMs>now)break;
        for(let team=0;team<2;team++)if(ts[team]===t){const tm=teams[team];
          close(team,tm.nextBeat++,t);
        }
        if(Math.abs(marker)>=cfg.line)win(marker<0?0:1,t+cfg.closeMs);
      }
      if(phase===P.LIVE&&now>=endAt+cfg.closeMs){
        let winner=marker<0?0:marker>0?1:-1;
        if(winner<0){const perfect=[0,1].map(t=>players.slice(t*4,t*4+4).reduce((a,p)=>a+p.perfect,0));winner=perfect[0]===perfect[1]?(random()<.5?0:1):perfect[0]>perfect[1]?0:1;}
        win(winner,endAt+cfg.closeMs);
      }
    },
    snapshot(){
      let stamina=0,judg=0,braceBits=0;
      players.forEach((p,i)=>{stamina|=Math.round(p.stamina*15/100)<<i*4;judg|=p.judgement<<i*2;if(braceAt(p,clock))braceBits|=1<<i;});
      const seg=t=>{let s=t.segments[0];for(const x of t.segments)if(x.t0<=clock)s=x;return s;};
      const r=seg(teams[0]),b=seg(teams[1]);
      return packTug({round,roundsR:score[0],roundsB:score[1],markerMm:Math.round(marker*1000),roundEndLo32:lo32(endAt),
        paceR:teams[0].pace,paceB:teams[1].pace,nextPaceR:teams[0].next?.pace??-1,nextPaceB:teams[1].next?.pace??-1,
        nextAtR:lo32(teams[0].next?.at||0),nextAtB:lo32(teams[1].next?.at||0),segT0R:lo32(r.t0),segT0B:lo32(b.t0),segBeatR:r.fromBeat,segBeatB:b.fromBeat,
        staminaPacked:stamina,judgPacked:judg|braceBits<<16|(teams[0].unity?1<<24:0)|(teams[1].unity?1<<25:0),callerSeatR:teams[0].caller,callerSeatB:teams[1].caller});
    },
    drainEvents(){return events.splice(0);},phase:()=>phase,result:()=>finished,
    toNpc(seat){human[seat]=false;refreshCaller(Math.floor(seat/4));emit('all',E.MATE_LOST,seat);},
    toHuman(seat){human[seat]=true;refreshCaller(Math.floor(seat/4));emit('all',E.MATE_BACK,seat);},
    // Pure diagnostic surface used by deterministic replay/balance tests.
    inspect:()=>({round,marker,teams,players,score,phase,endAt,roundAt})
  };return api;
}
