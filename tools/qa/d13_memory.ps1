param([switch]$Once, [switch]$UntilStop)
# Read-only WDDM GPU-process allocation samples. Run beside the locked final batch.
$ErrorActionPreference = 'Stop'
$d13Root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../..'))
$d13Output = Join-Path $d13Root 'd13-gpu-memory.jsonl'
$d13Deadline = [DateTime]::UtcNow.AddHours(2)
while ([DateTime]::UtcNow -lt $d13Deadline) {
  if (Test-Path (Join-Path $d13Root 'd13-memory.stop')) { break }
  if (!$Once -and !$UntilStop -and (Test-Path (Join-Path $d13Root 'd13-final-20261025-1937-igpu.done')) -and (Test-Path (Join-Path $d13Root 'd13-final-20261025-1937-dgpu.done'))) { break }
  try {
    $d13Processes = @(Get-CimInstance Win32_Process)
    $d13Counters = @(Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory)
    foreach ($d13Browser in $d13Processes) {
      if ($d13Browser.Name -ne 'chrome.exe' -or $d13Browser.CommandLine -match '--type=' -or $d13Browser.CommandLine -notmatch '--hpw-slot=(igpu|dgpu)') { continue }
      $d13Slot = $Matches[1]
      $d13Helper = $d13Processes | Where-Object ProcessId -eq $d13Browser.ParentProcessId | Select-Object -First 1
      if (!$d13Helper -or $d13Helper.CommandLine -notmatch 'tools[/\\]qa[/\\]d13\.mjs\s+(\S+)\s+(\S+)') { continue }
      $d13Phase = $Matches[1]; $d13Quality = $Matches[2]
      $d13GpuChildren = @($d13Processes | Where-Object { $_.ParentProcessId -eq $d13Browser.ProcessId -and $_.CommandLine -match '--type=gpu-process' })
      foreach ($d13GpuChild in $d13GpuChildren) {
        $d13Allocation = @($d13Counters | Where-Object Name -like "pid_$($d13GpuChild.ProcessId)_*")
        if (!$d13Allocation.Count) { continue }
        $d13Record = [ordered]@{
          at = [DateTime]::UtcNow.ToString('o'); slot = $d13Slot; phase = $d13Phase; quality = $d13Quality
          gpuProcessId = $d13GpuChild.ProcessId
          dedicatedBytes = ($d13Allocation | Measure-Object DedicatedUsage -Sum).Sum
          sharedBytes = ($d13Allocation | Measure-Object SharedUsage -Sum).Sum
          committedBytes = ($d13Allocation | Measure-Object TotalCommitted -Sum).Sum
          adapters = @($d13Allocation | Select-Object Name,DedicatedUsage,SharedUsage,TotalCommitted)
        }
        $d13Record | ConvertTo-Json -Depth 4 -Compress | Add-Content -LiteralPath $d13Output -Encoding UTF8
      }
    }
  } catch {
    @{ at=[DateTime]::UtcNow.ToString('o'); error=$_.Exception.Message } | ConvertTo-Json -Compress | Add-Content -LiteralPath $d13Output -Encoding UTF8
  }
  if($Once){break}
  Start-Sleep -Seconds 15
}
