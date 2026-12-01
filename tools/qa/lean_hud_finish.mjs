// Finish the numeric-badge check and actual-game-frame A/B under one GPU lock.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
const out=process.env.LEAN_OUT||'C:/Users/Admin/hp-world-work/lean-hud-out';
for(const check of [
  {name:'badge-text',args:['tools/qa/lean_hud.mjs','--390-only'],env:{LEAN_OUT:path.join(out,'badge-check')}},
  {name:'perf-game-frames',args:['tools/qa/lean_hud_compare.mjs','--perf-only']}
]){
  const log=fs.openSync(path.join(out,check.name+'.log'),'w');
  const code=await new Promise((resolve,reject)=>{const p=spawn(process.execPath,check.args,{env:{...process.env,...check.env},stdio:['ignore',log,log],windowsHide:true});p.on('error',reject);p.on('exit',resolve);});
  fs.closeSync(log);console.log(check.name,code===0?'PASS':'FAIL');if(code!==0){process.exitCode=1;break;}
}
