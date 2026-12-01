// Windows read-only host attribution. Process names belong in local raw evidence.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

export function hostStateLabel(scans) {
  if (!scans.length || scans.some(s => !Array.isArray(s.screensavers))) return 'unknown';
  const present = scans.map(s => s.screensavers.length > 0);
  return present.every(Boolean) ? 'S' : present.every(v => !v) ? 'P' : 'mixed';
}

export function gpuLockHolders(ownedPids = []) {
  const own = new Set([process.pid, ...ownedPids].map(Number)), rows = [];
  for (const entry of fs.readdirSync(os.tmpdir(), { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^hpworld_gpu.*\.lock(?:\..*)?$/.test(entry.name)) continue;
    for (const suffix of ['owner.txt', 'child/owner.txt']) {
      try {
        const owner = fs.readFileSync(path.join(os.tmpdir(), entry.name, suffix), 'utf8');
        const pid = Number(owner.match(/pid=(\d+)/)?.[1]);
        if (pid && !own.has(pid)) rows.push({ lock: entry.name + '/' + suffix, pid, owner });
      } catch { /* A lock may be released between directory and owner reads. */ }
    }
  }
  return rows;
}

const samplerSource = String.raw`
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class Perf1Input {
  public static System.Threading.Tasks.Task<string> Read() { return System.Threading.Tasks.Task.Run(() => Console.ReadLine()); }
  [StructLayout(LayoutKind.Sequential)] struct LastInput { public uint size; public uint tick; }
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LastInput value);
  public static uint IdleMs() { var v=new LastInput();v.size=(uint)Marshal.SizeOf(v);return GetLastInputInfo(ref v)?unchecked((uint)Environment.TickCount-v.tick):0; }
}
'@
$owned=[System.Collections.Generic.HashSet[int]]::new()
foreach($idValue in 'OWNED_PIDS'.Split(',')){if($idValue){[void]$owned.Add([int]$idValue)}}
[void]$owned.Add($PID)
$previous=@{};$picked=@();$lastScan=-5000;$watch=[System.Diagnostics.Stopwatch]::StartNew()
function Emit($value){[Console]::WriteLine(($value | ConvertTo-Json -Depth 7 -Compress))}
function Settings {
  $values=@()
  foreach($key in @('HKCU:\Control Panel\Desktop','HKCU:\Software\Policies\Microsoft\Windows\Control Panel\Desktop','HKLM:\Software\Policies\Microsoft\Windows\Control Panel\Desktop')){
    $row=@{key=$key;present=(Test-Path -LiteralPath $key)}
    if($row.present){$p=Get-ItemProperty -LiteralPath $key;foreach($n in @('ScreenSaveActive','ScreenSaveTimeOut','SCRNSAVE.EXE')){$row[$n]=$p.$n}}
    $values+=$row
  };return $values
}
function Scan($stage){
  $rows=@();$now=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
  # The only full process enumeration: start, every five seconds, and end.
  foreach($proc in [System.Diagnostics.Process]::GetProcesses()){
    try {
      $total=$proc.TotalProcessorTime.TotalMilliseconds;$idValue=$proc.Id;$name=$proc.ProcessName
      $delta=if($previous.ContainsKey($idValue)){$total-$previous[$idValue]}else{$total}
      $previous[$idValue]=$total
      $created=$null;try{$created=$proc.StartTime.ToUniversalTime().ToString('o')}catch{}
      $rows+=[pscustomobject]@{pid=$idValue;name=$name;creationTime=$created;cpuMs=$total;deltaMs=$delta;owned=$owned.Contains($idValue);screensaver=($name -like '*.scr')}
    } catch {} finally {$proc.Dispose()}
  }
  $top=@($rows | Where-Object {-not $_.owned} | Sort-Object -Property deltaMs -Descending | Select-Object -First 8)
  $screen=@($rows | Where-Object {$_.screensaver})
  $script:picked=@((@($top.pid)+@($screen.pid)+@($owned)) | Sort-Object -Unique)
  Emit @{kind='scan';stage=$stage;epochMs=$now;idleMs=[Perf1Input]::IdleMs();screensavers=$screen;top=$top;samplerPid=$PID}
}
Emit @{kind='settings';epochMs=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds();values=@(Settings);samplerPid=$PID}
$read=[Perf1Input]::Read();$stopping=$false
try {
  Scan 'start';$lastScan=$watch.ElapsedMilliseconds
  while(-not $stopping){
    if($read.IsCompleted){
      $command=$read.Result
      if($null -eq $command -or $command -eq 'stop'){$stopping=$true;break}
      if($command.StartsWith('own:')){foreach($idValue in $command.Substring(4).Split(',')){if($idValue){[void]$owned.Add([int]$idValue)}}}
      $read=[Perf1Input]::Read()
    }
    $now=$watch.ElapsedMilliseconds
    if($now-$lastScan -ge 5000){Scan 'interval';$lastScan=$now}
    $values=@()
    foreach($idValue in $picked){
      $proc=$null
      try{$proc=[System.Diagnostics.Process]::GetProcessById($idValue);$values+=@{pid=$idValue;cpuMs=$proc.TotalProcessorTime.TotalMilliseconds}}
      catch{}finally{if($proc){$proc.Dispose()}}
    }
    Emit @{kind='sample';epochMs=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds();idleMs=[Perf1Input]::IdleMs();processes=$values}
    Start-Sleep -Milliseconds 100
  }
} finally {Scan 'end'}
`;

export async function startHostSampler({ ownedPids = [] } = {}) {
  if (process.platform !== 'win32') throw Error('PERF1 host sampler requires Windows');
  const own = new Set([process.pid, process.ppid, ...ownedPids,
    Number(process.env.HPWORLD_GPU_LOCK || 0), Number(process.env.HPWORLD_GPU_LOCK_DGPU || 0)].filter(Boolean));
  const script = samplerSource.replace('OWNED_PIDS', [...own].join(','));
  const child = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
    { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  own.add(child.pid);
  const data = { samplerPid: child.pid, settings: null, scans: [], samples: [], foreignGpuLocks: [], errors: [], stderr: '' };
  let readyResolve, readyReject;
  const ready = new Promise((resolve, reject) => { readyResolve = resolve; readyReject = reject; });
  const lines = createInterface({ input: child.stdout });
  lines.on('line', line => {
    try {
      const row = JSON.parse(line);
      if (row.kind === 'settings') data.settings = row;
      else if (row.kind === 'sample') data.samples.push(row);
      else if (row.kind === 'scan') {
        data.scans.push(row);
        const holders = gpuLockHolders([...own]);
        if (holders.length) data.foreignGpuLocks.push({ epochMs: row.epochMs, holders });
        if (row.stage === 'start') readyResolve();
      }
    } catch (e) { data.errors.push(e.message + ': ' + line.slice(0, 100)); }
  });
  child.stderr.on('data', part => { data.stderr += String(part); });
  child.on('error', readyReject);
  const exited = new Promise(resolve => child.on('close', code => {
    data.exitCode = code;
    // Windows PowerShell serializes module-import progress on stderr as CLIXML.
    // Preserve it in raw data without mistaking progress for a sampler failure.
    if (data.stderr && (!data.stderr.includes('S="progress"') || /S="error"|<S S="Error"/.test(data.stderr) || code !== 0)) data.errors.push(data.stderr);
    readyReject(Error('Host sampler exited: ' + data.errors.join('\n'))); resolve();
  }));
  const timeout = setTimeout(() => readyReject(Error('Host sampler startup timeout')), 15000);
  try { await ready; } catch (e) { child.kill(); await exited; throw e; } finally { clearTimeout(timeout); }
  return {
    data,
    addOwnedPids(pids) { for (const pid of pids) own.add(Number(pid)); child.stdin.write('own:' + pids.join(',') + '\n'); },
    async stop() {
      child.stdin.end('stop\n');
      const timer = setTimeout(() => { data.errors.push('Sampler stop timeout; stopped owned PID'); child.kill(); }, 6000);
      try { await exited; } finally { clearTimeout(timer); }
      data.state = hostStateLabel(data.scans);
      data.ownedPids = [...own];
      return data;
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const sampler = await startHostSampler();
  try { console.log(JSON.stringify({ state: hostStateLabel(sampler.data.scans), settings: sampler.data.settings, start: sampler.data.scans[0] })); }
  finally { await sampler.stop(); }
}
