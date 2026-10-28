import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeDocument} from './dom_stub.mjs';
import {emit} from '../../js/gamehooks.js';
import {input, consumeInteract, consumeJump, isAutoRun} from '../../js/input.js';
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
  for(const id of ['ctxBtn','btnJumpT','btnHorn','btnRunT','btnRideT']){
    assert.ok(byId(id).getAttribute('aria-label'));assert.ok(byId(id).querySelector('svg'));
  }
  emit('prompt',null);byId('ctxBtn').click();assert.equal(consumeInteract(),false);
});
test('UI3: call-vehicle proxy preserves original handler; mount retains horn/throttle',()=>{
  let calls=0;byId('btnMoto').addEventListener('click',()=>calls++);
  byId('btnRideT').click();assert.equal(calls,1);
  emit('mount',true);
  assert.equal(byId('btnRunT').classList.contains('hidden'),true);
  assert.equal(byId('btnJumpT').classList.contains('hidden'),true);
  assert.equal(byId('btnHorn').classList.contains('hidden'),false);
  assert.equal(throttle.classList.contains('hidden'),false);
  byId('btnHorn').click();assert.equal(consumeJump(),true);
  emit('mount',false);
});
test('UI3: Run toggles existing autorun; focus/resize cancels movement and reflects state',()=>{
  byId('btnRunT').click();assert.equal(isAutoRun(),true);
  assert.equal(byId('btnRunT').getAttribute('aria-pressed'),'true');
  fire('blur');assert.equal(isAutoRun(),false);assert.equal(input.forward,0);
  byId('btnRunT').click();fire('resize');assert.equal(isAutoRun(),false);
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
