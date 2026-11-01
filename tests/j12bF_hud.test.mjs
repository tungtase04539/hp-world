import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as hud from '../js/hobby/kite_hud.js';
import {createKiteState,launchKite,stepKite,kitePosition,resolveKite} from '../js/hobby/kite_sim.js';
class Element {
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.listeners={};this.style={setProperty(){}};this.hidden=false;this.textContent='';this.className='';this.classList={add(){},remove(){},toggle(){}};}
  append(...nodes){this.children.push(...nodes);}prepend(...nodes){this.children.unshift(...nodes);}get firstChild(){return this.children[0];}
  setAttribute(k,v){this.attributes[k]=v;}getAttribute(k){return this.attributes[k];}
  addEventListener(k,fn){(this.listeners[k]??=[]).push(fn);}removeEventListener(k,fn){this.listeners[k]=(this.listeners[k]||[]).filter(f=>f!==fn);}
  focus(){if(document.activeElement!==this)document.activeElement?.blur();document.activeElement=this;this.focused=true;}blur(){if(document.activeElement===this)document.activeElement=null;this.focused=false;this.onblur?.();}remove(){}setPointerCapture(){}
  fire(k,props={}){const e={button:0,pointerId:1,pointerType:'touch',clientX:0,clientY:0,preventDefault(){},stopPropagation(){},target:this,...props};this['on'+k]?.(e);for(const fn of this.listeners[k]||[])fn(e);}
}
function fixture(t,lang='vi'){
  const d=globalThis.document,w=globalThis.window;
  globalThis.document={documentElement:{lang},body:new Element('body'),createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag)};globalThis.window=new Element('window');
  t.after(()=>{globalThis.document=d;globalThis.window=w;});const input={steer:0,pay:0,reel:0};
  const h=hud.createKiteHud({vi:'Bãi ven sông Cấm',en:'Cấm Riverbank'},()=>{},input),all=[];
  const walk=e=>{all.push(e);e.children.forEach(walk);};walk(h.root);
  return {h,input,all,find:cls=>all.find(n=>n.className.split(' ').includes(cls))};
}
test('F7: tangle, landing, weather and lease use warning toasts; cooldown uses info',t=>{
  const f=fixture(t);
  assert.equal(typeof hud.kiteNotice,'function');const calls=[],game={ui:{toast:(...args)=>calls.push(args)}};
  for(const reason of ['tangled','landed','weather','lease','cooldown'])hud.kiteNotice(game,reason);
  assert.deepEqual(calls.map(c=>[c[1],c[2]?.icon]),[[2600,'warning'],[2600,'warning'],[2600,'warning'],[2600,'warning'],[2600,'info']]);
  f.h.remove();
});
test('F10: releasing a touch hold clears the focused button and input',t=>{
  const f=fixture(t),pay=f.find('kite-pay');pay.fire('pointerdown');assert.equal(f.input.pay,1);assert.notEqual(pay.focused,true);
  pay.fire('pointerup');assert.equal(f.input.pay,0);assert.equal(pay.focused,false);f.h.remove();
});
for(const lang of ['vi','en'])test('F11: two labelled hold buttons steer both ways and release/cancel/blur reset ('+lang+')',t=>{
  const f=fixture(t,lang),left=f.all.find(n=>n.attributes['aria-label']===(lang==='vi'?'Lái trái':'Steer left')),right=f.all.find(n=>n.attributes['aria-label']===(lang==='vi'?'Lái phải':'Steer right'));
  assert.ok(left);assert.ok(right);
  for(const [b,value] of [[left,-1],[right,1]])for(const release of ['pointerup','pointercancel','blur']){
    b.fire('pointerdown');assert.equal(f.input.steer,value);assert.equal(b.attributes['aria-pressed'],'true');b.fire(release);assert.equal(f.input.steer,0);assert.equal(b.attributes['aria-pressed'],'false');
    assert.ok(b.children.some(n=>n.tagName==='svg'));
  }assert.ok(f.all.some(n=>n.dataset.coach==='life.kite.fly'));f.h.remove();
});
test('G5: two thumbs can steer and reel/pay together; lifting either finger preserves the other hold',t=>{
 const f=fixture(t),left=f.find('kite-left'),pay=f.find('kite-pay'),reel=f.find('kite-reel');
 for(const button of [pay,reel]){
  left.fire('pointerdown',{pointerId:11});button.fire('pointerdown',{pointerId:22});assert.equal(f.input.steer,-1);
  assert.equal(button===pay?f.input.pay:f.input.reel,1);
  window.fire('pointerup',{pointerId:22});assert.equal(button===pay?f.input.pay:f.input.reel,0);assert.equal(f.input.steer,-1);
  button.fire('pointerdown',{pointerId:22});window.fire('pointerup',{pointerId:11});assert.equal(f.input.steer,0);assert.equal(button===pay?f.input.pay:f.input.reel,1);
  window.fire('pointercancel',{pointerId:22});assert.equal(button===pay?f.input.pay:f.input.reel,0);
 }
 left.fire('pointerdown',{pointerId:11});pay.fire('pointerdown',{pointerId:22});window.fire('blur');assert.deepEqual(f.input,{steer:0,pay:0,reel:0});f.h.remove();
});
test('F8: HUD warns after 0.2 s of low wind and holds the warning at least 1.5 s on recovery',t=>{
  const f=fixture(t),s=launchKite(createKiteState()),wind={ms:1.2,dx:1,dz:0};s.mode='flying';s.L=30;s.W=1.2;s.lowTime=.21;s.altitude=18;
  f.h.update(s,wind,.25,0,0);assert.equal(f.find('kite-warning').hidden,false);assert.match(f.find('kite-warning').textContent,/Gió yếu/);
  s.W=5;s.lowTime=0;for(let i=0;i<29;i++)f.h.update(s,wind,.05,0,0);assert.equal(f.find('kite-warning').hidden,false);
  for(let i=0;i<5;i++)f.h.update(s,wind,.05,0,0);assert.equal(f.find('kite-warning').hidden,true);f.h.remove();
});
test('F8 measured: low-wind warning gives at least 3 s from 18 m, including an abrupt lull',t=>{
  const f=fixture(t),s=launchKite(createKiteState()),wind={ms:1.2,dx:1,dz:0},hand={x:0,y:1.18,z:0};
  s.mode='flying';s.time=10;s.L=30;s.theta=Math.asin((18-hand.y)/(.92*s.L));let first=-1,landed=-1;
  for(let i=0;i<600;i++){stepKite(s,1/60,1.2,0,0);kitePosition(s,wind,hand);resolveKite(s,1/60,0,-Infinity);f.h.update(s,wind,1/60,0,0);
    if(first<0&&!f.find('kite-warning').hidden)first=(i+1)/60;if(s.mode==='landed'){landed=(i+1)/60;break;}}
  t.diagnostic(JSON.stringify({warningAt:first,landedAt:landed,leadSeconds:landed-first,requestedLeadSeconds:3,meetsRequestedLead:landed-first>=3}));assert.ok(first<=.35,'warning must precede stall mode');assert.ok(landed-first>=3,'warning must leave a real three-second rescue window');f.h.remove();
});
