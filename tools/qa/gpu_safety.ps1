# Shared TDR detector. Missing event logs are normal; access/query failures are fatal.
function Get-HpwGpuFault {
  param([datetime]$Since = (Get-Date).AddMinutes(-30))
  foreach ($logName in @('System', 'Application')) {
    $queryErrors = @()
    $events = @(Get-WinEvent -FilterHashtable @{LogName=$logName; StartTime=$Since} -ErrorAction SilentlyContinue -ErrorVariable queryErrors)
    foreach ($err in $queryErrors) {
      if ($err.FullyQualifiedErrorId -notmatch 'NoMatchingEventsFound') { throw $err }
    }
    $events | Where-Object {
      ($_.ProviderName -match '^(Display|nvlddmkm|amdkmdag)$' -and $_.Id -in @(4101,14,13)) -or
      ($_.Message -match '(?is)LiveKernelEvent' -and $_.Message -match '(?im)(?:P1\s*:\s*|Code\s*:\s*|\b)(141|117)\b')
    } | Select-Object TimeCreated, ProviderName, Id, RecordId
  }
}
function Set-HpwGpuSafeMode {
  param($Faults)
  $dir = Join-Path $env:LOCALAPPDATA 'hpworld'
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  [IO.File]::WriteAllText((Join-Path $dir 'gpu_slots_override'), '1')
  "$(Get-Date -Format s) TDR: slots=1 $($Faults | ConvertTo-Json -Compress)" | Out-File -Append -Encoding utf8 (Join-Path $dir 'gpu_watchdog.log')
}
