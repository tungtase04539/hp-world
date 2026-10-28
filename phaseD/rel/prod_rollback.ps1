[CmdletBinding()]
param([switch]$ExecuteProduction,[string]$Repo='C:/Users/Admin/hp-world-work/phaseD/golive-prep')
. (Join-Path $PSScriptRoot 'prod_common.ps1')
$touched=$false
try {
    Open-ProdContext $Repo ([bool]$ExecuteProduction)
    $file=Join-Path $script:ProdRoot 'release-state.json'
    if (!(Test-Path -LiteralPath $file)) {
        if (!$ExecuteProduction) { Write-Host 'DRY RUN: rollback unavailable until an earlier production image/build is captured. No migrations reversed.'; return }
        throw 'No release state or previous production image; use prod_down.ps1 to close ingress.'
    }
    $state=Get-Content -Raw -LiteralPath $file | ConvertFrom-Json
    if (!$state.previousImage -or !$state.previousBuild) { throw 'Initial installation has no previous production image; use prod_down.ps1.' }
    Set-ReleaseImage $state.previousImage $state.previousBuild
    Invoke-ProdCompose @('config','--quiet')
    Invoke-Checked docker @('image','inspect','--format','{{.Id}}',$state.previousImage)
    if (!$ExecuteProduction) { Write-Host 'DRY RUN: stop tunnel/workers, recreate previous image, verify existing forward schema, health, then reopen tunnel. No SQL reversal or DB restore.'; return }
    $touched=$true
    Invoke-ProdCompose @('stop','cloudflared')
    Invoke-ProdCompose @('stop','auth-worker','storage-worker','game')
    # The forward UI3 server stores uiTheme in game.settings.  Remove that
    # forward-only JSON key with the admin connection before starting the old
    # image; otherwise its strict settings validator rejects every save.
    Push-Location (Join-Path $Repo 'server')
    try {
        Invoke-Checked node @('--input-type=module','-e',"import {createDb} from './src/db/db.js'; const db=await createDb({driver:'pg',urlFile:process.env.DB_ADMIN_URL_FILE,caFile:process.env.DB_CA_FILE,schema:'game',poolMax:1,backgroundOnly:true,statementTimeoutMs:0}); try { const r=await db.query(\"UPDATE game.settings SET value = value - 'uiTheme' WHERE value ? 'uiTheme'\"); console.log(JSON.stringify({removed:r.rowCount})); } finally { await db.close(); }")
    } finally { Pop-Location }
    # Old image must accept the forward schema; DB_MIGRATE=false and verifyMigrations fail closed.
    Invoke-ProdCompose @('up','--detach','--no-build','--force-recreate','--wait','--wait-timeout','180','game','auth-worker','storage-worker')
    Wait-PrivateHealth
    Invoke-ProdCompose @('up','--detach','--no-build','cloudflared')
    Wait-PublicHealth $state.previousBuild
    $state.image=$state.previousImage; $state.releaseSha=$state.previousBuild
    $state | ConvertTo-Json | Set-Content -Encoding UTF8 -LiteralPath $file
} catch {
    if ($touched) { try { Stop-ProdService 'cloudflared' } catch { Write-Warning 'Stop phocang-prod cloudflared immediately.' } }
    throw
} finally { Close-ProdContext }
