import * as HPW from './env.mjs';
// Deterministic merge boundary: prepare/test outside lease; owner token + Git CAS inside.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const SHA=/^[a-f0-9]{40}$/;
const validId=id=>{if(!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(id)||id.includes('..'))throw Error('Invalid run ID');return id;};
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const atomic=(file,obj)=>{const tmp=`${file}.${crypto.randomUUID()}.tmp`;fs.writeFileSync(tmp,JSON.stringify(obj,null,2)+'\n');fs.renameSync(tmp,file);};
const git=(repo,args)=>execFileSync('git',['-C',repo,'-c','core.hooksPath=/dev/null',...args],{encoding:'utf8',windowsHide:true,timeout:120000,maxBuffer:8<<20}).trim();
const live=pid=>{try{process.kill(pid,0);return true;}catch(e){return e.code==='EPERM';}};
const event=(file,type,fields)=>{if(file)fs.appendFileSync(file,`${type} ${fields} utc=${new Date().toISOString()}\n`);};
export function acquireLease(lock,{runId,base,candidate,log,pid=process.pid}) {
  validId(runId);if(!SHA.test(base)||!SHA.test(candidate))throw Error('Invalid merge SHA');
  event(log,'LOCK_REQUEST',`run_id=${runId} candidate=${candidate}`);
  if(fs.existsSync(`${lock}.recovery`))throw Error('MERGE_BUSY: explicit recovery in progress');
  try {fs.mkdirSync(lock);}catch(e){if(e.code==='EEXIST')throw Error('MERGE_BUSY: lock owner must release/recover explicitly; age is not ownership');throw e;}
  if(fs.existsSync(`${lock}.recovery`)){fs.rmdirSync(lock);throw Error('MERGE_BUSY: explicit recovery in progress');}
  const owner={token:crypto.randomUUID(),pid,runId,base,candidate,heartbeat:Date.now(),deadline:Date.now()+120000};
  const file=path.join(lock,'owner.json');atomic(file,owner);
  event(log,'LOCK_ACQUIRE',`run_id=${runId} candidate=${candidate}`);
  function assertOwner(token) {const current=read(file);if(current.token!==token || current.pid!==pid)throw Error('MERGE_OWNER_REFUSED');return current;}
  return {
    owner,
    heartbeat(){assertOwner(owner.token);owner.heartbeat=Date.now();atomic(file,owner);},
    release(token=owner.token){assertOwner(token);fs.unlinkSync(file);fs.rmdirSync(lock);event(log,'LOCK_RELEASE',`run_id=${runId} candidate=${candidate}`);},
  };
}
export function recoverLease(lock,token,isAlive=live) {
  const guard=`${lock}.recovery`;fs.mkdirSync(guard);
  try {
    const file=path.join(lock,'owner.json'),o=read(file);
    if(o.token!==token || !Number.isInteger(o.pid) || o.pid<1 || isAlive(o.pid))throw Error('MERGE_RECOVERY_REFUSED: wrong token/live or unknown owner');
    // Acquisition and a second recovery are fenced until this rename/removal finishes.
    const moved=`${lock}.dead-${token}`;fs.renameSync(lock,moved);fs.unlinkSync(path.join(moved,'owner.json'));fs.rmdirSync(moved);
  } finally {fs.rmdirSync(guard);}
}
export function prepareCandidate({repo,dir,branch,runId,lane='host'}) {
  validId(runId);if(!['host','box'].includes(lane))throw Error('Invalid lane');
  const base=git(repo,['rev-parse','refs/heads/noibo']),head=git(repo,['rev-parse','--verify','--end-of-options',`${branch}^{commit}`]);
  if(!SHA.test(base)||!SHA.test(head)||fs.existsSync(dir))throw Error('Invalid base/head or existing candidate directory');
  git(repo,['worktree','add','--detach',dir,base]);
  try {
    git(dir,['-c','user.name=Pipeline Merge','-c','user.email=pipeline@localhost','merge','--no-ff','--no-commit',head]);
    // If already integrated, the candidate is the existing tip.
    if(fs.existsSync(git(dir,['rev-parse','--git-path','MERGE_HEAD'])) || git(dir,['status','--porcelain']))git(dir,['-c','user.name=Pipeline Merge','-c','user.email=pipeline@localhost','commit','--no-verify','-m',`merge(${runId}): integrated candidate`]);
    const candidate=git(dir,['rev-parse','HEAD']),tree=git(dir,['rev-parse','HEAD^{tree}']);
    if(git(dir,['status','--porcelain']))throw Error('Candidate worktree is dirty');
    return {version:1,repo,dir,runId,lane,base,head,candidate,tree};
  } catch(e) {throw Error(`CANDIDATE_NOT_READY: resolve/test in ${dir}; ${e.message}`);}
}
export function assertCandidate(m) {
  if(m.version!==1||![m.base,m.head,m.candidate,m.tree].every(s=>SHA.test(s)))throw Error('Invalid candidate manifest');
  validId(m.runId);
  if(git(m.dir,['rev-parse','HEAD'])!==m.candidate || git(m.dir,['rev-parse','HEAD^{tree}'])!==m.tree || git(m.dir,['status','--porcelain']))throw Error('Candidate changed since preparation/testing');
  git(m.repo,['merge-base','--is-ancestor',m.base,m.candidate]);
  git(m.repo,['merge-base','--is-ancestor',m.head,m.candidate]);
}
export function testCandidate(m,verify) {
  assertCandidate(m);
  const test=verify(m); // Production CLI runs bounded selector below; tests inject a real candidate assertion.
  assertCandidate(m);
  if(!test?.ok || !/^TEST_SELECT pass=\d+ fail=0 files=\d+\b/.test(test.selectorLine||''))throw Error('Candidate tests did not pass');
  return {...m,test:{...test,at:new Date().toISOString()}};
}
export function publishCandidate(proof,{target,lock,log,beforeCAS}) {
  assertCandidate(proof);
  if(!proof.test?.ok || !/^TEST_SELECT pass=\d+ fail=0 files=\d+\b/.test(proof.test.selectorLine||''))throw Error('Missing tested candidate proof');
  const lease=acquireLease(lock,{...proof,log});
  try {
    const tip=git(proof.repo,['rev-parse','refs/heads/noibo']);
    if(tip!==proof.base && tip!==proof.candidate)throw Error('STALE_BASE: prepare and test again outside the lock');
    if(tip!==proof.candidate) {
      if(git(target,['symbolic-ref','HEAD'])!=='refs/heads/noibo'||git(target,['status','--porcelain']))throw Error('Target is not a clean noibo worktree');
      // Detach briefly so the CAS can update the branch without leaving a stale checked-out index.
      git(target,['switch','--detach',proof.base]);
      try {beforeCAS?.();git(proof.repo,['update-ref','refs/heads/noibo',proof.candidate,proof.base]);}
      finally {git(target,['switch','noibo']);}
    }
    const actual=git(proof.repo,['rev-parse','refs/heads/noibo']);
    if(actual!==proof.candidate || git(target,['rev-parse','HEAD^{tree}'])!==proof.tree)throw Error('Merged tree differs from tested candidate');
    const prefix=`NOIBO_MERGED ${proof.runId} ${actual.slice(0,12)} `;
    const text=log&&fs.existsSync(log)?fs.readFileSync(log,'utf8'):'';
    if(log&&!text.split(/\r?\n/).some(l=>l.startsWith(prefix)))fs.appendFileSync(log,`NOIBO_MERGED ${proof.runId} ${actual.slice(0,12)} run_id=${proof.runId} tree=${proof.tree} utc=${new Date().toISOString()} ${new Date().toTimeString().slice(0,5)}\n`); // HH:MM must stay LAST: noibo_ci mergedRecently() needs it at end of line
    return {ok:true,sha:actual,tree:proof.tree};
  } finally {lease.release();}
}
function runSelector(m,selector) {
  const run=(cmd,args,opts={})=>execFileSync(cmd,args,{encoding:'utf8',windowsHide:true,timeout:240000,maxBuffer:16<<20,...opts});
  let output;
  if(m.lane==='box') {
    // No returned code, tests, tar entries or hooks execute on the host.
    const scratch=fs.mkdtempSync(path.join(path.dirname(m.dir),'candidate-test-')),name=`hp-review-${crypto.randomUUID()}`;
    try {
      for(const [label,sha] of [['base',m.base],['candidate',m.candidate]])git(m.repo,['archive','--format=tar','--output',path.join(scratch,`${label}.tar`),sha]);
      fs.copyFileSync(selector,path.join(scratch,'test_select.mjs'));
      const shell='mkdir -p /w/base /w/repo; tar -xf /input/base.tar -C /w/base && tar -xf /input/candidate.tar -C /w/repo && cd /w/repo && node /input/test_select.mjs --base-dir /w/base --json > /tmp/plan.json && node -e \'if(JSON.parse(require("fs").readFileSync("/tmp/plan.json")).full)process.exit(3)\' && timeout 210s node /input/test_select.mjs --base-dir /w/base --run';
      output=run('docker',['run','--rm','--name',name,'--label','hp.owner=ops2-candidate','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--memory','7g','--cpus','2','--pids-limit','256','--tmpfs','/w:rw,size=3g','--tmpfs','/tmp:rw,size=1g','-v',`${scratch}:/input:ro`,'--entrypoint','sh','hp-box:2','-c',shell]);
    } finally {
      try {run('docker',['rm','-f',name],{timeout:15000,stdio:'ignore'});}catch{}
      // Only our newly created scratch directory, verified inside the intended parent.
      if(path.dirname(scratch)===path.dirname(m.dir))fs.rmSync(scratch,{recursive:true,force:true});
    }
  } else {
    const args=[selector,'--base',m.base];
    const plan=JSON.parse(run(process.execPath,[...args,'--json'],{cwd:m.dir}));
    if(plan.full)throw Error('Selector requested full suite; held for CI/explicit impacted selection');
    output=run(process.execPath,[...args,'--run'],{cwd:m.dir});
  }
  const selectorLine=output.split(/\r?\n/).find(l=>l.startsWith('TEST_SELECT '));
  return {ok:true,selectorLine,runner:m.lane==='box'?'hp-box:2 network=none':'host'};
}
function cli() {
  const get=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
  const op=process.argv[2],file=get('manifest'),pd=HPW.HPW_PD;
  if(op==='prepare') {const m=prepareCandidate({repo:get('repo',`${HPW.HPW_REPO}`),dir:get('candidate-dir'),branch:get('branch'),runId:get('run-id'),lane:get('lane','host')});atomic(file,m);return m;}
  if(op==='test') {const m=testCandidate(read(file),m=>runSelector(m,get('selector',`${HPW.HPW_WORK}/box-attach/primer/test_select.mjs`)));atomic(file,m);return m;}
  if(op==='publish')return publishCandidate(read(file),{target:get('target',`${pd}/noibo`),lock:get('lock',`${pd}/noibo.lockdir`),log:get('log',`${pd}/final_gate.log`)});
  if(op==='recover')return recoverLease(get('lock',`${pd}/noibo.lockdir`),get('token'));
  throw Error('Usage: merge_lease.mjs prepare|test|publish --manifest FILE; recover --token TOKEN');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))try{console.log(JSON.stringify(cli()));}catch(e){console.error(e.message);process.exitCode=1;}
