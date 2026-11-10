import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {hostLoad,macOnly} from '../ops2_lane.mjs';import {legacyHostLoad,source,temp,put,baselineIssue} from '../ops2_test_support.mjs';
test('Mac flag absent: old and next overflow host decisions match on the same fake queue',{skip:baselineIssue('phaseD/box/overflow.next.mjs')},()=>{
  const jobs={'A.running':'CODEX=mac\n','B.running':'CODEX=x20\n','C.job':"REQUIRES='blender,gpu'\n",'D.job':"AFTER='^DEPS_OK P '\n",'E.job':'CODEX=x20\n','F.job':'GPU=1\n','G.done':''},files=Object.keys(jobs),read=f=>jobs[f];
  assert.equal(hostLoad(files,read,false),legacyHostLoad(files,read));assert.equal(hostLoad(files,read,false)<3,legacyHostLoad(files,read)<3);
  assert.equal(hostLoad(files,read,true),2);
});
test('metadata uses last assignment and capability token boundaries; GPU alone is Windows',()=>{
  for(const req of ['blender','cpu,gpu','SAFARI webkit','gpu,blender'])assert.ok(macOnly(`REQUIRES='${req}'\n`));
  for(const text of ['GPU=1\n',"REQUIRES='gpulock,blenderish'\n",'CODEX=mac\nCODEX=x20\n'])assert.equal(macOnly(text),false);
});
test('actual old and next overflow state functions agree disabled; enabled capabilities stay out of BOX ready pool',{skip:baselineIssue('phaseD/box/overflow.next.mjs')},t=>{
  const pd=temp(t).replaceAll('\\','/'),dir=`${pd}/queue`;fs.mkdirSync(dir);put(`${dir}/A.sent`,"REQUIRES='blender'\nNEED_MB=1000\n");put(`${dir}/B.sent`,'GPU=1\nNEED_MB=1000\n');
  const rd=f=>fs.readFileSync(f,'utf8'),lane={dir,max:5,budget:29696};
  const get=baseline=>{const s=source('phaseD/box/overflow.next.mjs',baseline),a=s.indexOf('const state = '),b=s.indexOf('// 05/11 (bài học G11)',a);return new Function('fs','rd','macEnabled','macOnly','PD',s.slice(a,b).replace('const state =','return '))(fs,rd,()=>fs.existsSync(`${pd}/mac.enabled`),macOnly,pd);};
  const old=get(true),next=get(false);assert.deepEqual(next(lane,''),old(lane,''));put(`${pd}/mac.enabled`);assert.deepEqual(next(lane,'').ready,['B']);
  const s=source('phaseD/box/overflow.next.mjs');assert.match(s,/take\(src, b, 'host'\)/);assert.doesNotMatch(s,/take\(src, b, 'mac'\)/);
});
