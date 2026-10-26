import test from 'node:test';
import assert from 'node:assert/strict';
import {validateQuest,advance} from '../js/shared/quest3.js';
import {storyIntent,storyPlayable,pinStoryDialogues} from '../js/shared/story3.js';
import {TOUR_STEP_KINDS,validTourStep} from '../js/shared/tour_steps.js';
import {createTourStepRunner} from '../js/ui/tour_steps.js';
import {createQuestIntentQueue} from '../js/net/quest_intents.js';
import {tourSceneAnchor} from '../js/shared/tour_anchors.js';
import {storyStartTarget,tourStepEvents} from '../js/shared/tour_steps.js';
const text={vi:'QA',en:'QA'};
export const fixture=()=>({id:'story.1.1',version:33,kind:'main',status:'live',phase:'personal',giver:{npcId:'linh_sang'},title:text,summary:text,requires:{},repeat:{mode:'once'},rewards:{},steps:TOUR_STEP_KINDS.map((kind,i)=>({id:`s${i}`,kind,text,...(['intro','stamp','fact'].includes(kind)?{eventId:'opera'}:kind==='event'?{event:'hp3d:photo-taken',match:{landmarkId:'opera'}}:{})}))});
test('all tour kinds validate, select pinned actions and reduce to done',()=>{
 const q=fixture();assert.deepEqual(validateQuest(q),{ok:true,errors:[]});assert.equal(storyPlayable(q),true);
 let p={questId:q.id,version:33,status:'active',stepId:'s0',choices:{},eventIds:[],counters:{}};
 for(const step of q.steps){const action=storyIntent(q,p,{kind:step.kind});assert.equal(action.kind,step.kind);assert.equal(action.target,undefined);p=advance(q,p,{kind:action.kind,target:action.target,eventId:step.id,serverAt:1}).progress;}
 assert.equal(p.status,'done');
});
test('tour schema rejects unsafe event names, missing IDs and invalid match values',()=>{
 for(const s of [{kind:'intro'},{kind:'event',event:'click'},{kind:'fact',eventId:'opera',waitFor:'click'},{kind:'event',event:'hp3d:test',match:{x:{}}},{kind:'talk',event:'hp3d:test'}])assert.equal(validTourStep(s),false);
});
test('opening cinematic has no implicit NPC gate; explicit targets and finale detail survive',()=>{
 const q=fixture();assert.equal(storyStartTarget(q),undefined);q.steps[0].target={landmarkId:'opera',radiusM:4};assert.deepEqual(storyStartTarget(q),q.steps[0].target);
 assert.deepEqual(tourStepEvents({kind:'intro',eventId:'opera',force:true,shot:'finale'}).detail,{id:'opera',force:true,shot:'finale'});
 assert.deepEqual(tourSceneAnchor([{id:'tour_toan',sceneAnchors:{'story.1.1':{x:-23.49,z:107.5}}}],'tour_toan','story.1.1'),{x:-23.49,z:107.5,reachable:true});
});
test('several talk steps select distinct pinned dialogues instead of reopening the first conversation',()=>{
 const q=fixture();q.steps=[{id:'a',kind:'talk',text,dialogueId:'dialogue.a'},{id:'b',kind:'talk',text,dialogueId:'dialogue.b'}];
 const definitions=['a','b'].map(id=>({id:'dialogue.'+id,entry:'n',nodes:[{id:'n',text,options:[{id:'next',text,next:null}]}]}));
 const choices={dialogueDefinitions:pinStoryDialogues(q,definitions)};definitions[1].entry='changed';
 let p={questId:q.id,version:33,status:'active',stepId:'a',choices,eventIds:[],counters:{}};
 let action=storyIntent(q,p,{kind:'talk'});assert.equal(action.choices.dialogueDefinition.id,'dialogue.a');
 p={...p,choices:action.choices};action=storyIntent(q,p,{kind:'choice',optionId:'next'});assert.equal(action.dialogueOnly,undefined);
 p={...p,stepId:'b',choices:action.choices};action=storyIntent(q,p,{kind:'talk'});assert.equal(action.choices.dialogueDefinition.id,'dialogue.b');assert.equal(action.choices.dialogue.nodeId,'n');
});
test('synchronous ACK, exact ID match, rerender, retry and cleanup',()=>{
 const target=new EventTarget();let completed=0,requests=0;
 target.addEventListener('hp3d:stamp',()=>{requests++;target.dispatchEvent(new CustomEvent('hp3d:stamp-added',{detail:{id:'wrong'}}));target.dispatchEvent(new CustomEvent('hp3d:stamp-added',{detail:{id:'opera'}}));});
 const runner=createTourStepRunner({target,complete:()=>completed++}),step={kind:'stamp',eventId:'opera'};
 const state=runner.bind('a',step);assert.equal(runner.bind('a',step),state);state.start();assert.equal(completed,1);assert.equal(state.ready,true);state.start();assert.equal(requests,1);assert.equal(completed,2);
 runner.bind('b',{kind:'fact',eventId:'opera'}).start();runner.clear();target.dispatchEvent(new CustomEvent('hp3d:fact-card-closed',{detail:{id:'opera'}}));assert.equal(completed,2);
});
test('event-only waits for matching future event; postcard dispatch needs no invented ACK',()=>{
 const target=new EventTarget();let n=0,opened=0;target.addEventListener('hp3d:postcard-open',()=>opened++);
 const runner=createTourStepRunner({target,complete:()=>n++});runner.bind('event',{kind:'event',event:'hp3d:phone-open',match:{app:'maps'}});
 target.dispatchEvent(new CustomEvent('hp3d:phone-open',{detail:{app:'photo'}}));assert.equal(n,0);
 target.dispatchEvent(new CustomEvent('hp3d:phone-open',{detail:{app:'maps'}}));assert.equal(n,1);
 runner.bind('postcard',{kind:'postcard'}).start();assert.equal(opened,1);assert.equal(n,2);runner.destroy();
});
test('intent queue serializes revision owners, retries only definitive stale rejection once',async()=>{
 let active=0,max=0,n=0;const send=createQuestIntentQueue(async()=>{active++;max=Math.max(max,active);await new Promise(r=>setTimeout(r,2));active--;return ++n===1?{status:409,error:'stale_revision'}:{ok:true};});
 assert.deepEqual(await Promise.all([send(),send()]),[{ok:true},{ok:true}]);assert.equal(max,1);assert.equal(n,3);
 let calls=0;const ambiguous=createQuestIntentQueue(async()=>{calls++;return {status:503,error:'unavailable'};});await ambiguous();assert.equal(calls,1);
 const stale=createQuestIntentQueue(async()=>{calls++;return {status:409,error:'stale_revision'};});await stale();assert.equal(calls,3);
});
