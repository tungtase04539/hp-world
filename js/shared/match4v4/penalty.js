import { seeded, normal } from './rng.js';

// Metres and milliseconds, except flight times/ballAt's t (seconds). All rule
// values live here so the server, practice and replay use the same arithmetic.
export const PK = Object.freeze({
  kicks:5, teamSize:4, teams:2, seats:8, orderMs:20000, chooseMs:10000, revealMs:3500,
  width:7.32, height:2.44, depth:2, spot:11, radius:.11, frameBand:.12,
  outsideEachPost:.15, aboveBar:.15, units:1000, grid:3, boxes:9,
  needleMs:1400, needleDelayMs:1000, green:.08, yellow:.22,
  sigma:Object.freeze([.12,.45,1.10]), flight:Object.freeze([.55,.70,.85]),
  ringMs:1000, ringDelayMs:500, onTimeMs:150, inner:.70,
  npcDelayMinMs:1300, npcDelayMaxMs:5100, npcAim:.78,
  lift:.55, curve:.16, seedTurn:0x9e3779b9, seedError:0x85ebca6b,
  seedAuto:0xc2b2ae35, seedNpc:0x27d4eb2f, half:.5, full:1, zero:0,
  aimBits:11, aimMask:2047, orderBits:2, orderMask:3, orderWordMask:1023,
  mm:1000, minRandom:1e-12, epsilon:1e-9,
  phase:Object.freeze({ORDER:0,CHOOSE:1,REVEAL:2,DONE:3}),
  outcome:Object.freeze({GOAL:1,SAVE:2,POST:3,BAR:4,WIDE:5,OVER:6}),
  event:Object.freeze({ORDER:32,TURN:33,GOLD:34,REVEAL:35,SUDDEN:36,EARLY:37,AUTO:38,GUESS:39}),
  snapshot:Object.freeze(['phase','turn','first','team','kicker','keeper','kicksR','kicksB','scoreR','scoreB',
    'goldUsed','gold','locked','turnEndLo32','needleT0Lo32','ringT0Lo32','sudden','orderLocked',
    'turnStartLo32','revealAtLo32','kickOrderR','keepOrderR','kickOrderB','keepOrderB'])
});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rng=(seed,turn,salt)=>seeded((seed^Math.imul(turn+PK.full,PK.seedTurn)^salt)>>>PK.zero);

export function autoOrder(seats,team=PK.zero) {
  const order=Array.from({length:PK.teamSize},(_,i)=>i);
  order.sort((a,b)=>Number(!!seats[team*PK.teamSize+b])-Number(!!seats[team*PK.teamSize+a])||a-b);
  return [...order,order[PK.zero]];
}
export function validOrder(order) {
  return Array.isArray(order)&&order.length===PK.kicks&&order.every(n=>Number.isInteger(n)&&n>=PK.zero&&n<PK.teamSize)
    &&new Set(order).size===PK.teamSize;
}
export function packOrder(order) {return order.reduce((word,n,i)=>word|(n<<(i*PK.orderBits)),PK.zero);}
export function unpackOrder(word) {return Array.from({length:PK.kicks},(_,i)=>(word>>>(i*PK.orderBits))&PK.orderMask);}
export function packAim(ax,ay) {return (Math.round(clamp(ax,-PK.units,PK.units))+PK.units)|(Math.round(clamp(ay,PK.zero,PK.units))<<PK.aimBits);}
export function unpackAim(word) {
  if(!Number.isInteger(word)||word<PK.zero||word>(PK.units<<PK.aimBits)+PK.units*PK.teams)return null;
  const ax=(word&PK.aimMask)-PK.units,ay=word>>>PK.aimBits;
  return Math.abs(ax)<=PK.units&&ay<=PK.units?{ax,ay}:null;
}
export function aimPoint(ax,ay) {
  return {x:clamp(ax,-PK.units,PK.units)/PK.units*PK.width*PK.half*(PK.full+PK.teams*PK.outsideEachPost),
    y:clamp(ay,PK.zero,PK.units)/PK.units*PK.height*(PK.full+PK.aboveBar)};
}
export function needleAt(press,turnStart) {
  const elapsed=Math.max(PK.zero,press-turnStart-PK.needleDelayMs),phase=elapsed%PK.needleMs/PK.needleMs;
  return PK.full-Math.abs(PK.teams*phase-PK.full);
}
export function needleZone(press,turnStart) {
  const d=Math.abs(needleAt(press,turnStart)-PK.half);
  return d<=PK.green+PK.epsilon?PK.zero:d<=PK.yellow+PK.epsilon?PK.full:PK.teams;
}
export function ringDelta(press,turnStart) {
  const first=turnStart+PK.ringDelayMs;
  return press-(first+Math.max(PK.zero,Math.round((press-first)/PK.ringMs))*PK.ringMs);
}
export function coverage(box,press,turnStart) {
  if(!Number.isInteger(box)||box<PK.zero||box>=PK.boxes)return [];
  if(Math.abs(ringDelta(press,turnStart))>PK.onTimeMs)return [box];
  const col=box%PK.grid;
  return [box,...(col>PK.zero?[box-PK.full]:[]),...(col<PK.grid-PK.full?[box+PK.full]:[])];
}
// Box 0 is bottom left from the kicker; keypad 1..9 maps directly to 0..8.
export function pointBox(p) {
  const col=clamp(Math.floor((p.x/PK.width+PK.half)*PK.grid),PK.zero,PK.grid-PK.full);
  const row=clamp(Math.floor(p.y/PK.height*PK.grid),PK.zero,PK.grid-PK.full);
  return row*PK.grid+col;
}
export function outcomeAt(p,covered=[]) {
  const half=PK.width*PK.half;
  if(p.y>PK.height+PK.radius+PK.epsilon)return PK.outcome.OVER;
  if(Math.abs(p.x)>half+PK.radius+PK.epsilon||p.y < -PK.radius-PK.epsilon)return PK.outcome.WIDE;
  if(Math.abs(Math.abs(p.x)-half)<=PK.frameBand+PK.epsilon)return PK.outcome.POST;
  if(Math.abs(p.y-PK.height)<=PK.frameBand+PK.epsilon)return PK.outcome.BAR;
  return covered.includes(pointBox(p))?PK.outcome.SAVE:PK.outcome.GOAL;
}
export function resolveKick({seed,turn,ax,ay,press,box,dive,turnStart,gold=false}) {
  const random=rng(seed,turn,PK.seedError),zone=needleZone(press,turnStart),aim=aimPoint(ax,ay);
  const p={x:aim.x+normal(random,PK.sigma[zone]),y:aim.y+normal(random,PK.sigma[zone])};
  const covered=coverage(box,dive,turnStart),outcome=outcomeAt(p,covered);
  return {turn,p,zone,box,dive,press,covered,outcome,gold:!!gold,
    points:outcome===PK.outcome.GOAL?(gold?PK.teams:PK.full):PK.zero,flight:PK.flight[zone]};
}
export function autoPick(seed,turn,turnStart,{npc=false}={}) {
  const random=rng(seed,turn,npc?PK.seedNpc:PK.seedAuto),spread=npc?PK.npcAim:PK.inner;
  return {ax:Math.round((random()*PK.teams-PK.full)*PK.units*spread/(PK.full+PK.teams*PK.outsideEachPost)),
    ay:Math.round((PK.half+(random()-PK.half)*spread)*PK.units/(PK.full+PK.aboveBar)),
    press:turnStart+Math.floor(random()*PK.chooseMs),box:Math.floor(random()*PK.boxes),
    dive:turnStart+Math.floor(random()*PK.chooseMs)};
}
export function maxPossible(score,kicks,goldUsed) {
  const remaining=Math.max(PK.zero,PK.kicks-kicks);
  return score+remaining+(remaining>PK.zero&&!goldUsed?PK.full:PK.zero);
}
export function winnerAfter(score,kicks,goldUsed) {
  if(kicks.every(n=>n>=PK.kicks))return kicks[PK.zero]===kicks[PK.full]&&score[PK.zero]!==score[PK.full]
    ?(score[PK.zero]>score[PK.full]?PK.zero:PK.full):null;
  for(let t=PK.zero;t<PK.teams;t++)if(score[t]>maxPossible(score[PK.full-t],kicks[PK.full-t],goldUsed[PK.full-t]))return t;
  return null;
}
export function unpackPenalty(vals) {return Object.fromEntries(PK.snapshot.map((key,i)=>[key,vals[i]??PK.zero]));}

// Goal-local +x is the kicker's right, +z points toward the penalty spot.
// Stateless, including for seeking backwards and replay at any frame rate.
export function ballAt(kick,t) {
  const u=clamp(t/(kick.flight??PK.flight[kick.zone??PK.zero]),PK.zero,PK.full),bend=Math.sin(Math.PI*u);
  return {x:kick.p.x*u+PK.curve*bend*(kick.p.x<PK.zero?-PK.full:PK.full),
    y:PK.radius+(kick.p.y-PK.radius)*u+PK.teams*PK.teams*PK.lift*u*(PK.full-u),
    z:PK.spot*(PK.full-u)};
}
