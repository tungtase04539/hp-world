import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDocument} from '../../net/dom_stub.mjs';
import {mountGroupSession} from '../../../js/talent/group/view.js';
import {groupStepPlan} from '../../../server/src/game/talent/group/authority.js';
import {missionDefinitions} from '../../../content/talent/group/catalog.js';

for(const mission of missionDefinitions.filter(m=>m.steps[0].kind==='inventory')){
  test(`${mission.id}: actual session control selects the server inventory option`,async()=>{
    globalThis.document=makeDocument();
    const host=document.createElement('main'),sent=[];
    const step=mission.steps[0],plan=groupStepPlan({definitionId:mission.id},step);
    const view=mountGroupSession(host,{accountId:'trader',instance:{
      id:'mission-1',missionId:mission.id,state:'active',ownerId:'trader',
      members:[{accountId:'trader',roleId:'trade'}],nextStepId:step.id,stepPlan:plan,
    },sendIntent:async(kind,payload)=>{sent.push({kind,...payload});return {ok:true};}});
    host.querySelectorAll('button').find(b=>b.textContent==='Bắt tay làm').click();
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(sent,[{kind:'group_action',instanceId:'mission-1',actionId:'perform',
      payload:{stepId:step.id,targetId:plan.anchor.id,optionId:plan.options[0]}}]);
    assert.equal(sent[0].payload.optionId,'supplies');
    view.destroy();
  });
}

test('checkpoint control keeps the next authoritative target after departure',async()=>{
  globalThis.document=makeDocument();
  const mission=missionDefinitions.find(m=>m.id==='dinner'),step=mission.steps[1];
  const plan=groupStepPlan({definitionId:mission.id},step);
  for(const target of plan.route){
    const host=document.createElement('main'),sent=[];
    const view=mountGroupSession(host,{accountId:'driver',instance:{
      id:'mission-1',missionId:mission.id,state:'active',ownerId:'trader',
      members:[{accountId:'driver',roleId:'drive'}],nextStepId:step.id,stepPlan:plan,
      ...(target===plan.route[1]?{stepProgress:{nextTarget:target}}:{}),
    },sendIntent:async(kind,payload)=>{sent.push({kind,...payload});return {ok:true};}});
    host.querySelectorAll('button').find(b=>b.textContent==='Xác nhận chặng').click();
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(sent,[{kind:'group_action',instanceId:'mission-1',actionId:'checkpoint',
      payload:{stepId:step.id,targetId:target.id}}]);
    view.destroy();
  }
});
