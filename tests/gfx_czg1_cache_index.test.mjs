await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {openKitCache,KIT_CACHE_VERSION}=await import('../js/gfx/kits/cache.js');
const health=await import('../tools/qa/gfx/xb2chfu_health.mjs');

const MiB=1048576,packet=(bytes=8*MiB)=>({data:new Uint8Array(bytes)});
const checkpoint=()=>new Promise(resolve=>setImmediate(resolve));
const packetBytes=value=>{
 if(!value||typeof value!=='object')return 0;
 if(ArrayBuffer.isView(value)||value instanceof ArrayBuffer)return value.byteLength;
 return Object.values(value).reduce((sum,v)=>sum+packetBytes(v),0);
};

// A versioned, commit-staged IDB double. Every delivered/put value retains its
// store, request kind and observed cache operation; key cursors deliver no value.
function instrumentedIDB({version=KIT_CACHE_VERSION}={}){
 const stores=new Map([['geometry',new Map()]]),values=[],transactions=[],held=[],waiters=[];
 if(version>=2)stores.set('meta',new Map());
 let op,problem,hold=false,closes=0;
 const notify=()=>{for(const resolve of waiters.splice(0))resolve();};
 const record=(store,kind,key,value)=>{values.push({store,kind,key,value,op});return value;};
 function transaction(names,mode){
  names=Array.isArray(names)?names:[names];
  for(const name of names)assert.ok(stores.has(name),'existing store '+name);
  const changes=[],tx={names,mode,pending:0,done:false,ready:false,abort(){finish(Error('fixture abort'));}};
  transactions.push(tx);
  const failure=mode==='readwrite'?problem:null;if(failure)problem=null;
  function finish(error){
   if(tx.done)return;tx.done=true;
   const i=held.indexOf(tx);if(i>=0)held.splice(i,1);
   if(error){tx.error=error;tx.onabort?.();}
   else{for(const change of changes)change();tx.oncomplete?.();}
  }
  function schedule(){
   if(tx.pending||tx.done||tx.ready)return;tx.ready=true;
   queueMicrotask(()=>{if(tx.done)return;if(hold&&mode==='readwrite'){held.push(tx);notify();}else finish(failure);});
  }
  tx.objectStore=name=>{
   assert.ok(names.includes(name),'store belongs to transaction');
   const map=stores.get(name);
   const request=work=>{
    const req={};tx.pending++;
    queueMicrotask(()=>{
     if(tx.done)return;
     try{req.result=work();req.onsuccess?.();}
     catch(error){req.error=error;req.onerror?.();finish(error);}
     finally{tx.pending--;schedule();}
    });return req;
   };
   const cursor=keys=>{
    const req={},entries=[...map];let index=0;tx.pending++;
    const next=()=>queueMicrotask(()=>{
     if(tx.done)return;
     try{
      if(index===entries.length){req.result=null;req.onsuccess?.();tx.pending--;schedule();return;}
      const [key,value]=entries[index++];req.result={key,continue:next};
      if(!keys)req.result.value=record(name,'cursor',key,structuredClone(value));
      req.onsuccess?.();
     }catch(error){req.error=error;req.onerror?.();finish(error);}
    });next();return req;
   };
   return {
    get:key=>request(()=>record(name,'get',key,structuredClone(map.get(key)))),
    put:(value,key)=>{assert.equal(mode,'readwrite');const copy=record(name,'put',key,structuredClone(value));return request(()=>{changes.push(()=>map.set(key,copy));return key;});},
    delete:key=>request(()=>changes.push(()=>map.delete(key))),
    clear:()=>request(()=>changes.push(()=>map.clear())),
    openCursor:()=>cursor(false),openKeyCursor:()=>cursor(true),
   };
  };
  queueMicrotask(schedule);return tx;
 }
 const api={stores,values,transactions,
  observe(event){if(event.phase==='start')op=event.op;},
  get closes(){return closes;},
  get packetValuesRead(){return values.filter(v=>v.kind!=='put'&&packetBytes(v.value)>0).length;},
  get packetBytesWritten(){return values.filter(v=>v.kind==='put').reduce((n,v)=>n+packetBytes(v.value),0);},
  reset(){values.length=0;transactions.length=0;},
  seed(key,value,used=1,signature='czg1'){
   const metadata={bytes:packetBytes(value),used,signature};
   stores.get('geometry').set(key,{...metadata,packet:value});
   stores.get('meta')?.set(key,metadata);
  },
  failNext(error){problem=Error(error);},
  hold(){hold=true;},
  whenHeld(){return held.length?Promise.resolve():new Promise(resolve=>waiters.push(resolve));},
  release(){hold=false;for(const tx of [...held])tx.abort();},
  open(name,wanted=version){
   const req={};queueMicrotask(()=>{
    const oldVersion=version;
    req.result={
     objectStoreNames:{contains:name=>stores.has(name)},
     createObjectStore(name){const map=new Map();stores.set(name,map);return map;},
     deleteObjectStore(name){assert.ok(stores.delete(name));},
     transaction,close(){closes++;},
    };
    if(wanted>version){version=wanted;req.onupgradeneeded?.({oldVersion,newVersion:version});}
    req.onsuccess?.();
   });return req;
  },
 };return api;
}
const open=(db,options={})=>openKitCache('czg1',db,{capBytes:64*MiB,observe:db.observe,...options});

test('CZG1 opening a populated cache delivers no packet',async()=>{
 const db=instrumentedIDB();for(let i=0;i<3;i++)db.seed('row'+i,packet(),i);
 const cache=await open(db);
 try{
  assert.equal(cache.stats.bytes,24*MiB);assert.equal(cache.stats.errors,0);
  assert.equal(db.packetValuesRead,0);
  assert.deepEqual([...new Set(db.values.map(v=>v.store))],['meta']);
 }finally{cache.close();}
});

test('CZG1 a hit touches metadata only',async()=>{
 const db=instrumentedIDB();db.seed('row',packet());const cache=await open(db);db.reset();
 try{
  assert.deepEqual(await cache.get('row'),packet());assert.equal(cache.stats.hits,1);
  assert.equal(db.packetBytesWritten,0);
  assert.equal(db.packetValuesRead,1);
  assert.deepEqual(db.values.filter(v=>v.kind==='put').map(v=>[v.store,v.op]),[['meta','touch']]);
  assert.equal(db.values.filter(v=>v.kind==='get'&&v.store==='geometry').length,1);
 }finally{cache.close();}
});

test('CZG1 lite audio is an external input like full audio',()=>{
 assert.equal(typeof health.isExternalAsset,'function');
 for(const prefix of ['/assets/','/assets_lite/']){
  for(const suffix of ['ambience/ambience-street.ogg','sfx/horn.MP3','click.wav'])assert.equal(health.isExternalAsset(prefix+'audio/'+suffix),true);
  assert.equal(health.isExternalAsset(prefix+'models/person.glb'),true);
  for(const suffix of ['horizon/land.png','kits/wall.png','audio/clip.bin','audio/index.json','audio/code.js'])assert.equal(health.isExternalAsset(prefix+suffix),false);
 }
 assert.equal(health.isExternalAsset('/assets_lite/audio/ambience/ambience-street.ogg'),true);
 assert.equal(health.isExternalAsset('/assets_lite/horizon/land.png'),false);
 assert.equal(health.isExternalAsset('/js/x.js'),false);
});

test('CZG1 committed LRU order and byte total survive reopen',async()=>{
 const db=instrumentedIDB();let cache=await open(db,{capBytes:8});
 try{
  assert.equal(await cache.put('old',packet(4)),true);assert.equal(await cache.put('new',packet(4)),true);
  assert.deepEqual(await cache.get('old'),packet(4));cache.close();cache=await open(db,{capBytes:8});
  assert.equal(cache.stats.bytes,8);assert.equal(await cache.put('third',packet(4)),true);
  assert.equal(await cache.get('new'),null);assert.deepEqual(await cache.get('old'),packet(4));assert.deepEqual(await cache.get('third'),packet(4));
  assert.equal(cache.stats.bytes,8);cache.close();cache=await open(db,{capBytes:8});assert.equal(cache.stats.bytes,8);
 }finally{cache.close();}
});

test('CZG1 v1 upgrade discards legacy packets once and subsequent writes work',async()=>{
 const db=instrumentedIDB({version:1});db.seed('legacy',packet(4),1,'old-signature');let cache=await open(db);
 try{
  assert.equal(await cache.get('legacy'),null);
  // Version 1 is the pre-migration control; only version 2 owns this upgrade.
  if(KIT_CACHE_VERSION>=2){assert.equal(cache.stats.bytes,0);assert.equal(db.stores.get('geometry').size,0);assert.equal(db.stores.get('meta').size,0);}
  if(KIT_CACHE_VERSION>=2)assert.equal(db.packetValuesRead,0);
  assert.equal(await cache.put('current',packet(4)),true);assert.deepEqual(await cache.get('current'),packet(4));
  cache.close();cache=await open(db);assert.deepEqual(await cache.get('current'),packet(4));assert.equal(cache.stats.errors,0);
 }finally{cache.close();}
});

test('CZG1 missing geometry is a miss and drops its committed metadata',async()=>{
 const db=instrumentedIDB();db.stores.get('meta')?.set('absent',{signature:'czg1',bytes:4,used:1});const cache=await open(db);
 try{
  assert.equal(await cache.get('absent'),null);assert.equal(cache.stats.errors,0);assert.equal(cache.stats.bytes,0);
  assert.equal(db.stores.get('meta')?.has('absent')??false,false);
 }finally{cache.close();}
});

test('CZG1 unindexed geometry is a miss and the next put removes it without delivery',async()=>{
 const db=instrumentedIDB();db.seed('orphan',packet(4),1,'old-signature');db.stores.get('meta')?.delete('orphan');
 const cache=await open(db,{capBytes:4});db.reset();
 try{
  assert.equal(await cache.get('orphan'),null);assert.equal(await cache.put('new',packet(4)),true);
  assert.equal(db.stores.get('geometry').has('orphan'),false);
  if(KIT_CACHE_VERSION>=2){assert.equal(db.packetValuesRead,0);assert.equal(cache.stats.bytes,4);}
  assert.deepEqual(await cache.get('new'),packet(4));
 }finally{cache.close();}
});

test('CZG1 put, eviction and removal commit both stores atomically',async()=>{
 const db=instrumentedIDB(),cache=await open(db,{capBytes:4});
 try{
  assert.equal(await cache.put('old',packet(4)),true);db.reset();
  assert.equal(await cache.put('new',packet(4)),true);
  if(KIT_CACHE_VERSION>=2){
   const writes=db.transactions.filter(tx=>tx.mode==='readwrite');assert.equal(writes.length,1);assert.deepEqual([...writes[0].names].sort(),['geometry','meta']);
   assert.equal(db.stores.get('meta').has('old'),false);assert.equal(db.stores.get('geometry').has('old'),false);
  }
  db.reset();assert.equal(await cache.remove('new'),true);assert.equal(cache.stats.bytes,0);
  if(KIT_CACHE_VERSION>=2){assert.deepEqual([...db.transactions[0].names].sort(),['geometry','meta']);assert.equal(db.stores.get('meta').size,0);}
  assert.equal(db.stores.get('geometry').size,0);
 }finally{cache.close();}
});

test('CZG1 quota, abort and timeout disable once without publishing partial writes',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 for(const mode of ['QuotaExceededError','fixture abort','timeout']){
  const db=instrumentedIDB(),events=[],cache=await open(db,{timeoutMs:1500,observe:e=>{db.observe(e);events.push(e);}});
  try{
   if(mode==='timeout')db.hold();else db.failNext(mode);
   const writing=cache.put('failed',packet(4));
   if(mode==='timeout'){await db.whenHeld();t.mock.timers.tick(1500);await checkpoint();}
   assert.equal(await writing,false);assert.equal(cache.stats.bytes,0);assert.equal(cache.stats.errors,1);
   assert.match(cache.stats.error,new RegExp(mode==='timeout'?'kit cache timeout':mode));
   assert.equal(await cache.put('later',packet(4)),false);assert.equal(await cache.get('failed'),null);assert.equal(await cache.remove('failed'),false);
   assert.equal(cache.stats.errors,1);assert.equal(db.stores.get('geometry').size,0);assert.equal(db.stores.get('meta')?.size??0,0);
   assert.equal(events.filter(e=>e.phase==='error').length,1);assert.equal(db.closes,1);
  }finally{db.release();cache.close();}
 }
});
