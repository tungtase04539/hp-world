import * as HPW from '../phaseD/env.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';
import {safeReadPath,readSlice} from '../phaseD/read_slice.mjs';import {source,temp,put} from '../phaseD/ops2_test_support.mjs';
test('actual next API file/image broker refuses outside paths before opening them',t=>{
  const root=temp(t).replaceAll('\\','/'),s=source('advreview/advreview.next.mjs').replaceAll(`${HPW.HPW_REPO}`,`${root}/repo`),spec=`${root}/spec.md`;put(spec,'safe spec');
  const a=s.indexOf('const DENY_CMD ='),b=s.indexOf('const TOOLS =',a),c=s.indexOf('function runTool('),d=s.indexOf('// ---------- vòng tác tử',c);
  const run=new Function('fs','path','safeReadPath','readSlice','A','WORK','spawnSync','HPW',s.slice(a,b)+s.slice(c,d)+'return runTool;')(fs,path,safeReadPath,readSlice,{tag:'SAFE',spec},root,()=>assert.fail('no commands expected'),{...HPW,HPW_REPO:`${root}/repo`});
  assert.match(run({name:'read_file',input:{path:spec}}).content,/safe spec/);
  const outside=temp(t);put(`${outside}/other.txt`,'must not be exposed');for(const name of ['read_file','view_image']){const r=run({name,input:{path:`${outside}/other.txt`}});assert.equal(r.is_error,true);assert.match(r.content,/REFUSED/);}
});
test('Apply uses prepare/test/publish helper and contains no ownerless merge-lock instructions',()=>{
  const s=source('advreview/advreview.next.mjs'),a=s.indexOf('C) otherwise:'),b=s.indexOf('FINAL MESSAGE',a),c=s.slice(a,b);assert.match(c,/merge_lease\.mjs prepare/);assert.match(c,/merge_lease\.mjs test/);assert.match(c,/merge_lease\.mjs publish/);assert.match(c,/STALE_BASE/);assert.doesNotMatch(c,/take the merge lock|retry every 30 s up to 60 min/);
});
