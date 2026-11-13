import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {getEventListeners} from 'node:events';
import {startKiteFeats} from '../../js/v2/kite_feats.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {loadSoCatalog} from '../../server/src/game/so.js';
import {kiteSpotById} from '../../js/shared/kite_spots.js';
import {kiteEnvironment} from '../../js/shared/v2/collectibles/kite_feats.js';

const policy=JSON.parse(fs.readFileSync(new URL('../../content/v2/collectibles/kite_policy.json',import.meta.url)));
const catalog=loadSoCatalog(),spot=kiteSpotById('square'),item='life2_kite_song';
const environment=kiteEnvironment(10,{state:'clear',wind:.1,precipitation:0,windVector:{x:1,z:.3}});
const check=(name,fn)=>test('NX68 '+name,{timeout:2000},fn);
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){
  let resolve,reject;
  const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
  return {promise,resolve,reject};
}
async function drain(entries,label){
  const sentinel=Symbol('250 ms sentinel');let timer;
  try{
    const deadline=new Promise(resolve=>{timer=setTimeout(()=>resolve(sentinel),250);});
    const names=Object.keys(entries),values=await Promise.all(Object.values(entries).map(p=>Promise.race([p,deadline])));
    for(let i=0;i<names.length;i++)assert.notEqual(values[i],sentinel,
      `NX68_ABORT_DRAIN: ${label}/${names[i]} must settle before the 250 ms sentinel`);
    return Object.fromEntries(names.map((name,i)=>[name,values[i]]));
  }finally{clearTimeout(timer);}
}
function fixture({online=true,so,transport}={}){
  let owner='account-a',flag=true,active=true,at=0,dependency=so,reads=0,writes=0;
  const data=new Map(),calls=[],partners=[],account=new AbortController(),events=new EventTarget();
  const store=createLocalSoloStore({storage:{getItem:key=>{reads++;return data.get(key)??null;},setItem(key,value){writes++;data.set(key,value);}}});
  const game={v2:{getV2Enabled:()=>flag},net:{online,cfg:{v2:true},economyAccountId:()=>owner},pState:{pos:{x:spot.x,y:0,z:spot.z}}};
  const accepted=body=>({ok:true,data:{...body,flightId:crypto.randomUUID(),modelId:'so.dieu.dk01',
    t0:at,anchor:{...game.pState.pos},environment,policyVersion:policy.version}});
  const ports={policy,catalog,store,identity:()=>owner,current:()=>active,now:()=>at,
    signal:account.signal,events,so:()=>dependency,position:()=>game.pState.pos,
    environment:()=>environment,owned:()=>1,partner:row=>partners.push(row),
    request(path,options){
      calls.push({path,options});
      if(transport)return transport(path,options,accepted);
      return Promise.resolve(path.endsWith('/begin')?accepted(options.body):{ok:true,data:{ids:[],models:[]}});
    }};
  return {game,ports,calls,partners,account,events,store,accepted,
    setOwner:value=>{owner=value;},setFlag:value=>{flag=value;},setCurrent:value=>{active=value;},
    setSo:value=>{dependency=value;},advance:ms=>{at+=ms;},metrics:()=>({reads,writes})};
}
function noListeners(f){
  assert.equal(getEventListeners(f.account.signal,'abort').length,0,'account abort listener removed');
  for(const event of ['pagehide','hp-game-teardown'])assert.equal(getEventListeners(f.events,event).length,0,event+' listener removed');
}
function noPublication(s,f){
  assert.equal(s.current(),false);assert.equal(s.status,'unavailable');assert.equal(s.result,null);
  assert.deepEqual(s.provisional,[]);assert.ok(f.partners.every(row=>row===null),'no stale partner published');
}

check('never-ready offline dispose drains begin, ready, reconcile and whenIdle',async()=>{
  const f=fixture({online:false,so:{ready:new Promise(()=>{}),refresh(){assert.fail('fresh refresh after abort');}}});
  const before=f.metrics(),s=startKiteFeats(f.game,f.ports);
  const begin=s.begin('square',item),reconcile=s.reconcile(),idle=s.whenIdle();
  try{
    const result=await drain({dispose:s.dispose(),begin,whenIdle:idle,ready:s.ready,reconcile},'never-ready offline');
    assert.equal(result.begin.ok,false);assert.equal(result.reconcile.ok,false);
    assert.deepEqual(f.metrics(),before,'no solo authority or persistence before So readiness');
    assert.equal(f.calls.length,0);noPublication(s,f);noListeners(f);
  }finally{void s.dispose();}
});

const cancellations={
  'abort before start':()=>{},
  'ports.signal abort':(f)=>f.account.abort(),
  pagehide:(f)=>f.events.dispatchEvent(new Event('pagehide')),
  'hp-game-teardown':(f)=>f.events.dispatchEvent(new Event('hp-game-teardown')),
  'identity update':(f,s)=>{f.setOwner('account-b');s.update(0,0,0);},
  'mode update':(f,s)=>{f.game.net.online=true;s.update(0,0,0);},
  'current revocation update':(f,s)=>{f.setCurrent(false);s.update(0,0,0);},
  'flag-off replacement':(f)=>{
    f.setFlag(false);
    const trap=new Proxy({},{get(){assert.fail('flag-off service read a port');}});
    assert.equal(startKiteFeats(f.game,trap).enabled,false);
  },
};
for(const [name,cancel]of Object.entries(cancellations))for(const settlement of ['resolve','reject']){
  check(`${name} drains offline dependency work before late ${settlement}`,async()=>{
    const wait=deferred();let refreshes=0;
    const f=fixture({online:false,so:{ready:wait.promise,refresh(){refreshes++;}}});
    if(name==='abort before start')f.account.abort();
    const before=f.metrics(),s=startKiteFeats(f.game,f.ports);
    const begin=s.begin('square',item),reconcile=s.reconcile(),idle=s.whenIdle();
    try{
      cancel(f,s);
      const result=await drain({ready:s.ready,begin,reconcile,whenIdle:idle,dispose:s.dispose()},name);
      assert.equal(result.begin.ok,false);assert.equal(result.reconcile.ok,false);noListeners(f);noPublication(s,f);
      if(settlement==='reject')wait.reject(Error('late So readiness failure'));else wait.resolve();
      await turn();
      assert.equal(refreshes,0);assert.equal(f.calls.length,0);assert.deepEqual(f.metrics(),before);
      assert.equal((await s.begin('square',item)).ok,false);
      assert.equal((await s.reconcile()).ok,false);noPublication(s,f);
    }finally{wait.resolve();await s.dispose();}
  });
}

for(const operation of ['end','reconcile'])for(const blocked of ['ready','refresh'])for(const settlement of ['resolve','reject']){
  check(`${operation} drains pending So.${blocked} after authority success and observes late ${settlement}`,async()=>{
    const wait=deferred(),entered=deferred();let refreshes=0;
    const so={get ready(){if(blocked==='ready'){entered.resolve();return wait.promise;}return Promise.resolve();},
      refresh(){refreshes++;entered.resolve();return wait.promise;}};
    const f=fixture({so}),s=startKiteFeats(f.game,f.ports);
    try{
      await s.ready;
      if(operation==='end')assert.equal((await s.begin('square',item)).ok,true);
      const work=operation==='end'?s.end('button'):s.reconcile();let done=false;
      work.then(()=>{done=true;});
      await drain({entered:entered.promise},operation+' reached So.'+blocked);
      const signal=f.calls[0].options.signal;
      assert.equal(done,false,'successful authority work still awaits its So dependency');
      const calls=f.calls.length,publications=f.partners.length;
      const result=await drain({dispose:s.dispose(),work,ready:s.ready,whenIdle:s.whenIdle()},operation+' So.'+blocked);
      assert.equal(result.work.ok,false);noListeners(f);
      assert.equal(getEventListeners(signal,'abort').length,0,'pending dependency abort listener removed');
      assert.equal(s.result,null);assert.deepEqual(s.provisional,[]);
      if(settlement==='reject')wait.reject(Error('late So dependency failure'));else wait.resolve();
      await turn();
      assert.equal(refreshes,blocked==='refresh'?1:0,'no refresh started after invalidation');
      assert.equal(f.calls.length,calls,'no new authority call after invalidation');
      assert.equal(f.partners.length,publications,'no new partner publication after invalidation');
      await drain({dispose:s.dispose(),whenIdle:s.whenIdle()},'repeated disposal');
    }finally{wait.resolve();await s.dispose();}
  });
}

check('offline readiness and begin wait for live So readiness until it settles',async()=>{
  const wait=deferred(),f=fixture({online:false,so:{ready:wait.promise}}),before=f.metrics();
  const s=startKiteFeats(f.game,f.ports),begin=s.begin('square',item);let done=false;
  begin.then(()=>{done=true;});
  try{
    await turn();assert.equal(done,false);assert.equal(s.status,'loading');
    assert.deepEqual(f.metrics(),before,'live dependency blocks solo authority until ready');
    wait.resolve();const result=await drain({ready:s.ready,begin},'normal offline readiness');
    assert.equal(result.begin.ok,true);assert.equal(s.status,'recording');
    f.advance(50);s.update(.05,0,1);assert.equal((await s.end('button')).ok,true);
    assert.equal((await s.reconcile()).ok,true);
  }finally{wait.resolve();await s.dispose();noListeners(f);}
});

for(const operation of ['end','reconcile']){
  check(`${operation} waits for live So readiness and refresh, then returns its authority result`,async()=>{
    const ready=deferred(),refresh=deferred(),readyEntered=deferred(),refreshEntered=deferred();
    const f=fixture({so:{get ready(){readyEntered.resolve();return ready.promise;},refresh(){refreshEntered.resolve();return refresh.promise;}}});
    const s=startKiteFeats(f.game,f.ports);let done=false;
    try{
      if(operation==='end')await s.begin('square',item);
      const work=operation==='end'?s.end('button'):s.reconcile();work.then(()=>{done=true;});
      await drain({entered:readyEntered.promise},'live So.ready');assert.equal(done,false);
      ready.resolve();await drain({entered:refreshEntered.promise},'live So.refresh');assert.equal(done,false);
      refresh.resolve();const result=await drain({work,whenIdle:s.whenIdle()},'live So completion');
      assert.equal(result.work.ok,true);assert.equal(s.current(),true);
      assert.equal(getEventListeners(f.calls[0].options.signal,'abort').length,0,'fulfilled dependencies release their listeners');
    }finally{ready.resolve();refresh.resolve();await s.dispose();noListeners(f);}
  });
}

for(const operation of ['end','reconcile'])for(const blocked of ['ready','refresh']){
  check(`${operation} handles abort inside So.${blocked} before its wait is registered`,async()=>{
    const wait=deferred();let refreshes=0;
    const f=fixture();
    f.setSo({get ready(){if(blocked==='ready'){f.account.abort();return wait.promise;}return undefined;},
      refresh(){refreshes++;f.account.abort();return wait.promise;}});
    const s=startKiteFeats(f.game,f.ports);
    try{
      if(operation==='end')assert.equal((await s.begin('square',item)).ok,true);
      const work=operation==='end'?s.end('button'):s.reconcile();
      const result=await drain({work,dispose:s.whenIdle()},'already-aborted '+blocked);
      assert.equal(result.work.ok,false);noListeners(f);
      assert.equal(getEventListeners(f.calls[0].options.signal,'abort').length,0);
      wait.reject(Error('already-aborted dependency rejection'));await turn();
      assert.equal(refreshes,blocked==='refresh'?1:0);
    }finally{wait.resolve();await s.dispose();}
  });
}

for(const form of ['missing service','missing promises','resolved','rejected']){
  check(`${form} So dependencies settle without retained abort listeners`,async()=>{
    let refreshes=0;
    const dependency=()=>form==='rejected'?Promise.reject(Error('So unavailable')):form==='resolved'?Promise.resolve():undefined;
    const so=form==='missing service'?undefined:{get ready(){return dependency();},refresh(){refreshes++;return dependency();}};
    const f=fixture({so}),s=startKiteFeats(f.game,f.ports);
    try{
      assert.equal((await s.begin('square',item)).ok,true);
      f.advance(50);s.update(.05,0,1);assert.equal(s.sampleCount,1);
      const result=await drain({end:s.end('button')},form);
      assert.equal(result.end.ok,true);assert.equal(s.status,'saved');
      assert.equal((await s.reconcile()).ok,true);await s.whenIdle();await turn();
      assert.equal(refreshes,form==='missing service'?0:2);
      assert.equal(getEventListeners(f.calls[0].options.signal,'abort').length,0,'settled dependency listeners removed');
    }finally{await s.dispose();noListeners(f);}
  });
  check(`${form} So readiness permits normal real solo begin, record, end and reconcile`,async()=>{
    const so=form==='missing service'?undefined:{get ready(){return form==='rejected'?Promise.reject(Error('So unavailable')):form==='resolved'?Promise.resolve():undefined;}};
    const f=fixture({online:false,so}),s=startKiteFeats(f.game,f.ports);
    try{
      await drain({ready:s.ready},'solo '+form);assert.equal(s.status,'ready');
      assert.equal((await s.begin('square',item)).ok,true);f.advance(50);s.update(.05,0,1);
      assert.equal(s.sampleCount,1);assert.equal((await s.end('button')).ok,true);
      assert.equal((await s.reconcile()).ok,true);await s.whenIdle();
      assert.equal(f.calls.length,0);assert.ok(f.metrics().writes>0,'real solo authority persisted its receipt');
    }finally{await s.dispose();noListeners(f);}
  });
}

for(const stop of ['stop','dispose'])for(const access of ['same','identity changed','mode changed'])for(const outcome of ['accepted','failed','rejected']){
  check(`deferred ${outcome} begin after ${stop}, ${access}, retains authority completion and receipt ownership`,async()=>{
    const reply=deferred(),entered=deferred(),receipt=deferred(),receiptEntered=deferred();
    const f=fixture({transport(path){if(path.endsWith('/begin')){entered.resolve();return reply.promise;}receiptEntered.resolve();return receipt.promise;}});
    const s=startKiteFeats(f.game,f.ports),begin=s.begin('square',item);
    let beginDone=false,idleDone=false,disposeDone=false;
    begin.then(()=>{beginDone=true;});
    try{
      await drain({entered:entered.promise},'authority begin entered');
      const original=f.calls[0].options;
      assert.equal(original.expectedIdentity,'account-a');assert.equal(original.signal.aborted,false);
      if(stop==='stop')await s.end('abort');
      let disposal=stop==='dispose'?s.dispose():null;
      if(access==='identity changed'){f.setOwner('account-b');s.update(0,0,0);}
      if(access==='mode changed'){f.game.net.online=false;s.update(0,0,0);}
      if(stop==='dispose'||access!=='same'){
        disposal=s.dispose();disposal.then(()=>{disposeDone=true;});
        assert.equal(original.signal.aborted,true);
      }
      const idle=s.whenIdle();idle.then(()=>{idleDone=true;});
      await turn();
      assert.equal(beginDone,false,'begin still awaits its real authority reply');
      assert.equal(idleDone,false,'whenIdle still tracks authority work');
      if(disposal)assert.equal(disposeDone,false,'dispose still tracks authority work');
      const accepted=f.accepted(original.body);
      if(outcome==='rejected')reply.reject(Error('deferred begin transport failure'));
      else reply.resolve(outcome==='accepted'?accepted:{ok:false,status:503,error:'unavailable'});
      const expected=outcome==='accepted'&&access==='same'?1:0;
      if(expected){
        await drain({receipt:receiptEntered.promise},'late abort receipt entered');
        const ends=f.calls.filter(c=>c.path.endsWith('/end'));
        assert.equal(ends.length,1);assert.deepEqual(ends[0].options.body,
          {flightId:accepted.data.flightId,packed:'',sampleCount:0,reason:'abort'});
        assert.equal(ends[0].options.expectedIdentity,'account-a');
        assert.equal(ends[0].options.signal.aborted,false,'cleanup has a live transport signal');
        await turn();assert.equal(beginDone,false,'begin awaits the abort receipt result');
        assert.equal(idleDone,false,'whenIdle awaits the abort receipt result');
        disposal=s.dispose();const repeated=s.dispose();
        receipt.reject(Error('deferred abort receipt transport failure'));
        await drain({repeated},'repeated receipt disposal');
      }
      const result=await drain({begin,idle,...(disposal?{dispose:disposal}:{})},'authority completed');
      assert.equal(result.begin.ok,false);
      assert.equal(f.calls.filter(c=>c.path.endsWith('/end')).length,expected,'late accepted receipt closes exactly once only for the same account and mode');
      assert.equal(f.calls.filter(c=>c.path.endsWith('/begin')).length,1);
      assert.equal(f.partners.length,0);assert.equal(s.result,null);
      await s.dispose();await s.dispose();noListeners(f);
      assert.equal(f.calls.filter(c=>c.path.endsWith('/end')).length,expected);
    }finally{reply.resolve({ok:false});receipt.resolve({ok:false});await s.dispose();}
  });
}

for(const operation of ['end','reconcile']){
  check(`${operation} authority remains awaited after dispose before any So access`,async()=>{
    const reply=deferred(),entered=deferred();let soReads=0;
    const f=fixture({so:{get ready(){soReads++;return new Promise(()=>{});}},transport(path,options,accepted){
      if(path.endsWith('/begin'))return Promise.resolve(accepted(options.body));
      entered.resolve();return reply.promise;
    }}),s=startKiteFeats(f.game,f.ports);
    let workDone=false,disposeDone=false;
    try{
      if(operation==='end')await s.begin('square',item);
      const work=operation==='end'?s.end('button'):s.reconcile();work.then(()=>{workDone=true;});
      await drain({entered:entered.promise},operation+' authority entered');
      const disposal=s.dispose();disposal.then(()=>{disposeDone=true;});await turn();
      assert.equal(workDone,false,'authority result is not raced against abort');
      assert.equal(disposeDone,false,'dispose retains outstanding authority work');assert.equal(soReads,0);
      reply.resolve({ok:true,data:{models:[]}});
      const result=await drain({work,dispose:disposal,whenIdle:s.whenIdle()},operation+' authority settled');
      assert.equal(result.work.ok,false);assert.equal(soReads,0,'no So access after invalidated authority reply');noListeners(f);
    }finally{reply.resolve({ok:false});await s.dispose();}
  });
}

for(const settlement of ['resolve','reject']){
  check(`account replacement drains A without reviving it on late ${settlement}; same-owner reuse remains active`,async()=>{
    const wait=deferred(),old=fixture({online:false,so:{ready:wait.promise}});
    const a=startKiteFeats(old.game,old.ports),begin=a.begin('square',item),reconcile=a.reconcile();
    let b;
    try{
      assert.equal(startKiteFeats(old.game,old.ports),a,'same-owner current service is reused while loading');
      old.setOwner('account-b');old.setSo(undefined);
      b=startKiteFeats(old.game,old.ports);
      assert.notEqual(b,a);assert.equal(b.owner,'account-b');
      const result=await drain({oldDispose:a.dispose(),oldBegin:begin,oldReconcile:reconcile,oldReady:a.ready,oldIdle:a.whenIdle(),newReady:b.ready},'account replacement');
      assert.equal(result.oldBegin.ok,false);assert.equal(result.oldReconcile.ok,false);
      assert.equal((await b.begin('square',item)).ok,true);assert.equal(startKiteFeats(old.game,old.ports),b);
      const before=old.metrics(),partners=old.partners.length;
      if(settlement==='reject')wait.reject(Error('old account So rejection'));else wait.resolve();
      await turn();
      assert.deepEqual(old.metrics(),before,'A cannot create its solo backend after replacement');
      assert.equal(old.partners.length,partners);assert.equal(a.current(),false);assert.equal(a.result,null);
      assert.equal(b.current(),true);assert.equal(b.status,'recording');
      assert.equal(old.store.get('hp3d.v2.kf1.kite.v1').accounts['account-a'],undefined);
      assert.equal(getEventListeners(old.account.signal,'abort').length,1,'only B retains the account listener');
    }finally{wait.resolve();await a.dispose();await b?.dispose();noListeners(old);}
  });
}

check('recording identity invalidation clears partner and listeners without an A receipt through B',async()=>{
  const f=fixture(),s=startKiteFeats(f.game,f.ports);
  try{
    assert.equal((await s.begin('square',item)).ok,true);assert.ok(f.partners[0]);
    f.setOwner('account-b');s.update(0,0,0);
    await drain({dispose:s.dispose(),whenIdle:s.whenIdle()},'recording identity update');
    assert.equal(f.partners.at(-1),null);assert.equal(f.calls.length,1,'no receipt is sent under a different identity');
    assert.equal(s.result,null);assert.deepEqual(s.provisional,[]);noListeners(f);
  }finally{await s.dispose();}
});
