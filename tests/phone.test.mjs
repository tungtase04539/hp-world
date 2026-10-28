import test from 'node:test';
import assert from 'node:assert/strict';
import { createReroutePolicy, route } from '../js/map2/core.js';
import { registerPhoneApp, visiblePhoneApps, phoneKeyAction } from '../js/phone/registry.js';
import { callNearbyMoto } from '../js/phone/moto.js';
import { createLabelPlacer } from '../js/map2/labels.js';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('Contacts reports real motorbike failure and never dismounts by a synthetic click',()=>{
  const notices=[];let calls=0;const ctx={game:{callMoto:()=>{calls++;return {ok:false,reason:'Cần đứng trên bờ mới gọi được xe máy.'};}},notify:n=>notices.push(n.title)};
  assert.equal(callNearbyMoto(ctx).ok,false);assert.equal(calls,1);assert.deepEqual(notices,['Cần đứng trên bờ mới gọi được xe máy.']);
  ctx.game.callMoto=()=>({ok:false,reason:'Chỗ này chật quá.'});callNearbyMoto(ctx);assert.equal(notices.at(-1),'Chỗ này chật quá.');
  ctx.game.callMoto=()=>({ok:false,reason:'Bạn đang ở trên xe.'});callNearbyMoto(ctx);assert.equal(notices.at(-1),'Bạn đang ở trên xe.');
  ctx.game.callMoto=()=>({ok:true});callNearbyMoto(ctx);assert.equal(notices.at(-1),'Đã gọi xe máy tới gần bạn');
  assert.doesNotMatch(read('js/phone/apps.js'),/btnMoto.*click/);
});

test('all map labels share collision and duplicate budget at each zoom',()=>{
  const labels=createLabelPlacer(390,500,.8);
  assert.equal(labels.claim('Chợ Sắt',160,170,12,'destination'),true);
  assert.equal(labels.claim('Chợ Sắt',160,170,12,'lm:chosat'),false);
  assert.equal(labels.claim('Bãi xe',164,170,11,'parking:1'),false);
  assert.equal(labels.claim('Quán ăn',290,300,11,'food:1'),true);
  assert.equal(labels.claim('Quán ăn',290,300,11,'food:1'),false);
  assert.equal(createLabelPlacer(390,500,.2).showMinor,false);
});

test('HTML map labels reserve measured font, padding and line height at the drawn centre',()=>{
  let calls=0;const labels=createLabelPlacer(390,500,.8,()=>{calls++;return {width:160,height:24};});
  assert.equal(labels.claim('Quán Hoa',160,170,11,'destination'),true);
  assert.equal(labels.claim('Nhà hát lớn',160,190,11,'landmark'),false,'24px HTML pills cannot overlap vertically');
  assert.equal(labels.claim('Quán ăn',310,170,11,'food'),false,'text plus pill padding reserves the full horizontal extent');
  assert.equal(labels.claim('Cầu',310,220,11,'bridge'),false,'a measured label cannot clip beyond the viewport');
  assert.equal(labels.claim('Bãi xe',160,202,11,'parking'),true);
  assert.equal(calls,5);
});

test('phone map fills app and keeps one title/close path with floating controls',()=>{
  const map=read('js/map2/index.js'),css=read('css/map2.css');
  assert.doesNotMatch(map,/id="map2Close"|id="map2Mode"|<header><strong>HẢI PHÒNG/);
  for(const id of ['map2Sheet','map2SheetHandle','map2RouteAction','map2LayerButton','map2Layers','map2Modes','map2Attribution','map2Zoom'])assert.match(map,new RegExp(`id="${id}"`));
  assert.match(css,/#map2View,#phone #map2View\{position:absolute;inset:0/);
  assert.match(css,/#map2LayerPanel\[hidden\]\{display:none\}/);
  assert.match(read('css/phone.css'),/body:has\(#phone:not\(\[hidden\]\)\) #minimap\{visibility:hidden\}/);
  assert.match(read('js/phone/registry.js'),/launcher.onclick=\(\)=>host.hidden\?openPhone\(\):closePhone\(\)/);
});

test('registry exposes only solo apps in public solo', () => {
  const a=registerPhoneApp({id:'test-map',title:{vi:'Bản đồ'},solo:true,mount(){}});
  const b=registerPhoneApp({id:'test-mail',title:{vi:'Thư'},solo:false,mount(){}});
  assert.ok(visiblePhoneApps(true).some(x=>x.id==='test-map'));
  assert.ok(!visiblePhoneApps(true).some(x=>x.id==='test-mail'));
  a();b();
});
test('P/M/Esc respect typing fields and modifier keys', () => {
  const e=(key,target={tagName:'BODY'},extra={})=>({key,target,...extra});
  assert.equal(phoneKeyAction(e('p'),false),'home');assert.equal(phoneKeyAction(e('M'),false),'map');
  assert.equal(phoneKeyAction(e('Escape'),true),'back');assert.equal(phoneKeyAction(e('Escape'),false),null);
  assert.equal(phoneKeyAction(e('m',{tagName:'INPUT'}),true),null);
  assert.equal(phoneKeyAction(e('p',{tagName:'DIV',isContentEditable:true}),true),null);
  assert.equal(phoneKeyAction(e('m',{tagName:'BODY'},{ctrlKey:true}),true),null);
});
test('route result remains unchanged on fixed graph', () => {
  const graph={nodes:[{x:0,z:0,out:[0]},{x:100,z:0,out:[1]}],edges:[{a:0,b:1,L:100,c:'r',xs:[0,100],zs:[0,0]}]};
  const result=route(graph,{x:0,z:0},{x:100,z:0},'walk');
  assert.equal(result.metres,100);assert.deepEqual(result.steps,[0]);
});
test('off route for two seconds reroutes once; return and stillness do not', () => {
  const policy=createReroutePolicy();const points=[[0,0],[200,0]];
  const at=(x,z,now)=>policy.update({position:{x,z},points,mode:'walk',now});
  assert.equal(at(0,0,1000),false);
  assert.equal(at(5,25,1500),false);
  assert.equal(at(10,30,2500),false);
  assert.equal(at(15,32,3600),true);
  assert.equal(at(20,34,4500),false);
  assert.equal(at(25,0,5500),false);
  assert.equal(at(25,0,8500),false);
});
test('reverse travel reroutes after sustained movement; passenger never reroutes', () => {
  const policy=createReroutePolicy(),points=[[0,0],[200,0]];
  const at=(x,now,passenger=false)=>policy.update({position:{x,z:0},points,mode:'drive',now,passenger});
  at(100,1000);at(96,1500);at(92,2000);at(88,2500);assert.equal(at(84,3500),false);assert.equal(at(80,4700),true);
  assert.equal(at(60,8000,true),false);
});
test('10 Hz walking samples accumulate motion instead of appearing stationary', () => {
  const policy=createReroutePolicy(),points=[[0,0],[300,0]];let count=0;
  for(let i=0;i<36;i++)if(policy.update({position:{x:i*.35,z:i===0?0:30},points,now:1000+i*100}))count++;
  assert.equal(count,1);
});

test('interactive map pins reserve their complete icon and caption hit area',()=>{
  const placer=createLabelPlacer(390,844,1,()=>({width:80,height:24}));
  assert.equal(placer.claim('Quán Hoa',190,300,12,'pin',{width:100,height:76}),true);
  assert.equal(placer.claim('Nearby street',190,333,12,'street'),false);
  assert.equal(placer.claim('Next street',190,360,12,'street2'),true);
  assert.equal(placer.claim('Edge pin',190,20,12,'edge',{width:100,height:76}),false);
});
