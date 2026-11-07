import test from 'node:test';
import assert from 'node:assert/strict';
import {createI1PhoneKit} from '../../js/v2/phone/kit.js';
import {loadI1dPrepared,createI1dFixture} from '../../tools/qa/i1d_fixtures.mjs';
import {withTestDOM,turn,deferred} from '../../tools/qa/i1d_test_support.mjs';
const prepared=await loadI1dPrepared();
const use=fn=>withTestDOM(async env=>{const f=await createI1dFixture({prepared,storage:env.storage});try{return await fn(Object.assign(f,env));}finally{f.dispose();}});
const click=async b=>{assert.ok(b,'action must exist');assert.ok(!b.disabled,'action must be enabled');b.click();await turn();await turn();};

test('I1d unchanged apps.js loader retains the synchronous disposer and navigation params',()=>use(async f=>{
  const {readFile}=await import('node:fs/promises'),{phoneInstaller}=await import('./fixtures/g0b_runtime.mjs'),{resolveIconName}=await import('../../js/ui3/icon.js');
  const url=new URL('../../js/phone/apps.js',import.meta.url),phone=phoneInstaller(await readFile(url,'utf8'),url,resolveIconName);
  await phone.install(f.game.v2);const app=phone.apps.get('so');app.mount(f.host,{game:f.game,solo:true},{page:'ca'});
  for(let i=0;i<8;i++)await turn();assert.ok(f.host.querySelector('.v2k-collection-tile'));assert.ok(f.host.querySelector('[data-entry-id="so.ca.ca01"]'));
  app.unmount();assert.equal(f.host.querySelector('.i1-phone'),null);assert.equal(f.doc.querySelectorAll('link[data-i1-phone]').length,0);
}));

test('I1d real fleet replay after a lost reply and reopen credits once with the original ID',()=>use(async f=>{
  const {mount}=await import('../../js/phone/fleet.js'),actual=f.registry.solo('fleet'),ids=[],original=f.game.v2.solo;let lose=true;
  const facade={...actual,async transact(body){ids.push(body.requestId);const result=actual.transact(body);if(lose){lose=false;throw Error('network');}return result;}};
  f.game.v2.solo=name=>name==='fleet'?facade:original(name);
  const amount=actual.state().till,balance=f.solo.wallet.balance();let stop=mount(f.host,{game:f.game,solo:true});await stop.ready;
  const collect=f.host.querySelector('[data-action="collect"]');collect.click();collect.click();await turn();await turn();assert.ok(f.host.querySelector('.v2k-error-chip'));stop();
  stop=mount(f.host,{game:f.game,solo:true});await stop.ready;await click(f.host.querySelector('[data-i1-key="retry-pending"]'));
  assert.equal(ids.length,2);assert.equal(ids[0],ids[1]);assert.equal(f.solo.wallet.balance(),balance+amount);stop();
}));

test('I1d view timers are at most 1 Hz and all are released on close',()=>use(async f=>{
  const oldSet=globalThis.setInterval,oldClear=globalThis.clearInterval,active=new Map();let serial=0;
  globalThis.setInterval=(fn,ms)=>{assert.ok(ms>=1000);const id=++serial;active.set(id,{fn,ms});return id;};globalThis.clearInterval=id=>active.delete(id);
  try{for(const name of ['shop4','jobs4','fleet']){const {mount}=await import('../../js/phone/'+name+'.js'),stop=mount(f.host,{game:f.game,solo:true},{clock:{nowMs:f.now}});await stop.ready;
    if(name==='jobs4')await click(f.host.querySelector('[data-action="accept"]'));stop();assert.equal(active.size,0,name);}}
  finally{globalThis.setInterval=oldSet;globalThis.clearInterval=oldClear;}
}));

test('I1d jobs: actual G2 offers/accept, G14 offer/rank/cap/running and explicit shared client',()=>use(async f=>{
  const {mount}=await import('../../js/phone/jobs4.js');
  const injected=f.game.jobs4;delete f.game.jobs4; // I1f has not installed this host field yet.
  const stop=mount(f.host,{game:f.game,solo:true,lang:'vi'},{client:injected,clock:{nowMs:f.now}});assert.equal(typeof stop,'function');await stop.ready;
  assert.equal(f.readyCalls,1);for(const name of ['offer-card','rank-badge','daily-cap-strip'])assert.ok(f.host.querySelector('.v2k-'+name),name);
  const accept=f.host.querySelector('[data-action="accept"]'),task=accept.closest('[data-task-id]').dataset.taskId;await click(accept);
  assert.equal(f.jobs.state().tasks.find(t=>t.taskId===task).status,'accepted');assert.ok(f.host.querySelector('.v2k-running-task-card'));stop();
}));
test('I1d finished G2 shift paints the real PayBreakdown and G19 text/free-respec fields without paying in the view',()=>use(async f=>{
  const {mount}=await import('../../js/phone/jobs4.js'),actual=f.game.jobs4.client;let runner;
  const injected={...f.game.jobs4,client:{...actual,runner:id=>(runner=actual.runner(id))}};delete f.game.jobs4;
  const talent={nodes:['arts.t1'],freeRespecAvailable:true,respec:{fee:30000}};
  const stop=mount(f.host,{game:f.game,solo:true},{client:injected,clock:{nowMs:f.now},talent});await stop.ready;
  const offer=f.host.querySelector('[data-job-id="nghe_si"]'),button=offer.querySelector('[data-action="accept"]');await click(button);
  const task=f.jobs.state().tasks.find(row=>row.taskId===offer.dataset.taskId).task,start=f.now(),before=f.solo.wallet.balance();
  for(const beat of task.stimuli){f.setAt(start+beat.targetAtMs);assert.equal(runner.record({reactionMs:beat.targetAtMs-beat.scheduledMs,kind:'tap',payload:{beatId:beat.id,lane:beat.lane}}),true);}
  f.setAt(start+task.completion.targetAtMs);assert.equal(runner.record({reactionMs:task.completion.targetAtMs-task.completion.scheduledMs,kind:'complete',payload:{}}),true);
  await click(f.host.querySelector('[data-i1-key="finish"]'));const result=runner.snapshot().result;assert.ok(result?.finished);assert.ok(result.money>0);assert.equal(result.valid,true);
  assert.ok(f.host.querySelector('.v2k-pay-breakdown'));assert.match(f.host.textContent,/Xem trước 4 mẫu nhịp/);assert.match(f.host.textContent,/miễn phí/);
  assert.equal(f.solo.store.get('v2.jobs4.pendingWallet'),result.money);assert.equal(f.solo.wallet.balance(),before,'I1f owns the pending-wallet bridge');stop();
}));
test('I1d fleet: registered G9 identity, real shared G11 collect and G5/G9 fuel without a second fleet',()=>use(async f=>{
  const {mount}=await import('../../js/phone/fleet.js'),fleet=f.registry.solo('fleet'),passive=f.registry.solo('passive');
  assert.equal(fleet,f.solo.adapters.fleet);assert.equal(fleet.passive,passive);
  const before=f.solo.wallet.balance(),amount=fleet.state().till;
  const stop=mount(f.host,{game:f.game,solo:true},{api:{state(){assert.fail('registered fleet lost to direct fallback');}}});await stop.ready;
  assert.ok(f.host.querySelector('.v2k-vehicle-card'));assert.ok(amount>0);await click(f.host.querySelector('[data-action="collect"]'));
  assert.equal(f.solo.wallet.balance(),before+amount);assert.equal(passive.load().till.fleet,0);
  const fuelBefore=fleet.state().vehicles[0].fuel,history=f.solo.wallet.history().length,balance=f.solo.wallet.balance();await click(f.host.querySelector('[data-i1-key="fuel:vehicle.1"]'));
  assert.ok(fleet.state().vehicles[0].fuel>fuelBefore);assert.equal(f.solo.wallet.history().length,history+1);assert.ok(f.solo.wallet.balance()<balance);
  stop();const again=mount(f.host,{game:f.game,solo:true},{});await again.ready;assert.equal(f.registry.solo('fleet'),fleet);again();
}));
test('I1d shop: actual G8 menu/till and preserved UUID on a real collect, no standalone adapter',()=>use(async f=>{
  const {mount}=await import('../../js/phone/shop4.js'),shop=f.registry.solo('shop4'),before=f.solo.wallet.balance();
  const state=shop.state(),amount=state.places[0].till;assert.ok(amount>0);
  const stop=mount(f.host,{game:f.game,solo:true},{api:{state(){assert.fail('registered shop lost');}}});await stop.ready;
  assert.ok(f.host.querySelector('.v2k-till-widget'));assert.ok(f.host.querySelector('.v2k-price-band'));
  await click(f.host.querySelector('[data-action="collect"]'));assert.equal(f.solo.wallet.balance(),before+amount);
  assert.equal(f.registry.solo('shop4'),shop);assert.equal(shop.passive,f.registry.solo('passive'));
  const receipts=f.solo.wallet.history().filter(r=>r.kind==='till_collect');assert.ok(receipts.length);stop();
}));
test('I1d home: approved controls and actual G7 rent action use the registry and kit states',()=>use(async f=>{
  const {mount}=await import('../../js/phone/house.js'),home=f.registry.solo('home');
  const stop=mount(f.host,{game:f.game,solo:true,lang:'vi'},{});await stop.ready;
  assert.ok(f.host.querySelector('.v2k-locked-note'));assert.ok(f.host.querySelector('.v2k-empty-state'));
  await click(f.host.querySelectorAll('button').find(b=>b.textContent.startsWith('Thuê ·')));assert.equal(home.state().activeHome.houseId,'room');stop();
}));
test('I1d Sổ: G16 confirmed/seen/waiting tiles retain real journal navigation and confirm semantics',()=>use(async f=>{
  const {mount}=await import('../../js/phone/so.js');
  const fish=prepared.soContent.catalog.rows.find(r=>r.page==='ca'&&!r.waiting).id;
  assert.equal((await f.so.api.confirm(fish,{kind:'catch',serverConfirmed:true,atMs:f.now(),weightG:2400})).ok,true);await f.so.refresh();
  const stop=mount(f.host,{game:f.game,solo:true},{page:'ca'});await stop.ready;
  const tile=f.host.querySelector('[data-entry-id="'+fish+'"]');assert.ok(tile.querySelector('.v2k-collection-tile'));assert.equal(tile.querySelector('.v2k-collection-tile').dataset.state,'open');
  await click(tile);assert.ok(f.host.querySelector('[data-detail-id="'+fish+'"]'));assert.match(f.host.textContent,/2,4/);stop();
}));
test('I1d Album: real G16 list/delete, original frame picker and CollectionTile image lease cleanup',()=>use(async f=>{
  const photo=await f.addPhoto(),{mount}=await import('../../js/phone/album.js');
  const stop=mount(f.host,{game:f.game,solo:true},{});await stop.ready;await turn();
  const tile=f.host.querySelector('[data-photo-id="'+photo+'"]');assert.ok(tile?.querySelector('.v2k-collection-tile'));await click(tile);
  assert.ok(f.host.querySelector('[data-frame-picker]'));await click(f.host.querySelectorAll('button').find(b=>b.textContent.includes('Xoá ảnh')));
  await click(f.host.querySelectorAll('button').find(b=>b.classList.contains('so16-destructive')));assert.equal((await f.so.api.albumList()).data.photos.length,0);stop();
}));
test('I1d origin and contacts: actual G18 one-time choice and G12 relationship projection on G14',()=>use(async f=>{
  const [{mount:origin},{mount:contacts}]=await Promise.all([import('../../js/phone/origin.js'),import('../../js/phone/npc_contacts.js')]);
  const pick=origin(f.host,{game:f.game,solo:true},{legacy:false,preloaded:true});await pick.ready;
  await click(f.host.querySelectorAll('button').find(b=>b.textContent.startsWith('Bắt đầu với')));assert.ok(f.game.v2Origin.state().origin);assert.ok(f.host.querySelector('.v2k-locked-note'));pick();
  const list=contacts(f.host,{game:f.game,solo:true},{});await list.ready;assert.ok(f.host.querySelector('.v2k-relation-meter'));
  const refresh=f.host.querySelector('[data-i1-key="refresh"]'),meter=f.host.querySelector('.v2k-relation-meter');
  await click(refresh);assert.equal(f.host.querySelector('.v2k-relation-meter'),meter);assert.equal(f.host.querySelector('[data-i1-key="refresh"]'),refresh,'unchanged G12 schedule/relationship notifications retain controls');list();
}));
test('I1d every app disposes synchronously before readiness, with no detached content or CSS',async()=>withTestDOM(async({host,doc})=>{
  const {V2_APPS}=await import('../../js/phone/v2_apps.js');
  for(const row of V2_APPS){const wait=deferred();const game={v2:{getV2Enabled:()=>true,whenV2Ready:()=>wait.promise,solo(){assert.fail('adapter selected after close');}}};
    const {mount}=await import('../../'+row.module),stop=mount(host,{game},{});assert.equal(typeof stop,'function',row.id);stop();host.textContent='replacement';wait.resolve({enabled:true});await stop.ready;assert.equal(host.textContent,'replacement',row.id);
  }
  assert.equal(doc.querySelectorAll('link[data-i1-phone]').length,0);assert.equal(doc.querySelectorAll('link[data-v2kit]').length,0);assert.equal(typeof createI1PhoneKit,'function');
}));
