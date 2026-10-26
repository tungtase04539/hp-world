import test from 'node:test';
import assert from 'node:assert/strict';
import {CLUES,createExploration} from '../js/map2/exploration.js';

test('walking reveals only sampled nearby lanes; vehicles and gaps never paint a connecting line',()=>{
 const e=createExploration();
 assert.equal(e.known(0,0),false);
 assert.equal(e.sample({x:0,z:0},1000),true);
 assert.equal(e.known(0,0),true);
 assert.equal(e.known(100,0),false);
 assert.equal(e.sample({x:400,z:0},1200),false);
 assert.equal(e.known(200,0),false);
 assert.equal(e.sample({x:420,z:0,type:'motorbike'},2200),false);
 assert.equal(e.sample({x:430,z:0,passenger:true},3200),false);
 assert.equal(e.sample({x:NaN,z:0},4000),false);
 assert.equal(e.sample({x:2000,z:0},5000),false);
});
test('legacy cells never become narrow-lane knowledge; restore validates and bounds local state',()=>{
 const e=createExploration({visited:[100100],cells:['0,0','../../bad','1,2','10000,0',null],read:['station','money'],selected:'bad'});
 assert.deepEqual([...e.cells],['0,0','1,2']);
 assert.deepEqual([...e.read],['station']);
 assert.equal(e.selected,'quanhoa');
 assert.equal(createExploration().known(0,0),false);
 assert.deepEqual(createExploration(e.snapshot()).snapshot(),e.snapshot());
});
test('wrong/remote observations cannot solve a clue; only the corresponding nearby board completes it once',()=>{
 const e=createExploration(),lm={id:'station',x:0,z:0};
 assert.equal(e.board(lm,{x:0,z:0}),false);
 assert.equal(e.observe(0,{x:20,z:0},lm),'far');
 assert.equal(e.observe(1,{x:0,z:0},lm),'wrong');
 assert.equal(e.observe(0,{x:0,z:0,type:'car'},lm),'far');
 assert.equal(e.observe(0,{x:0,z:0},lm),'ready');
 assert.equal(e.board({...lm,id:'lake'},{x:0,z:0}),false);
 assert.equal(e.board(lm,{x:4.01,z:0}),false);
 assert.equal(e.board(lm,{x:4,z:0}),true);
 assert.equal(e.board(lm,{x:0,z:0}),false);
 assert.equal(e.read.size,1);
 assert.deepEqual(Object.keys(e.snapshot()).sort(),['cells','read','selected','version']);
});
test('changing clues and reload require fresh observation; optional clock never removes progress',()=>{
 const e=createExploration(),lm={id:'station',x:0,z:0};
 e.observe(0,{x:0,z:0},lm);e.select('lake',1000);e.select('station');
 assert.equal(e.board(lm,{x:0,z:0}),false);
 e.observe(0,{x:0,z:0},lm);
 assert.equal(createExploration(e.snapshot()).board(lm,{x:0,z:0}),false);
 e.board(lm,{x:0,z:0});e.select('lake',1000);
 assert.equal(e.elapsed(92000),91);assert.equal(e.read.has('station'),true);
 for(const c of CLUES){assert.ok(c.cue.vi&&c.cue.en&&c.question.vi&&c.question.en);assert.equal(c.choices.length,3);assert.ok(c.choices[c.answer]);}
});
test('all three clue variations complete independently and never create duplicate local progress',()=>{
 const e=createExploration();
 for(const c of CLUES){
  const lm={id:c.id,x:10,z:10},p={x:10,z:10};
  e.select(c.id);assert.equal(e.observe((c.answer+1)%3,p,lm),'wrong');
  assert.equal(e.board(lm,p),false);assert.equal(e.observe(c.answer,p,lm),'ready');
  assert.equal(e.board(lm,p),true);assert.equal(e.board(lm,p),false);
 }
 assert.equal(e.read.size,3);assert.equal(createExploration(e.snapshot()).read.size,3);
});
