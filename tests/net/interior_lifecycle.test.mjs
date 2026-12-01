import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {runScenario} from './fixtures/nx06/harness.mjs';

// Execute the real room controller; replace only rendering/import dependencies.
const source=fs.readFileSync(new URL('../../js/interior/index.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'');
const prelude=`
// PUBFIX1 M06: retain the real content/moderation dependencies in the controller harness.
import {contentTable,contentText,userText,uiJoin,uiFormat,setUiText,isUiText,uiPlain} from '${new URL('../../js/shared/ui_text.js',import.meta.url).href}';
import {checkBoardText} from '${new URL('../../js/shared/board_text.js',import.meta.url).href}';
const LABELS_JSON=${fs.readFileSync(new URL('../../content/dot3q/interior_labels.json',import.meta.url),'utf8')};
export const harness={current:null};
const getV2Enabled=()=>false;
const createShop4Scene=()=>{throw Error('shop4 must not run in legacy mall scenarios');};
const mountClubRoom=()=>{},readSoloFunds=()=>({balance:0}),mountTourBreakfast=()=>{},playArcade=()=>{},
createRoomScene=(...args)=>harness.current.createRoomScene(...args),
createEntrances=(...args)=>harness.current.createEntrances(...args),
placeById=()=>null,MALL_ZONES=[],GOODS=[],ARCADE={},
addInteraction=(...args)=>harness.current.addInteraction(...args),on=(...args)=>harness.current.on(...args),
closePhone=()=>{},openPhone=()=>{};
`;
const controller=await import('data:text/javascript;base64,'+Buffer.from(prelude+source).toString('base64'));
const place={id:'mall',kind:'mall',x:0,z:0,label:'Mall'};
const snapshot=()=>({location:'mall',roomId:1,cell:0,shard:0,people:[{account_id:'a',display_name:'A',x:2,z:7,cell:0}],items:[],messages:[]});
const options={timeout:5000,concurrency:false};
test('a join waits for an outstanding leave instead of being deleted by its late response',options,async t=>{
 let leaving,present=false;
 await runScenario(t,controller,async b=>{if(b.action==='leave'){await leaving.promise;present=false;return {ok:true,data:{left:true}};}present=true;return {ok:true,data:snapshot()};},async s=>{
  leaving=s.defer('first leave response');
  await s.wait(s.run('initial enter',()=>s.api.enter(place)));
  const left=s.run('leave',()=>s.api.leave()),joined=s.run('reenter',()=>s.api.enter(place));
  await s.pause(20);assert.deepEqual(s.actions,['join','leave']);leaving.resolve();
  await s.wait(Promise.all([left,joined]));assert.equal(present,true);assert.equal(s.api.snapshot.location,'mall');
 });
});
test('temporary offline poll preserves the room; expired presence rejoins through authority',options,async t=>{
 let failure=null;
 await runScenario(t,controller,async b=>b.action==='poll'&&failure?{ok:false,error:failure}:{ok:true,data:snapshot()},async s=>{
  await s.wait(s.run('initial enter',()=>s.api.enter(place)));const before=s.api.snapshot;
  failure='offline';await s.wait(s.tick());
  assert.equal(s.api.active,true);assert.equal(s.api.snapshot,before);assert.equal(s.actions.includes('leave'),false);
  failure='not_in_room';await s.wait(s.tick());assert.deepEqual(s.actions,['join','poll','poll','join']);
  assert.equal(s.api.snapshot.location,'mall');assert.equal(s.wire.at(-1).location,place.id);
 });
});
test('revoked access closes the room and never rejoins; account changes cannot restore it',options,async t=>{
 let failure=null;
 await runScenario(t,controller,async b=>b.action==='poll'&&failure?{ok:false,error:failure}:{ok:true,data:snapshot()},async s=>{
  s.expectedToasts=['Only members and invited guests can enter the headquarters.','account_changed'];
  await s.wait(s.run('initial enter',()=>s.api.enter(place)));failure='club_access_denied';await s.wait(s.tick());
  assert.equal(s.api.active,false);assert.deepEqual(s.actions,['join','poll','leave']);
  await s.wait(s.run('enter before account switch',()=>s.api.enter(place)));s.account('b');failure='not_in_room';
  await s.wait(s.tick());assert.equal(s.api.active,false);assert.equal(s.actions.filter(a=>a==='join').length,2);
  assert.equal(s.wire.at(-1).expectedAccount,'a');
  s.api.prefetch(place); // Also exercise pagehide disposal of a cached, unentered view.
 });
});
test('an obsolete poll cannot replace a newly joined room',options,async t=>{
 let old,pending=false;
 await runScenario(t,controller,async b=>b.action==='poll'&&pending?old.promise:{ok:true,data:b.action==='leave'?{left:true}:snapshot()},async s=>{
  old=s.defer('obsolete poll response',{ok:false,error:'offline'});
  await s.wait(s.run('initial enter',()=>s.api.enter(place)));pending=true;const poll=s.tick();
  await s.pause(0);assert.equal(s.actions.at(-1),'poll');
  const left=s.run('leave',()=>s.api.leave()),joined=s.run('reenter',()=>s.api.enter(place));
  old.resolve({ok:true,data:{...snapshot(),location:'obsolete'}});
  await s.wait(Promise.all([poll,left,joined]));assert.equal(s.api.snapshot.location,'mall');
 });
});
