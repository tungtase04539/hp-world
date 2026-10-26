param()
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$compose = 'C:/Users/Admin/hp-world-work/phaseD/testlink-mp/server/docker-compose.testlink.yml'
$runtime = 'C:/Users/Admin/.hp-testlink/compose.env'
if (!(Test-Path -LiteralPath $runtime -PathType Leaf)) { throw 'Missing hp-testlink compose.env; refusing to guess project configuration.' }
& docker compose --project-name hp-testlink --env-file $runtime -f $compose --profile tunnel down --remove-orphans
if ($LASTEXITCODE -ne 0) { throw "hp-testlink down failed ($LASTEXITCODE)" }
Write-Host 'hp-testlink stopped; PostgreSQL and game data volumes retained.'
