import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const root=process.cwd(),out=path.resolve('jobs-out/GBG1'),base='C:/Users/Admin/hp-world-work/phaseD/jobs/GBG1-base';
assert.ok(process.env.HPWORLD_GPU_LOCK||process.env.HPWORLD_GPU_LOCK_DGPU,'gpulock required');
const original=JSON.parse(fs.readFileSync(path.join(out,'selected-baseline.json')));
const correctedNames=[
 'I1e only writes a fresh explicit evidence directory, preserving existing paths',
 'I1e smoke reports absent internal build before launching Chromium',
 'I1e smoke refuses tampered artifact and pending host provenance without browser effects',
 'I1e aggregate null inputs fail closed and smoke writes a result without Chromium',
];
const tmpRoot=path.resolve('C:/Users/Admin/hp-world-work/phaseD/jobs/GBG1-paired-i1e-temp');
assert.ok(!tmpRoot.startsWith(path.resolve(root)+path.sep)&&!tmpRoot.startsWith(path.resolve(base)+path.sep));
const normalize=text=>{
 for(const dir of [tmpRoot,root,base]){
  const win=dir.replaceAll('/','\\'),posix=dir.replaceAll('\\','/'),marker=dir===tmpRoot?'<TMP>':'<TREE>';
  for(const variant of [win.replaceAll('\\','\\\\'),win,posix,encodeURIComponent(win.replaceAll('\\','\\\\')),encodeURIComponent(win),encodeURIComponent(posix)])text=text.replaceAll(variant,marker);
 }
 return text.replace(/\(node:\d+\)/g,'(node:<PID>)').replace(/selected-tmp-(base|final)/g,'selected-tmp-<SIDE>')
  .replace(/(xb10-bundle-|capture-gate-|nx21-source-|voice-qa-|i1e-[a-z-]+-)[A-Za-z0-9_-]{6}(?=[\\/'"])/g,'$1<RANDOM>')
  .replace(/(\bduration_ms:\s*)\d+(?:\.\d+)?/g,'$1<TIME>');
};
const parse=text=>{
 const lines=text.split('\n'),details=[];
 for(let i=0;i<lines.length;i++)if(/^\s*not ok \d+ - /.test(lines[i])){
  const name=lines[i].replace(/^\s*not ok \d+ - /,'');let block=[];
  for(let j=i+1;j<lines.length&&!/^\s*\.\.\.\s*$/.test(lines[j]);j++)block.push(lines[j]);
  const a=block.findIndex(l=>/^\s+error:/.test(l)),b=block.findIndex(l=>/^\s+stack:/.test(l));
  details.push({name,diagnostic:normalize(block.slice(a<0?0:a,b<0?undefined:b).join('\n'))});
 }
 return {summary:lines.filter(l=>/^# (tests|pass|fail|skip|todo|duration)/.test(l)),details};
};
const result={schema:'hp.gbg1.selected-comparison/1',base:original.base,original:'selected-baseline.json',files:original.files,
 correction:'The first pair put both TEMP directories under the candidate repository. Four I1e cases require evidence outside the repository. Original raw logs and their differing failures are retained. Only those four cases are repeated here with one shared external TEMP directory.',
 normalization:'Repository paths (including TAP-escaped and URL-encoded forms), known mkdtemp suffixes, Node PIDs and nested TAP duration_ms only. Assertions, error codes and expected/actual values are retained.',
 moduleTimeouts:original.moduleTimeouts,sourceByteIdentical:{},correctedNames,results:[]};
for(const file of ['tests/v2/i1e_activation.test.mjs','tools/v2/internal_build.mjs','tools/qa/i1_boot_smoke.mjs']){
 result.sourceByteIdentical[file]=fs.readFileSync(path.join(root,file)).equals(fs.readFileSync(path.join(base,file)));
 assert.equal(result.sourceByteIdentical[file],true,file);
}
fs.mkdirSync(tmpRoot,{recursive:true});
const save=()=>fs.writeFileSync(path.join(out,'selected-comparison.json'),JSON.stringify(result,null,2)+'\n');
for(const [side,cwd]of [['base',base],['final',root]]){
 const name='selected-i1e-'+side+'.tap',fd=fs.openSync(path.join(out,name),'w'),startedAt=new Date().toISOString();let code=0;
 const args=['--import','./tests/net/register.mjs','--test','--test-concurrency=1','--test-timeout=60000','--test-force-exit','--test-reporter=tap','--test-name-pattern',correctedNames.map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'tests/v2/i1e_activation.test.mjs'];
 try{execFileSync(process.execPath,args,{cwd,timeout:120000,env:{...process.env,TEMP:tmpRoot,TMP:tmpRoot},stdio:['ignore',fd,fd]});}
 catch(e){code=e.status??1;}finally{fs.closeSync(fd);}
 const corrected=parse(fs.readFileSync(path.join(out,name),'utf8'));
 const prior=parse(fs.readFileSync(path.join(out,'selected-'+side+'.tap'),'utf8'));
 const details=[...prior.details.filter(r=>!correctedNames.includes(r.name)),...corrected.details];
 result.results.push({side,cwd,args,code,startedAt,finishedAt:new Date().toISOString(),timeoutMs:120000,log:name,summary:corrected.summary,details});save();
 console.log(side+' corrected '+corrected.summary.join('; '));
}
result.sameFailures=JSON.stringify(result.results[0].details.map(r=>r.name))===JSON.stringify(result.results[1].details.map(r=>r.name));
result.sameDiagnostics=JSON.stringify(result.results[0].details)===JSON.stringify(result.results[1].details);
save();console.log(JSON.stringify({sameFailures:result.sameFailures,sameDiagnostics:result.sameDiagnostics}));
if(!result.sameFailures||!result.sameDiagnostics)process.exitCode=1;
