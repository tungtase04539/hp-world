import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

test('TOUR test launcher preserves failures from either suite while running both',()=>{
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'tour-runner-'));
 try{
  for(const [pages,net] of [[1,0],[0,1],[1,1],[0,0]]){
   // Stub only the test executable: exercise the actual shell launcher and its
   // log/exit-file contract without rerunning the entire game test suite.
   const run=spawnSync('bash',['-c',`node(){ if [[ "$*" == *tests/pages* ]]; then return ${pages}; else return ${net}; fi; }; source tools/qa/tour_content_tests.sh`],{encoding:'utf8',env:{...process.env,TOUR_QA_OUT:out.replaceAll('\\','/')}});
   assert.equal(run.status,pages||net?1:0,run.stderr);
   assert.equal(fs.readFileSync(path.join(out,'pages-wave7.exit'),'utf8').trim(),String(pages));
   assert.equal(fs.readFileSync(path.join(out,'net.exit'),'utf8').trim(),String(net));
  }
 }finally{fs.rmSync(out,{recursive:true,force:true});}
});
