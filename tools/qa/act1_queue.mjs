// A serial, owned GPU batch. The outer gpulock remains the only lock owner;
// each browser acquires and releases its normal child lock through openGame.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {OUT,save} from './act1_common.mjs';
assert.equal(process.env.HPW_GPU,'dgpu');assert.equal(process.env.HPW_GPU_SLOTS,'1');
const queueFile=path.join(OUT,'gpu-queue.json'),history=path.join(OUT,'evidence/gpu-queue-results.json');
const results=fs.existsSync(history)?JSON.parse(fs.readFileSync(history,'utf8')):[],done=new Set(results.map(r=>r.id));let idle=Date.now();
while(Date.now()-idle<15*60*1000){
  const queue=fs.existsSync(queueFile)?JSON.parse(fs.readFileSync(queueFile,'utf8')):{jobs:[]};
  if(queue.stop)break;
  const job=queue.jobs.find(j=>!done.has(j.id)&&(!j.ready||fs.existsSync(path.join(OUT,j.ready))));
  if(!job){await new Promise(resolve=>setTimeout(resolve,1000));continue;}
  assert.match(job.args[0],/^(tools\/(qa\/act1_[a-z_]+|diag)|tests\/j13cF_game)\.mjs$/);
  const log=path.join(OUT,'evidence/logs',job.id+'.log'),fd=fs.openSync(log,'w'),start=new Date().toISOString();
  console.log(start+' '+job.id);
  const child=spawn(process.execPath,job.args,{stdio:['ignore',fd,fd],env:process.env});
  const code=await new Promise(resolve=>{child.on('exit',resolve);child.on('error',()=>resolve(1));});fs.closeSync(fd);
  results.push({id:job.id,args:job.args,start,stop:new Date().toISOString(),pid:child.pid,code,log});done.add(job.id);idle=Date.now();
  save(path.join(OUT,'evidence/gpu-queue-results.json'),results);console.log(job.id+' exit='+code);
}
