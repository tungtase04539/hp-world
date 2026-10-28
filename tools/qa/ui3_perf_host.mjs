import {execFileSync} from 'node:child_process';
// Retain process identity, never command lines (which can contain credentials).
export function externalWork(processes,self) {
  const byId=new Map(processes.map(p=>[p.id,p]));
  const chain=id=>{const ids=new Set();while(id&&!ids.has(id)){ids.add(id);id=byId.get(id)?.parent;}return ids;};
  const ancestors=chain(self);
  return processes.filter(p=>!ancestors.has(p.id)&&!chain(p.id).has(self)&&(
    p.script==='oa_codex.mjs'||p.script==='deploy_pages.mjs'||p.script==='build_pages.mjs'||
    p.name==='chrome.exe'&&p.browserMain||p.test
  ));
}
export function processSnapshot() {
  const script=String.raw`@(Get-CimInstance Win32_Process | ForEach-Object {
    $taskScript='';$taskFile='';
    if($_.Name -eq 'node.exe'){
      if($_.CommandLine -match '[\\/][^"\s]+\.(?:mjs|cjs|js)'){$taskScript=[IO.Path]::GetFileName($Matches[0])};
      if($_.CommandLine -match '[A-Za-z0-9_-]+\.md'){$taskFile=$Matches[0]};
    };
    [pscustomobject]@{id=$_.ProcessId;parent=$_.ParentProcessId;name=$_.Name;script=$taskScript;task=$taskFile;browserMain=($_.Name -eq 'chrome.exe' -and $_.CommandLine -notmatch '--type=');test=($_.Name -eq 'node.exe' -and $_.CommandLine -match '(?:^|\s)--test(?:\s|=|$)')}
  }) | ConvertTo-Json -Compress`;
  return JSON.parse(execFileSync('powershell.exe',['-NoProfile','-Command',script],{encoding:'utf8',windowsHide:true,maxBuffer:4*1024*1024}));
}
