# Owner runs this explicitly. Merely adding this script changes no Windows setting.
param([Parameter(Mandatory=$true)][string]$Config, [switch]$Go, [switch]$Xem, [switch]$ChiNhatKy)
. "$PSScriptRoot\chung.ps1"
$ErrorActionPreference = 'Stop'
try {
$taskName = 'PhoCang - Watchdog D3'
if ($Go) { Unregister-ScheduledTask -TaskName $taskName -Confirm:$false; exit }
$configPath = (Resolve-Path -LiteralPath $Config).Path
$node = (Get-Command node -ErrorAction Stop).Source
$runner = Join-Path $PSScriptRoot $(if ($ChiNhatKy) { 'alert-watchdog.mjs' } else { 'reliable.mjs' })
$cfg = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
if (-not $cfg.enabledFile) { throw 'Missing enabledFile' }
$argsText = '"' + $runner + '" watch "' + $configPath + '"'
if ($Xem) { Write-Output "$taskName : $node $argsText (AtLogOn, current user, Limited)"; exit }
New-Item -ItemType File -Path $cfg.enabledFile -Force | Out-Null
$action = New-ScheduledTaskAction -Execute $node -Argument $argsText -WorkingDirectory (Split-Path (Split-Path $PSScriptRoot))
$trigger = New-ScheduledTaskTrigger -AtLogOn -User ([System.Security.Principal.WindowsIdentity]::GetCurrent().Name)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -RunLevel Limited -Force | Out-Null
Write-Output 'Installed for current user at logon. Docker Desktop must be running. Remove enabledFile before intentional shutdown.'
} finally { Wait-Dong }
