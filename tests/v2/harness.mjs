import fs from 'node:fs';
import { scoreLog } from '../../js/shared/v2/jobs_api.js';
export function loadTables(root=new URL('../../',import.meta.url), names=['economy','ranks','jobs','houses','shops','fleet','needs']) {
  return Object.fromEntries(names.map(name=>[name,JSON.parse(fs.readFileSync(new URL(`content/v2/${name}.json`,root),'utf8'))]));
}
export function seededRandom(seed=1) { let state=seed>>>0;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}; }
export function fakeHost(seed=1,start=0) {
  let now=start;const events=[];
  return {now:()=>now,advance:ms=>now+=ms,random:seededRandom(seed),events,bus:{emit:(kind,data)=>events.push({kind,data:structuredClone(data),at:now})}};
}
export function createMemorySoloStore() {
  let data=new Map();
  const store={get:key=>structuredClone(data.get(key)),set:(key,value)=>data.set(key,structuredClone(value)),tx:fn=>{
    const before=structuredClone(data);try {const result=fn(store);if(result?.then)throw Error('synchronous_transaction_required');return result;}catch(e){data=before;throw e;}
  }};return store;
}
export function replayLog(tables,plugin,task,events) {return scoreLog(tables.jobs,plugin,structuredClone(events),structuredClone(task));}
export function runTask(tables,plugin,{seed=1,rank='hoc_viec',ctx={},makeEvents}={}) {
  const task=plugin.makeTask(seed,rank,ctx),events=makeEvents(task,fakeHost(seed));
  return {task,events,score:replayLog(tables,plugin,task,events)};
}
