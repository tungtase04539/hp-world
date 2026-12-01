import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const root=process.cwd(),out=path.resolve('jobs-out/GBG1'),base='C:/Users/Admin/hp-world-work/phaseD/jobs/GBG1-base',commands=[];
const run=(args,log,cwd=root)=>{
 const fd=fs.openSync(path.join(out,log),'w'),startedAt=new Date().toISOString();let code=0;
 try{execFileSync(process.execPath,args,{cwd,timeout:1200000,stdio:['ignore',fd,fd],env:process.env});}catch(e){code=e.status??1;}finally{fs.closeSync(fd);}
 const result={args,log,cwd,code,startedAt,finishedAt:new Date().toISOString(),timeoutMs:1200000};commands.push(result);fs.writeFileSync(path.join(out,log+'.command.json'),JSON.stringify(result,null,2)+'\n');fs.writeFileSync(path.join(out,'test-commands.json'),JSON.stringify(commands,null,2)+'\n');console.log(log+' '+code);return code;
};
const codes=['browser','server'].map(group=>run(['jobs-out/GBG1/inherited-tests.mjs',group],'inherited-'+group+'-run.log'));
const rel='tests/gfx_gbg1_gpu.test.mjs',target=path.join(base,rel);fs.copyFileSync(rel,target);
const red=run(['--import','./tests/net/register.mjs','--test',rel],'new-test-on-base-final.log',base);fs.unlinkSync(target);
const green=run(['--import','./tests/net/register.mjs','--test',rel],'new-test-green-final.log');
if(codes.some(c=>c!==0)||red!==1||green!==0)process.exitCode=1;
