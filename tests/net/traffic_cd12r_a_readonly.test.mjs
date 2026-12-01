import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_cd12b_fixture.mjs';
import {observeCensus} from '../../tools/qa/cd12r/a/owners.mjs';

// A safety guard, intentionally passing on BASE as well as the delivered tree.
test('CD12Ra census never invokes mutable controller APIs or rewrites membership/order',()=>{
  const {jc,graph,state,owner,front}=setup();
  const forbidden=['movementOf','commitRoute','reserve','release','exitRoom','routeFor','movementConflict','findWaitCycles','internal'];
  for(const name of forbidden)jc[name]=()=>{throw Error('observer called '+name);};
  jc.conflicts=new Proxy({}, {get(_target,key){throw Error('observer accessed conflict cache '+String(key));}});
  const agents=[owner,front],movement=state.movements.get(owner);
  const t={junctionControl:jc,graph,agents,update(_dt,seconds){jc.prepare(agents,seconds);}};
  const snapshot=()=>({owners:[...state.owners],movements:[...state.movements],fields:Object.keys(owner),chain:JSON.stringify(movement.chain),next:owner.next});
  // Run existing prepare once, then pin its state. The census may observe the
  // original prepare again, but must not perform its own grants/releases.
  jc.prepare(agents,0);const before=snapshot();observeCensus(t);
  for(let n=0;n<30;n++)t.update(.05,n*5,{x:0,z:0});
  const after=snapshot();assert.deepEqual(after.owners,before.owners);assert.deepEqual(after.movements,before.movements);
  assert.deepEqual(after.fields,before.fields);assert.equal(after.chain,before.chain);assert.equal(after.next,before.next);
  assert.strictEqual(state.movements.get(owner),movement);
});
