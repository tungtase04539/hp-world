Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$script:ProdRoot = 'C:/Users/Admin/.hp-prod'
$script:ProdEnv = Join-Path $script:ProdRoot 'compose.env'
$script:ProdCompose = Join-Path $script:ProdRoot 'compose.prod.yml'
$script:SavedEnv = @{}
$script:OperationLock = $null

function Invoke-Checked {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Command failed ($LASTEXITCODE): $Program" }
}
function Set-ProdEnv {
    param([string]$Name, [string]$Value)
    if (!$script:SavedEnv.ContainsKey($Name)) { $script:SavedEnv[$Name] = [Environment]::GetEnvironmentVariable($Name, 'Process') }
    [Environment]::SetEnvironmentVariable($Name, $Value, 'Process')
}
function Open-ProdContext {
    param([string]$RepoPath, [bool]$Execute)
    if ($Execute -and ($env:HPW_NO_DEPLOY -eq '1' -or $env:HPW_NO_PROD -eq '1')) { throw 'Production execution is forbidden in this agent environment; run from the authorized operator shell.' }
    if (!(Test-Path -LiteralPath $script:ProdEnv)) { throw 'Missing private config: run node server/ops/prod-config.mjs prepare first.' }
    $script:OperationLock = [IO.File]::Open((Join-Path $script:ProdRoot 'operation.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
    foreach ($line in [IO.File]::ReadAllLines($script:ProdEnv)) {
        if ($line -match "^([A-Z_]+)='([^']*)'$" ) { Set-ProdEnv $Matches[1] $Matches[2] }
        elseif ($line.Trim() -and !$line.StartsWith('#')) { throw 'Invalid private env file syntax' }
    }
    Invoke-Checked node @((Join-Path $RepoPath 'server/ops/prod-config.mjs'), 'check')
    Invoke-Checked docker @('compose','version')
}
function Close-ProdContext {
    foreach ($name in $script:SavedEnv.Keys) { [Environment]::SetEnvironmentVariable($name, $script:SavedEnv[$name], 'Process') }
    if ($script:OperationLock) { $script:OperationLock.Dispose() }
}
function Invoke-ProdCompose {
    param([string[]]$ComposeArguments)
    Invoke-Checked docker (@('compose','--project-name','phocang-prod','--env-file',$script:ProdEnv,'--file',$script:ProdCompose,'--profile','tunnel') + $ComposeArguments)
}
function Stop-ProdService {
    param([string]$Service)
    # Emergency stop must work even when a secret/env file is missing.
    $ids = @(& docker ps -q --filter 'label=com.docker.compose.project=phocang-prod' --filter "label=com.docker.compose.service=$Service")
    if ($LASTEXITCODE -ne 0) { throw "Cannot locate production service: $Service" }
    if ($ids.Count) { Invoke-Checked docker (@('stop','--time','45') + $ids) }
}
function Set-ReleaseImage {
    param([string]$Image,[string]$Build)
    Set-ProdEnv 'HPMP_IMAGE' $Image
    Set-ProdEnv 'HPMP_BUILD' $Build
}
function Get-ReleaseSnapshot {
    param([string]$RepoPath,[string]$Commit)
    $destination = Join-Path $script:ProdRoot "releases/$Commit"
    $ready = Join-Path $destination 'release-ready.json'
    if (!(Test-Path -LiteralPath $ready)) {
        if (Test-Path -LiteralPath $destination) { throw 'Partial release directory exists; inspect it and use a fresh destination before retrying.' }
        New-Item -ItemType Directory -Path $destination | Out-Null
        $archive = Join-Path $script:ProdRoot "releases/$Commit.tar"
        # Export only the server build inputs; the repository also has gigabytes of
        # historical web assets which are unrelated to this Docker image.
        Invoke-Checked git @('-C',$RepoPath,'archive','--format=tar',"--output=$archive",$Commit,'server','js','content/dot3q','content/tour','content/talent','css/talent.css','assets/talent') | Out-Host
        Invoke-Checked (Join-Path $env:SystemRoot 'System32/tar.exe') @('-xf',$archive,'-C',$destination) | Out-Host
        # Administrative tooling overlay only. Dockerfile whitelist excludes scripts,
        # so the runtime image remains exactly the selected tonghop commit.
        foreach ($name in @('supabase-provision.mjs','migration-plan.mjs')) {
            Copy-Item -LiteralPath (Join-Path $RepoPath "server/scripts/$name") -Destination (Join-Path $destination "server/scripts/$name")
        }
        Push-Location (Join-Path $destination 'server')
        try { Invoke-Checked npm.cmd @('ci','--ignore-scripts','--no-audit','--no-fund') | Out-Host } finally { Pop-Location }
        @{sha=$Commit; adminToolingOverlay=@('supabase-provision.mjs','migration-plan.mjs')} | ConvertTo-Json | Set-Content -Encoding UTF8 -LiteralPath $ready
    }
    return $destination
}
function Wait-PrivateHealth {
    Invoke-ProdCompose @('exec','-T','game','node','-e',"fetch('http://127.0.0.1:9100/healthz').then(r=>r.json()).then(h=>{if(!h.ok||h.build!==process.env.HPMP_BUILD)process.exit(1);console.log(JSON.stringify({ok:h.ok,build:h.build,ccu:h.ccu,db:h.db}))}).catch(()=>process.exit(1))")
    Invoke-ProdCompose @('exec','-T','game','node','--input-type=module','-e',"const {createDb}=await import('./src/db/db.js');const {verifyMigrations}=await import('./src/db/migrate.js');const db=await createDb({driver:'pg',schema:'game',urlFile:process.env.DB_URL_FILE,caFile:process.env.DB_CA_FILE,poolMax:1,backgroundOnly:true});try{const r=await verifyMigrations(db);console.log(JSON.stringify({databaseReady:true,current:r.current}));}finally{await db.close();}")
}
function Wait-PublicHealth {
    param([string]$Build)
    $deadline = [DateTime]::UtcNow.AddSeconds(120)
    do {
        try {
            $h = Invoke-RestMethod 'https://play.phocang.app/healthz' -TimeoutSec 10
            if ($h.ok -and $h.build -eq $Build) { Write-Host "Public health/build OK: $Build"; return }
        } catch { }
        Start-Sleep -Seconds 3
    } while ([DateTime]::UtcNow -lt $deadline)
    throw 'Public play.phocang.app health/build failed; tunnel will remain stopped.'
}
