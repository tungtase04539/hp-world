// NQHUD1: existing browser regressions only. Run this wrapper under gpulock.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const out='/Users/macstudio/hp-world-work/jobs-out/NQHUD1',rows=[];
const files=['tests/nqtail1_caption.test.mjs','tests/nqlow1_layout.test.mjs','tests/nq/nqfix3_layout.test.mjs','tests/nq/nqmisc2_layout.test.mjs','tests/nq/nqpolish2_layout.test.mjs'];
for(const file of files)for(const mode of ['plain','registered']){
  const log=path.basename(file,'.mjs')+'-'+mode+'.tap',fd=fs.openSync(path.join(out,log),'w');
  const r=spawnSync('timeout',['180s',process.execPath,...(mode==='registered'?['--import','./tests/net/register.mjs']:[]),'--test',file],{cwd:process.cwd(),env:{...process.env,NQFIX3_GPU:'1'},stdio:['ignore',fd,fd]});fs.closeSync(fd);
  rows.push({file,mode,status:r.status,signal:r.signal,log});console.log('NQHUD1_BROWSER '+mode+' '+file+' exit='+r.status);
  fs.writeFileSync(path.join(out,'browser-tests.json'),JSON.stringify(rows,null,2)+'\n');
}
