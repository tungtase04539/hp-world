import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const out=path.resolve('jobs-out/GBG2'),commands=[];
// The lock serializes this CPU benchmark with our hardware captures; it does
// not turn an offline planning diagnostic into a GPU timing measurement.
for(const [name,args,ms] of [
 ['planner-injected',['jobs-out/GBG2/planner-offline.mjs'],120000],
 ['planner-timing',['tools/gfx/street_timing.mjs',path.join(out,'planner-timing.json')],1200000],
 ['gbg1-clock-tests',['--test','tests/gfx_gbg1_gpu.test.mjs'],120000],
]){
 const log=path.join(out,name+'.log'),fd=fs.openSync(log,'wx'),startedAt=new Date().toISOString();let r;
 try{r=spawnSync(process.execPath,args,{timeout:ms,env:process.env,stdio:['ignore',fd,fd],windowsHide:true});}finally{fs.closeSync(fd);}
 const row={name,args,status:r.status,signal:r.signal,error:r.error?.message,timeoutMs:ms,startedAt,finishedAt:new Date().toISOString()};
 commands.push(row);fs.writeFileSync(path.join(out,'cpu-commands.json'),JSON.stringify(commands,null,2)+'\n');console.log(JSON.stringify(row));
}
if(commands.some(r=>r.status!==0||r.error))process.exitCode=1;
