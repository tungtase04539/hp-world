import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {execFileSync} from 'node:child_process';
import {temp,put,source,read} from '../phaseD/ops2_test_support.mjs';
import {createShellFixture} from '../tests/fixtures/nx85/shell_fixture.mjs';
import {tick} from './macq.next.mjs';
test('Mac launcher does nothing until enabled, then keeps the finite 24h loop arguments',t=>{
  const root=temp(t).replaceAll('\\','/'),kit=`${root}/mac-kit`,script=`${kit}/macq.sh`,marker=`${kit}/called.json`;put(script,source('mac-kit/macq.next.sh'));put(`${kit}/macq.mjs`,`require('fs').writeFileSync(${JSON.stringify(marker)},JSON.stringify(process.argv.slice(2)));` .replace("require('fs')","(await import('node:fs')).default"));
  const fixture=createShellFixture(t,root);
  const run=()=>execFileSync(fixture.bash,['--noprofile','--norc',script],{encoding:'utf8',timeout:30000,windowsHide:true,env:fixture.env,stdio:['ignore','pipe','pipe']});run();assert.ok(!fs.existsSync(marker));
  put(`${root}/phaseD/mac.enabled`);assert.throws(run,error=>{assert.equal(error.status,1);assert.equal(error.signal,null);assert.match(error.stderr,/macq: missing macq.config.json/);return true;});assert.ok(!fs.existsSync(marker));put(`${kit}/macq.config.json`,'{}');run();const args=JSON.parse(read(marker));assert.equal(args[0],'loop');assert.equal(args.at(-1),'86400');
  assert.deepEqual(args,['loop','--config',`${kit}/macq.config.json`,'--deadline-sec','86400']);
  t.diagnostic(`NX85_OUTCOME ${JSON.stringify({checked:true,disabledMarkerAbsent:true,missingConfigRefused:true,args})}`);
});
test('direct Mac tick is also inert without the flag, before queue/state/SSH activity',async t=>{
  const root=temp(t),config={jobsDir:`${root}/phaseD/jobs`,queue:`${root}/queue`,stateDir:`${root}/state`,finalLog:`${root}/fake.log`};
  const remote={call(){assert.fail('disabled tick must not contact SSH');}};assert.equal((await tick(config,remote)).disabled,true);assert.ok(!fs.existsSync(config.queue));assert.ok(!fs.existsSync(config.stateDir));
  put(`${root}/phaseD/mac.enabled`);assert.equal((await tick(config,remote)).ok,true);assert.ok(fs.existsSync(`${config.stateDir}/heartbeat.json`));
});
