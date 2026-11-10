import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const out=path.resolve('jobs-out/GBG2'),p=JSON.parse(fs.readFileSync(path.join(out,'provenance.json'))),commands=[];
assert.ok(process.env.HPWORLD_GPU_LOCK_DGPU,'gpulock CLI required');
process.env.HPW_GPU_SLOTS='1';process.env.PW_PATH=pathToFileURL(p.pw).href;
const run=(name,args)=>{
 const fd=fs.openSync(path.join(out,name+'.log'),'wx'),startedAt=new Date().toISOString();let r;
 try{r=spawnSync(process.execPath,args,{timeout:1200000,env:process.env,stdio:['ignore',fd,fd],windowsHide:true});}finally{fs.closeSync(fd);}
 commands.push({name,args,status:r.status,error:r.error?.message,startedAt,finishedAt:new Date().toISOString(),timeoutMs:1200000});
 fs.writeFileSync(path.join(out,'night-commands.json'),JSON.stringify(commands,null,2)+'\n');console.log(JSON.stringify(commands.at(-1)));
};
for(const kits of [false,true]){
 const name='night-t1-'+(kits?'on':'off');
 run(name,['tools/qa/gfx/xb2ch_probe.mjs','--gpu','--asset-root',p.assets,'--tier','1','--atomic-camera','--settled',
  '--frames','8','--scenes','C2','--conditions','night','--out',path.join(out,name),...(kits?['--kits']:[])]);
}
run('night-t1-compare',['tools/qa/gfx/xb2ch_compare.mjs','night',path.join(out,'night-t1-off'),path.join(out,'night-t1-on'),path.join(out,'night-t1.json')]);
if(commands.some(r=>r.status!==0||r.error))process.exitCode=1;
