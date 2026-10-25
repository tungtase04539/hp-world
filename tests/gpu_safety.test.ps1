$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot '../tools/qa/gpu_safety.ps1')
$script:fixture=@(
  [pscustomobject]@{ProviderName='Display';Id=4101;Message='recovered';RecordId=1},
  [pscustomobject]@{ProviderName='nvlddmkm';Id=14;Message='driver';RecordId=2},
  [pscustomobject]@{ProviderName='amdkmdag';Id=13;Message='driver';RecordId=3},
  [pscustomobject]@{ProviderName='Windows Error Reporting';Id=1001;Message="Event Name: LiveKernelEvent`nP1: 141";RecordId=4},
  [pscustomobject]@{ProviderName='Windows Error Reporting';Id=1001;Message="LiveKernelEvent`nCode: 117";RecordId=5},
  [pscustomobject]@{ProviderName='Other';Id=14;Message='unrelated 141';RecordId=6},
  [pscustomobject]@{ProviderName='Display';Id=100;Message='unrelated';RecordId=7}
)
function Get-WinEvent { param($FilterHashtable,$ErrorAction,$ErrorVariable) if($FilterHashtable.StartTime -lt (Get-Date).AddMinutes(-31)){throw 'Wrong event window'}; if($FilterHashtable.LogName -eq 'System'){$script:fixture} }
$f=@(Get-HpwGpuFault)
if($f.Count -ne 5){throw "Expected five GPU faults, got $($f.Count)"}
$old=$env:LOCALAPPDATA
$tmp=Join-Path ([IO.Path]::GetTempPath()) ('gpu-safety-test-'+[guid]::NewGuid())
try {
  $env:LOCALAPPDATA=$tmp
  Set-HpwGpuSafeMode $f
  if((Get-Content (Join-Path $tmp 'hpworld/gpu_slots_override') -Raw) -ne '1'){throw 'Missing override'}
  if(-not (Select-String -Path (Join-Path $tmp 'hpworld/gpu_watchdog.log') -Pattern 'TDR: slots=1')){throw 'Missing log'}
  $oldSlots=$env:HPW_GPU_SLOTS
  function Get-CimInstance {
    param($Filter)
    foreach($n in 1..3) {
      [pscustomobject]@{ProcessId=$n; ParentProcessId=0; CommandLine='chrome --headless --hpw-slot=igpu'; CreationDate=(Get-Date).AddSeconds($n)}
      [pscustomobject]@{ProcessId=($n+10); ParentProcessId=0; CommandLine='chrome --headless --hpw-slot=dgpu'; CreationDate=(Get-Date).AddSeconds($n)}
    }
  }
  function Stop-Process { param($Id,[switch]$Force,$ErrorAction) $script:killed+=@($Id) }
  foreach($case in @('default','one','invalid','fault')) {
    Remove-Item -LiteralPath (Join-Path $tmp 'hpworld/gpu_slots_override') -Force -ErrorAction SilentlyContinue
    $script:killed=@()
    $script:fixture=@()
    $env:HPW_GPU_SLOTS=if($case -eq 'one'){'1'}elseif($case -eq 'invalid'){'9'}else{$null}
    if($case -eq 'fault'){$script:fixture=@([pscustomobject]@{ProviderName='Display';Id=4101;Message='recovered';RecordId=9})}
    . (Join-Path $PSScriptRoot '../tools/qa/gpu_watchdog.ps1') -Once
    $expected=if($case -eq 'default'){@(3,13)}else{@(2,3,12,13)}
    if((($script:killed | Sort-Object) -join ',') -ne (($expected | Sort-Object) -join ',')){throw "Watchdog $case killed unexpected PIDs: $script:killed"}
  }
  $env:HPW_GPU_SLOTS=$oldSlots
} finally {
  $env:LOCALAPPDATA=$old
  $resolved=[IO.Path]::GetFullPath($tmp)
  if(-not $resolved.StartsWith([IO.Path]::GetTempPath())){throw 'Unsafe cleanup path'}
  Remove-Item -LiteralPath $resolved -Recurse -Force
}
'GPU safety fixtures: detection, override/log and watchdog limits (default/1/invalid/TDR) passed'

