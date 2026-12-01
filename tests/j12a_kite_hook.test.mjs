import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import NAMETAGS from '../content/v2/ui/nametags.json' with {type:'json'};
import {contentTable,contentText,uiFormat,drawUiText} from '../js/shared/ui_text.js';
import {mountGearBag} from '../js/hobby/gear_bag.js';
import {createSoloFundsWallet,readSoloFunds} from '../js/interior/solo-shop.js';
const uiTextDependencies={mountGearBag,createSoloFundsWallet,readSoloFunds,soloLifeWalletRef:()=>null,PUBLIC_SOLO_SITE:false,TIER:0,activityIsOpen:()=>false,NAMETAGS,contentTable,contentText,uiFormat,drawUiText};
import * as contract from '../js/shared/life2.js';
const life2=fs.readFileSync(new URL('../js/life2.js',import.meta.url),'utf8');
const executable=life2.replace(/^import .*;\r?\n/gm,'').replace('export function initLife2','function initLife2').replaceAll("import('./hobby/gear_hint.js')","Promise.resolve({createGearHints:()=>({enabled:()=>true,enable(){},dispose(){}})})");
const input=fs.readFileSync(new URL('../js/ui3/activity-overlay.js',import.meta.url),'utf8');
const bindActivityInput=new Function(input.slice(input.indexOf('export function bindActivityInput'),input.indexOf('let current=null')).replace('export function','function')+';return bindActivityInput;')();
// Execute the same LIFE2 app with the established DOM fixture; instrument only hook/poll boundaries.
const fixtureSource=fs.readFileSync(new URL('./act_style_b_hobby.test.mjs',import.meta.url),'utf8');
const start=fixtureSource.indexOf('class Element');
const body=fixtureSource.slice(start,fixtureSource.indexOf('\ntest(',start))
 .replace('let section,frame;','let section,frame,interact,poll;')
 .replace('globalThis.setInterval=()=>1;','globalThis.setInterval=cb=>{poll=cb;return 1;};')
 .replace('addInteraction:()=>()=>{}','addInteraction:cb=>{interact=cb;return()=>{};}')
 .replace('return {root,game,requests,frame,store,','return {root,game,requests,frame,store,get section(){return section;},interact:pos=>interact(pos),poll:()=>poll(),');
const fixture=new Function('uiTextDependencies','bindActivityInput','contract','executable',body+';return fixture;')(uiTextDependencies,bindActivityInput,contract,executable);
const flush=()=>new Promise(r=>setImmediate(r));
test('registered kite provider owns interaction, directory, opening, remote state and lease; check-in/unmount stop it',async()=>{
 const f=await fixture({online:true,items:{life2_kite_phuong:1},pos:contract.KITE_FIELDS[0]});const calls=[];
 const provider={directory:(host,ctx)=>calls.push(['directory',host,ctx]),nearest:()=>contract.KITE_FIELDS[0],open:p=>calls.push(['open',p]),setRemote:r=>calls.push(['remote',r]),active:()=>true,stop:r=>calls.push(['stop',r])};
 try{
  await f.mount('kite');assert.ok(f.interact(contract.KITE_FIELDS[0]).some(h=>h.kind==='life2'));
  await f.buttons().find(b=>b.dataset.coach==='life.kite.fly').onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});
  f.game.life2.useKite(provider);assert.equal(f.interact(contract.KITE_FIELDS[0]).some(h=>h.kind==='life2'),false);
  assert.equal(f.game.scene.children.find(g=>g.name==='life2_kites').children.length,0);
  await f.mount('kite');assert.ok(!f.buttons().some(b=>b.dataset.coach==='life.kite.fly'));assert.equal(f.find('hobby-kite-field'),undefined);
  const before=f.requests.filter(r=>r.action==='kite').length;await f.poll();f.frame(.5);assert.equal(f.requests.filter(r=>r.action==='kite').length,before);
  const remote=[{kite_id:'life2_kite_phuong',x:60,z:80,line:15}];f.game.net.life2=async()=>({ok:true,data:{items:[],stamps:[],nearbyKites:remote,nearbyCasts:[]}});await f.poll();assert.deepEqual(calls.filter(c=>c[0]==='remote').at(-1)[1],remote);
  f.directory();assert.ok(calls.some(c=>c[0]==='directory'));
  f.section.mount(f.root,{}, {leisure:'kite',overlay:true});await flush();assert.ok(calls.some(c=>c[0]==='open'));
  await f.mount('photo');assert.ok(calls.some(c=>c[0]==='stop'&&c[1]==='checkin'));f.section.unmount();assert.ok(calls.some(c=>c[0]==='stop'&&c[1]==='unmount'));
  f.game.net.online=false;await f.poll();assert.deepEqual(calls.filter(c=>c[0]==='remote').at(-1)[1],[]);
 }finally{f.cleanup();}
});
test('without provider legacy kite still paints, offers flying and renews its lease',async()=>{
 const f=await fixture({online:true,items:{life2_kite_phuong:1},pos:contract.KITE_FIELDS[0]});try{
  await f.mount('kite');assert.ok(f.find('hobby-kite-field'));await f.buttons().find(b=>b.dataset.coach==='life.kite.fly').onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});
  assert.ok(f.game.scene.children.find(g=>g.name==='life2_kites').children.length>0);await f.poll();assert.equal(f.requests.filter(r=>r.action==='kite').length,2);
 }finally{f.cleanup();}
});
test('count and local display progress work online without sending progress to the server',async()=>{
 const f=await fixture({online:true,items:{life2_bait:5}});try{await f.mount('photo');assert.equal(f.game.life2.count('life2_bait'),5);f.game.life2.recordProgress('kite',{best:12});f.game.life2.recordProgress('kite',{time:30});assert.deepEqual(f.game.life2.progress('kite'),{best:12,time:30});assert.deepEqual(JSON.parse(f.store.get('hp3d.life2.solo.v1')).progress.kite,{best:12,time:30});assert.equal(f.requests.length,0);assert.equal(f.store.size,1);assert.ok(Array.isArray(f.game.life2.stamps));}finally{f.cleanup();}
});
