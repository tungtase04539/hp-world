$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/env.ps1"
if ((Get-PSDrive C).Free -lt 40GB) { throw 'STOP: C: below 40 GiB' }
$monitor = Start-Process -FilePath 'nvidia-smi.exe' -ArgumentList '--query-gpu=timestamp,memory.used,memory.total,utilization.gpu --format=csv,noheader,nounits --loop-ms=500' -WindowStyle Hidden -RedirectStandardOutput "$env:HF_HOME/../paint-vram.csv" -PassThru
try {
    & "$env:HF_HOME/../venv/Scripts/python.exe" "$PSScriptRoot/paint.py"
    $paintExit = $LASTEXITCODE
    $resultPath = "$env:HF_HOME/../paint-results.json"
    if (Test-Path -LiteralPath $resultPath) {
        $paintResult = Get-Content -LiteralPath $resultPath -Raw | ConvertFrom-Json
        if ($paintResult.status -eq 'loading') {
            $paintResult.status = 'native_crash'
            $paintResult | Add-Member -NotePropertyName native_exit_code -NotePropertyValue $paintExit -Force
            $paintResult | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $resultPath -Encoding UTF8
        }
    }
} finally {
    if (-not $monitor.HasExited) { Stop-Process -Id $monitor.Id }
}
exit $paintExit
