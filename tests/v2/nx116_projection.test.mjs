import test from 'node:test';
import assert from 'node:assert/strict';
import {contactDetails,npcContacts} from '../../js/npc80/contacts.js';
import {gameTime,vnDay} from '../../js/shared/v2/clock.js';
import {snapshot,record,T,ID} from './fixtures/nx116/snapshots.mjs';

const context={gameDay:gameTime(T).day,vnDay:vnDay(T),lang:'vi'};
const details=(s,ctx=context)=>contactDetails(s.records[0],s.relationship,ctx);

test('NX116 projection is immutable, pure and preserves the three-argument npcContacts contract',()=>{
  const s=snapshot({points:60}),before=structuredClone(s),r=details(s);
  assert.deepEqual(r,{gameDay:context.gameDay,vnDay:context.vnDay,talked:true,purchases:1,giftUsed:true,
    completedFavours:2,likesUnlocked:true,likes:['Trà sen','Cam tươi']});
  assert.equal(Object.isFrozen(r),true);assert.equal(Object.isFrozen(r.likes),true);
  assert.equal(Object.isFrozen(s.relationship),false,'projection does not freeze source state');assert.deepEqual(s,before);
  assert.deepEqual(npcContacts(s.records,s.relationship,[]),s.contacts);
  assert.equal(npcContacts.length,2,'optional profiles remains optional');
});

test('NX116 projection distinguishes missing/malformed day maps from a valid empty history',()=>{
  const row=()=>({points:60,talkDays:{},purchaseDays:{},giftDays:{}});
  const make=npcs=>({npcs,completions:{}});
  const empty=contactDetails(record,make({[ID]:row()}),context);
  assert.equal(empty.talked,false);assert.equal(empty.purchases,0);assert.equal(empty.giftUsed,false);assert.equal(empty.completedFavours,0);
  for(const state of [undefined,null,{},make({}),make({[ID]:{points:60}})]){
    const r=contactDetails(record,state,context);assert.equal(r.talked,null);assert.equal(r.purchases,null);assert.equal(r.giftUsed,null);
  }
  for(const [field,invalid]of [
    ['talkDays',false],['talkDays',{[context.gameDay]:false}],['talkDays',{'01':true}],
    ['purchaseDays',[]],['purchaseDays',{[context.gameDay]:-1}],['purchaseDays',{[context.gameDay]:4}],
    ['purchaseDays',{[context.gameDay]:1.5}],['purchaseDays',{[context.gameDay]:'1'}],['purchaseDays',{'bad':0}],
    ['giftDays',{'2026-02-30':true}],['giftDays',{[context.vnDay]:false}],
  ]){
    const entry=row();entry[field]=invalid;const r=contactDetails(record,make({[ID]:entry}),context);
    assert.equal(r[{talkDays:'talked',purchaseDays:'purchases',giftDays:'giftUsed'}[field]],null,field);
  }
  const corrupt=row();corrupt.purchaseDays={[(context.gameDay-1)]:9};
  assert.equal(contactDetails(record,make({[ID]:corrupt}),context).purchases,null,'malformed history is not a zero for the current day');
});

test('NX116 projection validates independent day keys and reads only the matching NPC and day',()=>{
  const s=snapshot({points:60}),row=s.relationship.npcs[ID];
  row.talkDays[context.gameDay-1]=true;row.purchaseDays[context.gameDay-1]=3;row.giftDays['2026-11-09']=true;
  s.relationship.npcs['npc.other']={points:140,talkDays:{[context.gameDay]:true},purchaseDays:{[context.gameDay]:3},giftDays:{[context.vnDay]:true}};
  assert.equal(details(s).purchases,1);
  const next=details(s,{...context,gameDay:context.gameDay+1});assert.equal(next.talked,false);assert.equal(next.purchases,0);assert.equal(next.giftUsed,true);
  const tomorrow=details(s,{...context,vnDay:'2026-11-11'});assert.equal(tomorrow.talked,true);assert.equal(tomorrow.purchases,1);assert.equal(tomorrow.giftUsed,false);
  for(const gameDay of [undefined,NaN,Infinity,1.1,'108']){
    const r=details(s,{...context,gameDay});assert.equal(r.gameDay,null);assert.equal(r.talked,null);assert.equal(r.purchases,null);assert.equal(r.giftUsed,true);
  }
  for(const vnDay of [undefined,null,NaN,'invalid','2026-02-30']){
    const r=details(s,{...context,vnDay});assert.equal(r.vnDay,null);assert.equal(r.giftUsed,null);assert.equal(r.talked,true);
  }
});

test('NX116 completed favour total accepts only exact global identities and rejects missing/malformed maps',()=>{
  const s=snapshot();s.relationship.npcs[ID].completions={decoy:'favour:'+ID};
  Object.assign(s.relationship.completions,{prefix:'favour:'+ID+':extra',other:'favour:npc.other',e:'event:'+ID});
  assert.equal(details(s).completedFavours,2);
  for(const completions of [undefined,null,[],{bad:1},{'':'favour:'+ID}]){
    s.relationship.completions=completions;assert.equal(details(s).completedFavours,null);
  }
  s.relationship.completions={};assert.equal(details(s).completedFavours,0);
});

test('NX116 likes gate is relationship-based and localized labels never fall back to raw tags',()=>{
  const s=snapshot();s.records[0].likes=[{tag:'raw-tag',vi:'Tên Việt',en:'English name'},
    {tag:'only-en',en:'English only'},{tag:'only-vi',vi:'Chỉ tiếng Việt'},{tag:'raw-only'},
    {tag:'blank-en',vi:'Dự phòng',en:''},null];
  assert.equal(details(s).likesUnlocked,false);assert.deepEqual(details(s).likes,[]);
  for(const points of [60,140,260]){
    s.relationship.npcs[ID].points=points;
    assert.deepEqual(details(s).likes,['Tên Việt','English only','Chỉ tiếng Việt','Dự phòng']);
    assert.deepEqual(details(s,{...context,lang:'en'}).likes,['English name','English only','Chỉ tiếng Việt','Dự phòng']);
  }
  for(const points of [undefined,NaN,-1,'60',59]){
    s.relationship.npcs[ID].points=points;assert.equal(details(s).likesUnlocked,false);assert.deepEqual(details(s).likes,[]);
  }
});
