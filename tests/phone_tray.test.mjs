import test from 'node:test';
import assert from 'node:assert/strict';
import {phoneLayout,appDetent,normalizeDetent,stepDetent,settleDetent,phoneInputBlocked,traySize,trayCameraOffset} from '../js/phone/tray-state.js';
import {renderPhoneHome,phoneWeather} from '../js/phone/home.js';
import {PHONE_APPS} from '../js/phone/routes.js';
import {createPhoneTray} from '../js/phone/tray.js';
import {phoneKeyAction} from '../js/phone/registry.js';
import {El,makeDocument,makeStorage} from './net/dom_stub.mjs';

Object.defineProperty(El.prototype,'lastElementChild',{get(){return this.children.at(-1);}});

test('touch laptops keep the PC phone panel while coarse tablets use the tablet panel',()=>{
  assert.equal(phoneLayout({touch:true,fine:true,width:1366,height:768}),'desktop');
  assert.equal(phoneLayout({touch:true,width:1180,height:820}),'tablet');
  assert.equal(phoneLayout({touch:true,width:932,height:430}),'landscape');
});
El.prototype.after=function(el){this.parentNode.insertBefore(el,this.parentNode.children[this.parentNode.children.indexOf(this)+1]);};
El.prototype.prepend=function(el){this.insertBefore(el,this.firstChild);};
El.prototype.replaceWith=function(el){const p=this.parentNode;p.insertBefore(el,this);this.remove();};
El.prototype.removeAttribute=function(k){delete this[k];};
El.prototype.setPointerCapture=()=>{};
function dom(){globalThis.document=makeDocument();document.head=new El('head');document.activeElement=null;globalThis.localStorage=makeStorage();}

test('touch phones use both orientations; tablets and every non-touch size keep panels',()=>{
  for(const [width,height,expected] of [[390,844,'portrait'],[430,932,'portrait'],[844,390,'landscape'],[932,430,'landscape'],[820,1180,'tablet'],[1180,820,'tablet'],[600,800,'tablet']]){
    assert.equal(phoneLayout({touch:true,width,height}),expected);
    assert.equal(phoneLayout({touch:false,width,height}),'desktop');
  }
});
test('every moving app opens half/narrow and every management app full/wide',()=>{
  for(const id of [null,'maps','quests','messages','friends','activities','moto','chat'])assert.equal(appDetent(id),'half',id);
  for(const id of ['settings','wallet','talents','club','home','quan','tour-stamps','guide','wardrobe'])assert.equal(appDetent(id),'full',id);
});
// owner 21/11: bỏ nấc liếc. The side panel has a single open width.
test('swipe down reduces detents then closes; it never changes the app route',()=>{
  assert.equal(stepDetent('full',-1,'portrait'),'half');assert.equal(stepDetent('half',-1,'portrait'),'closed');
  assert.equal(stepDetent('half',1,'portrait'),'full');assert.equal(stepDetent('full',1,'portrait'),'full');
  assert.equal(stepDetent('full',-1,'landscape'),'closed');assert.equal(stepDetent('half',-1,'landscape'),'closed');
  assert.equal(normalizeDetent('peek','landscape'),'half');
  const gesture={layout:'portrait',detent:'half',width:390,height:844};
  assert.equal(settleDetent({...gesture,delta:-50}),'closed');assert.equal(settleDetent({...gesture,delta:2}),'half');
  assert.equal(settleDetent({...gesture,delta:-600}),'closed');assert.equal(settleDetent({...gesture,delta:400}),'full');
  assert.equal(settleDetent({...gesture,delta:15,velocity:.8}),'full');
});
// owner 21/11: bỏ nấc liếc. Only portrait Full blocks movement.
test('only the full portrait phone blocks movement; desktop and tablet behaviour stays unchanged',()=>{
  for(const layout of ['portrait','landscape','tablet','desktop'])for(const detent of ['closed','half','full'])assert.equal(phoneInputBlocked(layout,detent),layout==='portrait'&&detent==='full');
});
// owner 21/11: bỏ nấc liếc. Half is exactly half the viewport.
test('tray geometry respects top safe area and leaves city visible; projection centres in the visible city',()=>{
  assert.equal(traySize('portrait','full',430,932,{top:59,bottom:34}),873);
  assert.equal(traySize('portrait','half',390,844),422);
  assert.ok(traySize('landscape','half',844,390,{right:59})<844*.6);
  assert.deepEqual(trayCameraOffset('portrait','half',464),{x:0,y:232});
  assert.deepEqual(trayCameraOffset('landscape','half',440),{x:220,y:0});
  assert.deepEqual(trayCameraOffset('desktop','half',440),{x:0,y:0});
  assert.deepEqual(trayCameraOffset('portrait','full',873),{x:0,y:0});
});
test('native Home has exactly one launcher per app, with real stat details and weather; PC keeps its sections',()=>{
  dom();const host=new El('div');document.body.append(host);
  const options={game:{weather:{current:{state:'cold',temperatureBand:'cold'}}},apps:PHONE_APPS,lang:'vi',notices:[],open(){},badge:()=>0};
  renderPhoneHome(host,{...options,native:true});
  const launchers=host.descendants().filter(e=>e.dataset.focus);
  assert.equal(launchers.length,15);assert.equal(new Set(launchers.map(e=>e.dataset.app)).size,15);
  assert.equal(host.querySelector('.phoneStat'),null);assert.equal(host.querySelector('.phoneCompact'),null);
  assert.match(host.querySelector('.phoneHomeWeather').textContent,/Gió mùa lạnh · Lạnh/);
  assert.ok(host.querySelector('.phoneGoal'));assert.ok(host.querySelector('.phoneNotices'));
  renderPhoneHome(host,{...options,native:false});
  assert.equal(host.querySelectorAll('.phoneStat').length,2);assert.equal(host.querySelectorAll('.phoneCompact').length,2);
  assert.ok(host.querySelector('.phoneGoal'));assert.ok(host.querySelector('.phoneNotices'));assert.equal(host.querySelector('.phoneHomeWeather'),null);
  assert.equal(phoneWeather({},'en').label,'Weather unavailable');assert.equal(phoneWeather({},'en').temperature,'');
});
test('the live tray controller applies safe geometry, modal/busy state and camera restoration without changing app body',()=>{
  dom();globalThis.innerWidth=430;globalThis.innerHeight=932;globalThis.window=new EventTarget();
  globalThis.matchMedia=()=>({matches:true});globalThis.getComputedStyle=()=>({getPropertyValue:()=> '59px'});
  globalThis.MutationObserver=class{observe(){}};
  document.body.style={setProperty(){},removeProperty(){}};
  const host=new El('section'),shell=new El('div');shell.className='phoneShell';host.append(shell);host.hidden=true;
  const values={};host.style={setProperty(k,v){values[k]=v;}};document.body.append(host);
  const cameraCalls=[],game={pState:{},camera:{view:null,setViewOffset(...args){cameraCalls.push(args);},clearViewOffset(){cameraCalls.push('clear');}}};
  let tray;tray=createPhoneTray(host,game,{close(){host.hidden=true;tray.close();}});
  const app=new El('article');app.textContent='Existing mounted body';shell.append(app);
  host.hidden=false;tray.open('maps');assert.equal(tray.detent,'half');assert.equal(tray.blocked,false);assert.equal(game.pState.phoneOpen,false);assert.equal(host.getAttribute('aria-modal'),'false');
  // owner 21/11: bỏ nấc liếc, nửa màn hình giữ nhân vật ở trên bảng.
  assert.equal(Number.parseFloat(values['--phone-tray-size']),932*.5);assert.equal(cameraCalls.at(-1)[3],932*.5/2);
  tray.set('full');assert.equal(tray.blocked,true);assert.equal(game.pState.phoneOpen,true);assert.equal(host.getAttribute('aria-modal'),'true');assert.equal(values['--phone-tray-size'],'873px');
  tray.set('half');assert.equal(app.parentNode,shell);assert.equal(app.textContent,'Existing mounted body');
  tray.set('closed');assert.equal(host.hidden,true);assert.equal(cameraCalls.at(-1),'clear');assert.equal(game.pState.phoneOpen,false);
  innerWidth=1180;innerHeight=820;window.dispatchEvent(new Event('resize'));host.hidden=false;tray.open('settings');assert.equal(tray.layout,'tablet');assert.equal(tray.native,false);assert.equal(tray.blocked,false);assert.equal(game.pState.phoneOpen,true);
});
test('PC wardrobe shortcut is a phone route and never steals typing focus',()=>{
  const e=(key,target={tagName:'BODY'})=>({key,target});
  assert.equal(phoneKeyAction(e('b'),false),'wardrobe');
  assert.equal(phoneKeyAction(e('B'),true),'wardrobe');
  assert.equal(phoneKeyAction(e('b',{tagName:'INPUT'}),false),null);
});
