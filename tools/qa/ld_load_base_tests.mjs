// Repeat the identical net command on the fixed BASE in this job's own worktree.
// Only the three authorized runtime files are temporarily restored; always put
// the reviewed bytes back, even if the test process fails.
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
const base='4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481';
const files=['js/assets.js','js/boot.js','js/ui/firstload.js'];
const original=new Map(files.map(p=>[p,fs.readFileSync(p)]));
const out='C:/Users/Admin/hp-world-work/phaseD/ld/evidence-load';
for(const [p,buf] of original)fs.writeFileSync(out+'/'+p.replaceAll('/','_')+'.after',buf);
let child;
function restore(){for(const [p,buf] of original)fs.writeFileSync(p,buf);}
process.on('exit',restore);
for(const sig of ['SIGTERM','SIGINT'])process.on(sig,()=>{child?.kill();restore();process.exit(130);});
try{
  for(const p of files)fs.writeFileSync(p,execFileSync('git',['show',base+':'+p]));
  const log=fs.openSync(out+'/base-net-controlled.log','w');
  const code=await new Promise((resolve,reject)=>{child=spawn(process.execPath,['--import','./tests/net/register.mjs','--test','--test-concurrency=1','tests/net/*.test.mjs'],{stdio:['ignore',log,log]});child.on('error',reject);child.on('exit',resolve);});
  fs.closeSync(log);console.log('BASE net exit',code);process.exitCode=code??1;
}finally{restore();}
