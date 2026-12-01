// INTEG2: one file/process at a time, both entry modes, immutable base controls.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const out='/Users/macstudio/hp-world-work/jobs-out/INTEG2',base=path.resolve('E/integ2-base');
const arg=(k,d)=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:d;
const list=fs.readFileSync(arg('--files',out+'/regression-files.txt'),'utf8').trim().split('\n'),label=arg('--label','matrix');
fs.mkdirSync(out+'/'+label,{recursive:true});const rows=[];
const run=(file,mode,cwd,kind)=>{
 const log=`${label}/${file.replaceAll('/','_')}.${mode}.${kind}.log`,fd=fs.openSync(out+'/'+log,'w'),start=Date.now();
 const env={...process.env,TMPDIR:'/Users/macstudio/hp-world-work/tmp/INTEG2'};delete env.NODE_TEST_CONTEXT;
 const r=spawnSync(process.execPath,[...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test','--test-concurrency=1',file],{cwd,env,stdio:['ignore',fd,fd],timeout:300000});fs.closeSync(fd);
 return {code:r.status,signal:r.signal,error:r.error?.message,ms:Date.now()-start,log};
};
for(const file of list)for(const mode of arg('--modes','plain,preload').split(',')){
 const row={file,mode,...run(file,mode,process.cwd(),'branch')};
 if(row.code!==0&&fs.existsSync(path.join(base,file)))row.base=run(file,mode,base,'base');
 rows.push(row);fs.writeFileSync(out+'/'+label+'.json',JSON.stringify(rows,null,2)+'\n');console.log(JSON.stringify({file,mode,code:row.code,base:row.base?.code,ms:row.ms}));
}
console.log('INTEG2_MATRIX '+JSON.stringify({files:list.length,runs:rows.length,pass:rows.filter(r=>r.code===0).length,fail:rows.filter(r=>r.code!==0).length}));
