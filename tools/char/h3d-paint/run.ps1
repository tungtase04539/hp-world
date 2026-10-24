$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/env.ps1"
if ((Get-PSDrive C).Free -lt 38GB) { throw 'STOP: C: below 38 GiB' }
$monitor = Start-Process -FilePath 'nvidia-smi.exe' -ArgumentList '--query-gpu=timestamp,memory.used,memory.total,utilization.gpu --format=csv,noheader,nounits --loop-ms=500' -WindowStyle Hidden -RedirectStandardOutput "$env:HF_HOME/../paint-vram.csv" -PassThru
try {
    & "$env:HF_HOME/../venv/Scripts/python.exe" "$PSScriptRoot/guard.py"
    $paintExit = $LASTEXITCODE
    $resultPath = "$env:HF_HOME/../paint-results.json"
    $guardResult = Get-Content -LiteralPath "$env:HF_HOME/../paint-guard.json" -Raw | ConvertFrom-Json
    if ($guardResult.status -in @('resource_stop', 'supervisor_error')) {
        @{ status = $guardResult.status; error = $guardResult.error;
           stop_measurement = $guardResult.stop_measurement;
           started_at_epoch = $guardResult.samples[0].epoch; characters = @() } |
            ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $resultPath -Encoding UTF8
    }
    if (Test-Path -LiteralPath $resultPath) {
        $paintResult = Get-Content -LiteralPath $resultPath -Raw | ConvertFrom-Json
        if ($paintResult.status -eq 'loading') {
            $paintResult.status = if ($paintExit -lt 0) { 'native_crash' } else { 'worker_failed' }
            $paintResult | Add-Member -NotePropertyName native_exit_code -NotePropertyValue $paintExit -Force
            $paintResult | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $resultPath -Encoding UTF8
        }
    }
} finally {
    if (-not $monitor.HasExited) { Stop-Process -Id $monitor.Id }
}
exit $paintExit
