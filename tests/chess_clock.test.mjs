import test from 'node:test';
import assert from 'node:assert/strict';
import {createChessPrediction} from '../js/ui3/chess-state.js';
import {newGame,play} from '../js/shared/xiangqi.js';

test('timed prediction and subsequent ticks agree with authoritative play for either side',()=>{
  let base=newGame(180000,1000);
  for(const [from,to,time] of [[54,45,61000],[27,36,72000]]){
    const state=createChessPrediction();state.sync(base);
    const predicted=state.begin(from,to,base.turn,time),accepted=play(base,from,to,time);
    assert.deepEqual(predicted.clock,accepted.clock);assert.equal(predicted.at,accepted.at);
    const remaining=(g,t)=>g.clock.map((n,i)=>n-(g.turn===(i?'black':'red')?Math.max(0,t-g.at):0));
    for(const delay of [0,50,230,900])assert.deepEqual(remaining(predicted,time+delay),remaining(accepted,time+delay));
    assert.notEqual(predicted.clock,base.clock);base=accepted;
  }
  const state=createChessPrediction();const future=newGame(180000,500);state.sync(future);
  assert.deepEqual(state.begin(54,45,'red',400).clock,[180000,180000]);
});
