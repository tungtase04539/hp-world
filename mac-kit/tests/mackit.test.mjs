import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { verifyPool } from '../../tests/fixtures/nx86/pool.mjs';

const kit=path.resolve(process.env.MAC_KIT_UNDER_TEST||path.join(path.dirname(fileURLToPath(import.meta.url)),'..'));
const scratchParent=fs.realpathSync(os.tmpdir());
const root=fs.mkdtempSync(path.join(scratchParent,'hpw-mackit-test-'));
const envSnapshot=keys=>keys.map(key=>[key,Object.hasOwn(process.env,key),process.env[key]]);
const restoreEnv=snapshot=>{for(const [key,present,value] of snapshot){if(present)process.env[key]=value;else delete process.env[key];}};
const outerEnv=envSnapshot(['HPW_WORK','HPW_REPO','HPW_MAC_LOCK_ROOT','HPW_MAC_GPU_LEASE']);
after(()=>{
  try{
    assert.ok(path.dirname(root)===scratchParent&&path.basename(root).startsWith('hpw-mackit-test-'));
    assert.ok(!path.resolve(root).startsWith(path.resolve(kit,'..')+path.sep));
    assert.equal(fs.lstatSync(root).isSymbolicLink(),false);
    fs.rmSync(root,{recursive:true,force:true});
  }finally{restoreEnv(outerEnv);}
});
// These roots must be set before env/kit imports capture SERVER_LIVE and overrides.
process.env.HPW_WORK=path.join(root,'work');
process.env.HPW_REPO=path.join(root,'repo');
process.env.HPW_MAC_LOCK_ROOT=path.join(root,'locks');
delete process.env.HPW_MAC_GPU_LEASE;
const HPW=await import('../../phaseD/env.mjs');
// A new regression must fail on the base, where this onboarding kit is absent.
assert.ok(fs.existsSync(path.join(kit,'macq.mjs')),'BASE REGRESSION: a recoverable Mac host queue must exist');
const {tick,reviewedBase,attachmentFiles,selfcheck}=await import(pathToFileURL(path.join(kit,'macq.mjs')).href);
const {parseHostJob,isMacJob,sha256,safePath,reportStatus,rewriteTask,atomicJSON}=await import(pathToFileURL(path.join(kit,'protocol.mjs')).href);
const {acquireGpu,leaseEnv}=await import(pathToFileURL(path.join(kit,'mac_gpulock.mjs')).href);
const {accountEnv}=await import(pathToFileURL(path.join(kit,'oa_codex_mac.mjs')).href);
const {assertAppleGPU}=await import(pathToFileURL(path.join(kit,'smoke_mac.mjs')).href);
const {run,checked}=await import(pathToFileURL(path.join(kit,'process.mjs')).href);
const {fileDigest}=await import(pathToFileURL(path.join(kit,'remote_mac.mjs')).href);
const {syncRepo}=await import(pathToFileURL(path.join(kit,'sync_repo.mjs')).href);
function singleHolder(t,name){
  const saved=envSnapshot(['HPW_MAC_LOCK_ROOT','HPW_MAC_GPU_SLOTS','HPW_MAC_GPU_LEASE']);
  const releases=[],handles=process.listeners('exit').length,lockRoot=path.join(root,name);
  t.after(()=>{
    try{
      for(const release of releases.toReversed())release();
      assert.equal(process.listeners('exit').length,handles,'All acquired GPU leases must be released');
      assert.deepEqual(fs.existsSync(lockRoot)?fs.readdirSync(lockRoot):[],[],'No live fixture owner may remain');
    }finally{restoreEnv(saved);assert.deepEqual(envSnapshot(saved.map(([key])=>key)),saved);}
  });
  process.env.HPW_MAC_LOCK_ROOT=lockRoot;
  process.env.HPW_MAC_GPU_SLOTS='1';
  delete process.env.HPW_MAC_GPU_LEASE;
  return release=>{releases.push(release);return release;};
}
const git=(cwd,args)=>checked('git',['-C',cwd,'-c','core.hooksPath=/dev/null','-c','user.name=Mac Kit Test','-c','user.email=mac-kit-test@localhost',...args],{timeoutMs:30000});
async function fixture(id='MAC1'){
  const dir=fs.mkdtempSync(path.join(root,'queue-')),repo=path.join(dir,'repo'),workRoot=path.join(dir,'work');fs.mkdirSync(repo);fs.mkdirSync(workRoot);
  await git(repo,['init','-b','noibo']);fs.writeFileSync(path.join(repo,'base.txt'),'base\n');await git(repo,['add','base.txt']);await git(repo,['commit','-m','base']);
  const baseSha=await git(repo,['rev-parse','HEAD']);
  const config={repo,workRoot,queue:path.join(workRoot,'queue'),jobsDir:path.join(workRoot,'jobs'),finalLog:path.join(workRoot,'final_gate.log'),stateDir:path.join(dir,'state')};
  for(const d of [config.queue,config.jobsDir,config.stateDir])fs.mkdirSync(d,{recursive:true});
  fs.writeFileSync(path.resolve(config.jobsDir,'..','mac.enabled'),'');
  fs.writeFileSync(path.join(config.jobsDir,`${id}.md`),'Implement a tiny host fixture.');
  fs.writeFileSync(path.join(config.queue,`01-${id}.job`),`ID=${id}\nBASE=noibo\nTIMEOUT=2\nNEED_MB=3000\nGPU=1\nCODEX=mac\nAFTER=''\n`);
  const remote={state:'absent',submissions:0,uploads:0,downloads:0,loseAck:false,failDownload:false,
    async call(op,request){
      if(op==='status')return {ready:true,installed:true,platform:'darwin',arch:'arm64',running:[],freeMB:50000};
      if(op==='poll')return {ok:true,state:this.state,...(this.state==='done'?{result:this.result}:{pid:process.pid,at:new Date().toISOString(),bytes:10})};
      if(op==='submit'){this.submissions++;this.request=request;this.state='running';if(this.loseAck){this.loseAck=false;throw new Error('simulated lost SSH acknowledgement');}return {ok:true,state:'accepted'};}
      throw new Error('Unexpected RPC');
    },
    async upload(request,file){this.uploads++;assert.equal(await fileDigest(file),request.sha256);},
    async download(job,file,target){this.downloads++;if(this.failDownload){this.failDownload=false;throw new Error('simulated broken artifact transfer');}fs.copyFileSync(path.join(this.artifacts,file),target);},
    async complete(){
      this.artifacts=path.join(dir,'remote-artifacts');fs.mkdirSync(this.artifacts);
      await git(repo,['checkout','-b',`mac/${id}`]);fs.writeFileSync(path.join(repo,'feature.txt'),'mac feature\n');await git(repo,['add','feature.txt']);await git(repo,['commit','-m','host feature']);
      const resultSha=await git(repo,['rev-parse','HEAD']);await git(repo,['bundle','create',path.join(this.artifacts,'branch.bundle'),`refs/heads/mac/${id}`]);await git(repo,['checkout','noibo']);
      fs.writeFileSync(path.join(this.artifacts,`${id}_REPORT.md`),'Fixture verified.\n\nSTATUS: GO\n');fs.writeFileSync(path.join(this.artifacts,'runner.log'),'runner complete\n');
      const files=[];for(const file of fs.readdirSync(this.artifacts))files.push({file,bytes:fs.statSync(path.join(this.artifacts,file)).size,sha256:await fileDigest(path.join(this.artifacts,file))});
      this.result={id,baseSha,branch:`mac/${id}`,resultSha,rc:0,status:'STATUS: GO',files,summary:{ok:true}};this.state='done';
    }};
  return {id,dir,config,remote,repo,baseSha};
}

test('queue recovers from lost submit acknowledgement and imports a real Git bundle once',async()=>{
  const f=await fixture();f.remote.loseAck=true;
  assert.equal((await tick(f.config,f.remote)).ok,false);
  assert.ok(fs.existsSync(path.join(f.config.queue,'01-MAC1.running')));
  await tick(f.config,f.remote);assert.equal(f.remote.submissions,1);
  await f.remote.complete();assert.equal((await tick(f.config,f.remote)).ok,true);
  assert.equal(await git(f.repo,['rev-parse','fix/MAC1']),f.remote.result.resultSha);
  assert.ok(fs.readFileSync(path.join(f.config.workRoot,'jobs-out/MAC1/MAC1_REPORT.md'),'utf8').endsWith('STATUS: GO\n'));
  assert.ok(fs.existsSync(path.join(f.config.queue,'01-MAC1.done')));
  await tick(f.config,f.remote);
  const log=fs.readFileSync(f.config.finalLog,'utf8');assert.equal((log.match(/^HOSTQ_DONE MAC1 /gm)||[]).length,1);
});
test('bootstrap Git sync is idempotent and preserves the owner checkout on later setup',async()=>{
  const f=await fixture('BOOTSTRAP'),mirror=path.join(f.dir,'mac-repo'),bundle=path.join(f.dir,'bootstrap.bundle');
  await git(f.repo,['bundle','create',bundle,'refs/heads/noibo']);
  await syncRepo({repo:mirror,bundle});assert.equal(await git(mirror,['rev-parse','HEAD']),f.baseSha);
  fs.writeFileSync(path.join(mirror,'owner-note.txt'),'owner work');await git(mirror,['add','.']);await git(mirror,['commit','-m','owner changes']);
  const ownerHead=await git(mirror,['rev-parse','HEAD']);fs.writeFileSync(path.join(mirror,'uncommitted.txt'),'keep me');
  fs.writeFileSync(path.join(f.repo,'next.txt'),'new noibo');await git(f.repo,['add','.']);await git(f.repo,['commit','-m','next base']);
  const next=await git(f.repo,['rev-parse','HEAD']);fs.rmSync(bundle);await git(f.repo,['bundle','create',bundle,'refs/heads/noibo']);
  await syncRepo({repo:mirror,bundle});await syncRepo({repo:mirror,bundle});
  assert.equal(await git(mirror,['rev-parse','HEAD']),ownerHead);assert.equal(await git(mirror,['rev-parse','refs/remotes/laptop/noibo']),next);
  assert.equal(fs.readFileSync(path.join(mirror,'uncommitted.txt'),'utf8'),'keep me');
});
test('broken result pull cannot publish DONE; retry resumes by artifact digest',async()=>{
  const f=await fixture('PULL');await tick(f.config,f.remote);await f.remote.complete();f.remote.failDownload=true;
  assert.equal((await tick(f.config,f.remote)).ok,false);
  assert.ok(!fs.readFileSync(f.config.finalLog,'utf8').includes('HOSTQ_DONE'));
  assert.ok(!fs.existsSync(path.join(f.config.queue,'01-PULL.rc')));
  await tick(f.config,f.remote);assert.ok(fs.existsSync(path.join(f.config.queue,'01-PULL.done')));
  assert.equal(f.remote.submissions,1);
});
test('completion event is recovered if laptop stopped after .done rename',async()=>{
  const f=await fixture('EVENT');await tick(f.config,f.remote);await f.remote.complete();await tick(f.config,f.remote);
  fs.writeFileSync(f.config.finalLog,fs.readFileSync(f.config.finalLog,'utf8').split('\n').filter(x=>!x.startsWith('HOSTQ_DONE')).join('\n'));
  await tick(f.config,f.remote);assert.equal((fs.readFileSync(f.config.finalLog,'utf8').match(/^HOSTQ_DONE EVENT /gm)||[]).length,1);
});
test('AFTER, PAUSE, and RAM reserve prevent starting work',async()=>{
  const f=await fixture('WAIT'),job=path.join(f.config.queue,'01-WAIT.job');fs.appendFileSync(job,"AFTER='^NOIBO_MERGED parent '\n");
  await tick(f.config,f.remote);assert.equal(f.remote.submissions,0);
  fs.writeFileSync(f.config.finalLog,'NOIBO_MERGED parent 12:00\n');fs.writeFileSync(path.join(f.config.stateDir,'PAUSE'),'');
  await tick(f.config,f.remote);assert.equal(f.remote.submissions,0);fs.rmSync(path.join(f.config.stateDir,'PAUSE'));
  const call=f.remote.call.bind(f.remote);f.remote.call=async(op,req)=>op==='status'?{...await call(op,req),freeMB:4000}:call(op,req);
  await tick(f.config,f.remote);assert.equal(f.remote.submissions,0);
});
test('return branch conflict is preserved and cannot produce DONE',async()=>{
  const f=await fixture('CLASH');await tick(f.config,f.remote);await f.remote.complete();
  await git(f.repo,['checkout','-b','fix/CLASH']);fs.writeFileSync(path.join(f.repo,'local.txt'),'local');await git(f.repo,['add','.']);await git(f.repo,['commit','-m','independent local work']);await git(f.repo,['checkout','noibo']);
  const old=await git(f.repo,['rev-parse','fix/CLASH']);assert.equal((await tick(f.config,f.remote)).ok,false);
  assert.equal(await git(f.repo,['rev-parse','fix/CLASH']),old);assert.ok(!fs.readFileSync(f.config.finalLog,'utf8').includes('HOSTQ_DONE'));
});
test('an active local worktree branch cannot be moved even by a fast forward',async()=>{
  const f=await fixture('ACTIVE');await tick(f.config,f.remote);await f.remote.complete();
  await git(f.repo,['worktree','add','-b','fix/ACTIVE',path.join(f.dir,'active-worktree'),f.baseSha]);
  assert.equal((await tick(f.config,f.remote)).ok,false);
  assert.equal(await git(f.repo,['rev-parse','fix/ACTIVE']),f.baseSha);
  assert.ok(!fs.existsSync(path.join(f.config.queue,'01-ACTIVE.done')));
});
test('unrelated hostq .done files using other shell fields do not break the Mac lane',async()=>{
  const f=await fixture('MIXED');fs.writeFileSync(path.join(f.config.queue,'00-OTHER.done'),"ID=OTHER\nHOST_ONLY_FIELD=(legacy)\n");
  assert.equal((await tick(f.config,f.remote)).ok,true);assert.equal(f.remote.submissions,1);
});
test('Blender/Safari capability reserves the GPU even without an explicit GPU=1',async()=>{
  const f=await fixture('CAPABILITY'),file=path.join(f.config.queue,'01-CAPABILITY.job');
  fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('GPU=1',"GPU=0\nREQUIRES='blender,safari'"));
  await tick(f.config,f.remote);assert.equal(f.remote.request.gpu,1);
});
test('artifact bytes must match their manifest before a branch or completion is published',async()=>{
  const f=await fixture('DIGEST');await tick(f.config,f.remote);await f.remote.complete();
  const original=f.remote.result.files.find(x=>x.file==='runner.log').sha256;
  f.remote.result.files.find(x=>x.file==='runner.log').sha256='0'.repeat(64);
  assert.equal((await tick(f.config,f.remote)).ok,false);assert.ok(!fs.existsSync(path.join(f.config.queue,'01-DIGEST.done')));
  f.remote.result.files.find(x=>x.file==='runner.log').sha256=original;
  assert.equal((await tick(f.config,f.remote)).ok,true);
});
test('malformed report and malicious artifact paths fail closed',async()=>{
  const f=await fixture('PATH');await tick(f.config,f.remote);await f.remote.complete();
  f.remote.result.files[0].file='../escape';assert.equal((await tick(f.config,f.remote)).ok,false);
  assert.ok(!fs.existsSync(path.join(f.config.queue,'01-PATH.done')));
  assert.throws(()=>reportStatus('STATUS: GO\nmore text'),/Report/);
});
test('unreviewed box bases are rejected before a host can execute them',async()=>{
  const f=await fixture('TRUST');await assert.rejects(reviewedBase(f.config,'box/unreviewed'),/Unreviewed/);
  await git(f.repo,['checkout','-b','unsafe']);fs.writeFileSync(path.join(f.repo,'relay.txt'),'relay');await git(f.repo,['add','.']);
  await git(f.repo,['-c','user.name=hp-box','-c','user.email=box@localhost','commit','-m','relay']);await git(f.repo,['checkout','noibo']);
  await assert.rejects(reviewedBase(f.config,'unsafe'),/box commits/);
});
test('queue parser never evaluates shell text and keeps host routing separate',()=>{
  const base="ID=A\nBASE=noibo\nTIMEOUT=2\nNEED_MB=3000\n";
  assert.throws(()=>parseHostJob(base+'CODEX=$(touch hacked)\n'),/Unsupported/);
  assert.throws(()=>parseHostJob(base+'GPU=1; echo hacked\n'),/Unsupported/);
  assert.equal(isMacJob(parseHostJob(base+'CODEX=x20\n')),false);
  assert.equal(isMacJob(parseHostJob(base+'GPU=1\n')),false); // bare GPU=1 stays a Windows-GPU job
  assert.equal(isMacJob(parseHostJob(base+'GPU=1\nCODEX=mac\n')),true);
  assert.equal(isMacJob(parseHostJob(base+"REQUIRES='blender,safari'\n")),true);
});
test('attachments refuse credential paths, links, traversal, and scans deeper than four levels',()=>{
  const d=fs.mkdtempSync(path.join(root,'attach-'));fs.mkdirSync(path.join(d,'inputs'));fs.writeFileSync(path.join(d,'inputs/a.txt'),'a');
  assert.equal(attachmentFiles(d,['inputs']).length,1);
  assert.throws(()=>attachmentFiles(d,['../outside']),/Unsafe/);assert.throws(()=>attachmentFiles(d,['.ssh/key']),/private/);
  fs.mkdirSync(path.join(d,'inputs/a/b/c/d/e'),{recursive:true});assert.throws(()=>attachmentFiles(d,['inputs']),/depth/);
});
test('path translation handles hp-world prefix inside hp-world-work correctly',()=>{
  const request={id:'A',attachments:['inputs/model.glb'],laptopWork:`${HPW.HPW_WORK}`,laptopRepo:`${HPW.HPW_REPO}`};
  const remote={cwd:'/Users/test/wt/A',out:'/Users/test/out/A',work:'/Users/test/work',inputs:'/Users/test/input/A'};
  const text=`${HPW.HPW_WORK}/box-attach/primer/test_select.mjs ${HPW.HPW_REPO}/tools/diag.mjs ${HPW.HPW_WORK}/inputs/model.glb`;
  assert.equal(rewriteTask(text,request,remote),'/Users/test/work/box-attach/primer/test_select.mjs /Users/test/wt/A/tools/diag.mjs /Users/test/input/A/inputs/model.glb');
});
test('Codex environment drops provider/API/Claude credentials',()=>{
  const env=accountEnv({HOME:'/Users/test',PATH:'/usr/bin',ANTHROPIC_API_KEY:'private',OPENAI_API_KEY:'private',LP_KEY:'private',CLAUDE_CONFIG_DIR:'/private',HP_CODEX_HOME:'/laptop',CODEX_HOME:'/laptop',NODE_OPTIONS:'--require=untrusted'});
  for(const name of ['ANTHROPIC_API_KEY','OPENAI_API_KEY','LP_KEY','CLAUDE_CONFIG_DIR','HP_CODEX_HOME'])assert.equal(env[name],undefined);
  assert.equal(env.CODEX_HOME,'/Users/test/.codex-mac'.replaceAll('/',path.sep));assert.ok(env.NODE_OPTIONS.includes('mac_compat.mjs'));
});
test('real GPU gate rejects software WebGL even if a context is created',()=>{
  assert.throws(()=>assertAppleGPU({webgl2:true,renderer:'ANGLE SwiftShader'}),/Real Apple/);
  assert.throws(()=>assertAppleGPU({webgl2:false,renderer:'Apple M-series'}),/Real Apple/);
  assert.equal(assertAppleGPU({webgl2:true,renderer:'ANGLE (Apple, Apple M-series, Metal)'}).webgl2,true);
});
test('Node 24 hooks redirect repo imports, Metal flags, and the legacy gpulock CLI entry',async()=>{
  const dir=fs.mkdtempSync(path.join(root,'hooks-')),qa=path.join(dir,'tools','qa');fs.mkdirSync(qa,{recursive:true});
  const original=path.join(qa,'gpulock.mjs');fs.writeFileSync(original,"throw new Error('Windows lock must not execute');");
  const launch=path.join(qa,'launch.mjs');fs.writeFileSync(launch,"export const args=['--use-angle=d3d11'];");
  const preload=path.join(dir,'preload.mjs');fs.writeFileSync(preload,`import {installMacHooks} from ${JSON.stringify(pathToFileURL(path.join(kit,'mac_compat.mjs')).href)}; installMacHooks();`);
  const script=`const g=await import(${JSON.stringify(pathToFileURL(original).href)});const l=await import(${JSON.stringify(pathToFileURL(launch).href)});if(g.GPU_SLOT()!=='apple'||l.args[0]!=='--use-angle=metal')throw Error('compatibility hooks failed');console.log('MAC_HOOKS_OK');`;
  assert.equal(await checked(process.execPath,['--import',pathToFileURL(preload).href,'--input-type=module','-e',script],{timeoutMs:15000}),'MAC_HOOKS_OK');
  const marker=path.join(dir,'slot.txt'),lockRoot=path.join(dir,'locks');
  await checked(process.execPath,['--import',pathToFileURL(preload).href,original,'run','--timeout-sec','10','--',process.execPath,'-e',`require('fs').writeFileSync(${JSON.stringify(marker)},process.env.HPW_GPU);`],
    {timeoutMs:15000,env:{...process.env,HPW_MAC_LOCK_ROOT:lockRoot,HPW_MAC_GPU_LEASE:''}});
  assert.equal(fs.readFileSync(marker,'utf8'),'apple');assert.ok(!fs.existsSync(path.join(lockRoot,'apple-gpu.lock')));
});
test('a live GPU holder cannot be stolen just because mtime is old',async t=>{
  const keep=singleHolder(t,'gpu-live');
  const release=await acquireGpu('live owner',1000).then(keep);fs.utimesSync(release.lockDir,new Date(0),new Date(0));
  try{await assert.rejects(acquireGpu('contender',100).then(keep),/GPU lock timeout/);assert.ok(fs.existsSync(release.lockDir));}finally{release();}
});
test('inherited GPU lease serializes siblings but permits nested descendants',async t=>{
  const keep=singleHolder(t,'gpu-nested');
  const parent=await acquireGpu('parent',1000).then(keep);process.env.HPW_MAC_GPU_LEASE=leaseEnv(parent).HPW_MAC_GPU_LEASE;
  const first=await acquireGpu('first child',1000).then(keep);
  try{
    parent();assert.ok(fs.existsSync(parent.lockDir),'Parent cannot remove an active descendant lease');
    await assert.rejects(acquireGpu('sibling',100).then(keep),/timeout/);
    process.env.HPW_MAC_GPU_LEASE=leaseEnv(first).HPW_MAC_GPU_LEASE;
    const nested=await acquireGpu('grandchild',1000).then(keep);assert.ok(nested.lockDir.endsWith(path.join('child','child')));nested();
  }finally{first();parent();delete process.env.HPW_MAC_GPU_LEASE;}
});
test('dead GPU owner is recovered; forged inheritance cannot bypass a live owner',async t=>{
  const keep=singleHolder(t,'gpu-reap');fs.mkdirSync(process.env.HPW_MAC_LOCK_ROOT);
  const d=path.join(process.env.HPW_MAC_LOCK_ROOT,'apple-gpu.lock');fs.mkdirSync(d);fs.writeFileSync(path.join(d,'owner.json'),JSON.stringify({pid:2147483646,token:'dead'}));
  const live=await acquireGpu('recovery',1000).then(keep);process.env.HPW_MAC_GPU_LEASE=JSON.stringify({...live.lease,token:'forged'});
  try{await assert.rejects(acquireGpu('forged',100).then(keep),/timeout/);}finally{delete process.env.HPW_MAC_GPU_LEASE;live();}
});
test('GPU lock cannot be reclaimed while a recorded child process is still alive',async t=>{
  const keep=singleHolder(t,'gpu-child-alive');fs.mkdirSync(process.env.HPW_MAC_LOCK_ROOT);
  const d=path.join(process.env.HPW_MAC_LOCK_ROOT,'apple-gpu.lock');fs.mkdirSync(d);
  fs.writeFileSync(path.join(d,'owner.json'),JSON.stringify({pid:2147483646,pids:[process.pid],token:'tracked-child'}));
  try{await assert.rejects(acquireGpu('unsafe reaper',100).then(keep),/timeout/);assert.ok(fs.existsSync(d));}
  finally{fs.rmSync(d,{recursive:true,force:true});}
});
test('subprocess deadline terminates descendants rather than orphaning background work',async()=>{
  const marker=path.join(root,'child-heartbeat.txt');
  const child=`const fs=require('fs');setInterval(()=>fs.appendFileSync(${JSON.stringify(marker)},'x'),20);`;
  const parent=`require('child_process').spawn(process.execPath,['-e',${JSON.stringify(child)}],{stdio:'inherit'});setInterval(()=>{},1000);`;
  const r=await run(process.execPath,['-e',parent],{timeoutMs:800});assert.equal(r.timedOut,true);
  assert.ok(fs.existsSync(marker));const before=fs.statSync(marker).size;await new Promise(r=>setTimeout(r,200));assert.equal(fs.statSync(marker).size,before);
});
test('selfcheck detects an orphan remote job and a dead/stale local loop',async()=>{
  const f=await fixture('ORPHAN');await tick(f.config,f.remote);f.remote.state='orphan';atomicJSON(path.join(f.config.stateDir,'heartbeat.json'),{pid:2147483646,at:0});
  const result=await selfcheck(f.config,f.remote);assert.equal(result.ok,false);assert.ok(result.issues.some(x=>x.includes('remote orphan')));assert.ok(result.issues.some(x=>x.includes('heartbeat')));
});
test('NX86 explicit one-slot pool rejects a contender and restores its environment',async t=>{
  t.diagnostic('NX86_POOL '+JSON.stringify(await verifyPool(1,pathToFileURL(path.join(kit,'mac_gpulock.mjs')).href)));
});
test('NX86 explicit three-slot pool permits neighbors and rejects saturation',async t=>{
  t.diagnostic('NX86_POOL '+JSON.stringify(await verifyPool(3,pathToFileURL(path.join(kit,'mac_gpulock.mjs')).href)));
});
