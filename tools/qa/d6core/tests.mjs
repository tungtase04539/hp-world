// D6CORE1: selected files only, serial, plain and preload, bounded per file.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const arg=(k,d)=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:d;
const root=path.resolve(arg('--root','.')),out=path.resolve(arg('--out','E/d6core-tests'));
const files=fs.readFileSync(arg('--list','E/direct-tests.txt'),'utf8').trim().split(/\r?\n/).filter(Boolean);
const modes=arg('--modes','plain,preload').split(','),rows=[];
const env={...process.env,TMPDIR:'/Users/macstudio/hp-world-work/tmp/D6CORE1/tests'};delete env.NODE_TEST_CONTEXT;
fs.mkdirSync(env.TMPDIR,{recursive:true});fs.mkdirSync(out,{recursive:true});
for(const file of files)for(const mode of modes){
  const log=file.replaceAll('/','_')+'-'+mode+'.log',start=Date.now();
  const args=[...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test','--test-concurrency=1','--test-reporter=tap',file];
  // nqgate1 already wraps its browser child in gpulock; a second parent lease
  // would consume the shared adapter's nested reservation while it waits.
  const r=spawnSync(process.execPath,args,{cwd:root,env,encoding:'utf8',timeout:240000,maxBuffer:16<<20});
  fs.writeFileSync(path.join(out,log),(r.stdout||'')+'\n'+(r.stderr||'')+(r.error?'\n'+r.error.stack:''));
  const row={file,mode,status:r.status,signal:r.signal,seconds:(Date.now()-start)/1000,log};rows.push(row);
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2)+'\n');console.log(JSON.stringify(row));
}
process.exitCode=rows.some(r=>r.status!==0)?1:0;
