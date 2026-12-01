import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
async function implementation(name){
  let value;try{value=await import(new URL('../../'+name,import.meta.url));}catch(error){
    assert.fail('I1e implementation required: '+name+' ('+error.code+')');
  }return value;
}
const fixture=()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-build-test-')),repo=path.join(dir,'source');
  fs.mkdirSync(repo);
  const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  const write=(p,s)=>{const f=path.join(repo,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);};
  git('init','-q');git('config','user.name','I1e fixture');git('config','user.email','fixture@example.invalid');
  const glb=Buffer.alloc(64);glb.writeUInt32LE(0x46546c67);glb.writeUInt32LE(2,4);glb.writeUInt32LE(64,8);
  write('assets/a.glb',glb);write('assets_lite/a.glb',glb);git('add','-A');git('commit','-qm','asset fixture');
  const pin=git('rev-parse','HEAD');git('rm','-rq','assets','assets_lite');
  write('index.html','<!doctype html><html><body><script type="module" src="js/main.js"></script></body></html>');
  write('js/main.js',"import './assets.js'; import './world.js'; import './vehicles.js';\n");
  write('js/world.js',"export const urls=['assets/a.glb'];\n");write('js/vehicles.js','export const vehicles=[];\n');
  write('js/glbparts.js','export const GLB_PART_BYTES=1000;\n');
  write('js/assets.js',`const ASSETS_SHA = '${pin}'; const OVERSIZE=new Set([]); export const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb')); export const urls=[ASSETS_SHA,OVERSIZE];\n`);
  write('content/v2/jobs.json','{"version":1}');write('assets/v2/test.svg','<svg xmlns="http://www.w3.org/2000/svg"/>');
  write('css/v2/kit.css','body{color:#111}');write('lib/decoder.wasm',Buffer.from([0,97,115,109,1,0,0,0]));
  const manifest={include:[{glob:'index.html'},{glob:'js/**/*.js'}]};write('tools/pages_manifest.json',JSON.stringify(manifest));
  git('add','-A');git('commit','-qm','source fixture');
  return {dir,repo,write,git,manifest,cleanup:()=>fs.rmSync(dir,{recursive:true,force:true})};
};
const overlay={version:1,include:[{glob:'content/v2/**/*.json'},{glob:'assets/v2/**/*.svg'},{glob:'css/v2/*.css'},{glob:'lib/**/*.wasm'}],required:['content/v2/jobs.json','css/v2/kit.css','lib/decoder.wasm']};
function pendingInputs(dir){
  const inputs=path.join(dir,'inputs');fs.mkdirSync(inputs);
  const i1Files=path.join(inputs,'I1_FILES.txt');fs.writeFileSync(i1Files,'PENDING: host provenance not supplied\n');
  fs.writeFileSync(path.join(inputs,'I1_FILES.json'),JSON.stringify({status:'PENDING',i1Pre:null,tags:[]}));
  fs.writeFileSync(path.join(inputs,'SHA256SUMS'),'');
  for(const name of ['DISPATCH.md','check.mjs','CONTRACTS.json'])fs.writeFileSync(path.join(inputs,name),'fixture');
  return {i1Files,inputs};
}

test('I1e overlay adds real content, kit and wasm without changing public plan or its policy',async t=>{
  const {planI1InternalBuild}=await implementation('tools/v2/internal_build.mjs');
  const {planBuild}=await import('../../tools/build_pages.mjs');const f=fixture();t.after(f.cleanup);
  const options={repo:f.repo,date:new Date(0)},before=planBuild(options);
  const actual=planI1InternalBuild({...options,overlay});
  assert.deepEqual(actual.errors,[]);assert.ok(actual.plan.some(e=>e.path==='content/v2/jobs.json'));
  assert.ok(actual.plan.some(e=>e.path==='lib/decoder.wasm'&&e.kind==='bin'));
  assert.deepEqual(planBuild(options).plan,before.plan);assert.deepEqual(planBuild(options).errors,before.errors);
  assert.equal(before.plan.some(e=>e.path.startsWith('content/v2/')),false);
  assert.equal(fs.readFileSync(path.join(f.repo,'tools/pages_manifest.json'),'utf8'),JSON.stringify(f.manifest));
});

test('I1e refuses missing resources, forbidden payload and provenance violations',async t=>{
  const {planI1InternalBuild}=await implementation('tools/v2/internal_build.mjs');const f=fixture();t.after(f.cleanup);
  assert.match(planI1InternalBuild({repo:f.repo,overlay:{...overlay,required:[...overlay.required,'content/v2/missing.json']}}).errors.join('\n'),/missing.json/);
  f.write('content/v2/leak.json','{"source":"Street View"}');f.git('add','-A');f.git('commit','-qm','unsafe fixture');
  assert.match(planI1InternalBuild({repo:f.repo,overlay}).errors.join('\n'),/Street View/);
  assert.throws(()=>planI1InternalBuild({repo:f.repo,overlay:{...overlay,deny:[]}}),/overlay/);
  assert.throws(()=>planI1InternalBuild({repo:f.repo,overlay:{...overlay,include:[{glob:'server/**'}]}}),/overlay/);
});

test('I1e exact pinned public refusals pass; a new refusal, duplicate or required gap still aborts',async t=>{
  const {planI1InternalBuild,buildI1Internal,makeI1BaseRefusals,partitionI1Refusals}=await implementation('tools/v2/internal_build.mjs');
  const {planBuild}=await import('../../tools/build_pages.mjs');const f=fixture();t.after(f.cleanup);
  f.write('js/old.js',"export const device='iPhone';");f.git('add','-A');f.git('commit','-qm','baseline refusal fixture');
  const options={repo:f.repo,date:new Date(0)},before=planBuild(options),baseRefusals=makeI1BaseRefusals(before.errors);
  assert.ok(baseRefusals.count>0);const checked={...overlay,baseRefusals};
  const a=planI1InternalBuild({...options,overlay:checked});assert.deepEqual(a.errors,[]);
  assert.equal(a.tolerated_base_refusals.count,before.errors.length);
  assert.deepEqual(planBuild(options).plan,before.plan);assert.deepEqual(planBuild(options).errors,before.errors);
  assert.equal(partitionI1Refusals([...before.errors,...before.errors],baseRefusals).errors.length,before.errors.length);
  assert.throws(()=>partitionI1Refusals(before.errors,{...baseRefusals,sha256:'0'.repeat(64)}),/hash_mismatch/);
  const out=path.join(f.dir,'tolerated');const built=buildI1Internal({...options,overlay:checked,out});
  assert.equal(built.receipt.tolerated_base_refusals.count,baseRefusals.count);
  f.write('js/new.js',"export const device='iPhone';");f.git('add','-A');f.git('commit','-qm','new refusal fixture');
  assert.throws(()=>buildI1Internal({...options,overlay:checked,out:path.join(f.dir,'new')}),e=>e.errors.some(s=>s.includes('js/new.js')));
  assert.ok(!fs.existsSync(path.join(f.dir,'new')));
  assert.match(planI1InternalBuild({...options,overlay:{...checked,required:['content/v2/absent.json']}}).errors.join('\n'),/required_missing/);
});

test('I1e attached GLBs require an externally pinned manifest and exact bytes',async t=>{
  const {planI1InternalBuild,buildI1Internal}=await implementation('tools/v2/internal_build.mjs');
  const {createHash}=await import('node:crypto'),hash=b=>createHash('sha256').update(b).digest('hex');
  const f=fixture();t.after(f.cleanup);
  for(const file of ['tools/release_ban.json','js/lm/registry.js'])f.write(file,fs.readFileSync(path.join(root,file)));
  const old=fs.readFileSync(path.join(f.repo,'js/assets.js'),'utf8');f.write('js/assets.js',old.replace(/ASSETS_SHA = '[a-f0-9]+'/,'ASSETS_SHA = '+"'"+'e'.repeat(40)+"'"));
  f.git('add','-A');f.git('commit','-qm','missing storage fixture');
  const glb=Buffer.alloc(64);glb.writeUInt32LE(0x46546c67);glb.writeUInt32LE(2,4);glb.writeUInt32LE(64,8);f.write('assets_lite/a.glb',glb);
  const manifest={version:1,quality:'lite',assetsSha:'e'.repeat(40),files:[{path:'assets_lite/a.glb',bytes:glb.length,sha256:hash(glb)}]};
  const assetHashes=path.join(f.dir,'attached.json');fs.writeFileSync(assetHashes,JSON.stringify(manifest));
  const assetHashesSha256=hash(fs.readFileSync(assetHashes)),options={repo:f.repo,overlay,assetHashes,assetHashesSha256};
  const p=planI1InternalBuild(options);
  assert.ok(!p.errors.some(e=>e.startsWith('ASSETS_SHA')));assert.equal(p.assetFallback.verifiedFiles,1);
  // A missing full twin is still a real reference refusal; fallback never tolerates it.
  assert.ok(p.errors.some(e=>e.includes('assets/a.glb')));
  assert.throws(()=>planI1InternalBuild({...options,assetHashesSha256:'0'.repeat(64)}),/manifest_hash_mismatch/);
  glb[20]=1;f.write('assets_lite/a.glb',glb);
  assert.throws(()=>buildI1Internal({...options,out:path.join(f.dir,'bad-asset')}),e=>e.errors.some(s=>s.includes('asset_hash_mismatch')));
  assert.match(planI1InternalBuild({repo:f.repo,overlay}).errors.join('\n'),/asset_hash_manifest_required/);
});

test('I1e only writes a fresh explicit evidence directory, preserving existing paths',async t=>{
  const {buildI1Internal}=await implementation('tools/v2/internal_build.mjs');const f=fixture();t.after(f.cleanup);
  const evRoot=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-ev-'));t.after(()=>fs.rmSync(evRoot,{recursive:true,force:true}));const out=path.join(evRoot,'test-build');t.after(()=>{fs.rmSync(out,{recursive:true,force:true});fs.rmSync(out+'.build.json',{force:true});});
  assert.throws(()=>buildI1Internal({repo:f.repo,overlay}),/explicit/);
  assert.throws(()=>buildI1Internal({repo:f.repo,overlay,out:'relative/out'}),/absolute/);
  assert.throws(()=>buildI1Internal({repo:f.repo,overlay,out:path.join(f.repo,'out')}),/outside_repo/);
  assert.throws(()=>buildI1Internal({repo:f.repo,overlay,out:path.join(root,'out')}),/outside_repo/);
  assert.throws(()=>buildI1Internal({repo:f.repo,overlay,out:path.join(evRoot,'dist')}),/site_output/);
  const built=buildI1Internal({repo:f.repo,overlay,out,date:new Date(0)});
  assert.deepEqual(built.errors,[]);assert.ok(fs.readFileSync(path.join(out,'lib/decoder.wasm')).equals(Buffer.from([0,97,115,109,1,0,0,0])));
  const index=fs.readFileSync(path.join(out,'index.html'));assert.throws(()=>buildI1Internal({repo:f.repo,overlay,out}),/fresh/);
  assert.ok(fs.readFileSync(path.join(out,'index.html')).equals(index));
});

test('I1e loopback serve redirects only root requests without a v2 query and serves exact source bytes',async t=>{
  const {startI1InternalServe}=await implementation('tools/v2/internal_serve.mjs');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-serve-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const html=Buffer.from('<!doctype html>\r\n<body>Fixture</body>\n');fs.writeFileSync(path.join(dir,'index.html'),html);
  const server=await startI1InternalServe({root:dir,port:0});t.after(()=>server.close());assert.equal(server.host,'127.0.0.1');
  const redirect=await fetch(server.url+'/?quality=lite',{redirect:'manual'});assert.equal(redirect.status,302);assert.equal(redirect.headers.get('location'),'/?quality=lite&v2=1');
  for(const suffix of ['/?v2=0','/index.html?v2=0','/index.html?v2=1','/index.html']){
    const r=await fetch(server.url+suffix,{redirect:'manual'});assert.equal(r.status,200,suffix);assert.ok(Buffer.from(await r.arrayBuffer()).equals(html));
  }
  assert.equal((await fetch(server.url+'/missing.js')).status,404);
  assert.equal((await fetch(server.url+'/',{method:'POST'})).status,405);
  await assert.rejects(startI1InternalServe({root:dir,host:'0.0.0.0'}),/loopback/);
});

test('I1e smoke reports absent internal build before launching Chromium',async t=>{
  const {runI1Smoke}=await implementation('tools/qa/i1_boot_smoke.mjs');const out=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-smoke-input-test-'));t.after(()=>fs.rmSync(out,{recursive:true,force:true}));
  const result=await runI1Smoke({base:root,internal:path.join(out,'absent'),out,...pendingInputs(out)});
  assert.equal(result.pass,false);assert.equal(result.chromiumLaunches,0);assert.match(result.fatal,/internal.*build/i);
  assert.ok(fs.existsSync(path.join(out,'summary.json')));
});

test('I1e smoke refuses tampered artifact and pending host provenance without browser effects',async t=>{
  const {runI1Smoke}=await implementation('tools/qa/i1_boot_smoke.mjs');
  const {createHash}=await import('node:crypto');
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-smoke-integrity-test-'));t.after(()=>fs.rmSync(out,{recursive:true,force:true}));
  const internal=path.join(out,'internal');fs.mkdirSync(internal);const bytes=Buffer.from('<html>test</html>');fs.writeFileSync(path.join(internal,'index.html'),bytes);
  fs.writeFileSync(internal+'.build.json',JSON.stringify({internalOnly:true,files:[{path:'index.html',bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}]}));
  const opts={base:root,internal,out:path.join(out,'pending'),...pendingInputs(out)};
  const pending=await runI1Smoke(opts);assert.equal(pending.artifact.ok,true);assert.equal(pending.chromiumLaunches,0);assert.equal(pending.pass,false);assert.match(pending.fatal,/provenance/);
  fs.writeFileSync(path.join(internal,'index.html'),'<html>changed</html>');
  const changed=await runI1Smoke({...opts,out:path.join(out,'changed')});assert.equal(changed.pass,false);assert.equal(changed.chromiumLaunches,0);assert.match(changed.fatal,/hash mismatch/);
  assert.deepEqual(changed.artifact.hashMismatches,['index.html']);
});

test('I1e smoke timeout cleans a real detached grandchild before returning',{timeout:20000},async t=>{
  const {runI1SmokeChild}=await implementation('tools/qa/i1_boot_smoke.mjs');
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-smoke-child-test-'));t.after(()=>fs.rmSync(out,{recursive:true,force:true}));
  const pidFile=path.join(out,'child.pid'),log=path.join(out,'child.log');
  const source="const {spawn}=require('node:child_process');const fs=require('node:fs');const c=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{detached:true,stdio:'ignore'});fs.writeFileSync(process.argv[1],String(c.pid));setInterval(()=>{},1000);";
  await assert.rejects(runI1SmokeChild(process.execPath,['-e',source,pidFile],{log,timeoutMs:1500}),/child_stopped/);
  const pid=Number(fs.readFileSync(pidFile,'utf8')),stat=()=>{try{return fs.readFileSync('/proc/'+pid+'/stat','utf8').split(') ')[1][0];}catch{return null;}};
  assert.ok(stat()===null||stat()==='Z','detached child must no longer run');
  const lifecycle=JSON.parse(fs.readFileSync(log+'.lifecycle.json'));assert.deepEqual(lifecycle.remaining,[]);assert.equal(lifecycle.stopped,true);
});

test('I1e aggregate null inputs fail closed and smoke writes a result without Chromium',async t=>{
  const {aggregateState,runI1Smoke}=await implementation('tools/qa/i1_boot_smoke.mjs');
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-null-inputs-'));t.after(()=>fs.rmSync(out,{recursive:true,force:true}));
  for(const values of [[null,null],[null,out],[path.join(out,'I1_FILES.txt'),null]]){
    const state=aggregateState(...values);assert.equal(state.ready,false);assert.match(state.reason,/not supplied/);
    assert.equal(state.preI1.reason,'T4 NO-GO: pre-I1 producer hashes not supplied');
  }
  const result=await runI1Smoke({out});assert.equal(result.chromiumLaunches,0);assert.equal(result.pass,false);
  assert.match(result.aggregate.reason,/not supplied/);assert.ok(fs.existsSync(path.join(out,'summary.json')));
});

test('I1e aggregate uses only explicit I1_PRE_FILES.json and checks the host merge metadata',async t=>{
  const {aggregateState}=await implementation('tools/qa/i1_boot_smoke.mjs');
  const {createHash}=await import('node:crypto'),hash=bytes=>createHash('sha256').update(bytes).digest('hex');
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-ready-inputs-'));t.after(()=>fs.rmSync(out,{recursive:true,force:true}));
  const {inputs,i1Files}=pendingInputs(out);
  const metadata={status:'READY',i1Pre:'1'.repeat(40),noibo:'2'.repeat(40),tags:['I1a','I1b','I1c','I1d','I1f'],merges:[]};
  const pins=Object.fromEntries(['js/npcs.js','js/main.js'].map(file=>[file,hash(fs.readFileSync(path.join(root,file)))]));
  const writeMetadata=value=>fs.writeFileSync(path.join(inputs,'I1_FILES.json'),JSON.stringify(value));
  fs.writeFileSync(i1Files,'js/v2/registry.js\njs/shared/v2/shop_sim.js\n');writeMetadata(metadata);
  const absent=aggregateState(i1Files,inputs);assert.equal(absent.ready,false);
  assert.equal(absent.reason,'T4 NO-GO: pre-I1 producer hashes not supplied');
  writeMetadata({...metadata,i1PreFiles:pins,i1PreContent:{sha256:pins}});
  assert.equal(aggregateState(i1Files,inputs).preI1.ok,false,'undocumented fields are ignored');
  writeMetadata(metadata);const preFile=path.join(inputs,'I1_PRE_FILES.json');fs.writeFileSync(preFile,JSON.stringify(pins));
  const present=aggregateState(i1Files,inputs);assert.equal(present.ready,true);assert.equal(present.preI1.ok,true);
  assert.equal(present.provenance.some(row=>row.file==='I1_PRE_FILES.json'),true);
  writeMetadata({...metadata,status:'PENDING'});assert.equal(aggregateState(i1Files,inputs).ready,false);
  writeMetadata({...metadata,tags:metadata.tags.join(',')});assert.equal(aggregateState(i1Files,inputs).ready,false);
  writeMetadata({...metadata,tags:['I1a']});assert.equal(aggregateState(i1Files,inputs).ready,false);
  writeMetadata({...metadata,i1Pre:null});assert.equal(aggregateState(i1Files,inputs).ready,false);
  writeMetadata(metadata);fs.writeFileSync(preFile,JSON.stringify({...pins,'js/main.js':'0'.repeat(64)}));
  assert.match(aggregateState(i1Files,inputs).reason,/hashes missing or mismatched/);
  fs.writeFileSync(preFile,JSON.stringify({...pins,extra:[pins['js/main.js']]}));
  assert.match(aggregateState(i1Files,inputs).reason,/invalid I1_PRE_FILES.json schema/);
  fs.writeFileSync(preFile,'[]');assert.match(aggregateState(i1Files,inputs).reason,/invalid I1_PRE_FILES.json schema/);
});
