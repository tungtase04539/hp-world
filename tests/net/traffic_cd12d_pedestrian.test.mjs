import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './traffic_cd12d_fixture.mjs';
test('parallel compound exit selects the physical origin regardless of arm order', {todo:'E2b P1 4d445c3 rejected: T1 b25 1209.10 to 1542.60; T3 b10 165.15 to 454.50; Centre T3 s3 45.80 to 46.95', skip:'Rejected repair; executable red/green assertions retained in e2b/tests and rejected patch'},()=>{
 const f=fixture();assert.equal(f.jc.exitArm.get(f.exit),f.east);
});
test('physical crossing holds through the approach-arm registration', {todo:'E2b P1 4d445c3 rejected: T1 b25 1209.10 to 1542.60; T3 b10 165.15 to 454.50; Centre T3 s3 45.80 to 46.95', skip:'Rejected repair; executable red/green assertions retained in e2b/tests and rejected patch'},()=>{
 const f=fixture(),a=f.vehicle();f.state.pedestrians.set(f.walker(f.east),f.east);f.jc.prepare([a],0);f.jc.limit(a,0);assert.equal(a.holdReason,'ped');assert.equal(f.state.owners.has(a),false);
});
test('mouth registration resolves to the actual physical exit crossing', {todo:'E2b P1 4d445c3 rejected: T1 b25 1209.10 to 1542.60; T3 b10 165.15 to 454.50; Centre T3 s3 45.80 to 46.95', skip:'Rejected repair; executable red/green assertions retained in e2b/tests and rejected patch'},()=>{
 const f=fixture(),a=f.vehicle(),arm=f.jc.exitArm.get(f.exit);assert.equal(arm,f.east);f.state.pedestrians.set(f.walker(f.east),arm);f.jc.prepare([a],0);f.jc.limit(a,0);assert.equal(a.holdReason,'ped');
});
test('parallel unrelated crossing does not hold the vehicle', {todo:'E2b P1 4d445c3 rejected: T1 b25 1209.10 to 1542.60; T3 b10 165.15 to 454.50; Centre T3 s3 45.80 to 46.95', skip:'Rejected repair; executable red/green assertions retained in e2b/tests and rejected patch'},()=>{
 const f=fixture(),a=f.vehicle();f.state.pedestrians.set(f.walker(f.parallel),f.parallel);f.jc.prepare([a],0);f.jc.limit(a,0);assert.notEqual(a.holdReason,'ped');assert.ok(f.state.owners.has(a));
});
test('owner blocks its physical crossing and releases after its rear passes', {todo:'E2b P1 4d445c3 rejected: T1 b25 1209.10 to 1542.60; T3 b10 165.15 to 454.50; Centre T3 s3 45.80 to 46.95', skip:'Rejected repair; executable red/green assertions retained in e2b/tests and rejected patch'},()=>{
 const f=fixture(),a=f.owner();assert.equal(f.jc.ownersTowards(f.c,f.east),true);assert.equal(f.jc.ownersTowards(f.c,f.parallel),false);f.place(a,f.exit,18);assert.equal(f.jc.ownersTowards(f.c,f.east),false);
});
test('crossing identity follows geometry when the stored arm is a copied value', {todo:'E2b P1 4d445c3 rejected: T1 b25 1209.10 to 1542.60; T3 b10 165.15 to 454.50; Centre T3 s3 45.80 to 46.95', skip:'Rejected repair; executable red/green assertions retained in e2b/tests and rejected patch'},()=>{
 const f=fixture(),a=f.vehicle();f.state.pedestrians.set(f.walker(f.east),structuredClone(f.east));f.jc.prepare([a],0);f.jc.limit(a,0);assert.equal(a.holdReason,'ped');
});
