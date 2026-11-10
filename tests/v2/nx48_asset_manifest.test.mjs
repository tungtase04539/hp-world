import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {gitHas} from '../helpers/env_gate.mjs';
// Windows without Developer Mode cannot create symlinks (EPERM): skip there, fail everywhere else.
function trySymlink(t,target,file,type){
  try{fs.symlinkSync(target,file,type);return true;}
  catch(e){if(process.platform==='win32'&&e.code==='EPERM'){t.skip('symlink needs privilege on win32');return false;}throw e;}
}

const root=fileURLToPath(new URL('../../',import.meta.url));
const cli=path.join(root,'tools/v2/internal_build.mjs');
const sha256=b=>createHash('sha256').update(b).digest('hex');
async function implementation(){
  try{return await import('../../tools/v2/i1_asset_manifest.mjs');}
  catch(error){assert.fail('NX48 manifest helper required: '+error.message);}
}
function glb(chunks=[{type:0x4e4f534a,bytes:Buffer.from('{}  ')}]){
  const size=12+chunks.reduce((n,c)=>n+8+c.bytes.length,0),b=Buffer.alloc(size);
  b.writeUInt32LE(0x46546c67);b.writeUInt32LE(2,4);b.writeUInt32LE(size,8);
  let offset=12;
  for(const c of chunks){b.writeUInt32LE(c.bytes.length,offset);b.writeUInt32LE(c.type,offset+4);c.bytes.copy(b,offset+8);offset+=8+c.bytes.length;}
  return b;
}
function fixture(t,{urls=['assets/nx48_a.glb','assets/nested/nx48_b.glb'],payload=glb(),limit=1024*1024,objectFormat='sha1'}={}){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nx48-')),repo=path.join(dir,'catalog'),assetRoot=path.join(dir,'local');
  fs.mkdirSync(repo);fs.mkdirSync(assetRoot);
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8',timeout:60000,stdio:['ignore','pipe','pipe']}).trim();
  const put=(base,p,b)=>{const f=path.join(base,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b);};
  const write=(p,b)=>put(repo,p,b);
  git('init','-q','--object-format='+objectFormat);git('config','user.name','NX48 fixture');git('config','user.email','fixture@example.invalid');
  const files=[...new Set(urls.flatMap(u=>[u,u.replace(/^assets\//,'assets_lite/')]))].sort();
  for(const p of files){write(p,payload);put(assetRoot,p,payload);}
  git('add','-A');git('commit','-qm','synthetic storage');
  const pin=git('rev-parse','HEAD');git('rm','-rq','assets','assets_lite');
  write('index.html','<!doctype html><html><body><script type="module" src="js/main.js"></script></body></html>');
  write('js/main.js',"import './assets.js'; import './world.js'; import './vehicles.js';\n");
  write('js/world.js','export const urls='+JSON.stringify(urls)+';\n');write('js/vehicles.js','export const vehicles=[];\n');
  write('js/glbparts.js','export const GLB_PART_BYTES=1000;\n');
  write('js/assets.js',`const ASSETS_SHA = '${pin}'; const OVERSIZE=new Set([]); export const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb')); export const urls=[ASSETS_SHA,OVERSIZE];\n`);
  for(const p of ['tools/release_ban.json','js/lm/registry.js'])write(p,fs.readFileSync(path.join(root,p)));
  write('tools/pages_manifest.json',JSON.stringify({include:[{glob:'index.html'},{glob:'js/*.js'}],limits:{maxFileBytes:limit}}));
  const commit=()=>{git('add','-A');git('commit','-qm','synthetic source');return git('rev-parse','HEAD');};
  const codeCommit=commit();
  // Environment contract: both Git inputs are made here, never attached or
  // historical inputs. Missing fixture objects fail instead of skipping.
  assert.equal(gitHas(pin+'^{commit}',repo),true,'synthetic storage commit must exist');
  assert.equal(gitHas(codeCommit+'^{commit}',repo),true,'synthetic source commit must exist');
  return {dir,repo,assetRoot,git,write,put,pin,files,codeCommit,commit,payload,options:{repo,commit:codeCommit,assetRoot,quality:'lite'}};
}
function runCli(f,{out=path.join(f.dir,'manifest'),quality='lite',args=[],omit=[],preload}={}){
  // Every CLI subprocess carries the real synthetic code commit. The old CLI
  // ignores --repo and must fail git show before it can build the real tree.
  const argv=['--manifest-only','--repo',f.repo,'--commit',f.codeCommit,'--asset-root',f.assetRoot,'--quality',quality,'--out',out,'--json'];
  const filtered=[];
  for(let i=0;i<argv.length;i++){
    if(omit.includes(argv[i])){if(!['--manifest-only','--json'].includes(argv[i]))i++;}
    else filtered.push(argv[i]);
  }
  assert.equal(filtered[filtered.indexOf('--repo')+1],f.repo);
  assert.match(f.codeCommit,/^[a-f0-9]{40}$/);
  assert.equal(filtered[filtered.indexOf('--commit')+1],f.codeCommit);
  return {...spawnSync(process.execPath,[...(preload?['--import',pathToFileURL(preload).href]:[]),cli,...filtered,...args],{encoding:'utf8',timeout:60000,maxBuffer:1024*1024}),out};
}
function noPair(out){
  assert.equal(fs.existsSync(path.join(out,'manifest.json')),false,out);
  assert.equal(fs.existsSync(path.join(out,'manifest.sha256')),false,out);
  assert.equal(fs.existsSync(out+'.build.json'),false,out);
}

test('NX48 CLI manifest-only succeeds without a real site or build receipt',t=>{
  const f=fixture(t),realOutputs=['dist','public','_site'].map(p=>path.join(root,p));
  const before=realOutputs.map(p=>fs.existsSync(p));
  const r=runCli(f);
  t.diagnostic('CLI status='+r.status+' stdout='+r.stdout.trim()+' stderr='+r.stderr.trim());
  assert.equal(fs.existsSync(path.join(r.out,'index.html')),false);
  assert.equal(fs.existsSync(r.out+'.build.json'),false);
  assert.deepEqual(realOutputs.map(p=>fs.existsSync(p)),before);
  assert.equal(r.status,0,'manifest-only must succeed: '+r.stdout+'\n'+r.stderr);
  const summary=JSON.parse(r.stdout),raw=fs.readFileSync(path.join(r.out,'manifest.json'));
  assert.equal(summary.manifestOnly,true);assert.equal(summary.storageIdentity,'pinned-object-verified');
  assert.equal(summary.assetsSha,f.pin);assert.equal(summary.files,2);
  assert.equal(summary.manifestSha256,sha256(raw));
  assert.deepEqual(fs.readdirSync(r.out).sort(),['manifest.json','manifest.sha256']);
  assert.equal(fs.readFileSync(path.join(r.out,'manifest.sha256'),'utf8'),sha256(raw)+'\n');
  assert.equal(fs.existsSync(r.out+'.build.json'),false);
  assert.deepEqual(realOutputs.map(p=>fs.existsSync(p)),before);
});

function saveCode(f){f.codeCommit=f.commit();f.options.commit=f.codeCommit;}
function refused(r,pattern){
  assert.equal(r.error,undefined,String(r.error));assert.equal(r.status,1,r.stdout+'\n'+r.stderr);
  const data=JSON.parse(r.stdout);assert.equal(data.manifestOnly,true);assert.equal(data.pass,false);
  assert.match(data.error,pattern);noPair(r.out);
}
async function refuseAsset(t,mutate,pattern,options){
  const {createI1AssetManifest}=await implementation(),f=fixture(t,options);
  await mutate(f);
  const r=createI1AssetManifest(f.options);
  assert.equal(r.ok,false);assert.equal(r.manifestBytes,null);assert.equal(r.manifestSha256,null);
  assert.match(r.inventory.errors.join('\n'),pattern);
  refused(runCli(f),pattern);
  return f;
}

test('NX48 exact deterministic v1 schema, raw digest, lite/full and pinned sources',async t=>{
  const {createI1AssetManifest}=await implementation(),f=fixture(t);
  const {releaseGlbUrls,liteOf}=await import('../../tools/asset_urls.mjs');
  const read=p=>f.git('show',f.codeCommit+':'+p),expected=releaseGlbUrls(read);
  // Working-tree catalog changes and another storage commit must be irrelevant.
  f.write('js/world.js',"export const urls=['assets/ignored.glb'];");
  f.write('assets/ignored.glb',glb());f.git('add','-A');f.git('commit','-qm','unrelated later tree');
  for(const quality of ['lite','full']){
    const a=createI1AssetManifest({...f.options,quality}),b=createI1AssetManifest({...f.options,quality});
    assert.equal(a.ok,true,JSON.stringify(a.inventory));assert.deepEqual(a.manifestBytes,b.manifestBytes);
    assert.equal(a.manifestSha256,b.manifestSha256);assert.equal(a.manifestSha256,sha256(a.manifestBytes));
    const manifest=JSON.parse(a.manifestBytes);
    assert.deepEqual(Object.keys(manifest),['version','assetsSha','quality','files']);
    assert.equal(manifest.version,1);assert.equal(manifest.assetsSha,f.pin);assert.equal(manifest.quality,quality);
    const paths=[...new Set(expected.flatMap(p=>quality==='lite'?[liteOf(p)]:[p,liteOf(p)]))].sort();
    assert.deepEqual(manifest.files,paths.map(p=>({path:p,bytes:f.payload.length,sha256:sha256(f.payload)})));
    assert.equal(a.inventory.verifiedFiles,paths.length);assert.equal(a.inventory.verifiedBytes,paths.length*f.payload.length);
    assert.equal(a.manifestBytes.includes(Buffer.from(f.dir)),false);
    const r=runCli(f,{quality,out:path.join(f.dir,quality)});assert.equal(r.status,0,r.stdout);
    assert.deepEqual(fs.readFileSync(path.join(r.out,'manifest.json')),a.manifestBytes);
  }
});

test('NX48 canonical release bans determine membership without another catalog',async t=>{
  const {createI1AssetManifest}=await implementation(),f=fixture(t);
  const {releaseBanReasons,releaseGlbUrls,liteOf}=await import('../../tools/asset_urls.mjs');
  const banned=[...releaseBanReasons(p=>f.git('show',f.codeCommit+':'+p)).keys()][0];assert.ok(banned);
  f.write('js/world.js','export const urls='+JSON.stringify(['assets/nx48_a.glb','assets/'+banned+'.glb','assets/nx48_a.glb'])+';');saveCode(f);
  const expected=releaseGlbUrls(p=>f.git('show',f.codeCommit+':'+p)).map(liteOf);
  const result=createI1AssetManifest(f.options);assert.equal(result.ok,true,JSON.stringify(result.inventory));
  assert.deepEqual(JSON.parse(result.manifestBytes).files.map(r=>r.path),expected);
  assert.equal(expected.some(p=>p.endsWith('/'+banned+'.glb')),false);
});

test('NX48 missing pin refuses even when HEAD and local bytes exist',async t=>{
  await refuseAsset(t,f=>{
    const source=fs.readFileSync(path.join(f.repo,'js/assets.js'),'utf8');
    f.write('js/assets.js',source.replace(f.pin,'e'.repeat(40)));saveCode(f);
  },/i1_manifest_pin_unavailable/);
});
test('NX48 same-size valid GLB substitution fails Git blob identity',async t=>{
  await refuseAsset(t,f=>f.put(f.assetRoot,'assets_lite/nx48_a.glb',glb([{type:0x4e4f534a,bytes:Buffer.from('[]  ')}])),/oid_mismatch/);
});
test('NX48 local size mismatch fails before certification',async t=>{
  await refuseAsset(t,f=>fs.appendFileSync(path.join(f.assetRoot,'assets_lite/nx48_a.glb'),Buffer.alloc(4)),/size_mismatch/);
});
test('NX48 missing payload is a failure with no real-input skip',async t=>{
  await refuseAsset(t,f=>fs.unlinkSync(path.join(f.assetRoot,'assets_lite/nx48_a.glb')),/asset_missing/);
});

test('NX48 symlink file and linked directory are refused on Linux',async t=>{
  for(const kind of ['file','directory'])await t.test(kind,async st=>{
    const {createI1AssetManifest}=await implementation(),f=fixture(st);
    const p=kind==='file'?'assets_lite/nx48_a.glb':'assets_lite/nested',file=path.join(f.assetRoot,p),target=path.join(f.dir,'link-target');
    fs.renameSync(file,target);if(!trySymlink(st,target,file,kind==='file'?'file':'dir'))return;
    assert.match(createI1AssetManifest(f.options).inventory.errors.join('\n'),/symlink/);
    refused(runCli(f),/symlink/);
  });
});
test('NX48 nonregular directory and FIFO payloads cannot be opened as assets',async t=>{
  await refuseAsset(t,f=>{const p=path.join(f.assetRoot,'assets_lite/nx48_a.glb');fs.unlinkSync(p);fs.mkdirSync(p);},/nonregular/);
  if(process.platform!=='win32')await refuseAsset(t,f=>{
    const p=path.join(f.assetRoot,'assets_lite/nx48_a.glb');fs.unlinkSync(p);execFileSync('mkfifo',[p]);
  },/nonregular/);
});
test('NX48 storage tree must contain a regular blob for every expected path',async t=>{
  await refuseAsset(t,f=>{
    f.write('assets_lite/nx48_a.glb',glb());
    f.git('add','-A');f.git('commit','-qm','incomplete storage');const pin=f.git('rev-parse','HEAD');
    f.write('js/assets.js',fs.readFileSync(path.join(f.repo,'js/assets.js'),'utf8').replace(f.pin,pin));saveCode(f);
  },/pinned_file_missing/);
  const {createI1AssetManifest}=await implementation(),f=fixture(t),file=path.join(f.repo,'assets_lite/nx48_a.glb');
  for(const p of f.files)f.write(p,f.payload);fs.unlinkSync(file);
  if(!trySymlink(t,'../absent',file,'file'))return;
  f.git('add','-A');f.git('commit','-qm','nonregular storage');const pin=f.git('rev-parse','HEAD');
  f.write('js/assets.js',fs.readFileSync(path.join(f.repo,'js/assets.js'),'utf8').replace(f.pin,pin));saveCode(f);
  assert.match(createI1AssetManifest(f.options).inventory.errors.join('\n'),/pinned_nonregular/);
  refused(runCli(f),/pinned_nonregular/);
});

test('NX48 malformed GLB headers, truncation, chunks and alignment fail',async t=>{
  const cases=[
    ['magic',b=>b.writeUInt32LE(0,0)],['version',b=>b.writeUInt32LE(1,4)],['declared length',b=>b.writeUInt32LE(b.length+4,8)],
    ['first chunk type',b=>b.writeUInt32LE(0x004e4942,16)],['chunk bounds',b=>b.writeUInt32LE(1024,12)],
    ['chunk alignment',b=>b.writeUInt32LE(3,12)]
  ];
  for(const [name,change]of cases)await t.test(name,async st=>{const b=glb();change(b);await refuseAsset(st,()=>{},/glb_/, {payload:b});});
  for(const [name,payload]of [['header only',glb([])],['partial chunk header',Buffer.concat([glb(),Buffer.alloc(4)])],['partial payload',glb().subarray(0,22)]]){
    await t.test(name,async st=>{
      if(payload.length>=12)payload.writeUInt32LE(payload.length,8);
      await refuseAsset(st,()=>{},/glb_/,{payload});
    });
  }
});
test('NX48 complete chunk walks accept opaque JSON and additional chunk types',async t=>{
  const {createI1AssetManifest}=await implementation();
  // No JSON.parse or asset.version policy; no optional-BIN ordering rule.
  const payload=glb([{type:0x4e4f534a,bytes:Buffer.from('xxxx')},{type:0x12345678,bytes:Buffer.alloc(65536)},{type:0x004e4942,bytes:Buffer.alloc(8)},{type:0x004e4942,bytes:Buffer.alloc(4)}]);
  const f=fixture(t,{payload});assert.equal(createI1AssetManifest(f.options).ok,true);
  assert.equal(runCli(f).status,0);
});
test('NX48 oversize originals refuse full while lite remains operative',async t=>{
  const {createI1AssetManifest}=await implementation(),f=fixture(t,{limit:32});
  const original=glb([{type:0x4e4f534a,bytes:Buffer.alloc(64,32)}]);
  for(const p of f.files){f.write(p,p.startsWith('assets/')?original:f.payload);f.put(f.assetRoot,p,p.startsWith('assets/')?original:f.payload);}
  f.git('add','-A');f.git('commit','-qm','size-limited storage');const pin=f.git('rev-parse','HEAD');
  f.write('js/assets.js',fs.readFileSync(path.join(f.repo,'js/assets.js'),'utf8').replace(f.pin,pin));saveCode(f);
  assert.equal(createI1AssetManifest(f.options).ok,true);
  assert.equal(createI1AssetManifest({...f.options,quality:'full'}).ok,false);
  refused(runCli(f,{quality:'full'}),/asset_oversize/);
  assert.equal(runCli(f,{out:path.join(f.dir,'lite')}).status,0);
});
test('NX48 unsafe, traversal and case-fold catalog paths fail before reads',async t=>{
  for(const urls of [['assets/../nx48.glb'],['assets/./nx48.glb'],['assets//nx48.glb'],['assets/Case.glb','assets/case.glb']])await t.test(urls.join(','),async st=>{
    await refuseAsset(st,f=>{f.write('js/world.js','export const urls='+JSON.stringify(urls)+';');saveCode(f);},/path_invalid|case_collision/);
  });
  for(const hero of ['/nx48.glb','C:\\nx48.glb'])await t.test('absolute HERO_FILES '+hero,async st=>{
    await refuseAsset(st,f=>{f.write('js/world.js','export const HERO_FILES='+JSON.stringify([hero])+';');saveCode(f);},/path_invalid/);
  });
});

test('NX48 SHA-256 object-format repositories use their Git blob algorithm',async t=>{
  const {createI1AssetManifest}=await implementation(),f=fixture(t,{objectFormat:'sha256'});
  const result=createI1AssetManifest(f.options);
  assert.equal(result.ok,true,JSON.stringify(result.inventory));assert.match(f.pin,/^[a-f0-9]{64}$/);
  assert.equal(JSON.parse(result.manifestBytes).assetsSha,f.pin);
});
test('NX48 changing or replaced payloads fail around the bounded stream',async t=>{
  const {createI1AssetManifest}=await implementation();
  for(const kind of ['size','mtime','replacement'])await t.test(kind,st=>{
    const f=fixture(st),file=path.join(f.assetRoot,'assets_lite/nx48_a.glb');
    let changed=false;
    if(kind==='replacement'){
      const original=fs.openSync;
      st.mock.method(fs,'openSync',function(p,...args){
        if(p===file&&!changed){changed=true;fs.renameSync(file,file+'.old');fs.writeFileSync(file,f.payload);}
        return original.call(this,p,...args);
      });
    }else{
      const open=fs.openSync;let payloadFd;
      st.mock.method(fs,'openSync',function(p,...args){
        const fd=open.call(this,p,...args);if(p===file)payloadFd=fd;return fd;
      });
      const original=fs.readSync;
      st.mock.method(fs,'readSync',function(fd,buffer,...args){
        const n=original.call(this,fd,buffer,...args);
        if(fd===payloadFd&&n&&!changed){
          changed=true;
          if(kind==='size')fs.appendFileSync(file,Buffer.alloc(4));
          else{const stat=fs.statSync(file);fs.utimesSync(file,stat.atime,new Date(stat.mtimeMs+10000));}
        }
        return n;
      });
    }
    const result=createI1AssetManifest(f.options);assert.equal(changed,true);
    assert.equal(result.ok,false);assert.match(result.inventory.errors.join('\n'),/asset_changed/);
  });
});
test('NX48 inventory diagnostics are capped at fifty paths with complete totals',async t=>{
  const {createI1AssetManifest}=await implementation();
  const urls=Array.from({length:53},(_,i)=>'assets/nx48_'+String(i).padStart(3,'0')+'.glb');
  const f=fixture(t,{urls}),result=createI1AssetManifest(f.options);
  assert.equal(result.ok,true);assert.equal(result.inventory.paths.length,50);assert.equal(result.inventory.truncated,true);
  assert.equal(result.inventory.totalFiles,53);assert.equal(result.inventory.verifiedFiles,53);
  assert.equal(result.inventory.totalBytes,53*f.payload.length);assert.equal(JSON.parse(result.manifestBytes).files.length,53);
  fs.rmSync(path.join(f.assetRoot,'assets_lite'),{recursive:true});
  const bad=createI1AssetManifest(f.options);assert.equal(bad.ok,false);
  assert.equal(bad.inventory.paths.length,50);assert.equal(bad.inventory.errors.length,50);
  assert.equal(bad.inventory.failedFiles,53);assert.equal(bad.inventory.truncated,true);
});

test('NX48 writer requires a guard and a verified, unchanged result before writes',async t=>{
  const {createI1AssetManifest,writeI1AssetManifest}=await implementation();
  const {assertI1EvidenceOut}=await import('../../tools/v2/internal_build.mjs');
  const f=fixture(t),out=path.join(f.dir,'new-parent','pair'),result=createI1AssetManifest(f.options);
  const assertOut=value=>assertI1EvidenceOut(value,{repos:[f.repo,f.assetRoot]});
  assert.throws(()=>writeI1AssetManifest(result,{out}),/i1_manifest_output_guard_required/);
  for(const bad of [null,{}, {ok:false}, {...result}, {...result,manifestSha256:'0'.repeat(64)}]){
    assert.throws(()=>writeI1AssetManifest(bad,{out,assertOut}),/result_invalid/);
  }
  result.manifestBytes[0]^=1;
  assert.throws(()=>writeI1AssetManifest(result,{out,assertOut}),/result_invalid/);
  assert.equal(fs.existsSync(path.dirname(out)),false);noPair(out);
});
test('NX48 writer stages a complete pair and atomically publishes an exclusive output',async t=>{
  const {createI1AssetManifest,writeI1AssetManifest}=await implementation();
  const {assertI1EvidenceOut}=await import('../../tools/v2/internal_build.mjs');
  const f=fixture(t),out=path.join(f.dir,'new-parent','pair'),result=createI1AssetManifest(f.options);
  let guards=0,publishes=0;
  const assertOut=value=>{guards++;return assertI1EvidenceOut(value,{repos:[f.repo,f.assetRoot]});};
  const rename=fs.renameSync;
  t.mock.method(fs,'renameSync',function(from,to){
    assert.equal(to,out);
    if(process.platform==='win32')assert.equal(fs.existsSync(to),false);else assert.deepEqual(fs.readdirSync(to),[]);
    assert.deepEqual(fs.readdirSync(from).sort(),['manifest.json','manifest.sha256']);
    assert.equal(sha256(fs.readFileSync(path.join(from,'manifest.json'))),result.manifestSha256);
    publishes++;return rename.call(this,from,to);
  });
  const summary=writeI1AssetManifest(result,{out,assertOut});
  assert.equal(guards,2);assert.equal(publishes,1);assert.equal(summary.files,2);
  assert.deepEqual(fs.readdirSync(path.dirname(out)),['pair']);
  assert.throws(()=>writeI1AssetManifest(result,{out,assertOut}),/fresh/);
  assert.deepEqual(fs.readFileSync(path.join(out,'manifest.json')),result.manifestBytes);
});
test('NX48 writer snapshots the verified manifest bytes before calling an injected guard',async t=>{
  const {createI1AssetManifest,writeI1AssetManifest}=await implementation();
  const {assertI1EvidenceOut}=await import('../../tools/v2/internal_build.mjs');
  const f=fixture(t),result=createI1AssetManifest(f.options),original=Buffer.from(result.manifestBytes),out=path.join(f.dir,'snapshot');
  let calls=0;
  const summary=writeI1AssetManifest(result,{out,assertOut:value=>{
    if(++calls===1)result.manifestBytes.fill(0);
    return assertI1EvidenceOut(value,{repos:[f.repo,f.assetRoot]});
  }});
  assert.deepEqual(fs.readFileSync(summary.manifestFile),original);
  assert.equal(sha256(fs.readFileSync(summary.manifestFile)),summary.manifestSha256);
});
test('NX48 interrupted writes, guard revalidation and publish failures leave no pair',async t=>{
  const {createI1AssetManifest,writeI1AssetManifest}=await implementation();
  const {assertI1EvidenceOut}=await import('../../tools/v2/internal_build.mjs');
  for(const kind of ['write','guard','rename','destination race','reservation race'])await t.test(kind,st=>{
    const f=fixture(st),out=path.join(f.dir,'new-parent','pair'),result=createI1AssetManifest(f.options);
    let guards=0;
    const assertOut=value=>{
      if(++guards===2&&kind==='guard')throw Error('fixture interrupted guard');
      return assertI1EvidenceOut(value,{repos:[f.repo,f.assetRoot]});
    };
    if(kind==='write'){
      const write=fs.writeFileSync;let calls=0;
      st.mock.method(fs,'writeFileSync',function(file,bytes,...args){
        if(++calls===2){write.call(this,file,'partial',...args);throw Error('fixture interrupted write');}
        return write.call(this,file,bytes,...args);
      });
    }else if(kind==='rename')st.mock.method(fs,'renameSync',()=>{throw Error('fixture interrupted rename');});
    else if(kind==='reservation race'||(kind==='destination race'&&process.platform==='win32')){
      const rename=fs.renameSync;
      st.mock.method(fs,'renameSync',function(from,to){
        if(!fs.existsSync(to))fs.mkdirSync(to);
        fs.writeFileSync(path.join(to,'sentinel'),'owned by another invocation');
        return rename.call(this,from,to);
      });
    }else if(kind==='destination race'){
      const mkdir=fs.mkdirSync;
      st.mock.method(fs,'mkdirSync',function(dir,...args){
        if(dir===out){mkdir.call(this,dir,...args);fs.writeFileSync(path.join(out,'sentinel'),'owned by another invocation');}
        return mkdir.call(this,dir,...args);
      });
    }
    assert.throws(()=>writeI1AssetManifest(result,{out,assertOut}),/interrupted|EEXIST|ENOTEMPTY|EPERM/);noPair(out);
    if(kind.endsWith('race')){
      assert.equal(fs.readFileSync(path.join(out,'sentinel'),'utf8'),'owned by another invocation');
      assert.deepEqual(fs.readdirSync(path.dirname(out)),['pair']);
    }else assert.equal(fs.existsSync(path.dirname(out)),false);
  });
});
test('NX48 CLI interrupted writer exits one and cleans its partial pair',t=>{
  const f=fixture(t),preload=path.join(f.dir,'interrupt.mjs');
  fs.writeFileSync(preload,"import fs from 'node:fs';\nconst write=fs.writeFileSync;let calls=0;\nfs.writeFileSync=function(file,bytes,...args){if(typeof file==='number'&&++calls===2){write.call(this,file,'partial',...args);throw Error('nx48_interrupted_write');}return write.call(this,file,bytes,...args);};\n");
  const r=runCli(f,{preload});refused(r,/nx48_interrupted_write/);
  assert.equal(fs.existsSync(r.out),false);assert.deepEqual(fs.readdirSync(f.dir).filter(p=>p.startsWith('.i1-manifest-')),[]);
});
test('NX48 CLI output guards preserve existing paths and reject protected destinations',async t=>{
  const f=fixture(t);
  const existing=path.join(f.dir,'existing');fs.mkdirSync(existing);fs.writeFileSync(path.join(existing,'sentinel'),'keep');
  refused(runCli(f,{out:existing}),/fresh/);assert.equal(fs.readFileSync(path.join(existing,'sentinel'),'utf8'),'keep');
  for(const out of [path.join(f.repo,'pair'),path.join(f.assetRoot,'pair'),path.join(root,'nx48-forbidden-output'),path.join(f.dir,'docs','pair'),'relative-nx48-output']){
    refused(runCli(f,{out}),/outside_repo|site_output|absolute/);
    assert.equal(fs.existsSync(out),false);
  }
  const receipt=path.join(f.dir,'reserved');fs.writeFileSync(receipt+'.build.json','keep');
  const r=runCli(f,{out:receipt});assert.equal(r.status,1);assert.match(JSON.parse(r.stdout).error,/fresh/);
  assert.equal(fs.existsSync(receipt),false);assert.equal(fs.readFileSync(receipt+'.build.json','utf8'),'keep');
  const good=runCli(f,{out:path.join(f.dir,'complete')});assert.equal(good.status,0);
  const bytes=fs.readFileSync(path.join(good.out,'manifest.json'));
  assert.equal(runCli(f,{out:good.out}).status,1);assert.deepEqual(fs.readFileSync(path.join(good.out,'manifest.json')),bytes);
});
test('NX48 CLI linked output ancestors cannot bypass repo, asset or site guards',async t=>{
  const f=fixture(t),safe=path.join(f.dir,'safe');fs.mkdirSync(safe);
  const site=path.join(f.dir,'docs');fs.mkdirSync(site);
  for(const [name,target]of [['repo',f.repo],['assets',f.assetRoot],['site',site],['safe',safe]]){
    const link=path.join(f.dir,'linked-'+name);if(!trySymlink(t,target,link,'dir'))return;
    refused(runCli(f,{out:path.join(link,'new-parent','pair')}),/outside_repo|site_output|output_parent_invalid/);
    assert.equal(fs.existsSync(path.join(target,'new-parent')),false);
  }
});
test('NX48 CLI missing, duplicate, unknown and incompatible arguments fail before writes',t=>{
  const f=fixture(t);
  const cases=[
    {omit:['--asset-root']},{omit:['--quality']},{omit:['--out']},
    {quality:'auto'},{args:['--manifest-only']},{args:['--json']},{args:['--repo',f.repo]},
    {args:['--commit',f.codeCommit]},{args:['--out',path.join(f.dir,'other')]},
    {args:['--unknown']},{args:['positional']},{args:['--asset-hashes','unused']},{args:['--asset-hashes-sha256','0'.repeat(64)]},
    {omit:['--quality'],args:['--quality']},{omit:['--asset-root'],args:['--asset-root','--json']},
    {args:['--manifest-only=true']}
  ];
  for(const options of cases){
    const r=runCli(f,options);refused(r,/argument_|quality_invalid/);
    assert.equal(fs.existsSync(r.out),false);assert.equal(fs.existsSync(path.join(f.dir,'other')),false);
  }
});

const overlay={version:1,include:[],required:['index.html','js/main.js']};
function consumerRepo(f){
  const repo=path.join(f.dir,'consumer');fs.mkdirSync(repo);
  const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8',timeout:60000,stdio:['ignore','pipe','pipe']}).trim();
  git('init','-q');git('config','user.name','NX48 consumer');git('config','user.email','fixture@example.invalid');
  for(const p of f.git('ls-tree','-r','--name-only',f.codeCommit).split('\n')){
    const bytes=execFileSync('git',['-C',f.repo,'show',f.codeCommit+':'+p],{timeout:60000,stdio:['ignore','pipe','pipe']});
    f.put(repo,p,bytes);
  }
  git('add','-A');git('commit','-qm','same source without storage ancestry');
  const commit=git('rev-parse','HEAD');
  assert.throws(()=>git('rev-parse','--verify',f.pin+'^{commit}'));
  for(const p of f.files)f.put(repo,p,fs.readFileSync(path.join(f.assetRoot,p)));
  return {repo,commit,git};
}
test('NX48 complete producer pair roundtrips through the unchanged attached-hashes fallback',async t=>{
  const {planI1InternalBuild}=await import('../../tools/v2/internal_build.mjs');
  const f=fixture(t),produced=runCli(f,{quality:'full'});assert.equal(produced.status,0,produced.stdout);
  const summary=JSON.parse(produced.stdout),consumer=consumerRepo(f);
  const options={repo:consumer.repo,commit:consumer.commit,overlay,date:new Date(0),assetHashes:summary.manifestFile,assetHashesSha256:summary.manifestSha256};
  const result=planI1InternalBuild(options);
  assert.ok(result.errors.length>0);
  assert.deepEqual(result.errors,result.rawErrors.filter(e=>!e.startsWith('ASSETS_SHA ')));
  assert.ok(result.errors.every(e=>e.includes('không có trong bản dựng')));
  assert.equal(result.assetFallback.mode,'attached-hashes');
  assert.equal(result.assetFallback.pinnedObjectUnavailable,true);assert.equal(result.assetFallback.verifiedFiles,summary.files);
  assert.equal(result.assetFallback.assetsSha,f.pin);assert.equal(result.assetFallback.manifestSha256,summary.manifestSha256);
  assert.equal(result.assetFallback.storageIdentity,undefined);assert.match(result.assetFallback.note,/no pinned Git-object identity claimed/);
  assert.equal(result.plan.filter(e=>e.attachedSource).length,summary.files);
  // The unchanged planner retains its reference refusals computed before the
  // attachment pass. This fixture does not create a refusal exemption.
  t.diagnostic(JSON.stringify({producer:summary.storageIdentity,quality:'full',files:summary.files,consumer:result.assetFallback,retainedRefusals:result.errors}));
});
test('NX48 fallback still rejects raw-byte tamper, wrong/missing digest, missing and duplicate rows',async t=>{
  const {planI1InternalBuild,buildI1Internal}=await import('../../tools/v2/internal_build.mjs');
  const f=fixture(t),produced=runCli(f,{quality:'full'});assert.equal(produced.status,0,produced.stdout);
  const summary=JSON.parse(produced.stdout),consumer=consumerRepo(f),raw=fs.readFileSync(summary.manifestFile);
  const options={repo:consumer.repo,commit:consumer.commit,overlay,date:new Date(0),assetHashes:summary.manifestFile,assetHashesSha256:summary.manifestSha256};
  assert.throws(()=>planI1InternalBuild({...options,assetHashesSha256:'0'.repeat(64)}),/manifest_hash_mismatch/);
  for(const key of ['assetHashes','assetHashesSha256']){
    const missing=planI1InternalBuild({...options,[key]:undefined});
    assert.ok(missing.errors.includes('i1_attached_asset_hash_manifest_required'));assert.equal(missing.assetFallback,null);
  }
  fs.appendFileSync(summary.manifestFile,'\n');
  assert.throws(()=>planI1InternalBuild(options),/manifest_hash_mismatch/);
  assert.deepEqual(fs.readFileSync(summary.manifestFile),Buffer.concat([raw,Buffer.from('\n')]));
  const data=JSON.parse(raw);
  for(const change of [m=>m.files.push(m.files[0]),m=>{m.files[0].path='assets/../escape.glb';},m=>{m.files[0].bytes=-1;}]){
    const invalid=structuredClone(data);change(invalid);const bytes=Buffer.from(JSON.stringify(invalid));
    fs.writeFileSync(summary.manifestFile,bytes);
    // Only these deliberate row-validation negatives receive a new digest.
    assert.throws(()=>planI1InternalBuild({...options,assetHashesSha256:sha256(bytes)}),/asset_row_invalid/);
  }
  const missing=structuredClone(data);missing.files.pop();const bytes=Buffer.from(JSON.stringify(missing));
  fs.writeFileSync(summary.manifestFile,bytes);
  assert.match(planI1InternalBuild({...options,assetHashesSha256:sha256(bytes)}).errors.join('\n'),/asset_hash_missing/);
  fs.writeFileSync(summary.manifestFile,raw);
  const local=path.join(consumer.repo,data.files[0].path),changed=Buffer.from(f.payload);changed[20]^=1;fs.writeFileSync(local,changed);
  const out=path.join(f.dir,'refused-consumer');
  assert.throws(()=>buildI1Internal({...options,out}),error=>error.errors.some(e=>e.includes('asset_hash_mismatch')));noPair(out);assert.equal(fs.existsSync(out),false);
});
test('NX48 producer has no implicit effect on normal planning, building or refusal partition',async t=>{
  const {createI1AssetManifest,writeI1AssetManifest}=await implementation();
  const {planI1InternalBuild,buildI1Internal,assertI1EvidenceOut,makeI1BaseRefusals,partitionI1Refusals}=await import('../../tools/v2/internal_build.mjs');
  const {planBuild}=await import('../../tools/build_pages.mjs');
  const f=fixture(t),options={repo:f.repo,commit:f.codeCommit,overlay,date:new Date(0)};
  const before=planI1InternalBuild(options),publicBefore=planBuild(options);
  assert.deepEqual(before.errors,[]);assert.equal(before.assetFallback,null);
  const builtBefore=buildI1Internal({...options,out:path.join(f.dir,'before')});
  const result=createI1AssetManifest(f.options);
  writeI1AssetManifest(result,{out:path.join(f.dir,'hashes'),assertOut:out=>assertI1EvidenceOut(out,{repos:[f.repo,f.assetRoot]})});
  assert.deepEqual(planI1InternalBuild(options),before);assert.deepEqual(planBuild(options),publicBefore);
  const ignored=planI1InternalBuild({...options,assetHashes:path.join(f.dir,'nonexistent'),assetHashesSha256:'bad'});
  assert.deepEqual(ignored,before);
  const builtAfter=buildI1Internal({...options,out:path.join(f.dir,'after')});
  assert.deepEqual(builtAfter.receipt,builtBefore.receipt);
  // With no overlay override the original dispatch overlay still refuses this
  // minimal tree. Neither producer success nor its receipt bypasses it.
  const defaultPlan=planI1InternalBuild({repo:f.repo,commit:f.codeCommit,date:new Date(0)});
  assert.ok(defaultPlan.errors.some(e=>e.startsWith('i1_internal_required_missing:')));
  assert.throws(()=>buildI1Internal({repo:f.repo,commit:f.codeCommit,out:path.join(f.dir,'default')}),/internal_build_refused/);
  assert.equal(fs.existsSync(path.join(f.dir,'default')),false);
  const errors=['js/world.js: missing synthetic reference'],baseline=makeI1BaseRefusals(errors);
  const partition=partitionI1Refusals([...errors,...errors],baseline);
  assert.equal(partition.tolerated.length,1);assert.deepEqual(partition.errors,errors);
  assert.deepEqual(partitionI1Refusals(['ASSETS_SHA synthetic unavailable'],makeI1BaseRefusals(['ASSETS_SHA synthetic unavailable'])).errors,['ASSETS_SHA synthetic unavailable']);
});
test('NX48 changed production and test files have no brand findings',async()=>{
  const {scanBrandText}=await import('../../tools/ci_brand_grep.mjs');
  for(const file of ['tools/v2/i1_asset_manifest.mjs','tools/v2/internal_build.mjs','tests/v2/nx48_asset_manifest.test.mjs']){
    const result=scanBrandText(file,fs.readFileSync(path.join(root,file),'utf8'));
    assert.deepEqual(result.hits,[],file);
  }
});
