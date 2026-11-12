import test from 'node:test';
import assert from 'node:assert/strict';
import '../net/register.mjs';
import {QUEUE_TEXT} from '../../js/phone/shop4_queue.js';
import {withQueue,frontOffer,tables,SERVER_NOW,MINUTE,HOUR,DAY,action,actions,detail,click} from './fixtures/nx233/queue_fixture.mjs';

test('NX233 wall-clock jumps cannot change the real QueueCard countdown or available actions',async t=>{
 await withQueue(t,{},async f=>{
  const row=f.rows()[0];
  const before=detail(row),available=actions(row),initialRent=action(row,'rent');
  assert.ok(before,'the real kit rendered the countdown');
  assert.deepEqual(available.map(b=>b.action),['buy','rent','decline']);
  f.jumpWall(DAY);f.tick();
  assert.equal(detail(row),before,'a one-real-day wall-clock jump with zero monotonic elapsed time must not shorten the offer');
  assert.deepEqual(actions(row),available,'wall-clock changes must leave action availability unchanged');
  assert.notEqual(action(row,'rent'),initialRent,'the real G14 update replaces controls');
  f.jumpWall(-2*DAY);f.tick();
  assert.equal(detail(row),before,'a backwards wall-clock jump must not lengthen the offer');
  assert.deepEqual(actions(row),available);
  assert.deepEqual(f.sent,[]);
 });
});

test('NX233 exact monotonic expiry blocks saved and repainted callbacks before the next interval',async t=>{
 await withQueue(t,{state:{offers:[frontOffer('k1',MINUTE)]}},async f=>{
  const row=f.rows()[0],original=row.querySelectorAll('[data-action]'),saved=original.map(b=>b.onclick);
  f.advance(MINUTE-1);f.tick();
  const repainted=row.querySelectorAll('[data-action]'),repaintedCallbacks=repainted.map(b=>b.onclick);
  assert.equal(repainted.length,3);
  f.advance(1);
  for(const callback of [...saved,...repaintedCallbacks])if(callback)await callback();
  for(const button of [...original,...repainted])await click(button);
  f.tick();
  assert.deepEqual(f.sent,[],'no expired accept or decline may reach the command port');
  assert.match(row.textContent,/Offer expired/);
  assert.equal(row.querySelectorAll('[data-action]').length,0,'the real expired kit removes all offer actions');
  assert.deepEqual(f.state.places,[],'expiry never optimistically allocates a lot');
 });
});

for(const lang of ['vi','en']){
 test(`NX233 ${lang} Front prices and localized zone names survive real kit repaint`,async t=>{
  await withQueue(t,{lang,state:{queues:{k1:2},queueEtaMs:{k1:123456}}},async f=>{
   const [waiting,row]=f.rows(),name=tables.places.zones.find(z=>z.id==='K1').name[lang];
   assert.equal(waiting.querySelector('.v2k-title').textContent,name);
   assert.equal(row.querySelector('.v2k-title').textContent,name,'offers use the same supplied zone lookup as waiting rows');
   assert.doesNotMatch(waiting.textContent,/Average wait|Trung bình chờ/,'do not invent a queue ETA');
   const buy=tables.shops.places.find(p=>p.id==='front').buy,rent=tables.shops.places.find(p=>p.id==='front').rentPerOpenDay;
   const expected=[`${lang==='en'?'Buy':'Mua'} · ${f.view.kit.money(buy)}`,`${lang==='en'?'Rent':'Thuê'} · ${f.view.kit.money(rent)} / ${lang==='en'?'open day':'ngày mở'}`];
   for(let repaint=0;repaint<4;repaint++){
    const amounts=row.querySelectorAll('p').map(p=>p.textContent).filter(text=>/\d\s+đ/.test(text));
    assert.deepEqual(amounts,expected,'one canonical amount line per applicable action');
    assert.equal(action(row,'buy').textContent,QUEUE_TEXT[lang].buy);
    assert.equal(action(row,'rent').textContent,QUEUE_TEXT[lang].accept);
    assert.equal(typeof action(row,'rent').onclick,'function','repainted controls retain direct onclick compatibility');
    f.tick();
   }
  });
 });

 test(`NX233 ${lang} stall remains rent-only with one catalogue amount after repaint`,async t=>{
  const zone=tables.shops.queue.stallZone,zones=[{id:zone.toUpperCase(),name:{vi:'Khu sạp',en:'Stall area'}}];
  await withQueue(t,{lang,zones,state:{offers:[{zone,lotId:`lot.${zone}.fixture_stall`,expiresAt:SERVER_NOW+3*DAY}]}},async f=>{
   const row=f.rows()[0],rent=tables.shops.places.find(p=>p.id==='stall').rentPerOpenDay;
   for(let repaint=0;repaint<3;repaint++){
    assert.equal(row.querySelector('.v2k-title').textContent,zones[0].name[lang]);
    assert.equal(action(row,'buy'),null);
    assert.deepEqual(actions(row).map(b=>b.action),['rent','decline']);
    const amounts=row.querySelectorAll('p').map(p=>p.textContent).filter(text=>/\d\s+đ/.test(text));
    assert.deepEqual(amounts,[`${lang==='en'?'Rent':'Thuê'} · ${f.view.kit.money(rent)} / ${lang==='en'?'open day':'ngày mở'}`]);
    await click(action(row,'rent'));
    f.tick();
   }
   assert.deepEqual(f.sent,Array.from({length:3},()=>({kind:'offer_accept',lotId:f.state.offers[0].lotId,hold:'rent'})));
  });
 });

 test(`NX233 ${lang} countdown uses explicit real units through the final minute and zero`,async t=>{
  await withQueue(t,{lang,state:{offers:[frontOffer('k1',DAY+2*HOUR+3*MINUTE)]}},async f=>{
   const row=f.rows()[0],prefix=lang==='en'?'Time left':'Còn';
   assert.equal(detail(row),`${prefix}: 1 ${lang==='en'?'real days':'ngày thật'} 2 ${lang==='en'?'real hours':'giờ thật'}`);
   f.advance(DAY+HOUR+3*MINUTE);f.tick();
   assert.equal(detail(row),`${prefix}: 60 ${lang==='en'?'real minutes':'phút thật'}`);
   f.advance(1);f.tick();
   assert.equal(detail(row),`${prefix}: 60 ${lang==='en'?'real minutes':'phút thật'}`,'the entire final hour uses minutes');
   f.advance(HOUR-3*MINUTE-1);f.tick();
   assert.equal(detail(row),`${prefix}: 3 ${lang==='en'?'real minutes':'phút thật'}`);
   f.advance(2*MINUTE+1);f.tick();
   assert.equal(detail(row),`${prefix}: 1 ${lang==='en'?'real minutes':'phút thật'}`,'positive seconds must not display zero minutes');
   f.advance(MINUTE-2);f.tick();
   assert.equal(detail(row),`${prefix}: 1 ${lang==='en'?'real minutes':'phút thật'}`,'the final millisecond is still available');
   f.advance(1);f.tick();
   assert.match(row.textContent,lang==='en'?/Offer expired/:/Lời mời đã hết hạn/);
   assert.equal(row.querySelectorAll('[data-action]').length,0);
   assert.deepEqual(f.sent,[]);
  });
 });
}

test('NX233 Front buttons send exactly once per click before and after repaint, with the matching hold and lot',async t=>{
 await withQueue(t,{},async f=>{
  const row=f.rows()[0],lotId=f.state.offers[0].lotId;
  for(let repaint=0;repaint<3;repaint++){
   for(const key of ['buy','rent','decline']){
    const button=action(row,key);assert.equal(typeof button.onclick,'function');
    const count=f.sent.length;await click(button);assert.equal(f.sent.length,count+1,'property handler and bubbling dispatch only one command');
   }
   f.tick();
  }
  assert.deepEqual(f.sent,Array.from({length:3},()=>[
   {kind:'offer_accept',lotId,hold:'buy'},{kind:'offer_accept',lotId,hold:'rent'},{kind:'offer_decline',lotId},
  ]).flat());
 });
});

test('NX233 two offers keep independent deadlines and row identities when the snapshot array is reordered',async t=>{
 const first=frontOffer('k1',MINUTE),second=frontOffer('k2',2*HOUR);
 await withQueue(t,{state:{offers:[first,second]}},async f=>{
  const [one,two]=f.rows();
  f.state.offers.reverse();f.tick();
  await click(action(one,'rent'));await click(action(two,'buy'));
  assert.deepEqual(f.sent,[{kind:'offer_accept',lotId:first.lotId,hold:'rent'},{kind:'offer_accept',lotId:second.lotId,hold:'buy'}]);
  f.advance(MINUTE);f.tick();
  assert.match(one.textContent,/Offer expired/);
  assert.equal(detail(two),'Time left: 1 real hours');
  assert.equal(action(two,'rent').disabled,false);
  await click(action(two,'rent'));
  assert.deepEqual(f.sent.at(-1),{kind:'offer_accept',lotId:second.lotId,hold:'rent'});
  f.advance(2*HOUR-MINUTE);f.tick();
  assert.match(two.textContent,/Offer expired/);
  assert.equal(f.timers.size,1,'both offers share one owned interval');
 });
});

test('NX233 initially expired snapshots expose no accept or decline control',async t=>{
 await withQueue(t,{state:{offers:[frontOffer('k1',0)]}},async f=>{
  const row=f.rows()[0];assert.match(row.textContent,/Offer expired/);
  assert.equal(row.querySelectorAll('[data-action]').length,0);
  assert.deepEqual(f.sent,[]);
 });
});

for(const boundary of ['back','unmount','account'])test(`NX233 ${boundary} releases its interval and rejects saved callbacks and delayed ticks`,async t=>{
 await withQueue(t,{},async f=>{
  const row=f.rows()[0],callbacks=row.querySelectorAll('[data-action]').map(b=>b.onclick),delayed=f.scheduled[0].callback;
  assert.deepEqual(f.scheduled.map(({ms})=>ms),[1000]);
  if(boundary==='back')await click(f.host.querySelector('button'));
  else if(boundary==='account'){f.changeAccount();delayed();}
  else f.stop();
  assert.equal(f.host.children.length,0);assert.equal(f.timers.size,0);assert.deepEqual(f.cleared,[f.scheduled[0].id]);
  for(const callback of callbacks)await callback();
  f.advance(4*DAY);delayed();
  assert.equal(f.host.children.length,0);assert.deepEqual(f.sent,[]);
 });
});

for(const boundary of ['expiry','disposal'])test(`NX233 a callback deferred inside view.run rechecks ${boundary} before sending`,async t=>{
 await withQueue(t,{deferRun:true,state:{offers:[frontOffer('k1',MINUTE)]}},async f=>{
  const row=f.rows()[0];
  await action(row,'rent').onclick();await action(row,'decline').onclick();
  assert.equal(f.pending.length,2);
  if(boundary==='expiry')f.advance(MINUTE);else f.stop();
  for(const callback of f.pending.splice(0))await callback();
  assert.deepEqual(f.sent,[],`execution rechecks ${boundary}`);
 });
});

test('NX233 the direct solo path mounts synchronously without queue controls or timers',async t=>{
 await withQueue(t,{direct:true,state:{solo:true}},async f=>{
  assert.match(f.host.textContent,/Solo: no queue is needed/);
  assert.equal(f.rows().length,0);assert.equal(f.scheduled.length,0);assert.deepEqual(f.sent,[]);
  f.stop();assert.equal(f.host.children.length,0);
 });
});
