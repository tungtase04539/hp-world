import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {AsyncLocalStorage} from 'node:async_hooks';
import {bootTestServer,testConfig} from './helpers/client.mjs';
import {FEATURES} from '../src/main.js';
import {ledger} from '../src/game/quest3_store.js';
import {loadSoCatalog} from '../src/game/so.js';
import {photoPlugin} from '../../js/shared/v2/jobs/service/photo.js';
import {encodeShot,decodeShot} from '../../js/shared/v2/jobs/service/photo_geom.js';
import {createJobHost} from '../../js/shared/v2/jobs/host.js';
import {loadTables,createMemorySoloStore} from '../../tests/v2/harness.mjs';
import {createSoloJobs4} from '../../js/v2/solo/jobs4.js';
import {createSoloSo,createIndexedAlbum} from '../../js/v2/solo/so.js';
import {validateCommand} from '../src/game/so_album.js';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {servicePay} from '../../js/shared/v2/services.js';

// All fixtures are local to this test; no attachment or proposed provider import
// can hide the base's actual HTTP service_unavailable response.
const tables=loadTables(),catalog=loadSoCatalog();
const host=createJobHost({tables,plugins:[photoPlugin]});
const startTime=Math.ceil(V2_CLOCK_EPOCH_MS+10/24*GAME_DAY_S*1000);
const hash=b=>createHash('sha256').update(b).digest('hex');
const destination=orderId=>{
 const h=hash('g11:photo:'+orderId).slice(0,32);
 return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');
};
// Existing G16 original gray JPEG recipe: actual baseline DCT/Huffman data.
function jpeg(w=320,h=240){
 const table=k=>[k,1,...Array(15).fill(0),0];
 const head=Buffer.from([255,216,255,219,0,67,0,...Array(64).fill(1),
  255,192,0,11,8,h>>8,h&255,w>>8,w&255,1,1,17,0,
  255,196,0,38,...table(0),...table(16),255,218,0,8,1,1,0,0,63,0]);
 const bits=2*Math.ceil(w/8)*Math.ceil(h/8),entropy=Buffer.alloc(Math.ceil(bits/8));
 if(bits%8)entropy[entropy.length-1]=(1<<(8-bits%8))-1;
 return Buffer.concat([head,entropy,Buffer.from([255,217])]);
}
function photoLog(task,{low=false,two=false,chosen=1}={}){
 const events=[],add=(kind,payload,atMs,scheduled)=>events.push({atMs,reactionMs:atMs-scheduled,kind,payload});
 add('pose',{i:low?(task.brief.poseIndex+1)%3:task.brief.poseIndex},task.poseCue.targetAtMs,task.poseCue.scheduledMs);
 if(task.brief.tripod)add('tripod',{on:1},events.at(-1).atMs+450,events.at(-1).atMs+task.actionDelayMs);
 for(let i=1;i<=(two?2:1);i++){
  const shot={...structuredClone(task.view),width:1600,height:900};
  if(low){const {qy,qw}=shot.camera;shot.camera.qy=qw;shot.camera.qw=-qy;}
  if(i===2)shot.camera.x+=3;
  add('shot',encodeShot(shot,i),events.at(-1).atMs+1753,events.at(-1).atMs+task.actionDelayMs);
 }
 add('deliver',{s:chosen},task.delivery.targetAtMs,task.delivery.scheduledMs);
 return events;
}
// G16's IDB fixture protocol, backed by serial snapshots. The real
// createIndexedAlbum performs ownership, capacity, receipt and JPEG writes.
function memoryIndexedDb(){
 const stores=new Map();let tail=Promise.resolve();
 return {open(){
  const request={};setImmediate(()=>{
   const upgrade=stores.size===0;
   request.result={objectStoreNames:{contains:n=>stores.has(n)},createObjectStore:n=>stores.set(n,new Map()),close(){},
    transaction(names,mode){
     const tx={},snapshot=new Map(),work=[];let started=false,busy=false,ended=false,scheduled=false,release;
     const previous=tail;tail=new Promise(r=>release=r);
     const finish=()=>{
      if(ended||scheduled||busy||work.length)return;scheduled=true;
      setImmediate(()=>{
       scheduled=false;if(ended||busy||work.length)return;
       ended=true;if(mode==='readwrite')for(const [n,v]of snapshot)stores.set(n,v);
       tx.oncomplete?.();release();
      });
     };
     const pump=()=>{
      if(!started||ended||busy)return;const op=work.shift();if(!op){finish();return;}busy=true;
      setImmediate(()=>{
       if(ended)return;
       try{op.req.result=op.fn();op.req.onsuccess?.();}catch(e){tx.error=e;tx.abort();return;}
       busy=false;pump();
      });
     };
     const enqueue=fn=>{const req={};work.push({fn,req});pump();return req;};
     tx.abort=()=>{if(ended)return;ended=true;setImmediate(()=>{tx.onabort?.();release();});};
     tx.objectStore=n=>({get:k=>enqueue(()=>structuredClone(snapshot.get(n).get(k))),
      getAll:()=>enqueue(()=>structuredClone([...snapshot.get(n).values()])),
      put:v=>enqueue(()=>snapshot.get(n).set(v.key,structuredClone(v))),delete:k=>enqueue(()=>snapshot.get(n).delete(k))});
     previous.then(()=>{for(const n of names)snapshot.set(n,structuredClone(stores.get(n)));started=true;pump();});
     return tx;
    }};
   if(upgrade)request.onupgradeneeded?.();request.onsuccess?.();
  });return request;
 }};
}
let run,app,db,at=startTime;
const sessions=new Map(),scope=new AsyncLocalStorage(),trace=[];
let failLedger=false,rollbackWitness;
before(async()=>{
 run=await bootTestServer({}, {config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}},
  features:[['nx94_clock',{register(a){a.nowMs=()=>at;}}],...FEATURES]});
 app=run.app;db=app.db;
 app.replace('sessions',{byAccount:sessions,get:id=>sessions.get(id)});
 app.replace('social',{sessionOf:id=>sessions.get(id),blocked:async()=>false});
 app.replace('friends',{isFriend:async()=>true});
 app.replace('playtime',{usedTodayS:async()=>0});
 app.replace('quest3Authority',{context:async id=>{
  await db.one('SELECT 1');
  return {canPlay:true,dailyLimitReached:false,jobIdleMs:0,position:sessions.get(id)?.entity,sessionId:sessions.get(id)?.id};
 }});
 const original=Object.fromEntries(['one','query','exec','tx'].map(k=>[k,db[k]]));
 for(const k of ['one','query','exec'])db[k]=(...args)=>{
  assert.equal(scope.getStore(),undefined,'global DB access inside caller transaction: '+k);
  return original[k](...args);
 };
 db.tx=(fn,...rest)=>{
  assert.equal(scope.getStore(),undefined,'nested transaction');
  return original.tx(q=>{
   const port={...q,...Object.fromEntries(['one','query','exec'].map(k=>[k,async(sql,...args)=>{
   trace.push({sql,args});
   if(failLedger&&/INSERT INTO wallet_ledger/i.test(sql)){
    rollbackWitness=await q.one("SELECT (SELECT count(*)::int FROM v2_so_album WHERE photo_id=$1) copies,(SELECT status FROM v2_jobs4_task WHERE task_id=$2) task_status",[failLedger.photoId,failLedger.taskId]);
    throw Object.assign(Error('nx94_ledger_failure'),{status:409});
   }
   return q[k](sql,...args);
   }]))};
   return scope.run(true,()=>fn(port));
  },...rest);
 };
});
after(async()=>{if(app){await app.stop('nx94');assert.equal(app.timers.count,0);}});

async function fixture(t){
 at=startTime;failLedger=false;rollbackWitness=null;trace.length=0;
 const ids=[];
 for(let i=0;i<3;i++){
  const id=(await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(at-7*86400000)])).id;
  ids.push(id);await db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'device',$2)",[id,'nx94:'+id]);
  sessions.set(id,{id:randomUUID(),state:'active',lastAcceptT:at,channel:1,entity:{x:0,y:0,z:0},v:{}});
 }
 const [sellerId,buyerId,otherId]=ids,tokens=new Map();
 for(const id of ids)tokens.set(id,await app.get('auth').issueAccess({id}));
 t.after(()=>{for(const id of ids)sessions.delete(id);failLedger=false;});
 await db.tx(q=>ledger(q,buyerId,'nx94_seed:'+buyerId,'fixture',500000));
 const headers=id=>({authorization:'Bearer '+tokens.get(id),'content-type':'application/json'});
 async function call(id,path,body,method=body?'POST':'GET'){
  const response=await fetch(run.game+path,{method,headers:headers(id),body:body?JSON.stringify(body):undefined});
  const bytes=Buffer.from(await response.arrayBuffer());let parsed;
  try{parsed=JSON.parse(bytes.toString());}catch{parsed=bytes;}
  return {status:response.status,body:parsed,bytes,headers:response.headers};
 }
 const time=value=>{at=value;for(const s of sessions.values())s.lastAcceptT=at;};
 const place=(id,point)=>Object.assign(sessions.get(id).entity,point);
 const service=(action,input={})=>call(buyerId,'/v1/services',{action,...input});
 const prepare=async()=>{
  const r=await call(sellerId,'/v1/services/photo/work',{action:'prepare',buyerId,target:{}});
  assert.equal(r.status,200,JSON.stringify(r.body));return r.body;
 };
 const target=p=>({task_id:p.taskId});
 const order=async(p,delay=0)=>{
  time(p.acceptedAt+delay);
  const quote=await service('quote',{kind:'photo',sellerId,target:target(p)});
  assert.equal(quote.status,200,JSON.stringify(quote.body));assert.equal(quote.body.price,20000);
  const r=await service('start',{kind:'photo',sellerId,target:target(p),requestId:randomUUID()});
  assert.equal(r.status,200,JSON.stringify(r.body));return r.body;
 };
 async function upload(p,events,{owner=sellerId,delay=0,choose,edit=()=>{}}={}){
  const ordinal=choose??events.at(-1).payload.s,event=events.find(e=>e.kind==='shot'&&e.payload.s===ordinal),decoded=decodeShot(event.payload);
  const {version,ordinal:ignored,...geometry}=structuredClone(decoded);
  const shot={...geometry,capturedAtMs:p.acceptedAt+event.atMs,landmarkId:null,tags:[]};
  edit(shot);time(Math.max(at,p.acceptedAt+event.atMs+delay));place(owner,shot.camera);
  const b={requestId:randomUUID(),photoId:randomUUID(),shot,image:jpeg().toString('base64'),tile:jpeg(160,160).toString('base64')};
  const r=await call(owner,'/v1/so/album',b);assert.equal(r.status,200,JSON.stringify(r.body));return b;
 }
 const submit=(p,events,photoId,extra={})=>{
  time(Math.max(at,p.acceptedAt+events.at(-1).atMs));
  return call(sellerId,'/v1/services/photo/work',{action:'submit',taskId:p.taskId,events,photoId,...extra});
 };
 const complete=o=>service('complete',{orderId:o.id,requestId:randomUUID()});
 const row=p=>db.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2',[sellerId,p.taskId]);
 const finance=()=>db.query("SELECT account_id,source,amount FROM wallet_ledger WHERE account_id=ANY($1::uuid[]) AND source IN ('svc_buy','svc_wage') ORDER BY id",[ids]);
 return {ids,sellerId,buyerId,otherId,call,headers,time,place,service,prepare,target,order,upload,submit,complete,row,finance,get now(){return at;}};
}
async function submitted(t,opts={}){
 const f=await fixture(t),p=await f.prepare(),o=await f.order(p,opts.orderDelay??0),events=photoLog(p.task,opts);
 const b=await f.upload(p,events,opts.upload);
 f.place(f.buyerId,sessions.get(f.sellerId).entity);
 const s=await f.submit(p,events,b.photoId);assert.equal(s.status,200,JSON.stringify(s.body));
 return {...f,p,o,events,b,submission:s.body};
}
const ok=r=>{assert.equal(r.status,200,JSON.stringify(r.body));return r.body;};
const refused=(r,code)=>{assert.equal(r.status,409,JSON.stringify(r.body));if(code)assert.equal(r.body.error,code);};

test('NX94 normal V2 directory boot: HTTP photo quote reaches the provider, never base service_unavailable/503',async t=>{
 const f=await fixture(t),r=await f.service('quote',{kind:'photo',sellerId:f.sellerId,target:{task_id:'j4:'+randomUUID()}});
 t.diagnostic('NX94_BASE_WITNESS '+JSON.stringify({status:r.status,body:r.body}));
 assert.equal(r.status,404,'base witness: real HTTP quote returned '+r.status+' '+JSON.stringify(r.body));
 assert.equal(r.body.error,'work_missing');
});

test('NX94 HTTP prepare -> quote/start -> G16 upload -> scored submit -> complete, exact album bytes and one wage',async t=>{
 const f=await submitted(t,{orderDelay:10000,upload:{delay:25000}}),before=await f.row(f.p);
 assert.equal(before.job_id,'svc_photo');assert.equal(before.task.kind,'photo');assert.equal(before.task.buyerId,f.buyerId);
 assert.equal(before.task.boundOrderId,f.o.id);assert.equal(before.settlement_context.extraIds.photoId,f.b.photoId);
 const offers=await f.call(f.sellerId,'/v1/jobs4');assert.equal(offers.status,200,JSON.stringify(offers.body));
 const ordinary=await f.call(f.sellerId,'/v1/jobs4/finish',{taskId:f.p.taskId,reqId:1,events:f.events});
 assert.equal(ordinary.status,403,JSON.stringify(ordinary.body));
 assert.deepEqual(await f.row(f.p),before,'G2 cannot finish or mutate the reserved photo work');
 assert.equal(await db.one("SELECT 1 FROM wallet_ledger WHERE account_id=$1 AND source='job4_wage'",[f.sellerId]),null);
 const pure=host.evaluate({jobId:'chup_anh',task:f.p.task,events:f.events,elapsedS:(f.submission.submittedAt-f.p.acceptedAt)/1000});
 assert.equal(pure.valid,true);assert.equal(f.submission.quality,pure.quality);assert.equal(pure.quality,1.25);
 assert.ok(f.now-f.b.shot.capturedAtMs>90000,'completion is legitimately later than G16 upload age limit');
 const counts=async()=>Promise.all(['v2_so_entry','v2_so_evidence','v2_so_reward','v2_so_claim'].map(async table=>
  [table,(await db.one('SELECT count(*)::int n FROM '+table+' WHERE account_id=ANY($1::uuid[])',[f.ids])).n]));
 const soBefore=await counts();
 const r=ok(await f.complete(f.o));assert.equal(r.kind,'photo');assert.ok(r.buyerPays>=20000&&r.buyerPays<=60000);assert.ok(r.sellerGets>0);
 assert.deepEqual(await counts(),soBefore,'delivery grants no mission, evidence or reward');
 assert.equal(r.seconds,Math.floor(Math.min(pure.verifiedMinutes*60,(f.submission.submittedAt-f.o.createdAt)/1000)));
 const id=destination(f.o.id),list=ok(await f.call(f.buyerId,'/v1/so/album'));
 assert.equal(list.capacity,100);assert.equal(list.photos.length,1);assert.equal(list.photos[0].id,id);assert.equal(list.photos[0].missionId,null);
 for(const [size,expected]of [['image',jpeg()],['tile',jpeg(160,160)]]){
  const image=await f.call(f.buyerId,'/v1/so/album/'+id+'?size='+size);
  assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/jpeg');assert.deepEqual(image.bytes,expected);
  assert.deepEqual(await app.get('so').albumImage(id,size),expected);
 }
 const source=await db.one('SELECT * FROM v2_so_album WHERE photo_id=$1',[f.b.photoId]),copy=await db.one('SELECT * FROM v2_so_album WHERE photo_id=$1',[id]);
 assert.ok(f.now-source.authority.acceptedAtMs>catalog.pages.layout.rules.api.captureMaxAgeMs,'completion is more than 90 seconds after the valid G16 upload');
 assert.equal(source.account_id,f.sellerId);assert.equal(copy.account_id,f.buyerId);
 for(const key of ['captured_at_ms','shot','authority','image','tile','mission_id'])assert.deepEqual(copy[key],source[key],key);
 const done=await f.row(f.p);for(const key of ['wage','xp','job_xp','active_seconds'])assert.equal(done[key],0,key);assert.equal(done.status,'done');
 assert.deepEqual(done.evaluation,before.evaluation);
 const money=(await f.finance()).rows;assert.deepEqual(money.map(x=>x.source),['svc_buy','svc_wage']);assert.deepEqual(money.map(x=>x.amount),[-r.buyerPays,r.sellerGets]);
 const lockIndex=trace.findIndex(x=>x.sql.includes("pg_advisory_xact_lock(hashtext('v2so:'")&&x.args[0]?.[0]===f.buyerId);
 assert.ok(lockIndex>=0,'blocking buyer G16 advisory lock');
 assert.ok(trace.slice(0,lockIndex).some(x=>x.sql.includes('ORDER BY id FOR UPDATE')&&x.sql.includes('accounts')),'account locks precede album lock');
 t.diagnostic('NX94_FINANCE '+JSON.stringify({quality:pure.quality,seconds:r.seconds,price:r.buyerPays,wage:r.sellerGets,ledger:money.map(({source,amount})=>({source,amount})),copies:1,captureAt:f.b.shot.capturedAtMs,uploadedAt:source.authority.acceptedAtMs,completedAt:f.now}));
});

test('NX94 valid low quality scales G11 wage; quoted price never selects wage',async t=>{
 const high=await submitted(t),a=ok(await high.complete(high.o));
 const low=await submitted(t,{low:true}),b=ok(await low.complete(low.o));
 assert.equal(high.submission.quality,1.25);assert.equal(low.submission.quality,.8);
 assert.equal(a.buyerPays,b.buyerPays);assert.ok(b.sellerGets>0&&b.sellerGets<a.sellerGets);
 const input={sellerRank:'hoc_viec',seconds:b.seconds,quality:.8};
 const cheap=servicePay(tables.economy,'photo',{...input,quotedPrice:20000}),dear=servicePay(tables.economy,'photo',{...input,quotedPrice:60000});
 assert.equal(cheap.sellerGets,dear.sellerGets);assert.equal(cheap.buyerPays,20000);assert.equal(dear.buyerPays,60000);
 t.diagnostic('NX94_QUALITY '+JSON.stringify({high:{quality:1.25,wage:a.sellerGets},low:{quality:.8,wage:b.sellerGets},price:b.buyerPays}));
});

test('NX94 concurrent HTTP completion/replay and deletion cannot mint another buyer copy or wage',async t=>{
 const f=await submitted(t),replies=await Promise.all([1,2,3].map(()=>f.complete(f.o))),receipts=replies.map(ok);
 assert.equal(receipts.filter(x=>!x.replay).length,1);assert.equal((await f.finance()).rows.length,2);
 const id=destination(f.o.id);ok(await f.call(f.buyerId,'/v1/so/album/'+id,{requestId:randomUUID()},'DELETE'));
 assert.equal(ok(await f.complete(f.o)).replay,true);assert.equal(ok(await f.call(f.buyerId,'/v1/so/album')).photos.length,0);
 assert.equal((await f.finance()).rows.length,2);
});

test('NX94 photo pair allows two paid commissions per VN day then third quote/start is pair_cap',async t=>{
 const f=await fixture(t);
 for(let i=0;i<2;i++){
  const p=await f.prepare(),o=await f.order(p),events=photoLog(p.task),b=await f.upload(p,events);
  f.place(f.buyerId,sessions.get(f.sellerId).entity);ok(await f.submit(p,events,b.photoId));ok(await f.complete(o));
  f.time(f.now+1000);
 }
 const p=await f.prepare(),target=f.target(p),quote=ok(await f.service('quote',{kind:'photo',sellerId:f.sellerId,target}));
 assert.equal(quote.blocked,'pair_cap');assert.equal(quote.pairLeft,0);
 refused(await f.service('start',{kind:'photo',sellerId:f.sellerId,target,requestId:randomUUID()}),'pair_cap');
 assert.equal((await f.finance()).rows.filter(x=>x.source==='svc_wage').length,2);
});

test('NX94 forged score/shot or unposted photo never authorizes payment',async t=>{
 const f=await fixture(t),p=await f.prepare(),o=await f.order(p),events=photoLog(p.task),b=await f.upload(p,events);
 f.place(f.buyerId,sessions.get(f.sellerId).entity);
 const score=await f.submit(p,events,b.photoId,{quality:1.25});assert.equal(score.status,400);
 const forged=structuredClone(events);forged.find(e=>e.kind==='shot').payload.score=1.25;
 assert.equal((await f.submit(p,forged,b.photoId)).status,403);
 refused(await f.submit(p,events,randomUUID()),'photo_source_missing');
 refused(await f.complete(o));assert.equal((await f.finance()).rows.length,0);
});

for(const [name,options]of [
 ['owner',{otherOwner:true}],['mission',{mission:true}],
 ['before reservation',{edit:(s,p)=>s.capturedAtMs=p.acceptedAt-1}],
 ['after submission',{edit:(s,p,e)=>s.capturedAtMs=p.acceptedAt+e.at(-1).atMs+1}],
 ['capture clock mismatch',{edit:s=>s.capturedAtMs+=2001}],
 ['camera mismatch',{edit:s=>s.camera.x+=.03}],
])test('NX94 refuses source '+name+' and pays nothing',async t=>{
 const f=await fixture(t),p=await f.prepare(),o=await f.order(p),events=photoLog(p.task);
  const delay=name==='after submission'?events.at(-1).atMs-events.find(e=>e.kind==='shot').atMs:3000;
  const b=await f.upload(p,events,{owner:options.otherOwner?f.otherId:f.sellerId,edit:s=>options.edit?.(s,p,events),delay});
 if(options.mission)await db.query("UPDATE v2_so_album SET mission_id='so.photos.m_a' WHERE photo_id=$1",[b.photoId]);
 f.place(f.buyerId,sessions.get(f.sellerId).entity);
 refused(await f.submit(p,events,b.photoId),'photo_source_invalid');refused(await f.complete(o));
 assert.equal((await f.finance()).rows.length,0);
});

for(const [name,sql]of [
 ['image hash',"UPDATE v2_so_album SET image=image || decode('00','hex') WHERE photo_id=$1"],
 ['tile hash',"UPDATE v2_so_album SET tile=tile || decode('00','hex') WHERE photo_id=$1"],
 ['metadata',"UPDATE v2_so_album SET authority=jsonb_set(authority,'{hour}','15') WHERE photo_id=$1"],
 ['deleted','DELETE FROM v2_so_album WHERE photo_id=$1'],
])test('NX94 completion re-reads '+name+' after source binding',async t=>{
 const f=await submitted(t);await db.query(sql,[f.b.photoId]);refused(await f.complete(f.o));
 assert.equal((await f.finance()).rows.length,0);assert.equal((await f.row(f.p)).status,'accepted');
 assert.equal(ok(await f.call(f.buyerId,'/v1/so/album')).photos.length,0);
});

test('NX94 chosen scored shot must match the source, even when another shot is later',async t=>{
 const f=await submitted(t,{two:true,chosen:1});ok(await f.complete(f.o));
 const g=await fixture(t),p=await g.prepare(),o=await g.order(p),events=photoLog(p.task,{two:true,chosen:1}),b=await g.upload(p,events,{choose:2});
 g.place(g.buyerId,sessions.get(g.sellerId).entity);refused(await g.submit(p,events,b.photoId),'photo_source_invalid');
 refused(await g.complete(o));assert.equal((await g.finance()).rows.length,0);
});

async function fillBuyer(f,n){
 await db.query(`INSERT INTO v2_so_album(photo_id,account_id,captured_at_ms,shot,authority,image,tile)
  SELECT gen_random_uuid(),$1,captured_at_ms,shot,authority,image,tile FROM v2_so_album CROSS JOIN generate_series(1,$3) WHERE photo_id=$2`,[f.buyerId,f.b.photoId,n]);
}
test('NX94 current capacity 100: full album refuses and a freed slot admits exactly one copy',async t=>{
 const f=await submitted(t);await fillBuyer(f,100);refused(await f.complete(f.o),'album_full');assert.equal((await f.finance()).rows.length,0);
 const album=ok(await f.call(f.buyerId,'/v1/so/album'));assert.equal(album.photos.length,100);
 ok(await f.call(f.buyerId,'/v1/so/album/'+album.photos[0].id,{requestId:randomUUID()},'DELETE'));
 ok(await f.complete(f.o));assert.equal(ok(await f.call(f.buyerId,'/v1/so/album')).photos.length,100);
});

test('NX94 duplicate deterministic destination refuses before payment or proof consumption',async t=>{
 const f=await submitted(t),id=destination(f.o.id);
 await db.query('INSERT INTO v2_so_album SELECT $1,$2,captured_at_ms,shot,authority,image,tile,NULL FROM v2_so_album WHERE photo_id=$3',[id,f.buyerId,f.b.photoId]);
 refused(await f.complete(f.o),'photo_destination_exists');assert.equal((await f.finance()).rows.length,0);assert.equal((await f.row(f.p)).status,'accepted');
 await db.query('DELETE FROM v2_so_album WHERE photo_id=$1',[id]);ok(await f.complete(f.o));
});

test('NX94 ledger failure after delivery rolls back copied album, consumed proof, receipt and all money',async t=>{
 const f=await submitted(t),before=await f.row(f.p),id=destination(f.o.id);
 failLedger={photoId:id,taskId:f.p.taskId};refused(await f.complete(f.o),'nx94_ledger_failure');failLedger=false;
 assert.deepEqual(rollbackWitness,{copies:1,task_status:'done'},'fault is after album delivery and consumption');
 assert.deepEqual(await f.row(f.p),before);assert.equal((await f.finance()).rows.length,0);
 assert.equal(await db.one('SELECT photo_id FROM v2_so_album WHERE photo_id=$1',[id]),null);
 assert.equal(await db.one('SELECT order_id FROM v2_service_log WHERE order_id=$1',[f.o.id]),null);
 assert.equal((await db.one('SELECT status FROM v2_service_order WHERE id=$1',[f.o.id])).status,'open');
 ok(await f.complete(f.o));assert.equal((await f.finance()).rows.length,2);
 t.diagnostic('NX94_ROLLBACK '+JSON.stringify({observedBeforeFault:rollbackWitness,committedCopiesAfterFault:0,committedPaymentsAfterFault:0,retryCopies:1}));
});

test('NX94 original G16 receipt rejects image mutation before work binding and an unvalidated row',async t=>{
 for(const alteration of ['hash','receipt']){
  const f=await fixture(t),p=await f.prepare(),o=await f.order(p),events=photoLog(p.task),b=await f.upload(p,events);
  if(alteration==='hash')await db.query("UPDATE v2_so_album SET image=image || decode('00','hex') WHERE photo_id=$1",[b.photoId]);
  else await db.query('DELETE FROM v2_so_receipt WHERE photo_id=$1',[b.photoId]);
  f.place(f.buyerId,sessions.get(f.sellerId).entity);refused(await f.submit(p,events,b.photoId),'photo_source_invalid');
  refused(await f.complete(o));assert.equal((await f.finance()).rows.length,0);
 }
});

test('NX94 source binding replay is immutable and a failure between kernel submit and binding pays nothing',async t=>{
 const f=await fixture(t),p=await f.prepare(),o=await f.order(p),events=photoLog(p.task),b=await f.upload(p,events);
 f.place(f.buyerId,sessions.get(f.sellerId).entity);
 const tx=db.tx;let fault=true;
 db.tx=(fn,...args)=>tx(q=>fn({...q,query:(sql,...params)=>{
  if(fault&&sql.includes('SET settlement_context=$3'))throw Object.assign(Error('nx94_binding_failure'),{status:409});
  return q.query(sql,...params);
 }}),...args);
 try{refused(await f.submit(p,events,b.photoId),'nx94_binding_failure');}finally{db.tx=tx;fault=false;}
 const unbound=await f.row(p);assert.ok(unbound.evaluation.valid);assert.equal(unbound.settlement_context.photoBinding,undefined);
 refused(await f.complete(o),'photo_unbound');assert.equal((await f.finance()).rows.length,0);
 const repaired=ok(await f.submit(p,events,b.photoId));assert.equal(repaired.replay,true);
 const bound=await f.row(p),binding=bound.settlement_context.photoBinding;
 assert.equal(binding.imageSha256,hash(jpeg()));assert.equal(binding.tileSha256,hash(jpeg(160,160)));
 assert.equal(binding.taskId,p.taskId);assert.equal(binding.orderId,o.id);assert.equal(binding.photoId,b.photoId);
 const same=await Promise.all([1,2].map(()=>f.submit(p,events,b.photoId)));assert.ok(same.every(r=>ok(r).replay));
 assert.deepEqual((await f.row(p)).settlement_context,bound.settlement_context);
 refused(await f.submit(p,events,randomUUID()),'idempotency_conflict');ok(await f.complete(o));
});

test('NX94 timestamp tolerates G16 future allowance but never replaces capture with encoding completion',async t=>{
 for(const delta of [-2000,2000,2001,25000]){
  const f=await fixture(t),p=await f.prepare(),o=await f.order(p),events=photoLog(p.task),b=await f.upload(p,events,{delay:25000,edit:s=>s.capturedAtMs+=delta});
  f.place(f.buyerId,sessions.get(f.sellerId).entity);
  const result=await f.submit(p,events,b.photoId);
  if(Math.abs(delta)<=catalog.pages.layout.rules.api.captureFutureMs){ok(result);ok(await f.complete(o));}
  else {refused(result,'photo_source_invalid');refused(await f.complete(o));assert.equal((await f.finance()).rows.length,0);}
 }
});

test('NX94 solo twin uses the identical G6 photo task/scorer, G16 validation and 100-photo capacity; commissions stay online',async()=>{
 const ctx={canPlay:true,age:'18+',accountCreatedAt:startTime-7*86400000,playedMinutesToday:0,jobIdleMs:0,position:{x:0,z:0}};
 for(const low of [false,true]){
  let now=startTime;
  const store=createMemorySoloStore(),solo=createSoloJobs4({store,tables,plugins:[photoPlugin],now:()=>now,rng:()=>94/0x100000000});
  const offer=solo.offers('solo',ctx).find(o=>o.jobId==='chup_anh');assert.equal(offer.available,true);
  const task=photoPlugin.makeTask(offer.seed,offer.rank,{...ctx,gameHour:10,nowMs:startTime});assert.deepEqual(offer.task,task);
  const events=photoLog(task,{low}),expected=host.evaluate({jobId:'chup_anh',task,events,elapsedS:events.at(-1).atMs/1000});
  solo.accept('solo',{taskId:offer.taskId,reqId:1},ctx);now+=events.at(-1).atMs;
  const result=solo.finish('solo',{taskId:offer.taskId,reqId:2,events},ctx);
  assert.equal(result.quality,expected.quality);assert.equal(result.verifiedMinutes,expected.verifiedMinutes);assert.equal(result.valid,true);
  assert.equal(result.quality,low?.8:1.25);
  assert.equal(typeof solo.prepare,'undefined');assert.equal(typeof solo.quote,'undefined');
 }
 // Inject only the IDB driver: real G16 solo code owns validation, authority,
 // capacity, atomic photo/bytes/receipt storage and replay.
 let now=startTime,position={x:0,z:0};
 const album=createIndexedAlbum({indexedDB:memoryIndexedDb()});
 const api=createSoloSo({store:createMemorySoloStore(),catalog,now:()=>now,position:()=>position,hour:()=>10,weather:()=>({state:'clear',precipitation:0}),albumStore:album});
 const task=photoPlugin.makeTask(94,'hoc_viec',{gameHour:10}),events=photoLog(task),event=events.find(e=>e.kind==='shot');
 const {version,ordinal,...geometry}=structuredClone(decodeShot(event.payload));
 const shot={...geometry,capturedAtMs:startTime,landmarkId:null,tags:[]};position=shot.camera;
 const body=()=>({requestId:randomUUID(),photoId:randomUUID(),shot:structuredClone(shot),image:jpeg().toString('base64'),tile:jpeg(160,160).toString('base64')});
 assert.doesNotThrow(()=>validateCommand('albumPost',body(),catalog));
 const invalid=body();invalid.image='Zm9yZ2Vk';assert.equal((await api.albumPost(invalid)).error,'invalid_so_image');
 const expired=body();expired.shot.capturedAtMs=now-90001;assert.equal((await api.albumPost(expired)).error,'invalid_request');
 const far=body();far.shot.camera.x+=9;assert.equal((await api.albumPost(far)).error,'position_unavailable');
 now+=25000;const first=body();assert.equal((await api.albumPost(first)).ok,true);
 assert.equal((await album.get('solo',first.photoId)).data.photo.capturedAtMs,startTime,'delayed encoding keeps shutter time');
 assert.deepEqual(Buffer.from(await (await api.albumImage(first.photoId)).data.arrayBuffer()),jpeg());
 for(let i=1;i<100;i++)assert.equal((await api.albumPost(body())).ok,true);
 assert.equal((await api.albumPost(body())).error,'album_full');assert.equal((await api.albumList()).data.photos.length,100);
 assert.equal((await api.albumPost(first)).ok,true);assert.equal(typeof api.quote,'undefined');assert.equal(typeof api.prepare,'undefined');
 api.dispose();album.close();
});
