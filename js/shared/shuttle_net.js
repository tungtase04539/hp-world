// All decisions use integer milliseconds/millimetres and discrete shot tables.
// Rendering may interpolate these facts; it never decides a point.
import {shuttleHash} from './shuttle_judge.js';
import {validateInputs,MAX_SIM_MS,MAX_INPUTS} from './shuttle_sim.js';
// The existing network pose is WALK (3m/s). Stay within that authority instead
// of inventing a new movement mode; this is below the approved 4m/s ceiling.
export const NET_COURT=Object.freeze({w:10000,l:5000,net:1500,speed:3000});
export const NET_CELLS=Object.freeze([[-3333,625],[0,625],[3333,625],[-3333,1875],[0,1875],[3333,1875]].map(Object.freeze));
export function netFar(position,landing,T) {
 const dx=landing.xMm-position.xMm,dz=landing.zMm-position.zMm,travel=Math.floor(NET_COURT.speed*T/1000);
 return dx*dx+dz*dz>travel*travel;
}
export function swipeAim(dx,dy) {return (Math.hypot(dx,dy)>=60?3:0)+(dx< -18?0:dx>18?2:1);}
export function netWindows(base,{smash=false,far=false,windowPct=0,serve=false}={}) {
 const factor=(smash?70:100)*(far?80:100);
 const scale=n=>Math.round(n*factor/10000);
 return {perfect:scale(base.perfect),good:scale(base.good),ok:serve?300:Math.round(scale(base.ok)*(1+Math.max(0,Math.min(.25,windowPct))))};
}
export function netTouch(state,{side,player,doubles=false,cross=true}) {
 if(![0,1].includes(side)||!Number.isInteger(player)||player<0||player>(doubles?1:0))throw Error('bad_touch');
 const count=side===state.side?state.count+1:1;
 if(count>(doubles?3:2))return {...state,fault:'touch_limit',winner:1-side};
 if(doubles&&side===state.side&&player===state.player)return {...state,fault:'repeat_player',winner:1-side};
 return {side:cross?1-side:side,player:cross?-1:player,count:cross?0:count,fault:null};
}
// Quantized landing/clearance decisions: low, weak shots meet the net; weak
// corner shots land beyond the line. Rendering cannot change these outcomes.
const SHOT_FAULTS=Object.freeze({inside:Object.freeze(['net',null,'net','out',null,'out']),smash:Object.freeze(['net','net','net','out',null,'out'])});
export function netFault({aim,grade,kind='inside',lift=false}) {return grade==='miss'?'ground':aim===6?'out':aim===7?'net':!lift&&grade==='ok'?(SHOT_FAULTS[kind]||SHOT_FAULTS.inside)[aim]||null:null;}
export function netStars(level,{score,smashPoints=0,liftSmashPoints=0,neverTrailed=true,incomplete=false},assist=false) {
 if(incomplete||score[0]<=score[1])return 0;
 return 1|((level===10?liftSmashPoints>=4:score[0]-score[1]>=3)?2:0)|(!assist&&(level===10?neverTrailed:smashPoints>=2)?4:0);
}
export function netAi(seed,seq,score,level=9) {
 const h=shuttleHash(seed,seq),close=Math.abs(score[0]-score[1])<=2;
 const aim=level===10&&Math.max(...score)>=6?(seq%2?3:5):(close?3+h%3:h%6);
 return {aim,T:1100+h%701,smash:h%100<(close?45:20),grade:h%5===0?'good':'perfect',lift:level===10&&seq%2===0};
}
export function createNetRun(level=9,opts={}) {
 level=Number(level)===10?10:9;
 const seed=Number(opts.seed)>>>0,assist=opts.assist===true,offsetMs=Math.max(-80,Math.min(80,Math.round(opts.offsetMs)||0));
 const goal=opts.goal??(level===10?11:7),base=level===10?{ok:220,good:130,perfect:75}:{ok:230,good:140,perfect:80};
 const s={level:String(level),score:[0,0],serve:0,points:0,touches:0,kicks:0,perfect:0,good:0,okCount:0,misses:0,bestStreak:0,streak:0,smashPoints:0,liftSmashPoints:0,neverTrailed:true,early:0,late:0,out:0,net:0,errSum:0,errSquareSum:0,errCount:0,earlyHits:0,lateHits:0,simMs:0,assist,offsetMs,ended:false,passed:false,incomplete:false};
 let f=null,seq=0,clock=0,last=-1,inputs=0,position={xMm:0,zMm:1875},touch={side:0,player:-1,count:0},raised=false;
 const maxFlightMs=(goal+1)*(2000+400+450);
 const end=(at,incomplete=false)=>{s.ended=true;s.incomplete=incomplete;s.passed=!incomplete&&s.score[0]>=goal;s.simMs=at;f=null;};
 function incoming(at,serve=false,lift=false) {
  if(at>=MAX_SIM_MS||seq>=2000){end(Math.min(at,MAX_SIM_MS),true);return;}
  const ai=netAi(seed,seq,s.score,level),cell=NET_CELLS[ai.aim],T=serve?1800:lift?1250:ai.T;
  const landing={xMm:cell[0],yMm:lift?1800:250,zMm:cell[1]},far=netFar(position,landing,T);
  const smash=!serve&&!lift&&ai.smash,win=level===9&&smash?{ok:180,good:110,perfect:65}:base;
  const windows=netWindows(win,{smash:smash&&ai.grade==='perfect',far,windowPct:opts.windowPct,serve});
  if(assist){for(const k of Object.keys(windows))windows[k]=Math.round(windows[k]*1.25);}
  raised=lift||level===10&&ai.lift;
  f={seq:seq++,at,T,due:at+T,kind:raised?'smash':smash?'smash':'inside',serve,raised,smashAvailable:raised,far,win,windows,landing,calledReceiver:0,pigeonBlocks:[],wind:{xMm:0,zMm:0},ai,teammate:level===10?(raised?'smash':'lift'):null};
 }
 function point(side,at,cause,smash=false,lift=false) {
  s.score[side]++;s.points=s.score[0];s.serve=side;s.neverTrailed&&=s.score[0]>=s.score[1];
  if(side===0){if(smash)s.smashPoints++;if(smash&&lift)s.liftSmashPoints++;}else{s.misses++;s.streak=0;if(cause==='early'||cause==='late'||cause==='out'||cause==='net')s[cause]++;}
  touch={side:0,player:-1,count:0};raised=false;
  if(Math.max(...s.score)>=goal)end(at);else incoming(at+450,true);
 }
 function accept(t,aim,flags,timeout=false) {
  const old=f,err=t-old.due-offsetMs,a=Math.abs(err),w=old.windows;
  let grade=a<=w.perfect?'perfect':a<=w.good?'good':a<=w.ok?'ok':'miss';
  if(timeout)grade='miss';else{s.kicks++;s.errCount++;s.errSum+=err;s.errSquareSum+=err*err;if(err<0)s.earlyHits++;if(err>0)s.lateHits++;}
  const target=aim<0?1:aim,cause=netFault({aim:target,grade,kind:raised?'smash':'inside',lift:!!(flags&1)});
  clock=t;s.simMs=t;
  if(cause){point(1,t,cause==='ground'?(err<0?'early':'late'):cause);return {grade:'miss',cause,errMs:err,early:err<0,kind:old.kind};}
  s.touches++;s[grade==='ok'?'okCount':grade]++;s.streak++;s.bestStreak=Math.max(s.bestStreak,s.streak);
  position={xMm:old.landing.xMm,zMm:old.landing.zMm};
  const lift=!!(flags&1),smash=raised&&!lift;
  // A teammate supplies the alternating touch for a doubles lift.
  if(level===10&&old.teammate==='smash'&&touch.count===0)touch={side:0,player:1,count:1};
  touch=netTouch(touch,{side:0,player:0,doubles:level===10,cross:!lift});
  if(touch.fault){const cause=touch.fault;point(1,t,'net');return {grade:'miss',cause,errMs:err,kind:old.kind};}
  if(lift){if(level===10){touch=netTouch(touch,{side:0,player:1,doubles:true,cross:false});if(touch.fault){const cause=touch.fault;point(1,t,'net');return {grade:'miss',cause,errMs:err,kind:old.kind};}}incoming(t+250,false,true);}
  else {
   const defense=shuttleHash(seed,old.seq+10000)%100;
   const wins=smash&&grade==='perfect'||grade==='perfect'&&target>=3&&defense<58||grade==='good'&&target>=3&&defense<24||defense<12;
   if(wins)point(0,t,null,smash,level===10&&raised);
   else incoming(t+300,false);
  }
  return {grade,kind:smash?'smash':lift?'high':'inside',errMs:err,early:err<0,aim:target,flags,receiverWindowPct:smash&&grade==='perfect'?70:100};
 }
 function tick(t) {if(!Number.isSafeInteger(t)||t<clock||t>MAX_SIM_MS)throw Error('non_monotonic');let n=0;while(f&&!s.ended&&t>f.due+f.windows.ok+offsetMs&&n++<2000)accept(f.due+f.windows.ok+offsetMs+1,-1,0,true);if(!s.ended){clock=t;s.simMs=t;}return result();}
 function press({t,aim=-1,flags=0}) {validateInputs([[t,aim,flags]]);if(t<last||t<clock||++inputs>MAX_INPUTS)throw Error('bad_inputs');last=t;tick(t);if(!f||s.ended)return {ignored:true};if(t<f.due-f.windows.ok-400+offsetMs)return {ignored:true};return accept(t,aim,flags);}
 function result() {const bits=netStars(level,s,assist),dominant=['early','late','out','net'].reduce((a,b)=>s[b]>s[a]?b:a,'late');return {...s,score:[...s.score],bits,stars:(bits&1)+((bits>>1)&1)+((bits>>2)&1),analysis:{dominant,tip:level===10?'liftSmash':'timing'}};}
 incoming(0,true);
 return {next:()=>f?structuredClone(f):null,press,tick,result,finish:(t=clock)=>{if(!s.ended)end(t,true);return result();},maxFlightMs,offsetMs,assist};
}
