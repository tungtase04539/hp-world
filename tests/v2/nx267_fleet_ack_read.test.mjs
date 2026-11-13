import test from 'node:test';
import assert from 'node:assert/strict';
import {withFleet,click,settle} from './fixtures/nx267/fleet.mjs';

const assertIntent=(call,expected)=>{
  assert.match(call.body.requestId,/^[a-zA-Z0-9_-]{8,80}$/);
  assert.deepEqual(call.body,{...expected,requestId:call.body.requestId});
};
const mutations=host=>host.querySelectorAll('button').filter(button=>button.dataset.i1Key!=='refresh'&&button.dataset.action!=='retry');

test('NX267 acknowledged buy: real ErrorChip retry reads state without a second purchase',()=>withFleet(async f=>{
  await f.open();const history=f.wallet.history().length,before=f.fleet.state();
  await click(f.action('buy:motorbike'));
  assert.equal(f.calls.transact.length,1);assertIntent(f.calls.transact[0],{action:'buy',kind:'motorbike'});
  const request=f.calls.transact[0].body;
  f.acknowledge(f.calls.transact[0]);await settle();assert.equal(f.calls.state.length,2);
  assert.equal(f.pending(),null,'acknowledgement retires the mutation before the read settles');
  f.calls.state[1].reject(Error('nx267_read_offline'));await settle();
  assert.equal(f.host.querySelector('.v2k-error-chip').dataset.error,'nx267_read_offline');
  await click(f.retry());
  assert.equal(f.calls.transact.length,1,'an acknowledged purchase must never be retried as a mutation');
  assert.equal(f.calls.state.length,3,'the real ErrorChip retries only api.state');
  f.calls.state[2].resolve({ok:true,data:f.fleet.state()});await settle();
  assert.deepEqual(f.calls.transact.map(call=>call.body),[request]);
  assert.equal(f.fleet.state().vehicles.length,before.vehicles.length+1);
  assert.equal(f.wallet.history().length,history+1,'one purchase produces one wallet entry');
}));

for(const integrated of [false,true]){
  test(`NX267 ${integrated?'integrated':'solo'}: repeated read failures block stale controls, then a fresh purchase is explicit`,()=>withFleet(async f=>{
    await f.open();const oldBuy=f.action('buy:motorbike'),oldHire=f.action('hire:vehicle.1');
    oldBuy.click();oldBuy.click();oldHire.click();await settle();
    assert.equal(f.calls.transact.length,1,'duplicate clicks during the mutation are blocked');
    assert.ok(mutations(f.host).every(button=>button.disabled));
    const first=f.calls.transact[0].body,removals=f.removals.filter(key=>key===f.key()).length;
    f.acknowledge(f.calls.transact[0]);await settle();
    assert.equal(f.pending(),null);assert.ok(mutations(f.host).every(button=>button.disabled));
    f.calls.state[1].reject(Error('nx267_read_one'));await settle();
    for(const button of mutations(f.host)){assert.equal(button.disabled,true);button.click();}
    oldBuy.click();oldHire.click();await settle();
    assert.equal(f.calls.transact.length,1,'stale pre-purchase handlers cannot create an intent');
    const retry=f.retry();await click(retry);retry.click();await settle();
    assert.equal(f.calls.state.length,3,'a repeated click cannot overlap a read retry');
    f.calls.state[2].resolve({ok:false,status:503,error:'nx267_read_two'});await settle();
    assert.ok(f.retry(),'a second failed read remains retryable');
    assert.equal(f.pending(),null);assert.equal(f.action('retry-pending'),null);
    assert.ok(mutations(f.host).every(button=>button.disabled));
    await click(f.retry());assert.equal(f.calls.state.length,4);
    const authoritative=f.fleet.state();f.calls.state[3].resolve({ok:true,data:authoritative});await settle();
    assert.equal(f.host.querySelector('.v2k-error-chip'),null);
    assert.equal(f.host.querySelectorAll('[data-vehicle-id]').length,authoritative.vehicles.length);
    assert.equal(f.action('buy:motorbike').disabled,false);
    assert.equal(f.removals.filter(key=>key===f.key()).length,removals+1,'the acknowledged pending mutation is retired exactly once');
    assert.deepEqual(f.calls.transact.map(call=>call.body),[first]);
    await click(f.action('buy:motorbike'));assert.equal(f.calls.transact.length,2);
    assertIntent(f.calls.transact[1],{action:'buy',kind:'motorbike'});
    assert.notEqual(f.calls.transact[1].body.requestId,first.requestId,'a later user purchase gets a fresh ID');
    f.acknowledge(f.calls.transact[1],{withState:true});await settle();assert.equal(f.calls.state.length,4);
  },{integrated}));
}

test('NX267 acknowledgement containing state publishes it without a GET and re-enables controls',()=>withFleet(async f=>{
  await f.open();const before=f.fleet.state();
  await click(f.action('buy:motorbike'));const result=f.acknowledge(f.calls.transact[0],{withState:true});await settle();
  assert.equal(f.calls.state.length,1);assert.equal(f.calls.transact.length,1);assert.equal(f.pending(),null);
  assert.equal(result.state.vehicles.length,before.vehicles.length+1);
  assert.equal(f.host.querySelectorAll('[data-vehicle-id]').length,result.state.vehicles.length);
  assert.equal(f.action('buy:motorbike').disabled,false);assert.equal(f.action('retry-pending'),null);
  assert.equal(f.host.querySelector('[data-app="fleet"]').getAttribute('aria-busy'),'false');
}));

test('NX267 a lost mutation reply retains the exact body for ErrorChip replay, and a different intent waits',()=>withFleet(async f=>{
  await f.open();const history=f.wallet.history().length;
  await click(f.action('buy:motorbike'));const first=f.calls.transact[0],receipt=f.fleet.transact(first.body);assert.equal(receipt.ok,true);
  first.reject(Error('nx267_reply_lost'));await settle();
  assert.deepEqual(f.pending(),first.body);assert.ok(f.action('retry-pending'));
  await click(f.action('level-up'));assert.equal(f.calls.transact.length,1);assert.deepEqual(f.pending(),first.body);
  // The waiting message may replace the ErrorChip; another explicit replay
  // uses the saved action without incorporating the different clicked action.
  await click(f.action('retry-pending'));assert.equal(f.calls.transact.length,2);
  assert.deepEqual(f.calls.transact[1].body,first.body);assert.equal(f.calls.transact[1].original,first.original);
  f.calls.transact[1].reject(Object.assign(Error('nx267_still_uncertain'),{status:503}));await settle();
  await click(f.retry());assert.equal(f.calls.transact.length,3);assert.deepEqual(f.calls.transact[2].body,first.body);
  f.calls.transact[2].resolve({ok:true,data:f.fleet.transact(f.calls.transact[2].body)});await settle();
  assert.equal(f.pending(),null);assert.equal(f.wallet.history().length,history+1);assert.equal(f.calls.state.length,1);
}));

test('NX267 uncertain mutation survives unmount and explicit saved-pending recovery with the original requestId',()=>withFleet(async f=>{
  const stop=await f.open();await click(f.action('buy:motorbike'));const first=f.calls.transact[0];
  f.fleet.transact(first.body);first.reject(Error('nx267_reply_lost'));await settle();stop();
  await f.open();assert.equal(f.calls.transact.length,1,'reopening never silently resends a mutation');
  await click(f.action('retry-pending'));assert.deepEqual(f.calls.transact[1].body,first.body);
  f.calls.transact[1].resolve({ok:true,data:f.fleet.transact(f.calls.transact[1].body)});await settle();assert.equal(f.pending(),null);
}));

test('NX267 valid persisted pending recovery keeps the exact action, fields and requestId',()=>withFleet(async f=>{
  const saved={action:'buy',kind:'motorbike',requestId:'nx267_persisted_request'};f.storage.setItem(f.key(),JSON.stringify(saved));
  await f.open();assert.equal(f.calls.transact.length,0);await click(f.action('retry-pending'));
  assert.deepEqual(f.calls.transact[0].body,saved);f.acknowledge(f.calls.transact[0],{withState:true});await settle();assert.equal(f.pending(),null);
}));

for(const status of [409,501]){
  test(`NX267 definitive refusal ${status} retires pending and ${status===501?'settles unavailable':'leaves explicit mutation retry available'}`,()=>withFleet(async f=>{
    await f.open();await click(f.action('buy:motorbike'));const first=f.calls.transact[0].body;
    f.calls.transact[0].resolve({ok:false,status,error:'nx267_refused'});await settle();
    if(status===501){assert.equal(f.pending(),null);assert.equal(f.retry(),null);assert.equal(f.host.querySelector('.v2k-error-chip'),null);assert.match(f.host.textContent,/unavailable/i);return;}
    assert.equal(f.pending(),null);assert.equal(f.action('retry-pending'),null);assert.equal(f.action('buy:motorbike').disabled,false);
    await click(f.retry());assert.equal(f.calls.transact.length,2);assertIntent(f.calls.transact[1],{action:'buy',kind:'motorbike'});
    assert.notEqual(f.calls.transact[1].body.requestId,first.requestId);
    f.acknowledge(f.calls.transact[1],{withState:true});await settle();assert.equal(f.calls.state.length,1);
  }));
}

for(const [key,intent,licensed]of [
  ['licence',{action:'licence'},false],['level-up',{action:'level_up'},true],
  ['tier:vehicle.1',{action:'tier_up',vehicleId:'vehicle.1'},true],
  ['hire:vehicle.1',{action:'driver_hire',vehicleId:'vehicle.1'},true],
  ['collect',{action:'collect'},true],
]){
  test(`NX267 acknowledged ${intent.action} also recovers through read-only retry`,()=>withFleet(async f=>{
    await f.open();const button=key==='collect'?f.host.querySelector('[data-action="collect"]'):f.action(key);
    await click(button);assertIntent(f.calls.transact[0],intent);f.acknowledge(f.calls.transact[0]);await settle();
    f.calls.state[1].reject(Object.assign(Error('nx267_read_refused'),{status:409}));await settle();
    await click(f.retry());assert.equal(f.calls.transact.length,1);assert.equal(f.calls.state.length,3);
    f.calls.state[2].resolve({ok:true,data:f.fleet.state()});await settle();assert.equal(f.pending(),null);
  },{licensed}));
}

test('NX267 refresh control can finish an acknowledged read without a mutation',()=>withFleet(async f=>{
  await f.open();await click(f.action('buy:motorbike'));f.acknowledge(f.calls.transact[0]);await settle();
  f.calls.state[1].reject(Error('nx267_read_failed'));await settle();
  await click(f.action('refresh'));assert.equal(f.calls.state.length,3);assert.equal(f.calls.transact.length,1);
  assert.ok(mutations(f.host).every(button=>button.disabled));
  f.calls.state[2].resolve({ok:true,data:f.fleet.state()});await settle();assert.equal(f.action('buy:motorbike').disabled,false);
}));

for(const boundary of ['unmount','account swap']){
  for(const phase of ['mutation','read','read retry']){
    test(`NX267 ${boundary} during ${phase} suppresses late work and retained handlers`,()=>withFleet(async f=>{
      const stop=await f.open();await click(f.action('buy:motorbike'));const mutation=f.calls.transact[0];
      let late=mutation,retained=f.action('buy:motorbike');
      if(phase!=='mutation'){
        f.acknowledge(mutation);await settle();late=f.calls.state[1];
        if(phase==='read retry'){
          late.reject(Error('nx267_late_read'));await settle();retained=f.retry();await click(retained);late=f.calls.state[2];
        }
        assert.equal(f.pending(),null);
      }
      const reads=f.calls.state.length;
      if(boundary==='unmount')stop();else f.swap('nx267_other_account');
      f.host.textContent='replacement';
      if(phase==='mutation')late.resolve({ok:true,data:{}});else late.resolve({ok:true,data:f.fleet.state()});
      await settle();retained.click();await settle();
      assert.equal(f.host.textContent,'replacement');assert.equal(f.calls.state.length,reads);assert.equal(f.calls.transact.length,1);
      if(phase==='mutation')assert.deepEqual(f.pending(),mutation.body,'a detached view cannot retire another lifetime’s pending intent');
      else assert.equal(f.pending(),null,'acknowledged work must never return as a pending mutation');
      assert.equal(f.doc.querySelectorAll('link[data-i1-phone]').length,0);
      assert.equal(f.doc.querySelectorAll('link[data-v2kit]').length,0);
    },{integrated:boundary==='account swap'}));
  }
}

test('NX267 closing after an acknowledged failed read reopens with an authoritative GET and no replay',()=>withFleet(async f=>{
  const stop=await f.open();await click(f.action('buy:motorbike'));f.acknowledge(f.calls.transact[0]);await settle();
  f.calls.state[1].reject(Error('nx267_closed_read'));await settle();assert.equal(f.pending(),null);stop();
  await f.open();assert.equal(f.calls.transact.length,1);assert.equal(f.action('retry-pending'),null);
  assert.equal(f.action('buy:motorbike').disabled,false);
}));
