// One request/build at a time, with cancellation and transactional publication.
// IO/build are injected so lifecycle and actual budget accounting can run in Node.
import {cityxBudget,cityxSelect,cityxKey,CITYX_TILE} from './cityx_policy.js';
export const CITYX_IO = Object.freeze({totalCapMs:300000,noProgressMs:15000,retryMs:5000,ownRetryCapMs:15000,retryCapMs:60000});
export const CITYX_PREEMPT = Object.freeze({insideM:15,dwellMs:5000});
export function cityxLoadTimeout(_tile,timeoutMs=CITYX_IO.totalCapMs) {
  // A last-resort bound for silent injected IO/decoding, not a minimum network
  // speed. Progress-aware downloads use the much shorter idle watchdog.
  return Math.max(CITYX_IO.totalCapMs,timeoutMs);
}
export function cityxRetryDelay(attempt,own=false) {
  return Math.min(own?CITYX_IO.ownRetryCapMs:CITYX_IO.retryCapMs,CITYX_IO.retryMs*2**Math.min(20,Math.max(0,attempt-1)));
}
export function createCityxLoader({tier,tiles,load,build,publish,remove,retire=null,restore=()=>{},now=()=>performance.now(),select=cityxSelect,timeoutMs=CITYX_IO.totalCapMs,setTimer=setTimeout,clearTimer=clearTimeout,onFatal=()=>{}}) {
  const budget=cityxBudget(tier),resident=new Map(),failures=new Map();
  let desired=[],pending=null,building=null,ownKey=null,ownSince=0,ownEntryPending=false,epoch=0,disposed=false,disabled=false;
  const stats={loaded:0,unloaded:0,cancelled:0,errors:[],buildMaxMs:0,timeouts:0,fatal:null};
  const totals=()=>[...resident.values()].reduce((a,r)=>{
    for(const k of ['triangles','calls','bytes'])a[k]+=r.cost[k];return a;
  },{triangles:0,calls:0,bytes:0});
  function failed(key,kind,minimumMs=0) {
    const attempts=(failures.get(key)?.attempts||0)+1,own=key===ownKey;
    const delay=Math.min(own?CITYX_IO.ownRetryCapMs:CITYX_IO.retryCapMs,Math.max(minimumMs,cityxRetryDelay(attempts,own)));
    failures.set(key,{attempts,kind,retryAt:now()+delay});
  }
  function cancel() {
    epoch++;
    if(pending){pending.controller.abort();pending.finish();pending=null;stats.cancelled++;}
    if(building){building.iterator.return?.();building=null;stats.cancelled++;}
  }
  function fatal(error,tile){
    if(disabled)return;disabled=true;stats.fatal=error.message||String(error);
    if(stats.errors.length<20)stats.errors.push(`${tile?.key||'CITYX'}: ${stats.fatal}`);
    try{onFatal(error,tile);}catch{}
    cancel();
  }
  function finishRemove(key,record,token) {
    if(disposed||resident.get(key)!==record||!record.retiring||record.retireEpoch!==token)return;
    remove(key,record.value);resident.delete(key);stats.unloaded++;
  }
  const retiring=()=>{for(const r of resident.values())if(r.retiring)return true;return false;};
  function update(player,camera) {
    if(disposed||disabled)return;
    const nextOwn=cityxKey(player.x,player.z),ownChanged=nextOwn!==ownKey;
    if(ownChanged){
      ownKey=nextOwn;ownSince=now();ownEntryPending=true;
      const failure=failures.get(ownKey);
      if(failure)failure.retryAt=Math.min(failure.retryAt,now()+cityxRetryDelay(failure.attempts,true));
    }
    const hysteresis=new Set(resident.keys());
    // A pending/building cell is already committed to the current view. Give
    // it the same hysteresis as a resident cell so small camera jitter does
    // not abort and restart a slow request every frame.
    if(pending)hysteresis.add(pending.tile.key);if(building)hysteresis.add(building.tile.key);
    const active=pending||building,hasOwn=resident.has(ownKey);
    if(hasOwn||active?.tile.key===ownKey)ownEntryPending=false;
    const x=Math.floor(player.x/CITYX_TILE)*CITYX_TILE,z=Math.floor(player.z/CITYX_TILE)*CITYX_TILE;
    const depth=Math.min(player.x-x,x+CITYX_TILE-player.x,player.z-z,z+CITYX_TILE-player.z);
    const settledOwn=depth>=CITYX_PREEMPT.insideM||now()-ownSince>=CITYX_PREEMPT.dwellMs;
    // Rank the active cell first until the crossing is established, otherwise
    // a tight selection budget could evict it before the pre-emption gate.
    const priorityKey=!settledOwn&&!hasOwn&&active?active.tile.key:ownKey;
    desired=select(tiles,player,camera,tier,hysteresis,priorityKey);
    const wanted=new Set(desired.map(t=>t.key));
    const own=desired.find(t=>t.key===ownKey&&!resident.has(t.key));
    const ready=t=>(failures.get(t.key)?.retryAt||0)<=now();
    const preemptOwn=own&&settledOwn&&ownEntryPending&&active&&active.tile.key!==ownKey;
    // Fifteen metres inside, or five continuous seconds in the new cell,
    // confirms a real entry. A due retry waits for idle IO (including a
    // neighbour's watchdog expiry). Cancellation adds no failure or backoff.
    if(preemptOwn||(pending&&!wanted.has(pending.tile.key))||(building&&!wanted.has(building.tile.key)))cancel();
    for(const [key,r] of resident){
      if(wanted.has(key)){
        if(r.retiring){r.retiring=false;r.retireEpoch++;restore(key,r.value);}
      }else if(!r.retiring){
        r.retiring=true;const token=r.retireEpoch=(r.retireEpoch||0)+1;
        if(retire)retire(key,r.value,()=>finishRemove(key,r,token));else finishRemove(key,r,token);
      }
    }
    if(!pending&&!building){
      // Neighbours can finish during an own-cell retry wait. Only a real
      // entry can pre-empt them; a due retry takes the next idle slot.
      const t=(own?[own,...desired]:desired).find(t=>!resident.has(t.key)&&((preemptOwn&&t.key===ownKey)||ready(t)));
      if(t){
        if(t.key===ownKey)ownEntryPending=false;
        const controller=new AbortController(),generation=++epoch,deadline=cityxLoadTimeout(t,timeoutMs);
        let settled=false;
        const task={tile:t,controller,timer:null,progressTimer:null,finish};pending=task;
        function finish(){
          for(const key of ['timer','progressTimer'])if(task[key]!=null){clearTimer(task[key]);task[key]=null;}
        }
        const timedOut=message=>{
          if(settled||disposed||generation!==epoch)return;settled=true;stats.timeouts++;
          controller.abort();finish();pending=null;
          if(stats.errors.length<20)stats.errors.push(`${t.key}: ${message}`);failed(t.key,'io');
        };
        task.timer=setTimer(()=>timedOut(`timeout after ${deadline} ms`),deadline);
        let received=-1,downloaded=false;
        // Cumulative bytes; an initial 0 opts into the watchdog before headers
        // arrive. Legacy/injected loads without progress use only the total cap.
        const onProgress=bytes=>{
          if(settled||disposed||generation!==epoch||downloaded||!Number.isFinite(bytes)||bytes<0||bytes<=received)return;
          received=bytes;
          if(task.progressTimer!=null){clearTimer(task.progressTimer);task.progressTimer=null;}
          // The worker becomes silent during inflate/decode. The manifest's
          // packed size identifies the last byte without waiting for its result.
          if(Number.isFinite(t.downloadBytes)&&t.downloadBytes>0&&received>=t.downloadBytes){downloaded=true;return;}
          task.progressTimer=setTimer(()=>timedOut(`no progress timeout after ${CITYX_IO.noProgressMs} ms`),CITYX_IO.noProgressMs);
        };
        Promise.resolve().then(()=>{if(!settled&&!disposed&&generation===epoch)return load(t,controller.signal,onProgress);}).then(data=>{
          if(settled)return;settled=true;finish();
          if(disposed||generation!==epoch)return;
          pending=null;
          // Successful IO proves recovery even if a later build fails. Preserve
          // attempt counts; budget/build failures say nothing about the network.
          for(const failure of failures.values())if(failure.kind==='io')failure.retryAt=Math.min(failure.retryAt,now()+CITYX_IO.retryMs);
          try{building={tile:t,iterator:build(t,data)};}
          catch(e){failed(t.key,'build');if(stats.errors.length<20)stats.errors.push(`${t.key}: ${e.message}`);}
        }).catch(e=>{
          if(settled)return;settled=true;finish();
          if(disposed||generation!==epoch)return;
          pending=null;if(e.name!=='AbortError'){
            if(e.code==='NO_DECOMPRESSION_STREAM'||/DecompressionStream/i.test(e.message||'')){fatal(e,t);return;}
            if(stats.errors.length<20)stats.errors.push(`${t.key}: ${e.message}`);
            failed(t.key,'io');
          }
        });
      }
    }
  }
  function pump() {
    // Retiring groups still own GPU buffers and count toward every cap. IO
    // can overlap the fade, but wait to allocate/publish replacement geometry.
    if(!building||building.waiting||disposed||retiring())return;
    const begin=now(),activeKey=building.tile.key;
    try {
      do {
        const r=building.iterator.next();
        if(!r.done&&r.value?.then){
          const task=building;task.waiting=true;
          r.value.then(()=>{if(building===task)task.waiting=false;},error=>{
            if(building!==task)return;
            task.iterator.return?.();building=null;failed(task.tile.key,'build');
            if(stats.errors.length<20)stats.errors.push(`${task.tile.key}: ${error.message}`);
          });break;
        }
        if(r.done){
          const {tile}=building;building=null;
          const {value,cost}=r.value,used=totals();
          if(resident.size>=budget.cells||['triangles','calls','bytes'].some(k=>!Number.isFinite(cost[k])||cost[k]<0||used[k]+cost[k]>budget[k])){
            value.dispose();failed(tile.key,'budget',30000);break;
          }
          try{publish(tile.key,value);}catch(e){remove(tile.key,value);throw e;}
          resident.set(tile.key,{value,cost});failures.delete(tile.key);stats.loaded++;break;
        }
      }while(now()-begin<budget.sliceMs);
    }catch(e){
      const key=activeKey;building?.iterator.return?.();building=null;
      failed(key,'build');if(stats.errors.length<20)stats.errors.push(`${key}: ${e.message}`);
    }
    stats.buildMaxMs=Math.max(stats.buildMaxMs,now()-begin);
  }
  function dispose(){if(disposed)return;disposed=true;cancel();for(const [k,r]of resident)remove(k,r.value);resident.clear();failures.clear();desired=[];}
  return {update,pump,dispose,stats:()=>({...stats,disabled,resident:resident.size,retiring:[...resident.values()].filter(r=>r.retiring).length,keys:[...resident.keys()],retiringKeys:[...resident].filter(([,r])=>r.retiring).map(([key])=>key),pending:pending?.tile.key||building?.tile.key||null,...totals(),budget})};
}
