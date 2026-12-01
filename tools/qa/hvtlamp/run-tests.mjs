import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const out='/Users/macstudio/hp-world-work/jobs-out/HVTLAMP1R';
const files=fs.readFileSync(path.join(out,'direct-tests.txt'),'utf8').trim().split('\n');
const results=[];
for(const file of files)for(const mode of ['plain','preloaded']){
 const args=[...(mode==='preloaded'?['--import','./tests/net/register.mjs']:[]),'--test',file];
 const result=spawnSync(process.execPath,args,{cwd:process.cwd(),encoding:'utf8',timeout:240000,maxBuffer:16<<20,env:{...process.env,TMPDIR:'/Users/macstudio/hp-world-work/tmp/HVTLAMP1R'}});
 const log=file.replaceAll('/','_')+'.'+mode+'.log';fs.writeFileSync(path.join(out,log),result.stdout+result.stderr);
 const row={file,mode,status:result.status,error:result.error?.message,log};results.push(row);
 fs.writeFileSync(path.join(out,'direct-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(row));
}
