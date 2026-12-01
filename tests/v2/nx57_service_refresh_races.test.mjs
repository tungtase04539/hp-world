import test from 'node:test';
import assert from 'node:assert/strict';
import {mountServicePrompt,mountTill} from '../../js/v2/services_ui.js';
import {withTestDOM,deferred,turn} from '../../tools/qa/i1d_test_support.mjs';
import {scriptedAPI,mounted,success,assertDisplay,quote,control,amount} from './fixtures/nx57/support.mjs';
import {loadTables,createMemorySoloStore} from './harness.mjs';
import {createSoloPassive} from '../../js/v2/solo/passive.js';
import {vnDay} from '../../js/shared/v2/clock.js';

const snapshot=total=>({till:{shop:total,fleet:0,total},cap:120000,earned:60000,passiveTotal:350000});
const visibleAmount=host=>host.querySelector('.v2k-money-line .v2k-data')?.textContent;

test('NX57 regression: a committed collect follow-up cannot overwrite a newer public refresh',()=>withTestDOM(async({host})=>{
  const receipt=deferred(),oldRead=deferred();let reads=0,collects=0;
  const api={
    requestId:()=> 'collect-original',
    state:()=>{reads++;return reads===1?snapshot(60000):reads===2?oldRead.promise:snapshot(8000);},
    collect:()=>{collects++;return receipt.promise;},
  };
  const till=mountTill(host,{api});
  try{
    await till.ready;
    const pending=host.querySelector('[data-action="collect"]').onclick();
    receipt.resolve({amount:60000});await turn();
    assert.equal(reads,2,'the committed collect starts its follow-up read');
    await till.refresh();
    assert.equal(reads,3,'public refresh runs immediately after commit');
    assert.equal(visibleAmount(host),'8.000\u00a0đ');
    oldRead.resolve(snapshot(0));await pending;
    assert.equal(visibleAmount(host),'8.000\u00a0đ','the freshest rendered amount survives the old follow-up');
    assert.equal(collects,1);
  }finally{oldRead.resolve(snapshot(0));till.destroy();}
}));

for(const method of ['collect','start','complete'])for(const mode of ['direct','integrated'])for(const readFirst of [false,true]){
  test(`NX57 ${mode} ${method}: ${readFirst?'read then action':'action then refresh'}, coalesced waiters and immediate refresh after commit`,()=>withTestDOM(async({host})=>{
    const script=scriptedAPI();let callbacks=0;
    script.api.onStarted=()=>callbacks++;script.api.onDone=()=>callbacks++;
    const f=mounted(host,method,{mode,script});
    try{
      await f.view.ready;
      const stale=readFirst?script.hold(f.read):null;
      const oldTask=readFirst?f.view.refresh():null;if(readFirst)await stale.entered.promise;
      const send=script.hold(method),attempt=Promise.resolve(f.invoke()).catch(error=>error);
      await send.entered.promise;
      const duplicate=Promise.resolve(f.invoke()).catch(error=>error);
      if(method==='complete')assert.equal(await f.view.complete('order-b'),undefined);
      let rendered=0;
      const shared=f.view.refresh();assert.equal(f.view.refresh(),shared,'the public API shares the queued read promise');
      const queued=shared.then(()=>rendered++),alsoQueued=f.view.refresh().then(()=>rendered++);
      await turn();assert.equal(script.count(method),1);assert.equal(rendered,0);
      assert.equal(script.count(f.read),1+Number(readFirst));
      assert.equal(control(host,method==='collect'?'collect':'confirm').disabled,true);
      if(stale){stale.reject(Error('stale-before-commit'));await oldTask;assert.equal(host.querySelector('.v2k-error-chip'),null);}
      const follow=script.hold(f.read);send.resolve(success(method));await follow.entered.promise;
      assert.equal(rendered,0,'queuing a read is not its completion');
      const fresh=script.hold(f.read),refresh=f.view.refresh();await fresh.entered.promise;
      assert.equal(script.count(f.read),3+Number(readFirst),'refresh after receipt does not wait for the old read');
      fresh.resolve(method==='collect'?snapshot(8000):quote(81));await refresh;await queued;await alsoQueued;
      assert.equal(rendered,2,'both queued promises settle after the current read renders');
      assertDisplay(host,method,method==='collect'?8000:81);
      if(method==='collect')assert.match(host.querySelector('.i1-phone-status').textContent,/Đã thu 60\.000/);
      else assert.match(host.textContent,method==='start'?/Đã gửi yêu cầu/:/Đã ăn · Bụng no \+45/);
      const freshText=host.textContent;follow.reject(Error('stale-after-commit'));await attempt;await duplicate;
      assert.equal(host.textContent,freshText);assert.equal(host.querySelector('.v2k-error-chip'),null);
      assert.equal(script.count(method),1);
      assert.equal(callbacks,mode==='direct'&&method!=='collect'?1:0);
      if(f.ports)assert.equal(f.ports.current(),true,'closing a view must not own the shared port');
    }finally{f.destroy();}
  }));
}

for(const method of ['collect','start'])for(const olderFirst of [false,true])for(const olderFails of [false,true])for(const newerFails of [false,true]){
  test(`NX57 ${method} reads: older ${olderFirst?'first':'last'} ${olderFails?'error':'success'}, newest ${newerFails?'error':'success'}`,()=>withTestDOM(async({host})=>{
    const f=mounted(host,method),{script}=f;
    try{
      await f.view.ready;
      const old=script.hold(f.read),first=f.view.refresh();await old.entered.promise;
      const next=script.hold(f.read),second=f.view.refresh();await next.entered.promise;
      const finishOld=async()=>{if(olderFails)old.reject(Error('obsolete-read'));else old.resolve(method==='collect'?snapshot(1000):quote(12));await first;};
      if(olderFirst){await finishOld();assert.equal(host.querySelector('.v2k-error-chip'),null);assertDisplay(host,method,method==='collect'?60000:45);}
      if(newerFails)next.reject(Error('current-read'));else next.resolve(method==='collect'?snapshot(9000):quote(83));
      await second;const currentText=host.textContent;
      if(!olderFirst)await finishOld();
      assert.equal(host.textContent,currentText,'stale success, catch and finally leave the latest render intact');
      assertDisplay(host,method,newerFails?(method==='collect'?60000:45):(method==='collect'?9000:83));
      assert.equal(host.querySelector('.v2k-error-chip')?.dataset.error,newerFails?'current-read':undefined);
      assert.equal(script.count(f.read),3);
    }finally{f.destroy();}
  }));
}

const failures=[
  {name:'status-less transport',ambiguous:true},
  {name:'503',status:503,ambiguous:true},
  {name:'500',status:500,ambiguous:true},
  {name:'409 idempotency_conflict',status:409,message:'idempotency_conflict',ambiguous:true},
  {name:'non-integer status',status:'403',ambiguous:true},
  {name:'400',status:400,ambiguous:false},
  {name:'403',status:403,ambiguous:false},
  {name:'409 pair_cap',status:409,message:'pair_cap',ambiguous:false},
  {name:'429',status:429,ambiguous:false},
];
for(const method of ['collect','start','complete'])for(const failure of failures)for(const mode of failure.name==='non-integer status'?['direct']:['direct','integrated']){
  test(`NX57 ${mode} ${method}: ${failure.name} ${failure.ambiguous?'retains the original intent':'consumes the failed ID'}`,()=>withTestDOM(async({host})=>{
    const f=mounted(host,method,{mode}),{script}=f;
    try{
      await f.view.ready;
      const send=script.hold(method),pending=Promise.resolve(f.invoke()).catch(error=>error);await send.entered.promise;
      if(failure.status===undefined)send.reject(Error('transport'));
      else send.resolve({ok:false,status:failure.status,error:failure.message??'refused'});
      await pending;
      const first=script.sent(method)[0];assert.ok(first.body.requestId);
      if(mode==='direct')assert.ok(Object.isFrozen(first.body));
      if(method==='start'){if(mode==='direct')assert.ok(Object.isFrozen(first.body.target.route.stops));assert.deepEqual(first.sent.target,{route:{stops:['stop-a']}});}
      const staleRetry=control(host,'retry').onclick;
      f.seller.id='seller-b';f.seller.target.route.stops.push('stop-b');script.values.quote.details.satiety=99;
      const retry=script.hold(method);let queued,settled=false;
      if(failure.ambiguous){
        queued=f.view.refresh().then(()=>settled=true);await turn();
        assert.equal(script.count(f.read),1);assert.equal(settled,false);
        assert.equal(control(host,method==='collect'?'collect':'confirm').disabled,true);
        if(method==='complete')assert.equal(await f.view.complete('order-b'),undefined);
        staleRetry();staleRetry();
      }else{
        await f.view.refresh();assert.equal(script.count(f.read),2);
        staleRetry();await turn();assert.equal(script.count(method),1,'a detached retry no longer owns the error');
        void Promise.resolve(f.invoke()).catch(()=>{});
      }
      await retry.entered.promise;
      const second=script.sent(method)[1];assert.equal(script.count(method),2);
      if(failure.ambiguous){assert.deepEqual(second.sent,first.sent);if(mode==='direct')assert.equal(second.body,first.body);}
      else assert.notEqual(second.sent.requestId,first.sent.requestId);
      assert.deepEqual(Object.keys(second.sent).sort(),(method==='start'?['kind','sellerId','target','requestId']:method==='complete'?['orderId','requestId']:['requestId']).sort());
      const read=failure.ambiguous?script.hold(f.read):null;
      retry.resolve(success(method));
      if(read){await read.entered.promise;assert.equal(settled,false);read.resolve(method==='collect'?snapshot(7000):quote(70));await queued;}
      await turn();
      assert.equal(host.querySelector('.v2k-error-chip'),null);assert.equal(script.count(method),2);
      if(method==='collect')assert.equal(script.count('state'),failure.ambiguous?2:3);
    }finally{f.destroy();}
  }));
}

test('NX57 collect receipt: a failed follow-up retries only state even after new income, and the next click has a fresh ID',()=>withTestDOM(async({host})=>{
  const f=mounted(host,'collect'),{script}=f;
  try{
    await f.view.ready;
    const follow=script.hold('state'),send=script.hold('collect'),collecting=f.invoke();
    await send.entered.promise;send.resolve({amount:60000});await follow.entered.promise;
    follow.reject(Error('state-unavailable'));await collecting;
    assert.equal(script.count('collect'),1);assert.equal(control(host,'collect').disabled,true);
    assert.equal(host.querySelector('.v2k-error-chip').dataset.error,'state-unavailable');
    const retry=script.hold('state');control(host,'retry').onclick();await retry.entered.promise;
    assert.equal(script.count('collect'),1);retry.resolve(snapshot(17000));await turn();
    assert.equal(amount(host),'17.000\u00a0đ');assert.equal(control(host,'collect').disabled,false);
    assert.equal(host.querySelector('.v2k-error-chip'),null);assert.equal(script.count('collect'),1);
    script.values.state=snapshot(0);script.values.collect={amount:17000};await f.invoke();
    assert.equal(script.count('collect'),2);assert.notEqual(script.sent('collect')[0].sent.requestId,script.sent('collect')[1].sent.requestId);
    assert.equal(amount(host),'0\u00a0đ');assert.match(host.querySelector('.i1-phone-status').textContent,/Đã thu 17\.000/);
  }finally{f.destroy();}
}));

test('NX57 service intent: frozen target and order quote survive retries, refresh, caller edits and a different completion',()=>withTestDOM(async({host})=>{
  const f=mounted(host,'start'),{script}=f;let started=0,done=0;
  script.api.onStarted=()=>started++;script.api.onDone=()=>done++;
  try{
    await f.view.ready;
    const first=script.hold('start'),sending=f.invoke();await first.entered.promise;
    f.seller.id='seller-b';f.seller.target.route.stops[0]='changed';script.values.quote.details.satiety=99;
    first.reject(Error('lost-start'));await sending;
    const retry=script.hold('start');control(host,'retry').onclick();await retry.entered.promise;retry.resolve({id:'order-a'});await turn();
    assert.equal(started,1);assert.deepEqual(script.sent('start')[1].sent,script.sent('start')[0].sent);
    script.values.quote=quote(80);await f.view.refresh();assertDisplay(host,'start',80);
    const lost=script.hold('complete'),completing=f.view.complete();const failure=assert.rejects(completing,/idempotency_conflict/);
    await lost.entered.promise;assert.equal(await f.view.complete('order-b'),undefined);
    lost.resolve({ok:false,status:409,error:'idempotency_conflict'});await failure;
    assert.equal(await f.view.complete('order-b'),undefined);assert.equal(script.count('complete'),1);
    const again=script.hold('complete');control(host,'retry').onclick();await again.entered.promise;
    again.reject(Error('lost-again'));await turn();
    assert.equal(host.querySelector('.v2k-error-chip').dataset.error,'lost-again');
    const last=script.hold('complete');control(host,'retry').onclick();await last.entered.promise;
    last.resolve({orderId:'order-a',buyerEffect:true});await turn();
    assert.equal(done,1);assert.match(host.textContent,/Đã ăn · Bụng no \+45/);
    assert.equal(host.querySelector('.v2k-error-chip'),null);
    assert.equal((await f.view.complete('order-a')).orderId,'order-a');assert.equal(script.count('complete'),3);assert.equal(done,1);
    for(const call of script.sent('complete'))assert.deepEqual(call.sent,script.sent('complete')[0].sent);
    script.values.complete={orderId:'order-b',buyerEffect:true};await f.view.complete('order-b');
    assert.equal(done,2);assert.equal(script.count('complete'),4);
    assert.notEqual(script.sent('complete')[3].sent.requestId,script.sent('complete')[0].sent.requestId);
    assert.equal(script.sent('complete')[3].sent.orderId,'order-b');assert.match(host.textContent,/Đã ăn · Bụng no \+80/);
  }finally{f.destroy();}
}));

for(const mode of ['direct','integrated'])for(const reason of ['destroy','account','abort'])for(const method of ['collect','start','complete'])for(const phase of ['initial-read','refresh-read','sending-success','sending-error','ambiguous','committed-read'])for(const lateReject of [false,true]){
  test(`NX57 lifetime ${mode} ${reason} ${method} ${phase} late-${lateReject?'rejection':'success'}: settles waiters and ignores all late work`,()=>withTestDOM(async({host})=>{
    const script=scriptedAPI();let started=0,done=0;
    script.api.onStarted=()=>started++;script.api.onDone=()=>done++;
    const read=method==='collect'?'state':'quote',initial=phase==='initial-read'?script.hold(read):null;
    const f=mounted(host,method,{mode,script}),tasks=[],gates=[];
    try{
      if(initial){await initial.entered.promise;tasks.push(f.view.ready);gates.push([initial,method==='collect'?snapshot(1):quote(1)]);}
      else{
        await f.view.ready;
        if(phase==='refresh-read'){
          const gate=script.hold(read);tasks.push(f.view.refresh());await gate.entered.promise;gates.push([gate,method==='collect'?snapshot(1):quote(1)]);
        }else{
          const gate=script.hold(method);tasks.push(Promise.resolve(f.invoke()).catch(error=>error));await gate.entered.promise;
          if(phase==='ambiguous'){
            gate.resolve({ok:false,status:503,error:'ambiguous'});await tasks[0];
          }
          let settled=0;
          tasks.push(f.view.refresh().then(()=>settled++));tasks.push(f.view.refresh().then(()=>settled++));
          await turn();assert.equal(settled,0);
          if(phase==='committed-read'){
            const follow=script.hold(read);gate.resolve(success(method));await follow.entered.promise;
            gates.push([follow,method==='collect'?snapshot(1):quote(1)]);
          }else if(phase!=='ambiguous')gates.push([gate,phase==='sending-error'?{ok:false,status:400,error:'late-refusal'}:success(method)]);
        }
      }
      const retry=control(host,'retry')?.onclick,oldAction=control(host,method==='collect'?'collect':'confirm')?.onclick;
      const calls=script.calls.length,before={started,done};
      if(initial&&reason==='account'){
        f.swapAccount();
        if(lateReject)initial.reject(Error('late-rejection'));else initial.resolve(method==='collect'?snapshot(1):quote(1));
        await f.view.ready;
      }
      else await f.retire(reason);
      await turn();
      assert.equal(host.children.length,0,'I1 removes the retired mount');
      // Pending public rereads settle on teardown even if the transport never does.
      let finished=false;Promise.all(tasks).then(()=>finished=true);await turn();
      assert.equal(finished,true,'destroy/abort/account invalidation settles mounted waiters');
      host.textContent='replacement';
      for(const [gate,result]of gates)if(lateReject)gate.reject(Error('late-rejection'));else gate.resolve(result);
      await Promise.all(tasks);await turn();
      retry?.();oldAction?.();await f.view.refresh();await f.view.complete?.('order-z');await turn();
      assert.equal(host.textContent,'replacement');assert.equal(script.calls.length,calls);
      assert.deepEqual({started,done},before,'no callbacks after ownership ends');
      assert.equal(script.count(method),phase.includes('read')&&phase!=='committed-read'?0:1);
    }finally{f.destroy();}
  }));
}

for(const reason of ['destroy','account','abort'])for(const method of ['collect','start','complete']){
  test(`NX57 readiness ${reason} ${method}: no late API request or callback`,()=>withTestDOM(async({host})=>{
    const gate=deferred(),f=mounted(host,method,{readyGate:gate});
    try{
      if(reason==='account')f.swapAccount();else await f.retire(reason);
      gate.resolve({enabled:true});await f.view.ready;host.textContent='replacement';await turn();
      assert.equal(f.script.calls.length,0);assert.equal(host.textContent,'replacement');
    }finally{f.destroy();}
  }));
}

for(const method of ['collect','start'])for(const mode of ['direct','integrated']){
  test(`NX57 ${mode} ${method}: refresh requested before readiness uses the initialized controller`,()=>withTestDOM(async({host})=>{
    const readyGate=deferred(),f=mounted(host,method,{mode,readyGate});
    try{
      const requested=f.view.refresh();await turn();assert.equal(f.script.calls.length,0);
      readyGate.resolve({enabled:true,...(f.ports?{ports:f.ports}:{})});await requested;
      assert.equal(f.script.count(f.read),2,'initial load and the explicit refresh both execute');
      assertDisplay(host,method,method==='collect'?60000:45);
    }finally{f.destroy();}
  }));
}

test('NX57 stale action controls consult the live quote and a pending start blocks completion',()=>withTestDOM(async({host})=>{
  const f=mounted(host,'start'),{script}=f;
  try{
    await f.view.ready;const saved=control(host,'confirm').onclick;
    script.values.quote={...quote(45),blocked:'funds'};await f.view.refresh();
    await saved();assert.equal(script.count('start'),0);assert.equal(control(host,'confirm').disabled,true);
    script.values.quote=quote(50);await f.view.refresh();
    const gate=script.hold('start'),pending=saved();await gate.entered.promise;
    assert.equal(await f.view.complete('order-b'),undefined);assert.equal(script.count('complete'),0);
    gate.resolve({id:'order-a'});await pending;await saved();assert.equal(script.count('start'),1);
  }finally{f.destroy();}
}));

for(const method of ['start','complete'])for(const reason of ['destroy','account','abort']){
  test(`NX57 ${method} acknowledgement callback ${reason}: queued refresh never starts another request`,()=>withTestDOM(async({host})=>{
    const f=mounted(host,method),{script}=f;let callbacks=0;
    script.api[method==='start'?'onStarted':'onDone']=()=>{callbacks++;void f.retire(reason);};
    try{
      await f.view.ready;const send=script.hold(method),pending=f.invoke();await send.entered.promise;
      const queued=f.view.refresh();await turn();send.resolve(success(method));await pending;await queued;
      assert.equal(callbacks,1);assert.equal(script.count(f.read),1);assert.equal(host.children.length,0);
    }finally{f.destroy();}
  }));
}

test('NX57 old collect finally cannot enable or clear the second collect while it is sending',()=>withTestDOM(async({host})=>{
  const f=mounted(host,'collect'),{script}=f;
  try{
    await f.view.ready;const oldRead=script.hold('state'),first=f.invoke();await oldRead.entered.promise;
    script.values.state=snapshot(7000);await f.view.refresh();
    const next=script.hold('collect'),second=f.invoke();await next.entered.promise;
    oldRead.reject(Error('obsolete-follow-up'));await first;
    assert.equal(control(host,'collect').disabled,true);assert.equal(host.querySelector('.v2k-error-chip'),null);
    assert.equal(amount(host),'7.000\u00a0đ');assert.equal(script.count('collect'),2);
    script.values.state=snapshot(0);next.resolve({amount:7000});await second;
    assert.equal(amount(host),'0\u00a0đ');assert.match(host.querySelector('.i1-phone-status').textContent,/Đã thu 7\.000/);
  }finally{f.destroy();}
}));

test('NX57 integrated solo: synchronous G11 state and collect share the real passive store and wallet once',()=>withTestDOM(async({host})=>{
  const tables=loadTables(),store=createMemorySoloStore(),now=()=>Date.parse('2026-11-02T03:00:00Z');
  let balance=0,credits=0;
  const passive=createSoloPassive({tables,store,now,wallet:{balance:()=>balance,credit:value=>{credits++;balance+=value;}}});
  passive.registerCapSource('nx57',()=>({shopLevel:1,shops:[{place:'cart',open:true}]}));
  passive.credit({key:'nx57:first',source:'service',bucket:'shop',amount:6000});
  const game={net:{online:false},v2:{getV2Enabled:()=>true,whenV2Ready:async()=>({enabled:true,content:{tables}}),solo:name=>name==='passive'?passive:null}};
  const till=mountTill(host,{game,api:{state(){assert.fail('registry passive takes precedence');},collect(){assert.fail('registry collect takes precedence');}}});
  try{
    assert.equal(typeof till.destroy,'function');assert.equal(till.then,undefined);
    await till.ready;assert.equal(amount(host),'6.000\u00a0đ');
    const oldClick=control(host,'collect').onclick;
    const pending=oldClick(),duplicate=oldClick();await pending;await duplicate;
    assert.equal(credits,1);assert.equal(balance,6000);assert.equal(amount(host),'0\u00a0đ');
    assert.equal(passive.load().earned,6000);assert.equal(passive.load().till.total,0);
    passive.credit({key:'nx57:second',source:'service',bucket:'shop',amount:4000});
    await till.refresh();await oldClick();assert.equal(balance,10000);assert.equal(credits,2);
    assert.equal(passive.load().earned,10000);assert.equal(control(host,'collect').disabled,true);
  }finally{till.destroy();}
  const prompt=mountServicePrompt(host,{game,solo:true,kind:'eat',seller:{name:'An'},api:{quote(){assert.fail('solo services never request an online quote');},start(){assert.fail('solo service start');}}});
  try{await prompt.ready;await prompt.refresh();assert.equal(control(host,'confirm').disabled,true);await control(host,'confirm').onclick();}
  finally{prompt.destroy();}
}));

test('NX57 real online G11/I1: receipt, wallet and newer till income survive lost replies and a read retry',async()=>{
  const {loadI1dPrepared}=await import('../../tools/qa/i1d_fixtures.mjs');
  const {createI1dServer}=await import('../../tools/qa/i1d_server.mjs');
  const {createI1ClientPorts}=await import('../../js/v2/integration/ports.js');
  const {tables}=await loadI1dPrepared(),f=await createI1dServer(tables);
  try{await withTestDOM(async({host})=>{
    let serial=0;const id=()=>`20000000-0000-4000-8000-${String(++serial).padStart(12,'0')}`;
    let started=0,done=0,loseStart=true,loseComplete=true;
    const calls=[];
    const api={requestId:id,onStarted:()=>started++,onDone:()=>done++,
      quote:body=>f.services.quote(f.buyer,body),
      async start(body){calls.push({action:'start',body:structuredClone(body)});const reply=await f.services.start(f.buyer,body);if(loseStart){loseStart=false;throw Error('lost-start');}return reply;},
      async complete(body){calls.push({action:'complete',body:structuredClone(body)});const reply=await f.services.complete(f.buyer,body);if(loseComplete){loseComplete=false;throw Object.assign(Error('idempotency_conflict'),{status:409});}return reply;},
    };
    const prompt=mountServicePrompt(host,{game:f.game(),api,kind:'eat',seller:{id:f.seller,name:'An'}});
    let receipt;
    try{
      await prompt.ready;await control(host,'confirm').onclick();assert.ok(control(host,'retry'));
      // Repeating the acknowledged server start does not create another order.
      await control(host,'confirm').onclick();assert.equal(started,1);assert.equal(calls.filter(r=>r.action==='start').length,2);
      assert.deepEqual(calls[0].body,calls[1].body);
      assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_service_order')).n,1);
      f.advance(300000);await assert.rejects(prompt.complete(),/idempotency_conflict/);
      receipt=await prompt.complete();assert.equal(done,1);assert.equal(receipt.buyerEffect,true);assert.equal(receipt.replay,true);
      const sent=calls.filter(r=>r.action==='complete');assert.deepEqual(sent[0].body,sent[1].body);
      await prompt.complete();assert.equal(done,1);assert.equal(calls.filter(r=>r.action==='complete').length,2);
      assert.equal((await f.db.one('SELECT count(*)::int n FROM i1d_delivery')).n,1);
      assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_service_log')).n,1);
      assert.equal((await f.db.one("SELECT count(*)::int n FROM wallet_ledger WHERE source='svc_buy'")).n,1);
    }finally{prompt.destroy();}
    const balance=async()=>Number((await f.db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[f.seller])).balance);
    const initial=await f.services.state(f.seller),before=await balance();assert.ok(initial.till.total>0);
    let gets=0;const sent=[],entered=deferred(),release=deferred(),readBack=deferred(),game=f.game(f.seller);
    const ports=createI1ClientPorts(game,{
      config:{http:'http://fixture.invalid'},session:{account:{id:f.seller},accessToken:async()=>({ok:true,token:'fixture-access'})},
      fetch:async(url,init)=>{
        const body=init.body===undefined?undefined:JSON.parse(init.body);
        if(!body){gets++;if(gets===2){entered.resolve();await release.promise;return new Response('{"error":"state-unavailable"}',{status:503});}}
        else sent.push(structuredClone(body));
        const result=await f.request({path:new URL(url).pathname,body,account:f.seller});
        if(!body&&gets===3)readBack.resolve();
        return new Response(JSON.stringify(result),{status:200});
      },
    });
    game.v2.whenV2Ready=async()=>({enabled:true,content:{tables},ports});
    const till=mountTill(host,{game});
    try{
      await till.ready;const collecting=control(host,'collect').onclick();await entered.promise;
      assert.equal(sent.length,1);assert.equal(await balance(),before+initial.till.total);
      assert.equal((await f.services.state(f.seller)).till.total,0);
      const added=await f.db.tx(q=>f.passive.credit(q,{accountId:f.seller,vnDay:vnDay(f.now()),bucket:'shop',source:'service',amount:7000,key:'nx57:new-income'}));
      assert.equal(added.applied,7000);release.resolve();await collecting;
      assert.equal(host.querySelector('.v2k-error-chip').dataset.error,'state-unavailable');
      // Retry is observed through the public port, not through a replacement UI.
      const retry=control(host,'retry');assert.ok(retry);retry.onclick();
      await readBack.promise;await turn();assert.equal(gets,3);assert.equal(amount(host),'7.000\u00a0đ');
      assert.equal(sent.length,1,'new income must not be collected by a display repair');
      assert.equal(await balance(),before+initial.till.total);
      const durable=await f.db.one("SELECT count(*)::int n FROM v2_passive_credit WHERE source='v2_till' AND account_id=$1",[f.seller]);assert.equal(durable.n,1);
      assert.equal((await f.db.one("SELECT count(*)::int n FROM wallet_ledger WHERE source='v2_till' AND account_id=$1",[f.seller])).n,1);
      const after=await f.services.state(f.seller);assert.equal(after.earned,initial.earned+7000);assert.equal(after.till.total,7000);
      console.log('NX57_RECEIPT '+JSON.stringify({serviceDeliveries:1,serviceCallbacks:{started,done},serviceBuyerDebits:1,collectRequests:sent.length,collectReceipts:durable.n,collected:initial.till.total,walletDelta:await balance()-before,retainedNewIncome:after.till.total,earnedBefore:initial.earned,earnedAfter:after.earned}));
    }finally{release.resolve();till.destroy();ports.dispose();}
    let lose=true;const replaySent=[],replayReplies=[],replayGame=f.game(f.seller),acknowledged=deferred();
    const replayPorts=createI1ClientPorts(replayGame,{
      config:{http:'http://fixture.invalid'},session:{account:{id:f.seller},accessToken:async()=>({ok:true,token:'fixture-access'})},
      fetch:async(url,init)=>{
        const body=init.body===undefined?undefined:JSON.parse(init.body);
        const result=await f.request({path:new URL(url).pathname,body,account:f.seller});
        if(body?.action==='collect'){
          replaySent.push(body);replayReplies.push(result);
          if(lose){lose=false;throw Error('lost-collect-reply');}
          acknowledged.resolve();
        }
        return new Response(JSON.stringify(result),{status:200});
      },
    });
    replayGame.v2.whenV2Ready=async()=>({enabled:true,content:{tables},ports:replayPorts});
    const retryTill=mountTill(host,{game:replayGame});
    try{
      await retryTill.ready;const beforeReplay=await balance();await control(host,'collect').onclick();
      assert.equal(replaySent.length,1);assert.equal(control(host,'collect').disabled,true);
      assert.equal(await balance(),beforeReplay+7000);
      await f.db.tx(q=>f.passive.credit(q,{accountId:f.seller,vnDay:vnDay(f.now()),bucket:'shop',source:'service',amount:2000,key:'nx57:later-income'}));
      const queued=retryTill.refresh();await turn();assert.equal(replaySent.length,1);
      control(host,'retry').onclick();await acknowledged.promise;await queued;
      assert.deepEqual(replaySent[0],replaySent[1]);assert.equal(replayReplies[1].replay,true);assert.equal(replayReplies[1].amount,7000);
      assert.equal(amount(host),'2.000\u00a0đ');assert.equal(await balance(),beforeReplay+7000);
      const earned=(await f.services.state(f.seller)).earned;
      console.log('NX57_COLLECT_REPLAY '+JSON.stringify({requests:replaySent.length,identicalBody:true,replay:replayReplies[1].replay,receiptAmount:replayReplies[1].amount,walletDelta:await balance()-beforeReplay,retainedNewIncome:2000}));
      await control(host,'collect').onclick();assert.notEqual(replaySent[2].requestId,replaySent[1].requestId);
      assert.equal(replayReplies[2].amount,2000);assert.equal(await balance(),beforeReplay+9000);
      assert.equal((await f.services.state(f.seller)).earned,earned);
      assert.equal((await f.db.one("SELECT count(*)::int n FROM wallet_ledger WHERE source='v2_till' AND account_id=$1",[f.seller])).n,3);
    }finally{retryTill.destroy();replayPorts.dispose();}
  });}finally{await f.dispose();}
});
