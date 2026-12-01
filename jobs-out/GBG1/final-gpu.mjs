import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const out=path.resolve('jobs-out/GBG1'),results=[];
for(const [mode,file]of [['street','street-final-gpu.log'],['night','night-run.log'],['identity','identity-run.log']]){
 const startedAt=new Date().toISOString(),fd=fs.openSync(path.join(out,file),'w');let code=0;
 try{execFileSync(process.execPath,['jobs-out/GBG1/driver.mjs',mode],{timeout:7200000,env:process.env,stdio:['ignore',fd,fd]});}
 catch(e){code=e.status??1;}
 finally{fs.closeSync(fd);}
 const row={mode,code,startedAt,finishedAt:new Date().toISOString(),timeoutMs:7200000,underGpuLock:!!process.env.HPWORLD_GPU_LOCK_DGPU};
 results.push(row);fs.writeFileSync(path.join(out,file+'.command.json'),JSON.stringify(row,null,2)+'\n');fs.writeFileSync(path.join(out,'final-gpu-phases.json'),JSON.stringify(results,null,2)+'\n');console.log(JSON.stringify(row));
}
if(results.some(r=>r.code!==0))process.exitCode=1;
