import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {OUT,save} from './act1_common.mjs';
const commands=[
  ['act1-green',['tests/act1_*.test.mjs']],
  ['regressions-green',['tests/j12b*.test.mjs','tests/j13*.test.mjs','tests/j11_phone_fit.test.mjs','tests/lean_hud*.test.mjs','tests/act_compact.test.mjs']],
  ['final-full',['tests/*.test.mjs']],
];
const rows=[];
for(const [name,files]of commands){
  const log=path.join(OUT,'evidence/logs',name+'.log'),fd=fs.openSync(log,'w'),env={...process.env};delete env.NODE_OPTIONS;
  if(name==='final-full')env.NODE_OPTIONS='--import='+pathToFileURL(path.join(OUT,'test-host-preload.mjs')).href;
  const args=['--import','./tests/net/register.mjs','--test','--test-concurrency=1',...files],start=new Date().toISOString();
  console.log(start+' '+name);
  const child=spawn(process.execPath,args,{env,stdio:['ignore',fd,fd]});
  const code=await new Promise(resolve=>{child.on('exit',resolve);child.on('error',()=>resolve(1));});fs.closeSync(fd);
  rows.push({name,args,start,end:new Date().toISOString(),pid:child.pid,code,log});save(path.join(OUT,'evidence/test-commands.json'),rows);
  if(code&&name!=='final-full')process.exitCode=1;
}
const child=spawn(process.execPath,['tools/qa/act1_comparetests.mjs'],{stdio:'inherit'});
const code=await new Promise(resolve=>child.on('exit',resolve));if(code)process.exitCode=code;
