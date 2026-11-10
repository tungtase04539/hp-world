import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const out=path.resolve('jobs-out/GBG1'),until=Date.now()+3600000,owned=Number(process.argv[2]);
const log=path.join(out,'identity-browser-observations.jsonl'),records=[];let max=0,unsafe=false;
while(Date.now()<until&&!fs.existsSync(path.join(out,'identity-run.log.command.json'))){
 const text=execFileSync('powershell.exe',['-NoProfile','-Command',`@(Get-CimInstance Win32_Process -Filter "name='chrome.exe'" | Select-Object ProcessId,ParentProcessId,@{n='kind';e={if($_.CommandLine -match '--type=([^ ]+)'){$matches[1]}elseif($_.CommandLine){'browser'}else{'UNKNOWN'}}}) | ConvertTo-Json -Compress`],{encoding:'utf8',timeout:10000});
 const list=text.trim()?JSON.parse(text):[],rows=Array.isArray(list)?list:[list],parents=rows.filter(r=>r.kind==='browser'||r.kind==='UNKNOWN');
 const row={at:new Date().toISOString(),processes:rows,possibleBrowsers:parents.length};records.push(row);max=Math.max(max,parents.length);fs.appendFileSync(log,JSON.stringify(row)+'\n');
 if(parents.length>1){unsafe=true;execFileSync('taskkill',['/PID',String(owned),'/T','/F'],{timeout:15000,stdio:'ignore'});break;}
 await new Promise(r=>setTimeout(r,3000));
}
fs.writeFileSync(path.join(out,'identity-browser-watch.json'),JSON.stringify({startedAt:records[0]?.at,finishedAt:new Date().toISOString(),maxPossibleBrowsers:max,unsafe,observations:records.length,scope:'Additional monitoring started after pair r1; does not replace or repair the failed matrix browser audit'},null,2)+'\n');
console.log({max,unsafe,observations:records.length});if(unsafe)process.exitCode=1;
