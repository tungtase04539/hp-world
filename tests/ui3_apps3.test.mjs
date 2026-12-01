import test from 'node:test';
import assert from 'node:assert/strict';
import {appTabs} from '../js/ui3/apps3.js';

test('app tabs preserve selected semantics and keyboard wrap, skipping disabled views',()=>{
 const previous=globalThis.document;
 let selected='tree';
 const buttons=['tree','group','profile'].map(page=>({
  dataset:{page},attributes:{},disabled:page==='group',
  setAttribute(key,value){this.attributes[key]=value;},
  focus(){globalThis.document.activeElement=this;},
  click(){selected=this.dataset.page;appTabs(nav,selected);}
 }));
 const nav={classList:{add(){}},dataset:{appTabs:'talents'},isConnected:true,attributes:{},
  setAttribute(key,value){this.attributes[key]=value;},querySelectorAll:()=>buttons};
 globalThis.document={activeElement:buttons[0]};
 try{
  appTabs(nav,selected);
  assert.equal(nav.attributes.role,'tablist');
  assert.deepEqual(buttons.map(b=>[b.attributes.role,b.attributes['aria-selected'],b.tabIndex]),[
   ['tab','true',0],['tab','false',-1],['tab','false',-1]
  ]);
  let prevented=0;
  const key=key=>nav.onkeydown({key,preventDefault(){prevented++;}});
  key('ArrowRight');assert.equal(selected,'profile');assert.equal(document.activeElement,buttons[2]);
  key('ArrowRight');assert.equal(selected,'tree');
  key('ArrowLeft');assert.equal(selected,'profile');
  key('Home');assert.equal(selected,'tree');
  key('End');assert.equal(selected,'profile');
  key('Enter');assert.equal(prevented,5);
 }finally{globalThis.document=previous;}
});

test('keyboard focus follows the replaced Club navigation after a render',()=>{
 const previous=globalThis.document;let focused;
 const fresh={dataset:{page:'members'},focus(){focused='members';}};
 const nav={classList:{add(){}},dataset:{appTabs:'club'},isConnected:true,setAttribute(){},
  querySelectorAll:()=>buttons};
 const buttons=['home','members'].map(page=>({dataset:{page},setAttribute(){},
  click(){nav.isConnected=false;},focus(){throw Error('stale tab');}}));
 globalThis.document={activeElement:buttons[0],querySelector:selector=>{
  assert.equal(selector,'[data-app-tabs="club"]');return {querySelectorAll:()=>[fresh]};
 }};
 try{appTabs(nav,'home');nav.onkeydown({key:'ArrowRight',preventDefault(){}});assert.equal(focused,'members');}
 finally{globalThis.document=previous;}
});
