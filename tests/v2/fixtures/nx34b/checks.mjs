import fs from 'node:fs';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../../../',import.meta.url));
const out='/Users/macstudio/hp-world-work/jobs-out/NX34b/nx34b';
const base='60351fe1b63ffe550d243cd8e40ca925f8bc1599';
const selector='/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs';
const mode=process.argv[2];
fs.mkdirSync(out,{recursive:true});
async function run(name,args,seconds){
  const fd=fs.openSync(out+'/'+name+'.log','w'),started=Date.now();
  const child=spawn(process.execPath,args,{cwd:root,detached:true,stdio:['ignore',fd,fd],env:{...process.env,NX34B_EVIDENCE:out}});
  const fixtureCleanup=[];let hygieneDone=false;
  const hygiene=setInterval(()=>{
    if(name!=='selector-final'||hygieneDone)return;
    const log=fs.readFileSync(out+'/'+name+'.log','utf8');
    // macOS has no /proc. Preserve this existing test's failure, then clean
    // only its idle descendants after its final case has already completed.
    if(!log.includes('✖ I1e smoke timeout cleans a real detached grandchild')||
      !log.includes('✔ I1e aggregate uses only explicit I1_PRE_FILES.json'))return;
    hygieneDone=true;
    const query=(cmd,args)=>spawnSync(cmd,args,{encoding:'utf8',timeout:5000}).stdout?.trim()??'';
    const rows=[];const visit=(pid,depth=0)=>{
      if(depth>5)return;
      for(const value of query('pgrep',['-P',String(pid)]).split(/\s+/).filter(Boolean)){
        const id=Number(value),command=query('ps',['-p',value,'-o','command=']);rows.push({pid:id,command});visit(id,depth+1);
      }
    };visit(child.pid);
    for(const row of rows.reverse())if(row.command.includes('setInterval(()=>{},1000)')&&
      (row.command.includes(' -e const {spawn}=require(')||row.command.includes(' -e setInterval(()=>{},1000)'))){
      if(query('ps',['-p',String(row.pid),'-o','command='])!==row.command)continue;
      try{process.kill(row.pid,'SIGTERM');fixtureCleanup.push({...row,signal:'SIGTERM',identityVerified:true});}catch{}
    }
    fs.writeFileSync(out+'/'+name+'-fixture-cleanup.json',JSON.stringify({owner:child.pid,failureRetained:true,actions:fixtureCleanup},null,2));
  },1000);hygiene.unref();
  let timedOut=false;
  const timer=setTimeout(()=>{timedOut=true;try{process.kill(-child.pid,'SIGTERM');}catch{}},seconds*1000);
  const force=setTimeout(()=>{if(timedOut)try{process.kill(-child.pid,'SIGKILL');}catch{}},(seconds+10)*1000);
  const result=await new Promise(resolve=>{child.once('error',error=>resolve({code:1,error:error.message}));child.once('close',(code,signal)=>resolve({code:code??1,signal}));});
  clearTimeout(timer);clearTimeout(force);clearInterval(hygiene);fs.closeSync(fd);
  const text=fs.readFileSync(out+'/'+name+'.log','utf8');
  fs.writeFileSync(out+'/'+name+'.json',JSON.stringify({...result,timedOut,ms:Date.now()-started,command:[process.execPath,...args]},null,2));
  for(const line of text.split('\n'))if(/^TEST_SELECT|^# (tests|pass|fail|duration)|^not ok/.test(line))console.log(line);
  console.log(name+': exit='+result.code+' timedOut='+timedOut);
  return result.code;
}
if(mode==='focused'){
  const code=await run('focused-final',['--import','./tests/net/register.mjs','--test','--test-reporter=tap','--test-concurrency=1','tests/v2/nx34b_vehicle_templates.test.mjs'],300);
  fs.copyFileSync(out+'/focused-final.log',out+'/final.tap');process.exitCode=code;
}else if(mode==='selected'){
  // A full selection is explicitly forbidden for this job. Inspect and save
  // the exact JSON plan before running the required selector command.
  const code=await run('selector-plan-final',[selector,'--base',base,'--json','--no-cache'],300);
  if(code)process.exitCode=code;
  else{
    const raw=fs.readFileSync(out+'/selector-plan-final.log','utf8');
    const plan=JSON.parse(raw.slice(raw.indexOf('{')));
    fs.writeFileSync(out+'/selector-plan-final.json',JSON.stringify(plan,null,2));
    if(plan.full){console.error('NO-GO: selector requested full suite');process.exitCode=2;}
    else process.exitCode=await run('selector-final',[selector,'--base',base,'--run'],1800);
  }
}else if(mode==='brand')process.exitCode=await run('brand',['tools/ci_brand_grep.mjs'],180);
else throw Error('Expected focused, selected or brand');
