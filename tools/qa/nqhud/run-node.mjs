// NQHUD1: one related file at a time, plain and registered. No suite expansion.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root=process.cwd(),out='/Users/macstudio/hp-world-work/jobs-out/NQHUD1',rows=[];
const files=fs.readFileSync(path.join(out,'direct-references.txt'),'utf8').trim().split('\n').filter(f=>f.endsWith('.test.mjs'));
files.push('tests/nq/nqhud1_calm.test.mjs');
for(const file of files){
  if(/playwright|chromium|puppeteer/.test(fs.readFileSync(file,'utf8'))){rows.push({file,mode:'browser',deferred:true});continue;}
  for(const mode of ['plain','registered']){
    const log=path.basename(file,'.mjs')+'-'+mode+'.tap',fd=fs.openSync(path.join(out,log),'w');
    const args=[...(mode==='registered'?['--import','./tests/net/register.mjs']:[]),'--test',file];
    const r=spawnSync('timeout',['180s',process.execPath,...args],{cwd:root,env:process.env,stdio:['ignore',fd,fd]});fs.closeSync(fd);
    rows.push({file,mode,status:r.status,signal:r.signal,log});console.log('NQHUD1_RELATED '+mode+' '+file+' exit='+r.status);
    fs.writeFileSync(path.join(out,'related-tests.json'),JSON.stringify(rows,null,2)+'\n');
  }
}
