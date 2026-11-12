import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

test('NX201F reward notification preserves the KF1b concurrent end/restart acceptance',()=>{
  // Exercise the real authority contract: NX201 adds one model notification
  // alongside the feat callbacks and facts that KF1b already verifies.
  // Start an independent test runner without inheriting NODE_TEST_CONTEXT.
  const env={};
  for(const key of ['PATH','NODE_OPTIONS','NODE_PATH','TMPDIR','TMP','TEMP','SystemRoot','WINDIR'])
    if(process.env[key]!==undefined)env[key]=process.env[key];
  const result=spawnSync(process.execPath,[
    '--test','--test-reporter=tap','--test-concurrency=1','--test-timeout=900000',
    '--test-name-pattern=^KF1b concurrent ends/restart ',
    fileURLToPath(new URL('./kf1b_authority.test.js',import.meta.url)),
  ],{cwd:new URL('../',import.meta.url),env,encoding:'utf8',timeout:180000,maxBuffer:2*1024*1024});
  assert.ifError(result.error);
  assert.equal(result.signal,null,result.stderr);
  assert.equal(result.status,0,result.stdout+result.stderr);
  assert.match(result.stdout,/^# tests 1$/m,'the concurrency/restart case must actually run');
  assert.match(result.stdout,/^# pass 1$/m);
});
