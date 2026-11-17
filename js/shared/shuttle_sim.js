import {SHUTTLE_LEVELS,FREE_SOLO,THIGH_BEAT2} from './shuttle_levels.js';
import {judge,judgeWindows,shuttleHash,landingDeviation} from './shuttle_judge.js';
import {starBits,starsOf,freePoints,resultAnalysis} from './shuttle_score.js';
// This module intentionally never imports shuttle_flight: exp/trig are rendering only.
export const MAX_SIM_MS=1800000,MAX_INPUTS=600,MAX_INCOMING=2000,TOSS_DELAY=450;
const modes=new Map();
export function registerSimMode(mode,factory) {if(typeof mode!=='string'||typeof factory!=='function')throw Error('bad_mode');modes.set(mode,factory);return ()=>{if(modes.get(mode)===factory)modes.delete(mode);};}
export function validateInputs(inputs) {
 if(!Array.isArray(inputs)||inputs.length>MAX_INPUTS)throw Error('bad_inputs');let last=-1;
 for(const i of inputs){if(!Array.isArray(i)||i.length!==3||!i.every(Number.isSafeInteger)||i[0]<0||i[0]>MAX_SIM_MS||i[0]<last||i[1]<-1||i[1]>7||i[2]<0||i[2]>1)throw Error('bad_inputs');last=i[0];}
 return inputs;
}
const clone=v=>JSON.parse(JSON.stringify(v));
const asTime=t=>{if(!Number.isSafeInteger(t)||t<0||t>MAX_SIM_MS)throw Error('bad_time');return t;};
export function createRun(levelId,opts={}) {
 let level=levelId==='free'?FREE_SOLO:SHUTTLE_LEVELS.find(l=>l.id===Number(levelId));
 const external=modes.get(String(levelId))||modes.get(level?.mode||levelId);
 if(external)return external(levelId,opts);
 if(!level||level.mode==='net')throw Error('not_available');
 // B's registered daily factory supplies authored configs, never HTTP input.
 if(opts.config)level={...level,...opts.config,win:{...level.win,...opts.config.win}};
 const id=level.id,seed=Number(opts.seed)>>>0,assist=opts.assist===true,offsetMs=Math.round(Math.max(-80,Math.min(80,Number(opts.offsetMs)||0))),windowPct=Math.max(0,Math.min(.25,Number(opts.windowPct)||0));
 const allowed=['inside','outside','thigh','heel','high'],kinds=(opts.unlockedKinds||['inside']).filter(k=>allowed.includes(k));if(!kinds.length)kinds.push('inside');
 const s={level:id,seed,ended:false,passed:false,simMs:0,kicks:0,touches:0,progress:0,perfect:0,good:0,okCount:0,misses:0,streak:0,bestStreak:0,lives:level.lives,
  outside:0,outsidePerfect:0,heel:0,heelPerfect:0,pairStreak:0,bestPairStreak:0,goodPairs:0,accurate:0,correctTargets:0,targetAttempts:0,wrongTargets:0,onBeat:0,beats:0,
  early:0,late:0,pigeonMisses:0,points:0,errSum:0,errSquareSum:0,errCount:0,earlyHits:0,lateHits:0,assist,offsetMs,autoHelp:false};
 let seq=0,current=null,clock=0,lastInput=-1,inputCount=0,consecutiveMiss=0,pairGood=false,highNext=false,pendingBeat2=false,previousGrade='perfect',previousDeviation={xMm:0,zMm:0,timeMs:0};
 // Conservative no-input tail: enough for every remaining loss, including the
 // three-drop free game. Training still finishes only at the explicit horizon.
 const maxFlightMs=(level.lives??1)*(4000+750+TOSS_DELAY);
 function incoming(at) {
  if(s.ended)return null;if(seq>=MAX_INCOMING||at>=MAX_SIM_MS){end(false,Math.min(at,MAX_SIM_MS),true);return null;}
  const h=shuttleHash(seed,seq),p=s.progress;
  let kind='inside',T=level.flightMs,win={...level.win},beat=1,called=0;
  if(id===2)win.ok=Math.max(320,380-Math.floor(s.streak/4)*15);
  if(id===3)kind=h%100<(p>=5?50:30)?'outside':'inside';
  if(id===4){kind=pendingBeat2?'inside':'thigh';if(pendingBeat2){beat=2;T=p>=3?600:700;win={...THIGH_BEAT2.win};}}
  if(id===5)kind=seq%2===0?'heel':'inside';
  if(id===6&&s.streak>=8)T=1500;
  if(id===7){called=(Math.floor(seq/(s.streak>=10?1:3))+(seed%3))%3;if(s.streak>=10)T=1400;}
  if(id===8){const n=Math.min(23,s.beats),lerp=(a,b)=>Math.round((a*(23-n)+b*n)/23);T=lerp(1333,1000);win={ok:lerp(220,170),good:lerp(130,100),perfect:lerp(80,65)};called=h%3;}
  if(id==='free'){kind=kinds[h%kinds.length];win.ok=Math.max(200,320-Math.floor(s.touches/5)*5);if(pendingBeat2){kind='inside';beat=2;T=700;win={...THIGH_BEAT2.win};}}
  if(level.kind)kind=level.kind;
  if(level.kindSequence)kind=level.kindSequence[seq%level.kindSequence.length];
  if(level.bpmStart){const n=Math.min((level.goal||24)-1,s.beats),bpm=Math.round(level.bpmStart+((level.bpmEnd||level.bpmStart)-level.bpmStart)*n/Math.max(1,(level.goal||24)-1));T=Math.round(120000/bpm);}
  if(highNext){kind='high';T=2200;win.ok=300;highNext=false;}
  s.autoHelp=(id===1||id===2)&&consecutiveMiss>=2;
  if(s.autoHelp){T=Math.round(T*1.25);win.ok=600;}
  if(previousGrade==='ok'&&(id===6||id===7))win.ok=Math.max(win.good,win.ok-20);
  T=Math.max(400,Math.round(T*(assist?1.25:1))+previousDeviation.timeMs);
  const wind=id===8||level.windMaxMm?((shuttleHash(seed,Math.floor((s.beats||seq)/8))%(2*(level.windMaxMm||1200)+1))-(level.windMaxMm||1200)):0;
  const landing={xMm:(kind==='outside'?(h&1?650:-650):0)+previousDeviation.xMm,yMm:kind==='thigh'?750:250,zMm:(kind==='heel'?700:-300)+previousDeviation.zMm};
  if(wind)landing.xMm+=Math.round(wind*T/4000);
  const pigeon=id===8&&(level.pigeonEvery?(s.beats+1)%level.pigeonEvery===0:[10,18].includes(s.beats+1));
  current={seq:seq++,at,T,due:at+T,kind,beat,win,windows:judgeWindows(win,{kind,windowPct}),landing,calledReceiver:called,wind:{xMm:wind,zMm:0},pigeonBlocks:pigeon?[{aim:called,from:at+T-100,to:at+T+100}]:[],beatTime:at+T,bpm:id===8?Math.round(90+30*Math.min(23,s.beats)/23):null,
   heelSweepMs:id===5?Math.round(900-Math.min(12,p)*200/12):null};
  return current;
 }
 function end(passed,t,incomplete=false) {s.ended=true;s.passed=passed;s.incomplete=incomplete;s.simMs=Math.max(0,Math.min(MAX_SIM_MS,Math.round(t)));current=null;}
 function passed() {
  if(id==='free')return false;
  if(id===3)return s.progress>=level.goal&&(level.kind==='inside'||s.outside>=3);
  if(id===5)return s.streak>=level.goal&&s.heel>=3;
  if(id===6||id===7)return s.streak>=level.goal;
  if(id===8)return s.beats>=level.goal&&s.onBeat*100>=s.beats*70;
  return s.progress>=level.goal;
 }
 function accept(g,t,aim,flags,timeout=false) {
  const f=current;if(!f)return {ignored:true};
  let grade=g.grade,cause=null;
  const targets=id===6||id===7||id===8;
  const target=aim===-1?0:aim,wrong=targets&&!(flags&1)&&target!==f.calledReceiver;
  const pigeon=grade!=='miss'&&!(flags&1)&&f.pigeonBlocks.some(b=>target===b.aim&&t>=b.from&&t<=b.to);
  if(pigeon){grade='miss';cause='pigeon';}
  if(wrong){s.wrongTargets++;cause='wrongTarget';if(id===6)grade='miss';else if(s.wrongTargets%3===0){s.misses++;if(s.lives!==null)s.lives=Math.max(0,s.lives-1);}}
  s.kicks+=timeout?0:1;if(!timeout){s.errSum+=g.errMs;s.errSquareSum+=g.errMs*g.errMs;s.errCount++;if(g.errMs<0)s.earlyHits++;if(g.errMs>0)s.lateHits++;}
  s.beats+=id===8?1:0;
  if(targets){s.targetAttempts++;if(!wrong&&!timeout)s.correctTargets++;}
  if(grade==='miss'){
   s.misses++;consecutiveMiss++;s.streak=0;s.pairStreak=0;pairGood=false;pendingBeat2=false;
   if(cause==='pigeon')s.pigeonMisses++;else if(cause!=='wrongTarget')s[g.early?'early':'late']++;
   if(s.lives!==null)s.lives=Math.max(0,s.lives-1);
  }else{
   consecutiveMiss=0;s.touches++;s[grade==='ok'?'okCount':grade]++;s.streak++;s.bestStreak=Math.max(s.bestStreak,s.streak);if(id===8&&grade!=='ok')s.onBeat++;
   if(f.kind==='outside'){s.outside++;if(grade==='perfect')s.outsidePerfect++;}
   if(f.kind==='heel'){s.heel++;if(grade==='perfect')s.heelPerfect++;}
   if(targets&&!wrong&&grade!=='ok')s.accurate++;
   if(id===4||id==='free'&&f.kind==='thigh'||pendingBeat2){
    if(f.beat===1&&f.kind==='thigh'){pendingBeat2=true;pairGood=grade!=='ok';}
    else{pendingBeat2=false;s.progress++;s.pairStreak++;s.bestPairStreak=Math.max(s.bestPairStreak,s.pairStreak);if(pairGood&&grade!=='ok')s.goodPairs++;}
   }else s.progress++;
   if(!wrong)s.points+=freePoints(flags&1?'high':f.kind,grade,s.streak);
   highNext=!!(flags&1)&&f.kind!=='thigh'&&!pendingBeat2;
  }
  previousGrade=grade;const deviation=landingDeviation(seed,f.seq,grade);previousDeviation=deviation;
  const verdict={...g,grade,kind:f.kind,seq:f.seq,aim:target,flags,wrongTarget:wrong,cause,deviation};
  clock=t;s.simMs=t;
  if(passed())end(true,t);else if(s.lives===0||id===8&&s.beats>=level.goal)end(false,t);
  else incoming(Math.min(MAX_SIM_MS,id===8?f.due:t+(grade==='miss'?TOSS_DELAY:0)));
  return verdict;
 }
 function tick(t) {
  // Frame clocks need not land on the cap exactly; wire inputs stay strict.
  t=asTime(Number.isSafeInteger(t)?Math.min(t,MAX_SIM_MS):t);if(t<clock)throw Error('non_monotonic');
  let count=0;
  while(current&&!s.ended&&t>current.due+current.windows.ok+offsetMs&&count++<MAX_INCOMING){
   const at=current.due+current.windows.ok+offsetMs+1;
   if(at>MAX_SIM_MS){end(false,MAX_SIM_MS,true);break;}
   accept({grade:'miss',early:false,errMs:current.windows.ok+1},at,-1,0,true);
  }
  if(!s.ended){clock=t;s.simMs=t;if(t===MAX_SIM_MS)end(false,t,true);}
  return result();
 }
 function press({t,aim=-1,flags=0}) {
  validateInputs([[t,aim,flags]]);if(t<lastInput||t<clock)throw Error('non_monotonic');if(++inputCount>MAX_INPUTS)throw Error('bad_inputs');lastInput=t;
  tick(t);if(!current||s.ended)return {ignored:true};
  const dt=t-current.due,w=current.windows.ok;
  if(dt< -w-400+offsetMs)return {ignored:true};
  return accept(judge(dt,current.win,{kind:current.kind,windowPct,offsetMs}),t,aim,flags);
 }
 function result() {const bits=starBits(id,s,assist);return {...s,bits,stars:starsOf(bits),analysis:resultAnalysis(s)};}
 incoming(0);
 return {next:()=>current?clone(current):null,press,tick,result,finish:(t=clock)=>{if(!s.ended)end(false,asTime(t),true);return result();},maxFlightMs,offsetMs,assist};
}
export function replay(levelId,opts,inputs) {
 validateInputs(inputs);const run=createRun(levelId,opts);
 for(const [t,aim,flags] of inputs)run.press({t,aim,flags});
 // No unbounded "tick until passed": no-lives training may be finished incomplete.
 const horizon=Math.min(MAX_SIM_MS,(inputs.at(-1)?.[0]||0)+(run.maxFlightMs||4000)+750+TOSS_DELAY);
 run.tick(horizon);return run.finish(horizon);
}
