import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {register} from 'node:module';
import {descriptorLease, withDescriptorLimit, events, saveEvents, prlimitAvailable} from './fixtures/nx78/resources.mjs';

register('./fixtures/nx78/consumer-loader.mjs',import.meta.url);
// All eleven original tests execute, with their original loader and names.
const {nx78Read:read,nx78Oracle:oracle} = await import('./cityx_traffic_data.test.mjs');
const artifact = new URL('../content/cityx/traffic.json.gz',import.meta.url);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

test('NX78 shipped consumer survives descriptor contention, partial initialization and cleanup faults before clean validation', {skip: !prlimitAvailable && 'NX78 needs /usr/bin/prlimit (Linux util-linux); absent on this host'}, async t => {
  const before = sha(fs.readFileSync(artifact));
  const {validateCityxTraffic} = await import('../tools/gen_cityx_traffic.mjs');
  const warm = read();
  const independent = await oracle();
  assert.notEqual(independent.graph,warm.core.graph);
  assert.ok(independent.graph.edges[0].xs instanceof Float32Array);
  let targetError;
  try {
    await withDescriptorLimit(async () => {
      assert.throws(()=>descriptorLease({initFaultAfter:3}),/NX78 injected initialization fault/);
      const partial = events.at(-1);
      assert.equal(partial.acquired,3); assert.equal(partial.closed,3);
      assert.equal(partial.removed,true); assert.equal(partial.activeOwners,0);

      const lease = descriptorLease({cleanupFault:true});
      assert.equal(lease.state.ready,true); assert.equal(lease.state.activeOwners,1);
      assert.ok(lease.state.acquired>0 && lease.state.acquired<96);
      try {
        // A real kernel rejection proves the competitor holds the shared resource.
        assert.throws(()=>fs.openSync(artifact,'r'),{code:'EMFILE'});
        try {
          const data = read();
          assert.equal(data.schema,'hp.cityx.traffic/1');
          assert.equal(data.graph.edges.length,warm.graph.edges.length);
        } catch (error) { targetError = error; }
      } finally {
        assert.throws(()=>lease.release(),error=>{
          assert.ok(error instanceof AggregateError);
          assert.deepEqual(error.errors.map(e=>e.message),['NX78 injected cleanup fault']);
          return true;
        });
      }
      assert.equal(lease.state.closed,lease.state.acquired);
      assert.equal(lease.state.removed,true); assert.equal(lease.state.activeOwners,0);
      // Even a base-red attempt must prove recovery after the owner's exit.
      const clean = structuredClone(read());
      assert.equal(validateCityxTraffic(clean),clean);
      const second = descriptorLease();
      try {
        assert.equal(second.state.ready,true); assert.equal(second.state.activeOwners,1);
        if (!targetError) assert.equal(read().schema,'hp.cityx.traffic/1');
      } finally { second.release(); }
      const cleanAgain = structuredClone(read());
      assert.equal(validateCityxTraffic(cleanAgain),cleanAgain);
      assert.equal(second.state.closed,second.state.acquired);
      assert.equal(second.state.removed,true); assert.equal(second.state.activeOwners,0);
    });
    assert.equal(sha(fs.readFileSync(artifact)),before,'shipped gzip bytes must survive every fixture');
    t.diagnostic(`NX78 recovered cleanly; contention result=${targetError?.code??'pass'}`);
    assert.ifError(targetError);
  } finally {
    if (process.env.NX78_STATE) saveEvents(process.env.NX78_STATE);
    for (const event of events) {
      assert.equal(event.closed,event.acquired); assert.equal(event.activeOwners,0);
      assert.equal(event.removed,true); assert.equal(fs.existsSync(event.root),false);
    }
  }
});
