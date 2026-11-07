import test from 'node:test';
import assert from 'node:assert/strict';
import {createI1PhoneKit,I1_PHONE_KIT_APPS} from '../../js/v2/phone/kit.js';
import {mountI1Phone} from '../../js/v2/phone/lifecycle.js';
import {V2_APPS} from '../../js/phone/v2_apps.js';
import {withTestDOM,deferred,turn} from '../../tools/qa/i1d_test_support.mjs';

test('I1d real kit exposes all nine distinct launcher apps and stays inert when off',async()=>withTestDOM(async({host,doc})=>{
  assert.deepEqual(I1_PHONE_KIT_APPS.map(x=>x.id),V2_APPS.map(x=>x.id));
  assert.equal(new Set(V2_APPS.map(x=>x.icon)).size,9);
  const off=createI1PhoneKit({enabled:false,doc});assert.equal(off.enabled,false);assert.equal(doc.head.children.length,0);
  const done=mountI1Phone(host,{game:{v2:{getV2Enabled:()=>false}}},{},{app:'fleet',initialize(){assert.fail('off initialized');}});
  assert.equal(typeof done,'function');assert.equal(host.children.length,0);done();off.dispose();
  for(const row of V2_APPS){const {mount}=await import('../../'+row.module);const stop=mount(host,{game:{v2:{getV2Enabled:()=>false}}},{});assert.equal(typeof stop,'function',row.id);stop();}
  assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
  const {mountServicePrompt,mountTill}=await import('../../js/v2/services_ui.js'),game={v2:{getV2Enabled:()=>false}};
  mountServicePrompt(host,{game,kind:'eat'}).destroy();mountTill(host,{game}).destroy();
  const {createCupsTab}=await import('../../js/v2/cups_tab.js'),cups=createCupsTab({game});cups.show(host,'cups');cups.dispose();
  assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
}));

test('I1d readiness signal is attached after async boot and immediately releases the mounted view',async()=>withTestDOM(async({host,doc})=>{
  const controller=new AbortController(),game={v2:{getV2Enabled:()=>true,whenV2Ready:async()=>({enabled:true,signal:controller.signal})}};let clean=0;
  const stop=mountI1Phone(host,{game},{},{app:'fleet',initialize:view=>{view.own(()=>clean++);}});await stop.ready;controller.abort();assert.equal(clean,1);assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);stop();
}));
test('I1d service, till and cups public disposers cancel readiness without a late request or DOM update',async()=>withTestDOM(async({host,doc})=>{
  const {mountServicePrompt,mountTill}=await import('../../js/v2/services_ui.js'),{createCupsTab}=await import('../../js/v2/cups_tab.js');
  for(const app of ['service','till','cups']){
    const wait=deferred(),game={net:{online:true,economyAccountId:()=> 'fixture'},v2:{getV2Enabled:()=>true,whenV2Ready:()=>wait.promise}};
    let stop,ready;
    if(app==='cups'){const cups=createCupsTab({game});cups.show(host,'cups');stop=()=>cups.dispose();}
    else{const view=app==='service'?mountServicePrompt(host,{game,kind:'eat',seller:{id:'fixture'}}):mountTill(host,{game});stop=view.destroy;ready=view.ready;}
    stop();host.textContent='replacement';wait.resolve({enabled:true,ports:{request(){assert.fail('request after '+app+' close');}}});await ready;await turn();await turn();
    assert.equal(host.textContent,'replacement');assert.equal(doc.head.children.length,0);host.replaceChildren();
  }
}));

test('I1d readiness precedes adapter selection; synchronous cleanup disposes a late owned view',async()=>withTestDOM(async({host})=>{
  const wait=deferred(),init=deferred(),adapter={},calls=[];let cleaned=0;
  const game={v2:{getV2Enabled:()=>true,whenV2Ready:g=>{assert.equal(g,game);calls.push('ready');return wait.promise;},solo:name=>{calls.push(name);return adapter;}}};
  const stop=mountI1Phone(host,{game},{},{app:'fleet',async initialize(view){assert.equal(view.adapter('fleet'),adapter);calls.push('init');return init.promise;}});
  assert.equal(typeof stop,'function');assert.equal(stop.then,undefined);assert.deepEqual(calls,['ready']);
  wait.resolve({enabled:true});await turn();assert.deepEqual(calls,['ready','fleet','init']);
  stop();host.textContent='replacement';init.resolve(()=>cleaned++);await stop.ready;
  assert.equal(cleaned,1);assert.equal(host.textContent,'replacement');
}));

test('I1d identity switch, rejection/retry and reopen never paint an old account',async()=>withTestDOM(async({host})=>{
  let account='a',attempt=0;const delayed=deferred();
  const game={net:{online:true,economyAccountId:()=>account},v2:{getV2Enabled:()=>true,whenV2Ready:async()=>({enabled:true})}};
  const first=mountI1Phone(host,{game},{},{app:'rep',async initialize(view){await delayed.promise;if(view.current())view.content.textContent='old account';}});
  await turn();account='b';first();const next=mountI1Phone(host,{game},{},{app:'rep',initialize(view){if(++attempt===1)throw Error('network');view.content.textContent='new account';}});
  await next.ready;assert.ok(host.querySelector('.v2k-error-chip'));host.querySelector('[data-action="retry"]').click();await turn();
  delayed.resolve();await first.ready;assert.match(host.textContent,/new account/);assert.doesNotMatch(host.textContent,/old account/);next();
}));

test('I1d kit delegates G14 rendering and releases only its own CSS after the final view',async()=>withTestDOM(async({doc})=>{
  const one=createI1PhoneKit({enabled:true,doc,tables:{},lang:'en',tier:0}),two=createI1PhoneKit({enabled:true,doc});
  const card=one.render('EmptyState',{title:'No vehicles',body:'Buy a vehicle',action:false});
  assert.ok(card.classList.contains('v2k-empty-state'));assert.equal(card.dataset.tier,'0');
  assert.equal(doc.querySelectorAll('link[data-v2kit]').length,1);one.dispose();assert.equal(doc.querySelectorAll('link[data-v2kit]').length,1);two.dispose();assert.equal(doc.querySelectorAll('link[data-v2kit]').length,0);
}));
test('I1d action repaint preserves duplicate-button focus, open details, scroll and launcher focus on close',async()=>withTestDOM(async({host,doc})=>{
  const launcher=doc.createElement('button');doc.body.append(launcher);launcher.focus();let view;
  const game={v2:{getV2Enabled:()=>true,whenV2Ready:async()=>({enabled:true})}};
  const draw=()=>{view.button(view.content,'Save',()=>{});view.button(view.content,'Save',()=>{});view.node(view.content,'details');};
  const stop=mountI1Phone(host,{game},{},{app:'house',initialize:mounted=>{view=mounted;draw();}});await stop.ready;
  view.content.querySelectorAll('button')[1].focus();view.content.querySelector('details').open=true;view.root.scrollTop=37;host.scrollTop=11;
  view.paint(view.content,draw);assert.equal(doc.activeElement,view.content.querySelectorAll('button')[1]);assert.equal(view.content.querySelector('details').open,true);assert.equal(view.root.scrollTop,37);assert.equal(host.scrollTop,11);
  stop();assert.equal(doc.activeElement,launcher);launcher.remove();
}));
