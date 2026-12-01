[CmdletBinding()]
param([switch]$ExecuteProduction,[string]$Repo='C:/Users/Admin/hp-world-work/phaseD/golive-prep')
. (Join-Path $PSScriptRoot 'prod_common.ps1')
try {
    if (!$ExecuteProduction) { Write-Host 'DRY RUN: stop cloudflared FIRST, then auth-worker/storage-worker/game. Keep containers, named volumes, backups and Supabase data.'; return }
    if ($env:HPW_NO_DEPLOY -eq '1' -or $env:HPW_NO_PROD -eq '1') { throw 'Production execution is forbidden in this agent environment.' }
    $script:OperationLock = [IO.File]::Open((Join-Path $script:ProdRoot 'operation.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
    Stop-ProdService 'cloudflared'
    foreach ($service in @('auth-worker','storage-worker','game')) { Stop-ProdService $service }
} finally { Close-ProdContext }
