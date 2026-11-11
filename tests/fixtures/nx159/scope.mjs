import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {AsyncLocalStorage} from 'node:async_hooks';

const context=new AsyncLocalStorage();
export const currentScope=()=>context.getStore();

// One clock for the entire file, including the reserved asynchronous cleanup.
export function aggregateDeadline(ms=900_000,reserve=10_000){
  const start=performance.now(),end=start+ms;
  return {start,end,workEnd:end-reserve,remaining:()=>Math.max(0,end-performance.now())};
}

const registry=new Set();
const scopes=new Set();
process.once('exit',()=>{
  // There is no asynchronous grace/reap on exit. Never remove a root here:
  // its streams and descendants cannot be verified synchronously.
  for(const resource of registry)try{resource.killSync();}catch{}
  for(const scope of scopes)try{scope.stopSync();}catch{}
});
export function registerChild(resource){registry.add(resource);return ()=>registry.delete(resource);}
export const registeredChildren=()=>registry.size;

// The cap is shared by every helper caller, including callers without a scope.
let active=0;
const waiting=[];
function drain(){
  while(active<2&&waiting.length){
    const next=waiting.shift();next.signal?.removeEventListener('abort',next.abort);
    if(next.signal?.aborted){next.reject(next.signal.reason);continue;}
    active++;
    let released=false;
    next.resolve(()=>{if(!released){released=true;active--;drain();}});
  }
}
export function childSlot(signal){
  return new Promise((resolve,reject)=>{
    if(signal?.aborted){reject(signal.reason);return;}
    const row={resolve,reject,signal,abort(){
      const i=waiting.indexOf(row);if(i>=0)waiting.splice(i,1);
      signal.removeEventListener('abort',row.abort);reject(signal.reason);
    }};
    waiting.push(row);signal?.addEventListener('abort',row.abort,{once:true});drain();
  });
}

export function combineErrors(primary,errors){
  if(!errors.length)return primary;
  return new AggregateError(primary?[primary,...errors]:errors,'NX159: work/cleanup failed',{cause:primary||errors[0]});
}

export function createScope({signal,deadline=aggregateDeadline(),traceIO=false}={}){
  const controller=new AbortController(),children=new Set(),observers=new Set(),checks=[],roots=[];
  const events=[],started=performance.now(),cpu=process.cpuUsage();
  let closing;
  const abort=()=>controller.abort(signal.reason||Error('test cancelled'));
  if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(()=>controller.abort(Error('NX159 aggregate work deadline exceeded')),
    Math.max(1,deadline.workEnd-performance.now()));
  timer.unref();
  const scope={
    signal:controller.signal,deadline,traceIO,events,
    record(event){events.push({at:Number(process.hrtime.bigint())/1e6,...event});},
    child(resource){
      assert.equal(!!closing,false,'cannot register a child during cleanup');children.add(resource);
    },
    observer(reader){assert.equal(!!closing,false);observers.add(reader);return reader;},
    verify(check){checks.push(check);},
    root(root,remove){assert.equal(!!closing,false);roots.push({root,remove});return root;},
    cancel(reason=Error('scope cancelled')){controller.abort(reason);},
    stopSync(){
      clearTimeout(timer);signal?.removeEventListener('abort',abort);
      for(const reader of observers)reader.stop();
    },
    close(){
      if(closing)return closing;
      closing=(async()=>{
        clearTimeout(timer);signal?.removeEventListener('abort',abort);
        controller.abort(Error('scope cleanup'));
        const errors=[];
        const reaped=await Promise.allSettled([...children].map(c=>c.reap()));
        for(const result of reaped)if(result.status==='rejected')errors.push(result.reason);
        scope.record({type:'children-reaped',ok:errors.length===0});
        for(const reader of observers){try{reader.stop();}catch(e){errors.push(e);}}
        scope.record({type:'observers-stopped'});
        for(const check of checks){try{await check();}catch(e){errors.push(e);}}
        // A reap failure retains the owned tree for diagnosis, never racing a writer.
        if(reaped.every(r=>r.status==='fulfilled'))for(const {root,remove}of roots){
          try{remove(root);scope.record({type:'root-removed',root});}catch(e){errors.push(e);}
        }
        if(performance.now()>deadline.end)errors.push(Error('NX159 aggregate cleanup deadline exceeded'));
        scopes.delete(scope);
        const failure=combineErrors(null,errors);if(failure)throw failure;
      })();
      return closing;
    },
    profile(){
      const own=process.cpuUsage(cpu),usage=events.filter(e=>e.type==='cpu');
      let active=0,peakChildren=0;
      for(const event of events){if(event.type==='spawn')peakChildren=Math.max(peakChildren,++active);else if(event.type==='reaped')active--;}
      return {elapsedMs:performance.now()-started,parentCpuMs:(own.user+own.system)/1000,
        childCpuMs:usage.reduce((n,e)=>n+e.user/1000+e.system/1000,0),children:events.filter(e=>e.type==='spawn').length,peakChildren};
    },
  };
  scopes.add(scope);
  return scope;
}

export async function inScope(scope,run){
  let primary;
  try{return await context.run(scope,()=>run(scope));}catch(e){primary=e;throw e;}
  finally{
    try{await scope.close();}catch(e){throw combineErrors(primary,[e]);}
  }
}
