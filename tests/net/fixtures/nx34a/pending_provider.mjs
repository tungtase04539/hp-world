// Isolated processes keep the real shared identity SDK/cache private to a case.
// No provider performs network I/O; all account/token inputs are fabricated.
import assert from 'node:assert/strict';
import {gateImport} from './import_gate.mjs';
import {setTimeout as delay} from 'node:timers/promises';
import {prepareShop4} from '../../../../js/phone/shop4.js';

const scenario=process.argv[2],identity=scenario.startsWith('identity');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const started=deferred(),late=deferred(),memory=new Map(),calls=[],listeners=new Set();
const cfg={http:'https://nx34a.test',origin:'https://nx34a.test',v2:true},account={id:'nx34a-provider',displayName:'Resident'};
memory.set('hp3d.mp.v1',JSON.stringify({[cfg.origin]:{refreshToken:'fabricated-provider-refresh',account}}));
memory.set('hp3d.delRequested',JSON.stringify({accountId:account.id,at:1234}));
memory.set('hp3d.device','fabricated-device');
const bytes=()=>JSON.stringify([...memory]);
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k)}});
const window=new EventTarget(),add=window.addEventListener.bind(window),remove=window.removeEventListener.bind(window);
window.addEventListener=(type,fn,options)=>{if(type==='storage')listeners.add(fn);return add(type,fn,options);};
window.removeEventListener=(type,fn,options)=>{if(type==='storage')listeners.delete(fn);return remove(type,fn,options);};
globalThis.window=window;
const body={accessToken:'fabricated-provider-access',accessExpiresIn:900,refreshToken:'fabricated-provider-next',account};
const response=(value=body,status=200)=>({ok:status<400,status,headers:new Headers(),json:async()=>value});
async function bounded(p){
  let timer;const limit=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('owned wait stalled')),250);});
  try{return await Promise.race([p,limit]);}finally{clearTimeout(timer);}
}
let gate;
if(['identity-import','shop-import','solo-import'].includes(scenario)){
  const file=scenario==='identity-import'?'js/net/supabase.js':scenario==='shop-import'?'js/net/session.js':'js/v2/shop_geometry.js';
  gate=gateImport(new URL('../../../../'+file,import.meta.url).href);
  gate.started.then(started.resolve);
}
let getSessions=0,signouts=0,script,sharedValue='shared identity unchanged';
const sharedClient={auth:{getSession(){getSessions++;
  if(scenario.startsWith('identity-getSession')){started.resolve();return late.promise;}
  return Promise.resolve({data:{session:{user:{id:account.id},access_token:'fabricated-provider-identity'}}});
},signOut(){signouts++;},logout(){signouts++;}},get sharedValue(){return sharedValue;}};
if(identity){
  memory.set('phocang.identity.v1','fabricated-identity-marker');
  window.supabase={createClient:()=>sharedClient};
  globalThis.document={createElement:()=>({remove(){}}),head:{append(value){script=value;
    if(scenario==='identity-client')started.resolve();else queueMicrotask(()=>value.onload());
  }}};
}
globalThis.fetch=async(url,init={})=>{
  const path=String(url);calls.push({path,signal:init.signal});
  if(path.endsWith('/supabase/options'))return response({enabled:true,url:'https://jenbqabgxlnefxaoxeoc.supabase.co',anonKey:'fabricated-public-option'});
  if(scenario==='identity-recovery'){
    if(path.endsWith('/auth/refresh'))return response({error:'refresh_race'},409);
    if(path.endsWith('/supabase/session')){started.resolve();return late.promise;}
  }
  if(scenario==='shop-json'&&!path.includes('/auth/'))return {...response({ok:true}),json(){started.resolve();return late.promise;}};
  if(scenario==='shop-table-json')return {...response({}),json(){started.resolve();return late.promise;}};
  return response();
};
if(identity){
  const {createSession}=await import('../../../../js/net/session.js');
  const s=createSession(cfg),sibling=createSession(cfg),pending=s.refresh(),access=s.accessToken();
  await started.promise;const before=bytes(),count=calls.length;s.dispose();s.dispose();s.forget();
  assert.deepEqual(await bounded(pending),{ok:false,error:'disposed'});assert.equal(await bounded(access),null);
  assert.equal(listeners.size,1);assert.ok(bytes()===before);assert.equal(sibling.account.id,account.id);
  if(gate)gate.release();
  else if(scenario==='identity-client')script.onload();
  else if(scenario==='identity-getSession-reject')late.reject(Error('ignored identity failure'));
  else if(scenario==='identity-recovery')late.resolve(response());
  else late.resolve({data:{session:{user:{id:account.id},access_token:'fabricated-late-identity'}}});
  await delay(40);assert.ok(bytes()===before);assert.equal(calls.length,count);assert.equal(signouts,0);
  assert.equal(sharedClient.sharedValue,'shared identity unchanged');
  if(['identity-import','identity-client'].includes(scenario))assert.equal(getSessions,0);
  sibling.dispose();assert.equal(listeners.size,0);
}else{
  let current=true,geometryReads=0;
  const external=new AbortController(),game={net:{online:true,cfg,economyAccountId:()=>account.id},v2:{getV2Enabled:()=>true}};
  if(scenario==='solo-import'){
    game.net=null;Object.defineProperty(game,'shop4Geometry',{configurable:true,get(){geometryReads++;return null;}});
  }
  const params={signal:external.signal,current:()=>current,...(scenario==='shop-table-json'?{}:{tables:{}})};
  if(scenario==='shop-context'){
    const api=await prepareShop4({game},params);await api.state();assert.equal(listeners.size,1);
    current=false;assert.equal(api.current(),false);api.dispose();assert.equal(listeners.size,0);
  }else{
    let api,pending;
    if(['solo-import','shop-table-json'].includes(scenario))pending=prepareShop4({game},params);
    else{api=await prepareShop4({game},params);pending=api.state();}
    await started.promise;const before=bytes();external.abort();api?.dispose();
    await assert.rejects(bounded(pending),/account_changed|unavailable/);
    assert.equal(listeners.size,0);assert.ok(bytes()===before);
    if(gate)gate.release();else late.reject(Error('ignored JSON failure'));
    await delay(40);assert.equal(listeners.size,0);assert.ok(bytes()===before);assert.equal(geometryReads,0);
    if(scenario==='shop-import')assert.equal(calls.length,0);
    if(scenario==='shop-json')assert.equal(calls.at(-1).signal.aborted,true);
  }
}
console.log('NX34A_PROVIDER_PASS '+scenario);
