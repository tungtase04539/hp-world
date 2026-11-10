import * as HPW from './env.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
export const WORK=`${HPW.HPW_WORK}`,PD=HPW.HPW_SCRIPT_PD;
export const read=p=>fs.readFileSync(p,'utf8');
// Git's bash startup hangs on this host; its sh is the same GNU Bash engine.
// Exercise the real shell source in that engine, with a minimal test-only environment.
export const shellEnv=extra=>({SystemRoot:process.env.SystemRoot,WINDIR:process.env.WINDIR,PATH:process.env.PATH, NODE_OPTIONS:process.env.NODE_OPTIONS, HPW_LOCAL_MAC:'0', HPW_ENV_SH:`${PD}/env.sh`,TEMP:process.env.TEMP,TMP:process.env.TMP,...extra});
export function temp(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ops2-'));
  t.after(()=>{if(path.dirname(dir)!==os.tmpdir()||!path.basename(dir).startsWith('ops2-'))throw Error('Unsafe cleanup');fs.rmSync(dir,{recursive:true,force:true});});return dir;
}
export function put(file,body='') {fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,body);}
const baselinePath=file=>path.join(process.env.OPS2_BASE_DIR||`${WORK}/jobs-out/OPS2/base`,file.replace('.next.','.'));
export const baselineIssue=file=>fs.existsSync(baselinePath(file))?false:`base/env: thiếu snapshot OPS2 ${file.replace('.next.','.')} (cấp OPS2_BASE_DIR)`;
export const shellIssue=()=>fs.existsSync(HPW.HPW_BASH)?false:'base/env: thiếu Bash của bộ fixture Mac (HPW_BASH)';
export function source(file,baseline=false) { if(baseline)return read(baselinePath(file)); const p=path.resolve(PD,'..',file); return read(fs.existsSync(p)?p:p.replace('.next.','.')); }
export function hostFixture(t,{enabled=false,jobs=[],running=[],backfill=false,aged=false,avail=12000,cxOff=false,baseline=false,slots=0}={}) {
  const root=temp(t).replaceAll('\\','/'),pd=`${root}/work/phaseD`,q=`${pd}/jobs/queue`;
  fs.mkdirSync(q,{recursive:true});put(`${pd}/final_gate.log`,'DEPS_OK READY 00:00\n');if(enabled)put(`${pd}/mac.enabled`);
  put(`${root}/quota/lanes.json`,JSON.stringify({cx_off:cxOff}));
  for(const [i,j] of [...running,...jobs].entries()) {
    const ext=i<running.length?'running':'job',name=j.name||`${String(i).padStart(2,'0')}-${j.ID}`,text=`ID=${j.ID}\nBASE=noibo\nTIMEOUT=1\nNEED_MB=${j.NEED_MB||3000}\nGPU=${j.GPU||0}\n${j.CODEX?`CODEX=${j.CODEX}\n`:''}${j.REQUIRES?`REQUIRES='${j.REQUIRES}'\n`:''}AFTER='${j.AFTER||''}'\n`;
    put(`${q}/${name}.${ext}`,text);put(`${pd}/jobs/${j.ID}.md`,'Fake task');if(ext==='running'&&j.rc!==undefined)put(`${q}/${name}.rc`,String(j.rc));
  }
  put(`${pd}/ops2_lane.mjs`,read(`${PD}/ops2_lane.mjs`)); put(`${pd}/env.mjs`,read(`${PD}/env.mjs`));
  if(slots)put(`${pd}/lanes_capacity.json`,JSON.stringify({...JSON.parse(read(`${PD}/lanes_capacity.json`)),host:{...JSON.parse(read(`${PD}/lanes_capacity.json`)).host,slots}}));
  let s=source('phaseD/jobs/hostq.next.sh',baseline);
  s=s.replaceAll(`${HPW.HPW_WORK}`,`${root}/work`).replaceAll(`${HPW.HPW_REPO}`,`${root}/repo`).replaceAll(`${HPW.HPW_CODEX_CX}`,`${root}/quota`);
  s=s.replace(/^avail\(\).*$/m,`avail(){ echo ${avail}; }`).replace(/^      unrev=.*$/m,'      unrev=0');
  const a=s.indexOf('      (\n'),b=s.indexOf('\n      ) &',a);if(a<0||b<0)throw Error('Harness dispatch anchor missing');
  s=s.slice(0,a)+`      echo "DISPATCH $ID CODEX=\${CODEX:-} GPU=$GPU REQUIRES=\${REQUIRES:-}" >> "$L"`+s.slice(b+'\n      ) &'.length);
  if(aged)s=s.replace('ramSince[$j]=$now','ramSince[$j]=$((now-1000))');
  s=s.replace('  sleep 60\ndone','  exit 0\ndone');
  const script=`${root}/fixture.sh`;put(script,s);
  execFileSync(`${HPW.HPW_BASH}`,['--noprofile','--norc',script],{encoding:'utf8',timeout:Number(process.env.OPS2_TEST_TIMEOUT_MS||60000),windowsHide:true,env:shellEnv({HPW_WORK:`${root}/work`,HPW_PD:pd,HPW_REPO:`${root}/repo`,HPW_CODEX_CX:`${root}/quota`,HOST_BACKFILL:backfill?'1':'0',...(slots?{}:{MAX_JOBS:'4'}),GAP_S:'1'})});
  return {q,files:fs.readdirSync(q).sort(),log:read(`${pd}/final_gate.log`).replace(/\b\d\d:\d\d\b/g,'TIME')};
}
export function legacyHostLoad(files,readJob) {
  const s=source('phaseD/box/overflow.next.mjs',true),line=s.split('\n').find(l=>l.includes('const hq = fs.readdirSync(HQ), hrun'));
  return new Function('fs','rd','HQ',`${line}\nreturn hrun;`)({readdirSync:()=>files},p=>readJob(path.basename(p)),'/fake');
}
export async function specFixture(t,{bytes=12289,host=false,baseline=false,body}={}) {
  const root=temp(t).replaceAll('\\','/'),pd=`${root}/phaseD`;
  for(const d of ['jobs/phaseE','box/queue-vps','box/queue-vps2','box/queue2','jobs/queue'])fs.mkdirSync(`${pd}/${d}`,{recursive:true});
  put(`${pd}/final_gate.log`,'HOSTQ_DONE SPECCHK_AB rc=0 STATUS: GO 00:00\n');put(`${pd}/deps.json`,'{}');
  const task=`${pd}/jobs/AB.md`;put(task,body||'x'.repeat(bytes));
  const draft=host?`ID=AB\nBASE=noibo\nTIMEOUT=1\nNEED_MB=3000\nAFTER='^DEPS_OK AB '\n`:`WAIT_LOG='^DEPS_OK AB '\nARGS=(--tag AB --task-file ${task} --model gpt-6.1-sol --memory 5g)\n`;
  put(`${pd}/jobs/phaseE/AB.job.draft`,'# DRAFT ONLY; do not enqueue here. Dependency proposal: AB: []\n'+draft);
  let s=source('phaseD/specq.next.mjs',baseline).replaceAll(HPW.HPW_PD,pd);
  s=s.replace(/^import \* as HPW.*$/m, `const HPW=${JSON.stringify({...HPW,HPW_PD:pd,HPW_WORK:root,HPW_ONCE:true,HPW_DRY_RUN:false})};`);
  s=s.replace("import { execFileSync } from 'node:child_process';",`import {execFileSync as execNative} from 'node:child_process'; const execFileSync=(cmd,args,opts)=>execNative(cmd==='bash'?'${HPW.HPW_BASH}':cmd,args,{...opts,timeout:30000,env:${JSON.stringify(shellEnv())}});`);
  s=s.replace("from './spec_size.mjs'",`from '${pathToFileURL(`${PD}/spec_size.mjs`).href}'`);
  // Import as a data module; its daemon entry guard cannot match this test runner.
  const mod=await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));mod.tick();
  return {pd,queue:fs.readdirSync(`${pd}/${host?'jobs/queue':'box/queue-vps2'}`),log:read(`${pd}/final_gate.log`),deps:read(`${pd}/deps.json`)};
}
export const git=(repo,args)=>execFileSync('git',['-C',repo,'-c','core.hooksPath=/dev/null','-c','user.name=OPS2 Test','-c','user.email=ops2-test@localhost',...args],{encoding:'utf8',windowsHide:true,timeout:20000,stdio:['ignore','pipe','pipe']}).trim();
