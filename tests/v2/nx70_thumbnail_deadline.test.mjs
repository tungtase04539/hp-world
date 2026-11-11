import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as thumbnails from '../../js/v2/so_thumb.js';
import {unavailable} from '../../js/v2/so_http.js';

const {makeSoThumbnails}=thumbnails;
const rules=JSON.parse(fs.readFileSync(new URL('../../content/v2/so16/layout.json',import.meta.url),'utf8')).rules;
const frozenShot=new Blob(['frozen shot'],{type:'image/png'});
const guardResult=Symbol('test guard reached before thumbnail settlement');
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}
async function guarded(promise){
 let guard;
 try{return await Promise.race([promise,new Promise(resolve=>{guard=setTimeout(()=>resolve(guardResult),2100);})]);}
 finally{clearTimeout(guard);}
}
function jpeg(bytes=32,type='image/jpeg'){return new Blob([new Uint8Array(bytes)],{type});}
function harness({width=1200,height=800,toBlob,context,close}={}){
 const calls=[],draws=[],fills=[],canvases=[];let closed=0,arrayBuffers=0;
 const bitmap={width,height,close(){closed++;close?.();}};
 const canvas=()=>{
  const index=canvases.length;
  const c={width:0,height:0,getContext(){
   if(context)return context(index);
   return {fillStyle:null,fillRect(...args){fills.push({index,color:this.fillStyle,args});},drawImage(...args){draws.push({index,args});}};
  },toBlob(cb,type,quality){
   calls.push({index,type,quality,width:c.width,height:c.height});
   if(toBlob)return toBlob({index,cb,type,quality,c});
   const blob=jpeg(),read=blob.arrayBuffer.bind(blob);
   blob.arrayBuffer=()=>{arrayBuffers++;return read();};cb(blob);
  }};
  canvases.push(c);return c;
 };
 return {bitmap,canvas,calls,draws,fills,canvases,get closed(){return closed;},get arrayBuffers(){return arrayBuffers;}};
}
const options=(h,extra={})=>({rules,decode:async()=>h.bitmap,canvas:h.canvas,...extra});
function globals(t,values){
 for(const [name,value]of Object.entries(values)){
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,name);
  Object.defineProperty(globalThis,name,{configurable:true,writable:true,value});
  t.after(()=>{if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];});
 }
}
function timerAudit(t){
 const schedule=globalThis.setTimeout,cancel=globalThis.clearTimeout,records=[];
 t.mock.method(globalThis,'setTimeout',(fn,ms,...args)=>{
  const record={ms,clears:0,fired:false};
  record.handle=schedule(()=>{record.fired=true;fn(...args);},ms);records.push(record);return record.handle;
 });
 t.mock.method(globalThis,'clearTimeout',handle=>{const r=records.find(r=>r.handle===handle);if(r)r.clears++;return cancel(handle);});
 return records;
}

test('NX70 base-red: a decoder that never resolves returns unavailable by its deadline',async()=>{
 const h=harness();
 const result=await guarded(makeSoThumbnails(frozenShot,options(h,{timeoutMs:30,decode:()=>new Promise(()=>{})})));
 assert.deepEqual(result,unavailable(),'decoder deadline must settle before the real 2100 ms test guard');
 assert.equal(h.calls.length,0);
});
test('NX70 base-red: a toBlob that never calls back returns unavailable by its deadline',async()=>{
 const h=harness({toBlob(){}});
 const result=await guarded(makeSoThumbnails(frozenShot,options(h,{timeoutMs:30})));
 assert.deepEqual(result,unavailable(),'toBlob deadline must settle before the real 2100 ms test guard');
 assert.equal(h.calls.length,1);assert.equal(h.closed,1);
});

test('NX70 late decoded image closes exactly once and receives the owned abort signal',async()=>{
 const late=deferred(),h=harness();let signal,decodeCalls=0;
 const result=await guarded(makeSoThumbnails(frozenShot,options(h,{timeoutMs:30,decode(blob,opts){
  decodeCalls++;assert.strictEqual(blob,frozenShot);signal=opts.signal;assert.equal(signal.aborted,false);return late.promise;
 }})));
 assert.deepEqual(result,unavailable());assert.equal(decodeCalls,1);assert.equal(signal.aborted,true);
 assert.equal(h.closed,0);late.resolve(h.bitmap);await turn();await turn();
 assert.equal(h.closed,1);assert.equal(h.calls.length,0);
});
test('NX70 late decode rejection is observed after settlement',async()=>{
 const late=deferred(),h=harness(),unhandled=[];
 const listener=error=>unhandled.push(error);process.on('unhandledRejection',listener);
 try{
  assert.deepEqual(await guarded(makeSoThumbnails(frozenShot,options(h,{timeoutMs:30,decode:()=>late.promise}))),unavailable());
  late.reject(Error('late decode'));await turn();await turn();
  assert.deepEqual(unhandled,[]);assert.equal(h.calls.length,0);assert.equal(h.closed,0);
 }finally{process.removeListener('unhandledRejection',listener);}
});

for(const stage of ['full','tile','full arrayBuffer','tile arrayBuffer']){
 test(`NX70 expiry at ${stage} stops all later encodes and ignores late completion`,async()=>{
  let callback,reads=0;const late=deferred();
  const target=stage.startsWith('tile')?1:0,wantsBuffer=stage.includes('arrayBuffer');
  const h=harness({toBlob({index,cb}){
   if(index!==target){cb(jpeg());return;}
   if(!wantsBuffer){callback=cb;return;}
   const blob=jpeg();blob.arrayBuffer=()=>{reads++;return late.promise;};cb(blob);
  }});
  const result=await guarded(makeSoThumbnails(frozenShot,options(h,{timeoutMs:35})));
  assert.deepEqual(result,unavailable());assert.equal(h.closed,1);
  assert.equal(h.calls.length,target+1);assert.equal(reads,wantsBuffer?1:0);
  if(wantsBuffer)late.resolve(new ArrayBuffer(32));else{callback(jpeg(rules.api.imageMaxBytes+1));callback(jpeg());}
  await turn();await turn();assert.equal(h.calls.length,target+1);assert.equal(h.closed,1);
 });
}
test('NX70 a late arrayBuffer rejection is observed without resuming the tile',async()=>{
 const late=deferred();let reads=0;
 const h=harness({toBlob({cb}){const blob=jpeg();blob.arrayBuffer=()=>{reads++;return late.promise;};cb(blob);}});
 assert.deepEqual(await guarded(makeSoThumbnails(frozenShot,options(h,{timeoutMs:25}))),unavailable());
 late.reject(Error('late byte read'));await turn();await turn();
 assert.equal(h.calls.length,1);assert.equal(reads,1);assert.equal(h.closed,1);
});

test('NX70 one default budget covers decode, both encodes and byte reads and is cleared',async t=>{
 const records=timerAudit(t),h=harness();let signal;
 const result=await makeSoThumbnails(frozenShot,options(h,{decode:async(blob,opts)=>{assert.strictEqual(blob,frozenShot);signal=opts.signal;await turn();return h.bitmap;}}));
 assert.equal(result.ok,true);assert.equal(h.calls.length,2);assert.equal(h.arrayBuffers,2);
 assert.equal(records.length,1);assert.equal(records[0].ms,15000);assert.equal(records[0].clears,1);
 assert.equal(records[0].fired,false);assert.equal(signal.aborted,true);assert.equal(h.closed,1);
 assert.equal(thumbnails.SO_THUMB_TIMEOUT_MS,15000);assert.ok(thumbnails.SO_THUMB_TIMEOUT_MS<rules.api.captureMaxAgeMs);
});
for(const [label,value,expected]of [
 ['omitted',undefined,15000],['null',null,15000],['zero',0,15000],['negative',-1,15000],
 ['NaN',NaN,15000],['infinity',Infinity,15000],['negative infinity',-Infinity,15000],['string','30',15000],
 ['positive',1000,1000],['maximum',120000,120000],['clamped',Number.MAX_VALUE,120000]
]){
 test(`NX70 ${label} timeout uses the bounded duration and clears its timer`,async t=>{
  const records=timerAudit(t),h=harness();
  assert.equal((await makeSoThumbnails(frozenShot,options(h,{timeoutMs:value}))).ok,true);
  assert.equal(records.length,1);assert.equal(records[0].ms,expected);assert.equal(records[0].clears,1);assert.equal(h.closed,1);
 });
}
for(const outcome of ['expiry','decode throw','decode rejection','context throw','stale','bad input']){
 test(`NX70 timer and owned controller settle cleanly on ${outcome}`,async t=>{
  const records=timerAudit(t),NativeController=globalThis.AbortController,controllers=[];
  globals(t,{AbortController:class extends NativeController{constructor(){super();controllers.push(this);}}});
  const h=harness({context:outcome==='context throw'?()=>{throw Error('context');}:undefined});
  const extra=outcome==='expiry'?{timeoutMs:30,decode:()=>new Promise(()=>{})}:
   outcome==='decode throw'?{decode(){throw Error('decode');}}:
   outcome==='decode rejection'?{decode:()=>Promise.reject(Error('decode'))}:
   outcome==='stale'?{isCurrent:()=>false}:{};
  const promise=makeSoThumbnails(outcome==='bad input'?null:frozenShot,options(h,extra));
  const ownTimer=records[0];assert.deepEqual(await guarded(promise),unavailable());
  assert.equal(ownTimer.clears,1);assert.equal(controllers.length,1);assert.equal(controllers[0].signal.aborted,true);
 });
}

for(const stage of ['entry','decode','full','tile','full arrayBuffer','tile arrayBuffer']){
 test(`NX70 stale isCurrent at ${stage} cannot continue work or publish`,async()=>{
  let current=stage!=='entry',decodes=0,reads=0;
  const h=harness({toBlob({index,cb}){
   const name=index?'tile':'full',blob=jpeg(),read=blob.arrayBuffer.bind(blob);
   if(stage===name)current=false;
   blob.arrayBuffer=()=>{reads++;if(stage===`${name} arrayBuffer`)current=false;return read();};cb(blob);
  }});
  const result=await makeSoThumbnails(frozenShot,options(h,{isCurrent:()=>current,decode:async()=>{decodes++;if(stage==='decode')current=false;return h.bitmap;}}));
  assert.deepEqual(result,unavailable());assert.equal(decodes,stage==='entry'?0:1);assert.equal(h.closed,stage==='entry'?0:1);
  const expected=stage==='entry'||stage==='decode'?0:stage.startsWith('full')?1:2;
  assert.equal(h.calls.length,expected);
  assert.equal(reads,stage==='full'?0:stage==='tile'?1:stage==='full arrayBuffer'?1:stage==='tile arrayBuffer'?2:0);
 });
}

for(const stage of [0,1])for(const kind of ['null','wrong MIME','empty','oversize']){
 test(`NX70 ${stage?'tile':'full'} ${kind} is unavailable and closes once`,async()=>{
  const h=harness({toBlob({index,cb}){
   if(index!==stage){cb(jpeg());return;}
   const cap=index?rules.api.tileMaxBytes:rules.api.imageMaxBytes;
   cb(kind==='null'?null:kind==='wrong MIME'?jpeg(32,'image/png'):jpeg(kind==='empty'?0:cap+1));
  }});
  assert.deepEqual(await makeSoThumbnails(frozenShot,options(h)),unavailable());assert.equal(h.closed,1);
  assert.equal(h.calls.length,(stage?1:0)+(kind==='oversize'?4:1));
  if(kind==='oversize')assert.deepEqual(h.calls.filter(c=>c.index===stage).map(c=>c.quality),[.82,.72,.62,.5]);
 });
}
for(const fault of ['decode throw','decode rejection','null bitmap','primitive bitmap','invalid dimensions','missing context','throwing context','tile context','toBlob','arrayBuffer throw','arrayBuffer rejection']){
 test(`NX70 ${fault} is unavailable with safe cleanup`,async()=>{
  const h=harness({context:fault==='missing context'?()=>null:fault==='throwing context'?()=>{throw Error('context');}:
   fault==='tile context'?index=>index?null:{fillRect(){},drawImage(){}}:undefined,
   toBlob:fault==='toBlob'?()=>{throw Error('encode');}:fault.startsWith('arrayBuffer')?({cb})=>{
    const blob=jpeg();blob.arrayBuffer=()=>{if(fault.endsWith('throw'))throw Error('bytes');return Promise.reject(Error('bytes'));};cb(blob);
   }:undefined});
  const decode=fault==='decode throw'?()=>{throw Error('decode');}:fault==='decode rejection'?()=>Promise.reject(Error('decode')):
   fault==='null bitmap'?()=>null:fault==='primitive bitmap'?()=>7:fault==='invalid dimensions'?()=>({...h.bitmap,width:NaN}):async()=>h.bitmap;
  assert.deepEqual(await makeSoThumbnails(frozenShot,options(h,{decode})),unavailable());
  assert.equal(h.closed,fault.startsWith('decode')||fault==='null bitmap'||fault==='primitive bitmap'?0:1);
 });
}
test('NX70 close exceptions cannot replace success or escape late cleanup',async()=>{
 const h=harness({close(){throw Error('close');}});
 assert.equal((await makeSoThumbnails(frozenShot,options(h))).ok,true);assert.equal(h.closed,1);
 const late=deferred(),other=harness({close(){throw Error('late close');}});
 assert.deepEqual(await guarded(makeSoThumbnails(frozenShot,options(other,{timeoutMs:30,decode:()=>late.promise}))),unavailable());
 late.resolve(other.bitmap);await turn();await turn();assert.equal(other.closed,1);assert.equal(other.calls.length,0);
});
test('NX70 frozen input, white compositing, centered crop and aspect ratio stay intact',async()=>{
 for(const [width,height]of [[1200,800],[800,1200],[80,120]]){
  const h=harness({width,height});
  const result=await makeSoThumbnails(frozenShot,options(h,{decode:async blob=>{assert.strictEqual(blob,frozenShot);return h.bitmap;}}));
  assert.equal(result.ok,true);assert.equal(h.closed,1);
  const scale=Math.min(1,rules.api.imageLongEdge/Math.max(width,height)),edge=Math.min(width,height);
  assert.deepEqual(h.calls.map(c=>[c.width,c.height,c.type,c.quality]),[
   [Math.round(width*scale),Math.round(height*scale),'image/jpeg',.82],
   [rules.api.tileWidth,rules.api.tileHeight,'image/jpeg',.82]
  ]);
  assert.deepEqual(h.fills.map(f=>f.color),['#fff','#fff']);
  assert.deepEqual(h.draws[1].args,[h.bitmap,(width-edge)/2,(height-edge)/2,edge,edge,0,0,rules.api.tileWidth,rules.api.tileHeight]);
 }
});
test('NX70 exact loaded byte caps are accepted without weakening the quality sequence',async()=>{
 const h=harness({toBlob({index,quality,cb}){const cap=index?rules.api.tileMaxBytes:rules.api.imageMaxBytes;cb(jpeg(quality===.5?cap:cap+1));}});
 const result=await makeSoThumbnails(frozenShot,options(h));assert.equal(result.ok,true);
 assert.equal(Buffer.from(result.data.image,'base64').length,rules.api.imageMaxBytes);
 assert.equal(Buffer.from(result.data.tile,'base64').length,rules.api.tileMaxBytes);
 assert.deepEqual(h.calls.map(c=>c.quality),[.82,.72,.62,.5,.82,.72,.62,.5]);
});

for(const outcome of ['success','failure','abort']){
 test(`NX70 Image fallback ${outcome} clears src, releases URL once and removes its abort listener`,async t=>{
  const work=deferred(),h=harness(),sources=[],created=[],revoked=[],listeners=[];
  const NativeController=globalThis.AbortController;let signal;
  globals(t,{createImageBitmap:undefined,Image:class{
   naturalWidth=900;naturalHeight=600;
   set src(value){sources.push(value);}
   decode(){return work.promise;}
  },AbortController:class extends NativeController{constructor(){
   super();signal=this.signal;
   const add=signal.addEventListener.bind(signal),remove=signal.removeEventListener.bind(signal);
   signal.addEventListener=(type,fn,opts)=>{listeners.push(['add',type,fn]);return add(type,fn,opts);};
   signal.removeEventListener=(type,fn,opts)=>{listeners.push(['remove',type,fn]);return remove(type,fn,opts);};
  }}});
  t.mock.method(URL,'createObjectURL',blob=>{assert.strictEqual(blob,frozenShot);const url='blob:nx70';created.push(url);return url;});
  t.mock.method(URL,'revokeObjectURL',url=>revoked.push(url));
  const result=makeSoThumbnails(frozenShot,{rules,canvas:h.canvas,...(outcome==='abort'?{timeoutMs:30}:{})});
  if(outcome==='success')work.resolve();else if(outcome==='failure')work.reject(Error('image decode'));
  const value=await guarded(result);assert.deepEqual(value.ok,outcome==='success');
  if(outcome!=='success')assert.deepEqual(value,unavailable());
  assert.deepEqual(created,['blob:nx70']);assert.deepEqual(revoked,created);assert.deepEqual(sources,['blob:nx70','']);
  assert.equal(signal.aborted,true);assert.equal(listeners.length,2);assert.equal(listeners[0][0],'add');
  assert.equal(listeners[1][0],'remove');assert.equal(listeners[0][1],'abort');assert.strictEqual(listeners[0][2],listeners[1][2]);
  if(outcome==='abort'){work.reject(Error('late fallback rejection'));await turn();await turn();assert.deepEqual(revoked,created);assert.equal(h.calls.length,0);}
 });
}
test('NX70 native bitmap selection is checked at each decode call and bitmaps close once',async t=>{
 const h=harness();let decodes=0;
 globals(t,{createImageBitmap:async blob=>{assert.strictEqual(blob,frozenShot);decodes++;return h.bitmap;}});
 assert.equal((await makeSoThumbnails(frozenShot,{rules,canvas:h.canvas})).ok,true);
 assert.equal(decodes,1);assert.equal(h.closed,1);
 globalThis.createImageBitmap=undefined;
 let released=0;
 globals(t,{Image:class{naturalWidth=100;naturalHeight=80;src='';decode(){return Promise.resolve();}}});
 t.mock.method(URL,'createObjectURL',()=> 'blob:nx70-next');t.mock.method(URL,'revokeObjectURL',()=>{released++;});
 assert.equal((await makeSoThumbnails(frozenShot,{rules,canvas:h.canvas})).ok,true);
 assert.equal(decodes,1);assert.equal(h.closed,1);assert.equal(released,1);
});
