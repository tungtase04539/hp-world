import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {cli,OUT,save} from './act1_common.mjs';
const revision=cli.get('revision','final'),port=revision==='base'?'18281':'18280',jobs=[];
const add=(name,...args)=>jobs.push({name,args});
add('kite','tools/qa/act1_kite_launch.mjs','--port',port,'--revision',revision);
add('kite-images','tools/qa/act1_kite_launch.mjs','--port',port,'--revision',revision,'--runs','1','--images');
for(const profile of ['portrait','landscape','pc'])add('chess-'+profile,'tests/j13cF_game.mjs','--gpu',...(revision==='base'?['--base','b5304f07']:[]),'--profile',profile,'--out',path.join(OUT,'raw/chess',revision));
add('cost','tools/qa/act1_cost.mjs','--port',port,'--revision',revision);
if(revision==='base')add('references','tools/qa/act1_references.mjs');
else add('coach','tools/qa/act1_coach.mjs','--port',port,'--revision',revision);
const results=[];
for(const job of jobs){
  const log=path.join(OUT,'evidence/logs',revision+'-'+job.name+'.log'),fd=fs.openSync(log,'w');
  const start=new Date().toISOString();console.log(start+' '+revision+' '+job.name);
  const child=spawn(process.execPath,job.args,{stdio:['ignore',fd,fd],env:process.env});
  const code=await new Promise(resolve=>{child.on('exit',resolve);child.on('error',error=>{console.error(error);resolve(1);});});fs.closeSync(fd);
  results.push({name:job.name,start,stop:new Date().toISOString(),pid:child.pid,code,log});
  save(path.join(OUT,'evidence',revision+'-batch.json'),results);console.log(job.name+' exit='+code);
  if(code)process.exitCode=1;
}
