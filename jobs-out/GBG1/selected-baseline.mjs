import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const root=process.cwd(),out=path.resolve('jobs-out/GBG1'),base='C:/Users/Admin/hp-world-work/phaseD/jobs/GBG1-base';
assert.ok(process.env.HPWORLD_GPU_LOCK||process.env.HPWORLD_GPU_LOCK_DGPU,'gpulock required');
const log=fs.readFileSync(path.join(out,'test-select.log'),'utf8');
assert.match(log,/^TEST_SELECT pass=/m,'Selector must finish first');
const failedFiles=[...new Set([...log.matchAll(/^TEST_SELECT_FAILED ([^\r\n]+)/gm)].map(m=>m[1]).filter(f=>fs.existsSync(path.join(root,f))))];
const moduleTimeouts=failedFiles.filter(f=>f==='tests/pages/build_pages.test.mjs');
const files=failedFiles.filter(f=>!moduleTimeouts.includes(f));
assert.ok(files.length&&files.every(f=>fs.existsSync(path.join(base,f))),'Failed files must exist on the pinned base');
const result={schema:'hp.gbg1.selected-baseline/1',base:JSON.parse(fs.readFileSync(path.join(out,'provenance.json'))).base,files,moduleTimeouts:moduleTimeouts.map(file=>({file,sourceByteIdentical:fs.readFileSync(path.join(root,file)).equals(fs.readFileSync(path.join(base,file))),note:'Selected module exceeded host deadline; not counted as a passing test or a proven identical assertion failure.'})),results:[]};
const save=()=>fs.writeFileSync(path.join(out,'selected-baseline.json'),JSON.stringify(result,null,2)+'\n');
const normalize=text=>{
 for(const dir of [root,base]){
  const win=dir.replaceAll('/','\\'),posix=dir.replaceAll('\\','/');
  for(const variant of [dir,win,posix,encodeURIComponent(win),encodeURIComponent(win.replaceAll('\\','\\\\')),encodeURIComponent(posix)])text=text.replaceAll(variant,'<TREE>');
 }
 return text.replace(/\(node:\d+\)/g,'(node:<PID>)').replace(/selected-tmp-(base|final)/g,'selected-tmp-<SIDE>').replace(/(xb10-bundle-|i1e-[a-z-]+-|capture-gate-)[A-Za-z0-9_-]{6}(?=[\\/])/g,'$1<RANDOM>');
};
const processRows=()=>{
 const raw=execFileSync('powershell.exe',['-NoProfile','-Command',"@(Get-CimInstance Win32_Process -Filter \"name='node.exe'\" | Select-Object ProcessId,ParentProcessId,CommandLine,CreationDate) | ConvertTo-Json -Compress"],{encoding:'utf8',timeout:10000}).trim();
 const rows=raw?JSON.parse(raw):[];return Array.isArray(rows)?rows:[rows];
};
for(const [side,cwd]of [['base',base],['final',root]]){
 const tmp=path.join(out,'selected-tmp-'+side);assert.ok(tmp.startsWith(out+path.sep));fs.mkdirSync(tmp,{recursive:true});
 const name='selected-'+side+'.tap',fd=fs.openSync(path.join(out,name),'w'),startedAt=new Date().toISOString();let code=0;
 const args=['--import','./tests/net/register.mjs','--test','--test-concurrency=1','--test-timeout=120000','--test-force-exit','--test-reporter=tap',...files];
 try{execFileSync(process.execPath,args,{cwd,timeout:360000,env:{...process.env,TEMP:tmp,TMP:tmp},stdio:['ignore',fd,fd]});}
 catch(e){code=e.status??1;}finally{fs.closeSync(fd);}
 const cleanup=[];
 for(const row of processRows()){
  if(!row.CommandLine?.replaceAll('\\','/').toLowerCase().includes(tmp.replaceAll('\\','/').toLowerCase()))continue;
  const current=processRows().find(r=>r.ProcessId===row.ProcessId);
  if(!current||current.ParentProcessId!==row.ParentProcessId||JSON.stringify(current.CreationDate)!==JSON.stringify(row.CreationDate))continue;
  try{execFileSync('taskkill.exe',['/PID',String(row.ProcessId),'/T','/F'],{timeout:15000,stdio:'ignore'});cleanup.push({pid:row.ProcessId,parent:row.ParentProcessId,created:row.CreationDate,reason:'Fixture command references this side task-owned TEMP directory'});}catch{}
 }
 const text=fs.readFileSync(path.join(out,name),'utf8'),lines=text.split('\n'),details=[];
 for(let i=0;i<lines.length;i++)if(/^\s*not ok \d+ - /.test(lines[i])){
  const name=lines[i].replace(/^\s*not ok \d+ - /,'');let block=[];
  for(let j=i+1;j<lines.length&&!/^\s*\.\.\.\s*$/.test(lines[j]);j++)block.push(lines[j]);
  const a=block.findIndex(l=>/^\s+error:/.test(l)),b=block.findIndex(l=>/^\s+stack:/.test(l));
  details.push({name,diagnostic:normalize(block.slice(a<0?0:a,b<0?undefined:b).join('\n'))});
 }
 result.results.push({side,cwd,args,code,startedAt,finishedAt:new Date().toISOString(),timeoutMs:360000,log:name,summary:lines.filter(l=>/^# (tests|pass|fail|skip|todo|duration)/.test(l)),details,cleanup});save();console.log(side+' '+code+' '+details.length+' failures');
}
result.sameFailures=JSON.stringify(result.results[0].details.map(r=>r.name))===JSON.stringify(result.results[1].details.map(r=>r.name));
result.sameDiagnostics=JSON.stringify(result.results[0].details)===JSON.stringify(result.results[1].details);save();
console.log(JSON.stringify({sameFailures:result.sameFailures,sameDiagnostics:result.sameDiagnostics,files:files.length}));
if(!result.sameFailures)process.exitCode=1;
