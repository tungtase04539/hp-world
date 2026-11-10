import * as HPW from '../phaseD/env.mjs';
// Offline Windows verification; never contacts a Mac or an AI account.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run, checked } from './process.mjs';
import { atomicJSON } from './protocol.mjs';

const kit=path.dirname(fileURLToPath(import.meta.url)),out=path.join(kit,'evidence');fs.mkdirSync(out,{recursive:true});
const get=(key,fallback)=>{const i=process.argv.indexOf('--'+key);return i<0?fallback:process.argv[i+1];};
const cwd=path.resolve(get('repo',`${HPW.HPW_WORK}/phaseD/jobs/wt/MACKIT`));
const base=await checked('git',['-C',cwd,'rev-parse',get('base','HEAD')],{timeoutMs:15000});
const selector=`${HPW.HPW_WORK}/box-attach/primer/test_select.mjs`;
const results={base,repo:cwd,at:new Date().toISOString()};
async function record(name,command,args,options){
  const r=await run(command,args,options);fs.writeFileSync(path.join(out,name+'.log'),Buffer.concat([r.stdout,r.stderr]));
  return {...r,text:Buffer.concat([r.stdout,r.stderr]).toString()};
}
for(const name of fs.readdirSync(kit).filter(n=>n.endsWith('.mjs'))){
  const r=await run(process.execPath,['--check',path.join(kit,name)],{timeoutMs:15000});if(r.code)throw new Error(`Syntax: ${name}: ${r.stderr}`);
}
const bash=process.platform==='win32'?`${HPW.HPW_BASH}`:'/bin/bash';
for(const name of ['setup_mac.sh','macq.sh'])await checked(bash,['--noprofile','--norc','-n',path.join(kit,name)],{timeoutMs:45000});
// Preflight must never allow selector fallback to the full suite.
const plan=await record('selector-plan',process.execPath,[selector,'--base',base,'--json','--no-cache'],{cwd,timeoutMs:180000,maxBytes:8*1024**2});
if(plan.code!==0)throw new Error('Selector preflight failed');
const parsed=JSON.parse(plan.stdout.toString());
if(parsed.full)throw new Error('Selector requests full suite; host rules forbid it for this job');
if(parsed.changed.length)throw new Error('This kit lives outside the repo. Pin the original noibo SHA; do not select unrelated concurrent merges');
const selected=await record('test-select',process.execPath,[selector,'--base',base,'--run','--no-cache'],{cwd,timeoutMs:180000,maxBytes:8*1024**2});
results.TEST_SELECT=selected.text.split(/\r?\n/).filter(s=>s.startsWith('TEST_SELECT'));
if(selected.code!==0||selected.timedOut)throw new Error('Affected tests failed');
const own=await record('offline-tests',process.execPath,['--test','--test-concurrency=1','--test-timeout=60000',path.join(kit,'tests','mackit.test.mjs')],{cwd:kit,timeoutMs:240000,maxBytes:8*1024**2});
if(own.code!==0||own.timedOut)throw new Error('Mac kit regression tests failed');
results.offline=own.text.split(/\r?\n/).filter(s=>/tests \d+|pass \d+|fail \d+|skipped \d+/.test(s));
const baseFiles=await checked('git',['-C',cwd,'ls-tree','--name-only',base,'--','mac-kit/macq.mjs'],{timeoutMs:15000});
if(baseFiles)throw new Error('Base already has the kit: choose the pre-kit base for the regression');
const projection=path.join(out,'base-projection');fs.mkdirSync(projection,{recursive:true});
const negative=await record('fails-on-base',process.execPath,['--test','--test-timeout=30000',path.join(kit,'tests','mackit.test.mjs')],
  {cwd:kit,env:{...process.env,MAC_KIT_UNDER_TEST:projection},timeoutMs:45000,maxBytes:2*1024**2});
if(negative.code===0||!negative.text.includes('BASE REGRESSION'))throw new Error('New regression did not fail on the base');
results.failsOnBase={exit:negative.code,reason:'Base has no mac-kit/macq.mjs; the same regression fails before implementation imports'};
results.ok=true;atomicJSON(path.join(out,'checks.json'),results);console.log(JSON.stringify(results,null,2));
