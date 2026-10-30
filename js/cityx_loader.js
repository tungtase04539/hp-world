// One request/build at a time, with cancellation and transactional publication.
// IO/build are injected so lifecycle and actual budget accounting can run in Node.
import {cityxBudget,cityxSelect} from './cityx_policy.js';
export function createCityxLoader({tier,tiles,load,build,publish,remove,now=()=>performance.now(),timeoutMs=20000,setTimer=setTimeout,clearTimer=clearTimeout,onFatal=()=>{}}) {
  const budget=cityxBudget(tier),resident=new Map(),failures=new Map();
  let desired=[],pending=null,building=null,epoch=0,disposed=false,disabled=false;
  const stats={loaded:0,unloaded:0,cancelled:0,errors:[],buildMaxMs:0,timeouts:0,fatal:null};
  const totals=()=>[...resident.values()].reduce((a,r)=>{
    for(const k of ['triangles','calls','bytes'])a[k]+=r.cost[k];return a;
  },{triangles:0,calls:0,bytes:0});
  function cancel() {
    epoch++;
    if(pending){pending.controller.abort();if(pending.timer!=null)clearTimer(pending.timer);pending=null;stats.cancelled++;}
    if(building){building.iterator.return?.();building=null;stats.cancelled++;}
  }
  function fatal(error,tile){
    if(disabled)return;disabled=true;stats.fatal=error.message||String(error);
    if(stats.errors.length<20)stats.errors.push(`${tile?.key||'CITYX'}: ${stats.fatal}`);
    try{onFatal(error,tile);}catch{}
    cancel();
  }
  function update(player,camera) {
    if(disposed||disabled)return;
    const hysteresis=new Set(resident.keys());
    // A pending/building cell is already committed to the current view. Give
    // it the same hysteresis as a resident cell so small camera jitter does
    // not abort and restart a 20 s request every frame.
    if(pending)hysteresis.add(pending.tile.key);if(building)hysteresis.add(building.tile.key);
    desired=cityxSelect(tiles,player,camera,tier,hysteresis);
    const wanted=new Set(desired.map(t=>t.key));
    if((pending&&!wanted.has(pending.tile.key))||(building&&!wanted.has(building.tile.key)))cancel();
    for(const [key,r] of resident)if(!wanted.has(key)){
      remove(key,r.value);resident.delete(key);stats.unloaded++;
    }
    if(!pending&&!building){
      const t=desired.find(t=>!resident.has(t.key)&&(failures.get(t.key)||0)<=now());
      if(t){
        const controller=new AbortController(),generation=++epoch;
        let settled=false;
        const task={tile:t,controller,timer:null};pending=task;
        const finish=()=>{if(task.timer!=null){clearTimer(task.timer);task.timer=null;}};
        const timeout=setTimer(()=>{
          if(settled||disposed||generation!==epoch)return;settled=true;stats.timeouts++;
          controller.abort();const e=Error(`timeout after ${timeoutMs} ms`);e.name='TimeoutError';
          finish();pending=null;if(stats.errors.length<20)stats.errors.push(`${t.key}: ${e.message}`);failures.set(t.key,now()+5000);
        },timeoutMs);
        pending.timer=timeout;
        Promise.resolve().then(()=>load(t,controller.signal)).then(data=>{
          if(settled)return;settled=true;finish();
          if(disposed||generation!==epoch)return;
          pending=null;building={tile:t,iterator:build(t,data)};
        }).catch(e=>{
          if(settled)return;settled=true;finish();
          if(disposed||generation!==epoch)return;
          pending=null;if(e.name!=='AbortError'){
            if(e.code==='NO_DECOMPRESSION_STREAM'||/DecompressionStream/i.test(e.message||'')){fatal(e,t);return;}
            if(stats.errors.length<20)stats.errors.push(`${t.key}: ${e.message}`);
            failures.set(t.key,now()+5000);
          }
        });
      }
    }
  }
  function pump() {
    if(!building||building.waiting||disposed)return;
    const begin=now(),activeKey=building.tile.key;
    try {
      do {
        const r=building.iterator.next();
        if(!r.done&&r.value?.then){
          const task=building;task.waiting=true;
          r.value.then(()=>{if(building===task)task.waiting=false;},error=>{
            if(building!==task)return;
            task.iterator.return?.();building=null;failures.set(task.tile.key,now()+5000);
            if(stats.errors.length<20)stats.errors.push(`${task.tile.key}: ${error.message}`);
          });break;
        }
        if(r.done){
          const {tile}=building;building=null;
          const {value,cost}=r.value,used=totals();
          if(resident.size>=budget.cells||['triangles','calls','bytes'].some(k=>!Number.isFinite(cost[k])||cost[k]<0||used[k]+cost[k]>budget[k])){
            value.dispose();failures.set(tile.key,now()+30000);break;
          }
          try{publish(tile.key,value);}catch(e){remove(tile.key,value);throw e;}
          resident.set(tile.key,{value,cost});stats.loaded++;break;
        }
      }while(now()-begin<budget.sliceMs);
    }catch(e){
      const key=activeKey;building?.iterator.return?.();building=null;
      failures.set(key,now()+5000);if(stats.errors.length<20)stats.errors.push(`${key}: ${e.message}`);
    }
    stats.buildMaxMs=Math.max(stats.buildMaxMs,now()-begin);
  }
  function dispose(){if(disposed)return;disposed=true;cancel();for(const [k,r]of resident)remove(k,r.value);resident.clear();}
  return {update,pump,dispose,stats:()=>({...stats,disabled,resident:resident.size,keys:[...resident.keys()],pending:pending?.tile.key||building?.tile.key||null,...totals(),budget})};
}
