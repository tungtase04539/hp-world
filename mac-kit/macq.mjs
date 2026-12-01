import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checked, run } from './process.mjs';
import { readJSON, atomicJSON, parseHostJob, isMacJob, needsGpu, reportStatus, safePath, plainFile, validId, SHA_RE, sha256, alive, relativeFile } from './protocol.mjs';
import { fileDigest } from './remote_mac.mjs';
import { KIT, loadConfig, SSHTransport } from './transport.mjs';

const hm=()=>new Date().toTimeString().slice(0,5);
const git=(repo,args,timeoutMs=120000)=>checked('git',['-C',repo,'-c','core.hooksPath=/dev/null',...args],{timeoutMs});
const optionalJSON=file=>{try{return readJSON(file);}catch(e){if(e.code==='ENOENT')return null;throw e;}};
function appendEvent(config,line){fs.mkdirSync(path.dirname(config.finalLog),{recursive:true});fs.appendFileSync(config.finalLog,line+'\n');}
function hasEvent(config,prefix){try{return fs.readFileSync(config.finalLog,'utf8').split(/\r?\n/).some(line=>line.startsWith(prefix));}catch(e){if(e.code==='ENOENT')return false;throw e;}}
function emitDone(config,stem,final){
  const prefix=`HOSTQ_DONE ${final.id} `;
  if(!hasEvent(config,prefix))appendEvent(config,`${prefix}rc=${final.rc} ${final.status} ${hm()} (mac) lane=mac branch=${final.branch||'none'}`);
}
export async function reviewedBase(config,base){
  if(base.startsWith('box/')||base.includes('/box/'))throw new Error('Unreviewed box branch cannot run on the Mac host');
  const sha=await git(config.repo,['rev-parse','--verify','--end-of-options',`${base}^{commit}`]);
  const reviewed=[];
  for(const ref of ['refs/heads/noibo','refs/heads/tonghop']){
    const r=await run('git',['-C',config.repo,'show-ref','--verify','--quiet',ref],{timeoutMs:30000});if(r.code===0)reviewed.push(ref);
  }
  if(!reviewed.length)throw new Error('No reviewed noibo/tonghop reference available');
  const authors=await git(config.repo,['log','--format=%an <%ae>',sha,'--not',...reviewed]);
  if(/hp-box|box@localhost/i.test(authors))throw new Error('Base contains box commits not yet reviewed/merged');
  return sha;
}
// 10/11: mỗi việc từng tạo base.git + base.bundle ĐẦY ĐỦ lịch sử (2,3 GB ×2) ⇒ ổ C đầy 2 lần. Nay: MỘT kho gương dùng chung
// (state/_mirror.git, nạp thêm dần) + bundle MỎNG "base ^<commit Mac đã có>" (state/mac_known_sha, cập nhật sau mỗi lần gửi).
export async function makeBaseBundle(config,sha,dir){
  const bundle=path.join(dir,'base.bundle');
  if(fs.existsSync(bundle))return bundle;
  const mirror=path.join(config.stateDir,'_mirror.git'),knownFile=path.join(config.stateDir,'mac_known_sha');
  if(!fs.existsSync(mirror))await checked('git',['init','--bare',mirror],{timeoutMs:30000});
  await git(mirror,['fetch','--no-tags',config.repo,`+${sha}:refs/heads/base`],1200000);
  const known=fs.existsSync(knownFile)?fs.readFileSync(knownFile,'utf8').trim():'';
  let exclude=[];
  if(SHA_RE.test(known)){
    const has=await run('git',['-C',mirror,'cat-file','-e',`${known}^{commit}`],{timeoutMs:30000});
    if(has.code!==0)await run('git',['-C',mirror,'fetch','--no-tags',config.repo,`+${known}:refs/heads/known`],{timeoutMs:1200000});
    const anc=await run('git',['-C',mirror,'merge-base','--is-ancestor',known,sha],{timeoutMs:60000});
    if(anc.code===0)exclude=[known===sha?`^${sha}^`:`^${known}`];
  }
  await git(mirror,['bundle','create',bundle,'refs/heads/base',...exclude],1200000);
  return bundle;
}
export function markMacKnown(config,sha){if(SHA_RE.test(sha))fs.writeFileSync(path.join(config.stateDir,'mac_known_sha'),sha+'\n');}
export function attachmentFiles(workRoot,roots){
  const result=[],seen=new Set();let total=0;
  const walk=(rel,depth)=>{
    relativeFile(rel);const full=safePath(workRoot,rel),st=fs.lstatSync(full);
    if(depth>4)throw new Error('Attachment scan exceeds depth 4');
    if(st.isDirectory()){for(const name of fs.readdirSync(full))walk(`${rel}/${name}`,depth+1);}
    else{plainFile(full);if(!seen.has(rel)){result.push({rel,full});seen.add(rel);total+=st.size;}}
    if(result.length>512||total>4*1024**3)throw new Error('Attachments exceed 512 files / 4 GiB');
  };
  for(const rel of roots)walk(rel,0);return result;
}
async function importBranch(config,result,pull){
  if(!result.branch){if(result.resultSha||result.rc===0)throw new Error('Successful result requires a branch');return null;}
  if(result.branch!==`mac/${result.id}`||!SHA_RE.test(result.resultSha))throw new Error('Unexpected result branch/commit');
  const bundle=safePath(pull,'branch.bundle');
  await git(config.repo,['bundle','verify',bundle]);
  const heads=await git(config.repo,['bundle','list-heads',bundle]);
  if(heads!==`${result.resultSha} refs/heads/${result.branch}`)throw new Error('Unexpected refs in return bundle');
  const quarantine=`refs/macq/${result.id}`;
  await git(config.repo,['fetch','--no-tags',bundle,`refs/heads/${result.branch}:${quarantine}`],1200000);
  const anc=await run('git',['-C',config.repo,'merge-base','--is-ancestor',result.baseSha,result.resultSha],{timeoutMs:60000});
  if(anc.code!==0)throw new Error('Returned branch is not descended from its pinned base');
  const dest=`refs/heads/fix/${result.id}`;
  const old=await run('git',['-C',config.repo,'rev-parse','--verify',dest],{timeoutMs:30000});
  const prior=old.code===0?old.stdout.toString().trim():'0'.repeat(40);
  if(old.code===0){const ff=await run('git',['-C',config.repo,'merge-base','--is-ancestor',prior,result.resultSha],{timeoutMs:60000});if(ff.code!==0)throw new Error('Local fix branch conflicts: refusing to overwrite it');}
  if(prior!==result.resultSha){
    const active=await git(config.repo,['worktree','list','--porcelain']);
    if(active.split(/\r?\n/).includes(`branch ${dest}`))throw new Error('Local fix branch is checked out: refusing to move an active worktree');
    await git(config.repo,['update-ref',dest,result.resultSha,prior]);
  }
  return `fix/${result.id}`;
}
export async function finishJob(config,stem,request,result,transport){
  if(result.id!==request.id||result.baseSha!==request.baseSha||![0,1].includes(result.rc))throw new Error('Remote result does not match the immutable request');
  if(!Array.isArray(result.files)||result.files.length>512)throw new Error('Invalid evidence manifest');
  const names=new Set();let total=0;
  for(const item of result.files){
    relativeFile(item.file);if(names.has(item.file)||!Number.isSafeInteger(item.bytes)||item.bytes<0||item.bytes>4*1024**3||!/^[a-f0-9]{64}$/.test(item.sha256))throw new Error('Invalid/duplicate artifact');
    names.add(item.file);total+=item.bytes;
  }
  if(total>8*1024**3||!names.has(`${request.id}_REPORT.md`)||(result.branch&&!names.has('branch.bundle')))throw new Error('Missing/oversize result artifacts');
  const dir=safePath(config.stateDir,request.id,{missing:true}),pull=path.join(dir,'pull');fs.mkdirSync(pull,{recursive:true});
  for(const item of result.files){
    const target=safePath(pull,item.file,{missing:true});fs.mkdirSync(path.dirname(target),{recursive:true});
    if(fs.existsSync(target)&&plainFile(target).size===item.bytes&&await fileDigest(target)===item.sha256)continue;
    const tmp=safePath(pull,`${item.file}.part`,{missing:true});
    await transport.download(request.id,item.file,tmp,item.bytes);
    if(plainFile(tmp).size!==item.bytes||await fileDigest(tmp)!==item.sha256)throw new Error(`Evidence digest mismatch: ${item.file}`);
    fs.renameSync(tmp,target);
  }
  const report=fs.readFileSync(safePath(pull,`${request.id}_REPORT.md`),'utf8'),status=reportStatus(report);
  if(status!==result.status||(result.rc===0)!==(status==='STATUS: GO'))throw new Error('Result/report status mismatch');
  const branch=await importBranch(config,result,pull);
  const out=safePath(config.workRoot,`jobs-out/${request.id}`,{missing:true});fs.mkdirSync(out,{recursive:true});
  for(const item of result.files){
    const rel=item.file===`${request.id}_REPORT.md`?item.file:`mac/${item.file}`;
    const target=safePath(out,rel,{missing:true});fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(safePath(pull,item.file),target);
  }
  const log=safePath(config.queue,`${stem}.log`,{missing:true});
  const runner=names.has('runner.log')?fs.readFileSync(path.join(pull,'runner.log'),'utf8'):'';
  fs.writeFileSync(log,runner+'\n'+JSON.stringify(result.summary||{ok:result.rc===0})+'\n'+status+'\n');
  const final={id:request.id,rc:result.rc,status,branch,sha:result.resultSha,at:new Date().toISOString()};
  atomicJSON(path.join(dir,'final.json'),final);
  fs.writeFileSync(safePath(config.queue,`${stem}.rc`,{missing:true}),String(result.rc)+'\n');
  fs.renameSync(safePath(config.queue,`${stem}.running`),safePath(config.queue,`${stem}.done`,{missing:true}));
  // Completion is published LAST. A disconnect cannot trigger advwatch early.
  emitDone(config,stem,final);return final;
}
async function processRunning(config,stem,transport){
  const file=safePath(config.queue,`${stem}.running`),job=parseHostJob(fs.readFileSync(file,'utf8'));
  if(!isMacJob(job))return;
  const dir=safePath(config.stateDir,job.ID,{missing:true});fs.mkdirSync(dir,{recursive:true});
  let request=optionalJSON(path.join(dir,'request.json'));
  if(!request){
    const specFile=safePath(config.jobsDir,`${job.ID}.md`);plainFile(specFile);const spec=fs.readFileSync(specFile,'utf8');
    const roots=(job.MAC_ATTACH||'').split(';').filter(Boolean);attachmentFiles(config.workRoot,roots);
    request={id:job.ID,baseSha:await reviewedBase(config,job.BASE),specSha:sha256(spec),spec,timeoutMin:Number(job.TIMEOUT),
      gpu:needsGpu(job)?1:0,keepAudit:Number(job.KEEP_AUDIT||0),model:(job.MODEL||'gpt-6.1-sol').replace(/^cx\//,'').replace(/\(max\)$/,''),
      attachments:roots,laptopWork:config.workRoot.replaceAll('\\','/'),laptopRepo:config.repo.replaceAll('\\','/')};
    atomicJSON(path.join(dir,'request.json'),request);
  }
  let remote=await transport.call('poll',{id:job.ID});
  if(remote.state==='absent'){
    const bundle=await makeBaseBundle(config,request.baseSha,dir);
    await transport.upload({id:job.ID,kind:'bundle',sha256:await fileDigest(bundle)},bundle);
    for(const item of attachmentFiles(config.workRoot,request.attachments))
      await transport.upload({id:job.ID,kind:'input',file:item.rel,sha256:await fileDigest(item.full)},item.full);
    remote=await transport.call('submit',request);
    markMacKnown(config,request.baseSha);   // Mac nạp base này vào refs/heads/mac-base/<id> ⇒ lần gửi sau chỉ cần phần chênh
    fs.writeFileSync(safePath(config.queue,`${stem}.sent`,{missing:true}),fs.readFileSync(file));
  }
  atomicJSON(path.join(dir,'remote.json'),remote);
  if(remote.state==='orphan')throw new Error(`${job.ID}: remote process died without a result; inspect runner.log, do not relaunch blindly`);
  if(remote.state==='done')return finishJob(config,stem,request,remote.result,transport);
  const prior=optionalJSON(path.join(dir,'progress.json'));
  atomicJSON(path.join(dir,'progress.json'),{bytes:remote.bytes||0,changedAt:prior&&prior.bytes===(remote.bytes||0)?prior.changedAt:Date.now(),at:Date.now()});
}
export async function tick(config,transport=new SSHTransport(config)){
  if(!fs.existsSync(path.resolve(config.jobsDir,'..','mac.enabled')))return {ok:true,disabled:true};
  fs.mkdirSync(config.queue,{recursive:true});fs.mkdirSync(config.stateDir,{recursive:true});
  const beat=()=>atomicJSON(path.join(config.stateDir,'heartbeat.json'),{pid:process.pid,at:Date.now()});beat();
  const list=()=>fs.readdirSync(config.queue).sort();
  for(const name of list().filter(n=>n.endsWith('.done'))){
    let job;try{job=parseHostJob(fs.readFileSync(safePath(config.queue,name),'utf8'));}catch{continue;}
    if(!isMacJob(job))continue;const final=optionalJSON(safePath(config.stateDir,`${job.ID}/final.json`,{missing:true}));if(final)emitDone(config,name.slice(0,-5),final);
  }
  const errors=[];
  const running=list().filter(n=>n.endsWith('.running')).filter(n=>{try{return isMacJob(parseHostJob(fs.readFileSync(safePath(config.queue,n),'utf8')));}catch{return false;}});
  for(const name of running){try{await processRunning(config,name.slice(0,-8),transport);}catch(e){errors.push(e.message);appendEvent(config,`HOSTQ_STALL ${name} ${hm()} lane=mac ${e.message.replace(/[\r\n]+/g,' ')}`);}}
  if(fs.existsSync(path.join(config.queue,'PAUSE'))||fs.existsSync(path.join(config.stateDir,'PAUSE')))return {ok:!errors.length,errors,paused:true};
  // 10/11 (chủ dự án: "rất cần xong sớm"): nhiều việc song song trên Mac (MAC_SLOTS, mặc định 4); GPU vẫn tuần tự nhờ mac_gpulock.
  const SLOTS=Math.max(1,Number(process.env.MAC_SLOTS||config.slots||4));
  if(running.length>=SLOTS) return {ok:!errors.length,errors};
  // 10/11: NK1bFU chết vì chờ khoá GPU khi NK1d (Blender) giữ GPU ⇒ chỉ MỘT việc cần GPU chạy một lúc; việc không GPU vẫn song song.
  const GPU_SLOTS=Math.max(1,Number(process.env.MAC_GPU_SLOTS||3));
  const gpuRunning=running.filter(n=>{try{return needsGpu(parseHostJob(fs.readFileSync(safePath(config.queue,n),'utf8')));}catch{return false;}}).length;
  const globalLog=fs.existsSync(config.finalLog)?fs.readFileSync(config.finalLog,'utf8'):'';
  for(const name of list().filter(n=>n.endsWith('.job'))){
    let job;try{job=parseHostJob(fs.readFileSync(safePath(config.queue,name),'utf8'));}catch(e){if(/^CODEX=mac\s*$/m.test(fs.readFileSync(safePath(config.queue,name),'utf8')))errors.push(`${name}: ${e.message}`);continue;}
    if(!isMacJob(job))continue;
    if(needsGpu(job)&&gpuRunning>=GPU_SLOTS)continue;
    if(job.AFTER&&!new RegExp(job.AFTER,'m').test(globalLog))continue;
    const state=await transport.call('status');if(!state.ready||state.platform!=='darwin'||state.arch!=='arm64')throw new Error('Mac is not ready/native arm64');
    if(state.running.length>=SLOTS)break;
    if(Number.isFinite(state.freeMB)&&state.freeMB<Number(job.NEED_MB)+8192)break;
    // Reject bad bases BEFORE claiming the host job.
    await reviewedBase(config,job.BASE);
    const stem=name.slice(0,-4),target=safePath(config.queue,`${stem}.running`,{missing:true});
    if(fs.existsSync(target)||fs.existsSync(path.join(config.queue,`${stem}.done`)))throw new Error('Duplicate queue stem');
    fs.renameSync(safePath(config.queue,name),target);fs.appendFileSync(target,'\nCODEX=mac\n');
    if(!hasEvent(config,`HOSTQ_START ${job.ID} `))appendEvent(config,`HOSTQ_START ${job.ID} ${hm()} availMB=${state.freeMB||0} gpu=${needsGpu(job)?1:0} lane=mac`);
    try{await processRunning(config,stem,transport);}catch(e){errors.push(e.message);appendEvent(config,`HOSTQ_STALL ${job.ID} ${hm()} lane=mac ${e.message.replace(/[\r\n]+/g,' ')}`);}
    break;
  }
  atomicJSON(path.join(config.stateDir,'heartbeat.json'),{pid:process.pid,at:Date.now(),errors});return {ok:!errors.length,errors};
}
export async function selfcheck(config,transport=new SSHTransport(config)){
  const issues=[];let remote;
  try{remote=await transport.call('status');if(!remote.installed||!remote.ready)issues.push('Mac setup/smoke gate incomplete');}catch(e){issues.push(`SSH/RPC unavailable: ${e.message}`);}
  const heartbeat=optionalJSON(path.join(config.stateDir,'heartbeat.json'));
  if(!heartbeat||Date.now()-heartbeat.at>180000||!alive(heartbeat.pid))issues.push('macq loop heartbeat missing/stale or its PID is dead');
  for(const name of fs.existsSync(config.queue)?fs.readdirSync(config.queue).filter(n=>n.endsWith('.running')):[]){
    const job=parseHostJob(fs.readFileSync(safePath(config.queue,name),'utf8'));if(!isMacJob(job))continue;
    try{
      const state=await transport.call('poll',{id:job.ID});
      if(['orphan','absent'].includes(state.state))issues.push(`${job.ID}: remote ${state.state}`);
      if(state.state==='running'&&Date.now()-Date.parse(state.at)>90000)issues.push(`${job.ID}: remote heartbeat stale`);
      const progress=optionalJSON(safePath(config.stateDir,`${job.ID}/progress.json`,{missing:true}));
      if(progress&&Date.now()-progress.changedAt>20*60000)issues.push(`${job.ID}: Codex event bytes unchanged for >20 min`);
      if(state.state==='done')issues.push(`${job.ID}: result awaits laptop pull/import`);
    }catch(e){issues.push(`${job.ID}: ${e.message}`);}
  }
  return {ok:!issues.length,issues,remote};
}
async function cli(){
  const get=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
  const config=loadConfig(get('config')),transport=new SSHTransport(config),op=process.argv[2];
  if(op==='status')return transport.call('status');
  if(op==='selfcheck')return selfcheck(config,transport);
  if(op==='review'){
    const id=validId(get('id')),branch=get('branch');let review;
    if(branch){
      const baseSha=await git(config.repo,['rev-parse','--verify','--end-of-options',`${get('base','noibo')}^{commit}`]);
      const resultSha=await git(config.repo,['rev-parse','--verify','--end-of-options',`${branch}^{commit}`]);
      const patch=await git(config.repo,['diff','--no-ext-diff','--no-textconv',baseSha,resultSha,'--']);
      review=await transport.call('review-diff',{id,baseSha,resultSha,patch},{timeoutMs:660000});
    }else review=await transport.call('review',{id},{timeoutMs:660000});
    fs.mkdirSync(path.join(config.stateDir,id),{recursive:true});atomicJSON(path.join(config.stateDir,id,'review.json'),review);return review;
  }
  if(!['once','loop'].includes(op))throw new Error('Usage: macq.mjs once|loop|status|selfcheck|review --config <json> [--id ID] [--deadline-sec 86400]');
  if(!fs.existsSync(path.resolve(config.jobsDir,'..','mac.enabled')))return {ok:true,disabled:true};
  fs.mkdirSync(config.stateDir,{recursive:true});const lock=path.join(config.stateDir,'macq.lock');
  try{fs.mkdirSync(lock);}catch(e){if(e.code!=='EEXIST')throw e;const owner=optionalJSON(path.join(lock,'owner.json'));if(!owner||alive(owner.pid))throw new Error('Another macq process owns the lane');fs.rmSync(lock,{recursive:true});fs.mkdirSync(lock);}
  atomicJSON(path.join(lock,'owner.json'),{pid:process.pid});
  let stopping=false;const stop=()=>{stopping=true;};process.once('SIGINT',stop);process.once('SIGTERM',stop);
  const seconds=Number(get('deadline-sec','86400'));if(!(seconds>0&&seconds<=86400))throw new Error('Loop deadline must be 1..86400 seconds');
  const deadline=Date.now()+seconds*1000;
  try{
    do{try{const result=await tick(config,transport);console.log(JSON.stringify(result));if(op==='once'&&!result.ok)process.exitCode=1;}catch(e){console.error(e.message);if(op==='once')throw e;}
      if(op==='once'||stopping||!fs.existsSync(path.resolve(config.jobsDir,'..','mac.enabled'))||Date.now()>=deadline)break;
      await new Promise(r=>setTimeout(r,Math.min(30000,Math.max(1,deadline-Date.now()))));
    }while(!stopping&&Date.now()<deadline);
  }finally{fs.rmSync(lock,{recursive:true,force:true});process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
  return {ok:true};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().then(r=>{console.log(JSON.stringify(r));if(r?.ok===false)process.exitCode=1;}).catch(e=>{console.error(e.message);process.exitCode=1;});
