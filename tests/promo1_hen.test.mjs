import test from 'node:test';
import assert from 'node:assert/strict';
import {beats,cuts,frames,poseAt,shakeAt} from '../tools/promo/hen/episode.mjs';
import {resolveHandoff} from '../tools/promo/hen/handoff.mjs';

test('14 hard cuts cover the approved picture at the nearest 30 Hz sample',()=>{
  assert.deepEqual(frames,[0,162,292,352,582,739,847,1041,1266,1340,1521,1596,1846,1972,2214]);
  const sequence=beats.flatMap(b=>Array.from({length:b.end-b.start},(_,i)=>i+b.start));
  assert.deepEqual(sequence,Array.from({length:2214},(_,i)=>i));
  for(const [i,frame] of frames.entries())assert.ok(Math.abs(cuts[i]*30-frame)<=.5);
  assert.deepEqual(poseAt(beats[6],beats[6].end-1).look,beats[6].look1);
});

test('horn envelopes are absolute, including the hit on the outgoing shout',()=>{
  for(const t of [0,17.30,53.15]){
    assert.equal(shakeAt(t-.01).x,0);
    assert.ok(shakeAt(t).x>0);
    assert.equal(shakeAt(t+.60).x,0);
  }
  const shout=beats[10],harbour=beats[11];
  assert.notEqual(poseAt(shout,shout.end-1).roll,0);
  assert.notEqual(poseAt(harbour,harbour.start).roll,0);
});

test('two takes share a rig and several names mention the mouth; use the signed-off clip roles',()=>{
  const names={walk:'Walk',idle_nervous:'Scratch',look_around:'Look Around',hand_to_mouth:'Stand and Drink',
    sit_ledge:'Chair Sit Idle',crouch:'Crouch',wave:'Wave',deep_breath:'Breath',
    shout_cupped_seated:'Sit Shout Hands on Mouth',shout_standing:'Shouting Angrily'};
  const clips=Object.fromEntries(Object.entries(names).map(([role,animation])=>[role,{animation,file:'all.glb',plays_ok:true}]));
  const known=Object.values(names).reverse().map((name,index)=>({name,index}));
  const read=file=>file==='all.glb'?known:[{name:'Default',index:0}];
  const result=resolveHandoff({clips},read);
  assert.equal(result.roles.whistle.name,'Stand and Drink');
  assert.equal(result.roles.nervous.name,'Scratch');
  assert.equal(result.roles.shout.name,'Sit Shout Hands on Mouth');
  assert.equal(result.roles.standing.name,'Shouting Angrily');
  assert.equal(known[result.roles.sit.index].name,'Chair Sit Idle');
  assert.throws(()=>resolveHandoff({clips:{...clips,walk:{...clips.walk,animation:'Absent'}}},read),/outside declared GLB/);
});
