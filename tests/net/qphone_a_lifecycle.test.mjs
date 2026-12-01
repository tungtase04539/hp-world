import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {makeDocument,makeStorage} from './dom_stub.mjs';
// Keep the real view/controller; isolate its world renderer and saved-state inputs.
const fixtures=new Map([
 ['js/quests.js','export const quests={flowers:0,FLOWER_GOAL:10,food:false,discovered:new Set(),LANDMARK_GOAL:7};export const discoveredCount=()=>0;export const PLAY_LANDMARKS=[];'],
 ['js/landmarks.js','export const LANDMARKS=[];'],['js/npcs.js','export const NPC_DATA=[];'],
 ['js/map2/index.js','export const setDestination=()=>{throw Error("unexpected route write")};'],
 ['js/discover.js','export const experienceSpots=()=>[];export const experienceTried=()=>new Set();'],
]);
const hooks=registerHooks({resolve(specifier,context,next){
 const url=context.parentURL&&new URL(specifier,context.parentURL).href;
 const entry=[...fixtures].find(([suffix])=>url?.endsWith('/'+suffix));
 return entry?{url:'data:text/javascript,'+encodeURIComponent(entry[1]),shortCircuit:true}:next(specifier,context);
}});
const {mountQuests}=await import('../../js/phone/quests.js');hooks.deregister();

test('quest tabs release the resident guide and ignore a late tour response after navigation',async()=>{
 const prior={document:globalThis.document,window:globalThis.window,localStorage:globalThis.localStorage,fetch:globalThis.fetch};
 const doc=makeDocument();doc.documentElement.lang='vi';doc.head=doc.createElement('head');
 const create=doc.createElement;doc.createElement=tag=>{const e=create(tag);e.prepend=child=>e.insertBefore(child,e.firstChild);Object.defineProperty(e,'isConnected',{get:()=>doc.body.contains(e)});return e;};
 globalThis.document=doc;globalThis.window=new EventTarget();globalThis.localStorage=makeStorage();
 let resolveCatalog;globalThis.fetch=()=>new Promise(resolve=>{resolveCatalog=resolve;});
 const host=doc.createElement('main');doc.body.append(host);
 const calls=[],opened=[],game={
  mountStory:(_body,options)=>calls.push(['story',options]),unmountStory:()=>calls.push(['release-story']),
  mountResidentGuide:()=>calls.push(['guide']),unmountResidentGuide:()=>calls.push(['release-guide']),
  readTourStamps:async()=>[],questPhoneData:()=>({catalog:[{id:'daily.test',kind:'daily',title:{vi:'Việc đang làm'}}],progress:[{questId:'daily.test',status:'active'}]}),
 };
 let dispose,back;
 try{
  dispose=mountQuests(host,{game,lang:'vi',openApp:(...args)=>opened.push(args),shell:{setBackHandler:fn=>{back=fn;}}},{tab:'resident'});
  assert.equal(host.querySelector('.u3-quest-guide').open,true,'legacy resident link opens the guide');
  assert.equal(back(),true,'Back closes the open guide before leaving the app');
  assert.equal(host.querySelector('.u3-quest-guide').open,false);
  assert.equal(back(),false,'Back returns to Home when all disclosures are closed');
  const guidesBefore=calls.filter(c=>c[0]==='release-guide').length;
  const tabs=host.querySelector('.u3-quest-tabs');tabs.children[1].onclick();
  assert.equal(calls.filter(c=>c[0]==='release-guide').length,guidesBefore+1,'changing tabs releases coach host');
  resolveCatalog({ok:true,json:async()=>JSON.parse(fs.readFileSync(new URL('../../content/tour/stamps.json',import.meta.url)))});
  for(let i=0;i<5;i++)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(host.querySelector('.u3-tour-hero'),null,'late catalog cannot append a tour hero into Daily');
  const view=host.descendants().find(e=>e.tagName==='BUTTON'&&e.textContent==='Xem nhiệm vụ');view.onclick();
  assert.deepEqual(calls.at(-1),['story',{tab:'daily',questId:'daily.test'}],'View quest selects the requested daily task');
  assert.equal(host.querySelector('.u3-quest-scenes').open,true);
  const count=calls.length;dispose();dispose=null;
  assert.equal(back,null,'unmount releases its shell navigation callback');
  assert.deepEqual(calls.slice(count),[['release-story'],['release-guide']]);
  assert.deepEqual(opened,[],'rendering and switching tabs cannot navigate or award progress');
 }finally{dispose?.();Object.assign(globalThis,prior);}
});
