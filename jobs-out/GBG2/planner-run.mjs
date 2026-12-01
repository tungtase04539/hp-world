import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const out=path.resolve('jobs-out/GBG2'),commands=[];
for(const mode of ['uncapped','vsync'])for(const profile of ['T3','T1']){
 const dir=path.join(out,'planner-'+profile.toLowerCase()+'-'+mode);fs.mkdirSync(dir);
 const startedAt=new Date().toISOString(),log=path.join(dir,'command.log');
 const args=['jobs-out/GBG2/bounded.mjs','900000',log,process.execPath,'--import',
  pathToFileURL(path.join(out,'planner-preload.mjs')).href,'jobs-out/GBG2/planner-gpu.mjs',profile,mode];
 const r=spawnSync(process.execPath,args,{timeout:930000,env:{...process.env,GBG2_DIAG_OUT:dir},stdio:'inherit',windowsHide:true});
 commands.push({profile,mode,args,status:r.status,error:r.error?.message,startedAt,finishedAt:new Date().toISOString()});
 fs.writeFileSync(path.join(out,'planner-commands.json'),JSON.stringify(commands,null,2)+'\n');
}
if(commands.some(r=>r.status!==0||r.error))process.exitCode=1;
