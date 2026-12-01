import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {serveActivities} from './act_overlay_host.mjs';
const host=await serveActivities({port:16967});
try{
 const code=await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,['tools/diag.mjs','--port','16967','--quality','lite'],{windowsHide:true,env:{...process.env,HPW_QA_EXTRA:'&assetsrc=pages'},stdio:['ignore','pipe','pipe']});let log='';
  for(const stream of [child.stdout,child.stderr])stream.on('data',data=>{log+=data;process.stdout.write(data);});
  child.on('error',reject);child.on('exit',code=>{fs.writeFileSync('C:/Users/Admin/hp-world-work/phaseD/ui3/act-style-b/diag-lite.txt',log);resolve(code);});
 });process.exitCode=code;
}finally{await new Promise(r=>host.close(r));}
