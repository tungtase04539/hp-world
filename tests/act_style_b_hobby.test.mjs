import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import NAMETAGS from '../content/v2/ui/nametags.json' with {type:'json'};
import {contentTable,contentText,uiFormat,drawUiText} from '../js/shared/ui_text.js';
import {mountGearBag} from '../js/hobby/gear_bag.js';
import {createSoloFundsWallet,readSoloFunds} from '../js/interior/solo-shop.js';
const uiTextDependencies={mountGearBag,createSoloFundsWallet,readSoloFunds,soloLifeWalletRef:()=>null,PUBLIC_SOLO_SITE:false,TIER:0,activityIsOpen:()=>false,NAMETAGS,contentTable,contentText,uiFormat,drawUiText};
const inputSource=fs.readFileSync(new URL('../js/ui3/activity-overlay.js',import.meta.url),'utf8');
const bindActivityInput=new Function(inputSource.slice(inputSource.indexOf('export function bindActivityInput'),inputSource.indexOf('let current=null')).replace('export function','function')+';return bindActivityInput;')();
import * as contract from '../js/shared/life2.js';

const life2=fs.readFileSync(new URL('../js/life2.js',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../css/ui3/act-hobby.css',import.meta.url),'utf8');
const executable=life2.replace(/^import .*;\r?\n/gm,'').replace('export function initLife2','function initLife2').replaceAll("import('./hobby/gear_hint.js')","Promise.resolve({createGearHints:()=>({enabled:()=>true,enable(){},dispose(){}})})");

test('LIFE2 executable body parses before the loader can hide a rejected module import',()=>{
  assert.doesNotThrow(()=>new Function(executable));
});

test('hobby activities use the UI3 overlay surface and token-only styling',()=>{
  assert.match(life2,/css\/ui3\/act-hobby\.css/);
  for(const className of ['hobby-fish-grid','hobby-kite-field','hobby-stamps','hobby-primary'])assert.match(life2,new RegExp(className));
  assert.doesNotMatch(css,/#[0-9a-f]{3,8}/i,'new hobby CSS must consume generated tokens');
  assert.match(css,/--radius-(?:card|tile|pill)/);
  assert.match(css,/prefers-reduced-motion/);
});

class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.style={};this.attrs={};this.className='';this.isConnected=true;this.classList={add:(...names)=>{this.className+=' '+names.join(' ');},remove:()=>{}};}
 append(...items){for(const item of items){if(item.parent)item.parent.children=item.parent.children.filter(x=>x!==item);item.parent=this;this.children.push(item);}}
 prepend(...items){this.children.unshift(...items);}
 replaceChildren(...items){this.children=[];this.append(...items);}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(type,fn){this['on'+type]=fn;}
 focus(){}
 scrollIntoView(){}
 getContext(){return new Proxy({},{get:()=>()=>{}});}
 closest(){return null;}
 remove(){this.isConnected=false;}
 querySelector(selector){return all(this).find(e=>selector.startsWith('.')&&e.className.split(' ').includes(selector.slice(1)));}
 get firstElementChild(){return this.children[0];}
}
function all(root){return [root,...root.children.flatMap(all)];}
function text(root){return [root.textContent||'',...root.children.map(text)].join(' ');}
class Vec{set(x,y,z){Object.assign(this,{x,y,z});return this;}copy(){return this;}add(){return this;}sub(){return this;}multiplyScalar(){return this;}normalize(){return this;}clone(){return new Vec();}length(){return 1;}}
class Shape{moveTo(){}lineTo(){}quadraticCurveTo(){}closePath(){}}
class Obj{constructor(){this.children=[];this.position=new Vec();this.rotation={};this.quaternion={setFromUnitVectors(){}};this.geometry={dispose(){}};this.material={dispose(){}};}add(...items){this.children.push(...items);}remove(item){this.children=this.children.filter(x=>x!==item);}}
class Geometry{dispose(){}setFromPoints(){return this;}}

async function fixture({online=false,items={},pos={x:-450,z:-52},hour=16,language='vi'}={}){
 const originals=Object.fromEntries(['document','window','MutationObserver','localStorage','sessionStorage','matchMedia','CustomEvent','setInterval','clearInterval'].map(k=>[k,globalThis[k]]));
 let section,frame;const listeners=new Map(),titles=[];const requests=[],store=new Map(),serverItems=Object.entries(items).map(([item_id,quantity])=>({item_id,quantity}));
 store.set('hp3d.life2.solo.v1',JSON.stringify({coins:40000,items,stamps:[],daily:{day:'',earned:0}}));
 globalThis.document={head:new Element('head'),documentElement:{},createElement:tag=>new Element(tag),dispatchEvent(){}};
 globalThis.window={addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:type=>listeners.delete(type)};
 globalThis.MutationObserver=class{observe(){}disconnect(){}};
 globalThis.matchMedia=()=>({matches:false});globalThis.CustomEvent=class{};
 globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)};globalThis.sessionStorage={getItem:()=>null,setItem(){},removeItem(){}};
 globalThis.setInterval=()=>1;globalThis.clearInterval=()=>{};
 const game={pState:{pos},dayNight:{hours:hour},weather:{current:{wind:.65,precipitation:0}},surfaceY:()=>0,scene:new Obj(),net:online?{online:true,economyAccountId:()=> 'account',life2:async body=>{if(body)requests.push(body);return {ok:true,data:{items:serverItems,stamps:[]}};}}:null};
 const dependencies={...uiTextDependencies,bindActivityInput,...contract,THREE:{Group:Obj,Vector3:Vec,Mesh:Obj,Line:Obj,Shape,CylinderGeometry:Geometry,BufferGeometry:Geometry,SphereGeometry:Geometry,ShapeGeometry:Geometry,MeshLambertMaterial:Geometry,MeshBasicMaterial:Geometry,LineBasicMaterial:Geometry},on:(name,cb)=>{frame=cb;return()=>{};},addInteraction:()=>()=>{},addPose:()=>()=>{},openPhone(){},closePhone(){},notify(){},registerPhoneApp:app=>{section=app;},openActivity(){},closeActivity(){},addPoint(){},registerLayer(){},unregisterLayer(){},NIGHT_U:{value:0},setDestination(){},lang:language,makeHumanoid:()=>({group:new Obj(),armL:new Obj(),armR:new Obj(),foreL:new Obj(),foreR:new Obj(),head:new Obj(),mesh:new Obj()}),waterLevelAt:()=>0,audioEvent(){},ui3Icon:()=>new Element('svg'),createHobbySound:()=>({play(){},destroy(){}})};
 const init=new Function(...Object.keys(dependencies),executable+';return initLife2;')(...Object.values(dependencies));
 const controller=init(game),root=new Element('main');
 return {root,game,requests,frame,store,listeners,titles,directory:()=>section.directory(root,{openApp(){}}),mount:async leisure=>{section.mount(root,{overlay:{setTitle:title=>titles.push(title)}}, {leisure});await new Promise(resolve=>setImmediate(resolve));},find:cls=>all(root).find(e=>e.className.split(' ').includes(cls)),buttons:()=>all(root).filter(e=>e.tagName==='button'),cleanup(){section.unmount();controller.destroy();for(const[k,v]of Object.entries(originals))globalThis[k]=v;}};
}

test('fishing commerce renders missing gear without gameplay or invented online money',async()=>{
 const f=await fixture({online:true});try{const pending=f.mount('fish');assert.doesNotMatch(text(f.root),/40.000|Ví|12.000/,'initial online render must not flash the solo wallet');await pending;assert.equal(f.find('hobby-fishing-field'),undefined);assert.equal(f.buttons().some(b=>b.dataset.coach==='life.fish.cast'),false);assert.match(text(f.root),/Mồi cám/);assert.doesNotMatch(text(f.root),/40.000|Ví|12.000/);}finally{f.cleanup();}
});

test('kite fly sends the authored field ID, respects weather, and keeps the buy path',async()=>{
 const f=await fixture({online:true,items:{life2_kite_phuong:1},pos:{x:60,z:80}});
 try{await f.mount('kite');let fly=f.buttons().find(e=>e.dataset.coach==='life.kite.fly');assert.equal(fly.disabled,false);await fly.onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});assert.equal(f.requests[0].item,'square');assert.equal(f.requests[0].action,'kite');assert.ok(f.buttons().some(e=>e.textContent==='Giữ để nhả dây'));f.buttons().find(e=>e.textContent==='Thu diều').onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});f.game.dayNight.hours=22;await f.mount('kite');fly=f.buttons().find(e=>e.dataset.coach==='life.kite.fly');assert.equal(fly.disabled,false);f.game.weather.current.precipitation=.3;await f.mount('kite');fly=f.buttons().find(e=>e.dataset.coach==='life.kite.fly');assert.equal(fly.disabled,true);assert.ok(f.find('hobby-shop'));}finally{f.cleanup();}
});

test('opening check-in clears a kite left by a previous leisure view',async()=>{
 const f=await fixture({items:{life2_kite_phuong:1},pos:{x:60,z:80}});
 try{await f.mount('kite');await f.buttons().find(e=>e.dataset.coach==='life.kite.fly').onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});const flying=()=>f.game.scene.children.reduce((n,g)=>n+(g.children?.length||0),0);assert.ok(flying()>0);await f.mount('photo');assert.equal(flying(),0);}finally{f.cleanup();}
});

test('check-in renders the real ten stamps, a current place and executes its original stamp command',async()=>{
 const f=await fixture({pos:{x:40,z:45}});try{await f.mount('photo');assert.match(text(f.root),/0\/10/);assert.equal(all(f.find('hobby-stamps')).filter(e=>e.attrs.role==='listitem').length,10);assert.ok(f.buttons().every(e=>all(e).slice(1).every(child=>child.tagName!=='button')),'route tiles must not contain nested buttons');const stamp=f.buttons().find(e=>e.dataset.coach==='life.checkin');await stamp.onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});assert.match(text(f.root),/1\/10/);assert.match(text(f.root),/Đã đóng dấu/);assert.doesNotMatch(text(f.root),/\?\?/);assert.ok(f.buttons().some(e=>e.textContent==='Chụp ảnh'));}finally{f.cleanup();}
});

test('fishing commerce routes to a real bank and keeps gear and bag without cast controls',async()=>{
 const f=await fixture({items:{life2_rod:1,life2_bait:5,fish_ca_doi:2}});
 try{await f.mount('fish');assert.ok(f.find('hobby-gear'));assert.ok(f.find('hobby-bag'));assert.match(text(f.root),/2 con/);assert.ok(f.buttons().some(b=>b.textContent==='Tới điểm câu'));assert.equal(f.find('hobby-fishing-field'),undefined);assert.ok(!f.buttons().some(b=>/Thả mồi|Giật ngay|Giữ để kéo/.test(b.textContent||'')));}finally{f.cleanup();}
});

test('procedural hobby cues obey mute/master/SFX settings and release their AudioContext',async()=>{
 const {createHobbySound}=await import('../js/life2_sound.js');
 let settings={muted:true,master:1,sfx:1},contexts=0,closed=0,splashNodes=0;
 const param=()=>({setValueAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){}}),node=()=>({connect(){},start(){},stop(){},disconnect(){}});
 class Audio{constructor(){contexts++;this.currentTime=0;this.sampleRate=8000;}resume(){}close(){closed++;}createOscillator(){return{...node(),frequency:param()};}createGain(){return{...node(),gain:param()};}createBuffer(channels,length,sampleRate){return{length,sampleRate,getChannelData:()=>new Float32Array(length)};}createBufferSource(){splashNodes++;return node();}createBiquadFilter(){return{...node(),frequency:param(),Q:param()};}}
 const sound=createHobbySound({AudioContext:Audio,settings:()=>settings});
 try{sound.play('catch');assert.equal(contexts,0);settings={muted:false,master:0,sfx:1};sound.play('stamp');assert.equal(contexts,0);settings={muted:false,master:1,sfx:0};sound.play('bite');assert.equal(contexts,0);settings={muted:false,master:.5,sfx:.5};sound.play('stamp');sound.play('catch');assert.equal(contexts,1);assert.ok(splashNodes>0,'catch created splash nodes');sound.destroy();assert.equal(closed,1);}finally{sound.destroy();}
});

test('fishing, kite and check-in retain authoritative state and immediate controls',()=>{
  const gearBag=fs.readFileSync(new URL('../js/hobby/gear_bag.js',import.meta.url),'utf8');
  assert.match(gearBag,/command\('buy'/);
  for(const marker of ["command('sell'","command('stamp'","action:'kite_stop'",'castPhase','kiteWeatherOk'])assert.match(life2,new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  assert.match(life2,/bindActivityInput/);
  const world=fs.readFileSync(new URL('../js/hobby/fish_world.js',import.meta.url),'utf8'),machine=fs.readFileSync(new URL('../js/hobby/fish_state.js',import.meta.url),'utf8');assert.match(world,/life\.fish\.cast/);assert.match(machine,/command\('cast'/);assert.match(machine,/command\('reel'/);
  assert.match(life2,/life\.kite\.fly/);
  assert.match(life2,/life\.checkin/);
  assert.doesNotMatch(life2,/4\/12|Bán hôm nay 2\/10|Cá trắm · 1,8 kg/,'sample-only design values must not be invented in the live view');
});


test('hobby commerce rejects right/middle/disabled presses and touch swipes; bait has no invented cap',async()=>{
 const f=await fixture({pos:contract.MARKET,items:{life2_bait:17,fish_ca_doi:1}});try{
  await f.mount('bag');assert.match(text(f.root),/17/);await f.mount('fish');assert.doesNotMatch(text(f.root),/17\/5/);
  const sell=f.buttons().find(e=>e.textContent==='Bán');await f.mount('shop');const buy=all(f.root).find(e=>e.dataset.item==='life2_rod_son').children.flatMap(all).find(e=>e.tagName==='button');
  const event={button:0,pointerType:'touch',pointerId:9,clientX:10,clientY:10,preventDefault(){}};
  for(const b of [buy,sell]){
   for(const button of [1,2])b.onpointerdown({...event,button,pointerType:'mouse'});
   b.onpointerdown(event);b.onpointermove({...event,clientY:40});b.onpointerup({...event,clientY:40});b.onclick({detail:1});
   b.disabled=true;b.onpointerdown({...event,pointerType:'mouse'});b.disabled=false;
  }
  assert.equal(JSON.parse(f.store.get('hp3d.quan.solo.v1')).balance,190000);
  assert.equal(JSON.parse(f.store.get('hp3d.life2.solo.v1')).coins,0);
  buy.onpointerdown(event);await buy.onpointerup(event);assert.equal(JSON.parse(f.store.get('hp3d.life2.solo.v1')).items.life2_rod_son,1);
 }finally{f.cleanup();}
});

test('check-in route tiles retain coach targeting and localize the overlay title',async()=>{
 const f=await fixture({pos:{x:5000,z:5000},language:'en'});try{await f.mount('photo');assert.equal(f.titles.at(-1),'Check-in stamps');assert.equal(f.buttons().filter(e=>e.dataset.coach==='life.checkin.route').length,contract.CHECKINS.length);}finally{f.cleanup();}
});

test('kite frame reuses line elements, writes only changed values, and stays released after a long-click sequence',async()=>{
 const f=await fixture({items:{life2_kite_phuong:1},pos:contract.KITE_FIELDS[0]});try{
  await f.mount('kite');await f.buttons().find(e=>e.dataset.coach==='life.kite.fly').onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});f.frame(0);
  const readout=f.find('hobby-data'),slider=all(f.root).find(e=>e.tagName==='input');let writes=0,queries=0;
  for(const [e,k]of [[readout,'textContent'],[slider,'value']]){let value=e[k];Object.defineProperty(e,k,{get:()=>value,set:v=>{writes++;value=v;},configurable:true});}
  const query=f.root.querySelector.bind(f.root);f.root.querySelector=selector=>{queries++;return query(selector);};
  for(let i=0;i<30;i++)f.frame(0);assert.equal(writes,0);assert.equal(queries,0);
  const hold=f.buttons().find(e=>e.textContent==='Giữ để nhả dây');hold.onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});f.frame(1);hold.onpointerup({});f.listeners.get('pointerup')();hold.onclick({detail:1});const target=slider.value;
  for(let i=0;i<10;i++)f.frame(.1);assert.equal(slider.value,target,'release target must not continue toward 45m');assert.ok(writes>0);
 }finally{f.cleanup();}
});

test('a 60Hz kite hold writes its rounded target at most eight times per second',async()=>{
 const f=await fixture({items:{life2_kite_phuong:1},pos:contract.KITE_FIELDS[0]});try{
  await f.mount('kite');await f.buttons().find(e=>e.dataset.coach==='life.kite.fly').onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});f.frame(0);
  const slider=all(f.root).find(e=>e.tagName==='input');let value=slider.value,writes=0;
  Object.defineProperty(slider,'value',{get:()=>value,set:v=>{writes++;value=v;},configurable:true});
  const hold=f.buttons().find(e=>e.textContent==='Giữ để nhả dây');hold.onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});
  for(let i=0;i<60;i++)f.frame(1/60);
  assert.equal(Number(value),20);assert.ok(writes>=7&&writes<=8,String(writes));
  hold.onpointerup({});const released=writes;for(let i=0;i<60;i++)f.frame(1/60);assert.equal(writes,released);
 }finally{f.cleanup();}
});

test('world HUD owns the progress ring and writes only changed values',()=>{
 const world=fs.readFileSync(new URL('../js/hobby/fish_world.js',import.meta.url),'utf8');assert.match(world,/n!==shownProgress/);assert.match(world,/--fish-progress/);assert.match(world,/aria-valuenow/);assert.doesNotMatch(life2,/hobby-reel|holdingReel|paintFishing/);
});
