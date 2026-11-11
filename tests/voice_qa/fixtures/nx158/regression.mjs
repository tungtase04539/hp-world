import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {Lifetime,FixtureFailure,pidDead} from './lifetime.mjs';

async function absent(root){await assert.rejects(fs.access(root),{code:'ENOENT'});}
async function clean(owner,record,root){
  assert.equal(owner.closed,true);assert.deepEqual(owner.errors,[]);
  assert.equal(owner.timers.size,0);assert.equal(owner.observers.size,0);assert.equal(owner.tasks.size,0);
  if(record){assert.equal(record.eof,true);assert.equal(record.listeners.size,0);assert.equal(await record.reaped(),true);for(const pid of record.pids)assert.equal(await pidDead(pid),true,`owned PID ${pid} survives`);}
  await absent(root);
}

// makeGeneration is deliberately injected so this same behavioral control can
// run against the original helpers. An adapter must not register their roots.
export async function lifecycleRegression(makeGeneration,{note=()=>{},onFixture=()=>{},signal}={}){
  const sentinelOwner=new Lifetime({signal}),sentinel=sentinelOwner.worker('sentinel',{stage:'sentinel'}),proof=[];
  try{
    await sentinel.message('ready');
    for(const scenario of ['readiness-timeout','hang','abort','setup','assertion','deadline']){
      const controller=new AbortController(),owner=new Lifetime({signal:signal?AbortSignal.any([signal,controller.signal]):controller.signal});let record,root,primary;
      const stage=scenario==='readiness-timeout'?'fixture:ready':scenario==='abort'?'fixture:abort':scenario==='setup'?'fixture:setup':scenario==='assertion'?'fixture:assertion':'fixture:exit';
      const code=['readiness-timeout','hang'].includes(scenario)?'TIMEOUT':scenario==='abort'?'ABORT':scenario==='deadline'?'DEADLINE':scenario==='setup'?'SETUP':'ERR_ASSERTION';
      await assert.rejects(owner.run(async()=>{
        const f=await makeGeneration({lifetime:owner});root=f.dir;onFixture(f);
        record=owner.worker(scenario==='readiness-timeout'?'no-ready':scenario==='hang'?'stubborn':'hang',{stage:'fixture'});
        await record.message('spawned');
        if(scenario==='readiness-timeout')return record.message('ready',{stage,timeoutMs:60});
        const ready=await record.message('ready');assert.equal(ready.workerPid,record.pid);assert.equal(ready.pids.length,2);assert.ok(ready.descendantPid>1);
        if(scenario==='setup'){primary=new FixtureFailure('SETUP',stage);throw primary;}
        if(scenario==='assertion'){try{assert.fail('injected fixture assertion');}catch(e){primary=e;e.stage=stage;throw e;}}
        const pending=owner.wait(record.exited,{stage,timeoutMs:scenario==='hang'?60:5000});
        if(scenario==='abort')controller.abort(Error('injected abort'));
        if(scenario==='deadline')owner.timer(()=>owner.abort(new FixtureFailure('DEADLINE',stage)),60);
        return pending;
      }),error=>{assert.equal(error.code,code);assert.equal(error.stage,stage);if(primary)assert.equal(error,primary);assert.equal(error.cleanupErrors,undefined);return true;});
      await clean(owner,record,root);assert.equal(await pidDead(sentinel.pid),false);
      if(scenario==='hang'&&process.platform!=='win32')assert.ok(owner.events.some(e=>e.event==='kill'),'stubborn worker did not exercise SIGKILL escalation');
      proof.push({scenario,stage,code,root,pids:[...record.pids],eof:record.eof,timers:owner.timers.size,events:owner.events});
    }

    // A failure before fakeGeneration returns still belongs to the test.
    const partial=new Lifetime({signal});
    await assert.rejects(partial.run(()=>makeGeneration({lines:[null],lifetime:partial})),TypeError);
    const partialRoot=partial.events.find(e=>e.event==='root-created')?.root;
    assert.ok(partialRoot,'partial setup never registered its root');await clean(partial,null,partialRoot);
    proof.push({scenario:'partial-setup',root:partialRoot,events:partial.events});

    // after() can begin cleanup before an async setup has returned. Its pending
    // work must drain before the verified root is removed.
    const setupController=new AbortController();let setupRoot,setupClose;
    const setupOwner=new Lifetime({signal:signal?AbortSignal.any([signal,setupController.signal]):setupController.signal,onEvent:event=>{
      if(event.event==='root-created'){setupRoot=event.root;queueMicrotask(()=>{setupController.abort();setupClose=setupOwner.close();});}
    }});
    await assert.rejects(setupOwner.run(async()=>{try{await makeGeneration({lifetime:setupOwner});}finally{setupOwner.event('setup-finished');}}),error=>{assert.equal(error.code,'ABORT');assert.equal(error.stage,'generation:setup');return true;});
    await setupClose;await clean(setupOwner,null,setupRoot);
    assert.ok(setupOwner.events.findIndex(e=>e.event==='setup-finished')<setupOwner.events.findIndex(e=>e.event==='root-removed'));
    proof.push({scenario:'abort-during-setup',root:setupRoot,stage:'generation:setup',events:setupOwner.events});

    const cleanupOwner=new Lifetime({signal}),original=new FixtureFailure('SETUP','fixture:primary'),cleanupError=Error('injected cleanup failure'),observerError=Error('injected observer cleanup failure');let cleanupRoot;
    await assert.rejects(cleanupOwner.run(async()=>{
      const f=await makeGeneration({lifetime:cleanupOwner});cleanupRoot=f.dir;onFixture(f);
      const observer={close:()=>{cleanupOwner.observers.delete(observer);throw observerError;}};cleanupOwner.observers.add(observer);
      cleanupOwner.defer(()=>{throw cleanupError;});throw original;
    }),error=>{assert.equal(error,original);assert.deepEqual(error.cleanupErrors,[cleanupError,observerError]);return true;});
    await absent(cleanupRoot);assert.equal(cleanupOwner.timers.size,0);assert.equal(cleanupOwner.observers.size,0);
    proof.push({scenario:'primary-error-preserved',root:cleanupRoot,stage:original.stage,cleanupError:cleanupError.message,observerError:observerError.message,events:cleanupOwner.events});

    const replacementOwner=new Lifetime({signal});let replacement,root;
    await replacementOwner.run(async()=>{
      const f=await makeGeneration({lifetime:replacementOwner});root=f.dir;onFixture(f);await fs.access(f.config.takes);assert.equal(f.calls.length,0);
      replacement=replacementOwner.worker('replacement',{stage:'replacement'});await replacement.message('ready');replacement.send({type:'complete'});
      const exit=await replacementOwner.wait(replacement.exited,{stage:'replacement:exit'});assert.equal(exit.code,0);
      await replacementOwner.wait(replacement.finished,{stage:'replacement:eof'});
    });
    await clean(replacementOwner,replacement,root);assert.equal(await pidDead(sentinel.pid),false);
    proof.push({scenario:'successful-replacement',root,pids:[...replacement.pids],events:replacementOwner.events});

    const releaseOwner=new Lifetime({signal});let releaseWorker,releaseRoot,releasedPid;
    await assert.rejects(releaseOwner.run(async()=>{
      const f=await makeGeneration({lifetime:releaseOwner});releaseRoot=f.dir;onFixture(f);
      releaseWorker=releaseOwner.worker('release-parent',{stage:'release-parent'});const ready=await releaseWorker.message('ready');releasedPid=ready.descendantPid;
      const released=await releaseWorker.message('released-child');assert.deepEqual(released.releasedPids,[releasedPid]);assert.equal(await pidDead(releasedPid),true);
      assert.equal(releaseWorker.pids.has(releasedPid),false);assert.equal(releaseWorker.pids.has(releaseWorker.pid),true);
      const pending=releaseOwner.wait(releaseWorker.exited,{stage:'release:abort'});releaseOwner.abort(new FixtureFailure('ABORT','release:abort'));return pending;
    }),error=>{assert.equal(error.code,'ABORT');assert.equal(error.stage,'release:abort');return true;});
    await clean(releaseOwner,releaseWorker,releaseRoot);assert.equal(await pidDead(sentinel.pid),false);
    assert.ok(releaseOwner.events.filter(event=>event.event==='term'||event.event==='kill').every(event=>!event.pids.includes(releasedPid)),'cleanup signaled a released group identity');
    proof.push({scenario:'completed-group-release',root:releaseRoot,pids:[...releaseWorker.pids],releasedPid,events:releaseOwner.events});

    // Kill only the isolated parent PID. Neither the outer owner nor the runner
    // signals the escaped worker/descendant until after self-exit is proved.
    const orphanOwner=new Lifetime({signal}),orphanRoot=orphanOwner.tempRoot('voice-qa-orphan-');let orphan;
    await orphanOwner.run(async()=>{
      orphan=orphanOwner.worker('orphan-parent',{stage:'orphan-parent'});const ready=await orphan.message('ready');
      assert.equal(ready.pids.length,3);orphan.child.kill('SIGKILL');
      await orphanOwner.wait(orphan.exited,{stage:'orphan:parent-exit'});
      await orphanOwner.wait(orphan.finished,{stage:'orphan:eof'});
      await orphanOwner.until(()=>orphan.reaped(),5000,'orphan:self-exit');
      assert.equal(orphanOwner.events.some(e=>e.event==='term'||e.event==='kill'),false,'orphan control needed rescue');
      proof.push({scenario:'orphan-self-exit',root:orphanRoot,pids:[...orphan.pids],eof:orphan.eof,events:[...orphanOwner.events]});
    });
    await clean(orphanOwner,orphan,orphanRoot);assert.equal(await pidDead(sentinel.pid),false);
    const exitOwner=new Lifetime({signal}),exitRoot=exitOwner.tempRoot('voice-qa-exit-');let exiting;
    await exitOwner.run(async()=>{
      exiting=exitOwner.worker('exit-parent',{stage:'exit-parent'});await exiting.message('ready');exiting.send({type:'exit-now'});
      const result=await exitOwner.wait(exiting.exited,{stage:'exit:parent'});assert.equal(result.code,89);
      await exitOwner.wait(exiting.finished,{stage:'exit:eof'});await exitOwner.until(()=>exiting.reaped(),5000,'exit:reap');
      assert.equal(exitOwner.events.some(e=>e.event==='term'||e.event==='kill'),false,'synchronous exit control needed rescue');
      proof.push({scenario:'synchronous-exit',root:exitRoot,pids:[...exiting.pids],eof:exiting.eof,events:[...exitOwner.events]});
    });
    await clean(exitOwner,exiting,exitRoot);assert.equal(await pidDead(sentinel.pid),false);
    note({sentinelPid:sentinel.pid,sentinelAlive:true,proof});
  }finally{const errors=await sentinelOwner.close();assert.deepEqual(errors,[]);}
  assert.equal(await pidDead(sentinel.pid),true);return proof;
}
