import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/shared/chess_rules.js';
import {createAI, evaluate, acceptsDraw, assessDraw, MATE, scheduleTask} from '../js/act3d/chess-ai.js';
import {positions} from './fixtures/j13b_positions.mjs';
function probeSelfplayCpuClock() {
  if(typeof process.threadCpuUsage!=='function')return {available:false,minStepMs:null,reason:'missing API'};
  const end=performance.now()+5;let previous=null,minStepMs=Infinity;
  do {
    const u=process.threadCpuUsage(),value=(u.user+u.system)/1000;
    if(!Number.isFinite(value))return {available:false,minStepMs:null,reason:'non-finite clock'};
    if(previous!==null&&value>previous)minStepMs=Math.min(minStepMs,value-previous);
    previous=value;
  }while(performance.now()<end);
  return {available:Number.isFinite(minStepMs)&&minStepMs<=.05,minStepMs:Number.isFinite(minStepMs)?minStepMs:null,
    reason:!Number.isFinite(minStepMs)?'no positive step':minStepMs>.05?'coarse clock':null};
}
// One bounded platform probe, before any search. The P/C branch below always
// uses wall time, including when this CPU clock would be available.
const selfplayCpuProbe=probeSelfplayCpuClock();
// E9b base trace selected wall time + FIFO before stress (no proved S class).
// Drain iteratively: an injected synchronous scheduler must never recurse.
const selfplayClock='wall-fifo',selfplayQueue=[];
let selfplayDraining=false;
function selfplaySchedule(fn) {
  selfplayQueue.push(fn);
  if(selfplayDraining)return;
  selfplayDraining=true;
  try{while(selfplayQueue.length)selfplayQueue.shift()();}
  finally{selfplayDraining=false;}
}
import {createSliceCpuClock, summarizeSlices} from './fixtures/nx107/cpu-clock.mjs';
function random(seed) { let s=seed;return ()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return s>>>0;}; }
const middles=[];
{ const rng=random(13013), p=c.fromFEN();for(let i=0;i<60;i++){const moves=c.legalMoves(p);if(!moves.length)break;c.make(p,moves[rng()%moves.length]);if(i>=12 && i%2===0)middles.push(c.toFEN(p));} }
test('formula evaluation is symmetric at the start and material favours the owner',()=>{
  assert.equal(evaluate(c.fromFEN()),0);assert.ok(evaluate(c.fromFEN('7k/8/8/8/8/8/8/KQ6 w - - 0 1'))>800);
});
test('same game seed and deterministic time budget give identical choices at all levels',async()=>{
  for(let level=1;level<=3;level++) {
    // A wall deadline can end at different completed depths under parallel CI
    // load. Control time here to compare the RNG/search, then test real time
    // independently below. Each engine gets the identical virtual clock.
    const engine=()=>{let clock=0;return createAI({seed:17,level,now:()=>{clock+=.001;return clock;}});};
    const a=engine(),b=engine();
    for(const fen of [c.START_FEN,...middles.slice(0,3)]) {const p=c.fromFEN(fen),x=await a.search(p).promise,y=await b.search(p).promise;assert.equal(x.move,y.move);assert.equal(x.depth,y.depth);assert.equal(x.nodes,y.nodes);assert.equal(x.score,y.score);}
  }
});
test('all levels take mate in one, even the relaxed level',async()=>{
  for(let level=1;level<=3;level++) for(let seed=1;seed<=6;seed++) {
    const p=c.fromFEN('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');const result=await createAI({level,seed}).search(p).promise;
    assert.equal(c.san(p,result.move),'Rd8#');assert.equal(result.score,MATE-1);
  }
});
// Constructed by enumerating our own KQK coordinates, then proving ALL replies.
const mateTwos=['8/k2K4/8/8/8/8/8/3Q4 w - - 0 1','8/8/8/8/8/3K1Q2/k7/8 w - - 0 1','8/k7/3K4/8/7Q/8/8/8 w - - 0 1'];
function mateInOne(p) {for(const m of c.legalMoves(p)){c.make(p,m);const mate=c.inCheck(p)&&c.generateLegal(p)===0;c.unmake(p);if(mate)return true;}return false;}
function provesMateTwo(p,m) {
  c.make(p,m);const replies=c.legalMoves(p);if(!replies.length){c.unmake(p);return false;}
  let forced=true;for(const reply of replies){c.make(p,reply);const mate=mateInOne(p);c.unmake(p);if(!mate){forced=false;break;}}
  c.unmake(p);return forced;
}
test('L3 chooses a brute-force-proven mate in two in three constructed positions',async()=>{
  for(const fen of mateTwos){const p=c.fromFEN(fen);assert.equal(mateInOne(p),false);const wins=c.legalMoves(p).filter(m=>provesMateTwo(p,m));assert.ok(wins.length);const r=await createAI({level:3,seed:1}).search(p).promise;assert.ok(wins.includes(r.move),c.san(p,r.move));assert.equal(r.score,MATE-3);}
});
test('200 legal self-play plies per level from varied legal positions',async()=>{
  for(let level=1;level<=3;level++){
    const ai=createAI({level,seed:123+level,schedule:selfplaySchedule});let p=c.fromFEN(),games=1,depths={},nodes=0;
    for(let ply=0;ply<200;ply++){
      if(c.status(p).over){p=c.fromFEN(middles[games++%middles.length]);}
      const before=c.toFEN(p),key=c.zobrist(p),moves=c.legalMoves(p),r=await ai.search(p).promise;
      assert.ok(moves.includes(r.move),'level '+level+' ply '+ply);assert.equal(c.toFEN(p),before);assert.equal(c.zobrist(p),key);
      assert.ok(r.nodes<=r.nodeCap);assert.ok(r.elapsedMs<=r.timeCap+16);depths[r.depth]=(depths[r.depth]||0)+1;nodes+=r.nodes;c.make(p,r.move);
    }
    console.log(JSON.stringify({selfplayLevel:level,selfplayClock,plies:200,games,nodes,depths}));
  }
});
test('fake clock respects time/node caps; cancellation is observed at the next slice',async()=>{
  for(let level=1;level<=3;level++){
    let time=1;const queue=[];const ai=createAI({level,tier:0,now:()=>{time+=.05;return time;},schedule:fn=>queue.push(fn)});
    const p=c.fromFEN(positions[1][1]);const task=ai.search(p);let pumps=0;while(queue.length){queue.shift()();pumps++;}
    const r=await task.promise;assert.ok(c.legalMoves(p).includes(r.move));assert.ok(r.elapsedMs<=r.timeCap+6);assert.ok(r.nodes<=r.nodeCap);assert.ok(pumps>1);
    const limited=ai.search(p,{nodeLimit:61});while(queue.length)queue.shift()();assert.equal((await limited.promise).nodes,61);
    const cancelled=ai.search(p);queue.shift()();cancelled.cancel();assert.equal(queue.length,1);queue.shift()();const end=await cancelled.promise;assert.equal(end.cancelled,true);assert.equal(end.move,null);assert.equal(queue.length,0);
  }
});
test('20 L3 middlegame searches: slice p95 <=8ms and max <=16ms',async()=>{
  const control=process.env.NX107_CONTROL??'none';
  const clock=createSliceCpuClock({control,spinCpuMs:Number(process.env.NX107_SPIN_CPU_MS??20)});
  console.log('NX107_CPU_CLOCK '+JSON.stringify(clock.probe));
  assert.equal(clock.probe.readable,true,'a readable monotonic thread CPU clock is required');
  // This now clock intentionally drives slice budget AND timeCap, as well as
  // reported slices/elapsedMs. No wait subtraction or overhead adjustment.
  const ai=createAI({level:3,seed:33,now:clock.now,schedule:fn=>clock.schedule(scheduleTask,fn)});
  const searches=[],wallStart=performance.now();
  for(let i=0;i<20;i++){
    const fen=middles[i%middles.length],p=c.fromFEN(fen),searchWallStart=performance.now();
    const r=await ai.search(p).promise;
    searches.push({index:i,fen,depth:r.depth,nodes:r.nodes,move:r.move,cpuElapsedMs:r.elapsedMs,
      wallElapsedMs:performance.now()-searchWallStart,slices:[...r.slices],
      timeCap:r.timeCap,nodeCap:r.nodeCap,failed:r.failed,cancelled:r.cancelled});
    assert.equal(r.failed,false);assert.equal(r.cancelled,false);
    assert.ok(c.legalMoves(p).includes(r.move));assert.equal(c.toFEN(p),fen);
    assert.ok(r.nodes<=r.nodeCap);
  }
  const wallElapsedMs=performance.now()-wallStart;
  console.log('NX107_AI_RAW '+JSON.stringify({control,searches,wallElapsedMs,
    clockSemantics:'thread CPU now drives slice budget, timeCap, reported slices and elapsedMs'}));
  console.log('NX107_SPIN_EVIDENCE '+JSON.stringify(clock.spinEvidence));
  const metrics={searches,...summarizeSlices(searches,{control}),wallElapsedMs,clock:clock.probe,control};
  console.log('J13B_AI_METRICS '+JSON.stringify(metrics));
  assert.ok(metrics.max<=16,'slice max <=16ms: '+metrics.max);
  assert.ok(metrics.p95<=8,'slice p95 <=8ms: '+metrics.p95);
  // Retain coarse-clock samples for diagnosis/controls, but never accept them.
  assert.equal(clock.probe.ok,true,'thread CPU clock resolution <=0.05ms is required: '+JSON.stringify(clock.probe));
});
test('review: one AI reuses its search position (no ~0.8 MB of buffers per elder move)',async()=>{
  const ai=createAI({level:1,seed:9});await ai.search(c.fromFEN(middles[0])).promise;
  const positions=[1,2,3,4,5,6].map(i=>c.fromFEN(middles[i])),fens=positions.map(p=>c.toFEN(p));
  const before=process.memoryUsage().arrayBuffers;
  for(let i=0;i<positions.length;i++){const p=positions[i],r=await ai.search(p).promise;assert.ok(c.legalMoves(p).includes(r.move));assert.equal(c.toFEN(p),fens[i]);}
  const growth=process.memoryUsage().arrayBuffers-before;
  // Before the fix each search built a fresh position: ~0.8 MB x 6 = ~4.8 MB.
  assert.ok(growth<1.5e6,'arrayBuffers growth '+growth);
});
test('review: a failing search still settles (never hangs) and the AI keeps working',async()=>{
  for(const failAt of [1,2,3,5,8,20,60]){
    let calls=0,clock=0;const ai=createAI({level:2,seed:4,now:()=>{if(++calls===failAt)throw new Error('clock');return clock+=.01;}});
    const p=c.fromFEN(middles[1]),fen=c.toFEN(p);
    const r=await ai.search(p).promise;assert.equal(c.toFEN(p),fen);
    if(r.failed)assert.equal(r.move,null);else assert.ok(c.legalMoves(p).includes(r.move));
    const again=await ai.search(p).promise;assert.equal(again.failed,false);assert.ok(c.legalMoves(p).includes(again.move),'failAt '+failAt);
  }
});
test('draw offer thresholds, including depth-2 analysis',async()=>{
  assert.ok(acceptsDraw(-150,0));assert.equal(acceptsDraw(-149,79),false);assert.equal(acceptsDraw(30,79),false);assert.ok(acceptsDraw(30,80));assert.ok(acceptsDraw(-30,80));assert.equal(acceptsDraw(31,80),false);
  const r=await assessDraw(createAI({seed:7}),c.fromFEN('7k/8/8/8/8/8/8/KQ6 b - - 0 1'),20);assert.equal(r.depth,2);assert.ok(r.accepted);
});
test('review: a slow device that cannot finish depth 1 still plays the best one-ply move, not the first generated one',async()=>{
  const fen='rnb1kbnr/ppp2ppp/8/3qp3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3';
  for(const level of [1,2]){let clock=0;const p=c.fromFEN(fen);const r=await createAI({level,seed:5,now:()=>(clock+=1)}).search(p,{level}).promise;
    assert.equal(r.depth,0);assert.equal(c.san(p,r.move),'exd5');}
});
