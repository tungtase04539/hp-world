# Explicit owner command only; never run by watchdog. Does not modify Windows security.
param([Parameter(Mandatory=$true)][string]$Config)
. "$PSScriptRoot\chung.ps1"
$ErrorActionPreference = 'Stop'
try {
$cfgPath = (Resolve-Path -LiteralPath $Config).Path
$cfg = Get-Content -LiteralPath $cfgPath -Raw -Encoding UTF8 | ConvertFrom-Json
if ($cfg.project -notmatch '^[a-z0-9][a-z0-9_-]+$') { throw 'Invalid project' }
$repo = Split-Path (Split-Path $PSScriptRoot)
$compose = Join-Path $repo 'server/docker-compose.yml'
$prefix = @('compose','-p',$cfg.project,'-f',$compose)
if ($cfg.envFile) { $prefix += @('--env-file',$cfg.envFile) }
# Disable supervisor BEFORE intentionally stopping game. Keep DB running for a consistent pg_dump snapshot.
$wasEnabled = Test-Path -LiteralPath $cfg.enabledFile
if ($wasEnabled) { Remove-Item -LiteralPath $cfg.enabledFile }
Wait-HpOpsIdle $cfg.enabledFile
& docker @prefix stop game
if ($LASTEXITCODE -ne 0) { throw 'Cannot quiesce game; update refused' }
& node (Join-Path $PSScriptRoot 'reliable.mjs') backup $cfgPath
if ($LASTEXITCODE -ne 0) { throw 'Backup/restore verification failed; update refused. Game remains stopped.' }
$id = & docker @prefix ps -aq game
$oldImage = & docker inspect --format '{{.Image}}' $id
if ($LASTEXITCODE -ne 0) { throw 'Cannot identify rollback image' }
$rollback = $cfg.project + '-rollback:' + (Get-Date -Format 'yyyyMMddHHmmss')
& docker tag $oldImage $rollback
if ($LASTEXITCODE -ne 0) { throw 'Cannot preserve rollback image' }
Write-Output ('Rollback image retained: ' + $rollback)
$revision = & git -C $repo rev-parse --short HEAD
if ($LASTEXITCODE -ne 0) { throw 'Cannot identify source revision; update refused' }
$env:HPMP_BUILD = $revision.Trim()
$dirty = & git -C $repo status --porcelain
if ($dirty) { $env:HPMP_BUILD += '+' }
& docker @prefix build game
if ($LASTEXITCODE -ne 0) { throw 'Build failed; old container/data retained. See incident guide.' }
# Server startup runs transactional forward migrations; no volume deletion or down -v.
& docker @prefix up -d game portal
if ($LASTEXITCODE -ne 0) { throw 'Update start failed; see rollback guide' }
$healthy = $false
for ($i=0; $i -lt 30; $i++) {
  & node (Join-Path $PSScriptRoot 'reliable.mjs') probe $cfgPath
  if ($LASTEXITCODE -eq 0) { $healthy=$true; break }
  Start-Sleep -Seconds 2
}
if (-not $healthy) { & docker @prefix stop game; throw 'Health failed; game stopped, DB and rollback image preserved' }
if ($wasEnabled) { New-Item -ItemType File -Path $cfg.enabledFile -Force | Out-Null }
Write-Output 'Update healthy; data volume retained. If supervisor exited, start its scheduled task again.'
} finally { Wait-Dong }
