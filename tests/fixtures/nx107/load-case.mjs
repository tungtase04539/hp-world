// Invoked explicitly by stress.mjs, never by the default test-file glob.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../../../js/shared/chess_rules.js';
import {createAI,scheduleTask} from '../../../js/act3d/chess-ai.js';
import {TARGET_NAME,createSliceCpuClock,summarizeSlices} from './cpu-clock.mjs';

test(TARGET_NAME,async()=>{
  const control=process.env.NX107_CONTROL??'none';
  const clock=createSliceCpuClock({control,spinCpuMs:Number(process.env.NX107_SPIN_CPU_MS??20)});
  console.log('NX107_CPU_CLOCK '+JSON.stringify(clock.probe));
  // A capability failure must precede the search and cannot count as a red
  // spin/corrupt/empty control. This guard exists only in the load harness.
  assert.equal(clock.probe.ok,true,'CPU-clock capability: resolution <=0.05ms required');
  const middles=[];let seed=13013;
  const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed>>>0;};
  const position=c.fromFEN();
  for(let i=0;i<60;i++){
    const moves=c.legalMoves(position);if(!moves.length)break;
    c.make(position,moves[random()%moves.length]);
    if(i>=12&&i%2===0)middles.push(c.toFEN(position));
  }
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
});
