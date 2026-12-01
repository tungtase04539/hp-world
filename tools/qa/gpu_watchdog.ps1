param([switch]$Once)
. (Join-Path $PSScriptRoot 'gpu_safety.ps1')
# gpu_watchdog.ps1 — tối đa 2 Chrome/GPU; HPW_GPU_SLOTS=1 hoặc cờ TDR hạ về 1.
# Thừa → kill bản MỚI hơn (giữ bản cũ nhất = bản đang giữ khoá). Ghi log để agent/điều phối xem.
# Chạy nền: Start-Process powershell -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-WindowStyle','Hidden','-File','tools\qa\gpu_watchdog.ps1'
# (sau mỗi lần khởi động lại máy). Log ở %LOCALAPPDATA%\hpworld\ — KHÔNG để trong thư mục tạm của phiên (2026-10-15 thư mục
# scratchpad bị xoá sạch, script + log mất theo).
$dir = Join-Path $env:LOCALAPPDATA 'hpworld'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$log = Join-Path $dir 'gpu_watchdog.log'
"$(Get-Date -Format s) watchdog start pid=$PID" | Out-File -Append -Encoding utf8 $log
while ($true) {
  try {
    $faults = @(Get-HpwGpuFault)
    if ($faults.Count) { Set-HpwGpuSafeMode $faults }
    $limit = 2
    if ($env:HPW_GPU_SLOTS -and $env:HPW_GPU_SLOTS -ne '2') { $limit = 1 }
    $override = Join-Path $dir 'gpu_slots_override'
    if ((Test-Path $override) -and (Get-Content $override -Raw).Trim() -eq '1') { $limit = 1 }
    $procs = Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" |
      Where-Object { $_.CommandLine -and $_.CommandLine -match '--headless' -and $_.CommandLine -notmatch '--type=' -and $_.CommandLine -notmatch 'swiftshader' }
    # --hpw-slot=dgpu = RTX 4060; còn lại tính là Radeon 890M.
    foreach ($grp in (@($procs) | Group-Object { if ($_.CommandLine -match '--hpw-slot=dgpu') { 'dgpu' } else { 'igpu' } })) {
      if ($grp.Count -gt $limit) {
        $sorted = @($grp.Group) | Sort-Object CreationDate
        $keep = $sorted[0]
        foreach ($p in $sorted[$limit..($sorted.Count - 1)]) {
          "$(Get-Date -Format s) KILL extra GPU chrome [$($grp.Name)] pid=$($p.ProcessId) (keep $($keep.ProcessId)); parent=$($p.ParentProcessId)" | Out-File -Append -Encoding utf8 $log
          Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
        }
      }
    }
  } catch {
    "$(Get-Date -Format s) err $_" | Out-File -Append -Encoding utf8 $log
    if ($Once) { throw }
  }
  if ($Once) { break }
  Start-Sleep -Seconds 3
}
