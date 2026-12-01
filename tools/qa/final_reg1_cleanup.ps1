param([string]$EvidenceRoot='C:/Users/Admin/hp-world-work/phaseD/qa/final-reg1')
$ErrorActionPreference='Stop'
# Wrappers perform the actual finally cleanup. Audit only this run's ports,
# known browser descendants, and Compose projects; never stop unrelated work.
$listeners=@(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -ge 14400 -and $_.LocalPort -le 14439 } | Select-Object LocalAddress,LocalPort,OwningProcess)
$containerLines=docker ps --format '{{json .}}'
if ($LASTEXITCODE -ne 0) { throw 'Cannot audit Compose cleanup' }
$containers=@($containerLines | ForEach-Object { $_ | ConvertFrom-Json } | Where-Object { $_.Ports -match ':144[0-3][0-9]->' -or $_.Names -match '^hp-final-reg1-' } | Select-Object Names,Ports)
$processes=Get-CimInstance Win32_Process
$recordedChromeIds=@()
foreach($chromeRecord in Get-ChildItem -LiteralPath $EvidenceRoot -Filter 'owned-*-chrome*.json'){
 $recordedChromeIds+=@((Get-Content -Raw -LiteralPath $chromeRecord.FullName | ConvertFrom-Json).ProcessId)
}
$groupRecord=Join-Path $EvidenceRoot 'owned-processes-001.json'
if(Test-Path -LiteralPath $groupRecord){$recordedChromeIds+=@((Get-Content -Raw -LiteralPath $groupRecord | ConvertFrom-Json).chrome.ProcessId)}
$recordedDriverIds=@()
if(Test-Path -LiteralPath $groupRecord){$recordedDriverIds+=@((Get-Content -Raw -LiteralPath $groupRecord | ConvertFrom-Json).drivers.ProcessId)}
$drivers=@($processes | Where-Object { $_.Name -eq 'node.exe' -and $_.ProcessId -in $recordedDriverIds })
$ownedChrome=@($processes | Where-Object { $_.Name -eq 'chrome.exe' -and ($_.ProcessId -in $recordedChromeIds -or $_.ParentProcessId -in $drivers.ProcessId) } | Select-Object ProcessId,ParentProcessId)
$result=@{at=(Get-Date).ToUniversalTime().ToString('o');ports='14400-14439';listeners=$listeners;containers=$containers;ownedChrome=$ownedChrome}
$result | ConvertTo-Json -Depth 5 | Set-Content -Encoding utf8 (Join-Path $EvidenceRoot 'cleanup.json')
if($listeners.Count -or $containers.Count -or $ownedChrome.Count){throw 'Owned QA resources remain; inspect cleanup.json'}
Write-Output 'FINAL-REG1 cleanup audit: no owned listeners, containers or Chrome.'
