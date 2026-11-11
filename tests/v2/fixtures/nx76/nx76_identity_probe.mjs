// Directly observe the fixture DTO against the production readiness consumer.
import test from 'node:test';import assert from 'node:assert/strict';
import {loadI1dPrepared} from '../../../../tools/qa/i1d_fixtures.mjs';
import {createI1dServer} from '../../../../tools/qa/i1d_server.mjs';
import {resourceScope} from './nx76_resources.mjs';
const {tables}=await loadI1dPrepared();
test('NX76 captured DTO request account does not follow a later identity switch',async()=>{
 const scope=resourceScope();await scope.run(async()=>{
  const f=await createI1dServer(tables,{after:fn=>scope.own(fn)}),game=f.game(),ready=await game.v2.whenV2Ready();
  assert.equal(ready.ports.account,game.net.economyAccountId());game.net.economyAccountId=()=>f.unlinked;
  assert.equal(ready.ports.account,f.buyer);await ready.ports.request({path:'/v1/shop4/command',body:{kind:'queue_leave',zone:'k1',requestId:'76000000-0000-4000-8000-000000000076'}});
  assert.equal(f.bodies.at(-1).account,f.buyer);
 });
});
