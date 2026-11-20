// NQROOMS2: one test file at a time, both loading modes, four-minute bound.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const arg=(k,d)=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:d;
const root=path.resolve(arg('--root','.')),out=path.resolve(arg('--out','E/nqrooms2-tests'));
const files=fs.readFileSync(arg('--list','E/direct-tests.txt'),'utf8').trim().split(/\r?\n/).filter(Boolean);
const modes=arg('--modes','plain,preload').split(','),rows=[];
const env={...process.env,TMPDIR:'/Users/macstudio/hp-world-work/tmp/NQROOMS2/tests'};delete env.NODE_TEST_CONTEXT;
fs.mkdirSync(env.TMPDIR,{recursive:true});fs.mkdirSync(out,{recursive:true});
for(const file of files)for(const mode of modes){
  const log=file.replaceAll('/','_')+'-'+mode+'.log',start=Date.now();
  const pattern=arg('--pattern','');
  const args=[...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test','--test-concurrency=1','--test-reporter=tap',...(pattern?['--test-name-pattern',pattern]:[]),file];
  const browser=file==='tests/nq/nqgate1.test.mjs';
  const r=spawnSync(process.execPath,browser?['tools/qa/gpulock.mjs','run','--',process.execPath,...args]:args,{cwd:root,env,encoding:'utf8',timeout:240000,maxBuffer:16<<20});
  fs.writeFileSync(path.join(out,log),(r.stdout||'')+'\n'+(r.stderr||'')+(r.error?'\n'+r.error.stack:''));
  const row={file,mode,status:r.status,signal:r.signal,seconds:(Date.now()-start)/1000,log};rows.push(row);
  fs.writeFileSync(path.join(out,'progress.json'),JSON.stringify(rows,null,2)+'\n');console.log(JSON.stringify(row));
}
fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2)+'\n');
process.exitCode=rows.some(r=>r.status!==0)?1:0;
