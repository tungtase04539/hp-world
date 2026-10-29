import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

class Element {
  constructor(tag){this.tagName=tag;this.children=[];this.style={};this.dataset={};this.attrs={};this.events={};this.isConnected=true;}
  append(...items){this.children.push(...items);}
  setAttribute(k,v){this.attrs[k]=v;}
  addEventListener(k,fn){(this.events[k]||=[]).push(fn);}
  showModal(){this.open=true;}
  close(){this.open=false;}
  remove(){this.isConnected=false;}
  focus(){this.focused=true;}
  replaceChildren(...items){this.children=items;}
}

test('street overlay puts phone away, blocks world, Escape/minimize never leave the server game, and routes out safely',async()=>{
  const previous={document:globalThis.document,CustomEvent:globalThis.CustomEvent,MutationObserver:globalThis.MutationObserver,deps:globalThis.__actDeps};
  const calls=[],focus=new Element('button'),body=new Element('body'),head=new Element('head');
  globalThis.document={activeElement:focus,documentElement:{lang:'vi'},head,body,createElement:tag=>new Element(tag),createTextNode:text=>({textContent:text}),getElementById:()=>null,dispatchEvent:event=>calls.push(event.type)};
  globalThis.MutationObserver=class{observe(){}disconnect(){}};
  globalThis.CustomEvent=class{constructor(type,options){this.type=type;this.detail=options?.detail;}};
  globalThis.__actDeps={closePhone:()=>calls.push('phone-close'),openPhone:(...args)=>calls.push(['phone',...args]),icon:()=>new Element('svg')};
  const source=fs.readFileSync(new URL('../js/ui3/activity-overlay.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace("new URL('../../css/ui3/activity-overlay.css',import.meta.url).href","'css/ui3/activity-overlay.css'");
  let context,disposed=0,unregistered=0,modal;
  const game={releaseKeys:()=>calls.push('release-keys'),ui:{registerModal:value=>{modal=value;return()=>unregistered++;}}};
  const section={id:'activities',title:{vi:'Hoạt động',en:'Activities'},mount(host,ctx){context=ctx;},unmount(){disposed++;}};
  try{
    const module=await import('data:text/javascript;base64,'+Buffer.from('const {closePhone,openPhone,icon}=globalThis.__actDeps;\n'+source).toString('base64'));
    module.showActivity(section,{point:'chess-opera'},game);
    assert.equal(calls.filter(x=>Array.isArray(x)&&x[0]==='phone').length,0,'world action must never open phone');
    assert.equal(calls.includes('phone-close'),true);assert.equal(context.activityOverlay,true);assert.equal(modal.blocking,true);assert.equal(modal.isOpen(),true);
    const dialog=body.children.at(-1);let prevented=false;
    for(const fn of dialog.events.cancel)fn({preventDefault(){prevented=true;}});
    assert.equal(prevented,true);assert.equal(module.activityIsOpen(),false);assert.equal(disposed,1);assert.equal(unregistered,1);assert.equal(focus.focused,true);
    module.showActivity(section,{},game);const second=body.children.at(-1);second.children[0].children.at(-1).onclick();assert.equal(disposed,2);
    module.showActivity(section,{},game);context.openApp('maps',{layer:'experience'});assert.equal(disposed,3);assert.deepEqual(calls.at(-1),['phone','maps',{layer:'experience'}]);
    module.closeActivity();assert.equal(disposed,3,'idempotent cleanup');
  }finally{globalThis.document=previous.document;globalThis.CustomEvent=previous.CustomEvent;globalThis.__actDeps=previous.deps;globalThis.MutationObserver=previous.MutationObserver;}
});

test('legacy phone point/leisure links defer gameplay to the overlay and cancelled navigation cannot reopen it',async()=>{
  let app;const opened=[],mounts=[];
  const oldDoc=globalThis.document,oldDeps=globalThis.__activityDeps;
  globalThis.document={createElement:tag=>new Element(tag)};
  globalThis.__activityDeps={registerPhoneApp:value=>{app=value;},appBody:host=>host,showActivity:(section,params,game)=>opened.push({id:section.id,params,game})};
  const source=fs.readFileSync(new URL('../js/phone/activities.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'');
  try{
    const module=await import('data:text/javascript;base64,'+Buffer.from('const {registerPhoneApp,appBody,showActivity}=globalThis.__activityDeps;\n'+source).toString('base64'));
    const game={};module.registerActivityApp({id:'activities',mount:()=>mounts.push('game')},game);
    module.registerActivityApp({id:'thu-vui',mount:()=>mounts.push('leisure')},game);
    app.mount(new Element('main'),{lang:'vi'},{point:'chess-opera'});await Promise.resolve();
    assert.deepEqual(mounts,[]);assert.equal(opened[0].params.point,'chess-opera');assert.equal(opened[0].game,game);
    app.onParams({activity:'thu-vui',leisure:'kite'});await Promise.resolve();assert.equal(opened[1].id,'thu-vui');
    app.onParams({point:'chess-opera'});app.unmount();await Promise.resolve();assert.equal(opened.length,2);
  }finally{globalThis.document=oldDoc;globalThis.__activityDeps=oldDeps;}
});

test('playtime/account deletion gates close modal gameplay and latch against reopening even after dismissal',async()=>{
 const saved=Object.fromEntries(['document','CustomEvent','MutationObserver','__actDeps'].map(k=>[k,globalThis[k]]));
 try{
  for(const id of ['mpOver','mpGone']){
   const ids=new Map();let changed,disposed=0,mounted=0;
   const body=new Element('body'),head=new Element('head');
   globalThis.document={activeElement:null,documentElement:{lang:'vi'},head,body,createElement:tag=>new Element(tag),createTextNode:text=>({textContent:text}),getElementById:id=>ids.get(id),dispatchEvent(){}};
   globalThis.CustomEvent=class{};globalThis.MutationObserver=class{constructor(fn){changed=fn;}observe(){}disconnect(){}};
   globalThis.__actDeps={closePhone(){},openPhone(){},icon:()=>new Element('svg')};
   const source=fs.readFileSync(new URL('../js/ui3/activity-overlay.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace("new URL('../../css/ui3/activity-overlay.css',import.meta.url).href","'css/ui3/activity-overlay.css'");
   const module=await import('data:text/javascript;base64,'+Buffer.from('const {closePhone,openPhone,icon}=globalThis.__actDeps;\n'+source+'\n// gate '+id).toString('base64'));
   const section={id:'thu-vui',title:{vi:'Thú vui',en:'Leisure'},mount(){mounted++;},unmount(){disposed++;}};
   assert.equal(module.showActivity(section),true);const ok=new Element('button');ids.set(id,{querySelector:()=>ok});changed();
   assert.equal(module.activityIsOpen(),false);assert.equal(disposed,1);assert.equal(ok.focused,true);
   assert.equal(module.showActivity(section),false);ids.delete(id);assert.equal(module.showActivity(section),false);assert.equal(mounted,1);
  }
 }finally{for(const[k,v]of Object.entries(saved))globalThis[k]=v;}
});
