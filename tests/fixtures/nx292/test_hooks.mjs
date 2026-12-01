import '../../net/register.mjs';
import threads from 'node:worker_threads';
import {syncBuiltinESMExports} from 'node:module';
import assert from 'node:assert/strict';

if(threads.isMainThread){
 const NativeWorker=threads.Worker;
 threads.Worker=class extends NativeWorker{
  constructor(entry,options){
   if(!(entry instanceof URL)||!entry.pathname.endsWith('/tests/gfx_street_place.test.mjs'))throw Error('unexpected worker entry');
   super(new URL('./worker_driver.mjs',import.meta.url),{...options,
    workerData:{entry:entry.href,mode:process.env.NX292_MODE}});
   this.once('message',hash=>console.log('NX292_HASH_SENT '+hash));
   this.once('exit',code=>console.log('NX292_WORKER_EXIT '+code));
  }
 };
 syncBuiltinESMExports();
 if(process.env.NX292_MODE==='mesh-costs'){
  const THREE=await import('three'),owned=new Map(),snapshots=[],profiles=['T3','T2','T2M','T1','T0'];
  const setAttribute=THREE.BufferGeometry.prototype.setAttribute,dispose=THREE.BufferGeometry.prototype.dispose;
  const deepEqual=assert.deepEqual,ok=assert.ok,budgetAssertions={};let checks=0;
  THREE.BufferGeometry.prototype.setAttribute=function(name,value){
   if(name==='aVariant')owned.set(this,0);
   return setAttribute.call(this,name,value);
  };
  THREE.BufferGeometry.prototype.dispose=function(){
   if(owned.has(this))owned.set(this,owned.get(this)+1);
   return dispose.call(this);
  };
  assert.deepEqual=function(actual,expected,...rest){
   if(actual?.variants&&expected?.variants){
    // Check cleanup at the next profile's assertion, while its new meshes live.
    for(const previous of snapshots)for(const geometry of previous)assert.equal(owned.get(geometry),1,'previous profile geometry disposed exactly once');
    const profile=profiles[checks++],current=[...owned.keys()].filter(g=>owned.get(g)===0);
    ok(current.length>0,'real kit batches must exist');snapshots.push(current);
    if(process.env.NX292_FAIL_PROFILE===profile)assert.fail('NX292 deliberate cost assertion '+profile);
   }
   return deepEqual(actual,expected,...rest);
  };
  assert.ok=function(value,message,...rest){
   const match=typeof message==='string'&&/^(T3|T2M|T2|T1|T0)\{/.exec(message);
   if(match)budgetAssertions[match[1]]=(budgetAssertions[match[1]]||0)+1;
   return ok(value,message,...rest);
  };
  process.once('beforeExit',()=>{
   const counts=[...owned.values()];
   console.log('NX292_GEOMETRY '+JSON.stringify({checks,profiles:profiles.slice(0,checks),
    built:owned.size,disposed:counts.filter(n=>n===1).length,live:counts.filter(n=>n===0).length,
    repeated:counts.filter(n=>n>1).length,budgetAssertions}));
  });
 }
}
