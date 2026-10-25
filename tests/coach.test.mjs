import test from 'node:test';
import assert from 'node:assert/strict';
import { placeHint, edgePoint } from '../js/coach/layout.js';
import { STEPS } from '../js/coach/catalog.js';
import { stepText } from '../js/coach/copy.js';
import { normalize, transition, migrateLegacy, mergeProgress, createProgress } from '../js/coach/progress.js';

test('hint stays inside every requested viewport, including orientation changes and edge controls',()=>{
  for(const [w,h] of [[1366,768],[1920,1080],[390,844],[360,740],[844,390],[740,360]])for(const [x,y] of [[0,0],[w-48,h-48],[w/2,h/2]]){
    const q=placeHint({left:x,top:y,bottom:y+44,width:44,height:44},w,h);
    assert.ok(q.x>=0&&q.y>=0);assert.ok(q.x+q.width<=w);assert.ok(q.y+88<=h);
  }
});
test('offscreen and behind-camera targets intersect the viewport edge without NaN',()=>{
  for(const [w,h] of [[1366,768],[1920,1080],[390,844],[360,740],[844,390]])for(const p of [{x:5,y:1},{x:-5,y:-1},{x:0,y:0,behind:true},{x:1,y:2,behind:true}]){
    const q=edgePoint(p,w,h);assert.ok(Number.isFinite(q.angle));assert.ok(q.x>=41&&q.x<=w-41&&q.y>=41&&q.y<=h-41);
    assert.ok(Math.abs(q.x-42)<.01||Math.abs(q.x-w+42)<.01||Math.abs(q.y-42)<.01||Math.abs(q.y-h+42)<.01);
  }
});
test('single-action events, skip chapter and replay cannot unlock deferred steps or duplicate completion',()=>{
  let s=normalize();s=transition(s,{type:'event',id:'phone',event:'app:maps'});assert.deepEqual(s.done,{});
  s=transition(s,{type:'event',id:'phone',event:'phone:home'});assert.equal(s.done.phone,'done');
  assert.deepEqual(transition(s,{type:'event',id:'phone',event:'phone:home'}),s);
  assert.deepEqual(transition(s,{type:'event',id:'keys',event:'starter:ceremony'}).done,s.done);
  const skipped=transition(s,{type:'skipChapter',chapter:0});assert.equal(STEPS.filter(x=>x.chapter===0).every(x=>skipped.done[x.id]==='skipped'),true);
  const replay=transition(s,{type:'replay',id:'phone'});assert.equal(replay.done.phone,undefined);
  assert.equal(mergeProgress(replay,s).done.phone,'done');
  const later=transition(normalize(),{type:'onlineLater',id:'wallet'});assert.equal(later.done.wallet,'online-later');
  assert.equal(transition(later,{type:'event',id:'wallet',event:'app:wallet'}).done.wallet,'done','online bookmark can become a learned lesson');
});
test('old T0–T14 migration preserves learning and never issues rewards',()=>{
  for(let step=0;step<=14;step++){
    const s=migrateLegacy({step:'T'+step,finished:step===14});
    for(const item of STEPS.filter(x=>x.legacy&&+x.legacy.slice(1)<step))assert.equal(s.done[item.id],'migrated');
    assert.equal('rewards' in s,false);
  }
  assert.equal(Object.keys(migrateLegacy({finished:true}).done).length,STEPS.length);
  assert.equal(Object.keys(migrateLegacy({skipped:true}).done).length,STEPS.length);
  assert.deepEqual(migrateLegacy({step:'T0',skipped:[]}).done,{});
  assert.notEqual(Object.keys(migrateLegacy({step:2,skipped:1}).done).length,STEPS.length,'partial server skip bitmask is not a full-course skip');
  assert.equal(migrateLegacy({step:'T12'}).done['moto-ride'],undefined,'eating T11 never proves a taxi trip');
  assert.equal(Object.keys(migrateLegacy(null,true).done).length,STEPS.length);
});
test('NPC practice remains visibly distinct from real completion and cannot replace it during merge',()=>{
 const practice=transition(normalize(),{type:'event',id:'friend',event:'social:friend',npc:true});
 assert.equal(practice.done.friend,'practiced');
 assert.equal(mergeProgress(practice,normalize({done:{friend:'done'}})).done.friend,'done');
 assert.equal(mergeProgress(normalize(),practice).done.friend,'practiced');
});
test('local resume, bad JSON, quota denial and isolated account keys',()=>{
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const a=createProgress({storage,key:'a'});a.act({type:'skip',id:'linh'});
  assert.equal(createProgress({storage,key:'a'}).state.done.linh,'skipped');assert.deepEqual(createProgress({storage,key:'b'}).state.done,{});
  data.set('hp3d.quest3.v1',JSON.stringify({payload:JSON.stringify({onboarding:{finished:true}})}));
  assert.equal(Object.keys(createProgress({storage}).state.done).length,STEPS.length);
  assert.deepEqual(createProgress({storage,key:'online-account'}).state.done,{});
  let errors=0;data.set('bad','{');createProgress({storage,key:'bad',onError:()=>errors++});
  const bad=createProgress({storage:{getItem:()=>null,setItem:()=>{throw Error('quota');}},onError:()=>errors++});assert.equal(bad.save(),false);assert.equal(errors,2);
});
test('full target course is 55–60 minutes and IDs/events are permanent and unique',()=>{
  assert.equal(new Set(STEPS.map(s=>s.id)).size,STEPS.length);const total=STEPS.reduce((n,s)=>n+s.minutes,0);assert.ok(total>=55&&total<=60,total);
  for(const step of STEPS)assert.notEqual(stepText(step,true),step.text,step.id+' needs English copy');
});

// Public solo removes feedback entry points; the lesson must wait for online.
test('feedback lesson is deferred in public solo and remains learnable online',()=>{
  assert.equal(STEPS.find(s=>s.id==='feedback').online,true);
  const later=transition(normalize(),{type:'onlineLater',id:'feedback'});
  assert.equal(later.done.feedback,'online-later');
  assert.equal(transition(later,{type:'event',id:'feedback',event:'feedback:open'}).done.feedback,'done');
});
