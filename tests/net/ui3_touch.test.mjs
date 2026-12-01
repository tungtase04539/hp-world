import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeDocument} from './dom_stub.mjs';
import {emit} from '../../js/gamehooks.js';
import {input, consumeInteract, consumeJump, isAutoRun, pressInteract, releaseKeys} from '../../js/input.js';
import {early} from '../../js/ui/touch.js';
import {quickAt} from '../../js/ui/wheel-view.js';
import {sectorAt} from '../../js/ui/wheel.js';

const handlers={};
globalThis.document=makeDocument();
document.documentElement.lang='vi';
document.addEventListener=(type,fn)=>{(handlers[type]??=[]).push(fn);};
globalThis.window={innerWidth:390,innerHeight:844,addEventListener:(type,fn)=>{(handlers[type]??=[]).push(fn);}};
const add=(id,parent=document.body)=>{const b=document.createElement(id.startsWith('btn')||id==='ctxBtn'?'button':'div');b.id=id;parent.appendChild(b);return b;};
const controls=add('touchControls');
const joy=add('joystick',controls);add('joyKnob',joy);add('joyRun',joy);
const buttons=add('touchButtons',controls);
for(const id of ['ctxBtn','btnJumpT','btnHorn'])add(id,buttons);
const throttle=add('throttle',controls);add('throttleKnob',throttle);
const badge=add('autoRunBadge',controls);add('badgeIcon',badge);add('autoRunText',badge);
const byId=id=>document.getElementById(id);
const fire=(type,ev={})=>{for(const fn of handlers[type]||[])fn({type,preventDefault(){},stopPropagation(){},...ev});};
early();emit('worldReady');

test('UI3: keyboard/native clicks reach interaction and jump once; icons and labels exist',()=>{
  emit('prompt',{kind:'npc'});
  byId('ctxBtn').click();assert.equal(consumeInteract(),true);assert.equal(consumeInteract(),false);
  byId('btnJumpT').click();assert.equal(consumeJump(),true);assert.equal(consumeJump(),false);
  for(const id of ['ctxBtn','btnJumpT','btnHorn','btnRideT']){
    assert.ok(byId(id).getAttribute('aria-label'));assert.ok(byId(id).querySelector('svg'));
  }
  emit('prompt',null);byId('ctxBtn').click();assert.equal(consumeInteract(),false);
});
test('UI3: call-vehicle proxy preserves original handler; mount retains horn/throttle',()=>{
  let calls=0;byId('btnMoto').addEventListener('click',()=>calls++);
  byId('btnRideT').click();assert.equal(calls,1);
  emit('mount',true);
  assert.equal(byId('btnRunT'),null);
  assert.equal(byId('btnJumpT').classList.contains('hidden'),true);
  assert.equal(byId('btnHorn').classList.contains('hidden'),false);
  assert.equal(throttle.classList.contains('hidden'),true);
  byId('btnHorn').click();assert.equal(consumeJump(),true);
  emit('mount',false);
});
test('lean touch: pushing the stick fully runs without a separate Run button; blur/resize cancels',()=>{
  for(const reason of ['blur','resize']){
    fire('pointerdown',{pointerType:'touch',pointerId:77,clientX:88,clientY:708,target:document.body});
    fire('pointermove',{pointerId:77,clientX:88,clientY:648});
    assert.equal(input.forward,1);assert.equal(input.run,true);assert.equal(byId('btnRunT'),null);
    fire(reason);assert.equal(isAutoRun(),false);assert.equal(input.forward,0);assert.equal(input.run,false);
  }
});
test('lean touch: a stationary full-stick hold engages autorun before a second action; pullback and cancel clear it',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let now=100;t.mock.method(performance,'now',()=>now);
  fire('pointerdown',{pointerType:'touch',pointerId:79,clientX:88,clientY:708,target:document.body});
  fire('pointermove',{pointerId:79,clientX:88,clientY:648});
  assert.equal(input.run,true);assert.equal(isAutoRun(),false);
  now=1100;t.mock.timers.tick(1000);
  assert.equal(isAutoRun(),true);assert.equal(input.forward,1);
  byId('btnJumpT').click();assert.equal(consumeJump(),true);assert.equal(input.forward,1);assert.equal(isAutoRun(),true);
  fire('pointermove',{pointerId:79,clientX:88,clientY:738});
  assert.equal(isAutoRun(),false);assert.ok(input.forward<0);
  fire('pointercancel',{pointerId:79});assert.equal(input.forward,0);assert.equal(input.run,false);
});
test('UI3: canceled joystick never locks autorun, slider exposes actual keyboard value and resets',()=>{
  fire('pointerdown',{pointerType:'touch',pointerId:12,clientX:88,clientY:708,target:document.body});
  fire('pointermove',{pointerId:12,clientX:88,clientY:648});assert.equal(input.forward,1);
  fire('pointercancel',{pointerId:12});assert.equal(input.forward,0);assert.equal(isAutoRun(),false);
  const key=throttle._listeners.get('keydown')[0];key({key:'ArrowUp',preventDefault(){},stopPropagation(){}});
  assert.equal(throttle.getAttribute('aria-valuenow'),'1');assert.equal(input.forward,1);
  throttle._listeners.get('keyup')[0]();assert.equal(throttle.getAttribute('aria-valuenow'),'0');assert.equal(input.forward,0);
});
test('UI3: quick wheel picks visual centres and cancels inside hub/outside ring',()=>{
  for(let i=0;i<8;i++){const a=-Math.PI/2+i*Math.PI/4;assert.equal(quickAt(118*Math.cos(a),118*Math.sin(a),8,sectorAt),i);}
  assert.equal(quickAt(0,0,8,sectorAt),-1);assert.equal(quickAt(0,300,8,sectorAt),-1);
});

test('UI3: changing mount or opening the wheel cancels the held touch pointer',()=>{
  for(const reason of ['mount','wheel']) {
    fire('pointerdown',{pointerType:'touch',pointerId:31,clientX:88,clientY:708,target:document.body});
    fire('pointermove',{pointerId:31,clientX:88,clientY:648});assert.equal(input.forward,1);
    if(reason==='mount')emit('mount',true);else fire('hp3d:wheel-open');
    fire('pointermove',{pointerId:31,clientX:88,clientY:640});
    assert.equal(input.forward,0);assert.equal(isAutoRun(),false);
    fire('pointerup',{pointerId:31});emit('mount',false);
  }
});

test('UI3: joystick describes touch input and chat pill delegates to the existing chat control',()=>{
  assert.equal(joy.getAttribute('aria-hidden'),'false');assert.equal(joy.getAttribute('role'),'group');
  assert.match(joy.getAttribute('aria-label'),/chạm nửa trái/);
  const chat=add('btnChat');let clicks=0;chat.addEventListener('click',()=>clicks++);
  byId('touchChatT').click();assert.equal(clicks,1);
  for(const id of ['touchChatT','touchQuickT'])assert.ok(byId(id).getAttribute('aria-label'));
});
test('lean touch: production game context supplies speed and an independent vehicle slot beside a closer NPC',t=>{
  document.body.classList.add('touch');
  let tick;t.mock.method(globalThis,'setInterval',fn=>{tick=fn;return {unref(){}};});early();
  const vehicle={vel:10},ctx={pState:{mounted:vehicle},input,touchVehicleAction:()=>({kind:'mount',v:vehicle})};
  emit('worldReady',ctx);emit('mount',true);tick();
  assert.equal(joy.querySelector('strong').textContent,'36','real speed works without window.__hp');
  assert.match(joy.getAttribute('aria-label'),/ga/);
  ctx.pState.mounted=null;emit('mount',false);emit('prompt',{kind:'npc'});tick();
  assert.equal(byId('ctxBtn').disabled,false,'nearby NPC keeps its hero action');
  assert.equal(byId('btnRideT').dataset.vehicleState,'enter');
  byId('btnRideT').click();assert.equal(consumeInteract(true),'vehicle');assert.equal(consumeInteract(),false);
  byId('ctxBtn').click();assert.equal(consumeInteract(true),'context');
  pressInteract(true);releaseKeys();assert.equal(consumeInteract(true),null,'modal input cancellation clears its target too');
  ctx.touchVehicleAction=()=>null;tick();assert.equal(byId('btnRideT').dataset.vehicleState,'call');
});

test('mounted touch ride button requires a continuous 300 ms press',t=>{
  t.mock.timers.enable({apis:['setTimeout']});emit('mount',true);
  const el=byId('btnRideT');
  const pointer=type=>{for(const fn of el._listeners.get(type)||[])fn({pointerId:27,pointerType:'touch',preventDefault(){}});};
  pointer('pointerdown');t.mock.timers.tick(299);assert.equal(consumeInteract(),false);
  pointer('pointerup');t.mock.timers.tick(50);assert.equal(consumeInteract(),false);
  pointer('pointerdown');t.mock.timers.tick(300);assert.equal(consumeInteract(true),'vehicle');
  pointer('pointerup');emit('mount',false);
});
