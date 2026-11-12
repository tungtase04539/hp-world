import assert from 'node:assert/strict';

// Revoke the entire previous sample (including nested arrays) before producing
// another. This detects buffering or deferred consumption without GC/finalizers.
// The producer owns one sample; during next() the consumer may still reference
// the previous one. Thus the structural complete-sample bound is two for any N.
export function guardedSamples(count,draw){
 const stats={traversals:0,created:0,consumed:0,released:0,live:0,maxLive:0,closed:0};
 let release=()=>{},index=0;
 const iterator={next(){
  release();release=()=>{};
  if(index===count)return {done:true};
  const revokes=[],guarded=new WeakMap();let consumed=false;
  const guard=(value,root=false)=>{
   if(value===null||typeof value!=='object')return value;
   if(guarded.has(value))return guarded.get(value);
   const {proxy,revoke}=Proxy.revocable(value,{get(target,key,receiver){
    if(root&&!consumed){consumed=true;stats.consumed++;}
    return guard(Reflect.get(target,key,receiver));
   }});
   guarded.set(value,proxy);revokes.push(revoke);return proxy;
  };
  const value=guard(draw(index++),true);stats.created++;stats.live++;stats.maxLive=Math.max(stats.maxLive,stats.live);
  release=()=>{for(const revoke of revokes)revoke();stats.live--;stats.released++;};
  return {done:false,value};
 },return(){release();release=()=>{};stats.closed++;return {done:true};}};
 return {stats,iterable:{[Symbol.iterator](){assert.equal(++stats.traversals,1,'sample stream traversed more than once');return iterator;}}};
}
