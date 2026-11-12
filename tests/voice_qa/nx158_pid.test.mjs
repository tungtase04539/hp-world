import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import {pidDead} from './fixtures/nx158/lifetime.mjs';

test('NX158: disappearing proc entries require a fresh PID check',async t=>{
  const platform=Object.getOwnPropertyDescriptor(process,'platform');
  Object.defineProperty(process,'platform',{...platform,value:'linux'});
  t.after(()=>Object.defineProperty(process,'platform',platform));
  t.mock.method(fs,'existsSync',file=>{assert.equal(file,'/proc');return true;});
  const pid=process.pid;
  for(const code of ['ENOENT','ESRCH']){
    for(const gone of [true,false]){
      await t.test(`${code}, PID ${gone?'gone':'still live'}`,async t=>{
        let checks=0;
        t.mock.method(process,'kill',(target,signal)=>{
          assert.equal(target,pid);assert.equal(signal,0);
          if(++checks===2&&gone)throw Object.assign(Error('process exited'),{code:'ESRCH'});
          return true;
        });
        t.mock.method(fsp,'readFile',async(file,encoding)=>{
          assert.equal(file,`/proc/${pid}/stat`);assert.equal(encoding,'utf8');
          throw Object.assign(Error('proc entry disappeared'),{code});
        });
        assert.equal(await pidDead(pid),gone);
        assert.equal(checks,2,'proc disappearance must be followed by a PID check');
      });
    }
  }
  await t.test('unrelated proc read failures remain errors',async t=>{
    const error=Object.assign(Error('permission denied'),{code:'EACCES'});
    t.mock.method(process,'kill',()=>true);
    t.mock.method(fsp,'readFile',async()=>{throw error;});
    await assert.rejects(pidDead(pid),candidate=>candidate===error);
  });
  await t.test('PID recheck permission failures remain errors',async t=>{
    const error=Object.assign(Error('permission denied'),{code:'EPERM'});
    let checks=0;
    t.mock.method(process,'kill',()=>{if(++checks===2)throw error;return true;});
    t.mock.method(fsp,'readFile',async()=>{throw Object.assign(Error('process exited'),{code:'ESRCH'});});
    await assert.rejects(pidDead(pid),candidate=>candidate===error);
    assert.equal(checks,2);
  });
});
