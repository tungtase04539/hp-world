import fs from 'node:fs';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
const [duration,log,cmd,...args]=process.argv.slice(2),ms=Number(duration);
if(!(ms>0)||!cmd)throw Error('duration log command required');
fs.mkdirSync(path.dirname(log),{recursive:true});
const fd=fs.openSync(log,'wx'),startedAt=new Date().toISOString();
const child=spawn(cmd,args,{stdio:['ignore',fd,fd],env:process.env,windowsHide:true});
let timedOut=false;
const timer=setTimeout(()=>{timedOut=true;spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{timeout:15000,stdio:'ignore',windowsHide:true});},ms);
child.on('error',error=>fs.writeSync(fd,String(error)));
child.on('close',(code,signal)=>{
 clearTimeout(timer);fs.closeSync(fd);
 const result={cmd,args,startedAt,finishedAt:new Date().toISOString(),timeoutMs:ms,timedOut,code,signal};
 fs.writeFileSync(log+'.command.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
 process.exitCode=timedOut?124:code??1;
});
