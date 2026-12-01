import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeDocument} from './dom_stub.mjs';
import {createStoryUI} from '../../js/ui/story3.js';
import {storyFarewellRide, STORY_RIDES} from '../../js/shared/story30.js';
test('ride presentation requires a claimed chapter-end receipt with an existing next ride',()=>{
  for(const status of ['active','done','available']) assert.equal(storyFarewellRide({questId:'story.1.3',status}),null);
  for(const questId of ['story.1.1','story.1.2','story.5.3','story.6.3','side.1.3','story.01.3'])
    assert.equal(storyFarewellRide({questId,status:'claimed'}),null);
  assert.equal(storyFarewellRide(null),null);
});
for (const online of [false,true]) for (const version of [3,30]) for (let chapter=1;chapter<=4;chapter++) test(`claimed C${chapter} v${version} farewell survives ${online?'authority catalog omission':'solo upgrade'}`,()=>{
  const oldWindow=globalThis.window;globalThis.window={dispatchEvent(){}};
  globalThis.location={hostname:'127.0.0.1',search:''};globalThis.document=makeDocument();
  const create=document.createElement;document.createElement=tag=>{const e=create(tag);e.replaceChildren=()=>{for(const c of [...e.children])e.removeChild(c);};return e;};
  const proto=Object.getPrototypeOf(document.body);proto.prepend=function(e){this.insertBefore(e,this.firstChild);};
  const read=n=>JSON.parse(fs.readFileSync(new URL(`../../content/dot3q/${n}.json`,import.meta.url),'utf8'));
  const quests=read('main').quests,claimed={...quests.find(q=>q.id===`story.${chapter}.3`),version},next=quests.find(q=>q.id===`story.${chapter+1}.1`);
  if(version===3) claimed.giver={npcId:'legacy-meeting'};
  const p={questId:claimed.id,version,status:'claimed',choices:{definition:claimed}};
  const ui=createStoryUI({host:document.body,ctx:{dayNight:{hours:10,clockString:'10:00'},pState:{pos:{x:20,z:68}},signs:[],quest3Content:{npcs:read('npcs')}},
    qnet:online?{}:null,catalog:()=>online?[next]:[quests.find(q=>q.id===claimed.id),next],progress:()=>[p],receive(){},refresh(){},lang:()=> 'en'});
  const before=JSON.stringify(p);
  try{
    ui.show(claimed.id);assert.equal(ui.element.dataset.questId,claimed.id);
    const actions=ui.element.children.filter(e=>e.dataset?.storyAction).map(e=>e.dataset.storyAction);
    assert.ok(actions.includes('ride'));assert.ok(actions.includes('next'));assert.ok(!actions.includes('claim'));
    const pickup=read('npcs').npcs.find(n=>n.id===STORY_RIDES[storyFarewellRide(p)][0]);
    assert.ok(ui.element.children.some(e=>e.textContent?.startsWith(`Ride pickup: ${pickup.name.en}`)));
    assert.equal(JSON.stringify(p),before,'presentation must preserve the receipt');
    ui.element.children.find(e=>e.dataset?.storyAction==='next').onclick({stopPropagation(){}});
    assert.equal(ui.element.dataset.questId,next.id);
  }finally{ui.destroy();globalThis.window=oldWindow;}
});
