import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {aggregateDeadline,createScope,inScope,registeredChildren} from './scope.mjs';
import {runChild,dead,pause,waitUntil} from './process.mjs';

const fixture=name=>fileURLToPath(new URL(name,import.meta.url));
async function ready(file,operation){
  let ended;
  operation?.then(result=>{ended=result;},error=>{ended={error:String(error)};});
  await waitUntil(()=>existsSync(file)||ended,performance.now()+4000,'fixture readiness deadline: '+file+' '+(operation?.lifetime?.stderr||''));
  if(!existsSync(file))throw Error('fixture ended before readiness: '+JSON.stringify(ended)+' '+(operation?.lifetime?.stderr||''));
  return JSON.parse(readFileSync(file,'utf8'));
}
async function bounded(operation,ms){
  let timer;
  try{return await Promise.race([operation,new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error('NX159 child still waiting on close: descendant-held stdout has no EOF')),ms);
  })]);}finally{clearTimeout(timer);}
}
const kill=pid=>{try{process.kill(pid,'SIGKILL');}catch(e){if(e.code!=='ESRCH')throw e;}};
// The rescue is independent of the helper under test, including on the old base.
async function rescue(pids){
  for(const pid of pids)kill(pid);
  await waitUntil(()=>pids.every(dead),performance.now()+3000,'independent rescue could not reap exact PIDs');
}

export async function lifetimeProof({t,child,observe,temporary,removeTemporary,source,modules}){
  const rows=[],home=temporary({scope:null}),journal=join(home,'writes.log');
  writeFileSync(journal,'');
  const sentinelScope=createScope({signal:t.signal,deadline:aggregateDeadline(25_000,3000)});
  const sentinelReady=join(home,'sentinel-ready');
  const sentinel=runChild(['--input-type=module','-e',
    "import {writeFileSync} from 'node:fs';writeFileSync(process.argv[1],'ready');setInterval(()=>{},1000)",sentinelReady],
    {cwd:home,scope:sentinelScope});
  try{
    await waitUntil(()=>existsSync(sentinelReady),performance.now()+3000,'sentinel readiness');
    const sentinelPid=sentinel.lifetime.pid;
    for(const phase of ['setup','generation','assertion']){
      const controller=new AbortController();
      const signal=AbortSignal.any([t.signal,controller.signal]);
      const scope=createScope({signal,deadline:aggregateDeadline(7000,2000)});
      const root=temporary({scope:null});
      const reader=observe(source,modules,{scope:null});scope.observer(reader);
      let operation,pids=[],eof=false,stopped,removed=false,settled=false;
      scope.root(root,()=>{
        assert.ok(pids.every(dead)&&eof,'rescue retains root until EOF and exact PID death');removeTemporary(root);
      });
      scope.verify(()=>{
        eof=operation?.lifetime?.eof??eof;
        assert.ok(pids.every(dead),'exact owned PIDs are dead before root removal');
        assert.ok(eof,'descendant-held stdout reached EOF before root removal');
        assert.equal(existsSync(root),true,'root retained until reap and observer stop');
        stopped=reader.samples;
      });
      const start=performance.now();
      try{
        const work=()=>inScope(scope,async()=>{
          operation=child([fixture('hung.mjs'),root,journal],{cwd:root,timeout:5000,signal,scope});
          operation.then(()=>{settled=true;},()=>{settled=true;});
          const info=await ready(join(root,'ready.json'),operation);pids=[info.worker,info.descendant];
          assert.notEqual(info.worker,info.descendant);assert.ok(pids.every(pid=>!dead(pid)));
          if(phase==='generation'){
            writeFileSync(join(root,'generate'),'work');
            await waitUntil(()=>existsSync(join(root,'phase')),performance.now()+1000,'generation handshake');
          }
          if(phase==='assertion')assert.fail('NX159 injected assertion failure');
          controller.abort(Error('NX159 '+phase+' aborted'));
          if(phase==='setup'){
            // Forces the historical close wait even when the helper ignores signal.
            // Its descendant's armed watchdog next polls in at most 1000 ms.
            kill(info.worker);
          }
          try{await bounded(operation,phase==='setup'?650:1500);}
          catch(e){
            eof=operation.lifetime?.eof??!String(e).includes('still waiting on close');
            t.diagnostic('NX159_CANCEL_BOUND '+JSON.stringify({phase,error:String(e),pids,
              workerDead:dead(pids[0]),descendantDead:dead(pids[1]),pending:!settled,eof}));
            throw e;
          }
        });
        await assert.rejects(work(),phase==='assertion'?/NX159 injected assertion failure/:new RegExp('NX159 '+phase+' aborted'));
        removed=!existsSync(root);assert.ok(removed);
        const frozen=reader.samples;reader.stop();await pause(60);assert.equal(reader.samples,frozen,'observer samples stay frozen');
        assert.equal(stopped,frozen);assert.deepEqual(reader.changes,[]);
        const writes=readFileSync(journal);assert.equal(writes.toString(),'','no write raced root removal');
        await pause(80);assert.deepEqual(readFileSync(journal),writes,'no post-cleanup write');
        assert.equal(dead(sentinelPid),false,'unrelated sentinel survived exact group cleanup');
        rows.push({phase,elapsedMs:performance.now()-start,pids,eof:true,samples:frozen,removed,postCleanupWrites:0,sentinel:sentinelPid});
      }finally{
        if(!pids.length&&existsSync(join(root,'ready.json'))){const info=await ready(join(root,'ready.json'));pids=[info.worker,info.descendant];}
        if(pids.length)await rescue(pids);
        if(operation)await bounded(operation.catch(()=>{}),1000);
        await scope.close().catch(()=>{});
        if(existsSync(root)){
          assert.ok(pids.every(dead)&&(operation?.lifetime?.eof??settled),'rescue verifies EOF/PIDs before removing retained root');
          removeTemporary(root);
        }
        if(pids.length)t.diagnostic('NX159_RESCUE '+JSON.stringify({phase,pids,dead:pids.every(dead),eof:operation?.lifetime?.eof??settled,removed:!existsSync(root)}));
      }
    }
    const next=createScope({signal:t.signal,deadline:aggregateDeadline(5000,1500)});
    const nextRoot=temporary({scope:null});next.root(nextRoot,removeTemporary);
    const ok=await inScope(next,()=>child(['-e',"console.log('next scope ok')"],{cwd:nextRoot,scope:next}));
    assert.equal(ok.code,0);assert.equal(ok.stdout.trim(),'next scope ok');assert.equal(existsSync(nextRoot),false);
    rows.push({phase:'successful following scope',removed:true});

    for(const mode of ['orphan','exit']){
      const scope=createScope({signal:t.signal,deadline:aggregateDeadline(7000,2000)});
      const root=temporary({scope:null});scope.root(root,removeTemporary);
      let pids=[],operation;
      try{
        operation=child([fixture(mode+'-parent.mjs'),root,journal],{cwd:root,scope,timeout:5000});
        const info=await ready(join(root,'parent-ready.json'),operation);pids=[info.parent,info.worker,info.descendant];
        if(mode==='orphan')kill(info.parent);else writeFileSync(join(root,'exit'),'exit');
        await bounded(operation,2000);
        await waitUntil(()=>pids.every(dead),performance.now()+2000,'orphan/exit PIDs still live');
        assert.ok(operation.lifetime.eof,'orphan descendant-held stream reached EOF');
        await scope.close();assert.equal(existsSync(root),false);
        assert.equal(dead(sentinelPid),false);
        assert.equal(readFileSync(journal,'utf8'),'','no orphan/exit write after root removal');
        rows.push({phase:mode,pids,eof:true,removed:true,workerPollMs:250,descendantPollMs:1000});
      }finally{
        if(pids.length)await rescue(pids);
        if(operation)await bounded(operation.catch(()=>{}),1000);
        await scope.close();
        if(existsSync(root)){assert.ok(pids.every(dead)&&operation?.lifetime.eof);removeTemporary(root);}
      }
    }
  }finally{
    await sentinelScope.close();await sentinel.catch(()=>{});removeTemporary(home);
  }
  assert.equal(registeredChildren(),0,'no child registry entries survive');
  t.diagnostic('NX159_LIFETIME_PROOF: '+JSON.stringify(rows));
  return rows;
}
