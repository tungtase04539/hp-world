import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDocument, makeStorage} from './net/dom_stub.mjs';
import {initLeanHUD} from '../js/ui/lean-hud.js';

test('production touch controller folds after four seconds, wakes, remembers map and honors the Settings switch', t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const {hud,groups,toggles,objective}=fixture();
  assert.equal(objective.hidden,true,'unpublished quest data never becomes a fake active quest');
  document.dispatchEvent(new CustomEvent('hp:hud-objective',{detail:{title:'A real quest',task:'A real step'}}));
  assert.equal(objective.hidden,false);
  assert.equal(objective.querySelector('.lean-guide-copy').textContent,'A real quest');
  assert.equal(hud.classList.contains('lean-idle'),false);
  t.mock.timers.tick(2000);
  assert.equal(objective.querySelector('.lean-guide-copy').textContent,'A real step');
  t.mock.timers.tick(1999);assert.equal(hud.classList.contains('lean-idle'),false);
  t.mock.timers.tick(1);assert.equal(hud.classList.contains('lean-idle'),true);
  assert.equal(groups.top.classList.contains('lean-collapsed'),true);
  assert.equal(objective.classList.contains('lean-collapsed'),true);
  document.dispatchEvent(new Event('pointerdown'));
  assert.equal(hud.classList.contains('lean-idle'),false);
  assert.equal(groups.top.classList.contains('lean-collapsed'),false);
  toggles.map.onclick();
  assert.equal(groups.map.classList.contains('lean-collapsed'),true);
  let saved=JSON.parse(localStorage.getItem('hp3d.hud.lean.v1'));
  assert.equal(saved.mapCollapsed,true);
  // A first-use label writes independently; a later collapse must retain it.
  saved.seen=['btnJumpT'];localStorage.setItem('hp3d.hud.lean.v1',JSON.stringify(saved));
  toggles.map.onclick();saved=JSON.parse(localStorage.getItem('hp3d.hud.lean.v1'));
  assert.deepEqual(saved.seen,['btnJumpT']);
  saved.noFade=true;localStorage.setItem('hp3d.hud.lean.v1',JSON.stringify(saved));
  document.dispatchEvent(new Event('hp:hud-lean-preference'));t.mock.timers.tick(4000);
  assert.equal(hud.classList.contains('lean-no-fade'),true);
  assert.equal(groups.top.classList.contains('lean-collapsed'),true,'accessible mode still replaces text with an icon');
});

function fixture(layout="phone"){
  globalThis.document = makeDocument();
  globalThis.localStorage = makeStorage();
  globalThis.window = new EventTarget();
  const watches = [];
  globalThis.MutationObserver = class {
    constructor(fn) { this.fn = fn; }
    observe(node) { watches.push({node,fn:this.fn}); }
  };
  const create = document.createElement;
  document.createElement = tag => { const n=create(tag);n.style={getPropertyValue(k){return this[k]||'';},setProperty(k,v){this[k]=v;}};return n; };
  if(layout!=='pc')document.body.classList.add('touch');
  const hud=document.getElementById('hud'),groups={},toggles={};
  for(const key of ['top','left','map']){
    const group=create('section'),toggle=create('button'),body=create('div');body.className='hud-body';
    group.id='hud-'+key;group.append(toggle,body);hud.append(group);groups[key]=group;toggles[key]=toggle;
  }
  const objective=create('section'),button=create('button'),title=create('strong'),task=create('span'),distance=create('small');
  button.className='hud-objective-open';title.textContent='Generic startup copy';button.append(title,task,distance);objective.append(button);hud.append(objective);
  initLeanHUD({hud,groups,toggles,objective,layout:{kind:layout}});
  return {hud,groups,toggles,objective,distance,watches};
}

test('quest distance refreshes from its real producer without route or title churn',async()=>{
  const {objective,distance,watches}=fixture('pc');
  document.dispatchEvent(new CustomEvent('hp:hud-objective',{detail:{title:'Real quest',task:'Real step'}}));
  const watch=watches.find(w=>w.node===distance);
  assert.ok(watch,'distance source has its own observer');
  distance.textContent='North · 405 m';watch.fn();await Promise.resolve();
  assert.equal(objective.querySelector('.lean-guide-distance').textContent,'North · 405 m');
  distance.textContent='North · 382 m';watch.fn();await Promise.resolve();
  assert.equal(objective.querySelector('.lean-guide-distance').textContent,'North · 382 m');
});

test('PC fades during movement, stays awake when stopped, and loads separate device collapse choices',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {hud,groups,toggles}=fixture('pc');
  localStorage.setItem('hp3d.hud.lean.v1',JSON.stringify({mapCollapsed:true}));
  const motion=moving=>document.dispatchEvent(new CustomEvent('hp:hud-motion',{detail:moving}));
  motion(false);t.mock.timers.tick(6000);assert.equal(hud.classList.contains('lean-idle'),false);
  motion(true);t.mock.timers.tick(3999);assert.equal(hud.classList.contains('lean-idle'),false);
  t.mock.timers.tick(1);assert.equal(hud.classList.contains('lean-idle'),true);
  document.dispatchEvent(new Event('keydown'));t.mock.timers.tick(10);assert.equal(hud.classList.contains('lean-idle'),true,'WASD alone cannot wake');
  motion(false);t.mock.timers.tick(999);assert.equal(hud.classList.contains('lean-idle'),true);
  t.mock.timers.tick(1);assert.equal(hud.classList.contains('lean-idle'),false);
  toggles.map.onclick();assert.equal(groups.map.classList.contains('lean-collapsed'),true);
  assert.equal(JSON.parse(localStorage.getItem('hp3d.hud.lean.v1')).mapCollapsed,true,'saving PC preferences preserves the legacy phone choice');
  toggles.map.onclick();
  const independent=JSON.parse(localStorage.getItem('hp3d.hud.lean.v1'));
  assert.equal(independent.layouts.pc.mapCollapsed,false);
  assert.equal(independent.mapCollapsed,true,'expanding the PC map cannot overwrite the collapsed legacy phone map');
  toggles.map.onclick();
  document.dispatchEvent(new CustomEvent('hp:hud-layout',{detail:{kind:'tablet'}}));
  assert.equal(groups.map.classList.contains('lean-collapsed'),false,'PC compass does not collapse the tablet map');
  document.dispatchEvent(new CustomEvent('hp:hud-layout',{detail:{kind:'pc'}}));
  assert.equal(groups.map.classList.contains('lean-collapsed'),true);
  motion(true);t.mock.timers.tick(4000);document.dispatchEvent(new Event('hp:hud-news'));
  assert.equal(hud.classList.contains('lean-idle'),false,'news wakes a moving PC');
});
