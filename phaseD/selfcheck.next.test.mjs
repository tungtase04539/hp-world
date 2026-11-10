import test from 'node:test';import assert from 'node:assert/strict';
import {checkMac,essentialDaemons,localLane} from './ops2_lane.mjs';import {source} from './ops2_test_support.mjs';
test('selfcheck does no Mac IO/SSH when flag absent, even if config exists',()=>{
  const bad=[];checkMac('/fake/phaseD',()=>{assert.fail('remote call while disabled');},bad,p=>!p.endsWith('mac.enabled'));assert.deepEqual(bad,[]);
});
test('selfcheck reports missing config, SSH errors, and remote issues with a 120s deadline',()=>{
  const bad=[];checkMac('/fake/phaseD',()=>assert.fail(),bad,p=>p.endsWith('mac.enabled'));assert.match(bad[0],/missing/);
  checkMac('/fake/phaseD',(_cmd,_args,opts)=>{assert.equal(opts.timeout,120000);return '{"ok":false,"issues":["orphan"]}';},bad,()=>true);assert.ok(bad.includes('mac: orphan'));
  checkMac('/fake/phaseD',()=>{throw Error('SSH unavailable');},bad,()=>true);assert.ok(bad.some(s=>s.includes('SSH unavailable')));
});
test('capability Mac jobs do not get Windows session health checks; essential daemons include GPU smoke and twins',()=>{
  assert.equal(localLane('REQUIRES=blender\nCODEX=x20\n',true),'mac');assert.equal(localLane('GPU=1\n',true),'9Router');assert.equal(localLane('CODEX=mac\n',false),'9Router');
  assert.ok(essentialDaemons(false).includes('gpusmoke.mjs'));assert.ok(essentialDaemons(false).includes('twinauto.mjs'));assert.ok(!essentialDaemons(false).includes('macq.mjs'));assert.ok(essentialDaemons(true).includes('macq.mjs'));
  const s=source('phaseD/selfcheck.next.mjs');assert.match(s,/checkMac\(PD, execFileSync, bad\)/);assert.match(s,/essentialDaemons\(MAC_ENABLED\)/);assert.match(s,/localLane\(s, MAC_ENABLED\) === 'x20'/);assert.match(s,/localLane\(s, MAC_ENABLED\) === '9Router'/);
});
