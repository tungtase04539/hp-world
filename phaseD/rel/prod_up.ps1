[CmdletBinding()]
param(
    [switch]$DryRun,
    [switch]$ExecuteProduction,
    [string]$Repo = 'C:/Users/Admin/hp-world-work/phaseD/golive-prep',
    [string]$ReleaseSha = 'tonghop'
)
. (Join-Path $PSScriptRoot 'prod_common.ps1')
$productionTouched = $false
try {
    if ($DryRun -and $ExecuteProduction) { throw 'Choose -DryRun or -ExecuteProduction' }
    Open-ProdContext $Repo ([bool]$ExecuteProduction)
    $sha = (& git -C $Repo rev-parse --verify "$ReleaseSha^{commit}").Trim()
    if ($LASTEXITCODE -ne 0 -or $sha -notmatch '^[a-f0-9]{40}$') { throw 'Invalid release commit' }
    $latest = (& git -C $Repo rev-parse tonghop).Trim()
    if ($sha -ne $latest) { throw 'Selected release is not the latest local tonghop; refresh the dry-run before opening.' }
    Set-ReleaseImage "hpworld-game:prod-$sha" $sha
    Write-Host "Selected tonghop: $sha"
    # A complete export excludes untracked files, private env and dirty worktree changes.
    $release = Get-ReleaseSnapshot $Repo $sha
    Invoke-ProdCompose @('config','--quiet')
    Invoke-Checked node @((Join-Path $Repo 'server/ops/prod-compose-check.mjs'))
    # This branch is enforced READ ONLY by PostgreSQL. It never calls migrate().
    Invoke-Checked node @((Join-Path $release 'server/scripts/supabase-provision.mjs'),'--dry-run')
    if (!$ExecuteProduction) {
        Invoke-Checked docker @('build','--file',(Join-Path $release 'server/Dockerfile'),'--build-arg',"HPMP_BUILD=$sha",'--label',"org.opencontainers.image.revision=$sha",'--tag',$env:HPMP_IMAGE,$release)
        Invoke-Checked docker @('image','inspect','--format','{{.Id}}',$env:HPMP_IMAGE)
        Invoke-Checked node @((Join-Path $Repo 'server/ops/prod-secrets-check.mjs'))
        Write-Host 'DRY RUN complete: no backup, migration apply, compose up/stop, tunnel or production write executed.'
        return
    }
    # All production mutations below require the explicit operator switch.
    # Back up before any migration; the established D14 script runs pg_dump over verified TLS.
    $stamp = [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssfffZ')
    $backup = Join-Path $env:HP_BACKUP_DIR "game-$stamp.dump.enc"
    Set-ProdEnv 'PG_BIN_DIR' ''
    Set-ProdEnv 'BACKUP_OFFSITE_DIR' $env:HP_BACKUP_DIR
    Invoke-Checked node @((Join-Path $release 'server/scripts/supabase-backup.mjs'),'dump',$backup)
    if ((Get-Item -LiteralPath $backup).Length -lt 34) { throw 'Empty encrypted DB backup' }
    $backupHash = (Get-FileHash -LiteralPath $backup -Algorithm SHA256).Hash
    $storageBackup = Join-Path $env:HP_BACKUP_DIR "storage-$stamp"
    Invoke-Checked node @((Join-Path $release 'server/scripts/supabase-storage-backup.mjs'),'dump',$storageBackup)
    Invoke-Checked node @((Join-Path $release 'server/scripts/supabase-storage-backup.mjs'),'verify',$storageBackup)
    $oldImage = $null; $oldBuild = $null
    $oldContainer = & docker compose --project-name phocang-prod --env-file $script:ProdEnv --file $script:ProdCompose --profile tunnel ps -q game
    if ($LASTEXITCODE -ne 0) { throw 'Could not inspect previous production game' }
    if ($oldContainer) {
        $oldImage = (& docker inspect --format '{{.Image}}' $oldContainer).Trim()
        if ($LASTEXITCODE -ne 0) { throw 'Cannot preserve previous image' }
        $oldLabels = (& docker inspect --format '{{json .Config.Labels}}' $oldContainer) | ConvertFrom-Json
        if ($LASTEXITCODE -ne 0 -or !$oldLabels -or !$oldLabels.PSObject.Properties['org.opencontainers.image.revision']) { throw 'Previous production image needs a verified revision label' }
        $oldBuild = $oldLabels.'org.opencontainers.image.revision'
        if (!$oldBuild) { throw 'Previous production image needs a verified revision label' }
        Invoke-Checked docker @('image','tag',$oldImage,"hpworld-game:rollback-$stamp")
    }
    $state = @{releaseSha=$sha; image=$env:HPMP_IMAGE; previousImage=$oldImage; previousBuild=$oldBuild; backup=$backup; backupSha256=$backupHash; storageBackup=$storageBackup; startedUtc=$stamp; completed=$false}
    $state | ConvertTo-Json | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $script:ProdRoot 'release-state.json')
    $productionTouched = $true
    Invoke-ProdCompose @('stop','cloudflared')
    Invoke-ProdCompose @('stop','auth-worker','storage-worker','game')
    Invoke-Checked node @((Join-Path $release 'server/scripts/supabase-provision.mjs'))
    Invoke-Checked docker @('build','--file',(Join-Path $release 'server/Dockerfile'),'--build-arg',"HPMP_BUILD=$sha",'--label',"org.opencontainers.image.revision=$sha",'--tag',$env:HPMP_IMAGE,$release)
    Invoke-Checked node @((Join-Path $Repo 'server/ops/prod-secrets-check.mjs'))
    Invoke-ProdCompose @('up','--detach','--no-build','--wait','--wait-timeout','180','game','auth-worker','storage-worker')
    Wait-PrivateHealth
    Invoke-ProdCompose @('up','--detach','--no-build','cloudflared')
    Wait-PublicHealth $sha
    $state.completed = $true
    $state | ConvertTo-Json | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $script:ProdRoot 'release-state.json')
    Invoke-ProdCompose @('ps')
} catch {
    if ($productionTouched) { try { Stop-ProdService 'cloudflared' } catch { Write-Warning 'Could not stop tunnel; operator must stop phocang-prod cloudflared immediately.' } }
    throw
} finally { Close-ProdContext }
