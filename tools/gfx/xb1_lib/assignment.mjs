// Node-only street sharding; runtime signature.js stays usable in browsers.
import {Worker} from 'node:worker_threads';
import {hash32} from '../../../js/gfx/kits/variant.js';
import {finishAssignment} from '../../../js/gfx/kits/signature.js';
export async function assignSharded(buildings,kits,threads=2){
 const shards=Array.from({length:threads},()=>[]);
 buildings.forEach((b,i)=>shards[hash32(b.streetKey||b.id)%threads].push({b,i}));
 const output=await Promise.all(shards.map(shard=>new Promise((resolve,reject)=>{
  const w=new Worker(new URL('./assign_worker.mjs',import.meta.url),{workerData:{buildings:shard.map(x=>x.b),kits}});w.once('message',resolve);w.once('error',reject);w.once('exit',code=>{if(code)reject(Error('Assignment worker exited '+code));});
 })));
 const first=new Array(buildings.length);shards.forEach((s,i)=>s.forEach((r,j)=>{first[r.i]=output[i][j];}));return finishAssignment(buildings,kits,first);
}
