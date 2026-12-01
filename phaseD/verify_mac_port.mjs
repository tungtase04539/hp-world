// Run six one-pass observers against a fresh state COPY, with dispatch blocked.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import * as E from './env.mjs';
const get=name=>{const i=process.argv.indexOf('--'+name);if(i<0)throw new Error(`Missing --${name}`);return path.resolve(process.argv[i+1]);};
const source=get('source'),out=get('out');
fs.mkdirSync(out,{recursive:false});
const work=path.join(out,'work'),pd=path.join(work,'phaseD');
for(const d of ['jobs/phaseE','jobs/queue','box/queue','box/queue2','box/queue-vps','box/queue-vps2','events'])fs.mkdirSync(path.join(pd,d),{recursive:true});
fs.mkdirSync(path.join(work,'advreview/state'),{recursive:true});fs.mkdirSync(path.join(work,'tmp'),{recursive:true});
const copied=[];
for(const file of ['deps.json','selfcheck.state.json','gpusmoke.state.json','lanes_capacity.json']){
  const from=path.join(source,'phaseD',file);if(!fs.existsSync(from))continue;
  fs.copyFileSync(from,path.join(pd,file));copied.push(file);
}
// Preserve the source state, then add explicitly named fixtures to exercise gates.
const rulesFile=path.join(pd,'deps.json');
const rules=fs.existsSync(rulesFile)?JSON.parse(fs.readFileSync(rulesFile,'utf8')):{};
rules.MIG1_NEXT=['MIG1_PARENT'];fs.writeFileSync(rulesFile,JSON.stringify(rules));
fs.writeFileSync(path.join(pd,'jobs/MIG1_NEXT.md'),'Fixture dependency gate.\n');
fs.writeFileSync(path.join(pd,'jobs/MIG1_DRY.md'),'Fixture local host job.\n');
fs.writeFileSync(path.join(pd,'jobs/queue/001-MIG1_DRY.job'),"ID=MIG1_DRY\nBASE=noibo\nTIMEOUT=1\nNEED_MB=1\nGPU=0\nCODEX=mac\nAFTER=''\n");
fs.writeFileSync(path.join(pd,'final_gate.log'),'NOIBO_MERGED MIG1_PARENT 1234abcd 00:00\n');
// A full VPS fixture exercises overflow's take() branch, without contacting it.
const cap={version:1,vps1:{slots:1,budgetMB:1000},vps2:{slots:1,budgetMB:1000},laptop:{slots:2},host:{slots:4,overflowSlots:3},mac:{slots:1}};
fs.writeFileSync(path.join(pd,'lanes_capacity.json'),JSON.stringify(cap));
for(const lane of ['queue-vps','queue-vps2']){
  fs.writeFileSync(path.join(pd,`box/${lane}/000-BUSY.running`),'NEED_MB=1000\n');
  fs.writeFileSync(path.join(pd,`box/${lane}/001-READY.sent`),"NEED_MB=1000\nWAIT_LOG=''\nARGS=(--tag READY)\n");
}
const env={...process.env,HPW_WORK:work,HPW_PD:pd,HPW_REPO:E.HPW_REPO,HPW_LOCAL_MAC:'1',HPW_DRY_RUN:'1',HPW_ONCE:'1',
  HPW_CODEX_HOME:path.join(work,'accounts/mac'),HPW_CODEX_X20:path.join(work,'accounts/x20'),HPW_CODEX_CX:path.join(work,'accounts/cx'),
  HPW_MAC_LOCK_ROOT:path.join(work,'.locks'),HPW_TMP:path.join(work,'tmp'),TMPDIR:path.join(work,'tmp'),
  NODE_OPTIONS:`${process.env.NODE_OPTIONS||''} --import=${pathToFileURL(path.join(E.HPW_SCRIPT_PD,'verify_guard.mjs')).href}`};
const results=[];
for(const file of ['depsd.mjs','stallwatch.mjs','selfcheck.mjs','specq.mjs','box/overflow.mjs','jobs/hostq.sh']){
  const shell=file.endsWith('.sh'),name=path.basename(file),args=shell?[path.join(E.HPW_SCRIPT_PD,file),'--dry','--once']:[path.join(E.HPW_SCRIPT_PD,file),'--dry','--once'];
  let output='',code=0;
  try{output=execFileSync(shell?E.HPW_BASH:process.execPath,args,{env,cwd:work,encoding:'utf8',timeout:120000,maxBuffer:16<<20});}
  catch(e){code=e.status??1;output=String(e.stdout||'')+String(e.stderr||'');}
  fs.writeFileSync(path.join(out,name+'.log'),output);results.push({file,code,blocked:/VERIFY_BLOCKED/.test(output)});
}
const log=fs.readFileSync(path.join(pd,'final_gate.log'),'utf8');
const result={copied,fixtures:true,results,depsReady:/^DEPS_OK MIG1_NEXT /m.test(log),hostDry:/^HOSTQ_DRY MIG1_DRY CODEX=mac/m.test(log),
  jobPreserved:fs.existsSync(path.join(pd,'jobs/queue/001-MIG1_DRY.job')),runningClaimed:fs.existsSync(path.join(pd,'jobs/queue/001-MIG1_DRY.running'))};
fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
if(!result.depsReady||!result.hostDry||!result.jobPreserved||result.runningClaimed||results.some(r=>r.blocked||r.code&&r.file!=='selfcheck.mjs'))process.exitCode=1;
