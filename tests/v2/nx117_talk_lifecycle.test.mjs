import test from 'node:test';
import assert from 'node:assert/strict';
import {withTestDOM} from '../../tools/qa/i1d_test_support.mjs';
import {watchWrites} from './fixtures/nx43/dom.mjs';
import {read,records} from './fixtures/g12_content.mjs';
import {gamehooks,frameListeners} from './fixtures/nx117/frame_probe.mjs';
import {instant,makeContext} from './fixtures/nx117/context.mjs';

const {createNpcTalkView}=await import('../../js/npc80/talk_ui.js');
const {nextStreetNews}=await import('../../js/npc80/street_news.js');
const tables=Object.fromEntries(['events','world_v2'].map(name=>[name,read('content/v2/'+name+'.json')]));
const record=records.find(r=>r.id==='npc.n21_chi_yen');
const line={id:'nx117.authored',vi:'Lời thoại hiện có.',en:'Existing dialogue.'};
const row=doc=>doc.querySelector('[data-npc80-news]');
const frame=game=>gamehooks.emit('frame',.016,1,game);
async function use(fn){
  return withTestDOM(async env=>{
    assert.equal(frameListeners(),0);
    let closes=0;const talk=createNpcTalkView({onClose:()=>closes++}),context=makeContext(structuredClone(tables));
    try{await fn({...env,...context,talk,get closes(){return closes;}});}
    finally{talk.dispose();talk.dispose();assert.equal(frameListeners(),0,'dispose removes the real frame listener');}
  });
}

test('NX117 show owns exactly one listener, repeated close/dispose own zero, and reopen owns one',()=>use(({talk,doc,game})=>{
  assert.equal(frameListeners(),0);talk.show({record,line,level:'quen'});assert.equal(frameListeners(),1);
  assert.equal(row(doc),null,'show has no hidden global context');frame(game);assert.ok(row(doc));
  for(let i=0;i<15;i++){talk.show({record,line,level:'quen'});assert.equal(frameListeners(),1);frame(game);assert.equal(doc.querySelectorAll('[data-npc80-news]').length,1);}
  talk.close();talk.close();assert.equal(frameListeners(),0);assert.equal(talk.root,null);
  frame(game);assert.equal(row(doc),null);talk.show({record,line,level:'quen'});assert.equal(frameListeners(),1);frame(game);assert.ok(row(doc));
  talk.dispose();talk.dispose();assert.equal(frameListeners(),0);talk.show({record,line,level:'quen'});assert.equal(talk.root,null);assert.equal(frameListeners(),0);
}));

test('NX117 first and unchanged frame updates retain Next/Gift/Close, focus and authored text',()=>use(({talk,doc,host,game,state})=>{
  const trigger=doc.createElement('button');host.append(trigger);trigger.focus();let gifts=0;
  const authored={vi:'<img src=x> lời thoại',en:'<script> existing line'};
  talk.show({record,line:authored,level:'quen',state:{offHours:true},usesName:true,playerName:'<player>',lastJob:'giao_hang',giftAvailable:true,onGift:()=>gifts++});
  const root=talk.root,buttons=[...root.querySelectorAll('button')];assert.equal(buttons.length,3);
  buttons[2].focus();frame(game);assert.equal(doc.activeElement,buttons[2]);
  const news=row(doc),writes=watchWrites(root);root.scrollTop=73;writes.start();
  try{for(let i=0;i<20;i++){state.nowMs++;frame(game);}assert.deepEqual(writes.writes,[],'unchanged frames perform no DOM writes or focus calls');}finally{writes.stop();}
  assert.equal(row(doc),news);assert.deepEqual(root.querySelectorAll('button'),buttons);assert.equal(doc.activeElement,buttons[2]);assert.equal(root.scrollTop,73);
  assert.ok(root.textContent.includes(authored.vi));assert.ok(root.textContent.includes(authored.en));assert.ok(root.textContent.includes(record.offHoursSign.vi));assert.ok(root.textContent.includes(record.offHoursSign.en));assert.ok(root.textContent.includes('<player>'));
  assert.equal(root.querySelector('img'),null);assert.equal(root.querySelector('script'),null);buttons[1].click();assert.equal(gifts,1);
  buttons[2].click();assert.equal(doc.activeElement,trigger);assert.equal(frameListeners(),0);
}));

test('NX117 changed title and occurrence update one plain-text row without rebuilding controls',()=>use(({talk,doc,game,state})=>{
  talk.show({record,line,level:'quen'});frame(game);const original=row(doc),buttons=[...talk.root.querySelectorAll('button')];buttons[1].focus();
  const title={vi:'<img src=x onerror=alert(1)> & tin phố',en:'<script>bad()</script> & news'};
  game.i1Client.content.tables.events.rows.find(r=>r.id==='xe_chet_may').title=title;frame(game);
  assert.equal(row(doc),original);assert.deepEqual([...original.querySelectorAll('p')].slice(1).map(n=>n.textContent),[title.vi,title.en]);assert.equal(original.querySelector('img'),null);assert.equal(original.querySelector('script'),null);
  state.nowMs=Math.ceil(instant(2,20));frame(game);assert.equal(row(doc),original);assert.equal(original.dataset.eventId,'k3.3.0');
  assert.deepEqual(talk.root.querySelectorAll('button'),buttons);assert.equal(doc.activeElement,buttons[1]);assert.equal(doc.querySelectorAll('[data-npc80-news]').length,1);
}));

test('NX117 LAST show level wins, changed NPC clears immediately, and gifts retain the existing gate',()=>use(({talk,doc,game})=>{
  talk.show({record,line,level:'quen'});frame(game);assert.ok(row(doc));
  talk.show({record,line,level:'biet_mat'});assert.equal(row(doc),null);frame(game);assert.equal(row(doc),null);
  talk.show({record,line,level:'tri_ky'});frame(game);assert.ok(row(doc));
  talk.show({record:{...record,id:'nx117.other',zone:'K9'},line,level:'quen'});assert.equal(row(doc),null);frame(game);assert.equal(row(doc),null);
  talk.show({record:{...record,id:'nx117.other',zone:'K4'},line,level:'quen'});frame(game);assert.ok(row(doc).dataset.eventId.startsWith('k4.'));
  talk.show({record,line});frame(game);assert.equal(row(doc),null,'an omitted last level defaults to Lạ');
  assert.equal(talk.root.querySelectorAll('button').length,2);
}));

test('NX117 strict flag/current gates, missing tables and invalid context clear only news',()=>use(({talk,doc,game,state})=>{
  talk.show({record,line,level:'quen'});frame(game);const buttons=[...talk.root.querySelectorAll('button')];buttons[1].focus();
  for(const flag of [false,undefined,1,'true']){state.flag=flag;frame(game);assert.equal(row(doc),null);}
  state.flag=true;frame(game);assert.ok(row(doc));
  for(const current of [false,undefined,1,'true']){state.current=current;frame(game);assert.equal(row(doc),null);}
  state.current=true;frame(game);assert.ok(row(doc));
  const content=game.i1Client.content;delete game.i1Client.content;frame(game);assert.equal(row(doc),null);game.i1Client.content=content;frame(game);assert.ok(row(doc));
  frame(undefined);assert.equal(row(doc),null);frame(game);assert.ok(row(doc));
  assert.deepEqual(talk.root.querySelectorAll('button'),buttons);assert.equal(doc.activeElement,buttons[1]);assert.equal(frameListeners(),1);
}));

test('NX117 absent flag accessor or client current accessor never enables news',()=>use(({talk,doc,game})=>{
  talk.show({record,line,level:'quen'});const v2=game.v2;game.v2={};frame(game);assert.equal(row(doc),null);game.v2=v2;
  const current=game.i1Client.current;delete game.i1Client.current;frame(game);assert.equal(row(doc),null);game.i1Client.current=current;frame(game);assert.ok(row(doc));
}));

test('NX117 online NaN/missing sync never falls back to Date.now and recovers when sync returns',t=>use(({talk,doc,game,state})=>{
  const clock=t.mock.method(Date,'now',()=>instant(2,18));
  talk.show({record,line,level:'quen'});frame(game);assert.ok(row(doc));
  for(const now of [NaN,undefined,null,Infinity,'invalid']){state.nowMs=now;frame(game);assert.equal(row(doc),null);}
  const sync=game.net.weatherClock;delete game.net.weatherClock;frame(game);assert.equal(row(doc),null);assert.equal(clock.mock.callCount(),0);
  game.net.weatherClock=sync;state.nowMs=instant(2,18);frame(game);assert.ok(row(doc));assert.equal(clock.mock.callCount(),0);
}));

test('NX117 fractional synchronized instant is floored BEFORE shared clock/schedule calls',()=>use(({talk,doc,game,state})=>{
  state.nowMs=instant(0,12)-.25;talk.show({record,line,level:'quen'});frame(game);assert.equal(row(doc).dataset.eventId,'k3.0.0');
  state.nowMs=instant(0,12);frame(game);assert.equal(row(doc).dataset.eventId,'k3.1.0','exact start is no longer future');
}));

test('NX117 frame rollover compares tomorrow with +24 and excludes active/ended events',()=>use(({talk,doc,game,state})=>{
  state.nowMs=instant(0,23.25);talk.show({record,line,level:'quen'});frame(game);assert.equal(row(doc).dataset.eventId,'k3.1.0');
  state.nowMs=instant(1,0);frame(game);assert.equal(row(doc).dataset.eventId,'k3.2.0');
}));

test('NX117 solo and online default views have equal output for the same epoch, instant, zone and level',t=>use(({talk,doc,game,state,renewClient})=>{
  t.mock.method(Date,'now',()=>state.nowMs);talk.show({record,line,level:'quen'});frame(game);const online=row(doc).textContent;
  talk.close();game.net.online=false;renewClient();talk.show({record,line,level:'quen'});frame(game);
  assert.equal(row(doc).textContent,online);{const n=nextStreetNews({tables,record,level:'quen',nowMs:state.nowMs});assert.deepEqual([...row(doc).querySelectorAll('p')].slice(1).map(x=>x.textContent),[n.title.vi,n.title.en]);}
}));

test('NX117 stale client and account switch cannot revive an old level through Next or a replacement client',()=>use(({talk,doc,game,state,renewClient})=>{
  const args={record,line,level:'quen',onNext:()=>talk.show(args)};
  talk.show(args);frame(game);assert.ok(row(doc));state.account='nx117.b';frame(game);assert.equal(row(doc),null);
  renewClient();frame(game);assert.equal(row(doc),null,'new current client must not reuse the old relationship level');
  talk.root.querySelector('button').click();frame(game);assert.equal(row(doc),null);
  talk.close();assert.equal(frameListeners(),0);talk.show({...args,level:'biet_mat'});frame(game);assert.equal(row(doc),null);
  talk.close();talk.show({...args,level:'quen'});frame(game);assert.ok(row(doc));
}));

test('NX117 replacing a client or changing online mode invalidates the open account binding',()=>use(({talk,doc,game,renewClient})=>{
  talk.show({record,line,level:'quen'});frame(game);assert.ok(row(doc));renewClient();frame(game);assert.equal(row(doc),null);
  talk.close();talk.show({record,line,level:'quen'});frame(game);assert.ok(row(doc));game.net.online=false;frame(game);assert.equal(row(doc),null);
}));

test('NX117 rapid Next, Escape, Close and reopen clean every listener and restore focus once',()=>use(({talk,doc,game,host})=>{
  const trigger=doc.createElement('button');host.append(trigger);trigger.focus();let nexts=0;
  const args={record,line,level:'quen',onNext:()=>{nexts++;talk.show(args);}};
  for(let i=0;i<12;i++){
    talk.show(args);for(let n=0;n<4;n++){talk.root.querySelector('button').click();frame(game);assert.equal(frameListeners(),1);}
    if(i%2){const e=new Event('keydown',{cancelable:true});Object.defineProperty(e,'key',{value:'Escape'});doc.dispatchEvent(e);assert.equal(e.defaultPrevented,true);}
    else talk.root.querySelectorAll('button').at(-1).click();
    talk.close();assert.equal(talk.root,null);assert.equal(frameListeners(),0);assert.equal(doc.activeElement,trigger);frame(game);assert.equal(row(doc),null);
  }
  assert.equal(nexts,48);
}));

test('NX117 invalid event text or no zone schedule removes news and keeps the existing conversation',()=>use(({talk,doc,game})=>{
  talk.show({record,line,level:'quen'});frame(game);assert.ok(row(doc));const buttons=[...talk.root.querySelectorAll('button')];buttons[1].focus();
  game.i1Client.content.tables.events.rows.find(r=>r.id==='xe_chet_may').title.vi='';frame(game);assert.equal(row(doc),null);
  game.i1Client.content.tables=structuredClone(tables);frame(game);assert.ok(row(doc));game.i1Client.content.tables.events.rows=[];frame(game);assert.equal(row(doc),null);
  assert.deepEqual(talk.root.querySelectorAll('button'),buttons);assert.equal(doc.activeElement,buttons[1]);assert.ok(talk.root.textContent.includes(line.vi));
}));

test('NX117 frame listener creates no fetch/timer loop and unavailable adapters do not escape as hook warnings',t=>use(({talk,doc,game})=>{
  const fetched=t.mock.method(globalThis,'fetch',()=>{throw Error('unexpected fetch');});
  const timer=t.mock.method(globalThis,'setInterval',()=>{throw Error('unexpected timer');});
  const warn=t.mock.method(console,'warn',()=>{});
  talk.show({record,line,level:'quen'});frame(game);assert.ok(row(doc));
  game.net.weatherClock=()=>{throw Error('unavailable clock');};frame(game);assert.equal(row(doc),null);
  game.i1Client.current=()=>{throw Error('unavailable client');};frame(game);assert.equal(row(doc),null);
  assert.equal(fetched.mock.callCount(),0);assert.equal(timer.mock.callCount(),0);assert.equal(warn.mock.callCount(),0);
}));

test('NX117 same-NPC Next keeps the cached news row and a lower level clears it',()=>use(({talk,doc,game})=>{
  talk.show({record,line,level:'quen'});frame(game);const news=row(doc);assert.ok(news);
  // Explicit ASCII digits preserve the clock format without a census host-path hit.
  assert.match(news.querySelector('p').textContent,/^[0-9]{2}:[0-9]{2}$/);
  talk.show({record,line,level:'quen'});assert.equal(row(doc),news);assert.equal(talk.root.querySelectorAll('[data-npc80-news]').length,1);
  talk.show({record,line,level:'la'});assert.equal(row(doc),null);
}));
