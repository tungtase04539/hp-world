import test from 'node:test';
import assert from 'node:assert/strict';
import { savedLessonEvent } from '../js/coach/observations.js';
import { BY_ID } from '../js/coach/catalog.js';
import { createProgress } from '../js/coach/progress.js';

for (const reload of [false, true]) test(`eating before lesson survives ${reload ? 'reload' : 'advancing to food'}`, () => {
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  let progress=createProgress({storage,key:'food-regression'});
  const quests=Object.freeze({food:true});
  assert.equal(savedLessonEvent(BY_ID.get('walk'),quests),null);
  progress.act({type:'event',id:'walk',event:'move:8'});
  if(reload)progress=createProgress({storage,key:'food-regression'});
  const event=savedLessonEvent(BY_ID.get('food'),quests);
  assert.equal(event,'food:eaten');
  progress.act({type:'event',id:'food',event});
  assert.equal(progress.state.done.food,'done');
  const saved=JSON.stringify(progress.state);
  progress.act({type:'event',id:'food',event});
  assert.equal(JSON.stringify(progress.state),saved,'replay does not reset completion');
  assert.deepEqual(quests,{food:true},'saved quest and its one-time reward stay untouched');
  assert.equal(savedLessonEvent(BY_ID.get('photo'),quests),null);
});

test('food observation requires a saved successful meal',()=>{
  for(const food of [false,undefined,null,1])assert.equal(savedLessonEvent(BY_ID.get('food'),{food}),null);
  assert.equal(savedLessonEvent(null,{food:true}),null);
});
