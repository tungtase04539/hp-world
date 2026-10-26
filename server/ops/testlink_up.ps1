param([switch]$Tunnel)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$repo = 'C:/Users/Admin/hp-world-work/phaseD/testlink-mp'
$compose = Join-Path $repo 'server/docker-compose.testlink.yml'
$runtime = 'C:/Users/Admin/.hp-testlink/compose.env'
function Invoke-Compose {
    param([string[]]$Arguments)
    & docker compose --project-name hp-testlink --env-file $runtime -f $compose @Arguments
    if ($LASTEXITCODE -ne 0) { throw "hp-testlink Compose failed ($LASTEXITCODE): $($Arguments -join ' ')" }
}
if (!(Test-Path -LiteralPath $runtime -PathType Leaf)) { throw 'Missing local runtime; run node tools/qa/testlink_prepare.mjs from testlink-mp first.' }
if (!(Test-Path -LiteralPath 'C:/Users/Admin/.cloudflare/realtime.json' -PathType Leaf)) { throw 'Missing Cloudflare Realtime secret file.' }
if ($Tunnel -and !(Test-Path -LiteralPath 'C:/Users/Admin/.cloudflare/tunnel_token.txt' -PathType Leaf)) { throw 'Tunnel token file is missing. Claude must fetch it privately; tunnel was not started.' }
if ($Tunnel -and (Get-Item -LiteralPath 'C:/Users/Admin/.cloudflare/tunnel_token.txt').Length -eq 0) { throw 'Tunnel token file is empty; tunnel was not started.' }
Invoke-Compose -Arguments @('config','--quiet')
Invoke-Compose -Arguments @('up','-d','db','migrate','game','web')
$ready = $false
for ($attempt = 0; $attempt -lt 90; $attempt++) {
    try {
        $health = Invoke-RestMethod 'http://127.0.0.1:12041/healthz' -TimeoutSec 3
        $web = Invoke-RestMethod 'http://127.0.0.1:12040/version.json' -TimeoutSec 3
        if ($health.ok -and $health.build -eq $web.sha) { $ready = $true; break }
    } catch { }
    Start-Sleep -Seconds 1
}
if (!$ready) { throw 'Timed out waiting for hp-testlink health/web. Inspect docker compose logs with the same env/compose files. Tunnel was not started.' }
if ($Tunnel) { Invoke-Compose -Arguments @('--profile','tunnel','up','-d','cloudflared') }
Write-Host "hp-testlink READY; build=$($health.build); tunnel requested=$($Tunnel.IsPresent)"
Write-Host 'Local multiplayer: http://127.0.0.1:12040/?server=ws%3A%2F%2F127.0.0.1%3A12041'
