import test from 'node:test';
import assert from 'node:assert/strict';
import {createTestDocument} from '../../tools/qa/i1d_test_support.mjs';
import {createSoOverlay,createShutterTimer} from '../../js/v2/so_overlay.js';

function fakeClock({repeatIds=false}={}) {
 const active=new Map(),tasks=[],events=[];
 let nextId=0;
 return {
  active,tasks,events,
  setTimeout(fn,ms){
   const id=repeatIds?1:++nextId;
   active.set(id,fn);tasks.push({id,fn,ms});
   events.push({event:'arm',id,ms,pending:active.size});
   return id;
  },
  clearTimeout(id){active.delete(id);events.push({event:'cancel',id,pending:active.size});},
  latest(){assert.ok(tasks.length,'a timer was scheduled');return tasks.at(-1);},
  fire(task){
   // A retained callback may run after cancellation, even after its id is reused.
   if(active.get(task.id)===task.fn)active.delete(task.id);
   events.push({event:'fire',id:task.id,pending:active.size});task.fn();
  },
 };
}

// The shared DOM is a bare EventTarget: send the capture event to the root.
function shutterEvent(root,shutter) {
 const event=new Event('click',{cancelable:true});
 Object.defineProperty(event,'target',{value:shutter});
 root.dispatchEvent(event);
 return event;
}

function withOverlay(t,run) {
 const saved={document:globalThis.document,setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout};
 const hadDocument=Object.hasOwn(globalThis,'document');
 const doc=createTestDocument(),clock=fakeClock(),overlays=[];
 doc.documentElement.lang='en';
 globalThis.document=doc;
 // createShutterTimer captures these defaults when createSoOverlay is called.
 globalThis.setTimeout=clock.setTimeout;globalThis.clearTimeout=clock.clearTimeout;
 const game={soOptions:{document:doc},photoMode:{camera:{}},dayNight:{hours:10}};
 const service={missionId:null,status:'ready',online:false,current:()=>true};
 const content={catalog:{rows:[],byId:{}}};
 const identities=new WeakMap();let nextIdentity=0;
 const identity=value=>{if(!value)return null;if(!identities.has(value))identities.set(value,++nextIdentity);return identities.get(value);};
 const h={doc,clock,game,service,content,
  addRoot(name){
   const root=doc.createElement('section');root.className='d4-photo';root.dataset.owner=name;doc.body.append(root);
   const shutter=doc.createElement('button');shutter.className='a4-shutter';root.append(shutter);
   const photo={root,shutter,clicks:0};
   shutter.click=()=>{
    photo.clicks++;
    // Explicitly re-enter the real intercept to prove the timer's bypass.
    const event=shutterEvent(root,shutter);
    clock.events.push({event:'shutter',owner:name,clicks:photo.clicks,prevented:event.defaultPrevented,pending:clock.active.size});
    assert.equal(event.defaultPrevented,false,'the delayed shutter bypasses interception');
   };
   return photo;
  },
  createOverlay(){const overlay=createSoOverlay({game,service,content});overlays.push(overlay);return overlay;},
  update(){
   h.overlay.update();
   clock.events.push({event:'update',root:doc.querySelector('.d4-photo')?.dataset.owner??null,photoMode:identity(game.photoMode),camera:identity(game.photoMode?.camera),pending:clock.active.size});
  },
  cycle(photo){photo.root.querySelector('.so16-timer').click();},
  arm(photo){
   const event=shutterEvent(photo.root,photo.shutter);
   assert.equal(event.defaultPrevented,true,'the real capture listener intercepts the shutter');
   assert.equal(clock.active.size,1);
   return clock.latest();
  },
 };
 try{
  h.a=h.addRoot('A');h.overlay=h.createOverlay();h.update();
  return run(h);
 }finally{
  try{for(const overlay of overlays)overlay.dispose();}
  finally{
   globalThis.setTimeout=saved.setTimeout;globalThis.clearTimeout=saved.clearTimeout;
   if(hadDocument)globalThis.document=saved.document;else delete globalThis.document;
   t.diagnostic(JSON.stringify(clock.events));
  }
  assert.equal(clock.active.size,0,'overlay cleanup leaves no active timers');
 }
}

test('NX69 retired root A cannot trigger the replacement root B shutter',t=>withOverlay(t,h=>{
 h.cycle(h.a);const old=h.arm(h.a);
 h.a.root.remove();const b=h.addRoot('B');h.update();
 const pendingAfterAttach=h.clock.active.size;
 h.clock.fire(old);
 // Keep this first: the untouched base must fail on the actual wrong click.
 assert.equal(b.clicks,0,'root B must not receive root A countdown');
 assert.equal(h.a.clicks,0);
 assert.equal(h.a.root._listeners.click,undefined,'root A capture listener is removed');
 assert.equal(pendingAfterAttach,0,'attaching B eagerly cancels A countdown');
 assert.equal(h.clock.active.size,0);
 h.clock.fire(h.arm(b));assert.equal(b.clicks,1,'the replacement owner can take a fresh photo');
}));

for(const seconds of [3,10])test(`NX69 same-root ${seconds}s fires once and bypass resets`,t=>withOverlay(t,h=>{
 h.cycle(h.a);if(seconds===10)h.cycle(h.a);
 const first=h.arm(h.a);assert.equal(first.ms,seconds*1000);assert.equal(h.a.clicks,0);
 h.update();assert.equal(h.clock.active.size,1,'an unchanged frame keeps the arm');
 h.clock.fire(first);assert.equal(h.a.clicks,1);assert.equal(h.clock.active.size,0);
 h.clock.fire(first);assert.equal(h.a.clicks,1,'a delivered callback cannot fire twice');
 const next=h.arm(h.a);h.clock.fire(next);assert.equal(h.a.clicks,2);
}));

test('NX69 delay control cycles off/3/10/off and cancels both delays',t=>withOverlay(t,h=>{
 const button=h.a.root.querySelector('.so16-timer');
 assert.match(button.textContent,/Off/);
 assert.equal(shutterEvent(h.a.root,h.a.shutter).defaultPrevented,false);assert.equal(h.clock.active.size,0);
 h.cycle(h.a);assert.match(button.textContent,/3 s/);const three=h.arm(h.a);
 h.cycle(h.a);assert.match(button.textContent,/10 s/);assert.equal(h.clock.active.size,0);
 h.clock.fire(three);assert.equal(h.a.clicks,0);
 const ten=h.arm(h.a);assert.equal(ten.ms,10000);
 h.cycle(h.a);assert.match(button.textContent,/Off/);assert.equal(h.clock.active.size,0);
 h.clock.fire(ten);assert.equal(h.a.clicks,0);
 assert.equal(shutterEvent(h.a.root,h.a.shutter).defaultPrevented,false);
 assert.equal(h.clock.tasks.length,2,'off does not schedule another capture');
}));

for(const owner of ['camera','photoMode'])for(const update of [true,false]){
 test(`NX69 changed ${owner} retires the arm ${update?'during update':'at expiry without update'}`,t=>withOverlay(t,h=>{
  h.cycle(h.a);const old=h.arm(h.a),mode=h.game.photoMode,camera=mode.camera;
  if(owner==='camera'){mode.camera={};assert.equal(h.game.photoMode,mode);}
  else{h.game.photoMode={camera};assert.equal(h.game.photoMode.camera,camera);}
  if(update){h.update();assert.equal(h.clock.active.size,0,'owner change eagerly cancels the timer');}
  h.clock.fire(old);assert.equal(h.a.clicks,0,'an old camera owner cannot capture');
  assert.equal(h.clock.active.size,0);
  h.update();h.clock.fire(h.arm(h.a));assert.equal(h.a.clicks,1,'the new owner can arm');
 }));
}

for(const state of ['hidden','disconnected'])test(`NX69 ${state} root is rejected without update`,t=>withOverlay(t,h=>{
 h.cycle(h.a);const old=h.arm(h.a);
 if(state==='hidden')h.a.root.hidden=true;else h.a.root.remove();
 h.clock.fire(old);assert.equal(h.a.clicks,0);assert.equal(h.clock.active.size,0);
 // Reconnect/reveal with a fresh normal Photo4 owner.
 h.a.root.hidden=false;if(!h.a.root.isConnected)h.doc.body.append(h.a.root);
 h.game.photoMode={camera:h.game.photoMode.camera};h.update();
 h.clock.fire(h.arm(h.a));assert.equal(h.a.clicks,1);
}));

test('NX69 closed root cancels eagerly and reopening cannot revive its callback',t=>withOverlay(t,h=>{
 h.cycle(h.a);const old=h.arm(h.a),camera=h.game.photoMode.camera;
 h.game.photoMode=null;h.a.root.hidden=true;h.update();h.update();
 assert.equal(h.clock.active.size,0);assert.equal(h.a.root.querySelector('.so16-overlay').hidden,true);
 h.game.photoMode={camera};h.a.root.hidden=false;h.update();
 const next=h.arm(h.a);h.clock.fire(old);
 assert.equal(h.a.clicks,0);assert.equal(h.clock.active.size,1);
 h.clock.fire(next);assert.equal(h.a.clicks,1);
}));

test('NX69 hiding the actual root eagerly cancels even with the same photoMode',t=>withOverlay(t,h=>{
 h.cycle(h.a);const old=h.arm(h.a),mode=h.game.photoMode;
 h.a.root.hidden=true;h.update();h.update();assert.equal(h.clock.active.size,0);
 h.a.root.hidden=false;h.update();assert.equal(h.game.photoMode,mode);
 h.clock.fire(old);assert.equal(h.a.clicks,0);
 h.clock.fire(h.arm(h.a));assert.equal(h.a.clicks,1);
}));

test('NX69 removed root cancels before a later replacement reopens',t=>withOverlay(t,h=>{
 h.cycle(h.a);const old=h.arm(h.a);
 h.a.root.remove();h.update();assert.equal(h.clock.active.size,0);
 const b=h.addRoot('B');h.game.photoMode={camera:{}};h.update();
 h.clock.fire(old);assert.equal(b.clicks,0);assert.equal(h.a.root._listeners.click,undefined);
 h.clock.fire(h.arm(b));assert.equal(b.clicks,1);
}));

test('NX69 decorative guide and UI hiding preserve the photo owner and timer',t=>withOverlay(t,h=>{
 const mode=h.game.photoMode,camera=mode.camera;
 const hide=[
  ()=>{h.a.root.querySelector('.so16-guide').hidden=true;},
  ()=>h.a.root.querySelector('.so16-hide-toggle').click(),
  ()=>h.doc.body.classList.add('hide-ui'),
  ()=>{h.game.soOptions.isUIHidden=()=>true;},
  ()=>{h.a.root.dataset.hideUi='true';},
 ];
 for(const change of hide){
  if(!h.clock.tasks.length)h.cycle(h.a);
  const task=h.arm(h.a);change();h.update();
  assert.equal(h.a.root.hidden,false);assert.equal(h.game.photoMode,mode);assert.equal(mode.camera,camera);
  assert.equal(h.clock.active.size,1,'decorative hiding keeps the countdown');
  h.clock.fire(task);
 }
 assert.equal(h.a.clicks,hide.length);
}));

test('NX69 old callback cannot clear a newer arm on the same root',t=>withOverlay(t,h=>{
 h.cycle(h.a);const old=h.arm(h.a),next=h.arm(h.a);
 assert.notEqual(old.id,next.id);assert.equal(h.clock.active.size,1);
 h.clock.fire(old);assert.equal(h.a.clicks,0);assert.equal(h.clock.active.size,1);
 assert.match(h.a.root.querySelector('.so16-timer').textContent,/Counting/);
 h.clock.fire(next);assert.equal(h.a.clicks,1);assert.equal(h.clock.active.size,0);
 h.clock.fire(old);h.clock.fire(next);assert.equal(h.a.clicks,1);
}));

test('NX69 disposal is repeatable and a fresh overlay still works',t=>withOverlay(t,h=>{
 h.cycle(h.a);const old=h.arm(h.a);
 h.overlay.dispose();h.overlay.dispose();h.update();
 assert.equal(h.clock.active.size,0);assert.equal(h.a.root._listeners.click,undefined);
 assert.equal(h.a.root.querySelector('.so16-overlay'),null);
 assert.equal(h.a.root.classList.contains('so16-saving'),false);
 h.overlay=h.createOverlay();h.update();h.cycle(h.a);const next=h.arm(h.a);
 h.clock.fire(old);assert.equal(h.a.clicks,0);assert.equal(h.clock.active.size,1);
 h.clock.fire(next);assert.equal(h.a.clicks,1);
}));

test('NX69 shutter is resolved inside the captured root at fire time',t=>withOverlay(t,h=>{
 h.cycle(h.a);const task=h.arm(h.a);let replacementClicks=0;
 h.a.shutter.remove();const replacement=h.doc.createElement('button');replacement.className='a4-shutter';
 replacement.click=()=>{replacementClicks++;assert.equal(shutterEvent(h.a.root,replacement).defaultPrevented,false);};
 h.a.root.append(replacement);h.clock.fire(task);
 assert.equal(h.a.clicks,0);assert.equal(replacementClicks,1);
}));

test('NX69 timer tickets stay distinct when every timer id is 1',t=>{
 const clock=fakeClock({repeatIds:true});let clicks=0;
 const timer=createShutterTimer({...clock,isOpen:()=>true,shutter:()=>({click(){clicks++;}})});
 try{
  timer.cycle();timer.arm();const old=clock.latest();timer.arm();const next=clock.latest();
  assert.equal(old.id,1);assert.equal(next.id,1);
  clock.fire(old);assert.equal(clicks,0);assert.equal(timer.pending,true);assert.equal(clock.active.get(1),next.fn);
  clock.fire(next);assert.equal(clicks,1);assert.equal(timer.pending,false);assert.equal(clock.active.size,0);
  clock.fire(old);clock.fire(next);assert.equal(clicks,1);
  timer.arm();const canceled=clock.latest();timer.cancel();timer.cancel();
  clock.fire(canceled);assert.equal(clicks,1);assert.equal(timer.pending,false);
 }finally{timer.dispose();timer.dispose();assert.equal(clock.active.size,0);t.diagnostic(JSON.stringify(clock.events));}
});

test('NX69 optional capture refuses null and captures exactly once per arm',t=>{
 const clock=fakeClock();let owner=null,captures=0,clicks=0;
 const timer=createShutterTimer({...clock,isOpen:()=>true,capture:()=>{captures++;return owner;},isCurrent:snap=>snap===owner,
  shutter:snap=>{assert.equal(snap,owner);return {click(){clicks++;}};}});
 try{
  assert.equal(timer.arm(),false);assert.equal(captures,0);
  timer.cycle();assert.equal(timer.arm(),false);assert.equal(captures,1);assert.equal(clock.tasks.length,0);
  owner={};assert.equal(timer.arm(),true);assert.equal(captures,2);
  clock.fire(clock.latest());assert.equal(captures,2);assert.equal(clicks,1);
  timer.arm();owner={};clock.fire(clock.latest());assert.equal(captures,3);assert.equal(clicks,1);assert.equal(timer.pending,false);
 }finally{timer.dispose();assert.equal(clock.active.size,0);t.diagnostic(JSON.stringify(clock.events));}
});

test('NX69 legacy zero-argument shutter keeps the open-state guard',t=>{
 const clock=fakeClock();let open=true,clicks=0;
 const timer=createShutterTimer({...clock,isOpen:()=>open,shutter:()=>({click(){clicks++;}})});
 try{
  assert.equal(timer.cycle(),3);assert.equal(timer.arm(),true);clock.fire(clock.latest());assert.equal(clicks,1);
  assert.equal(timer.cycle(),10);timer.arm();open=false;clock.fire(clock.latest());assert.equal(clicks,1);
  assert.equal(timer.arm(),false);assert.equal(timer.cycle(),0);assert.equal(timer.arm(),false);
 }finally{timer.dispose();assert.equal(clock.active.size,0);t.diagnostic(JSON.stringify(clock.events));}
});

test('NX69 bypass is restored when the existing shutter throws',t=>{
 const clock=fakeClock();let fail=true,clicks=0;
 const timer=createShutterTimer({...clock,isOpen:()=>true,shutter:()=>({click(){
  assert.equal(timer.bypass,true);if(fail)throw Error('shutter failure');clicks++;
 }})});
 try{
  timer.cycle();timer.arm();assert.throws(()=>clock.fire(clock.latest()),/shutter failure/);
  assert.equal(timer.bypass,false);assert.equal(timer.pending,false);
  fail=false;timer.arm();clock.fire(clock.latest());assert.equal(clicks,1);assert.equal(timer.bypass,false);
 }finally{timer.dispose();assert.equal(clock.active.size,0);t.diagnostic(JSON.stringify(clock.events));}
});
