import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const raw=execFileSync('powershell.exe',['-NoProfile','-Command',
 `@(Get-CimInstance Win32_Process -Filter "name='chrome.exe'" | Select-Object ProcessId,ParentProcessId,CreationDate) | ConvertTo-Json -Compress`],
 {encoding:'utf8',timeout:10000}).trim();
const parsed=raw?JSON.parse(raw):[],rows=Array.isArray(parsed)?parsed:[parsed];
const state={at:new Date().toISOString(),chromeProcesses:rows,chromeCount:rows.length,
 note:'Read-only host observation after all GBG1 captures and tests. No unrelated process was stopped.'};
fs.writeFileSync('jobs-out/GBG1/final-host-state.json',JSON.stringify(state,null,2)+'\n');
console.log(JSON.stringify(state));
