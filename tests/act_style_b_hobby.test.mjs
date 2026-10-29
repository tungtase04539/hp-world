import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const inputSource=fs.readFileSync(new URL('../js/ui3/activity-overlay.js',import.meta.url),'utf8');
const bindActivityInput=new Function(inputSource.slice(inputSource.indexOf('export function bindActivityInput'),inputSource.indexOf('let current=null;')).replace('export function','function')+';return bindActivityInput;')();
import * as contract from '../js/shared/life2.js';

const life2=fs.readFileSync(new URL('../js/life2.js',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../css/ui3/act-hobby.css',import.meta.url),'utf8');
const executable=life2.replace(/^import .*;\r?\n/gm,'').replace('export function initLife2','function initLife2');

test('LIFE2 executable body parses before the loader can hide a rejected module import',()=>{
  assert.doesNotThrow(()=>new Function(executable));
});

test('hobby activities use the UI3 overlay surface and token-only styling',()=>{
  assert.match(life2,/css\/ui3\/act-hobby\.css/);
  for(const className of ['hobby-fishing-field','hobby-kite-field','hobby-stamps','hobby-primary'])assert.match(life2,new RegExp(className));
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

async function fixture({online=false,items={},pos={x:-450,z:-52},hour=16}={}){
 const originals=Object.fromEntries(['document','window','MutationObserver','localStorage','sessionStorage','matchMedia','CustomEvent','setInterval','clearInterval'].map(k=>[k,globalThis[k]]));
 let section,frame;const requests=[],store=new Map(),serverItems=Object.entries(items).map(([item_id,quantity])=>({item_id,quantity}));
 store.set('hp3d.life2.solo.v1',JSON.stringify({coins:40000,items,stamps:[],daily:{day:'',earned:0}}));
 globalThis.document={head:new Element('head'),documentElement:{},createElement:tag=>new Element(tag),dispatchEvent(){}};
 globalThis.window={addEventListener(){},removeEventListener(){}};
 globalThis.MutationObserver=class{observe(){}disconnect(){}};
 globalThis.matchMedia=()=>({matches:false});globalThis.CustomEvent=class{};
 globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)};globalThis.sessionStorage={getItem:()=>null,setItem(){},removeItem(){}};
 globalThis.setInterval=()=>1;globalThis.clearInterval=()=>{};
 const game={pState:{pos},dayNight:{hours:hour},weather:{current:{wind:.65,precipitation:0}},surfaceY:()=>0,scene:new Obj(),net:online?{online:true,economyAccountId:()=> 'account',life2:async body=>{if(body)requests.push(body);return {ok:true,data:{items:serverItems,stamps:[]}};}}:null};
 const dependencies={bindActivityInput,...contract,THREE:{Group:Obj,Vector3:Vec,Mesh:Obj,Line:Obj,Shape,CylinderGeometry:Geometry,BufferGeometry:Geometry,SphereGeometry:Geometry,ShapeGeometry:Geometry,MeshLambertMaterial:Geometry,MeshBasicMaterial:Geometry,LineBasicMaterial:Geometry},on:(name,cb)=>{frame=cb;return()=>{};},addInteraction:()=>()=>{},addPose:()=>()=>{},openPhone(){},closePhone(){},notify(){},registerPhoneApp:app=>{section=app;},openActivity(){},closeActivity(){},addPoint(){},setDestination(){},lang:'vi',makeHumanoid:()=>({group:new Obj(),armL:new Obj(),armR:new Obj(),foreL:new Obj(),foreR:new Obj(),head:new Obj(),mesh:new Obj()}),waterLevelAt:()=>0,audioEvent(){},ui3Icon:()=>new Element('svg'),createHobbySound:()=>({play(){},destroy(){}})};
 const init=new Function(...Object.keys(dependencies),executable+';return initLife2;')(...Object.values(dependencies));
 const controller=init(game),root=new Element('main');
 return {root,game,requests,frame,mount:async leisure=>{section.mount(root,{}, {leisure});await new Promise(resolve=>setImmediate(resolve));},find:cls=>all(root).find(e=>e.className.split(' ').includes(cls)),buttons:()=>all(root).filter(e=>e.tagName==='button'),cleanup(){section.unmount();controller.destroy();for(const[k,v]of Object.entries(originals))globalThis[k]=v;}};
}

test('fishing executes the missing-gear render and disables casting without invented online money',async()=>{
 const f=await fixture({online:true});try{const pending=f.mount('fish');assert.doesNotMatch(text(f.root),/40.000|Ví|12.000/,'initial online render must not flash the solo wallet');await pending;assert.equal(f.find('hobby-primary').disabled,true);assert.match(text(f.root),/Thiếu/);assert.doesNotMatch(text(f.root),/40.000|Ví|12.000/);}finally{f.cleanup();}
});

test('kite fly sends the authored field ID, respects weather, and keeps the buy path',async()=>{
 const f=await fixture({online:true,items:{life2_kite_phuong:1},pos:{x:60,z:80}});
 try{await f.mount('kite');let fly=f.buttons().find(e=>e.dataset.coach==='life.kite.fly');assert.equal(fly.disabled,false);await fly.onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});assert.equal(f.requests[0].item,'square');assert.equal(f.requests[0].action,'kite');assert.ok(f.buttons().some(e=>e.textContent==='Giữ để nhả dây'));f.buttons().find(e=>e.textContent==='Thu diều').onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});f.game.dayNight.hours=22;await f.mount('kite');fly=f.buttons().find(e=>e.dataset.coach==='life.kite.fly');assert.equal(fly.disabled,true);assert.ok(f.find('hobby-shop'));}finally{f.cleanup();}
});

test('check-in renders the real ten stamps, a current place and executes its original stamp command',async()=>{
 const f=await fixture({pos:{x:40,z:45}});try{await f.mount('photo');assert.match(text(f.root),/0\/10/);assert.equal(all(f.find('hobby-stamps')).filter(e=>e.attrs.role==='listitem').length,10);assert.ok(f.buttons().every(e=>all(e).slice(1).every(child=>child.tagName!=='button')),'route tiles must not contain nested buttons');const stamp=f.buttons().find(e=>e.dataset.coach==='life.checkin');await stamp.onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});assert.match(text(f.root),/1\/10/);assert.match(text(f.root),/Đã đóng dấu/);assert.doesNotMatch(text(f.root),/\?\?/);assert.ok(f.buttons().some(e=>e.textContent==='Mở chế độ ảnh'));}finally{f.cleanup();}
});

test('fishing follows cast time, shows the bite action, reels with focused Space and shows only an actual caught fish',async()=>{
 const f=await fixture({items:{life2_rod:1,life2_bait:5}}),originalNow=Date.now;let clock=100000;Date.now=()=>clock;
 try{
  await f.mount('fish');f.find('hobby-primary').onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});await new Promise(resolve=>setImmediate(resolve));assert.equal(f.find('hobby-fishing-field').dataset.phase,'waiting');
  clock+=3300;f.frame(.016);assert.equal(f.find('hobby-primary').textContent,'Giật ngay!');f.find('hobby-primary').onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});assert.ok(f.find('hobby-reel'));
  let prevented=false;f.find('hobby-primary').onkeydown({key:' ',preventDefault(){prevented=true;}});assert.equal(prevented,true);f.frame(.6);await new Promise(resolve=>setImmediate(resolve));
  assert.match(text(f.find('hobby-caught')),/Cá/);assert.match(text(f.root),/Đã cất vào túi/);assert.equal(f.find('hobby-fishing-field').dataset.phase,'idle');
 }finally{Date.now=originalNow;f.cleanup();}
});

test('procedural hobby cues obey mute/master/SFX settings and release their AudioContext',()=>{
 const old=globalThis.window,source=fs.readFileSync(new URL('../js/life2_sound.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace('export function','function');
 let settings={muted:true,master:1,sfx:1},contexts=0,closed=0,oscillators=0;
 class Audio{constructor(){contexts++;this.currentTime=0;}resume(){}close(){closed++;}createOscillator(){oscillators++;return{frequency:{setValueAtTime(){}},connect(){return{connect(){}};},start(){},stop(){},disconnect(){}};}createGain(){return{gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}};}}
 globalThis.window={AudioContext:Audio};
 try{const create=new Function('audioSettings',source+';return createHobbySound;')(()=>settings),sound=create();sound.play('catch');assert.equal(contexts,0);settings={muted:false,master:0,sfx:1};sound.play('stamp');assert.equal(contexts,0);settings={muted:false,master:1,sfx:0};sound.play('bite');assert.equal(contexts,0);settings={muted:false,master:.5,sfx:.5};sound.play('catch');assert.equal(contexts,1);assert.equal(oscillators,3);sound.destroy();assert.equal(closed,1);}finally{globalThis.window=old;}
});

test('fishing, kite and check-in retain authoritative state and immediate controls',()=>{
  for(const marker of ["command('cast'","command('reel'","command('buy'","command('sell'","command('stamp'","action:'kite_stop'",'castPhase','kiteWeatherOk'])assert.match(life2,new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  assert.match(life2,/bindActivityInput/);
  assert.match(life2,/life\.fish\.cast/);
  assert.match(life2,/life\.kite\.fly/);
  assert.match(life2,/life\.checkin/);
  assert.doesNotMatch(life2,/4\/12|Bán hôm nay 2\/10|Cá trắm · 1,8 kg/,'sample-only design values must not be invented in the live view');
});
