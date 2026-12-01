// Read-only process activity for the owned baseline Pages deadline. Preserve
// children (including native Git/esbuild) without logging unrelated processes.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const out=path.resolve('jobs-out/GBG2'),marker='base-pages_build_pages.tap.raw';
const script=`$rows=@(Get-CimInstance Win32_Process);
$roots=@($rows | Where-Object {$_.Name -eq 'node.exe' -and $_.CommandLine -like '*${marker}*' -and $_.CommandLine -like '*GBG2*'});
$ids=[System.Collections.Generic.HashSet[int]]::new();foreach($r in $roots){[void]$ids.Add($r.ProcessId)};
for($i=0;$i -lt $rows.Count;$i++){foreach($r in $rows){if($ids.Contains($r.ParentProcessId)){[void]$ids.Add($r.ProcessId)}}};
$owned=@($rows | Where-Object {$ids.Contains($_.ProcessId)} | Select-Object ProcessId,ParentProcessId,Name,KernelModeTime,UserModeTime,@{n='commandBase64';e={[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([string]$_.CommandLine))}},@{n='created';e={$_.CreationDate.ToUniversalTime().ToString('o')}});
@{roots=@($roots | ForEach-Object {$_.ProcessId});processes=$owned} | ConvertTo-Json -Depth 5 -Compress`;
const raw=execFileSync('powershell.exe',['-NoProfile','-Command',script],{timeout:15000,encoding:'utf8',windowsHide:true});
let data;try{data=JSON.parse(raw);}catch{throw Error('Owned process snapshot unavailable: invalid CIM JSON');}
const snapshot={at:new Date().toISOString(),roots:data.roots,processes:data.processes.map(r=>({...r,CommandLine:Buffer.from(r.commandBase64,'base64').toString('utf8')}))};
fs.appendFileSync(path.join(out,'baseline-processes.jsonl'),JSON.stringify(snapshot)+'\n');
console.log(JSON.stringify({at:snapshot.at,processes:snapshot.processes.map(r=>({pid:r.ProcessId,parent:r.ParentProcessId,name:r.Name,cpuMs:(Number(r.KernelModeTime)+Number(r.UserModeTime))/10000}))}));
