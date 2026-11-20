import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const arg=(k,d)=>process.argv.includes('--'+k)?process.argv[process.argv.indexOf('--'+k)+1]:d;
const out=path.resolve(arg('out','E/nqrooms3-tests')),files=fs.readFileSync(arg('list','E/direct-tests.txt'),'utf8').trim().split(/\r?\n/).filter(Boolean),rows=[];
fs.mkdirSync(out,{recursive:true});
const env={...process.env,HPW_NO_DEPLOY:'1',HPW_WRANGLER:'/usr/bin/false',TMPDIR:'/Users/macstudio/hp-world-work/tmp/NQROOMS3'};delete env.NODE_TEST_CONTEXT;
for(const file of files)for(const mode of arg('modes','plain,preload').split(',')){
  const start=Date.now(),log=file.replaceAll('/','_')+'-'+mode+'.log';
  const args=[...(arg('base','0')==='1'?['--import','./tools/qa/nqrooms3/base_register.mjs']:[]),...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test','--test-concurrency=1','--test-reporter=tap',file];
  const browser=file==='tests/nq/nqgate1.test.mjs';
  const r=spawnSync(process.execPath,browser?['tools/qa/gpulock.mjs','run','--',process.execPath,...args]:args,{env,encoding:'utf8',timeout:240000,maxBuffer:16<<20});
  fs.writeFileSync(path.join(out,log),(r.stdout||'')+'\n'+(r.stderr||'')+(r.error?'\n'+r.error.stack:''));
  const row={file,mode,status:r.status,signal:r.signal,seconds:(Date.now()-start)/1000,log};rows.push(row);
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2)+'\n');console.log(JSON.stringify(row));
}
process.exitCode=rows.some(r=>r.status!==0)?1:0;
