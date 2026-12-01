import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {spawnSync} from 'node:child_process';
import {createSession} from '../../js/net/session.js';
import {createI1ClientPorts} from '../../js/v2/integration/ports.js';
import {prepareShop4} from '../../js/phone/shop4.js';

const cfg={http:'https://nx34a.test',origin:'https://nx34a.test',v2:true};
const STORE='hp3d.mp.v1',MARKER='hp3d.delRequested';
const account={id:'nx34a-resident',displayName:'Resident'};
const disposed={ok:false,error:'disposed'};
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
let rotationSerial=0; // SESS1: the server rotates every time; a fixed token is a malformed success.
const issued=(id=account.id)=>({accessToken:'fabricated-access',accessExpiresIn:900,refreshToken:'fabricated-rotation-'+ ++rotationSerial,account:{...account,id}});
const response=(body=issued(),status=200)=>({ok:status>=200&&status<300,status,headers:new Headers(),json:async()=>body});
const tick=()=>delay(0);
async function bounded(p){
  const timeout=deferred(),timer=setTimeout(()=>timeout.reject(Error('owned wait did not settle')),120);
  try{return await Promise.race([p,timeout.promise]);}finally{clearTimeout(timer);}
}
function harness(t,{locks}={}){
  const names=['window','localStorage','fetch','navigator','setTimeout','clearTimeout'];
  const previous=new Map(names.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const realSet=globalThis.setTimeout,realClear=globalThis.clearTimeout;
  class Window extends EventTarget{
    listeners=new Set();
    addEventListener(type,fn,opts){if(type==='storage')this.listeners.add(fn);super.addEventListener(type,fn,opts);}
    removeEventListener(type,fn,opts){if(type==='storage')this.listeners.delete(fn);super.removeEventListener(type,fn,opts);}
  }
  const window=new Window(),mem=new Map(),calls=[],timers=new Set(),sessions=[];
  let reads=0,writes=0,blocked=false,handler=async()=>response();
  const storage={getItem(k){reads++;if(blocked)throw Error('blocked');return mem.get(k)??null;},
    setItem(k,v){writes++;if(blocked)throw Error('blocked');mem.set(k,String(v));},
    removeItem(k){writes++;if(blocked)throw Error('blocked');mem.delete(k);}};
  const set=(k,value)=>Object.defineProperty(globalThis,k,{configurable:true,writable:true,value});
  set('window',window);set('localStorage',storage);set('navigator',{locks});
  set('fetch',async(url,init={})=>{calls.push({url:String(url),signal:init.signal});return handler(String(url),init);});
  set('setTimeout',(fn,ms,...args)=>{let timer;timer=realSet(()=>{timers.delete(timer);fn(...args);},ms);timers.add(timer);return timer;});
  set('clearTimeout',timer=>{timers.delete(timer);return realClear(timer);});
  mem.set(STORE,JSON.stringify({[cfg.origin]:{refreshToken:'fabricated-initial',account}}));
  mem.set(MARKER,JSON.stringify({accountId:account.id,at:1234}));
  mem.set('hp3d.device','fabricated-device');
  t.after(()=>{for(const s of sessions)s.dispose?.();for(const tm of timers)realClear(tm);
    for(const [k,d]of previous){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}});
  return {window,mem,calls,timers,storage,get reads(){return reads;},get writes(){return writes;},
    block(value=true){blocked=value;},fetch(fn){handler=fn;},session(c=cfg){const s=createSession(c);sessions.push(s);return s;},
    bytes:()=>JSON.stringify([...mem]),event(){const e=new Event('storage');Object.defineProperty(e,'key',{value:STORE});window.dispatchEvent(e);}};
}

// Contract proof table: keep each supplied expression verbatim, including the
// report's append-ready documentation and final status markers.
const contracts=[
  ['REQUIRES','js/net/session.js',/export function createSession\(/],
  ['REQUIRES','js/v2/integration/ports.js',/export function createI1ClientPorts\(/],
  ['REQUIRES','js/phone/shop4.js',/export async function prepareShop4\(/],
  ['REQUIRES','js/v2/shop_geometry.js',/export\s+(?:function|const)\s+acquireShopGeometry\b/],
  ['Provides','js/net/session.js',/export const SESSION_LIFECYCLE_VERSION\s*=\s*1\b/],
  ['Provides','js/net/session.js',/export function createSession\(/],
  ['Provides','js/net/session.js',/\bdispose\s*\(/],
  ['Provides','js/v2/integration/ports.js',/export function createI1ClientPorts\(/],
  ['documentation','docs/NX34a_REPORT.md',/## NX34a \(2026-11-10\)/],
  ['documentation','docs/NX34a_REPORT.md',/STATUS: (?:GO|NO-GO: .+)/],
];
for(const [kind,file,regex]of contracts)test(`NX34a ${kind}: ${file} :: ${regex.source}`,async()=>{
  assert.ok(regex.test(await fs.readFile(new URL('../../'+file,import.meta.url),'utf8')),`${kind} expression must match ${file}`);
});

const commands={
  registration:[],identityOptions:[],exchangeIdentity:['fabricated-identity',{},true],
  guest:['Resident','','18+'],setAgeBand:['18+'],setAgeGroup:['18+'],requestDeletion:[],recover:['fabricated-recovery'],
  authOptions:[],googleLink:['fabricated-identity'],googleLogin:['fabricated-identity'],googleUnlink:[],
  rotateRecovery:[],importBadges:[{}],badges:[],refresh:[],ensureAccess:[],accessToken:[],join:[1],
};
test('NX34a every public async method is inert after dispose, including blocked storage and forget',async t=>{
  const h=harness(t),s=h.session(),before=h.bytes();s.dispose();s.dispose();
  const reads=h.reads,writes=h.writes;h.block();h.event();
  const publicAsync=Object.keys(Object.getOwnPropertyDescriptors(s)).filter(k=>typeof Object.getOwnPropertyDescriptor(s,k).value==='function'&&!['dispose','forget'].includes(k));
  assert.deepEqual(publicAsync.sort(),Object.keys(commands).sort());
  for(const [method,args]of Object.entries(commands))assert.deepEqual(await bounded(s[method](...args)),method==='accessToken'?null:disposed,method);
  assert.deepEqual(await s.exchangeIdentity('fabricated-identity'),disposed);
  s.forget();assert.equal(s.hasAccount,false);assert.equal(s.hasAccess,false);assert.equal(s.account,null);assert.equal(s.displayName,'');
  assert.equal(h.reads,reads);assert.equal(h.writes,writes);assert.equal(h.calls.length,0);
  assert.equal(h.window.listeners.size,0);assert.equal(h.timers.size,0);assert.ok(h.bytes()===before,'dispose/forget must not change persisted bytes');
});

// Every public command is exercised at both owned HTTP boundaries. The ignored
// provider is deliberately still unresolved when the bounded result is checked.
for(const [method,args]of Object.entries(commands))for(const stage of ['fetch','json'])for(const ending of ['success','401','reject']){
  test(`NX34a pending ${method}/${stage}/${ending} settles before ignored provider and stays inert late`,async t=>{
    const h=harness(t),s=h.session(),sibling=h.session(),late=deferred(),started=deferred();
    await sibling.ensureAccess();
    if(!['refresh','ensureAccess','accessToken'].includes(method))await s.ensureAccess();
    const status=ending==='401'?401:200,body=ending==='401'?{error:'unauthorized'}:issued('nx34a-late-resident');
    h.fetch(()=>{
      if(stage==='fetch'){started.resolve();return late.promise;}
      return {...response(body,status),json(){started.resolve();return late.promise;}};
    });
    const pending=s[method](...args);await bounded(started.promise);
    const bytes=h.bytes(),writes=h.writes,calls=h.calls.length,signal=h.calls.at(-1).signal;
    s.dispose();s.dispose();s.forget();
    assert.equal(signal.aborted,true,'only the session-owned request signal is cancelled');
    assert.equal(h.timers.size,0,'all owned deadlines are cleared synchronously');
    assert.deepEqual(await bounded(pending),method==='accessToken'?null:disposed);
    assert.ok(h.bytes()===bytes,'pending work cannot alter credentials or deletion marker');
    if(ending==='reject')late.reject(Error('late fabricated provider failure'));
    else late.resolve(stage==='fetch'?response(body,status):body);
    await tick();await tick();h.event();
    assert.ok(h.bytes()===bytes,'late result cannot alter persisted bytes');assert.equal(h.writes,writes);
    assert.equal(h.calls.length,calls,'late failures must not retry');
    assert.equal(s.hasAccount,false);assert.equal(s.account,null);assert.equal(s.hasAccess,false);
    assert.equal(sibling.account.id,account.id);assert.equal(sibling.hasAccess,true);
    assert.equal(h.window.listeners.size,1);sibling.dispose();assert.equal(h.window.listeners.size,0);
  });
}

test('NX34a queued Web Lock cancellation leaves a sibling lock intact and never runs late refresh',async t=>{
  const queue=[];
  const h=harness(t,{locks:{request(name,options,run){const gate=deferred();queue.push({name,signal:options.signal,run,gate});return gate.promise;}}});
  const a=h.session(),b=h.session(),pending=a.refresh(),token=a.accessToken(),other=b.refresh();
  assert.equal(queue.length,2);assert.equal(queue[0].name,'hp3d-refresh');
  const before=h.bytes();a.dispose();
  assert.deepEqual(await bounded(pending),disposed);assert.equal(await bounded(token),null);
  assert.equal(queue[0].signal.aborted,true);assert.equal(queue[1].signal.aborted,false);
  assert.equal(h.calls.length,0);assert.ok(h.bytes()===before);
  // A provider ignoring abort may still grant our lock or reject it later.
  try{queue[0].gate.resolve(await queue[0].run());}catch(error){queue[0].gate.reject(error);}
  await tick();assert.equal(h.calls.length,0);assert.ok(h.bytes()===before);
  queue[1].gate.resolve(await queue[1].run());assert.equal((await bounded(other)).ok,true);
  assert.equal(b.hasAccess,true);b.dispose();
});

test('NX34a late lock-provider rejection cannot trigger the unlocked refresh fallback',async t=>{
  const late=deferred(),h=harness(t,{locks:{request(){return late.promise;}}}),s=h.session();
  const pending=s.ensureAccess(),before=h.bytes();s.dispose();assert.deepEqual(await bounded(pending),disposed);
  late.reject(Error('late lock failure'));await tick();assert.equal(h.calls.length,0);assert.ok(h.bytes()===before);
});

test('NX34a retry delay is owned and cancelled without replaying a refresh',async t=>{
  const h=harness(t);h.fetch(async()=>response({error:'refresh_race'},409));
  const s=h.session(),p=s.refresh();await tick();assert.equal(h.calls.length,1);assert.equal(h.timers.size,1);
  const before=h.bytes();s.dispose();assert.equal(h.timers.size,0);assert.deepEqual(await bounded(p),disposed);
  await delay(820);assert.equal(h.calls.length,1);assert.ok(h.bytes()===before);
});

test('NX34a join cancellation removes the caller listener without aborting its controller',async t=>{
  const h=harness(t),s=h.session();await s.ensureAccess();
  const external=trackedAbort(),late=deferred(),started=deferred();h.fetch(()=>{started.resolve();return late.promise;});
  const p=s.join(1,{signal:external.signal});await started.promise;assert.equal(external.listeners.size,1);
  s.dispose();assert.equal(external.listeners.size,0);assert.equal(external.signal.aborted,false);
  assert.deepEqual(await bounded(p),disposed);late.reject(Error('late join failure'));await tick();
});

function trackedAbort(){
  const controller=new AbortController(),signal=controller.signal,listeners=new Set();
  const add=signal.addEventListener.bind(signal),remove=signal.removeEventListener.bind(signal);
  signal.addEventListener=(type,fn,opts)=>{if(type==='abort')listeners.add(fn);return add(type,fn,opts);};
  signal.removeEventListener=(type,fn,opts)=>{if(type==='abort')listeners.delete(fn);return remove(type,fn,opts);};
  return {controller,signal,listeners,abort:()=>controller.abort()};
}
function onlineGame(extra={}){
  let id=account.id;
  const net={online:true,cfg:{...cfg},economyAccountId:()=>id,...extra};
  return {game:{net,v2:{getV2Enabled:()=>true}},net,account(value){id=value;}};
}
const shopParams=signal=>({signal,tables:{}});

test('NX34a I1 owned sessions share normalized scope and release only at the last port',async t=>{
  const h=harness(t),{game}=onlineGame(),one=trackedAbort(),two=trackedAbort();
  const request=async()=>response({ok:true,wallet:4});
  const a=createI1ClientPorts(game,{signal:one.signal,fetch:request}),
    b=createI1ClientPorts(game,{signal:two.signal,config:{...cfg,http:'https://NX34A.test:443/'},fetch:request});
  assert.equal(h.window.listeners.size,1);assert.equal(one.listeners.size,1);assert.equal(two.listeners.size,1);
  assert.equal((await a.request({path:'/v1/shop4'})).ok,true);
  a.dispose();a.dispose();assert.equal(h.window.listeners.size,1);assert.equal(one.listeners.size,0);
  assert.equal(two.signal.aborted,false);assert.equal((await b.request({path:'/v1/shop4'})).ok,true);
  const bytes=h.bytes();two.abort();b.dispose();assert.equal(two.listeners.size,0);assert.equal(h.window.listeners.size,0);
  assert.ok(h.bytes()===bytes);assert.equal(h.timers.size,0);
});

test('NX34a I1 server trusted mid-session still gets an owned session',async t=>{
  const h=harness(t),{game,net}=onlineGame();
  net.cfg={...cfg,untrusted:true};
  const before=createI1ClientPorts(game);
  assert.equal(h.window.listeners.size,0,'still untrusted: no session');
  assert.equal((await before.request({path:'/v1/shop4'})).ok,false);before.dispose();
  h.mem.set('hp3d.serverTrust',JSON.stringify(['nx34a.test']));h.mem.set('hp3d.server','https://nx34a.test');
  const a=createI1ClientPorts(game,{fetch:async()=>response({ok:true})});
  assert.equal(h.window.listeners.size,1,'owned session created after trust');
  assert.equal((await a.request({path:'/v1/shop4'})).ok,true);a.dispose();assert.equal(h.window.listeners.size,0);
});

test('NX34a I1 borrowed option and host sessions remain caller-owned on dispose, abort and account change',async t=>{
  const h=harness(t),host=h.session(),{game,net,account:change}=onlineGame();
  const a=createI1ClientPorts(game,{session:host}),external=trackedAbort();net.session=host;
  const b=createI1ClientPorts(game,{signal:external.signal});assert.equal(h.window.listeners.size,1);
  a.dispose();external.abort();assert.equal(external.listeners.size,0);assert.equal(host.hasAccount,true);
  const c=createI1ClientPorts(game,{session:host});change('nx34a-replacement');assert.equal(c.current(),false);c.dispose();
  assert.equal(host.account.id,account.id);assert.equal(h.window.listeners.size,1);host.dispose();assert.equal(h.window.listeners.size,0);
});

test('NX34a I1 stale scope/account releases cannot delete a replacement cache entry',async t=>{
  const h=harness(t),{game,net,account:change}=onlineGame();
  const a=createI1ClientPorts(game);
  net.cfg={...cfg,http:'https://nx34a-other.test',origin:'https://nx34a-other.test'};
  h.mem.set(STORE,JSON.stringify({...JSON.parse(h.mem.get(STORE)),[net.cfg.origin]:{refreshToken:'fabricated-other',account}}));
  const b=createI1ClientPorts(game);assert.equal(h.window.listeners.size,1,'observed host scope replacement retires the old lease');
  assert.equal(a.current(),false);a.dispose();assert.equal(h.window.listeners.size,1);
  const c=createI1ClientPorts(game);assert.equal(h.window.listeners.size,1,'replacement survives stale release');
  change('nx34a-replacement');h.mem.set(STORE,JSON.stringify({[net.cfg.origin]:{refreshToken:'fabricated-account-change',account:{...account,id:'nx34a-replacement'}}}));
  const d=createI1ClientPorts(game);assert.equal(h.window.listeners.size,1,'observed account replacement retires both old leases');
  assert.equal(b.current(),false);c.dispose();b.dispose();assert.equal(h.window.listeners.size,1);
  const e=createI1ClientPorts(game);assert.equal(h.window.listeners.size,1);d.dispose();e.dispose();assert.equal(h.window.listeners.size,0);
});

test('NX34a I1 request failure and caller abort do not destroy sibling sessions',async t=>{
  const h=harness(t),{game}=onlineGame(),late=deferred(),started=deferred();
  const a=createI1ClientPorts(game,{fetch:async()=>{throw Error('fabricated network failure');}}),
    b=createI1ClientPorts(game,{fetch:async()=>response({ok:true})});
  assert.equal((await a.request({path:'/failed'})).error,'network');assert.equal(h.window.listeners.size,1);
  assert.equal((await b.request({path:'/ok'})).ok,true);
  a.dispose();assert.equal(h.window.listeners.size,1);
  const external=trackedAbort(),c=createI1ClientPorts(game,{fetch:()=>{started.resolve();return late.promise;}});
  const pending=c.request({path:'/late',signal:external.signal});await started.promise;external.abort();
  assert.equal((await bounded(pending)).error,'aborted');assert.equal(c.current(),true);
  c.dispose();b.dispose();late.reject(Error('late port failure'));await tick();assert.equal(h.window.listeners.size,0);
});

test('NX34a last I1 lease cancels a pending real session refresh without affecting persisted bytes',async t=>{
  const h=harness(t),{game}=onlineGame(),late=deferred(),started=deferred(),external=trackedAbort();
  h.fetch(()=>{started.resolve();return late.promise;});const a=createI1ClientPorts(game,{signal:external.signal}),b=createI1ClientPorts(game);
  const pa=a.request({path:'/v1/shop4'}),pb=b.request({path:'/v1/shop4'});await started.promise;
  const signal=h.calls.at(-1).signal,bytes=h.bytes();a.dispose();assert.equal(signal.aborted,false);
  b.dispose();assert.equal(signal.aborted,true);await bounded(Promise.all([pa,pb]));
  assert.equal(external.listeners.size,0);assert.equal(h.window.listeners.size,0);assert.equal(h.timers.size,0);
  late.resolve(response());await tick();assert.ok(h.bytes()===bytes);
});

test('NX34a Shop4 delegated net, explicit API and ready ports add zero owned sessions',async t=>{
  const h=harness(t),{game,net}=onlineGame();let delegated=0,borrowedDisposed=0;
  net.shop4=async()=>({data:{ok:true,wallet:++delegated}});
  const a=await prepareShop4({game},shopParams(new AbortController().signal));
  assert.equal((await a.state()).wallet,1);assert.equal((await a.command({kind:'state'})).wallet,2);a.dispose();a.dispose();
  const api={dispose(){borrowedDisposed++;}};assert.equal(await prepareShop4({game},{api}),api);
  const ready={content:{tables:{}},ports:{account:account.id,dispose(){borrowedDisposed++;},request:async()=>({ok:true,data:{ok:true,wallet:7}})},current:()=>true};
  const signal=trackedAbort(),b=await prepareShop4({game},{signal:signal.signal},ready);
  assert.equal((await b.state()).wallet,7);signal.abort();b.dispose();assert.equal(signal.listeners.size,0);
  assert.equal(h.calls.length,0);assert.equal(h.window.listeners.size,0);assert.equal(borrowedDisposed,0);
});

test('NX34a Shop4 fallback shares one lazy session and only last core handle aborts HTTP',async t=>{
  const h=harness(t),{game}=onlineGame(),one=trackedAbort(),two=trackedAbort();
  const a=await prepareShop4({game},shopParams(one.signal)),b=await prepareShop4({game},shopParams(two.signal));
  assert.equal(h.window.listeners.size,0,'initialization alone does not need auth');
  h.fetch(async url=>url.includes('/auth/')?response():response({ok:true,wallet:9}));
  assert.equal((await a.state()).wallet,9);assert.equal(h.window.listeners.size,1);
  a.dispose();a.dispose();assert.equal(one.listeners.size,0);assert.equal(h.window.listeners.size,1);
  assert.equal((await b.state()).wallet,9);
  const late=deferred(),started=deferred();h.fetch(()=>{started.resolve();return late.promise;});
  const p=b.state();await started.promise;const bytes=h.bytes(),signal=h.calls.at(-1).signal;
  two.abort();b.dispose();assert.equal(two.listeners.size,0);assert.equal(signal.aborted,true);
  await assert.rejects(bounded(p),/account_changed/);assert.equal(h.window.listeners.size,0);assert.equal(h.timers.size,0);
  late.reject(Error('late fallback failure'));await tick();assert.ok(h.bytes()===bytes);
});

test('NX34a Shop4 teardown while its real auth refresh is pending consumes late results',async t=>{
  const h=harness(t),{game}=onlineGame(),external=trackedAbort(),late=deferred(),started=deferred();
  const a=await prepareShop4({game},shopParams(external.signal));h.fetch(()=>{started.resolve();return late.promise;});
  const p=a.state();await started.promise;const bytes=h.bytes(),signal=h.calls.at(-1).signal;
  external.abort();await assert.rejects(bounded(p),/account_changed/);assert.equal(signal.aborted,true);
  assert.equal(h.window.listeners.size,0);assert.equal(h.timers.size,0);
  late.resolve(response());await tick();assert.ok(h.bytes()===bytes);
});

test('NX34a Shop4 pending initialization abort releases only the cancelled handle and eventual resources',async t=>{
  const h=harness(t),{game}=onlineGame(),one=trackedAbort(),two=trackedAbort(),late=deferred();
  h.fetch(()=>late.promise);
  const a=prepareShop4({game},{signal:one.signal}),b=prepareShop4({game},{signal:two.signal});
  one.abort();await assert.rejects(bounded(a),/account_changed/);assert.ok(h.calls.every(c=>!c.signal.aborted));
  two.abort();await assert.rejects(bounded(b),/account_changed/);assert.ok(h.calls.every(c=>c.signal.aborted));
  assert.equal(one.listeners.size,0);assert.equal(two.listeners.size,0);assert.equal(h.window.listeners.size,0);
  const bytes=h.bytes();late.resolve(response({}));await tick();assert.ok(h.bytes()===bytes);assert.equal(Object.hasOwn(game,'shop4'),false);
  const fresh=await prepareShop4({game},shopParams(new AbortController().signal));fresh.dispose();assert.equal(h.window.listeners.size,0);
});

test('NX34a Shop4 account/config replacement and stale double dispose preserve the new core',async t=>{
  const h=harness(t),{game,net,account:change}=onlineGame();
  h.fetch(async url=>url.includes('/auth/')?response():response({ok:true,wallet:3}));
  const a=await prepareShop4({game},shopParams(new AbortController().signal));await a.state();
  net.cfg={...cfg,http:'https://nx34a-other.test'};
  const b=await prepareShop4({game},shopParams(new AbortController().signal));await b.state();assert.equal(h.window.listeners.size,1);
  assert.equal(a.current(),false);a.dispose();assert.equal(h.window.listeners.size,1);assert.equal((await b.state()).wallet,3);
  change('nx34a-replacement');h.mem.set(STORE,JSON.stringify({[cfg.origin]:{refreshToken:'fabricated-replacement',account:{...account,id:'nx34a-replacement'}}}));
  h.fetch(async url=>url.includes('/auth/')?response(issued('nx34a-replacement')):response({ok:true,wallet:5}));
  const c=await prepareShop4({game},shopParams(new AbortController().signal));await c.state();
  b.dispose();b.dispose();assert.equal(h.window.listeners.size,1);assert.equal((await c.state()).wallet,5);
  const d=await prepareShop4({game},shopParams(new AbortController().signal));assert.equal(h.window.listeners.size,1);
  c.dispose();assert.equal((await d.state()).wallet,5);d.dispose();assert.equal(h.window.listeners.size,0);
});

test('NX34a repeated independent session/port/Shop4 destruction has an exact zero resource census',async t=>{
  const h=harness(t),{game,net}=onlineGame();net.shop4=async()=>({ok:true});
  const bytes=h.bytes();
  for(let i=0;i<25;i++){
    const s=h.session(),external=trackedAbort(),p=createI1ClientPorts(game,{signal:external.signal});
    const shop=await prepareShop4({game},shopParams(external.signal));await shop.state();
    external.abort();p.dispose();s.dispose();shop.dispose();
    assert.equal(external.listeners.size,0);assert.equal(h.window.listeners.size,0);assert.equal(h.timers.size,0);
  }
  assert.ok(h.bytes()===bytes);assert.equal(h.calls.length,0);
});

test('NX34a SESS1 cancelled shared rotation blocks replay and preserves a later recovered session',async t=>{
  const h=harness(t),one=deferred(),two=deferred();let calls=0;
  h.fetch(()=>++calls===1?one.promise:two.promise);
  const a=h.session(),b=h.session(),pa=a.refresh(),pb=b.refresh();await tick();assert.equal(h.calls.length,1);
  a.dispose();assert.equal(h.calls[0].signal.aborted,true);
  assert.deepEqual(await bounded(pa),disposed);assert.equal((await bounded(pb)).error,'refresh_uncertain');
  h.mem.set(STORE,JSON.stringify({[cfg.origin]:{refreshToken:'fabricated-recovered',account}}));
  const recovered=b.refresh();await tick();assert.equal(h.calls.length,2);assert.equal(h.calls[1].signal.aborted,false);
  two.resolve(response());assert.equal((await recovered).ok,true);
  const before=h.bytes();one.resolve(response(issued('nx34a-obsolete')));await tick();
  assert.ok(h.bytes()===before);assert.equal(b.hasAccess,true);assert.equal(b.account.id,account.id);
  assert.equal(h.timers.size,0);b.dispose();
});

test('NX34a equal HTTP endpoints with different exact session-storage scopes never share a session',t=>{
  const h=harness(t),{game}=onlineGame(),different={...cfg,origin:'nx34a-other-storage-scope'};
  const a=createI1ClientPorts(game,{config:cfg}),b=createI1ClientPorts(game,{config:different});
  assert.equal(h.window.listeners.size,2);a.dispose();
  const c=createI1ClientPorts(game,{config:{...different}});assert.equal(h.window.listeners.size,1);
  b.dispose();assert.equal(h.window.listeners.size,1);c.dispose();assert.equal(h.window.listeners.size,0);
});

test('NX34a pre-aborted I1 and Shop4 plus existing OFF boot/phone guards allocate nothing',async t=>{
  const h=harness(t),{game}=onlineGame(),controller=new AbortController();controller.abort();
  const p=createI1ClientPorts(game,{signal:controller.signal});p.dispose();
  await assert.rejects(prepareShop4({game},shopParams(controller.signal)),/unavailable/);
  const {startI1Client}=await import('../../js/v2/integration/boot.js');
  game.v2={getV2Enabled:()=>false,search:'?v2=0'};
  assert.equal((await startI1Client(game)).enabled,false);
  await assert.rejects(prepareShop4({game},{tables:{}}),/unavailable/);
  assert.equal(h.window.listeners.size,0);assert.equal(h.calls.length,0);assert.equal(h.timers.size,0);
});

test('NX34a ready Shop4 solo borrows its registry adapter and NX27 geometry provider',async t=>{
  const h=harness(t),{acquireShopGeometry}=await import('../../js/v2/shop_geometry.js');let borrowedDisposed=0;
  const adapter={state:()=>({ok:true,wallet:6}),command:()=>({ok:true}),dispose(){borrowedDisposed++;}};
  const provider={sidewalk:()=>true,frontDoors:()=>[],hotspots:()=>[],dispose(){borrowedDisposed++;}};
  const game={net:null,v2:{getV2Enabled:()=>true,solo:()=>adapter},shop4Geometry:provider};
  const host=acquireShopGeometry(game,{enabled:true}),one=trackedAbort(),two=trackedAbort(),ready={content:{tables:{}},current:()=>true};
  const a=await prepareShop4({game},{signal:one.signal},ready),b=await prepareShop4({game},{signal:two.signal},ready);
  assert.equal(a.adapter,adapter);assert.equal(a.state().wallet,6);a.dispose();two.abort();b.dispose();
  assert.equal(game.shop4Geometry,provider);assert.equal(host.ports.inUse(),true);host.release();
  assert.equal(borrowedDisposed,0);assert.equal(game.shop4Geometry,provider);assert.equal(h.calls.length,0);assert.equal(h.window.listeners.size,0);
});

for(const scenario of ['identity-import','identity-client','identity-getSession','identity-getSession-reject','identity-recovery',
  'shop-import','solo-import','shop-json','shop-table-json','shop-context']){
  test(`NX34a isolated ignored-provider composition: ${scenario}`,()=>{
    const result=spawnSync(process.execPath,['--import','./tests/net/register.mjs','tests/net/fixtures/nx34a/pending_provider.mjs',scenario],
      {cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:15000});
    assert.equal(result.status,0,result.stderr||result.error?.message||`fixture ${scenario} failed`);
    assert.match(result.stdout,/NX34A_PROVIDER_PASS/);
  });
}

test('NX34a real ready I1/Shop4 composition borrows ports and their owned session lease',async t=>{
  const h=harness(t),{game}=onlineGame();
  const ports=createI1ClientPorts(game,{fetch:async()=>response({ok:true,wallet:11})});
  const ready={content:{tables:{}},ports,current:ports.current,signal:ports.signal};
  const shop=await prepareShop4({game},{signal:new AbortController().signal},ready);
  assert.equal(h.window.listeners.size,1);assert.equal((await shop.state()).wallet,11);
  const before=h.bytes();shop.dispose();shop.dispose();assert.equal(ports.current(),true);
  assert.equal(h.window.listeners.size,1);assert.equal((await ports.request({path:'/v1/shop4'})).ok,true);
  assert.ok(h.bytes()===before);ports.dispose();assert.equal(h.window.listeners.size,0);
});

test('NX34a account replacement during old Shop4/I1 auth waits aborts obsolete sessions before late success',async t=>{
  const h=harness(t),{game,account:change}=onlineGame(),late=deferred(),started=deferred();
  h.fetch(()=>{started.resolve();return late.promise;});
  const port=createI1ClientPorts(game),shop=await prepareShop4({game},shopParams(new AbortController().signal));
  const oldPort=port.request({path:'/old'}),oldShop=shop.state();await started.promise;await tick();
  change('nx34a-replacement');h.mem.set(STORE,JSON.stringify({[cfg.origin]:{refreshToken:'fabricated-replacement',account:{...account,id:'nx34a-replacement'}}}));
  const nextPort=createI1ClientPorts(game),nextShop=await prepareShop4({game},shopParams(new AbortController().signal));
  const before=h.bytes();await bounded(oldPort);await assert.rejects(bounded(oldShop),/account_changed/);
  assert.equal(shop.current(),false);assert.equal(h.window.listeners.size,1,'only the replacement I1 lease remains; Shop4 stays lazy');
  late.resolve(response());await tick();assert.ok(h.bytes()===before);
  port.dispose();shop.dispose();nextPort.dispose();nextShop.dispose();assert.equal(h.window.listeners.size,0);
});

test('NX34a pending old Shop4 initialization cannot commit or release a newer account core',async t=>{
  const h=harness(t),{game,net,account:change}=onlineGame(),late=deferred();
  h.fetch(()=>late.promise);const old=prepareShop4({game},{signal:new AbortController().signal});
  change('nx34a-replacement');net.shop4=async()=>({ok:true,wallet:13});
  const next=await prepareShop4({game},shopParams(new AbortController().signal));
  await assert.rejects(bounded(old),/account_changed/);late.resolve(response({}));await tick();
  assert.equal((await next.state()).wallet,13);assert.equal(Object.hasOwn(game,'shop4'),false);
  assert.equal(h.window.listeners.size,0);next.dispose();
});

test('NX34a repeated fallback requests destroy every real owned session and HTTP deadline',async t=>{
  const h=harness(t),{game}=onlineGame();h.fetch(async url=>url.includes('/auth/')?response():response({ok:true}));
  for(let i=0;i<10;i++){
    const a=await prepareShop4({game},shopParams(new AbortController().signal));
    assert.equal((await a.state()).ok,true);assert.equal(h.window.listeners.size,1);
    a.dispose();a.dispose();assert.equal(h.window.listeners.size,0);assert.equal(h.timers.size,0);
  }
  assert.equal(h.calls.filter(c=>c.url.includes('/auth/')).length,10);
});

test('NX34a interleaved I1 scopes each retain one session shared by all matching live ports',t=>{
  const h=harness(t),{game}=onlineGame(),other={http:'https://nx34a-other.test',origin:'nx34a-other-scope'};
  h.mem.set(STORE,JSON.stringify({...JSON.parse(h.mem.get(STORE)),[other.origin]:{refreshToken:'fabricated-other-scope',account}}));
  const a=createI1ClientPorts(game,{config:cfg}),b=createI1ClientPorts(game,{config:other}),c=createI1ClientPorts(game,{config:{...cfg}});
  assert.equal(h.window.listeners.size,2,'returning to the first live scope must reuse its existing session');
  a.dispose();assert.equal(h.window.listeners.size,2);b.dispose();assert.equal(h.window.listeners.size,1);
  const d=createI1ClientPorts(game,{config:{...cfg}});c.dispose();assert.equal(h.window.listeners.size,1);
  a.dispose();b.dispose();c.dispose();assert.equal(d.current(),true);d.dispose();assert.equal(h.window.listeners.size,0);
});

for(const readyPath of [false,true])test(`NX34a disposing one Shop4 handle aborts only its own ${readyPath?'borrowed ready-port':'legacy HTTP'} request`,async t=>{
  const h=harness(t),{game}=onlineGame(),late=deferred(),started=deferred();let port,requestSignal;
  const http=(_url,init)=>{requestSignal=init.signal;started.resolve();return late.promise;};
  if(readyPath)port=createI1ClientPorts(game,{fetch:http});
  else h.fetch(async(url,init)=>url.includes('/auth/')?response():http(url,init));
  const ready=port?{content:{tables:{}},ports:port,current:port.current,signal:port.signal}:undefined;
  const a=await prepareShop4({game},shopParams(new AbortController().signal),ready),
    b=await prepareShop4({game},shopParams(new AbortController().signal),ready);
  const pending=a.state();await started.promise;
  const signal=requestSignal;
  a.dispose();await assert.rejects(bounded(pending),/account_changed/);await tick();
  assert.equal(signal.aborted,true);
  if(port){assert.equal(port.pending(),0);assert.equal(port.current(),true);assert.equal(port.signal.aborted,false);}
  assert.equal(b.current(),true);assert.equal(h.window.listeners.size,1);assert.equal(h.timers.size,0);
  late.reject(Error('late first-handle request failure'));await tick();b.dispose();
  if(port){assert.equal(h.window.listeners.size,1);port.dispose();}
  assert.equal(h.window.listeners.size,0);
});

test('NX34a real session removes only its owned storage listener',t=>{
  const h=harness(t),a=h.session(),b=h.session(),other=()=>{};
  h.window.addEventListener('storage',other);
  assert.equal(h.window.listeners.size,3);
  a.dispose?.();a.dispose?.();
  assert.equal(h.window.listeners.size,2,'logical teardown must remove the actual session listener');
  assert.equal(b.hasAccount,true);assert.ok(h.window.listeners.has(other));
  b.dispose();assert.equal(h.window.listeners.size,1);
});

test('NX34a refresh success after logical teardown cannot save or publish',async t=>{
  const h=harness(t),late=deferred(),started=deferred();
  h.fetch(()=>{started.resolve();return late.promise;});
  const a=h.session(),b=h.session(),pending=a.refresh();await started.promise;
  const before=h.bytes();a.dispose?.();late.resolve(response());
  await pending;await tick();
  assert.ok(h.bytes()===before,'late refresh must leave persisted credentials and deletion marker byte-identical');
  assert.equal(a.hasAccess,false);assert.equal(a.account,null);assert.equal(b.account.id,account.id);
});
