// NQWIN1: sequential plain/preload gates with resumable, per-file receipts.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const arg=(key,fallback)=>{const i=process.argv.indexOf('--'+key);return i<0?fallback:process.argv[i+1];};
const out=path.resolve(arg('out','E/nqwin-checks')),label=arg('label','checks');
const files=arg('files','').split(',').filter(Boolean),target=arg('target','');
if(!files.length)throw Error('--files is required; this runner never expands to the full suite');
fs.mkdirSync(out,{recursive:true});const rows=[];
for(const file of files)for(const mode of ['plain','preload']){
  const log=label+'-'+file.replaceAll('/','_')+'.'+mode+'.log',env={...process.env};
  delete env.NODE_TEST_CONTEXT;if(target)env.TEST_TARGET_ROOT=path.resolve(target);
  const args=[...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test',file];
  const fd=fs.openSync(path.join(out,log),'w'),start=Date.now();
  const r=spawnSync(process.execPath,args,{cwd:arg('cwd',process.cwd()),env,stdio:['ignore',fd,fd],timeout:Number(arg('timeout-ms','480000'))});fs.closeSync(fd);
  const row={file,mode,cwd:path.resolve(arg('cwd',process.cwd())),target:target||arg('cwd','branch'),code:r.status,signal:r.signal,error:r.error?.message,ms:Date.now()-start,log};rows.push(row);
  fs.writeFileSync(path.join(out,label+'.json'),JSON.stringify(rows,null,2)+'\n');
  console.log(file,mode,r.status??r.error?.message);
}
if(rows.some(row=>row.code!==0))process.exitCode=1;
