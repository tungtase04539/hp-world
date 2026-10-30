// One gpulock reservation, sequential browsers, only this branch's assigned ports.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
const out=process.env.LEAN_OUT||'C:/Users/Admin/hp-world-work/lean-hud-out';
fs.mkdirSync(out,{recursive:true});
const selected=process.argv.slice(2);
// Rechecking a touch matrix also rechecks held-stick action input on that revision.
if((selected.includes('touch-matrix')||selected.includes('tablet-matrix'))&&!selected.includes('fixinput'))selected.push('fixinput');
const checks=[
  {name:'touch-matrix',args:['tools/qa/lean_hud.mjs']},
  {name:'tablet-matrix',args:['tools/qa/lean_hud.mjs','--tablet-only'],env:{LEAN_OUT:path.join(out,'tablet-matrix'),LEAN_PORT:'17840'}},
  {name:'pc-hpc',args:['tools/qa/ui3_hpc.mjs',path.join(out,'pc-hpc'),'--smoke'],env:{LEAN_PC_PRESHIP:'1',HPC_PORT:'17849'}},
  {name:'compare',args:['tools/qa/lean_hud_compare.mjs']},
  {name:'fixinput',args:['--no-wasm-tier-up','--no-wasm-async-compilation','--wasm-num-compilation-tasks=1','--no-wasm-lazy-compilation','--no-wasm-code-gc','tools/qa/preship_fixinput.mjs',path.join(out,'fixinput')],env:{FIXINPUT_PORT:'17844',HPW_TOUCH_OUT:path.join(out,'fixinput')}},
  {name:'pc-preship',args:['tools/qa/ui3_hud_pc_r1.mjs',path.join(out,'pc-preship')],env:{LEAN_PC_PRESHIP:'1',Q_HUD_PORT:'17848'}}
].filter(c=>!selected.length||selected.includes(c.name));
const results=[];
for(const check of checks){
  console.log('LEAN-HUD check:',check.name);
  const file=fs.openSync(path.join(out,check.name+'.log'),'w');
  const code=await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,check.args,{env:{...process.env,...check.env},stdio:['ignore',file,file],windowsHide:true});
    child.on('error',reject);child.on('exit',resolve);
  });
  fs.closeSync(file);results.push({name:check.name,code});
  fs.writeFileSync(path.join(out,selected.length?'suite-'+selected.join('-')+'.json':'suite.json'),JSON.stringify(results,null,2));
  console.log(check.name,code===0?'PASS':'FAIL (see '+check.name+'.log)');
}
if(results.some(r=>r.code!==0))process.exitCode=1;
