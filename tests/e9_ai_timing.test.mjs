import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/shared/chess_rules.js';
import {createAI} from '../js/act3d/chess-ai.js';
import {positions} from './fixtures/j13b_positions.mjs';

// Every injected read does finite work. Only an enqueue with less than a slice
// remaining earns the adversarial delay; the FIFO never calls a pump recursively.
function harness({timeCap=14,sliceMs=3,adversarial=false}={}) {
  let clock=0,start=null,reads=0,pumps=0,delays=0;
  const queue=[],enqueues=[];
  const now=()=>{assert.ok(++reads<20000,'finite fake-clock read guard');clock+=.05;start??=clock;return clock;};
  const schedule=fn=>{
    const remaining=start===null?null:timeCap-(clock-start);
    const gap=adversarial&&remaining!==null&&remaining<sliceMs?40:0;
    enqueues.push({remaining,gap});queue.push({fn,gap});
  };
  const ai=createAI({level:3,tier:0,seed:5,now,schedule});
  const p=c.fromFEN(positions[1][1]),fen=c.toFEN(p),key=c.zobrist(p);
  const begin=config=>ai.search(p,{timeMs:timeCap,sliceMs,...config});
  const step=()=>{
    assert.ok(queue.length,'queued pump exists');assert.ok(++pumps<300,'finite FIFO pump guard');
    const {fn,gap}=queue.shift();if(gap){clock+=gap;delays++;}fn();
  };
  const drain=()=>{while(queue.length)step();};
  const unchanged=()=>{assert.equal(c.toFEN(p),fen);assert.equal(c.zobrist(p),key);};
  return {p,queue,enqueues,begin,step,drain,unchanged,stats:()=>({reads,pumps,delays,clock})};
}
async function settled(task) {
  let timer;
  try{return await Promise.race([task.promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('search promise did not settle')),1000);})]);}
  finally{clearTimeout(timer);}
}
test('E9b: a redundant pump below one remaining slice must not overshoot elapsed cap+16',{timeout:5000},async()=>{
  const h=harness({adversarial:true}),task=h.begin();h.drain();const r=await settled(task);
  h.unchanged();assert.ok(c.legalMoves(h.p).includes(r.move));assert.equal(r.failed,false);assert.ok(r.nodes<=r.nodeCap);
  assert.ok(h.stats().pumps>1,'search still uses multiple pumps');
  console.log(JSON.stringify({e9Adversary:h.stats(),enqueues:h.enqueues,elapsedMs:r.elapsedMs,timeCap:r.timeCap,slices:r.slices}));
  assert.ok(r.elapsedMs<=r.timeCap+16,'redundant pump overshot elapsed cap+16: '+r.elapsedMs+' > '+(r.timeCap+16));
  assert.equal(h.stats().delays,0,'finish before enqueueing a pump with less than one slice left');
  assert.ok(h.enqueues.every(e=>e.remaining===null||e.remaining>=3));
});
test('E9b: cancellation settles at the next queued slice and leaves the source position intact',{timeout:5000},async()=>{
  const h=harness({timeCap:1000}),task=h.begin();h.step();
  assert.equal(h.queue.length,1);task.cancel();h.step();const r=await settled(task);
  assert.equal(r.cancelled,true);assert.equal(r.move,null);assert.equal(r.failed,false);
  assert.equal(h.queue.length,0);assert.equal(h.stats().pumps,2);h.unchanged();
});
test('E9b: the nodeLimit path still stops at exactly 61 nodes and returns a legal move',{timeout:5000},async()=>{
  const h=harness({timeCap:1000}),task=h.begin({nodeLimit:61});h.drain();const r=await settled(task);
  assert.equal(r.nodes,61);assert.equal(r.nodeCap,61);assert.equal(r.failed,false);
  assert.ok(c.legalMoves(h.p).includes(r.move));assert.equal(h.queue.length,0);h.unchanged();
});
