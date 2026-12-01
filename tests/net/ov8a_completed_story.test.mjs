import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeDocument} from './dom_stub.mjs';
import {createStoryUI} from '../../js/ui/story3.js';
test('reloaded notebook can select a claimed TOUR scene and retain it across authoritative renders',()=>{
 const priorWindow=globalThis.window;globalThis.window={dispatchEvent(){}};
 globalThis.location={hostname:'127.0.0.1',search:''};globalThis.document=makeDocument();
 const create=document.createElement;document.createElement=tag=>{const e=create(tag);e.replaceChildren=()=>{for(const c of [...e.children])e.removeChild(c);};return e;};
 const proto=Object.getPrototypeOf(document.body);proto.prepend=function(e){this.insertBefore(e,this.firstChild);};
 const read=name=>JSON.parse(fs.readFileSync(new URL(`../../content/dot3q/${name}.json`,import.meta.url),'utf8'));
 const main=read('main').quests,side=read('side').quests[0],progress=main.map(q=>({questId:q.id,version:q.version,status:'claimed',choices:{definition:q}}));
 const before=JSON.stringify(progress),ctx={dayNight:{hours:19,clockString:'19:00'},pState:{pos:{x:20,z:68}},signs:[],quest3Content:{npcs:read('npcs')}};
 const ui=createStoryUI({ctx,host:document.body,qnet:{},catalog:()=>[side],progress:()=>progress,receive(){assert.fail('read-only selection must not mutate progress');},refresh(){},lang:()=> 'vi'});
 try{
  ui.show();assert.equal(ui.element.dataset.questId,side.id);
  const choice=ui.element.descendants().find(e=>e.dataset?.storySelect==='quest'&&e.dataset.questId==='story.6.3');
  assert.ok(choice,'completed TOUR remains an available scene button');choice.onclick();
  for(let i=0;i<3;i++){ui.render();assert.equal(ui.element.dataset.questId,'story.6.3');assert.equal(ui.element.dataset.status,'claimed');}
  ctx.mountStory(document.body);assert.equal(ui.element.dataset.questId,'story.6.3');
  const next=ui.element.children.find(e=>e.dataset?.storyAction==='next');
  assert.ok(next,'a completed TOUR can open an available side quest');
  next.onclick({stopPropagation(){}});
  for(let i=0;i<3;i++){ui.render();assert.equal(ui.element.dataset.questId,side.id,'explicit Next replaces the retained completed-scene request');}
  ctx.mountStory(document.body);assert.equal(ui.element.dataset.questId,side.id);
  assert.equal(JSON.stringify(progress),before);
 }finally{ui.destroy();globalThis.window=priorWindow;}
});

test('explicit scene survives an initially empty authoritative catalog',()=>{
 const priorWindow=globalThis.window;globalThis.window={dispatchEvent(){}};
 globalThis.location={hostname:'127.0.0.1',search:''};globalThis.document=makeDocument();
 const create=document.createElement;document.createElement=tag=>{const e=create(tag);e.replaceChildren=()=>{for(const c of [...e.children])e.removeChild(c);};return e;};
 const proto=Object.getPrototypeOf(document.body);proto.prepend=function(e){this.insertBefore(e,this.firstChild);};
 const read=name=>JSON.parse(fs.readFileSync(new URL(`../../content/dot3q/${name}.json`,import.meta.url),'utf8'));
 const target=read('main').quests.find(q=>q.id==='story.6.3');
 const progress=[{questId:target.id,version:target.version,status:'claimed',choices:{definition:target}}];let catalog=[];
 const ctx={dayNight:{hours:19,clockString:'19:00'},pState:{pos:{x:20,z:68}},signs:[],quest3Content:{npcs:read('npcs')}};
 const ui=createStoryUI({ctx,host:document.body,qnet:{},catalog:()=>catalog,progress:()=>progress,receive(){assert.fail('read-only selection must not mutate progress');},refresh(){},lang:()=> 'vi'});
 try{ui.show('story.6.3');ui.render();catalog=[target];ui.render();assert.equal(ui.element.dataset.questId,'story.6.3');assert.equal(ui.element.dataset.status,'claimed');}
 finally{ui.destroy();globalThis.window=priorWindow;}
});

test('Next scene replaces an explicit notebook selection without changing saved progress',()=>{
 const priorWindow=globalThis.window;globalThis.window={dispatchEvent(){}};
 globalThis.location={hostname:'127.0.0.1',search:''};globalThis.document=makeDocument();
 const create=document.createElement;document.createElement=tag=>{const e=create(tag);e.replaceChildren=()=>{for(const c of [...e.children])e.removeChild(c);};return e;};
 const proto=Object.getPrototypeOf(document.body);proto.prepend=function(e){this.insertBefore(e,this.firstChild);};
 const read=name=>JSON.parse(fs.readFileSync(new URL(`../../content/dot3q/${name}.json`,import.meta.url),'utf8'));
 const main=read('main').quests,target=main.find(q=>q.id==='story.1.1');
 const progress=[{questId:target.id,version:target.version,status:'claimed',choices:{definition:target}}],before=JSON.stringify(progress);
 const ctx={dayNight:{hours:19,clockString:'19:00'},pState:{pos:{x:20,z:68}},signs:[],quest3Content:{npcs:read('npcs')}};
 const ui=createStoryUI({ctx,host:document.body,qnet:{},catalog:()=>main,progress:()=>progress,receive(){assert.fail('scene navigation must not mutate progress');},refresh(){},lang:()=> 'vi'});
 try{
  ui.show('story.1.1');assert.equal(ui.element.dataset.status,'claimed');
  const next=ui.element.children.find(e=>e.dataset?.storyAction==='next');assert.ok(next);next.onclick({stopPropagation(){}});
  for(let i=0;i<3;i++){ui.render();assert.equal(ui.element.dataset.questId,'story.1.2');}
  ctx.mountStory(document.body);assert.equal(ui.element.dataset.questId,'story.1.2');assert.equal(JSON.stringify(progress),before);
  ctx.mountStory(document.body,{tab:'daily',questId:'story.1.1'});
  assert.equal(ui.element.dataset.questId,'story.1.1','View quest selects the requested scene through the shared mount');
  assert.equal(JSON.stringify(progress),before,'deep-link selection never mutates saved progress');
 }finally{ui.destroy();globalThis.window=priorWindow;}
});
