import test from 'node:test';
import assert from 'node:assert/strict';
import {selectNpc80Line} from '../../js/npc_talk.js';
import {profiles,records} from './fixtures/g12_content.mjs';
import {npcContacts,storiesFor} from '../../js/npc80/contacts.js';
import {createNpcTalkView} from '../../js/npc80/talk_ui.js';
import {mount} from '../../js/phone/npc_contacts.js';
import {createTestDocument as createDom} from '../../tools/qa/i1d_test_support.mjs';
const turns=()=>new Promise(r=>setImmediate(r));
test('G12 authored contexts, all proposed periods, stable seeded IDs and last-three repeat prevention',()=>{
 const periods=[[4,'sang_som'],[6,'sang'],[11,'trua'],[13,'chieu'],[18,'toi'],[22,'dem'],[0,'dem']];
 for(const profile of profiles){
  for(const [hour,period]of periods){let recent=[];for(let i=0;i<10;i++){const ctx={hour,period,kind:'smalltalk',weather:'rain',level:'la',seed:i,recent};const line=selectNpc80Line(profile,ctx);assert.equal(line.period,period);assert.ok(!recent.includes(line.id));assert.deepEqual(line,selectNpc80Line(profile,ctx));assert.ok(profile.lines.some(l=>l.id===line.id));recent=line.history;}}
  for(const ctx of [{kind:'greet',hour:8},{kind:'weather',hour:8,weather:'rain'},{kind:'after_job',hour:8,after:'cang'},{kind:'event',hour:8,event:profile.lines.find(l=>l.ctx.kind==='event').ctx.event},{kind:'rel',hour:8,level:'than'}]){
   const line=selectNpc80Line(profile,{seed:1,level:'la',...ctx});
   if(line.error){assert.equal(line.error,'NO_ELIGIBLE_AUTHORED_LINE');continue;}
   const authored=[...profile.lines,...Object.values(profile.relLines).flat()].find(l=>l.id===line.id);assert.ok(authored);assert.equal(line.vi,authored.vi);assert.equal(line.en,authored.en);
   if(!line.fallbackReason)assert.equal(authored.ctx.kind,ctx.kind==='rel'?'rel':ctx.kind);
  }
 }
 assert.ok(selectNpc80Line(profiles[0],{hour:NaN}).error);
});
test('G12 contacts show Biết mặt+, Thân messages and existing personal-story file IDs only',()=>{
 const state={npcs:{[records[0].id]:{points:20},[records[4].id]:{points:140},[records[1].id]:{points:19}}};
 const rows=npcContacts(records,state,profiles);assert.equal(rows.length,2);assert.equal(rows[0].id,records[4].id);
 assert.deepEqual(rows[0].messages.map(l=>l.id),profiles[4].relLines.than.map(l=>l.id));assert.equal(rows[1].messages.length,0);
 assert.deepEqual(storiesFor(records[4],'than'),[{id:'s_n05_co_ba',file:'content/v2/side/s_n05_co_ba.json'}]);
 assert.deepEqual(storiesFor(records[0],'la'),[]);
});
test('G12 talk and contacts render text safely, hide unavailable gifts and close/reopen without duplicate views',async()=>{
 const old=globalThis.document,doc=createDom();globalThis.document=doc;
 try {
  const talk=createNpcTalkView();const line={id:'test.line',vi:'<img src=x onerror=alert(1)>',en:'Subtitle <script>'};
  talk.show({record:records[0],line,level:'biet_mat',usesName:true,playerName:'<player>',lastJob:'giao_hang',state:{offHours:true},onNext(){}});
  assert.ok(talk.root.textContent.includes(line.vi));assert.ok(talk.root.textContent.includes(line.en));assert.ok(talk.root.textContent.includes('<player>'));
  assert.equal(talk.root.querySelector('img'),null);assert.equal(talk.root.dataset.lineId,line.id);assert.equal(talk.root.querySelectorAll('button').length,2);
  talk.root.querySelectorAll('button')[1].click();assert.equal(talk.root,null);talk.show({record:records[0],line});assert.ok(talk.root);talk.dispose();talk.dispose();assert.equal(doc.body.children.length,0);
  const host=doc.createElement('main');doc.body.append(host);let closed=0,subscribers=new Set();
  const snapshot={status:'ready',relationshipStatus:'ready',contacts:npcContacts(records,{npcs:{[records[4].id]:{points:140}}},profiles)};
  const service={state:()=>snapshot,ready:Promise.resolve(),subscribe(fn){subscribers.add(fn);fn(snapshot);return ()=>subscribers.delete(fn);}};
  const game={v2:{getV2Enabled:()=>true,whenV2Ready:async()=>({enabled:true})}};
  const off=mount(host,{game:{v2:{getV2Enabled:()=>false,whenV2Ready(){assert.fail('off must not await readiness');}}}},{service});assert.equal(typeof off,'function');assert.equal(off.then,undefined);assert.equal(host.children.length,0);off();
  let dispose=mount(host,{game,lang:'vi',close:()=>closed++},{service});await turns();await turns();
  assert.ok(host.textContent.includes(records[4].name.vi));assert.ok(!host.textContent.includes(profiles[4].relLines.than[0].vi));
  host.querySelector('[data-i1-key="contact:'+records[4].id+'"]').click();await turns();assert.ok(host.textContent.includes(records[4].name.vi));assert.ok(host.textContent.includes(profiles[4].relLines.than[0].vi));
  const stableButton=host.querySelector('[data-i1-key="close"]');for(const fn of subscribers)fn(snapshot);assert.equal(host.querySelector('[data-i1-key="close"]'),stableButton,'schedule notifications preserve focusable controls');
  host.querySelector('[data-i1-key="close"]').click();assert.equal(closed,1);dispose();assert.equal(subscribers.size,0);
  dispose=mount(host,{game,lang:'en',close:()=>closed++},{service});await turns();await turns();assert.ok(host.textContent.includes('Contacts'));dispose();assert.equal(subscribers.size,0);
  const failure=mount(host,{game},{service:null});await turns();assert.ok(host.textContent.includes('Chưa tải'));failure();
 }finally{globalThis.document=old;}
});
