import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateQuest,chooseDialogue} from '../js/shared/quest3.js';
import {migrateStory30} from '../js/shared/story30.js';
import {STORY_BRANCHES,unlocked} from '../js/shared/talent/core.js';
import {interiorPlaces} from '../js/shared/interior.js';
import {TOUR_RIDES} from '../js/shared/tour_rides.js';
import {inQuanZone} from '../js/shared/quan.js';
const read=n=>JSON.parse(fs.readFileSync(new URL('../content/'+n+'.json',import.meta.url),'utf8'));
const quests=read('dot3q/main').quests,dialogues=read('dot3q/dialogues').dialogues;
test('market host remains inside the real selling zone',()=>{
 const host=read('dot3q/npcs').npcs.find(n=>n.id==='tour_thoa');
 assert.ok(inQuanZone(host.publicPoint.x,host.publicPoint.z));
 for(const id of ['story.5.1','story.5.2','story.5.3']){const p=host.sceneAnchors[id];assert.ok(inQuanZone(p.x,p.z));}
});
test('18 tour scenes retain stable milestones and zero rewards; every dialogue edge resolves',()=>{
 assert.equal(quests.length,18);
 for(let c=1;c<=6;c++)for(let s=1;s<=3;s++)assert.ok(quests.find(q=>q.id===`story.${c}.${s}`));
 for(const q of quests){assert.equal(q.version,33);assert.deepEqual(q.rewards,{});assert.deepEqual(validateQuest(q),{ok:true,errors:[]});for(const s of q.steps)if(s.dialogueId){const d=dialogues.find(d=>d.id===s.dialogueId);assert.ok(d);for(const n of d.nodes)for(const o of n.options){const chosen=chooseDialogue(d,n.id,o.id);assert.ok(chosen);if(chosen.next)assert.ok(d.nodes.find(n=>n.id===chosen.next));}}}
 assert.ok(!dialogues.some(d=>d.id.startsWith('dialogue.v2.')));
});
test('all seven stamps and twelve facts are wired once, with manual Quán Hoa and finale',()=>{
 const steps=quests.flatMap(q=>q.steps), stamps=read('tour/stamps').stamps,facts=read('tour/facts').facts;
 for(const s of stamps)assert.equal(steps.filter(x=>x.eventId===s.id||x.event==='hp3d:stamp-added'&&x.match.id===s.id).length,1);
 for(const f of facts)assert.equal(steps.filter(x=>x.kind==='fact'&&x.eventId===f.id).length,1);
 assert.equal(stamps.length,7);assert.equal(facts.length,12);
 assert.ok(!facts.find(f=>f.id==='fact.quanhoa.1').text.vi.includes('1944'));
 assert.ok(steps.some(s=>s.kind==='intro'&&s.force&&s.shot==='finale'));
 assert.equal(steps.filter(s=>s.event==='hp3d:tour-ride-done').length,3);
});
test('chapter upgrade preserves completed receipts and removes unfinished V2 chapter',()=>{
 const data={'story.1.1':{questId:'story.1.1',version:32,status:'claimed'},'story.1.3':{questId:'story.1.3',version:32,status:'claimed'},'story.2.1':{questId:'story.2.1',version:32,status:'active'}};
 assert.deepEqual(Object.keys(migrateStory30(data)),['story.1.1','story.1.3']);
 assert.equal(migrateStory30({'story.2.1':{questId:'story.2.1',version:33,status:'active'}})['story.2.1'].version,33);
});
test('new local guides have actual NPC4 roles and indoor door matches shared authority',()=>{
 const npcs=read('dot3q/npcs').npcs.filter(n=>n.id.startsWith('tour_')),roles=read('npc4/expand');assert.equal(npcs.length,7);
 for(const n of npcs){assert.ok(roles.roles.find(r=>r.id===roles.storyRole[n.id]));assert.ok(Object.keys(n.sceneAnchors).length);}
 const door=interiorPlaces().find(p=>p.storyId==='tour_breakfast');assert.equal(door.id,read('tour/places').breakfast.id);assert.equal(door.type,'BÁNH ĐA CUA');
 assert.deepEqual(Object.values(TOUR_RIDES).map(r=>r.quest),['story.4.1','story.6.1','story.6.2']);
});
test('talent chapter mapping opens all eight branches exactly once',()=>{
 assert.deepEqual(STORY_BRANCHES['story.2.3.claimed'],['arts']);assert.deepEqual(STORY_BRANCHES['story.5.3.claimed'],['craft']);assert.deepEqual(STORY_BRANCHES['story.6.3.claimed'],['sport']);assert.equal(unlocked(Object.keys(STORY_BRANCHES)).length,8);
});
