import test from 'node:test';
import assert from 'node:assert/strict';
import {getEventListeners} from 'node:events';
import {createSoHttp,unavailable,failure} from '../../js/v2/so_http.js';
import {validateSoRequest,validateSoResponse} from '../../js/shared/v2/so16/api.js';
import {catalog,cases,deferred,photoId,state,upload} from './fixtures/nx271/http.mjs';

const listeners=signal=>getEventListeners(signal,'abort').length;
const turn=()=>new Promise(resolve=>setImmediate(resolve));
const sentinel=Object.freeze({error:'NX271_CALL_DID_NOT_SETTLE'});
// This real guard turns a hang into an assertion, without a latency claim.
async function guarded(promise){
 let timer;
 try{return await Promise.race([promise,new Promise(resolve=>{timer=setTimeout(()=>resolve(sentinel),2000);})]);}
 finally{clearTimeout(timer);}
}

test('NX271 dispose settles a real state call whose port never settles',async()=>{
 let calls=0,request;
 const api=createSoHttp({catalog,identity:()=> 'owner-a',port:{request(value){calls++;request=value;return new Promise(()=>{});}}});
 try{
  const pending=api.state();
  assert.equal(calls,1);assert.equal(request.signal.aborted,false);
  api.dispose();
  assert.deepEqual(await guarded(pending),unavailable(),'dispose must settle unavailable before the 2-second hang sentinel');
  assert.equal(request.signal.aborted,true);assert.equal(listeners(request.signal),0);
  api.dispose();assert.deepEqual(await api.state(),unavailable());assert.equal(calls,1);
 }finally{api.dispose();}
});

test('NX271 fixtures satisfy the real catalogue and DTO validators',()=>{
 assert.equal(catalog.rows.length,362);
 for(const item of cases()){
  if(item.action)assert.equal(validateSoRequest(item.action,item.body,catalog),true,item.name);
  if(item.kind)assert.equal(validateSoResponse(item.kind,item.data,catalog),true,item.name);
 }
});

for(const stop of ['dispose','upstream'])test('NX271 '+stop+' settles concurrent state, command and album calls before late replies',async()=>{
 const upstream=new AbortController(),work=cases(),ports=work.map(()=>deferred()),requests=[],published=[],unhandled=[];
 const onUnhandled=error=>unhandled.push(error);process.on('unhandledRejection',onUnhandled);
 const api=createSoHttp({catalog,signal:upstream.signal,identity:()=> 'owner-a',port:{request(value){requests.push(value);return ports[requests.length-1].promise;}}});
 try{
  assert.equal(listeners(upstream.signal),1);
  const pending=work.map(item=>item.invoke(api).then(value=>{published.push(value);return value;}));
  assert.equal(requests.length,work.length);
  const signal=requests[0].signal;
  assert.ok(signal instanceof AbortSignal);assert.notEqual(signal,upstream.signal);
  assert.ok(requests.every(request=>request.signal===signal&&request.expectedIdentity==='owner-a'));
  assert.equal(listeners(signal),work.length);
  if(stop==='dispose')api.dispose();else upstream.abort();
  const result=await guarded(Promise.all(pending));
  assert.deepEqual(result,work.map(()=>unavailable()),'all pending calls must settle before the hang sentinel');
  assert.equal(signal.aborted,true);assert.equal(listeners(signal),0);assert.equal(listeners(upstream.signal),0);
  let lateReads=0;
  // Keep the first port pending forever; reject the second after the calls settled.
  ports[1].reject(new Error('NX271 late rejection'));
  for(let i=2;i<ports.length;i++)ports[i].resolve(new Proxy({ok:true,data:work[i].data},{get(target,key){if(key!=='then')lateReads++;return target[key];}}));
  await turn();await turn();
  assert.equal(lateReads,0);assert.deepEqual(unhandled,[]);
  assert.deepEqual(published,work.map(()=>unavailable()));
  for(const item of work)assert.deepEqual(await item.invoke(api),unavailable());
  assert.equal(requests.length,work.length);api.dispose();api.dispose();assert.equal(listeners(upstream.signal),0);
 }finally{
  api.dispose();for(let i=1;i<ports.length;i++)ports[i].resolve({ok:false,error:'unavailable',status:503});
  await turn();process.removeListener('unhandledRejection',onUnhandled);
 }
});

test('NX271 an already-aborted signal and a disposed adapter perform zero port work',async()=>{
 for(const stopped of ['upstream','dispose']){
  const upstream=new AbortController();let calls=0;
  if(stopped==='upstream')upstream.abort();
  const api=createSoHttp({catalog,signal:upstream.signal,identity:()=> 'owner-a',port:{request(){calls++;return {ok:true,data:state()};}}});
  try{
   if(stopped==='dispose')api.dispose();
   for(const item of cases())assert.deepEqual(await item.invoke(api),unavailable(),item.name);
   assert.equal(calls,0);assert.equal(listeners(upstream.signal),0);
  }finally{api.dispose();}
 }
});

test('NX271 abort handling exists before a synchronous reentrant port runs',async()=>{
 for(const stop of ['dispose','upstream'])for(const outcome of ['value','never','reject','throw','thenable']){
  const upstream=new AbortController();let api,request,countDuring,calls=0;
  api=createSoHttp({catalog,signal:upstream.signal,identity:()=> 'owner-a',port:{request(value){
   calls++;request=value;countDuring=listeners(value.signal);
   if(stop==='dispose')api.dispose();else upstream.abort();
   if(outcome==='throw')throw new Error('NX271 synchronous port throw');
   if(outcome==='never')return new Promise(()=>{});
   if(outcome==='reject')return Promise.reject(new Error('NX271 reentrant rejection'));
   if(outcome==='thenable')return {then(resolve,reject){reject(new Error('NX271 thenable rejection'));}};
   return {ok:true,data:state()};
  }}});
  try{
   assert.deepEqual(await guarded(api.state()),unavailable(),stop+'/'+outcome);
   assert.equal(countDuring,1,stop+'/'+outcome+' must register before invoking the port');
   assert.equal(calls,1);assert.equal(request.signal.aborted,true);assert.equal(listeners(request.signal),0);
   assert.equal(listeners(upstream.signal),0);await turn();
  }finally{api.dispose();}
 }
});

test('NX271 normal routes preserve exact requests, validators and single DTO envelopes',async()=>{
 const upstream=new AbortController(),work=cases(),requests=[],during=[];
 const api=createSoHttp({catalog,signal:upstream.signal,identity:()=> 'owner-a',port:{request(value){
  requests.push(value);during.push(listeners(value.signal));
  const result={ok:true,data:work[requests.length-1].data};
  return requests.length%2?result:Promise.resolve(result);
 }}});
 try{
  for(const item of work){
   const result=await item.invoke(api),request=requests.at(-1);
   assert.deepEqual(result,{ok:true,data:item.data},item.name);assert.equal(result.data,item.data);
   assert.deepEqual(request,{method:item.method,path:item.path,...(item.body?{body:item.body}:{}),binary:!!item.binary,signal:requests[0].signal,expectedIdentity:'owner-a'});
   if(item.body)assert.equal(request.body,item.body);
   if(item.kind)assert.equal(validateSoResponse(item.kind,result.data,catalog),true);
   assert.equal(request.signal.aborted,false);assert.equal(listeners(request.signal),0);
   assert.equal(listeners(upstream.signal),1);
  }
  assert.deepEqual(during,work.map(()=>1));assert.equal(requests.length,work.length);
 }finally{api.dispose();assert.equal(listeners(upstream.signal),0);}
});

test('NX271 refusals, malformed DTOs and port errors clean up their abort listeners',async()=>{
 const controls=[
  {response:{ok:false,error:'not_found',status:404},expected:failure('not_found',404)},
  {response:{ok:false,error:'denied'},expected:failure('denied',503)},
  {response:{ok:false,error:7,status:'403'},expected:unavailable()},
  {response:null,expected:unavailable()},
  {response:{ok:true,data:{}},expected:failure('invalid_so_response',503)},
  {response:{ok:true,data:{ok:true,data:state()}},expected:failure('invalid_so_response',503)},
  {run(){throw new Error('NX271 sync failure');},expected:unavailable()},
  {run:()=>Promise.reject(new Error('NX271 async failure')),expected:unavailable()},
  {run:()=>({get then(){throw new Error('NX271 then getter failure');}}),expected:unavailable()},
  {response:{get ok(){throw new Error('NX271 DTO getter failure');}},expected:unavailable()},
 ];
 for(const control of controls){
  let request,during;
  const api=createSoHttp({catalog,identity:()=> 'owner-a',port:{request(value){request=value;during=listeners(value.signal);return control.run?control.run():control.response;}}});
  try{
   assert.deepEqual(await api.state(),control.expected);assert.equal(during,1);
   assert.equal(listeners(request.signal),0);assert.equal(request.signal.aborted,false);
  }finally{api.dispose();}
 }
});

test('NX271 repeated successful calls leave no per-call abort subscriptions',async()=>{
 const data=state(),upstream=new AbortController();let request,calls=0,max=0;
 const api=createSoHttp({catalog,signal:upstream.signal,identity:()=> 'owner-a',port:{request(value){calls++;request=value;max=Math.max(max,listeners(value.signal));return {ok:true,data};}}});
 try{
  for(let i=0;i<32;i++){
   assert.deepEqual(await api.state(),{ok:true,data});assert.equal(listeners(request.signal),0);
  }
  assert.equal(calls,32);assert.equal(max,1);assert.equal(listeners(upstream.signal),1);
  api.dispose();assert.equal(listeners(upstream.signal),0);assert.equal(listeners(request.signal),0);
 }finally{api.dispose();}
});

test('NX271 validation refuses invalid actions, bodies and photo paths before any port call',async()=>{
 let calls=0;const valid=cases().find(item=>item.name==='command').body;
 const api=createSoHttp({catalog,identity:()=> 'owner-a',port:{request(){calls++;return {ok:true,data:state()};}}});
 try{
  const bad=[
   [()=>api.command({...valid,action:'frame'}),'invalid_so_action'],
   [()=>api.command({...valid,accountId:'owner-b'}),'invalid_so_request'],
   [()=>api.command({...valid,hour:10}),'invalid_so_request'],
   [()=>api.command({...valid,ids:['so.unknown']}),'invalid_so_request'],
   [()=>api.albumPost({...upload(),image:'invalid'}),'invalid_so_image'],
   [()=>api.albumDelete(photoId,{requestId:valid.requestId,accountId:'owner-b'}),'invalid_so_request'],
   [()=>api.albumDelete('../other',{requestId:valid.requestId}),'invalid_request'],
   [()=>api.albumImage('../other'),'invalid_request'],
   [()=>api.albumImage(photoId,'unknown'),'invalid_request'],
  ];
  for(const [invoke,code]of bad)assert.deepEqual(await invoke(),failure(code));
  assert.equal(calls,0);
 }finally{api.dispose();}
 const invalid=createSoHttp({catalog:{},identity:()=> 'owner-a',port:{request(){calls++;}}});
 try{assert.deepEqual(await invalid.command(valid),failure('invalid_so_context'));assert.equal(calls,0);}
 finally{invalid.dispose();}
});

test('NX271 binary calls preserve Blob, Uint8Array and ArrayBuffer and refuse other payloads',async()=>{
 const values=[new Blob([new Uint8Array([1,2])],{type:'image/jpeg'}),new Uint8Array([3,4]),new Uint8Array([5,6]).buffer,'invalid',[7,8],{ok:true,data:new Uint8Array([9])}];
 for(const [index,data]of values.entries()){
  let request;
  const api=createSoHttp({catalog,identity:()=> 'owner-a',port:{request(value){request=value;return {ok:true,data};}}});
  try{
   const result=await api.albumImage(photoId,index%2?'tile':'image');
   if(index<3){assert.deepEqual(result,{ok:true,data});assert.equal(result.data,data);}
   else assert.deepEqual(result,unavailable());
   assert.equal(request.binary,true);assert.equal(listeners(request.signal),0);
  }finally{api.dispose();}
 }
});

test('NX271 identity changes without abort discard old responses and isolate the new adapter',async()=>{
 let identity='owner-a',calls=0,request;const late=deferred(),oldData=state(),newData=state();
 const old=createSoHttp({catalog,identity:()=>identity,port:{request(value){calls++;request=value;return late.promise;}}});
 let fresh;
 try{
  const pending=old.state();identity='owner-b';
  assert.equal(request.expectedIdentity,'owner-a');assert.equal(request.signal.aborted,false);
  assert.deepEqual(await old.albumList(),unavailable());assert.equal(calls,1);
  fresh=createSoHttp({catalog,identity:()=>identity,port:{request(value){assert.equal(value.expectedIdentity,'owner-b');return {ok:true,data:newData};}}});
  assert.deepEqual(await fresh.state(),{ok:true,data:newData});
  late.resolve({ok:true,data:oldData});assert.deepEqual(await guarded(pending),unavailable());
  assert.equal(request.signal.aborted,false);assert.equal(listeners(request.signal),0);
 }finally{late.resolve({ok:true,data:oldData});old.dispose();fresh?.dispose();}
});

test('NX271 missing ports and missing identities remain unavailable without transport work',async()=>{
 let calls=0;
 for(const options of [{identity:()=> 'owner-a'},{identity:()=>null,port:{request(){calls++;}}}]){
  const api=createSoHttp({catalog,...options});
  try{for(const item of cases())assert.deepEqual(await item.invoke(api),unavailable());}
  finally{api.dispose();}
 }
 assert.equal(calls,0);
});
