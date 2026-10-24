import test from 'node:test';
import assert from 'node:assert/strict';
import { createReroutePolicy, route } from '../js/map2/core.js';
import { registerPhoneApp, visiblePhoneApps, phoneKeyAction } from '../js/phone/registry.js';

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
