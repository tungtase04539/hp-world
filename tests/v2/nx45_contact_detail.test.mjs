import test from 'node:test';
import assert from 'node:assert/strict';
import {mount} from '../../js/phone/npc_contacts.js';
import {withTestDOM,turn,deferred} from '../../tools/qa/i1d_test_support.mjs';
import {npcContacts} from '../../js/npc80/contacts.js';
import {profiles,records} from './fixtures/g12_content.mjs';
import {snapshot,controlled} from './fixtures/nx45/snapshots.mjs';

const game=()=>({v2:{getV2Enabled:()=>true,whenV2Ready:async()=>({enabled:true})}});
const key=(host,id)=>host.querySelector(`[data-i1-key="${id}"]`);
const settle=async()=>{await turn();await turn();};
const click=async button=>{assert.ok(button,'control exists');assert.equal(button.disabled,false);button.click();await settle();};
async function use(fn,{value=snapshot(),lang='vi',makeGame=game}={}){
  return withTestDOM(async env=>{
    const f=controlled(value),g=makeGame();let closes=0;
    const stop=mount(env.host,{game:g,lang,close:()=>closes++},{service:f.service});
    try{await stop.ready;await fn({...env,f,g,stop,get closes(){return closes;}});}
    finally{stop();assert.equal(f.counts.listeners,0);assert.equal(f.counts.disposals,0,'borrowed service must never be disposed');}
  });
}

test('NX45 same-points message update reaches the actual mounted contacts view',()=>withTestDOM(async({host})=>{
  const f=controlled(),stop=mount(host,{game:game()},{service:f.service});
  try{
    await stop.ready;
    // The base expands every contact. Activate a row only when it exists, so
    // the red assertion diagnoses stale text rather than a new selector.
    key(host,'contact:npc.a')?.click();await settle();
    assert.ok(host.textContent.includes(f.value.contacts[0].messages[0].vi));
    const next=snapshot();next.contacts[0].messages[0].vi='Lời nhắn mới, vẫn cùng điểm quan hệ.';
    f.publish(next);await settle();
    assert.ok(host.textContent.includes(next.contacts[0].messages[0].vi),'same-points message must invalidate the open view');
  }finally{stop();}
}));

test('NX45 semantic provider-order list uses real compact meters and selected detail uses the full meter',()=>use(async({host,f,doc})=>{
  const list=host.querySelector('ul'),rows=list.querySelectorAll('li');assert.equal(rows.length,3);
  assert.deepEqual(rows.map(row=>row.querySelector('button').dataset.i1Key),f.value.contacts.map(c=>'contact:'+c.id));
  for(const row of rows){const meter=row.querySelector('.v2k-relation-meter');assert.equal(meter.dataset.component,'RelationMeter');assert.equal(meter.querySelectorAll('.v2k-pip').length,5);assert.equal(meter.querySelector('.v2k-rel-bar'),null);}
  assert.ok(host.textContent.includes('Người bán hàng'));assert.ok(host.textContent.includes('K1'));assert.ok(host.textContent.includes('Thân'));
  for(const c of f.value.contacts)for(const m of c.messages)assert.ok(!host.textContent.includes(m.vi),'message bodies stay out of list');
  const root=host.querySelector('[data-app="npc-contacts"]');root.scrollTop=137;
  key(host,'contact:npc.a').focus();await click(key(host,'contact:npc.a'));
  assert.equal(doc.activeElement,key(host,'back'));assert.equal(root.scrollTop,0);assert.equal(host.querySelector('ul'),null);
  assert.ok(host.textContent.includes('Cô Ánh'));assert.ok(!host.textContent.includes('Chú Bình'));assert.ok(!host.textContent.includes('Chị Cúc'));
  assert.ok(host.textContent.includes(f.value.contacts[0].messages[0].vi));assert.equal(host.querySelectorAll('.v2k-relation-meter').length,1);
  const meter=host.querySelector('.v2k-relation-meter');assert.equal(meter.dataset.component,'RelationMeter');assert.ok(meter.querySelector('.v2k-rel-bar'));assert.equal(meter.querySelector('.v2k-pips'),null);
  assert.ok(key(host,'refresh'));assert.ok(key(host,'close'));assert.ok(key(host,'story').disabled,'unavailable notebook action has an explanation');
  assert.ok(host.textContent.includes('Hiện chưa mở được sổ truyện.'));
  root.scrollTop=41;await click(key(host,'back'));assert.equal(doc.activeElement,key(host,'contact:npc.a'));assert.equal(root.scrollTop,137);
  assert.equal(host.querySelector('ul').querySelectorAll('li').length,3);
}));

test('NX45 unchanged notifications and live states/stats preserve controls, meters, focus and scroll in both views',()=>use(async({host,f,doc})=>{
  for(const detail of [false,true]){
    if(detail)await click(key(host,'contact:npc.a'));
    const refresh=key(host,'refresh'),close=key(host,'close'),meter=host.querySelector('.v2k-relation-meter'),root=host.querySelector('.i1-phone');
    refresh.focus();root.scrollTop=93;
    const next=structuredClone(f.value);next.states=[{where:'forbidden-live-location',offHours:true}];next.stats={updates:200,unavailable:'forbidden-stat'};
    f.publish(next);await click(refresh);
    for(let i=0;i<12;i++)f.publish();
    assert.equal(key(host,'refresh'),refresh);assert.equal(key(host,'close'),close);assert.equal(host.querySelector('.v2k-relation-meter'),meter);
    assert.equal(doc.activeElement,refresh);assert.equal(root.scrollTop,93);assert.ok(!host.textContent.includes('forbidden-'));
  }
}));

test('NX45 text, zone, same-ID message and story-only updates retain selected ID, keyed focus and scroll across reorder/points',()=>use(async({host,f,doc})=>{
  const root=host.querySelector('.i1-phone');root.scrollTop=123;await click(key(host,'contact:npc.a'));
  key(host,'refresh').focus();root.scrollTop=79;
  const change=async update=>{const next=structuredClone(f.value);update(next);f.publish(next);await settle();assert.equal(doc.activeElement,key(host,'refresh'));assert.equal(root.scrollTop,79);assert.ok(key(host,'back'));assert.ok(host.querySelector('[data-npc-id="npc.a"]'));assert.ok(!host.textContent.includes('Chú Bình'));};
  await change(s=>{s.contacts=[s.contacts[1],s.contacts[2],s.contacts[0]];s.contacts[2].points=260;s.contacts[2].level='tri_ky';});
  assert.ok(host.textContent.includes('Tri kỷ'));
  await change(s=>{s.contacts[2].messages[0].vi='Cùng ID, nội dung mới.';});assert.ok(host.textContent.includes('Cùng ID, nội dung mới.'));
  await change(s=>{s.contacts[2].messages[0].en='Same ID, new English note.';});
  await change(s=>{s.contacts[2].stories=[];});assert.equal(key(host,'story'),null);
  await change(s=>{s.contacts[2].stories=[{id:'story.b'}];});assert.ok(key(host,'story'));
  const before=key(host,'refresh');await change(s=>{s.contacts[2].stories=[{id:'story.c'}];});assert.notEqual(key(host,'refresh'),before,'story-ID-only update invalidates detail');
  await change(s=>{s.contacts[2].name.vi='Cô Ánh đổi tên';s.contacts[2].role.vi='Vai trò mới';s.records[0].zone='K4';});
  assert.ok(host.textContent.includes('Cô Ánh đổi tên'));assert.ok(host.textContent.includes('Vai trò mới'));assert.ok(host.textContent.includes('K4'));
  await click(key(host,'back'));assert.equal(doc.activeElement,key(host,'contact:npc.a'));assert.equal(root.scrollTop,123);
  assert.deepEqual(host.querySelector('ul').querySelectorAll('button').map(b=>b.dataset.i1Key),['contact:npc.b','contact:npc.c','contact:npc.a']);
}));

for(const lang of ['vi','en'])test(`NX45 ${lang.toUpperCase()} textContent, Vietnamese fallback and optional record zone`,()=>use(async({host,f})=>{
  const next=snapshot(),contact=next.contacts[0];contact.name={vi:'<img src=x> Ánh',en:'<script> Anh'};contact.role={vi:'Nghề <b> chữ',en:'Role <em> text'};
  contact.messages=[{id:'escaped',vi:'VI <img onerror=x>',en:'EN <script> x'},{id:'fallback',vi:'Lời nhắn chỉ tiếng Việt'}];
  next.records=next.records.filter(r=>r.id!==contact.id);contact.zone='ignored contact zone';f.publish(next);
  assert.ok(host.textContent.includes(contact.name[lang]));assert.ok(host.textContent.includes(contact.role[lang]));assert.ok(!host.textContent.includes(contact.zone));
  await click(key(host,'contact:npc.a'));assert.ok(host.textContent.includes(contact.messages[0][lang]));assert.ok(host.textContent.includes(contact.messages[1].vi));
  for(const tag of ['img','script','b','em'])assert.equal(host.querySelector(tag),null);
  assert.ok(host.textContent.includes(lang==='en'?'The story notebook is unavailable right now.':'Hiện chưa mở được sổ truyện.'));
  await click(key(host,'back'));await click(key(host,'contact:npc.b'));assert.equal(key(host,'story'),null);assert.ok(!host.textContent.includes('Personal story'));
},{lang}));

test('NX45 loading/null/error replace stale detail, preserve selection and recover through retry',()=>use(async({host,f,doc})=>{
  await click(key(host,'contact:npc.a'));const old=f.value,body=old.contacts[0].messages[0].vi;
  for(const value of [null,{...old,status:'loading'},{...old,relationshipStatus:'loading'}]){
    f.publish(value);assert.ok(host.querySelector('[data-component="SkeletonRows"]'));assert.ok(!host.textContent.includes(body));assert.ok(key(host,'back'));
    f.publish(old);assert.ok(host.textContent.includes(body));assert.equal(host.querySelector('ul'),null);
  }
  const failed={...old,relationshipStatus:'unavailable'};f.publish(failed);assert.ok(host.querySelector('[data-component="ErrorChip"]'));assert.ok(!host.textContent.includes(body));
  const retry=key(host,'retry');retry.focus();f.setRefresh(async()=>{f.publish(old);});await click(retry);
  assert.equal(f.counts.refreshes,1);assert.ok(host.textContent.includes(body));assert.ok(key(host,'back'));assert.ok(!doc.activeElement?.isConnected||doc.activeElement!==key(host,'refresh'),'paint never invents a focused key');
}));

test('NX45 adapter with no ready and null state is loading, with refresh/close retained',()=>withTestDOM(async({host,doc})=>{
  const f=controlled(null),g=game();g.v2.solo=name=>name==='npc'?f.service:null;
  const stop=mount(host,{game:g},{service:{subscribe(){assert.fail('adapter must win');}}});
  try{assert.equal(f.service.ready,undefined);await stop.ready;assert.ok(host.querySelector('.v2k-skeleton-rows'));assert.equal(host.querySelector('.v2k-empty-state'),null);
    f.publish(snapshot());assert.ok(key(host,'contact:npc.a'));assert.equal(doc.querySelectorAll('link[data-nx45-contacts]').length,1);
  }finally{stop();assert.equal(f.counts.disposals,0);assert.equal(f.counts.listeners,0);}
}));

test('NX45 removal returns focus to nearest surviving row, then refresh for empty ready snapshots',()=>use(async({host,f,doc})=>{
  const root=host.querySelector('.i1-phone');root.scrollTop=145;await click(key(host,'contact:npc.b'));
  const next=snapshot();next.contacts=[next.contacts[2],next.contacts[0]];f.publish(next);
  assert.equal(host.querySelector('[data-i1-key="back"]'),null);assert.equal(doc.activeElement,key(host,'contact:npc.c'));assert.equal(root.scrollTop,145);
  await click(key(host,'contact:npc.c'));const replacement={...next,contacts:[{...next.contacts[0],id:'npc.new'}]};f.publish(replacement);
  assert.ok(doc.activeElement===key(host,'refresh'),'no previous row survives: focus refresh instead of an unrelated new contact');assert.ok(key(host,'contact:npc.new'));
  await click(key(host,'contact:npc.new'));f.publish({...replacement,contacts:[]});assert.equal(doc.activeElement,key(host,'refresh'));assert.ok(host.querySelector('[data-component="EmptyState"]'));
  assert.equal(host.querySelector('[data-component="RelationMeter"]'),null);assert.ok(key(host,'close'));
}));

test('NX45 exact notebook handoff: zero arguments, single guarded pending call and one close after resolve',()=>use(async env=>{
  const {host,g}=env,pending=deferred();let calls=0,args;
  g.openV2Book=function(){calls++;args=arguments.length;return pending.promise;};await click(key(host,'contact:npc.a'));
  const story=key(host,'story');story.click();story.click();key(host,'refresh').click();await settle();
  assert.equal(calls,1);assert.equal(args,0);assert.equal(env.closes,0);assert.equal(host.querySelector('.i1-phone').getAttribute('aria-busy'),'true');
  pending.resolve();await settle();assert.equal(calls,1);assert.equal(env.closes,1);assert.equal(host.querySelector('.i1-phone').getAttribute('aria-busy'),'false');
}));

test('NX45 notebook rejection uses lifecycle ErrorChip without closing; its retry remains singly guarded',()=>use(async env=>{
  const {host,g}=env;let calls=0;g.openV2Book=function(){assert.equal(arguments.length,0);calls++;return Promise.reject(Error('notebook_failed'));};
  await click(key(host,'contact:npc.a'));const story=key(host,'story');story.click();story.click();await settle();assert.equal(calls,1);assert.equal(env.closes,0);
  const error=host.querySelector('.i1-phone-status [data-component="ErrorChip"]');assert.equal(error.dataset.error,'notebook_failed');assert.ok(key(host,'back'));
  const retry=error.querySelector('[data-action="retry"]');retry.click();retry.click();await settle();assert.equal(calls,2);assert.equal(env.closes,0);
}));

test('NX45 two mounts lease one contacts CSS link, re-open starts at list and all owned listeners/styles clean up',()=>withTestDOM(async({host,doc})=>{
  const f=controlled(),g=game(),other=doc.createElement('main');doc.body.append(other);
  const a=mount(host,{game:g},{service:f.service}),b=mount(other,{game:g},{service:f.service});
  try{assert.equal(typeof a,'function');assert.equal(a.then,undefined);assert.ok(a.ready instanceof Promise);await Promise.all([a.ready,b.ready]);
    assert.equal(doc.querySelectorAll('link[data-nx45-contacts]').length,1);assert.equal(f.counts.listeners,2);
    const link=doc.querySelector('link[data-nx45-contacts]');await click(key(host,'contact:npc.a'));a();a();
    assert.equal(doc.querySelector('link[data-nx45-contacts]'),link);assert.equal(f.counts.listeners,1);assert.ok(key(other,'contact:npc.a'));
    b();b();assert.equal(f.counts.listeners,0);assert.equal(f.counts.disposals,0);
    for(const selector of ['[data-nx45-contacts]','[data-i1-phone]','[data-v2kit]'])assert.equal(doc.querySelectorAll('link'+selector).length,0);
    const again=mount(host,{game:g},{service:f.service});try{await again.ready;assert.ok(key(host,'contact:npc.a'));assert.equal(key(host,'back'),null);}finally{again();}
  }finally{a();b();}
}));

test('NX45 failed initialize retry releases/reacquires its CSS lease and never disposes the shared service',()=>withTestDOM(async({host,doc})=>{
  const f=controlled(),subscribe=f.service.subscribe;delete f.service.subscribe;
  const stop=mount(host,{game:game()},{service:f.service});
  try{await stop.ready;const first=doc.querySelector('link[data-nx45-contacts]');assert.ok(first);assert.ok(host.querySelector('.v2k-error-chip'));
    f.service.subscribe=subscribe;host.querySelector('[data-action="retry"]').click();await settle();
    assert.equal(first.isConnected,false);assert.equal(doc.querySelectorAll('link[data-nx45-contacts]').length,1);assert.ok(key(host,'contact:npc.a'));assert.equal(f.counts.listeners,1);
  }finally{stop();assert.equal(f.counts.listeners,0);assert.equal(f.counts.disposals,0);assert.equal(doc.querySelector('link[data-nx45-contacts]'),null);}
}));

test('NX45 dispose/abort before lifecycle or service readiness cannot add detached contacts or CSS',()=>withTestDOM(async({host,doc})=>{
  for(const phase of ['client','service','nested-service','already-aborted']){
    const wait=deferred(),f=controlled(),g=game(),abort=new AbortController();
    if(phase==='client')g.v2.whenV2Ready=()=>wait.promise;
    if(phase==='service')f.service.ready=wait.promise;
    if(phase==='nested-service')g.npcs={npc80:{ready:wait.promise}};
    if(phase==='already-aborted')abort.abort();
    const stop=mount(host,{game:g},{...(phase==='nested-service'?{}:{service:f.service}),signal:abort.signal});
    await turn();if(phase==='client')stop();else abort.abort();host.textContent='new identity';wait.resolve(phase==='nested-service'?f.service:{enabled:true});await stop.ready;stop();
    assert.equal(host.textContent,'new identity',phase);assert.equal(f.counts.subscriptions,0);assert.equal(f.counts.disposals,0);
    for(const selector of ['[data-nx45-contacts]','[data-i1-phone]','[data-v2kit]'])assert.equal(doc.querySelectorAll('link'+selector).length,0,phase);
  }
}));

test('NX45 snapshot-only and nested ready service fallbacks remain borrowed',()=>withTestDOM(async({host})=>{
  for(const nested of [false,true]){
    const f=controlled(),g=game();f.service.snapshot=f.service.state;delete f.service.state;
    if(nested)g.npcs={npc80:{ready:Promise.resolve(f.service)}};else g.npc80=f.service;
    const stop=mount(host,{game:g});try{await stop.ready;assert.ok(key(host,'contact:npc.a'));await click(key(host,'refresh'));assert.equal(f.counts.refreshes,1);}finally{stop();assert.equal(f.counts.disposals,0);assert.equal(f.counts.listeners,0);}
  }
}));

test('NX45 late refresh/notification after close, abort, flag, account or online switch cannot paint an old identity',()=>withTestDOM(async({host,doc})=>{
  for(const reason of ['close','abort','flag','account','online','current']){
    let enabled=true,account='account.a',current=true;const f=controlled(),g=game(),pending=deferred(),abort=new AbortController();
    g.v2.getV2Enabled=()=>enabled;g.net={online:true,cfg:{v2:true},economyAccountId:()=>account};f.setRefresh(()=>pending.promise);
    let stop;stop=mount(host,{game:g,close:()=>stop()},{service:f.service,signal:abort.signal,current:()=>current});
    try{await stop.ready;await click(key(host,'contact:npc.a'));const notify=[...f.listeners][0],refresh=key(host,'refresh');refresh.click();await turn();
      // Explicit unmount is the phone registry's close path, including while
      // an app action is pending behind the lifecycle's busy guard.
      if(reason==='close')stop();if(reason==='abort')abort.abort();if(reason==='flag')enabled=false;if(reason==='account')account='account.b';if(reason==='online')g.net.online=false;if(reason==='current')current=false;
      const next=snapshot();next.contacts[0].name.vi='STALE IDENTITY';notify(next);pending.resolve();await settle();
      assert.equal(host.querySelector('.i1-phone'),null,reason);host.textContent='replacement';notify(next);assert.equal(host.textContent,'replacement');assert.equal(doc.querySelector('link[data-nx45-contacts]'),null);assert.equal(f.counts.listeners,0);assert.equal(f.counts.disposals,0);
    }finally{stop();pending.resolve();}
  }
}));

test('NX45 account/flag switch or close while notebook is pending prevents late close',()=>withTestDOM(async({host})=>{
  for(const reason of ['account','flag','close']){
    let account='a',enabled=true,closed=0;const pending=deferred(),g=game(),f=controlled();
    g.net={online:true,cfg:{v2:true},economyAccountId:()=>account};g.v2.getV2Enabled=()=>enabled;g.openV2Book=()=>pending.promise;
    const stop=mount(host,{game:g,close:()=>closed++},{service:f.service});
    try{await stop.ready;await click(key(host,'contact:npc.a'));key(host,'story').click();if(reason==='account')account='b';if(reason==='flag')enabled=false;if(reason==='close')stop();
      pending.resolve();await settle();assert.equal(closed,0);assert.equal(host.querySelector('.i1-phone'),null);assert.equal(f.counts.disposals,0);
    }finally{stop();pending.resolve();}
  }
}));

test('NX45 flag-off is inert and never selects a service or adds CSS',()=>withTestDOM(async({host,doc})=>{
  const stop=mount(host,{game:{v2:{getV2Enabled:()=>false,whenV2Ready(){assert.fail('flag off readiness');},solo(){assert.fail('flag off adapter');}}}},{service:{subscribe(){assert.fail('flag off subscription');}}});
  assert.equal(typeof stop,'function');assert.equal(stop.then,undefined);await stop.ready;stop();stop();assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
}));

test('NX45 actual npcContacts authored data and G14 meters integrate without changing provider order',()=>withTestDOM(async({host})=>{
  const contacts=npcContacts(records,{npcs:{[records[4].id]:{points:140},[records[0].id]:{points:20}}},profiles);
  const f=controlled({status:'ready',relationshipStatus:'ready',records,profiles,contacts}),stop=mount(host,{game:game()},{service:f.service});
  try{await stop.ready;assert.deepEqual(host.querySelector('ul').querySelectorAll('button').map(b=>b.dataset.i1Key),contacts.map(c=>'contact:'+c.id));
    assert.ok(!host.textContent.includes(profiles[4].relLines.than[0].vi));await click(key(host,'contact:'+records[4].id));
    assert.ok(host.textContent.includes(profiles[4].relLines.than[0].vi));assert.ok(host.querySelector('.v2k-rel-bar'));assert.ok(key(host,'story'));assert.ok(host.textContent.includes(records[4].zone));
  }finally{stop();assert.equal(f.counts.disposals,0);}
}));

test('NX45 actual G12 world-owned service and I1 solo adapter use one existing borrowed listener',()=>withTestDOM(async env=>{
  const {loadI1dPrepared,createI1dFixture}=await import('../../tools/qa/i1d_fixtures.mjs');
  const prepared=await loadI1dPrepared(),fixture=await createI1dFixture({prepared,storage:env.storage}),service=fixture.registry.solo('npc');
  assert.equal(service.ready,undefined);assert.equal(service.state().status,'ready');assert.equal(fixture.game.npc80,fixture.npc);
  const stop=mount(env.host,{game:fixture.game});
  try{await stop.ready;const contacts=service.state().contacts;assert.ok(contacts.length>0);assert.equal(env.host.querySelectorAll('.v2k-pips').length,contacts.length);
    await click(key(env.host,'contact:'+contacts[0].id));assert.ok(env.host.querySelector('.v2k-rel-bar'));await click(key(env.host,'refresh'));
    stop();assert.equal(fixture.npc.snapshot().status,'ready');assert.equal(fixture.registry.solo('npc'),service,'view cleanup leaves shared service installed');
  }finally{stop();fixture.dispose();}
}));
