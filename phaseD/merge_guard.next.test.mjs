import * as HPW from './env.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {source,temp,put,read} from './ops2_test_support.mjs';import {execFileSync} from 'node:child_process';
import {createShellFixture} from '../tests/fixtures/nx85/shell_fixture.mjs';
test('legacy merge guard cannot fabricate or age-delete an owner lock',t=>{
  const root=temp(t).replaceAll('\\','/'),s=source('phaseD/merge_guard.next.sh').replace(HPW.HPW_PD,root).replace('  sleep 60','  exit 0');
  const fixture=createShellFixture(t,root,{pd:root}),note=`${root}/noibo.lockdir/note`,body='NX85 owner note: observation only\n';
  put(note,body);fs.utimesSync(`${root}/noibo.lockdir`,new Date(0),new Date(0));put(`${root}/guard.sh`,s);
  execFileSync(fixture.bash,['--noprofile','--norc',`${root}/guard.sh`],{timeout:5000,windowsHide:true,env:fixture.env,stdio:['ignore','pipe','pipe']});
  assert.match(read(`${root}/merge_guard.log`),/no owner/);assert.doesNotMatch(s,/mkdir|\brm\b|powershell/);
  assert.equal(read(note),body);assert.equal(fs.existsSync(`${root}/noibo.lockdir/owner.json`),false);
  assert.deepEqual(fs.readdirSync(`${root}/noibo.lockdir`),['note']);
  fs.rmSync(note);fs.rmdirSync(`${root}/noibo.lockdir`);
  execFileSync(fixture.bash,['--noprofile','--norc',`${root}/guard.sh`],{timeout:5000,windowsHide:true,env:fixture.env,stdio:['ignore','pipe','pipe']});
  assert.equal(fs.existsSync(`${root}/noibo.lockdir`),false);
  t.diagnostic(`NX85_OUTCOME ${JSON.stringify({checked:true,noteSurvived:true,ownerAbsent:true,noFabrication:true})}`);
});
