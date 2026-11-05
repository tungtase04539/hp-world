import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadTables} from './harness.mjs';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {canSellFood,advanceRecipeLearning} from '../../js/shared/v2/jobs/food/recipes.js';
import {importSeen,confirmEntry,FOOD_STAMPS} from '../../js/shared/v2/so.js';
const read=p=>JSON.parse(readFileSync(new URL('../../'+p,import.meta.url),'utf8'));
const catalog=createFoodCatalog({...loadTables(undefined,['foods','recipes','shops']),details:read('content/v2/jobs_food.json'),soFood:read('content/v2/so/am_thuc.json')});
const empty=()=>({entries:{}}),f=catalog.byFood.banh_da_cua;
const ev=(stage,atMs,food=f)=>({foodId:food.id,stage,npcId:stage==='learn'?food.teacher:food.seller??'n01_linh',atMs,verified:true});
const apply=(state,event)=>{const r=advanceRecipeLearning(catalog,state,event);assert.equal(r.ok,true,JSON.stringify(r));assert.ok(Object.isFrozen(r));assert.ok(Object.isFrozen(r.state));return r.state;};

test('G4a find → taste → learn uses G0 stamps, preserves unrelated data and enables selling only at completion',()=>{
 let s=structuredClone(importSeen(empty(),['so.landmarks.a','so.am_thuc.mon29'],0));
 s.entries['so.landmarks.a'].annotation={retained:true};s.extra={retained:true};
 const other=structuredClone(s.entries);
 assert.equal(canSellFood(catalog,s,f.id),false);
 for(const [i,stage] of ['find','taste','learn'].entries()){
  const before=s;s=apply(s,ev(stage,100+i));assert.notEqual(s,before);
  assert.equal(s.entries[f.soId].stamps[FOOD_STAMPS[i]],100+i);
  assert.equal(canSellFood(catalog,s,f.id),i===2);
  assert.deepEqual(s.entries['so.landmarks.a'],other['so.landmarks.a']);assert.deepEqual(s.entries['so.am_thuc.mon29'],other['so.am_thuc.mon29']);
 }
 let g=importSeen(empty(),['so.landmarks.a','so.am_thuc.mon29'],0);
 for(const [i,kind] of ['find','taste','cook'].entries())g=confirmEntry(g,f.soId,{kind,stamp:FOOD_STAMPS[i],atMs:100+i,serverConfirmed:true});
 for(const key of ['id','page','state','seenAt','confirmedAt','stamps'])assert.deepEqual(s.entries[f.soId][key],g.entries[f.soId][key]);
 assert.deepEqual(s.extra,{retained:true});
});

test('G4a requires verified matching seller/teacher proof before every transition and replay',()=>{
 for(const stage of ['find','taste','learn']){
  let s=empty();if(stage!=='find')s=apply(s,ev('find',20));if(stage==='learn')s=apply(s,ev('taste',30));
  for(const bad of [{...ev(stage,40),verified:false},{...ev(stage,40),verified:undefined},{...ev(stage,40),npcId:'wrong'},{...ev(stage,40),atMs:-1},{...ev(stage,40),atMs:NaN},{...ev(stage,40),atMs:1.5}]){
   const copy=structuredClone(s),r=advanceRecipeLearning(catalog,s,bad);assert.equal(r.ok,false);assert.deepEqual(s,copy);
  }
  s=apply(s,ev(stage,40));assert.equal(advanceRecipeLearning(catalog,s,{...ev(stage,90),npcId:'wrong'}).ok,false);
 }
 for(const stage of ['taste','learn'])assert.equal(advanceRecipeLearning(catalog,empty(),ev(stage,30)).ok,false);
 assert.equal(advanceRecipeLearning(catalog,apply(empty(),ev('find',30)),ev('taste',29)).ok,false);
 const tasted=apply(apply(empty(),ev('find',30)),ev('taste',40));assert.equal(advanceRecipeLearning(catalog,tasted,ev('learn',39)).ok,false);
 assert.equal(advanceRecipeLearning(catalog,empty(),{...ev('find',0),stage:'cook'}).ok,false);
});

test('G4a same-stage replay is immutable, retains original times, and alias learning is equivalent',()=>{
 const dish=catalog.byFood.banh_cuon;let a=empty(),b=empty();
 for(const [i,stage]of ['find','taste','learn'].entries()){
  a=apply(a,ev(stage,i,dish));b=apply(b,{...ev(stage,i,dish),foodId:'dish_slot_13'});assert.deepEqual(a,b);
  const r=advanceRecipeLearning(catalog,a,ev(stage,100+i,dish));assert.equal(r.ok,true);assert.equal(r.replayed,true);assert.deepEqual(r.state,a);
 }
 assert.equal(canSellFood(catalog,a,'dish_slot_13'),true);assert.equal(canSellFood(catalog,a,'banh_cuon'),true);
 for(const stage of ['find','taste','learn']){const r=advanceRecipeLearning(catalog,a,ev(stage,200,dish));assert.equal(r.replayed,true);assert.deepEqual(r.state,a);}
 // Null seller accepts a verified NPC; a teacher remains mandatory for the lesson.
 assert.equal(advanceRecipeLearning(catalog,empty(),{...ev('find',0,dish),npcId:null}).ok,false);
 assert.equal(advanceRecipeLearning(catalog,empty(),{...ev('find',0,dish),npcId:'n99_guest'}).ok,true);
});

test('G4a imported seen marks and malformed/backward stamps never authorize selling',()=>{
 const seen=importSeen(empty(),[f.soId],0);assert.equal(canSellFood(catalog,seen,f.id),false);
 const forged=structuredClone(seen);forged.entries[f.soId].stamps={tim:1,nem:2,hoc:3};assert.equal(canSellFood(catalog,forged,f.id),false);
 let importedLater=importSeen(empty(),[f.soId],100);
 for(const [i,stage]of ['find','taste','learn'].entries())importedLater=apply(importedLater,ev(stage,10+i));
 assert.equal(canSellFood(catalog,importedLater,f.id),true);
 for(const stamps of [{tim:0,nem:1},{tim:0,nem:1,hoc:-1},{tim:0,nem:NaN,hoc:2},{tim:0,nem:2,hoc:1},{tim:0,nem:1,hoc:1.5}]){
  const s={entries:{[f.soId]:{id:f.soId,page:'am_thuc',state:'confirmed',seenAt:0,confirmedAt:0,stamps}}};assert.equal(canSellFood(catalog,s,f.id),false);
 }
 for(const id of ['missing','constructor',null])assert.equal(canSellFood(catalog,seen,id),false);
 for(const state of [null,{},[],{entries:null}]){assert.equal(canSellFood(catalog,state,f.id),false);assert.equal(advanceRecipeLearning(catalog,state,ev('find',1)).ok,false);}
});
