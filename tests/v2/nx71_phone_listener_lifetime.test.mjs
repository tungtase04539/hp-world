import test from 'node:test';
import assert from 'node:assert/strict';
import {getEventListeners} from 'node:events';
import {mountI1Phone} from '../../js/v2/phone/lifecycle.js';
import {withTestDOM,deferred,turn} from '../../tools/qa/i1d_test_support.mjs';

const eventType='nx71-view-event';
const gameFor=(whenV2Ready=async()=>({enabled:true}))=>({v2:{getV2Enabled:()=>true,whenV2Ready}});

// Delegate to native EventTarget throughout; count actual registrations as well
// as add/remove calls so a silent, still-registered guard cannot pass cleanup.
function watchListeners(target,onRemove=()=>{}){
  const descriptors=['addEventListener','removeEventListener'].map(name=>Object.getOwnPropertyDescriptor(target,name));
  const add=target.addEventListener,remove=target.removeEventListener,calls=[];
  target.addEventListener=function(type,listener,options){
    calls.push({operation:'add',type,listener,options});
    return add.call(this,type,listener,options);
  };
  target.removeEventListener=function(type,listener,options){
    calls.push({operation:'remove',type,listener,options});onRemove(type);
    return remove.call(this,type,listener,options);
  };
  return {calls,size:(type=eventType)=>getEventListeners(target,type).length,
    count:(operation,type=eventType)=>calls.filter(call=>call.operation===operation&&call.type===type).length,
    restore(){
      for(const call of calls)if(call.operation==='add')remove.call(target,call.type,call.listener,call.options);
      for(const [index,name]of ['addEventListener','removeEventListener'].entries()){
        if(descriptors[index])Object.defineProperty(target,name,descriptors[index]);else delete target[name];
      }
    },
  };
}

function lifecycleTest(name,body){
  test(name,t=>withTestDOM(async dom=>{
    const stops=[],counters=[];
    const mount=(game,params={},initialize=()=>{},host=dom.host)=>{
      const stop=mountI1Phone(host,{game},params,{app:'fleet',initialize});stops.push(stop);return stop;
    };
    const watch=(target,onRemove)=>{const counter=watchListeners(target,onRemove);counters.push(counter);return counter;};
    try{await body({...dom,t,mount,watch});}
    finally{for(const stop of stops.reverse())stop();for(const counter of counters.reverse())counter.restore();}
  }));
}

lifecycleTest('NX71 retry retires window/document subscriptions and close restores listener baselines',async({doc,host,t,mount,watch})=>{
  let unrelated=0,readiness=0,initializers=0;
  const sentinel=()=>unrelated++;
  doc.defaultView.addEventListener(eventType,sentinel);doc.addEventListener(eventType,sentinel);
  const windowListeners=watch(doc.defaultView),documentListeners=watch(doc);
  const counts=()=>({window:windowListeners.size(),document:documentListeners.size()});
  const baseline=counts(),handled=[];
  const game=gameFor(async()=>{readiness++;return {enabled:true};});
  const stop=mount(game,{},view=>{
    const attempt=++initializers;
    view.listen(doc.defaultView,eventType,()=>handled.push('window:'+attempt));
    view.listen(doc,eventType,()=>handled.push('document:'+attempt));
    if(attempt===1)throw Error('retry fixture');
  });
  assert.equal(typeof stop,'function');assert.equal(stop.then,undefined);assert.ok(stop.ready instanceof Promise);
  await stop.ready;const failed=counts();
  const retry=host.querySelector('[data-action="retry"]');assert.ok(retry,'initialize failure exposes the real retry action');
  retry.click();await turn();
  const retried=counts();
  doc.defaultView.dispatchEvent(new Event(eventType));doc.dispatchEvent(new Event(eventType));
  const afterRetry=[...handled];
  stop();stop();const closed=counts();
  doc.defaultView.dispatchEvent(new Event(eventType));doc.dispatchEvent(new Event(eventType));
  t.diagnostic(JSON.stringify({baseline,failed,retried,closed,readiness,initializers,afterRetry,afterClose:handled,unrelated}));
  assert.deepEqual(afterRetry,['window:2','document:2'],'only the new initialization generation handles events');
  assert.deepEqual(handled,afterRetry,'close suppresses all view callbacks');
  assert.deepEqual(failed,{window:baseline.window+1,document:baseline.document+1});
  assert.deepEqual(retried,failed,'retry removes the old registrations before subscribing again');
  assert.deepEqual(closed,baseline,'close removes registrations, not only their ability to call back');
  assert.equal(unrelated,4,'unrelated listeners survive retry and close');
  assert.equal(readiness,2);assert.equal(initializers,2);
  assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
});

for(const owner of ['client','params']){
  lifecycleTest('NX71 pre-aborted '+owner+' signal prevents readiness and initialization',async({doc,host,t,mount,watch})=>{
    const controller=new AbortController(),signalListeners=watch(controller.signal);controller.abort();
    let readiness=0,initializers=0;
    const game=gameFor(async()=>{readiness++;return {enabled:true};});
    if(owner==='client')game.i1Client={signal:controller.signal};
    const stop=mount(game,owner==='params'?{signal:controller.signal}:{},()=>{initializers++;});
    assert.equal(typeof stop,'function');assert.ok(stop.ready instanceof Promise);
    await stop.ready;
    const observed={readiness,initializers,hostChildren:host.children.length,headChildren:doc.head.children.length,abortListeners:signalListeners.size('abort')};
    t.diagnostic(JSON.stringify({owner,...observed}));
    assert.deepEqual(observed,{readiness:0,initializers:0,hostChildren:0,headChildren:0,abortListeners:0});
    stop();stop();
  });
}

lifecycleTest('NX71 manual unsubscribe is idempotent across repeated subscriptions and close',async({doc,mount,watch})=>{
  const windowListeners=watch(doc.defaultView),documentListeners=watch(doc);
  const removers=[];let handled=0;
  const stop=mount(gameFor(),{},view=>{
    for(let index=0;index<32;index++)for(const target of [doc.defaultView,doc]){
      const off=view.listen(target,eventType,()=>handled++);removers.push(off);off();off();
    }
  });
  await stop.ready;
  const calls=()=>[windowListeners.count('remove'),documentListeners.count('remove')];
  assert.deepEqual(calls(),[32,32],'each manual unsubscribe removes once');
  assert.equal(windowListeners.size(),0);assert.equal(documentListeners.size(),0);
  stop();stop();for(const off of removers){off();off();}
  assert.deepEqual(calls(),[32,32],'retired manual subscriptions are absent from release');
  doc.defaultView.dispatchEvent(new Event(eventType));doc.dispatchEvent(new Event(eventType));assert.equal(handled,0);
});

lifecycleTest('NX71 listener removers keep reverse ownership order and isolate cleanup exceptions',async({doc,host,mount,watch})=>{
  const order=[];
  const windowListeners=watch(doc.defaultView,type=>{if(type===eventType)order.push('window');});
  const documentListeners=watch(doc,type=>{if(type===eventType)order.push('document');});
  const stop=mount(gameFor(),{},view=>{
    view.own(()=>order.push('first'));
    view.listen(doc,eventType,()=>assert.fail('retired document listener'));
    view.own(()=>{order.push('throw');throw Error('cleanup fixture');});
    view.listen(doc.defaultView,eventType,()=>assert.fail('retired window listener'));
    view.own(()=>order.push('last'));
    return ()=>order.push('returned');
  });
  await stop.ready;assert.doesNotThrow(()=>{stop();stop();});
  assert.deepEqual(order,['returned','last','window','throw','document','first']);
  assert.equal(windowListeners.size(),0);assert.equal(documentListeners.size(),0);
  assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
});

for(const action of ['close','abort']){
  lifecycleTest('NX71 '+action+' unsubscribes the captured client signal after client replacement',async({doc,host,t,mount,watch})=>{
    const original=new AbortController(),replacement=new AbortController(),params=new AbortController();
    const originalListeners=watch(original.signal),replacementListeners=watch(replacement.signal),paramsListeners=watch(params.signal);
    const game=gameFor();game.i1Client={signal:original.signal};let view,cleaned=0;
    const stop=mount(game,{signal:params.signal},mounted=>{view=mounted;view.own(()=>cleaned++);});
    await stop.ready;assert.equal(originalListeners.size('abort'),1);assert.equal(paramsListeners.size('abort'),1);
    game.i1Client={signal:replacement.signal};
    if(action==='abort')original.abort();else stop();
    stop();stop();
    const observed={original:originalListeners.size('abort'),replacement:replacementListeners.size('abort'),params:paramsListeners.size('abort'),originalRemoves:originalListeners.count('remove','abort'),replacementRemoves:replacementListeners.count('remove','abort')};
    t.diagnostic(JSON.stringify({action,...observed}));
    assert.deepEqual(observed,{original:0,replacement:0,params:0,originalRemoves:1,replacementRemoves:0});
    assert.equal(view.signal.aborted,true);assert.equal(replacement.signal.aborted,false);assert.equal(cleaned,1);
    assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
  });
}

for(const owner of ['client','params'])for(const outcome of ['resolve','reject']){
  lifecycleTest('NX71 '+owner+' abort during pending readiness handles late '+outcome,async({doc,host,t,mount,watch})=>{
    const controller=new AbortController(),wait=deferred(),readyOwner=new AbortController();
    const ownerListeners=watch(controller.signal),readyListeners=watch(readyOwner.signal);
    let readiness=0,initializers=0;
    const game=gameFor(()=>{readiness++;return wait.promise;});if(owner==='client')game.i1Client={signal:controller.signal};
    const stop=mount(game,owner==='params'?{signal:controller.signal}:{},()=>{initializers++;});
    assert.equal(typeof stop,'function');assert.ok(stop.ready instanceof Promise);assert.equal(readiness,1);assert.equal(initializers,0);
    controller.abort();assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
    if(outcome==='reject')wait.reject(Error('late readiness fixture'));else wait.resolve({enabled:true,signal:readyOwner.signal});
    await stop.ready;stop();stop();
    t.diagnostic(JSON.stringify({owner,outcome,readiness,initializers,abortListeners:ownerListeners.size('abort'),readyListeners:readyListeners.size('abort')}));
    assert.equal(initializers,0);assert.equal(ownerListeners.size('abort'),0);assert.equal(readyListeners.size('abort'),0);
    assert.equal(readyListeners.count('add','abort'),0,'a retired view never subscribes to late readiness');
    assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
  });
}

lifecycleTest('NX71 an already-aborted readiness result never initializes a consumer',async({doc,host,mount,watch})=>{
  const owner=new AbortController();owner.abort();const listeners=watch(owner.signal);let initializers=0;
  const stop=mount(gameFor(async()=>({enabled:true,signal:owner.signal})),{},()=>{initializers++;});
  await stop.ready;stop();stop();
  assert.equal(initializers,0);assert.equal(listeners.count('add','abort'),0);
  assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
});

lifecycleTest('NX71 readiness abort releases active listeners and owned consumer cleanup once',async({doc,host,mount,watch})=>{
  const owner=new AbortController(),ownerListeners=watch(owner.signal),windowListeners=watch(doc.defaultView),documentListeners=watch(doc);
  let cleaned=0;
  const stop=mount(gameFor(async()=>({enabled:true,signal:owner.signal})),{},view=>{
    view.listen(doc.defaultView,eventType,()=>assert.fail('aborted window listener'));
    view.listen(doc,eventType,()=>assert.fail('aborted document listener'));
    return ()=>cleaned++;
  });
  await stop.ready;owner.abort();stop();stop();
  doc.defaultView.dispatchEvent(new Event(eventType));doc.dispatchEvent(new Event(eventType));
  assert.equal(cleaned,1);assert.equal(windowListeners.size(),0);assert.equal(documentListeners.size(),0);assert.equal(ownerListeners.size('abort'),0);
  assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
});

lifecycleTest('NX71 late own and listen after close leave no subscription',async({doc,host,mount,watch})=>{
  const windowListeners=watch(doc.defaultView),documentListeners=watch(doc);let view,cleaned=0,handled=0;
  const stop=mount(gameFor(),{},mounted=>{view=mounted;});await stop.ready;stop();stop();
  const before=[windowListeners.calls.length,documentListeners.calls.length];
  const cleanup=()=>cleaned++;assert.equal(view.own(cleanup),cleanup);assert.equal(cleaned,1);
  for(const target of [doc.defaultView,doc]){const off=view.listen(target,eventType,()=>handled++);assert.equal(typeof off,'function');off();off();target.dispatchEvent(new Event(eventType));}
  assert.deepEqual([windowListeners.calls.length,documentListeners.calls.length],before,'late listen never adds or removes a registration');
  assert.equal(handled,0);assert.equal(windowListeners.size(),0);assert.equal(documentListeners.size(),0);
  assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
});

for(const invalidation of ['account','online','enabled','ready current','params current']){
  lifecycleTest('NX71 '+invalidation+' invalidation retires listeners and rejects late ownership',async({doc,host,mount,watch})=>{
    let account='first',enabled=true,readyCurrent=true,paramsCurrent=true,view,cleaned=0;
    const game=gameFor(async()=>({enabled:true,current:()=>readyCurrent}));
    game.net={online:true,cfg:{v2:true},economyAccountId:()=>account};game.v2.getV2Enabled=()=>enabled;
    const windowListeners=watch(doc.defaultView),documentListeners=watch(doc);
    const stop=mount(game,{current:()=>paramsCurrent},mounted=>{
      view=mounted;
      view.listen(doc.defaultView,eventType,()=>assert.fail('invalidated window handler'));
      view.listen(doc,eventType,()=>assert.fail('invalidated document handler'));
      view.own(()=>cleaned++);
    });
    await stop.ready;
    if(invalidation==='account')account='second';
    if(invalidation==='online')game.net.online=false;
    if(invalidation==='enabled')enabled=false;
    if(invalidation==='ready current')readyCurrent=false;
    if(invalidation==='params current')paramsCurrent=false;
    // Account invalidation is first observed by listen itself; the other guards
    // are first observed by an existing native event callback.
    if(invalidation!=='account')doc.defaultView.dispatchEvent(new Event(eventType));
    const off=view.listen(doc,eventType,()=>assert.fail('late invalidated handler'));off();off();
    view.own(()=>cleaned++);stop();stop();
    doc.defaultView.dispatchEvent(new Event(eventType));doc.dispatchEvent(new Event(eventType));
    assert.equal(cleaned,2);assert.equal(windowListeners.count('add'),1);assert.equal(documentListeners.count('add'),1);
    assert.equal(windowListeners.size(),0);assert.equal(documentListeners.size(),0);
    assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
  });
}

lifecycleTest('NX71 pending consumer cleanup completes once after abort and cannot retire a reopened view',async({doc,host,t,mount,watch})=>{
  const delayed=deferred(),client=new AbortController(),readyOwner=new AbortController(),handled=[];
  const readyListeners=watch(readyOwner.signal),windowListeners=watch(doc.defaultView),documentListeners=watch(doc);
  let oldView,newView,owned=0,returned=0,adapterDisposals=0;
  const adapter={dispose(){adapterDisposals++;}},game=gameFor(async()=>({enabled:true,signal:readyOwner.signal}));
  game.i1Client={signal:client.signal};game.v2.solo=()=>adapter;
  const first=mount(game,{},view=>{
    oldView=view;assert.equal(view.adapter('fleet'),adapter);
    view.listen(doc.defaultView,eventType,()=>handled.push('old'));
    view.listen(doc,eventType,()=>handled.push('old'));
    view.own(()=>owned++);return delayed.promise;
  });
  await turn();assert.ok(oldView);client.abort();first();first();
  assert.equal(owned,1);assert.equal(returned,0);assert.equal(windowListeners.size(),0);assert.equal(documentListeners.size(),0);
  assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
  game.i1Client={signal:new AbortController().signal};
  const second=mount(game,{},view=>{
    newView=view;assert.equal(view.adapter('fleet'),adapter);
    view.listen(doc.defaultView,eventType,()=>handled.push('new'));
    view.listen(doc,eventType,()=>handled.push('new'));
  });
  await second.ready;const reopenedStyles=doc.head.children.length;assert.ok(reopenedStyles>0);
  delayed.resolve(()=>returned++);await first.ready;
  assert.equal(returned,1);assert.equal(newView.current(),true);assert.equal(doc.head.children.length,reopenedStyles);
  const beforeLate=windowListeners.count('add');oldView.own(()=>owned++);oldView.listen(doc.defaultView,eventType,()=>handled.push('late'))();
  assert.equal(windowListeners.count('add'),beforeLate);assert.equal(owned,2);
  doc.defaultView.dispatchEvent(new Event(eventType));doc.dispatchEvent(new Event(eventType));
  assert.deepEqual(handled,['new','new']);second();second();
  t.diagnostic(JSON.stringify({owned,returned,adapterDisposals,readySignalAborted:readyOwner.signal.aborted,window:windowListeners.size(),document:documentListeners.size()}));
  assert.equal(returned,1);assert.equal(adapterDisposals,0);assert.equal(readyOwner.signal.aborted,false);
  assert.equal(readyListeners.size('abort'),0);assert.equal(windowListeners.size(),0);assert.equal(documentListeners.size(),0);
  assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
});

lifecycleTest('NX71 close restores launcher focus when the retiring view owns focus',async({doc,host,mount,watch})=>{
  const launcher=doc.createElement('button');doc.body.append(launcher);launcher.focus();
  const listeners=watch(doc.defaultView);let view;
  const stop=mount(gameFor(),{},mounted=>{view=mounted;view.listen(doc.defaultView,eventType,()=>{});});
  await stop.ready;view.button(view.content,'Action',()=>{}).focus();stop();stop();
  assert.equal(doc.activeElement,launcher);assert.equal(listeners.size(),0);
  assert.equal(host.children.length,0);assert.equal(doc.head.children.length,0);
});

lifecycleTest('NX71 close preserves focus and shared kit styles owned by another live view',async({doc,host,mount,watch})=>{
  const firstLauncher=doc.createElement('button'),secondLauncher=doc.createElement('button'),secondHost=doc.createElement('main');
  doc.body.append(firstLauncher,secondLauncher,secondHost);firstLauncher.focus();
  const windowListeners=watch(doc.defaultView),documentListeners=watch(doc),handled=[];let firstView,secondView;
  const first=mount(gameFor(),{},view=>{
    firstView=view;view.listen(doc.defaultView,eventType,()=>handled.push('first'));view.listen(doc,eventType,()=>handled.push('first'));
  });
  await first.ready;firstView.button(firstView.content,'First',()=>{}).focus();secondLauncher.focus();
  const second=mount(gameFor(),{},view=>{
    secondView=view;view.listen(doc.defaultView,eventType,()=>handled.push('second'));view.listen(doc,eventType,()=>handled.push('second'));
  },secondHost);
  await second.ready;const styles=doc.head.children.length,focused=secondView.button(secondView.content,'Second',()=>{});focused.focus();
  assert.equal(doc.querySelectorAll('link[data-v2kit]').length,1);assert.equal(doc.querySelectorAll('link[data-i1-phone]').length,1);
  first();first();assert.equal(doc.activeElement,focused);assert.equal(doc.head.children.length,styles);assert.equal(secondView.current(),true);
  doc.defaultView.dispatchEvent(new Event(eventType));doc.dispatchEvent(new Event(eventType));assert.deepEqual(handled,['second','second']);
  assert.equal(windowListeners.size(),1);assert.equal(documentListeners.size(),1);
  second();second();assert.equal(doc.activeElement,secondLauncher);
  assert.equal(windowListeners.size(),0);assert.equal(documentListeners.size(),0);
  assert.equal(host.children.length,0);assert.equal(secondHost.children.length,0);assert.equal(doc.head.children.length,0);
});
