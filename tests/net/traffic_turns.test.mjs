import test from 'node:test';
import assert from 'node:assert/strict';
import {turnFollowerStop} from '../../js/traffic_path.js';
import {createSafetyObserver} from '../../tools/qa/traffic_safety_observer.mjs';
import * as rules from '../../js/traffic_rules.js';

test('same U-turn follower waits outside the swept body until the leader clears',()=>{
  const edges=[{L:38}],a={type:'bike',audioId:695,e:0,dir:0,s:25,rb:6,latCur:1.795,next:{e:0,dir:1,cos:-1}};
  const b={type:'bike',audioId:687,e:0,dir:0,s:31.98,latCur:1.989,next:{e:0,dir:1,cos:-1}};
  assert.equal(turnFollowerStop(a,b,edges),28.95);
  b.prev={e:0,dir:0};b.dir=1;b.s=3;b.prevRb=6;b.prevLat=b.latCur;
  assert.equal(turnFollowerStop(a,b,edges),28.95);
  b.s=10;assert.equal(turnFollowerStop(a,b,edges),Infinity);
  b.prev=null;b.dir=0;b.s=20;assert.equal(turnFollowerStop(a,b,edges),Infinity,'leader never waits for its own follower');
});

test('continuous observer detects a transient between 1 Hz samples without moving either body',()=>{
  const a={type:'bike',audioId:1,e:0,dir:0,x:0,z:0,h:0},b={...a,audioId:2,x:5};
  const observer=createSafetyObserver([{}],rules);
  observer.sample([a,b],0);b.x=.1;observer.sample([a,b],.05);b.x=5;observer.sample([a,b],.1);
  assert.equal(observer.result.steps,3);assert.equal(observer.result.overlapEpisodes,1);
  assert.equal(observer.result.overlapPairSteps,1);assert.equal(observer.result.wrongWayVehicleSteps,0);
  assert.deepEqual([a.x,b.x],[0,5]);
});


test('D3 conflict-table observer distinguishes opposite straight from crossing green',async()=>{
  const {setup}=await import('./traffic_fixture.mjs');
  const {createBoxConflictObserver}=await import('../../tools/qa/traffic_box_observer.mjs');
  const {g,jc,west,east,north,vehicle}=setup(),c=jc.controls.get(west^1),a=vehicle(west^1,east);
  for(const control of jc.controls.values())control.j.signal=true;
  const observer=createBoxConflictObserver(g,jc.controls,control=>({vehicle:control===jc.controls.get(east^1)?2:0}));
  a.movement={approach:west^1,next:east,e:(west^1)>>1,dir:(west^1)&1,nextE:east>>1,nextDir:east&1};
  // The legal turns on an opposing green can conflict even when its straight does not.
  const entries=observer.byBox.get(c.j);
  observer.byBox.set(c.j,entries.filter(({m})=>m.approach===(east^1)&&m.next===west));
  assert.equal(observer.conflictsWithGreen(a,c,0),false);
  observer.byBox.set(c.j,entries.filter(({m})=>m.approach===(north^1)));
  const cross=createBoxConflictObserver(g,jc.controls,control=>({vehicle:control===jc.controls.get(north^1)?2:0}));
  assert.equal(cross.conflictsWithGreen(a,c,0),true);
});


test('a same-route right-angle follower also leaves room for the leader to turn',()=>{
  const a={type:'bike',audioId:2,e:0,dir:0,s:80,rb:8,latCur:2,next:{e:1,dir:0,cos:0}};
  const b={...a,audioId:1,s:94};
  assert.equal(turnFollowerStop(a,b,[{L:100}]),88.95);
  a.next={...a.next,cos:1};assert.equal(turnFollowerStop(a,b,[{L:100}]),Infinity);
});
