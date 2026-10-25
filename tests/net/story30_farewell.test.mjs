import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeDocument} from './dom_stub.mjs';
import {createStoryUI} from '../../js/ui/story3.js';
test('claimed S30 farewell keeps ride and next controls after authority catalog drops it',()=>{
  const oldWindow=globalThis.window;globalThis.window={dispatchEvent(){}};
  globalThis.location={hostname:'127.0.0.1',search:''};globalThis.document=makeDocument();
  const create=document.createElement;document.createElement=tag=>{const e=create(tag);e.replaceChildren=()=>{for(const c of [...e.children])e.removeChild(c);};return e;};
  const proto=Object.getPrototypeOf(document.body);proto.prepend=function(e){this.insertBefore(e,this.firstChild);};
  const read=n=>JSON.parse(fs.readFileSync(new URL(`../../content/dot3q/${n}.json`,import.meta.url),'utf8'));
  const quests=read('main').quests,claimed=quests.find(q=>q.id==='story.1.3'),next=quests.find(q=>q.id==='story.2.1');
  const p={questId:claimed.id,version:30,status:'claimed',choices:{definition:claimed}};
  const ui=createStoryUI({host:document.body,ctx:{dayNight:{hours:10,clockString:'10:00'},pState:{pos:{x:20,z:68}},signs:[],quest3Content:{npcs:read('npcs')}},
    qnet:{},catalog:()=>[next],progress:()=>[p],receive(){},refresh(){},lang:()=> 'vi'});
  try{
    ui.show(claimed.id);assert.equal(ui.element.dataset.questId,claimed.id);
    const actions=ui.element.children.filter(e=>e.dataset?.storyAction).map(e=>e.dataset.storyAction);
    assert.ok(actions.includes('ride'));assert.ok(actions.includes('next'));assert.ok(!actions.includes('claim'));
    ui.element.children.find(e=>e.dataset?.storyAction==='next').onclick({stopPropagation(){}});
    assert.equal(ui.element.dataset.questId,next.id);
  }finally{ui.destroy();globalThis.window=oldWindow;}
});
