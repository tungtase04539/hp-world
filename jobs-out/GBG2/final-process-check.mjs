// Read-only closure check for recorded test identities and task-specific I1e roots.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const out='jobs-out/GBG2',read=n=>JSON.parse(fs.readFileSync(out+'/'+n));
const identities=new Map();
for(const action of read('test-select-command.json').interventions)
 for(const r of action.ancestry)identities.set(r.ProcessId+'|'+r.created,{pid:r.ProcessId,created:r.created});
for(const line of fs.readFileSync(out+'/baseline-processes.jsonl','utf8').trim().split('\n'))
 for(const r of JSON.parse(line).processes)identities.set(r.ProcessId+'|'+r.created,{pid:r.ProcessId,created:r.created});
const ids=[...identities.values()].map(r=>r.pid);if(ids.some(n=>!Number.isSafeInteger(n)||n<=0))throw Error('invalid PID');
const script=`$rows=@(Get-CimInstance Win32_Process);
$ids=@(${[...new Set(ids)].join(',')});
$roots=@($rows | Where-Object {$_.Name -eq 'node.exe' -and $_.CommandLine -like '*hpw-gbg2-tests*i1e-smoke-child-test-*'});
$owned=[System.Collections.Generic.HashSet[int]]::new();foreach($r in $roots){[void]$owned.Add($r.ProcessId)};
for($i=0;$i -lt $rows.Count;$i++){foreach($r in $rows){if($owned.Contains($r.ParentProcessId)){[void]$owned.Add($r.ProcessId)}}};
@{tracked=@($rows | Where-Object {$_.ProcessId -in $ids} | Select-Object ProcessId,ParentProcessId,Name,@{n='created';e={$_.CreationDate.ToUniversalTime().ToString('o')}});
marked=@($rows | Where-Object {$owned.Contains($_.ProcessId)} | Select-Object ProcessId,ParentProcessId,Name,@{n='created';e={$_.CreationDate.ToUniversalTime().ToString('o')}})} | ConvertTo-Json -Depth 5 -Compress`;
const raw=execFileSync('powershell.exe',['-NoProfile','-Command',script],{timeout:15000,encoding:'utf8',windowsHide:true});
let current;try{current=JSON.parse(raw);}catch{throw Error('invalid owned-process snapshot');}
const live=current.tracked.filter(r=>identities.has(r.ProcessId+'|'+r.created));
const result={at:new Date().toISOString(),recordedIdentities:[...identities.values()],liveRecorded:live,
 reusedPids:current.tracked.filter(r=>!identities.has(r.ProcessId+'|'+r.created)),liveMarked:current.marked,
 scope:'Recorded selector/baseline Pages identities plus task-specific I1e roots/descendants only; no unrelated process action',
 status:live.length||current.marked.length?'FAIL':'PASS'};
fs.writeFileSync(out+'/final-process-check.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({status:result.status,recorded:identities.size,liveRecorded:live.length,liveMarked:current.marked.length,reusedPids:result.reusedPids.length}));
process.exitCode=result.status==='PASS'?0:1;
