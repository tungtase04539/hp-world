import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {spawnSync,execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const out=path.resolve('jobs-out/GBG2'),base='C:/Users/Admin/hp-world-work/phaseD/jobs/GBG2-test-base';
const command=JSON.parse(fs.readFileSync(path.join(out,'test-select-command.json')));
assert.ok(command.finishedAt,'required selector must finish before baseline checks');
assert.equal(execFileSync('git',['-C',base,'rev-parse','HEAD'],{timeout:30000,encoding:'utf8'}).trim(),command.base);
const p=JSON.parse(fs.readFileSync(path.join(out,'provenance.json')));
process.env.PW_PATH=pathToFileURL(p.pw).href;process.env.CHROME_PATH=p.chrome;process.env.HPW_GPU_SLOTS='1';process.env.TEMP=command.temp;process.env.TMP=command.temp;
const selector=fs.readFileSync(path.join(out,'test-select.log'),'utf8');
const files=[...new Set([...selector.matchAll(/^test at (tests[\\/][^:\r\n]+\.test\.mjs):/gm)].map(m=>m[1].replaceAll('\\','/')))];
for(const action of command.interventions??[]){
 const file=action.worker.CommandLine?.match(/(tests[\\/][^\s"']+\.test\.mjs)/)?.[1]?.replaceAll('\\','/');
 if(file&&!files.includes(file))files.push(file);
}
// A killed I1e worker may not emit its deferred assertion detail.
if(selector.includes('✖ I1e smoke timeout')&&!files.includes('tests/v2/i1e_activation.test.mjs'))files.push('tests/v2/i1e_activation.test.mjs');
const results=[];
for(const file of files){
 const original=fs.readFileSync(file,'utf8').replaceAll('\r\n','\n'),pristine=fs.readFileSync(path.join(base,file),'utf8').replaceAll('\r\n','\n');
 assert.equal(original,pristine,'Do not label different test code inherited: '+file);
 const name='base-'+file.replace(/^tests\//,'').replaceAll('/','_').replace('.test.mjs',''),log=path.join(out,name+'.tap');
 const rootTest=file.startsWith('tests/v2/')||(!file.startsWith('tests/pages/')&&file.split('/').length===2);
 const special=file==='tests/v2/i1e_activation.test.mjs';
 const args=[...(rootTest?['--import','./tests/net/register.mjs']:[]),'--test','--test-concurrency=1','--test-timeout=120000','--test-reporter=tap',
  ...(special?['--test-name-pattern','I1e smoke timeout cleans a real detached grandchild']:[]),file];
 const ms=special?30000:360000,fd=fs.openSync(log,'wx'),startedAt=new Date().toISOString();let r;
 try{r=spawnSync(process.execPath,[path.join(out,'bounded.mjs'),String(ms),log+'.raw',process.execPath,...args],
  {cwd:base,env:process.env,timeout:ms+20000,stdio:['ignore',fd,fd],windowsHide:true});}finally{fs.closeSync(fd);}
 const tap=fs.readFileSync(log+'.raw','utf8');
 const names=[...tap.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map(m=>m[1]);
 results.push({file,args,startedAt,finishedAt:new Date().toISOString(),code:r.status,error:r.error?.message,
  timeoutMs:ms,testSourceSha256:createHash('sha256').update(original).digest('hex'),sameTestSource:true,
  failureNames:names,allNamesPresentInCandidate:names.length>0&&names.every(n=>selector.includes(n)),
  limitation:special?'single failing cleanup case only; outer timeout is not a complete module equivalence certificate':null});
 fs.writeFileSync(path.join(out,'baseline-failures.json'),JSON.stringify({base:command.base,files,results},null,2)+'\n');
 console.log(JSON.stringify(results.at(-1)));
}
