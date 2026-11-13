import test from 'node:test';
import assert from 'node:assert/strict';
import {mount} from '../../js/phone/npc_contacts.js';
import {withTestDOM,turn,deferred} from '../../tools/qa/i1d_test_support.mjs';
import {gameTime,vnDay,GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {records} from './fixtures/g12_content.mjs';
import {snapshot,controlled,project,T,ID} from './fixtures/nx116/snapshots.mjs';

const key=(host,id)=>host.querySelector(`[data-i1-key="${id}"]`);
const settle=async()=>{await turn();await turn();};
const click=async el=>{assert.ok(el,'navigation control exists');assert.equal(el.disabled,false);el.click();await settle();};
const actualRecord=()=>structuredClone(records.find(r=>r.id===ID));
const counter=(host,name)=>host.querySelector(`[data-nx116-counter="${name}"]`)?.textContent;
const change=(f,edit)=>{const next=structuredClone(f.value);edit(next);f.publish(project(next));};
async function use(fn,{lang='vi',value=snapshot({records:[actualRecord()]})}={}){
  return withTestDOM(async env=>{
    const f=controlled(value),clock={at:T};let closes=0;
    const game={net:{online:true,weatherClock:()=>({now:clock.at})},
      v2:{getV2Enabled:()=>true,whenV2Ready:async()=>({enabled:true})}};
    const stop=mount(env.host,{game,lang,close:()=>closes++},{service:f.service});
    try{await stop.ready;await fn({...env,f,clock,game,stop,get closes(){return closes;}});}
    finally{stop();assert.equal(f.counts.listeners,0);assert.equal(f.counts.disposals,0,'world service remains borrowed');}
  });
}

test('NX116 real mount/kit/npcContacts displays recorded Today counters and the completed-favour total',()=>use(async({host})=>{
  assert.ok(host.querySelector('[data-component="RelationMeter"]'),'actual kit renders the provider list');
  await click(key(host,'contact:'+ID));
  assert.equal(host.textContent.includes('Đã nói hôm nay'),true,'talkDays[current game day]=true is visible');
  assert.match(host.textContent,/1\/3 hôm nay/);
  assert.match(host.textContent,/Đã dùng lượt hôm nay/);
  assert.match(host.textContent,/Tặng quà chưa khả dụng/);
  assert.match(host.textContent,/Tổng việc nhờ đã hoàn thành: 2/);
  assert.ok(host.querySelector('.v2k-rel-bar'),'detail uses the full real relationship meter');
  assert.deepEqual(host.querySelectorAll('button').map(b=>b.dataset.i1Key),['back','refresh','close'],'no gift/task action');
}));

for(const lang of ['vi','en'])test(`NX116 ${lang} Today is a short state-first list with one gift rule`,()=>use(async({host})=>{
  await click(key(host,'contact:'+ID));
  const today=host.querySelector('.nx116-today'),list=today.querySelector('dl');
  assert.ok(list,'counters form a label/value list');
  assert.deepEqual(list.querySelectorAll('[data-nx116-counter]').map(row=>row.dataset.nx116Counter),['talk','purchase','gift','favours']);
  for(const name of ['talk','purchase','gift','favours']){
    const row=list.querySelector(`[data-nx116-counter="${name}"]`);
    assert.ok(row.querySelector('dt')?.textContent,'label is present');
    assert.ok(row.querySelector('dd strong')?.textContent,'state is emphasized within the same counter row');
  }
  const expected=lang==='en'?['Talk: Talked today (+2)','Buy: 1/3 today (+1 each)','Total completed favours: 2 (+10 each)']:
    ['Trò chuyện: Đã nói hôm nay (+2)','Mua hàng: 1/3 hôm nay (+1 mỗi lần)','Tổng việc nhờ đã hoàn thành: 2 (+10 mỗi việc)'];
  for(const [i,name]of ['talk','purchase','favours'].entries())assert.ok(counter(host,name).startsWith(expected[i]),counter(host,name));
  assert.match(counter(host,'favours'),lang==='en'?/Total completed favours/:/Tổng việc nhờ đã hoàn thành/,'completed favours is explicitly a total');
  assert.doesNotMatch(today.textContent,/\+\d\s·\s\d/,'never lead a counter with the reward');
  const rule=lang==='en'?'liked +6, neutral +1, disliked +0; once per Vietnam real day':'đúng sở thích +6, bình thường +1, không thích +0; 1 lần/ngày thật Việt Nam';
  assert.equal(today.textContent.split(rule).length-1,1,'gift rule occurs exactly once');
  const unavailable=lang==='en'?'Gifts are not available yet':'Tặng quà chưa khả dụng';
  assert.equal(today.textContent.split(unavailable).length-1,1,'unavailable warning occurs exactly once');
  assert.ok(counter(host,'gift').includes(rule),'gift rule stays with the gift state');
  assert.ok(counter(host,'gift').includes(unavailable),'gift row never offers a usable gift');
},{lang}));

for(const lang of ['vi','en'])test(`NX116 ${lang} authored likes stay absent at 59 and appear at Quen 60 through the same subscription`,()=>use(async({host,doc,f})=>{
  const source=actualRecord();
  const surface=()=>host.textContent+host.querySelectorAll('*').map(el=>Object.values(el.attrs).join(' ')).join(' ');
  const assertLocked=()=>{for(const like of source.likes)for(const name of [like.vi,like.en,like.tag])assert.equal(surface().includes(name),false,'no locked likes in text or aria');};
  assertLocked();await click(key(host,'contact:'+ID));assertLocked();
  key(host,'refresh').focus();
  f.publish(snapshot({records:[source],points:60}));await settle();
  for(const like of source.likes)assert.equal(host.textContent.includes(like[lang]),true,'authored localized like is visible at 60');
  assert.equal(doc.activeElement,key(host,'refresh'),'subscription repaint preserves keyed focus');
  for(const like of source.likes)assert.ok(!surface().includes(like.tag),'internal tags are never display names');
},{lang}));

test('NX116 zero and 3/3 counters refresh at the same points without gift/task controls',()=>use(async({host,f,doc})=>{
  await click(key(host,'contact:'+ID));key(host,'refresh').focus();
  const root=host.querySelector('.i1-phone');root.scrollTop=83;
  change(f,s=>{const row=s.relationship.npcs[ID];row.talkDays={};row.purchaseDays={};row.giftDays={};s.relationship.completions={};});
  assert.match(counter(host,'talk'),/Chưa nói hôm nay/);assert.match(counter(host,'purchase'),/0\/3 hôm nay/);
  assert.match(counter(host,'gift'),/Chưa ghi nhận tặng quà hôm nay.*Tặng quà chưa khả dụng/);
  assert.match(counter(host,'favours'),/Tổng việc nhờ đã hoàn thành: 0/);
  const refresh=key(host,'refresh');
  change(f,s=>{s.relationship.npcs[ID].purchaseDays[gameTime(T).day]=3;});
  assert.match(counter(host,'purchase'),/3\/3 hôm nay/);assert.notEqual(key(host,'refresh'),refresh);
  assert.equal(f.value.contacts[0].points,59);assert.equal(doc.activeElement,key(host,'refresh'));assert.equal(root.scrollTop,83);
  assert.match(host.textContent,/Trò chuyện \+2 \(1 lần\/ngày game\)/);
  assert.match(host.textContent,/Mua hàng \+1.*tối đa 3 lần\/ngày game/);
  assert.match(host.textContent,/đúng sở thích \+6, bình thường \+1, không thích \+0.*1 lần\/ngày thật Việt Nam/);
  assert.match(host.textContent,/Việc nhờ \+10 mỗi việc/);
  assert.match(host.textContent,/Không mất điểm khi vắng/);
  assert.doesNotMatch(host.textContent,/Có 1 việc|Còn 1 lần/);
  assert.deepEqual(host.querySelectorAll('button').map(b=>b.dataset.i1Key),['back','refresh','close']);
}));

test('NX116 only global exact favour identities change the total; unrelated completions preserve controls',()=>use(async({host,f})=>{
  await click(key(host,'contact:'+ID));const before=key(host,'refresh');
  change(f,s=>{s.relationship.completions.unrelated='favour:npc.other';s.relationship.completions.event2='event:'+ID;
    s.relationship.npcs[ID].completions.extra='favour:'+ID;});
  assert.equal(key(host,'refresh'),before);assert.match(counter(host,'favours'),/hoàn thành: 2/);
  change(f,s=>{s.relationship.completions.third='favour:'+ID;});
  assert.notEqual(key(host,'refresh'),before);assert.match(counter(host,'favours'),/hoàn thành: 3/);
  assert.equal(f.value.contacts[0].points,59);
}));

test('NX116 missing and malformed maps show unknown rather than unused daily slots or zero totals',()=>use(async({host,f})=>{
  await click(key(host,'contact:'+ID));
  for(const bad of [undefined,null,[],3,'bad',{invalid:'entry'}]){
    const next=snapshot();Object.assign(next.relationship.npcs[ID],{talkDays:bad,purchaseDays:bad,giftDays:bad});
    next.relationship.completions=bad?.invalid?{invalid:1}:bad;
    f.publish(next);
    assert.match(counter(host,'talk'),/Chưa rõ hôm nay/);assert.match(counter(host,'purchase'),/Chưa rõ số lượt hôm nay/);
    assert.match(counter(host,'gift'),/Chưa rõ lượt quà hôm nay.*chưa khả dụng/);assert.match(counter(host,'favours'),/hoàn thành: Chưa rõ tổng số/);
    assert.doesNotMatch(counter(host,'purchase'),/0\/3/);assert.doesNotMatch(counter(host,'gift'),/Chưa ghi nhận|Còn 1 lần/);
  }
  const old=snapshot();delete old.relationship;f.publish(old);
  assert.match(counter(host,'talk'),/Chưa rõ/);assert.match(counter(host,'favours'),/Chưa rõ/);
  f.publish({...snapshot(),records:[]});assert.match(counter(host,'purchase'),/Chưa rõ/);
}));

test('NX116 online NaN, missing and invalid clocks never fall back to a fabricated unused slot',()=>use(async({host,game,clock,f})=>{
  await click(key(host,'contact:'+ID));
  change(f,s=>{Object.assign(s.relationship.npcs[ID],{talkDays:{},purchaseDays:{},giftDays:{}});});
  for(const bad of [NaN,undefined,Infinity,8e15]){
    clock.at=bad;f.publish();assert.match(counter(host,'talk'),/Chưa rõ/);assert.match(counter(host,'purchase'),/Chưa rõ/);
    assert.match(counter(host,'gift'),/Chưa rõ lượt quà hôm nay/);assert.match(counter(host,'favours'),/hoàn thành: 2/);
  }
  delete game.net.weatherClock;f.publish();assert.match(counter(host,'purchase'),/Chưa rõ/);
  game.net.weatherClock=()=>({now:T});f.publish();assert.match(counter(host,'purchase'),/0\/3 hôm nay/);
}));

test('NX116 VN midnight and game-day rollover independently update the open detail through existing notifications',()=>use(async({host,f,clock,doc})=>{
  await click(key(host,'contact:'+ID));key(host,'back').focus();const root=host.querySelector('.i1-phone');root.scrollTop=91;
  const initial=key(host,'back');clock.at=T+200;
  assert.equal(gameTime(clock.at).day,gameTime(T).day);assert.notEqual(vnDay(clock.at),vnDay(T));
  f.publish();assert.notEqual(key(host,'back'),initial);
  assert.match(counter(host,'talk'),/Đã nói hôm nay/);assert.match(counter(host,'purchase'),/1\/3 hôm nay/);
  assert.match(counter(host,'gift'),/Chưa ghi nhận tặng quà hôm nay/);
  const midnight=key(host,'back'),date=vnDay(clock.at);clock.at=V2_CLOCK_EPOCH_MS+(gameTime(T).day+1)*GAME_DAY_S*1000;
  assert.equal(vnDay(clock.at),date);assert.notEqual(gameTime(clock.at).day,gameTime(T).day);
  f.publish();assert.notEqual(key(host,'back'),midnight);
  assert.match(counter(host,'talk'),/Chưa nói hôm nay/);assert.match(counter(host,'purchase'),/0\/3 hôm nay/);
  assert.match(counter(host,'gift'),/Chưa ghi nhận tặng quà hôm nay/);
  assert.equal(doc.activeElement,key(host,'back'));assert.equal(root.scrollTop,91);
  const emptyDay=key(host,'back');clock.at+=GAME_DAY_S*1000;f.publish();
  assert.notEqual(key(host,'back'),emptyDay,'day keys invalidate even when projected counts remain zero');
  assert.match(counter(host,'favours'),/hoàn thành: 2/);
}));

test('NX116 unchanged schedule/stats and same-day clock ticks preserve controls, meters, focus and scroll',()=>use(async({host,f,clock,doc})=>{
  for(const detail of [false,true]){
    if(detail)await click(key(host,'contact:'+ID));
    const refresh=key(host,'refresh'),meter=host.querySelector('.v2k-relation-meter'),root=host.querySelector('.i1-phone');
    refresh.focus();root.scrollTop=71;
    for(let i=0;i<8;i++){
      clock.at=T-1000-i*10;
      change(f,s=>{s.states=[{offHours:true,location:'unpublished-schedule'}];s.stats={updates:i};});
      assert.equal(key(host,'refresh'),refresh);assert.equal(host.querySelector('.v2k-relation-meter'),meter);
      assert.equal(doc.activeElement,refresh);assert.equal(root.scrollTop,71);
    }
  }
}));

for(const lang of ['vi','en'])test(`NX116 ${lang} likes update at equal points, escape long text and fall back in both directions`,()=>use(async({host,f,doc})=>{
  await click(key(host,'contact:'+ID));
  const escaped={vi:'Trà <img src=x onerror=x> & "đậm" '+('MộtDòngDàiCóDấu'.repeat(18)),
    en:'Tea <script>unsafe()</script> & "mild" '+('OneLongUnbrokenWord'.repeat(18))};
  change(f,s=>{s.relationship.npcs[ID].points=60;s.records[0].likes=[{tag:'hidden-internal-tag',...escaped},
    {tag:'only-vi',vi:'Chỉ có tên Việt'},{tag:'only-en',en:'English name only'},
    {tag:'blank-localized',vi:' ',en:'Fallback for blank'}, {tag:'never-show-raw-tag'}];});
  let likes=host.querySelector('.nx116-likes');
  assert.deepEqual(likes.querySelectorAll('li').map(li=>li.textContent),[escaped[lang],'Chỉ có tên Việt','English name only','Fallback for blank']);
  for(const tag of ['img','script'])assert.equal(host.querySelector(tag),null);
  assert.doesNotMatch(likes.textContent,/hidden-internal-tag|never-show-raw-tag|only-vi|only-en/);
  key(host,'close').focus();const before=key(host,'close');
  change(f,s=>{s.records[0].likes[0][lang]+=' cập nhật';});
  assert.notEqual(key(host,'close'),before);assert.equal(doc.activeElement,key(host,'close'));
  assert.ok(host.querySelector('.nx116-likes').textContent.includes(escaped[lang]+' cập nhật'));
  change(f,s=>{s.relationship.npcs[ID].points=59;});likes=host.querySelector('.nx116-likes');
  for(const name of [escaped.vi,escaped.en,'Chỉ có tên Việt','English name only'])assert.equal(host.textContent.includes(name),false);
  assert.equal(likes.querySelector('ul'),null);assert.match(likes.textContent,lang==='en'?/Get to know/:/Thân hơn/);
  await click(key(host,'close'));
},{lang,value:snapshot({points:60,records:[actualRecord()]})}));

test('NX116 two mounts share leases and a borrowed subscription each, without catalog fetches or timers',()=>withTestDOM(async({host,doc})=>{
  const oldFetch=globalThis.fetch,oldInterval=globalThis.setInterval;
  globalThis.fetch=()=>assert.fail('contact details must not fetch a gift catalog');
  globalThis.setInterval=()=>assert.fail('contact details must use the existing service notifications');
  const other=doc.createElement('main');doc.body.append(other);const f=controlled(snapshot({points:60}));
  const game={net:{online:true,weatherClock:()=>({now:T})},v2:{getV2Enabled:()=>true}};
  let a,b;
  try{
    a=mount(host,{game,lang:'vi'},{service:f.service});b=mount(other,{game,lang:'en'},{service:f.service});
    await Promise.all([a.ready,b.ready]);await click(key(host,'contact:'+ID));await click(key(other,'contact:'+ID));
    assert.match(host.textContent,/Trà sen/);assert.match(other.textContent,/Lotus tea/);assert.equal(f.counts.listeners,2);
    for(const selector of ['[data-nx45-contacts]','[data-i1-phone]','[data-v2kit]'])assert.equal(doc.querySelectorAll('link'+selector).length,1);
    const link=doc.querySelector('link[data-nx45-contacts]');a();a();assert.equal(f.counts.listeners,1);assert.equal(link.isConnected,true);
    change(f,s=>{s.relationship.completions.third='favour:'+ID;});assert.match(counter(other,'favours'),/Total completed favours: 3/);
    b();b();assert.equal(f.counts.listeners,0);assert.equal(f.counts.disposals,0);assert.equal(doc.head.children.length,0);
  }finally{a?.();b?.();globalThis.fetch=oldFetch;globalThis.setInterval=oldInterval;}
}));

test('NX116 loading/error hide detail cards and retry restores the selected NPC and updated totals',()=>use(async({host,f})=>{
  await click(key(host,'contact:'+ID));const ready=f.value;
  for(const loading of [null,{...ready,status:'loading'},{...ready,relationshipStatus:'loading'}]){
    f.publish(loading);assert.ok(host.querySelector('[data-component="SkeletonRows"]'));assert.equal(host.querySelector('.nx116-today'),null);
    assert.equal(host.querySelector('.nx116-likes'),null);f.publish(ready);assert.ok(host.querySelector('.nx116-today'));
  }
  f.publish({...ready,relationshipStatus:'unavailable'});assert.ok(host.querySelector('[data-component="ErrorChip"]'));
  assert.equal(host.querySelector('.nx116-today'),null);assert.equal(host.querySelector('.nx116-likes'),null);
  f.setRefresh(async()=>{const next=structuredClone(ready);next.relationship.completions.third='favour:'+ID;f.publish(project(next));});
  await click(key(host,'retry'));assert.match(counter(host,'favours'),/hoàn thành: 3/);assert.ok(key(host,'back'));
  await click(key(host,'back'));assert.ok(key(host,'contact:'+ID));
}));

test('NX116 Back restores list selection/scroll/focus after same-points changes, and Close calls its owner',()=>use(async env=>{
  const {host,f,doc}=env,root=host.querySelector('.i1-phone');root.scrollTop=137;key(host,'contact:'+ID).focus();
  await click(key(host,'contact:'+ID));assert.equal(doc.activeElement,key(host,'back'));assert.equal(root.scrollTop,0);
  root.scrollTop=92;change(f,s=>{s.relationship.completions.third='favour:'+ID;});
  assert.equal(doc.activeElement,key(host,'back'));assert.equal(root.scrollTop,92);
  await click(key(host,'back'));assert.equal(doc.activeElement,key(host,'contact:'+ID));assert.equal(root.scrollTop,137);
  assert.equal(host.querySelector('.nx116-today'),null);await click(key(host,'close'));assert.equal(env.closes,1);
}));

test('NX116 current, abort, account, mode and disposal guards suppress late counter/likes notifications and refresh',()=>withTestDOM(async({host,doc})=>{
  for(const reason of ['dispose','abort','account','online','flag','current']){
    let account='a',enabled=true,current=true;const f=controlled(snapshot({points:60})),pending=deferred(),abort=new AbortController();
    const game={net:{online:true,cfg:{v2:true},economyAccountId:()=>account,weatherClock:()=>({now:T})},v2:{getV2Enabled:()=>enabled}};
    f.setRefresh(()=>pending.promise);const stop=mount(host,{game},{service:f.service,signal:abort.signal,current:()=>current});
    try{
      await stop.ready;await click(key(host,'contact:'+ID));const notify=[...f.listeners][0];key(host,'refresh').click();await turn();
      if(reason==='dispose')stop();if(reason==='abort')abort.abort();if(reason==='account')account='b';
      if(reason==='online')game.net.online=false;if(reason==='flag')enabled=false;if(reason==='current')current=false;
      notify(snapshot({points:140}));pending.resolve();await settle();assert.equal(host.querySelector('.i1-phone'),null,reason);
      host.textContent='replacement';notify(snapshot());assert.equal(host.textContent,'replacement',reason);
      assert.equal(f.counts.listeners,0);assert.equal(f.counts.disposals,0);assert.equal(doc.head.children.length,0);
    }finally{pending.resolve();stop();}
  }
}));
