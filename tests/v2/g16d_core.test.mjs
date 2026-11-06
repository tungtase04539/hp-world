import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildSoCatalog} from '../../js/shared/v2/so16/catalog.js';
import {validateSoResponse,validateSoRequest} from '../../js/shared/v2/so16/api.js';
import {scoreMissionShot} from '../../js/shared/v2/so16/missions.js';
import {createMemorySoloStore} from './harness.mjs';
import {createV2Registry} from '../../js/v2/registry.js';

const root=new URL('../../',import.meta.url);
const read=p=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));
function catalog(){
 const get=n=>read('content/v2/so16/'+n+'.json');
 return buildSoCatalog({index:read('content/v2/so_index.json'),rows16:get('rows'),overlay:get('overlay'),missions:get('missions_src'),kites:get('kites_extra'),art:{...get('art'),layout:get('layout'),frames:get('frames'),rewards:get('rewards')}});
}
const cat=catalog(),now=1_790_000_000_000;
let seq=0;
const uuid=()=> '10000000-0000-4000-8000-'+String(++seq).padStart(12,'0');
function shot(mission=cat.rows.find(r=>r.kind==='mission'&&r.hours==='any'&&r.weather==='any')){
 const p=cat.places[mission.id],band=cat.pages.layout.rules.sizeBands[mission.size],fov=60;
 const d=p.subjectRadiusM/Math.tan(((band[0]+band[1])/2)*fov*Math.PI/360);
 return {capturedAtMs:now,width:640,height:360,position:{x:p.x,y:p.y,z:p.z+d},camera:{x:p.x,y:p.y,z:p.z+d,qx:0,qy:0,qz:0,qw:1,fov},landmarkId:null,tags:[]};
}
function jpeg(w=512,h=288){
 return Buffer.from([255,216,255,192,0,11,8,h>>8,h&255,w>>8,w&255,1,1,17,0,255,218,0,8,1,1,0,0,63,0,1,255,217]).toString('base64');
}
const upload=(s=shot(),photoId=uuid(),requestId=uuid())=>({requestId,photoId,shot:s,image:jpeg(),tile:jpeg(160,160)});
const err=(r,code)=>{assert.equal(r.ok,false,JSON.stringify(r));assert.equal(r.error,code);};
const dto=(kind,r)=>{assert.equal(r.ok,true,JSON.stringify(r));assert.equal(validateSoResponse(kind,r.data,cat),true);return r.data;};
const mod=n=>import('../../js/v2/'+n+'.js');
const turn=()=>new Promise(r=>setImmediate(r));

/** An asynchronous IDB test double: independent connections share serial readwrite
 * locks, requests precede completion, and aborted/quota writes roll back together. */
function fakeIDB(){
 const spaces=new Map(),control={abortNext:false,quotaNext:false,commits:0,aborts:0,hold:false,release:null,reads:[]};
 const indexedDB={open(name){
  const req={};setImmediate(()=>{
   let db=spaces.get(name),upgrade=false;if(!db){db={stores:new Map(),tail:Promise.resolve()};spaces.set(name,db);upgrade=true;}
   const connection={objectStoreNames:{contains:n=>db.stores.has(n)},createObjectStore(n){db.stores.set(n,new Map());},
    close(){},transaction(names,mode){
     const work=[],tx={error:null},snap=new Map();let started=false,ended=false,pending=false,busy=false;
     let release;const previous=db.tail;db.tail=new Promise(r=>release=r);
     const finish=()=>{if(ended||pending||work.length||busy)return;pending=true;setImmediate(()=>{
      pending=false;if(ended||work.length||busy)return;
      if(control.hold){control.release=()=>{control.hold=false;finish();};control.onHeld?.();return;}
      if(control.quotaNext||control.abortNext){tx.error=new Error(control.quotaNext?'QuotaExceededError':'AbortError');control.quotaNext=control.abortNext=false;tx.abort();return;}
      ended=true;if(mode==='readwrite')for(const [n,m]of snap)db.stores.set(n,m);
      control.commits++;tx.oncomplete?.();release();
     });};
     const pump=()=>{if(!started||ended||busy)return;const op=work.shift();if(!op){finish();return;}busy=true;setImmediate(()=>{
      if(ended)return;try{op.req.result=op.run();op.req.onsuccess?.({target:op.req});}catch(e){op.req.error=e;tx.error=e;op.req.onerror?.();tx.abort();return;}busy=false;pump();
     });};
     const request=run=>{const q={};work.push({req:q,run});if(started&&work.length===1)pump();return q;};
     tx.abort=()=>{if(ended)return;ended=true;control.aborts++;setImmediate(()=>{tx.onabort?.();release();});};
     tx.objectStore=n=>({get:k=>request(()=>{control.reads.push([n,'get',k]);return structuredClone(snap.get(n).get(JSON.stringify(k)));}),
      getAll:()=>request(()=>{control.reads.push([n,'getAll']);return [...snap.get(n).values()].map(v=>structuredClone(v));}),
      put:(v,k)=>request(()=>{snap.get(n).set(JSON.stringify(k??v.key),structuredClone(v));return k??v.key;}),
      delete:k=>request(()=>snap.get(n).delete(JSON.stringify(k)))});
     previous.then(()=>{if(ended)return;for(const n of names)snap.set(n,structuredClone(db.stores.get(n)));started=true;pump();});
     return tx;
    }};
   req.result=connection;if(upgrade)req.onupgradeneeded?.({target:req});req.onsuccess?.({target:req});
  });return req;
 }};
 return {indexedDB,control,spaces};
}
async function solo(options={}){
 const {createSoloSo,createIndexedAlbum}=await mod('solo/so');
 const idb=options.idb??fakeIDB(),store=options.store??createMemorySoloStore();
 const s=options.shot??shot();
 const albumStore=options.albumStore??createIndexedAlbum({indexedDB:idb.indexedDB});
 const api=createSoloSo({store,catalog:cat,now:()=>now,position:()=>s.position,hour:()=>10,weather:()=>({state:'clear',precipitation:0}),albumStore,...options});
 return {api,store,idb,albumStore};
}
function storage(initial={}){
 const data=new Map(Object.entries(initial).map(([k,v])=>[k,typeof v==='string'?v:JSON.stringify(v)])),writes=[];
 return {data,writes,getItem:k=>data.get(k)??null,setItem(k,v){writes.push(k);data.set(k,v);}};
}

test('G16d solo state uses exact G0 progress/reward DTOs and no async tx',async()=>{
 const {api}=await solo();const state=dto('state',await api.state());
 assert.equal(state.progress.overall.total,281);assert.deepEqual(state.evidence,{fishMaxG:{},missions:{}});
});
test('G16d standalone persistence is durable and quota denial never succeeds',async()=>{
 const {createStandaloneSoStore,createSoloSo}=await mod('solo/so');const disk=storage();
 const a=createStandaloneSoStore({storage:disk});a.tx(tx=>tx.set('hp3d.v2.so.v1',{hello:1}));
 assert.deepEqual(createStandaloneSoStore({storage:disk}).get('hp3d.v2.so.v1'),{hello:1});
 assert.throws(()=>a.tx(async()=>{}),/synchronous/);
 const denied={getItem(){throw Error('denied');},setItem(){throw Error('denied');}};
 const api=createSoloSo({catalog:cat,store:createStandaloneSoStore({storage:denied}),now:()=>now});
 err(await api.state(),'unavailable');assert.deepEqual(disk.writes,['hp3d.v2.so.v1']);
});
test('G16d visits require real sourced eligible places; no food/mission shortcut',async()=>{
 const p=cat.places['so.cong_trinh.ct01'];const {api}=await solo({position:()=>p});
 const cmd={action:'visit',requestId:uuid(),entryId:'so.cong_trinh.ct01'};
 const result=dto('state',await api.command(cmd));assert.equal(result.entries[cmd.entryId].state,'confirmed');
 assert.ok(result.rewards.prints.some(v=>v.entryId===cmd.entryId));
 assert.equal((await api.command({action:'visit',requestId:uuid(),entryId:'so.am_thuc.mon01'})).ok,false);
 const waiting=cat.rows.find(r=>r.waiting);assert.equal((await api.command({...cmd,requestId:uuid(),entryId:waiting.id})).ok,false);
 const m=cat.rows.find(r=>r.kind==='mission');err(await api.command({...cmd,requestId:uuid(),entryId:m.id}),'not_eligible');
});
test('G16d food three real stamps and fish maximum weights survive normalization',async()=>{
 const {api}=await solo(),food='so.am_thuc.mon01',fish='so.ca.ca01';
 for(const [i,kind]of ['find','taste','cook'].entries())dto('state',await api.confirm(food,{kind,serverConfirmed:true,atMs:100+i}));
 await api.confirm(fish,{kind:'catch',serverConfirmed:true,atMs:104,weightG:2400});
 await api.confirm(fish,{kind:'catch',serverConfirmed:true,atMs:105,weightG:1200});
 await api.confirm('so.dieu.dk01',{kind:'model',serverConfirmed:true,atMs:106});
 const state=dto('state',await api.state());assert.deepEqual(state.entries[food].stamps,{tim:100,nem:101,hoc:102});assert.equal(state.evidence.fishMaxG[fish],2400);
 assert.ok(state.rewards.frames.includes('ca_ky_luc'));
 err(await api.confirm(food,{kind:'legacy',serverConfirmed:true,atMs:107}),'invalid_food_proof');
});
test('G16d one sync transaction rolls back evidence and receipt on persistence failure',async()=>{
 const store=createMemorySoloStore();let fail=false;const tx=store.tx;store.tx=fn=>tx(s=>{const r=fn(s);assert.equal(typeof r?.then,'undefined');if(fail)throw Error('quota');return r;});
 const {api}=await solo({store});const before=await api.state();fail=true;
 err(await api.confirm('so.ca.ca01',{kind:'catch',serverConfirmed:true,atMs:now,weightG:400}),'unavailable');fail=false;
 assert.deepEqual(await api.state(),before);
});
test('G16d album and upload/delete receipts commit together, replay never resurrects',async()=>{
 const {api}=await solo(),u=upload();dto('albumPost',await api.albumPost(u));assert.equal(dto('albumList',await api.albumList()).photos.length,1);
 const d={requestId:uuid()};dto('albumDelete',await api.albumDelete(u.photoId,d));
 dto('albumPost',await api.albumPost(u));dto('albumDelete',await api.albumDelete(u.photoId,d));
 assert.equal(dto('albumList',await api.albumList()).photos.length,0);
 err(await api.albumPost({...u,image:jpeg(400,200)}),'idempotency_conflict');
 err(await api.albumDelete(uuid(),d),'idempotency_conflict');
});
test('G16d solo album list and capacity read metadata without preloading JPEG bytes',async()=>{
 const {api,idb}=await solo(),a=upload(),b=upload();
 dto('albumPost',await api.albumPost(a));dto('albumPost',await api.albumPost(b));
 const db=idb.spaces.get('hp3d-v2-album');
 for(const record of db.stores.get('photos').values()){
  assert.equal(Object.hasOwn(record,'image'),false);assert.equal(Object.hasOwn(record,'tile'),false);
 }
 idb.control.reads=[];assert.equal(dto('albumList',await api.albumList()).photos.length,2);
 assert.equal(idb.control.reads.some(([name])=>name==='images'),false);
 const image=await api.albumImage(a.photoId,'tile');assert.equal(image.ok,true);assert.equal(image.data.type,'image/jpeg');
 assert.deepEqual(idb.control.reads.filter(([name])=>name==='images').map(([,kind,key])=>[kind,key]),[['get','solo:'+a.photoId]]);
 dto('albumDelete',await api.albumDelete(a.photoId,{requestId:uuid()}));
 assert.equal(db.stores.get('images').has(JSON.stringify('solo:'+a.photoId)),false);
});
test('G16d two IDB clients serialize cap100 and request receipt races',async()=>{
 const idb=fakeIDB(),a=(await solo({idb})).api,b=(await solo({idb})).api;
 for(let i=0;i<99;i++)dto('albumPost',await a.albumPost(upload()));
 const u=upload();const duplicate=await Promise.all([a.albumPost(u),b.albumPost(u)]);duplicate.forEach(v=>dto('albumPost',v));
 err(await b.albumPost(upload()),'album_full');assert.equal(dto('albumList',await a.albumList()).photos.length,100);
});
test('G16d IndexedDB abort/quota publishes no photo or phantom receipt and can retry',async()=>{
 for(const flag of ['abortNext','quotaNext']){
  const {api,idb}=await solo(),u=upload();idb.control[flag]=true;err(await api.albumPost(u),'unavailable');
  assert.equal(dto('albumList',await api.albumList()).photos.length,0);
  dto('albumPost',await api.albumPost(u));assert.equal(dto('albumList',await api.albumList()).photos.length,1);
 }
});
test('G16d IDB success awaits completion; identity abort cancels pending writes',async()=>{
 const ac=new AbortController(),{api,idb}=await solo({signal:ac.signal}),u=upload();idb.control.hold=true;
 const held=new Promise(resolve=>idb.control.onHeld=resolve);
 let done=false;const p=api.albumPost(u).then(r=>{done=true;return r;});
 await held;assert.equal(done,false);ac.abort();idb.control.hold=false;idb.control.release?.();
 err(await p,'unavailable');assert.ok(idb.control.aborts>=1);
});
test('G16d upload validates byte caps, capture age and camera distance before storage',async()=>{
 const {api}=await solo();
 err(await api.albumPost({...upload(),image:'A'.repeat(80004)}),'invalid_so_image');
 err(await api.albumPost(upload({...shot(),capturedAtMs:now-90001})),'invalid_request');
 const s=shot();s.camera.x+=9;err(await api.albumPost(upload(s)),'position_unavailable');
 assert.equal(dto('albumList',await api.albumList()).photos.length,0);
});
test('G16d mission claims owned immutable shot and trusted saved hour/weather',async()=>{
 const mission=cat.rows.find(r=>r.kind==='mission'&&r.hours==='any'&&r.weather==='any'),s=shot(mission);
 let hour=10,weather={state:'clear',precipitation:0};
 const {api}=await solo({shot:s,hour:()=>hour,weather:()=>weather}),u=upload(s);dto('albumPost',await api.albumPost(u));
 hour=21;weather={state:'showers',precipitation:.8};
 const cmd={action:'mission',requestId:uuid(),missionId:mission.id,photoId:u.photoId,shot:s},result=dto('mission',await api.command(cmd));
 assert.deepEqual(result.verdict,scoreMissionShot(mission,s,{target:cat.places[mission.id],hour:10,precipitation:0,rules:cat.pages.layout.rules}));
 assert.equal(result.verdict.pass,true);assert.equal(result.state.evidence.missions[mission.id].hour,10);
 const p=dto('albumList',await api.albumList()).photos[0];assert.equal(p.frameId,'tem');assert.equal(p.missionId,mission.id);
 assert.deepEqual(await api.command(cmd),{ok:true,data:result});
 err(await api.command({...cmd,requestId:uuid(),shot:{...s,capturedAtMs:now-1}}),'idempotency_conflict');
});
test('G16d failed mission saves photo, locks claim, grants no badge',async()=>{
 const m=cat.rows.find(r=>r.kind==='mission'),s=shot(m);s.camera.qy=1;s.camera.qw=0;
 const {api}=await solo({shot:s}),u=upload(s);dto('albumPost',await api.albumPost(u));
 const cmd={action:'mission',requestId:uuid(),missionId:m.id,photoId:u.photoId,shot:s};
 const r=dto('mission',await api.command(cmd));assert.equal(r.verdict.pass,false);assert.equal(r.verdict.reasons.length<=2,true);
 const list=dto('albumList',await api.albumList());assert.equal(list.photos.length,1);assert.equal(list.photos[0].frameId,'polaroid');
 const other=cat.rows.find(v=>v.kind==='mission'&&v.id!==m.id);err(await api.command({...cmd,requestId:uuid(),missionId:other.id}),'idempotency_conflict');
});
test('G16d tell requires a confirmed story and exposes sorted exact state',async()=>{
 const {api}=await solo(),entryId='so.stories.cc01',body={action:'tell',requestId:uuid(),entryId,enabled:true};
 err(await api.command(body),'not_eligible');dto('state',await api.confirm(entryId,{kind:'story',atMs:now,serverConfirmed:true}));
 assert.deepEqual(dto('state',await api.command(body)).toldStories,[entryId]);
});

test('G16d import reads four keys, merges logical/standalone entries, never old writes',async()=>{
 const {readSoMarks}=await mod('so_import'),store=createMemorySoloStore(),food='so.am_thuc.mon01';
 store.set('hp3d.v2.so.v1',{entries:{[food]:{id:food,page:'am_thuc',state:'confirmed',seenAt:2,confirmedAt:3,stamps:{tim:2,nem:3,hoc:4}}}});
 const disk=storage({'hp3d.progress.v1':{flowers:3,discovered:['opera'],food:true},'hp3d.life2.solo.v1':{stamps:['opera'],items:{fish_ca_doi:1},coins:999},'hp3d.tour.stamps.solo.v1':['opera'],'hp3d.v2.so.v1':{entries:{'so.dieu.dk01':{id:'so.dieu.dk01',page:'dieu',state:'seen_unconfirmed',seenAt:1}}}});
 const r=readSoMarks({storage:disk,store,catalog:cat});assert.ok(r.ids.includes(food));assert.ok(r.ids.includes('so.dieu.dk01'));assert.ok(r.ids.includes('so.rare.flower_2'));assert.equal(r.ids.includes('so.rare.flower_3'),false);
 assert.equal(r.entries[food].stamps.hoc,4);assert.deepEqual(disk.writes,[]);
});
test('G16d import index precedence, malformed source isolation, no food boolean stamps',async()=>{
 const {readSoMarks}=await mod('so_import'),disk=storage({'hp3d.progress.v1':{flowers:10,flowerIdx:[4,7],discovered:['opera'],food:true},'hp3d.life2.solo.v1':'{bad'});
 const r=readSoMarks({storage:disk,catalog:cat});assert.deepEqual(r.ids.filter(id=>id.includes('.flower_')),['so.rare.flower_4','so.rare.flower_7']);assert.equal(r.ids.some(id=>id.startsWith('so.am_thuc.')),false);assert.ok(r.unmapped.length);
});
test('G16d import reads the selected solo logical account without another account entries',async()=>{
 const {readSoMarks}=await mod('so_import'),id='so.ca.ca01',other='so.ca.ca02',store=createMemorySoloStore();
 const entry=id=>({id,page:'ca',state:'confirmed',seenAt:1,confirmedAt:1});
 store.set('hp3d.v2.so.v1',{accounts:{a:{entries:{[id]:entry(id)}},b:{entries:{[other]:entry(other)}}}});
 const r=readSoMarks({store,storage:storage(),catalog:cat,accountId:'a'});assert.ok(r.ids.includes(id));assert.equal(r.ids.includes(other),false);
});
test('G16d solo import retains exact food timestamps, seen state and pending flowers',async()=>{
 const {api}=await solo(),food='so.am_thuc.mon01',seen='so.dieu.dk01';
 const entries={[food]:{id:food,page:'am_thuc',state:'confirmed',seenAt:11,confirmedAt:12,stamps:{tim:11,nem:12,hoc:13}},[seen]:{id:seen,page:'dieu',state:'seen_unconfirmed',seenAt:14}};
 const r=dto('state',await api.importLocal({ids:[food,seen,'so.rare.flower_1','so.landmarks.passport_opera'],entries},uuid()));
 assert.deepEqual(r.entries[food],entries[food]);assert.equal(r.entries[seen].state,'seen_unconfirmed');assert.equal(r.entries['so.rare.flower_1'].state,'seen_unconfirmed');assert.equal(r.entries['so.landmarks.passport_opera'].state,'confirmed');
});
test('G16d food import merges real stamps without dropping previously earned stamps',async()=>{
 const {api}=await solo(),id='so.am_thuc.mon01';
 await api.confirm(id,{kind:'find',serverConfirmed:true,atMs:11});
 await api.confirm(id,{kind:'taste',serverConfirmed:true,atMs:12});
 const r=dto('state',await api.importLocal({ids:[id],entries:{[id]:{id,page:'am_thuc',state:'confirmed',seenAt:1,confirmedAt:2,stamps:{hoc:9}}}},uuid()));
 assert.deepEqual(r.entries[id].stamps,{tim:11,nem:12,hoc:9});
});
test('G16d nested standalone transaction rollback leaves the outer write intact',async()=>{
 const {createStandaloneSoStore}=await mod('solo/so'),disk=storage(),store=createStandaloneSoStore({storage:disk});
 store.tx(tx=>{tx.set('hp3d.v2.so.v1',{value:1});assert.throws(()=>tx.tx(inner=>{inner.set('hp3d.v2.so.v1',{value:2});throw Error('rollback');}));assert.deepEqual(tx.get('hp3d.v2.so.v1'),{value:1});});
 assert.deepEqual(JSON.parse(disk.data.get('hp3d.v2.so.v1')),{value:1});
});
test('G16d Q7 hash retry and account switch write marker only after current success',async()=>{
 const {importSoMarks}=await mod('so_import'),disk=storage({'hp3d.progress.v1':{flowers:2}});let account='a',calls=0,success=false;
 const api={command:async body=>{calls++;assert.equal(body.action,'import');return success?{ok:true,data:{}}:{ok:false,error:'unavailable',status:503};}};
 const run=()=>importSoMarks({storage:disk,catalog:cat,api,accountId:account,online:true,isCurrent:()=>account==='a'});
 await run();assert.equal(disk.data.has('hp3d.v2.so.imported.v1'),false);success=true;await run();await run();assert.equal(calls,2);
 disk.data.set('hp3d.progress.v1',JSON.stringify({flowers:3}));await run();assert.equal(calls,3);
 account='b';let resolve,entered;const began=new Promise(r=>entered=r);const p=importSoMarks({storage:disk,catalog:cat,api:{command:()=>{entered();return new Promise(r=>resolve=r);}},accountId:'b',online:true,isCurrent:()=>account==='b'});
 await began;account='c';resolve({ok:true,data:{}});await p;
 const markers=JSON.parse(disk.data.get('hp3d.v2.so.imported.v1'));assert.equal(JSON.stringify(markers).includes('"b"'),false);
});
test('G16d Q7 retries when a formerly unknown flower gains a measured place',async()=>{
 const {importSoMarks}=await mod('so_import'),disk=storage({'hp3d.progress.v1':{flowers:1}});let calls=0;
 const api={importLocal:async()=>{calls++;return {ok:true,data:{}};}};
 await importSoMarks({storage:disk,catalog:cat,api,accountId:'solo',online:false});
 const measured=structuredClone(cat);measured.places['so.rare.flower_0']={id:'so.rare.flower_0',kind:'flower',x:1,y:2,z:3,visitRadiusM:6,src:{center:'measured:qa'}};
 await importSoMarks({storage:disk,catalog:measured,api,accountId:'solo',online:false});assert.equal(calls,2);
});

test('G16d HTTP absent trusted port makes zero fetch calls and fails closed',async()=>{
 const {createSoHttp}=await mod('so_http');let calls=0;const old=globalThis.fetch;globalThis.fetch=()=>{calls++;throw Error('must not fetch');};
 try{const api=createSoHttp({catalog:cat,identity:()=> 'a'});err(await api.state(),'unavailable');err(await api.albumList(),'unavailable');assert.equal(calls,0);}finally{globalThis.fetch=old;}
});
test('G16d HTTP exact router shapes, validators and no double envelope',async()=>{
 const {createSoHttp}=await mod('so_http'),state=(await (await solo()).api.state()).data,calls=[];
 const api=createSoHttp({catalog:cat,identity:()=> 'a',port:{request:async request=>{calls.push(request);return {ok:true,data:state};}}});
 dto('state',await api.state());dto('state',await api.command({action:'import',requestId:uuid(),ids:[]}));
 assert.equal(calls[0].path,'/v1/so');assert.equal(calls[1].method,'POST');assert.equal(Object.hasOwn(calls[1].body,'accountId'),false);
 err(await api.command({action:'import',requestId:uuid(),ids:[],hour:10}),'invalid_so_request');
 const bad=createSoHttp({catalog:cat,identity:()=> 'a',port:{request:async()=>({ok:true,data:{ok:true,data:state}})}});err(await bad.state(),'invalid_so_response');
});
test('G16d HTTP account change/abort discards replies and never caches credentials',async()=>{
 const {createSoHttp}=await mod('so_http');let account='a',resolve;const ac=new AbortController();
 const api=createSoHttp({catalog:cat,identity:()=>account,signal:ac.signal,port:{request:()=>new Promise(r=>resolve=r)}});
 const p=api.state();await turn();account='b';resolve({ok:true,data:{}});err(await p,'unavailable');
 ac.abort();err(await api.albumList(),'unavailable');
});
test('G16d HTTP rejects unknown actions before transport and disposal aborts the port',async()=>{
 const {createSoHttp}=await mod('so_http');let calls=0,request;
 const api=createSoHttp({catalog:cat,identity:()=> 'a',port:{request:async r=>{calls++;request=r;return {ok:false,error:'unavailable',status:503};}}});
 assert.equal((await api.command({action:'frame',requestId:uuid()})).ok,false);assert.equal(calls,0);
 await api.state();assert.equal(request.signal.aborted,false);api.dispose();assert.equal(request.signal.aborted,true);
});
test('G16d catalog loader composes r3 containers and lazy G13 copy',async()=>{
 const {loadSoContent}=await mod('so_http'),paths=[];
 const content=await loadSoContent({fetchJson:async p=>{paths.push(p);return read(p);}});
 assert.equal(content.catalog.rows.length,362);assert.equal(paths.includes('content/v2/so/cong_trinh.json'),false);
 const row=content.catalog.byId['so.cong_trinh.ct01'];assert.match((await content.authored(row)).body.vi,/Nhà hát/);
 assert.equal(paths.filter(v=>v==='content/v2/so/cong_trinh.json').length,1);
});
test('G16d overlay scorer is identical and live snapshot uses active photo camera',async()=>{
 const {previewMission,livePhotoShot}=await mod('so_overlay'),m=cat.rows.find(r=>r.kind==='mission'),s=shot(m),world={target:cat.places[m.id],hour:10,precipitation:0,rules:cat.pages.layout.rules};
 assert.deepEqual(previewMission(m,s,world),scoreMissionShot(m,s,world));
 const c=s.camera,game={photoMode:{camera:{position:c,quaternion:{x:.1,y:.2,z:.3,w:.9},fov:51}},camera:{position:{x:999}},renderer:{domElement:{width:800,height:400}},pState:{pos:s.position}};
 const live=livePhotoShot(game,now);assert.equal(live.camera.x,c.x);assert.equal(live.camera.qy,.2);assert.equal(live.camera.fov,51);assert.equal(live.width,800);
 game.photoMode=null;assert.equal(livePhotoShot(game,now),null);
});
test('G16d JPEG thumbnail resizing/qualities/caps and decoded bitmap cleanup',async()=>{
 const {makeSoThumbnails}=await mod('so_thumb'),calls=[];let closed=0;
 const canvas=()=>({width:0,height:0,getContext:()=>({drawImage(){},fillRect(){}}),toBlob(cb,type,q){calls.push([this.width,this.height,q]);const cap=this.width===160?8000:60000;cb(new Blob([new Uint8Array(q>.62?cap+1:cap)],{type}));}});
 const r=await makeSoThumbnails(new Blob(['raw']),{rules:cat.pages.layout.rules,decode:async()=>({width:1600,height:900,close(){closed++;}}),canvas});
 assert.equal(r.ok,true);assert.ok(Buffer.from(r.data.image,'base64').length<=60000);assert.ok(Buffer.from(r.data.tile,'base64').length<=8000);
 assert.deepEqual(calls.slice(0,3),[[512,288,.82],[512,288,.72],[512,288,.62]]);assert.ok(calls.some(v=>v[0]===160&&v[1]===160));assert.equal(closed,1);
});
test('G16d thumbnail encoder null/oversize reports unavailable and closes bitmap',async()=>{
 const {makeSoThumbnails}=await mod('so_thumb');let closed=0;
 const r=await makeSoThumbnails(new Blob(['raw']),{rules:cat.pages.layout.rules,decode:async()=>({width:10,height:10,close(){closed++;}}),canvas:()=>({getContext:()=>({drawImage(){},fillRect(){}}),toBlob:cb=>cb(null)})});
 err(r,'unavailable');assert.equal(closed,1);
});

class Events extends EventTarget{counts=new Map();addEventListener(k,f,o){this.counts.set(k,(this.counts.get(k)||0)+1);super.addEventListener(k,f,o);}removeEventListener(k,f,o){this.counts.set(k,(this.counts.get(k)||0)-1);super.removeEventListener(k,f,o);}}
function runtime(){
 const eventTarget=new Events(),registry=createV2Registry().init({v2:{buildFlag:true}}),timers=new Map();let n=0;
 const options={eventTarget,registry,catalog:cat,content:{catalog:cat,titles:{},authored:async()=>null},storage:storage(),store:createMemorySoloStore(),overlay:false,thumbnail:async()=>({ok:true,data:{image:jpeg(),tile:jpeg(160,160)}}),setInterval:fn=>{timers.set(++n,fn);return n;},clearInterval:id=>timers.delete(id)};
 const game={v2:{getV2Enabled:()=>true},net:{online:false},pState:{pos:shot().position},dayNight:{hours:10},weather:{current:{state:'clear',precipitation:0}},soOptions:options};
 return {game,eventTarget,registry,timers,options};
}
function event(detail){const e=new Event('hp-photo-shot');Object.defineProperty(e,'detail',{value:detail});return e;}
test('G16d flag-off start has zero I/O, listener, timer or registration work',async()=>{
 const {startSo}=await mod('so_boot'),r=runtime();r.game.v2.getV2Enabled=()=>false;
 r.options.loadContent=()=>assert.fail('I/O while off');const api=startSo({game:r.game});assert.equal(api.enabled,false);assert.equal(r.eventTarget.counts.size,0);assert.equal(r.timers.size,0);assert.equal(r.registry.solo('so'),null);
});
test('G16d repeated start/identity resets retain one stable registry facade',async()=>{
 const {startSo}=await mod('so_boot'),r=runtime(),a=startSo({game:r.game});assert.equal(startSo(r.game),a);await a.ready;
 const facade=r.registry.solo('so');assert.ok(facade);assert.equal(r.eventTarget.counts.get('hp-photo-shot'),1);assert.equal(r.timers.size,1);
 a.dispose();err(await facade.state(),'unavailable');const b=startSo(r.game);await b.ready;assert.equal(r.registry.solo('so'),facade);assert.equal(r.eventTarget.counts.get('hp-photo-shot'),1);assert.equal(r.timers.size,1);b.dispose();assert.equal(r.timers.size,0);
});
test('G16d stable facade discards an injected reply after identity rebinding',async()=>{
 const {startSo}=await mod('so_boot'),r=runtime();let finish;
 r.options.backend={state:async()=>({ok:true,data:{entries:{}}}),albumList:()=>new Promise(resolve=>finish=resolve)};
 const a=startSo(r.game);await a.ready;const facade=r.registry.solo('so'),pending=facade.albumList();
 a.dispose();const b=startSo(r.game);await b.ready;finish({ok:true,data:{photos:[{id:'old'}]}});
 err(await pending,'unavailable');b.dispose();
});
test('G16d injected solo identity changes isolate progress and persisted album records',async()=>{
 const {startSo}=await mod('so_boot'),{createIndexedAlbum}=await mod('solo/so'),r=runtime();let account='a';
 r.options.identity=()=>account;r.options.import=false;r.options.now=()=>now;r.options.albumStore=createIndexedAlbum({indexedDB:fakeIDB().indexedDB});
 const a=startSo(r.game);await a.ready;dto('state',await a.api.confirm('so.ca.ca01',{kind:'catch',serverConfirmed:true,atMs:now,weightG:1000}));dto('albumPost',await a.api.albumPost(upload()));
 account='b';const b=startSo(r.game);await b.ready;assert.equal(dto('state',await b.api.state()).entries['so.ca.ca01'],undefined);assert.equal(dto('albumList',await b.api.albumList()).photos.length,0);
 err(await a.api.albumList(),'unavailable');b.dispose();r.options.albumStore.close();
});
test('G16d refresh retries failed Q7 imports and clears a recovered unavailable state',async()=>{
 const {startSo}=await mod('so_boot'),r=runtime();let success=false,imports=0;
 const backend={state:async()=>success?{ok:true,data:{entries:{}}}:{ok:false,error:'unavailable',status:503},importLocal:async()=>{imports++;return success?{ok:true,data:{entries:{}}}:{ok:false,error:'unavailable',status:503};}};
 r.options.backend=backend;r.options.storage=storage({'hp3d.progress.v1':{flowers:1}});
 const service=startSo(r.game);await service.ready;assert.equal(service.status,'unavailable');assert.equal(service.importResult.ok,false);
 success=true;await service.refresh();assert.equal(service.status,'ready');assert.equal(service.importResult.ok,true);assert.equal(imports,2);service.dispose();
});
test('G16d closing phone leaves game shot service alive and saves exactly once',async()=>{
 const {startSo}=await mod('so_boot'),r=runtime(),{api}=await solo();r.options.backend=api;
 const service=startSo({game:r.game});await service.ready;
 const stopView=service.subscribe(()=>{});stopView(); // the synchronous phone disposer releases only its view subscription
 r.eventTarget.dispatchEvent(event({...shot(),version:1,photoId:uuid(),blob:new Blob(['source'])}));
 await service.whenIdle();assert.equal(dto('albumList',await api.albumList()).photos.length,1);assert.equal(service.metrics.shots,1);assert.equal(service.metrics.saved,1);service.dispose();
});
test('G16d selected mission is captured before asynchronous encoding',async()=>{
 const {startSo}=await mod('so_boot'),r=runtime();let finish,entered;const began=new Promise(r=>entered=r);const calls=[];
 const backend={state:async()=>({ok:true,data:{}}),command:async body=>{calls.push(body);return {ok:false,error:'unavailable',status:503};},albumPost:async()=>({ok:true,data:{photo:{}}})};
 r.options.backend=backend;r.options.thumbnail=()=>{entered();return new Promise(resolve=>finish=resolve);};
 const service=startSo(r.game);await service.ready;const [a,b]=cat.rows.filter(v=>v.kind==='mission');service.selectMission(a.id);
 r.eventTarget.dispatchEvent(event({...shot(a),photoId:uuid(),version:1,blob:new Blob(['source'])}));service.selectMission(b.id);await began;finish({ok:true,data:{image:jpeg(),tile:jpeg(160,160)}});await service.whenIdle();
 assert.equal(calls.filter(v=>v.action==='mission').length,1);assert.equal(calls.find(v=>v.action==='mission').missionId,a.id);service.dispose();
});
test('G16d a claim exception after durable upload still reports saved and ungraded',async()=>{
 const {startSo}=await mod('so_boot'),r=runtime();
 r.options.backend={state:async()=>({ok:true,data:{}}),albumPost:async()=>({ok:true,data:{photo:{}}}),command:async()=>{throw Error('transport');}};
 const service=startSo(r.game);await service.ready;const m=cat.rows.find(r=>r.kind==='mission');service.selectMission(m.id);
 r.eventTarget.dispatchEvent(event({...shot(m),photoId:uuid(),blob:new Blob(['source'])}));await service.whenIdle();
 assert.equal(service.metrics.saved,1);assert.equal(service.status,'saved_ungraded');service.dispose();
});
test('G16d identity switch during encoding cannot save into the next account',async()=>{
 const {startSo}=await mod('so_boot'),r=runtime();let account='a',finish,entered,saves=0;const began=new Promise(r=>entered=r);r.game.net.online=true;r.options.identity=()=>account;r.options.backend={state:async()=>({ok:false,error:'unavailable'}),albumPost:async()=>{saves++;return {ok:true,data:{}};}};r.options.thumbnail=()=>{entered();return new Promise(resolve=>finish=resolve);};
 const a=startSo(r.game);await a.ready;r.eventTarget.dispatchEvent(event({...shot(),photoId:uuid(),blob:new Blob(['source'])}));await began;account='b';const b=startSo(r.game);await b.ready;finish({ok:true,data:{image:jpeg(),tile:jpeg(160,160)}});await a.whenIdle();assert.equal(saves,0);assert.equal(r.eventTarget.counts.get('hp-photo-shot'),1);b.dispose();
});
test('G16d camera timer cycles off/3/10, clicks existing shutter, cancels on close',async()=>{
 const {createShutterTimer}=await mod('so_overlay');let task=null,clicked=0;const timer=createShutterTimer({setTimeout:fn=>{task=fn;return 1;},clearTimeout:()=>task=null,shutter:()=>({click(){clicked++;}}),isOpen:()=>true});
 assert.equal(timer.cycle(),3);timer.arm();assert.equal(clicked,0);task();assert.equal(clicked,1);
 assert.equal(timer.cycle(),10);timer.arm();timer.cancel();assert.equal(task,null);assert.equal(timer.cycle(),0);timer.dispose();
});
test('G16d source flag-off leaves all pre-existing imports unchanged',async()=>{
 const {startSo}=await mod('so_boot');assert.equal(typeof startSo,'function');
 const files=['js/main.js','js/phone/apps.js','js/ui/photo4.js'];for(const f of files){const src=fs.readFileSync(new URL(f,root),'utf8');assert.equal(/import\s+(?:[^;]*?from\s*)?['"][^'"]*(?:so_boot|phone\/so\.js|phone\/album\.js)['"]/.test(src),false);}
});
