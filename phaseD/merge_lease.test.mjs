import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {acquireLease,recoverLease,prepareCandidate,testCandidate,publishCandidate} from './merge_lease.mjs';import {temp,put,read,git} from './ops2_test_support.mjs';
function fixture(t) {
  const root=temp(t).replaceAll('\\','/'),repo=`${root}/repo`,lock=`${root}/merge.lock`,log=`${root}/fake.log`;fs.mkdirSync(repo);git(repo,['init','-b','noibo']);put(`${repo}/common.txt`,'base\n');git(repo,['add','.']);git(repo,['commit','-m','base']);
  git(repo,['checkout','-b','feature']);put(`${repo}/feature.txt`,'feature\n');git(repo,['add','.']);git(repo,['commit','-m','feature']);git(repo,['checkout','noibo']);put(`${repo}/concurrent.txt`,'other merged work\n');git(repo,['add','.']);git(repo,['commit','-m','independent noibo change']);
  const m=prepareCandidate({repo,dir:`${root}/candidate`,branch:'feature',runId:'FIX1'});
  return {root,repo,lock,log,m};
}
test('live owner cannot be stolen by age; forged release and live recovery are refused',t=>{
  const root=temp(t),lock=`${root}/lock`,args={runId:'ONE',base:'a'.repeat(40),candidate:'b'.repeat(40)},lease=acquireLease(lock,args);fs.utimesSync(lock,new Date(0),new Date(0));
  assert.throws(()=>acquireLease(lock,args),/MERGE_BUSY/);assert.throws(()=>lease.release('forged'),/OWNER_REFUSED/);assert.throws(()=>recoverLease(lock,lease.owner.token),/RECOVERY_REFUSED/);lease.release();assert.ok(!fs.existsSync(lock));
});
test('dead owner needs its exact token for explicit recovery; unknown legacy lock is preserved',t=>{
  const root=temp(t),lock=`${root}/lock`;fs.mkdirSync(lock);put(`${lock}/owner.json`,JSON.stringify({pid:2147483646,token:'owner'}));assert.throws(()=>recoverLease(lock,'wrong',()=>false),/REFUSED/);recoverLease(lock,'owner',()=>false);fs.mkdirSync(lock);assert.throws(()=>recoverLease(lock,'owner',()=>false));assert.ok(fs.existsSync(lock));
});
test('merge recovery fence blocks new ownership until explicit recovery completes',t=>{const root=temp(t),lock=`${root}/lock`;fs.mkdirSync(`${lock}.recovery`);assert.throws(()=>acquireLease(lock,{runId:'WAIT',base:'a'.repeat(40),candidate:'b'.repeat(40)}),/MERGE_BUSY/);assert.ok(!fs.existsSync(lock));});
test('tests inspect the integrated tree outside lease, then publish exactly that tree and SHA',t=>{
  const f=fixture(t),proof=testCandidate(f.m,m=>{assert.ok(!fs.existsSync(f.lock));assert.equal(read(`${m.dir}/feature.txt`).replaceAll('\r\n','\n'),'feature\n');assert.equal(read(`${m.dir}/concurrent.txt`).replaceAll('\r\n','\n'),'other merged work\n');return {ok:true,selectorLine:'TEST_SELECT pass=2 fail=0 files=1 ms=1'};});
  const out=publishCandidate(proof,{target:f.repo,lock:f.lock,log:f.log});assert.equal(out.sha,proof.candidate);assert.equal(git(f.repo,['rev-parse','HEAD^{tree}']),proof.tree);assert.equal(read(`${f.repo}/feature.txt`).replaceAll('\r\n','\n'),'feature\n');assert.ok(!fs.existsSync(f.lock));
  publishCandidate(proof,{target:f.repo,lock:f.lock,log:f.log});const log=read(f.log);assert.equal(log.split('\n').filter(l=>l.startsWith('NOIBO_MERGED ')).length,1);assert.match(log,/^NOIBO_MERGED\b.*?\b(\d{1,2}):(\d{2})\s*$/m,'noibo_ci mergedRecently() must find HH:MM at end of line');assert.match(log,/LOCK_REQUEST/);assert.match(log,/LOCK_ACQUIRE/);assert.match(log,/LOCK_RELEASE/);
});
test('stale noibo tip and candidate mutations are rejected without a merge event',t=>{
  const f=fixture(t),proof=testCandidate(f.m,()=>({ok:true,selectorLine:'TEST_SELECT pass=1 fail=0 files=1 ms=1'}));
  put(`${f.repo}/new.txt`,'new upstream');git(f.repo,['add','.']);git(f.repo,['commit','-m','new upstream']);const tip=git(f.repo,['rev-parse','HEAD']);assert.throws(()=>publishCandidate(proof,{target:f.repo,lock:f.lock,log:f.log}),/STALE_BASE/);assert.equal(git(f.repo,['rev-parse','HEAD']),tip);assert.doesNotMatch(read(f.log),/^NOIBO_MERGED/m);assert.ok(!fs.existsSync(f.lock));
  put(`${f.m.dir}/feature.txt`,'changed after tests');assert.throws(()=>testCandidate(f.m,()=>({ok:true,selectorLine:'TEST_SELECT pass=1 fail=0 files=1'})),/changed/);
});
test('Git CAS catches an external writer between tip check and ref update, then restores the target checkout',t=>{
  const f=fixture(t),proof=testCandidate(f.m,()=>({ok:true,selectorLine:'TEST_SELECT pass=1 fail=0 files=1 ms=1'}));let external;
  assert.throws(()=>publishCandidate(proof,{target:f.repo,lock:f.lock,log:f.log,beforeCAS:()=>{external=git(f.repo,['commit-tree',`${f.m.base}^{tree}`,'-p',f.m.base,'-m','external concurrent merge']);git(f.repo,['update-ref','refs/heads/noibo',external,f.m.base]);}}));
  assert.equal(git(f.repo,['rev-parse','noibo']),external);assert.equal(git(f.repo,['symbolic-ref','HEAD']),'refs/heads/noibo');assert.doesNotMatch(read(f.log),/^NOIBO_MERGED/m);assert.ok(!fs.existsSync(f.lock));
});
test('a failed candidate verification cannot produce a publishable proof',t=>{const f=fixture(t);assert.throws(()=>testCandidate(f.m,()=>({ok:false,selectorLine:'TEST_SELECT pass=1 fail=1 files=1'})),/did not pass/);assert.throws(()=>publishCandidate(f.m,{target:f.repo,lock:f.lock,log:f.log}),/Missing tested/);assert.equal(git(f.repo,['rev-parse','noibo']),f.m.base);});
