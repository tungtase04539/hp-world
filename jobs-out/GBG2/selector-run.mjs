import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
const out=path.resolve('jobs-out/GBG2'),selector='C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs';
const p=JSON.parse(fs.readFileSync(path.join(out,'provenance.json')));
assert.ok(process.env.HPWORLD_GPU_LOCK_DGPU,'gpulock CLI required');
process.env.PW_PATH=pathToFileURL(p.pw).href;process.env.CHROME_PATH=p.chrome;process.env.HPW_GPU_SLOTS='1';
const temp=path.join(os.tmpdir(),'hpw-gbg2-tests');fs.mkdirSync(temp,{recursive:true});process.env.TEMP=temp;process.env.TMP=temp;
const plan=spawnSync(process.execPath,[selector,'--base','noibo','--json'],{timeout:180000,encoding:'utf8',maxBuffer:8*1024*1024,windowsHide:true});
fs.writeFileSync(path.join(out,'selector-plan.log'),plan.stdout+plan.stderr);
assert.equal(plan.status,0);const selection=JSON.parse(plan.stdout.slice(plan.stdout.indexOf('{')));
assert.equal(selection.full,false,'HOST RULE: never run a full-suite fallback');
const log=path.join(out,'test-select.log'),fd=fs.openSync(log,'wx'),args=[selector,'--base','noibo','--run','--concurrency','1','--test-timeout','120000'];
const startedAt=new Date().toISOString(),child=spawn(process.execPath,args,{env:process.env,stdio:['ignore',fd,fd],windowsHide:true});
const interventions=[],record={startedAt,args,base:selection.base,full:false,selected:selection.selected.length,temp,interventions};
const save=()=>fs.writeFileSync(path.join(out,'test-select-command.json'),JSON.stringify(record,null,2)+'\n');save();
const observed=new Map();
const query=()=>{
 const raw=execFileSync('powershell.exe',['-NoProfile','-Command',`@(Get-CimInstance Win32_Process -Filter "name='node.exe' OR name='cmd.exe'" | Select-Object ProcessId,ParentProcessId,CommandLine,@{n='created';e={$_.CreationDate.ToUniversalTime().ToString('o')}}) | ConvertTo-Json -Compress`],{timeout:15000,encoding:'utf8',windowsHide:true}).trim();
 const all=raw?JSON.parse(raw):[],rows=Array.isArray(all)?all:[all],owned=new Set([child.pid]);
 for(let i=0;i<rows.length;i++)for(const row of rows)if(owned.has(row.ParentProcessId))owned.add(row.ProcessId);
 return rows.filter(r=>owned.has(r.ProcessId));
};
const monitor=setInterval(()=>{
 try{
  const rows=query();
  for(const row of rows){
   if(row.ProcessId===child.pid||!row.CommandLine||/\s--test(?:\s|$)/.test(row.CommandLine)||
     (row.CommandLine.match(/\.test\.mjs/g)??[]).length!==1)continue;
   const key=row.ProcessId+'|'+row.created;if(!observed.has(key))observed.set(key,Date.now());
   if(Date.now()-observed.get(key)<360000||Date.now()-fs.statSync(log).mtimeMs<180000)continue;
   const fresh=query().find(r=>r.ProcessId===row.ProcessId&&r.created===row.created);if(!fresh)continue;
   const action={at:new Date().toISOString(),reason:'owned test worker exceeded 360s and TAP was silent for 180s; retain timeout as FAIL',worker:fresh,ancestry:rows};
   action.kill=spawnSync('taskkill',['/PID',String(row.ProcessId),'/T','/F'],{timeout:15000,encoding:'utf8',windowsHide:true}).status;
   interventions.push(action);observed.set(key,Infinity);save();
  }
 }catch(error){record.monitorError=String(error);save();}
},10000);
const code=await new Promise((resolve,reject)=>{child.once('exit',(code,signal)=>{record.signal=signal;resolve(code??1);});child.once('error',reject);});
clearInterval(monitor);fs.closeSync(fd);record.code=code;record.finishedAt=new Date().toISOString();save();
console.log(JSON.stringify(record));process.exitCode=code;
