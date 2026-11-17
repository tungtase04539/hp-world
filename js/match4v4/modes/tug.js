import { TUG } from '../../shared/match4v4/tug.js';
import { fromLo32, unpackTug } from '../../shared/match4v4/wire.js';
import { M4_IN as I, M4_EV as E } from '../../shared/match4v4/consts.js';
// TICK gives the current segment and one announced segment per team. Keep both
// for presses before a future boundary; never accumulate a frame-based clock.
export function beatAt(snapshot,team,now) {
  const suffix=team?'B':'R',base={t0:fromLo32(snapshot['segT0'+suffix],now),from:snapshot['segBeat'+suffix],period:TUG.periods[snapshot['pace'+suffix]]};
  const next=snapshot['nextPace'+suffix],at=fromLo32(snapshot['nextAt'+suffix],now);
  let segment=base;
  if(next>=0&&now>=at)segment={t0:at,from:base.from+Math.round((at-base.t0)/base.period),period:TUG.periods[next]};
  let index=Math.max(0,segment.from+Math.round((now-segment.t0)/segment.period)),time=segment.t0+(index-segment.from)*segment.period;
  if(next>=0&&now<at&&time>=at){index=base.from+Math.round((at-base.t0)/base.period);time=at;}
  return {index:Math.max(0,index),time,period:segment.period,phase:((now-segment.t0)%segment.period+segment.period)%segment.period/segment.period};
}
export function eventServerTime(event,match,perf=globalThis.performance) {
  const now=match.serverNow(),ts=event?.timeStamp;
  if(!Number.isFinite(ts)||!perf)return now;
  const local=ts>1e12?ts-perf.timeOrigin:ts;
  return now+(local-perf.now());
}
export default {
  id:'tug',modeId:1,
  install(env){const placements=new WeakMap();return {participant(start,seat){let rows=placements.get(start);if(!rows){rows=env.field.TUG[start.slot].teams.flat().map(p=>({x:p.x,y:2,z:p.z,yaw:p.yaw,sit:false}));placements.set(start,rows);}return rows[seat];}};},
  create(env,start){
    const seat=start.mySeat,team=seat<0?0:seat>>2,{match}=env;
    let snapshot=null,brace=false,disposed=false,popup=null,popupUntil=0,restUntil=0,lastSound=-1;
    const hud={mode:'tug',round:1,r:0,b:0,stamina:100,brace:false,caller:false,phase:0,remaining:75,popup:null,pace:1,roundEnd:0,unity:false};
    const send=(kind,a,event)=>!disposed&&seat>=0&&match.send(kind,a,0,event);
    function input(action,event,value) {
      if(!snapshot||disposed||seat<0)return false;
      const now=eventServerTime(event,match),beat=beatAt(snapshot,team,now);
      if(action==='tap')return send(I.TAP,beat.index,event);
      if(action==='brace'){brace=!!value;hud.brace=brace;return send(I.BRACE,brace?1:0,event);}
      if(action==='pace'&&hud.caller)return send(I.PACE,value,event);
      return false;
    }
    const api={
      tick(vals,serverMs){snapshot=unpackTug(vals);hud.round=snapshot.round;hud.r=snapshot.roundsR;hud.b=snapshot.roundsB;
        hud.stamina=seat<0?100:((snapshot.staminaPacked>>>(seat*4))&15)*100/15;hud.caller=snapshot[team?'callerSeatB':'callerSeatR']===seat;
        hud.pace=snapshot[team?'paceB':'paceR'];hud.roundEnd=fromLo32(snapshot.roundEndLo32,serverMs);
        hud.unity=!!(snapshot.judgPacked&(1<<(24+team)));},
      event(vals){const [code,a,b,c]=vals,now=match.serverNow();
        if(code===E.JUDGE)popup=['tug.miss','tug.good','tug.perfect'][b]||'tug.miss';
        else if(code===E.UNITY&&a===team)popup='tug.unity';
        else if(code===E.PACE_NOTICE&&a===team)popup=['tug.pace.slow','tug.pace.mid','tug.pace.fast'][b];
        else if(code===E.BRACE_MAX)popup='tug.brace.max';else if(code===E.TIRED)popup='tug.tired';
        else if(code===E.HOLD)popup='tug.hold';else if(code===E.NEAR)popup='tug.near';
        else if(code===E.ROUND_START){popup='tug.round';restUntil=0;}
        else if(code===E.ROUND_WIN)popup=a===team?'tug.round.win':'tug.round.lose';
        else if(code===E.REST){restUntil=fromLo32(a,now);popup='tug.rest';}
        else return;
        popupUntil=now+(code===E.PACE_NOTICE?2000:1600);env.onRound?.(code,a,b,c);},
      key(e){if(e.repeat&&e.type!=='keyup')return false;
        if(e.code==='Space'&&e.type!=='keyup')return input('tap',e);
        if(e.code==='ShiftLeft'||e.code==='ShiftRight')return input('brace',e,e.type!=='keyup');
        if(/^Digit[123]$/.test(e.code)&&e.type!=='keyup')return input('pace',e,+e.code.at(-1)-1);
        return false;},
      input,
      frame(dt,now){if(disposed||!snapshot)return;const beat=beatAt(snapshot,team,now);hud.phase=beat.phase;
        hud.remaining=Math.max(0,Math.ceil(((restUntil||hud.roundEnd)-now)/1000));hud.rest=restUntil>now;
        hud.popup=now<popupUntil?popup:null;
        if(seat>=0&&!hud.rest&&beat.index!==lastSound&&Math.abs(now-beat.time)<50){lastSound=beat.index;env.sound?.();}
        env.pose?.(beat.phase,brace,hud.rest);},
      hud:()=>hud,tutorialSteps:()=>['B-T1','B-T2','B-T3'],dispose(){if(brace&&seat>=0)match.send(I.BRACE,0);disposed=true;snapshot=null;env.pose?.(0,false,false,true);}
    };return api;
  }
};
