import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { photoPlugin } from '../../js/shared/v2/jobs/service/photo.js';
import { guidePlugin } from '../../js/shared/v2/jobs/service/guide.js';
import { SERVICE_DESIGN } from '../../js/shared/v2/jobs/service/design.js';

test('G6c all service rules remain pure and do not duplicate G2/economic owner expressions',()=>{
  for(const f of fs.readdirSync(new URL('../../js/shared/v2/jobs/service/',import.meta.url)).filter(f=>f.endsWith('.js'))){
    const s=fs.readFileSync(new URL(`../../js/shared/v2/jobs/service/${f}`,import.meta.url),'utf8');
    assert.doesNotMatch(s,/\b(?:document|window|fetch|localStorage)\b|node:|Date\.now|Math\.random/,f);
    if(f!=='design.js')assert.doesNotMatch(s,/\b(?:shiftPay|jobXp|groupMoneyBonus|dailyCap|u18Boost)\s*[=(]|(?:wallet|ledger|earnedPassive)\s*[.+\[]|\b(?:1500000|350000|50000000)\b/,f);
  }
});

test('G6c task APIs fail closed on malformed input, roles and mixed envelopes; all returned data frozen',()=>{
  for(const plugin of [photoPlugin,guidePlugin]){
    for(const seed of [null,{},[],Infinity,-1])assert.equal(plugin.makeTask(seed,'tho').ok,false);
    for(const rank of [null,'bad',{},3])assert.equal(plugin.makeTask(1,rank).ok,false);
    const task=plugin.makeTask('contract:stable','tho',{gameHour:7,soUnlocked:[]});assert.equal(Object.isFrozen(task),true);
    assert.equal(Object.isFrozen(task.tolerances),true);assert.equal(Object.isFrozen(task.grades),true);
    for(const t of [null,{},[],{kind:'tour_photo',task}])assert.equal(plugin.score([],t).valid,false);
    for(const events of [null,{},[],[{}]])assert.equal(plugin.score(events,task).valid,false);
    assert.deepEqual(task.validation,SERVICE_DESIGN.validation);
  }
});

test('G6c generation rejects nonfinite tuning, unsafe simulation grid and changed G2 byte/shift limits',()=>{
  for(const [plugin,ctx] of [[photoPlugin,{photoTuning:{previewFov:NaN}}],[photoPlugin,{photoTuning:{subjectRadiusM:Infinity}}],[guidePlugin,{guideTuning:{touristSpeedMps:[NaN,4]}}],[guidePlugin,{guideTuning:{stepMs:.1}}]]) {
    assert.equal(plugin.makeTask('invalid:data','tho',{gameHour:7,...ctx}).ok,false);
  }
  for(const plugin of [photoPlugin,guidePlugin]){
    const design=structuredClone(SERVICE_DESIGN);design.logEventBytes=10000;
    assert.equal(plugin.makeTask('wire:limit','tho',{gameHour:7,design}).ok,false);
    design.logEventBytes=SERVICE_DESIGN.logEventBytes;design.rows.find(r=>r.id===plugin.id).shiftMinutes=[0,100];
    assert.equal(plugin.makeTask('shift:limit','tho',{gameHour:7,design}).ok,false);
  }
});

test('G6c offer eligibility requires an injected hour or clock instant, never an assumed local noon',()=>{
  for(const plugin of [photoPlugin,guidePlugin]) assert.equal(plugin.makeTask('context:required','tho',{}).code,'invalid_context');
});
