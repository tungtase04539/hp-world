import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {storyIntent} from '../js/shared/story3.js';
import {story2Flags,story2Flag,setStory2Flag,story2ScenePoint} from '../js/shared/story2.js';
import {migrateStory30,storyFarewellRide} from '../js/shared/story30.js';
const read=n=>JSON.parse(fs.readFileSync(new URL(`../content/dot3q/${n}.json`,import.meta.url),'utf8'));
const quests=read('main').quests,dialogues=read('dialogues').dialogues;

test('V2 choice is durable and skips the unselected reaction across scene boundaries',()=>{
 const q=quests[0],d=dialogues.find(d=>d.id===q.dialogueId),node=d.nodes.find(n=>n.options.some(o=>o.effect?.value==='nghi_linh'));
 const p={questId:q.id,status:'active',stepId:'conversation',choices:{dialogueDefinition:d,dialogue:{stepId:'conversation',nodeId:node.id,target:q.steps[0].target}}};
 const result=storyIntent(q,p,{kind:'choice',optionId:node.options.find(o=>o.effect?.value==='nghi_linh').id},[],{});
 assert.equal(result.choices.flags.nghi_linh,true);assert.equal(result.choices.flags.tin_linh,false);
 assert.equal(d.nodes.find(n=>n.id===result.choices.dialogue.nodeId).when.localFlag,'nghi_linh');
 const flags=story2Flags([{questId:q.id,choices:result.choices}]);
 const final=dialogues.find(d=>d.id==='dialogue.v2.6.3');
 const before=final.nodes.find(n=>n.options.some(o=>final.nodes.find(x=>x.id===o.next)?.when?.localFlag==='tin_linh'));
 const end=quests.at(-1),saved={questId:end.id,status:'active',stepId:'conversation',choices:{dialogueDefinition:final,dialogue:{stepId:'conversation',nodeId:before.id,target:end.steps[0].target}}};
 const callback=storyIntent(end,saved,{kind:'choice',optionId:before.options[0].id},[],{state:{flags}});
 assert.equal(final.nodes.find(n=>n.id===callback.choices.dialogue.nodeId).when.localFlag,'nghi_linh');
 assert.equal(p.choices.flags,undefined,'pure reducer does not mutate persisted input');
});

test('V2 missing flags select the documented first variant, paired flags stay exclusive',()=>{
 assert.equal(story2Flag({},'food_banhda'),true);assert.equal(story2Flag({},'food_banhmi'),false);
 const flags=setStory2Flag(setStory2Flag({},'food_banhda'),'food_banhmi');
 assert.equal(flags.food_banhda,false);assert.equal(flags.food_banhmi,true);
 assert.equal(story2Flag({},'cau_it'),true);
});

test('V2 save upgrade retains chapter receipts and economic state, restarts incomplete v30',()=>{
 const rows={old:{questId:'story.1.1',version:30,status:'claimed'},receipt:{questId:'story.1.3',version:30,status:'claimed'},pending:{questId:'story.2.1',version:30,status:'active'},new:{questId:'story.3.1',version:32,status:'active'}};
 assert.deepEqual(Object.keys(migrateStory30(rows)),['old','receipt','new']);
 assert.deepEqual(migrateStory30(migrateStory30(rows)),migrateStory30(rows));
 assert.equal(storyFarewellRide({questId:'story.4.1',version:32,status:'claimed'}),'V2_3');
 assert.equal(storyFarewellRide({questId:'story.5.1',version:32,status:'claimed'}),'V2_4');
 assert.equal(storyFarewellRide({questId:'story.1.3',version:32,status:'claimed'}),null);
});

test('V2 physical acknowledgements exist at the narrative action, not an answer claiming it happened',()=>{
 const acks=dialogues.filter(d=>d.version===32).flatMap(d=>d.nodes.filter(n=>n.ack).map(n=>n.ack));
 for(const ack of ['coach:basic','seat:sat','food:eaten','photo:saved','phone:open:messages','map:destination','shuttle:round_end','photo:shown'])assert.ok(acks.includes(ack),ack);
 assert.deepEqual(story2ScenePoint('story.4.1'),story2ScenePoint('story.3.3'),'ride dialogue is spoken before boarding');
 assert.deepEqual(story2ScenePoint('story.5.1'),story2ScenePoint('story.4.3'));
 for(const q of quests)assert.deepEqual(q.rewards,{});
});
