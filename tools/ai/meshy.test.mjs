// Offline tests only. Temporary artifacts are retained; no filesystem deletion.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {makeClient,estimateCredits,sanitizeParams,ledgerState,BANNED,validateArchive,sealArchiveFromReceipt} from './meshy.mjs';
const params={ai_model:'meshy-7.1',geometry_resolution:'4k',texture_resolution:'8k',image_url:'data:image/png;base64,AAAA'};
function fixture(fetchFn, options={}) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'meshy-offline-'));
  const keyFile=path.join(root,'test-key.txt');fs.writeFileSync(keyFile,'offline-placeholder');
  return {root,client:makeClient({root,keyFile,fetchFn,lockPort:19799,...options})};
}
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json'}});
test('documented estimates reject budget understatement and empty animation batches',()=>{
  assert.equal(estimateCredits('/openapi/v1/image-to-3d',params),40);
  assert.equal(estimateCredits('/openapi/v1/image-to-3d',{geometry_resolution:'standard'}),30);
  assert.equal(estimateCredits('/openapi/v1/image-to-3d',{ultra_mode:true}),35);
  assert.equal(estimateCredits('/openapi/v1/multi-image-to-3d',{...params,geometry_resolution:'2k'}),40);
  assert.equal(estimateCredits('/openapi/v1/animations',{action_ids:[0,1,2,3]}),12);
  assert.throws(()=>estimateCredits('/openapi/v1/animations',{action_ids:[]}));
  assert.throws(()=>estimateCredits('/openapi/v1/unknown',{}));
});
test('same banned expression as oa_image, data images only, secrets blocked',()=>{
  const source='C:/Users/Admin/hp-world-work/dot3q/wt/tools/ai/oa_image.mjs';
  if(fs.existsSync(source))assert.equal(fs.readFileSync(source,'utf8').split(/\r?\n/).find(line=>line.startsWith('export const BANNED = ')),`export const BANNED = ${BANNED};`);
  assert(BANNED.test('in the style of'));
  assert.throws(()=>sanitizeParams({texture_prompt:'Nike shirt'}));
  assert.throws(()=>sanitizeParams({image_url:'https://example.com/image.png'}));
  assert.throws(()=>sanitizeParams({prompt:'sk-'+ 'a'.repeat(30)}));
  assert.deepEqual(sanitizeParams(params),params);
});
test('ledger counts reservations once; failed task refund replaces estimate',()=>{
  const rows=[{event:'reserved',reservation:'a',estimate:40},{event:'created',reservation:'a',task_id:'one'},{event:'observed',reservation:'a',consumed_credits:40},{event:'observed',reservation:'a',consumed_credits:40},{event:'reserved',reservation:'b',estimate:5}];
  assert.equal(ledgerState(rows).used,45);assert.equal(ledgerState(rows).uncertain.length,1);
  rows.push({event:'observed',reservation:'a',consumed_credits:0,status:'IN_PROGRESS'});assert.equal(ledgerState(rows).used,45);
  rows.push({event:'terminal',reservation:'a',consumed_credits:0,status:'FAILED'});assert.equal(ledgerState(rows).used,5);
});
test('checks balance before POST, no send above per-call/run caps, archives all URL formats without authorization',async()=>{
  const calls=[];
  const {root,client}=fixture(async(url,options)=>{
    calls.push([url,options]);
    if(url.endsWith('/balance'))return json({balance:3100});
    if(options?.method==='POST')return json({result:'one'});
    if(url.includes('api.meshy.ai'))return json({id:'one',status:'SUCCEEDED',consumed_credits:40,model_urls:{glb:'https://assets.example/model.glb',fbx:'https://assets.example/model.fbx'},texture_urls:[{base_color:'https://assets.example/color.png'}],animation:{walk:'https://assets.example/walk.fbx'}});
    assert.equal(options?.headers,undefined);return new Response(new Uint8Array([1,2,3]));
  });
  await assert.rejects(client.createTask('/openapi/v1/image-to-3d',params,{maxCredits:39}));assert.equal(calls.length,0);
  const h=await client.createTask('/openapi/v1/image-to-3d',params,{tag:'test'});
  assert(calls[0][0].endsWith('/balance'));assert.equal(calls[1][1].method,'POST');
  const done=await client.waitTask(h);assert.equal(done.files.length,4);assert(done.files.every(f=>fs.statSync(f).size===3));
  await assert.rejects(client.createTask('/openapi/v1/image-to-3d',params,{runCap:79}));
  const log=fs.readFileSync(path.join(root,'spend.jsonl'),'utf8');assert(!log.includes('offline-placeholder'));assert(!log.includes('base64,AAAA'));assert.equal(client.state().used,40);
  const terminal=log.trim().split('\n').map(JSON.parse).find(r=>r.event==='terminal');
  assert.equal(terminal.task_id,'one');assert.equal(terminal.endpoint,h.endpoint);assert.equal(terminal.params.image_url.data_uri,true);assert.equal(terminal.params.image_url.sha256.length,64);assert.equal(terminal.consumed_credits,40);assert.equal(terminal.tag,'test');assert.equal(terminal.status,'SUCCEEDED');assert(terminal.at);assert(Number.isFinite(terminal.duration_ms));
});
test('uncertain POST reserves budget, is never resent, blocks all further creation',async()=>{
  let posts=0;
  const {client}=fixture(async(url,options)=>{
    if(url.endsWith('/balance'))return json({balance:3100});
    if(options.method==='POST'){posts++;throw Error('simulated timeout');}
    throw Error('unexpected request');
  });
  await assert.rejects(client.createTask('/openapi/v1/image-to-3d',params));
  assert.equal(posts,1);assert.equal(client.state().used,40);assert.equal(client.state().uncertain.length,1);
  await assert.rejects(client.createTask('/openapi/v1/image-to-3d',params));assert.equal(posts,1);
});
test('GET network retries and Retry-After applies before the subsequent POST',async()=>{
  let reads=0,posts=0;const waits=[];
  const {client}=fixture(async(url,options)=>{
    if(url.endsWith('/balance')) {
      if(reads++===0)throw Error('connection reset');
      return new Response(JSON.stringify({balance:3100}),{headers:{'Retry-After':'2'}});
    }
    if(options.method==='POST'){posts++;assert(waits.some(ms=>ms>=1900&&ms<=2000));return json({result:'one'});}
    throw Error('Unexpected call');
  },{sleepFn:async ms=>{waits.push(ms);}});
  await client.createTask('/openapi/v1/image-to-3d',params);assert.equal(reads,2);assert.equal(posts,1);assert(waits.includes(10000));
});
test('server error POST is not retried and keeps conservative credit reservation',async()=>{
  let posts=0;
  const {client}=fixture(async(url,options)=>url.endsWith('/balance')?json({balance:3100}):(posts++,json({},503)),{sleepFn:async()=>{}});
  await assert.rejects(client.createTask('/openapi/v1/image-to-3d',params));assert.equal(posts,1);assert.equal(client.state().used,40);assert.equal(client.state().uncertain.length,1);
});
test('FAILED refunds are zero; CANCELED retains estimate unless API confirms actual cost',async()=>{
  for(const status of ['FAILED','CANCELED']) {
    const {client}=fixture(async(url,options)=>url.endsWith('/balance')?json({balance:3100}):options.method==='POST'?json({result:'one'}):json({id:'one',status}));
    const handle=await client.createTask('/openapi/v1/image-to-3d',params);
    await assert.rejects(client.waitTask(handle));assert.equal(client.state().used,status==='FAILED'?0:40);
  }
});
test('concurrent creates cannot both pass the remaining credit cap',async()=>{
  let posts=0;
  const {client}=fixture(async(url,options)=>url.endsWith('/balance')?json({balance:3100}):options.method==='POST'?(posts++,json({result:'one'})):json({}));
  const results=await Promise.allSettled([client.createTask('/openapi/v1/remesh',{}, {tag:'first',maxCredits:5,runCap:5}),client.createTask('/openapi/v1/remesh',{}, {tag:'second',maxCredits:5,runCap:5})]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(posts,1);assert.equal(client.state().used,5);
});
test('concurrent archival deduplicates downloads and confines dot tags to output root',async()=>{
  let assets=0;
  const {root,client}=fixture(async(url,options)=>{assets++;assert.equal(options.headers,undefined);await new Promise(r=>setTimeout(r,5));return new Response(new Uint8Array([4,5,6]));});
  const task={id:'same',model_urls:{glb:'https://assets.example/a.glb'}};
  const [a,b]=await Promise.all([client.downloadTask(task,{tag:'..',id:'..'}),client.downloadTask(task,{tag:'..',id:'..'})]);
  assert.deepEqual(a,b);assert.equal(assets,1);assert(path.resolve(a[0]).startsWith(path.resolve(root,'out')+path.sep));
});
test('recovery cannot adopt an older unrelated task to release an uncertain reservation',async()=>{
  const reservedAt=Date.now()-65000;
  const {root,client}=fixture(async()=>json([{id:'old',created_at:reservedAt-86400000},{id:'correct',created_at:reservedAt+1000}]));
  fs.writeFileSync(path.join(root,'spend.jsonl'),JSON.stringify({at:new Date(reservedAt).toISOString(),reserved_at:new Date(reservedAt).toISOString(),event:'reserved',reservation:'r',endpoint:'/openapi/v1/image-to-3d',estimate:40,tag:'test'})+'\n'+JSON.stringify({at:new Date(reservedAt+1000).toISOString(),event:'uncertain',reservation:'r'})+'\n');
  await assert.rejects(client.recover('r','old'));assert.equal(client.state().uncertain.length,1);
  const h=await client.recover('r','correct');assert.equal(h.id,'correct');assert.equal(client.state().used,40);assert.equal(client.state().uncertain.length,0);
});
test('canonical cached recording makes zero requests; read-only reconciliation fetches one task and no assets',async()=>{
  let calls=0;
  const {client}=fixture(async(url,options)=>{
    calls++;
    if(url.endsWith('/balance'))return json({balance:3100});
    if(options.method==='POST')return json({result:'one'});
    return json({id:'one',status:'SUCCEEDED',consumed_credits:40,model_urls:{glb:'https://assets.example/model.glb'}});
  });
  const h=await client.createTask('/openapi/v1/image-to-3d',params);
  const before=calls;
  const cached=client.recordTask(h,{id:'one',status:'SUCCEEDED',consumed_credits:40});
  assert.equal(calls,before);assert.equal(cached.event,'terminal');assert.equal(client.state().used,40);
  assert.throws(()=>client.recordTask(h,{id:'wrong',status:'SUCCEEDED',consumed_credits:0}));
  const reconciled=await client.reconcile(h);assert.equal(calls,before+1);assert.equal(reconciled.task_id,h.id);assert.equal(client.state().used,40);
  assert.throws(()=>client.recordTask(h,{id:'one',status:'IN_PROGRESS'}));
});
test('same-tag concurrent intent deduplicates atomically; changed parameters or endpoint cannot reuse tag',async()=>{
  let posts=0,reads=0;
  const {client}=fixture(async(url,options)=>url.endsWith('/balance')?(reads++,json({balance:3100})):options.method==='POST'?(posts++,json({result:'one'})):json({}));
  const reordered=Object.fromEntries(Object.entries(params).reverse());
  const handles=await Promise.all([client.createTask('/openapi/v1/image-to-3d',params,{tag:'same'}),client.createTask('/openapi/v1/image-to-3d',reordered,{tag:'same'})]);
  assert.deepEqual(handles[0],handles[1]);assert.equal(posts,1);assert.equal(reads,1);assert.equal(client.state().used,40);
  assert.equal(client.validateHandle(handles[0],'/openapi/v1/image-to-3d',reordered),true);
  assert.throws(()=>client.validateHandle(handles[0],'/openapi/v1/image-to-3d',{...params,texture_resolution:'4k'}));
  assert.throws(()=>client.validateHandle({...handles[0],id:'wrong'},'/openapi/v1/image-to-3d',params));
  await assert.rejects(client.createTask('/openapi/v1/image-to-3d',{...params,texture_resolution:'4k'},{tag:'same'}));
  await assert.rejects(client.createTask('/openapi/v1/remesh',params,{tag:'same'}));assert.equal(posts,1);
});
test('in-progress observed costs cannot release a reservation; only terminal actual cost may reduce it',()=>{
  const rows=[{event:'reserved',reservation:'r',estimate:40},{event:'observed',reservation:'r',status:'PENDING',consumed_credits:0}];
  assert.equal(ledgerState(rows).used,40);
  rows.push({event:'observed',reservation:'r',status:'IN_PROGRESS',consumed_credits:5});assert.equal(ledgerState(rows).used,40);
  rows.push({event:'terminal',reservation:'r',status:'SUCCEEDED',consumed_credits:30});assert.equal(ledgerState(rows).used,30);
});
test('archive manifests catch tampering; unmanifested existing assets are fetched again safely',async()=>{
  let reads=0;
  const {client}=fixture(async(url,options)=>{reads++;assert.equal(options.headers,undefined);return new Response(new Uint8Array([1,2,3]),{headers:{'Content-Length':'3'}});});
  const task={id:'asset',status:'SUCCEEDED',model_urls:{glb:'https://assets.example/a.glb'}};
  const files=await client.downloadTask(task,{tag:'archive'});assert(validateArchive(files));assert.equal(reads,1);
  const manifest=path.join(path.dirname(files[0]),'archive-manifest.json');
  const record=JSON.parse(fs.readFileSync(manifest,'utf8')).files[path.basename(files[0])];assert.equal(record.bytes,3);assert.equal(record.sha256.length,64);assert.equal(record.length_verified,true);
  fs.writeFileSync(files[0],new Uint8Array([9,9,9]));assert.equal(validateArchive(files),false);
  await client.downloadTask(task,{tag:'archive'});assert.equal(reads,2);assert(validateArchive(files));
  fs.renameSync(manifest,manifest+'.retained');assert.equal(validateArchive(files),false);
  await client.downloadTask(task,{tag:'archive'});assert.equal(reads,3);assert(validateArchive(files));
  await client.downloadTask(task,{tag:'archive'});assert.equal(reads,3);
});
test('short response keeps a unique partial and never promotes a final asset',async()=>{
  const {root,client}=fixture(async()=>new Response(new Uint8Array([1,2,3]),{headers:{'Content-Length':'5'}}));
  await assert.rejects(client.downloadTask({id:'short',model_urls:{glb:'https://assets.example/a.glb'}},{tag:'short'}),/Content-Length mismatch/);
  const dir=path.join(root,'out','short','short');
  const names=fs.readdirSync(dir);assert(names.some(n=>/\.glb\..+\.part$/.test(n)));assert(!names.some(n=>n.endsWith('.glb')));assert(!names.includes('archive-manifest.json'));
});
test('completed-receipt migration is offline, rejects incomplete/mismatched receipts, then detects truncation',()=>{
  const {root}=fixture(()=>{throw Error('No API calls permitted');});
  const dir=path.join(root,'legacy');fs.mkdirSync(dir);
  const file=path.join(dir,'model.glb');fs.writeFileSync(file,new Uint8Array([1,2,3]));
  fs.writeFileSync(path.join(dir,'files.json'),JSON.stringify([file]));
  fs.writeFileSync(path.join(dir,'task.json'),JSON.stringify({id:'legacy',status:'SUCCEEDED'}));
  const task={id:'legacy',status:'SUCCEEDED',files:[file]};
  assert.equal(validateArchive(task.files),false);
  assert.throws(()=>sealArchiveFromReceipt({...task,status:'IN_PROGRESS'}));
  assert.throws(()=>sealArchiveFromReceipt({...task,id:'wrong'}));
  assert.throws(()=>sealArchiveFromReceipt({...task,files:[file,path.join(dir,'missing.fbx')]}));
  const migrated=sealArchiveFromReceipt(task);assert.equal(migrated[0].source,'migrated-completed-receipt');assert.equal(migrated[0].length_verified,false);assert(validateArchive(task.files));
  const manifestPath=path.join(dir,'archive-manifest.json');const originalManifest=fs.readFileSync(manifestPath,'utf8');
  assert.deepEqual(sealArchiveFromReceipt(task),migrated);assert.equal(fs.readFileSync(manifestPath,'utf8'),originalManifest);
  fs.writeFileSync(file,new Uint8Array([1]));assert.equal(validateArchive(task.files),false);
  assert.throws(()=>sealArchiveFromReceipt(task),/cannot reseal/);assert.equal(fs.readFileSync(manifestPath,'utf8'),originalManifest);
});

test('prime pricing and retarget selectors cannot understate spending',()=>{
 assert.equal(estimateCredits('/openapi/v1/text-to-motion',{mode:'prime',duration:3,prompt:'Run in place'}),10);
 assert.equal(estimateCredits('/openapi/v1/text-to-motion',{mode:'swift',duration:2.5,prompt:'Walk'}),3);
 for(const p of [{mode:'prime',duration:2.1,prompt:'Walk'},{mode:'unknown',duration:3,prompt:'Walk'},{mode:'prime',duration:3,prompt:' '}])assert.throws(()=>estimateCredits('/openapi/v1/text-to-motion',p));
 assert.equal(estimateCredits('/openapi/v1/animations',{motion_task_id:'motion'}),3);
 for(const p of [{motion_task_id:''},{motion_task_id:'motion',action_ids:[1]},{action_id:1,action_ids:[2]}])assert.throws(()=>estimateCredits('/openapi/v1/animations',p));
});
