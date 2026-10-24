param([string]$H3d = 'C:/Users/Admin/hp-world-work/char/h3d')
$ErrorActionPreference = 'Stop'
if ($H3d -ne 'C:/Users/Admin/hp-world-work/char/h3d') {
    throw 'Update env.ps1 paths before installing into a relocated H3d directory'
}
$env:MAMBA_ROOT_PREFIX = "$H3d/mamba"
$env:TMP = "$H3d/tmp"
$env:TEMP = $env:TMP
New-Item -ItemType Directory -Force $env:TMP | Out-Null
if ((Get-PSDrive C).Free -lt 40GB) { throw 'STOP: C: below 40 GiB' }
# Official mamba-org bootstrap endpoint; no installer, elevation or activation.
$mamba = "$H3d/tmp/Library/bin/micromamba.exe"
if (-not (Test-Path $mamba)) {
    Invoke-WebRequest 'https://micro.mamba.pm/api/micromamba/win-64/latest' -OutFile "$H3d/tmp/micromamba.tar.bz2"
    & tar -xjf "$H3d/tmp/micromamba.tar.bz2" -C "$H3d/tmp" Library/bin/micromamba.exe
    if ($LASTEXITCODE -ne 0) { throw 'micromamba extraction failed' }
}
if (Test-Path "$H3d/cuda124/conda-meta/history") {
    throw 'CUDA prefix already exists; inspect it before changing it'
}
if ((Get-PSDrive C).Free -lt 40GB) { throw 'STOP: C: below 40 GiB' }
& $mamba create -y --no-rc -p "$H3d/cuda124" --override-channels -c nvidia/label/cuda-12.4.1 'cuda-toolkit=12.4'
if ($LASTEXITCODE -ne 0) {
    Write-Warning 'Full toolkit failed; inspect log. Installing official compiler/development packages without optional Nsight tools.'
    & $mamba install -y --no-rc -p "$H3d/cuda124" --override-channels -c nvidia/label/cuda-12.4.1 'cuda-libraries-dev=12.4.1' 'cuda-compiler=12.4.1'
    if ($LASTEXITCODE -ne 0) { throw 'CUDA compiler/development installation failed' }
}
& "$H3d/cuda124/bin/nvcc.exe" --version
if ($LASTEXITCODE -ne 0) { throw 'nvcc verification failed' }
# All environment changes are confined to the caller process.
$envFile = "$H3d/env.ps1"
if (-not (Test-Path $envFile)) { throw 'Existing h3d/env.ps1 is required' }
# The checked-in snapshot documents the exact environment for this worktree.
# For a relocated H3d directory, update the snapshot paths before copying it.
Copy-Item -LiteralPath "$PSScriptRoot/env.ps1" -Destination $envFile
& "$H3d/venv/Scripts/python.exe" -m pip install --no-cache-dir pybind11==2.13.6 ninja==1.11.1.3
if ($LASTEXITCODE -ne 0) { throw 'Build prerequisites failed' }
