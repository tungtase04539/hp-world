import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGroupWorld} from '../src/game/talent/group/world.js';
import {groupStepPlan} from '../src/game/talent/group/authority.js';
import {publicGroup,missionDefinitions} from '../src/game/talent/group/index.js';

test('G5 accepted STATE collector: integer epochs/timestamps, mode, AFK, sparse samples, speed and session reset',()=>{
  let wall=100000,mono=500.5;const s={id:'one',accountId:'one',state:'active',corrEpoch:0,lastAcceptT:mono,entity:{x:0,z:0,mode:0},v:{pending:false}};
  const world=createGroupWorld({sessions:{byAccount:new Map([['one',s]])},now:()=>wall,monotonicNow:()=>mono});
  const sample=(dt,x)=>{wall+=dt;mono+=dt;s.lastAcceptT=mono;s.entity.x=x;world.observeState(s);};
  sample(0,0);sample(1000,1);assert.deepEqual(world.intervals('one',100000,101000),[{fromMs:100000,toMs:101000}]);
  assert.ok(world.continuous('one',100000,101000,{epoch:0,sessionId:'one',mode:'walk'}));
  sample(1000,1);assert.equal(world.intervals('one',101000,102000).length,0);
  sample(5000,2);assert.equal(world.continuous('one',101000,107000,{epoch:0,sessionId:'one',mode:'walk'}),null);
  sample(1000,100);assert.equal(world.continuous('one',107000,108000,{epoch:0,sessionId:'one',mode:'walk'}),null);
  s.corrEpoch++;sample(1000,101);assert.equal(world.intervals('one',100000,109000).length,0);
  mono+=.25;assert.ok(Number.isSafeInteger(world.current('one').at));
  s.v.pending=true;assert.equal(world.current('one'),null);s.v.pending=false;s.state='detached';assert.equal(world.current('one'),null);
});

test('G5 clue public contract contains the clue, without exposing its answer/destination',()=>{
  const def=missionDefinitions.find(d=>d.id==='neighborhood_games'),s={id:'fixture',definitionId:def.id,catalogSnapshot:def,steps:[{},{}],members:[]};
  assert.equal(groupStepPlan(s,def.steps[2]).answer,'quanhoa');
  const view=publicGroup(s);assert.equal(view.stepPlan.answer,undefined);assert.equal(view.stepPlan.route.length,1);assert.ok(view.stepPlan.clue.vi&&view.stepPlan.clue.en);
});
