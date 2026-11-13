// Run under tools/qa/gpulock.mjs run --; all browsers are serial descendants.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {serveRoot} from './server.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url)),out=path.resolve(process.env.OUT||'jobs-out/TRSIG');
async function run(name,seconds,args){
  const log=fs.openSync(path.join(out,name+'.log'),'w');
  const code=await new Promise((resolve,reject)=>{
    const p=spawn(process.execPath,[path.join(out,'deadline.mjs'),String(seconds),process.execPath,...args],{cwd:root,env:process.env,stdio:['ignore',log,log]});
    p.on('error',reject);p.on('exit',resolve);
  });fs.closeSync(log);console.log(`TRSIG_GPU ${name} exit=${code}`);return code;
}
const results={};
results.shots=await run('shots',600,['tools/qa/trsig/shots.mjs','--version','final']);
results.baseAudit=await run('base-audit',300,['tools/qa/trsig/shots.mjs','--root',path.join(out,'basewt'),'--version','base','--audit-only']);
if(fs.existsSync(path.join(out,'final-shots.json'))){const j=JSON.parse(fs.readFileSync(path.join(out,'final-shots.json')));if(j.records.length===56)results.contact=await run('contact',180,['tools/qa/trsig/contact.mjs',out]);}
const server=await serveRoot(root,out);
try{
  for(const quality of ['full','lite'])results['diag-'+quality]=await run('diag-'+quality,300,['tools/diag.mjs','--quality',quality,'--port',String(server.port)]);
}finally{await server.close();}
fs.writeFileSync(path.join(out,'gpu_gates.json'),JSON.stringify(results,null,2)+'\n');
if(Object.values(results).some(c=>c!==0))process.exitCode=1;
