import test from 'node:test';
import assert from 'node:assert/strict';
import {QUEST_TABS,questTab,inQuestTab,stampSelection} from '../js/phone/quest-model.js';
test('HUD and legacy deep links land in a valid quest view',()=>{
 assert.deepEqual(QUEST_TABS,['tour','daily','optional']);
 for(const input of [{},{story:true},{section:'resident'},{step:'walk'},{tab:'unknown'}])assert.equal(questTab(input),'tour');
 assert.equal(questTab({tab:'daily'}),'daily');assert.equal(questTab({tab:'optional'}),'optional');
});
test('every live quest kind keeps a destination in the three-tab app',()=>{
 for(const kind of ['main','side','daily','weekly','season','achievement','collection']){
  const hits=QUEST_TABS.filter(tab=>inQuestTab({kind},tab));assert.equal(hits.length,1,kind);
  assert.equal(hits[0],kind==='main'?'tour':kind==='daily'?'daily':'optional');
 }
});
test('album selection follows the next stop and never invents ownership',()=>{
 const catalog=[{id:'opera'},{id:'food'},{id:'lake'}],owned=['opera'];const before=JSON.stringify(owned);
 assert.equal(stampSelection(catalog,owned).id,'food');assert.equal(stampSelection(catalog,owned,'opera').id,'opera');
 assert.equal(stampSelection(catalog,owned,'unknown').id,'food');assert.equal(stampSelection(catalog,['opera','food','lake']).id,'opera');
 assert.equal(stampSelection([],[]),undefined);assert.equal(JSON.stringify(owned),before);
});
