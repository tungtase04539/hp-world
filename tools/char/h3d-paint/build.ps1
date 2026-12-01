param([string]$H3d = 'C:/Users/Admin/hp-world-work/char/h3d')
$ErrorActionPreference = 'Stop'
. "$H3d/env.ps1"
if ((Get-PSDrive C).Free -lt 40GB) { throw 'STOP: C: below 40 GiB' }
$nvcc = & "$env:CUDA_HOME/bin/nvcc.exe" --version
if ($LASTEXITCODE -ne 0 -or ($nvcc -join "`n") -notmatch 'release 12\.4,') {
    throw 'Expected local CUDA nvcc 12.4'
}
$nvcc
$vswhere = "${env:ProgramFiles(x86)}/Microsoft Visual Studio/Installer/vswhere.exe"
$vs = & $vswhere -latest -version '[17.0,18.0)' -property installationPath
if (-not $vs) { throw 'Visual Studio 2022 missing' }
# vcvars64 modifies only this build process and its children.
$vcvars = Join-Path $vs 'VC/Auxiliary/Build/vcvars64.bat'
$batch = Join-Path $H3d 'tmp/build-paint.cmd'
@"
@echo off
call "$vcvars"
if errorlevel 1 exit /b 1
set DISTUTILS_USE_SDK=1
set TORCH_CUDA_ARCH_LIST=8.9
set MAX_JOBS=2
cd /d "$H3d/repo/hy3dgen/texgen/differentiable_renderer"
"$H3d/venv/Scripts/python.exe" -m pip install --no-build-isolation --no-deps --no-cache-dir .
if errorlevel 1 exit /b 1
cd /d "$H3d/repo/hy3dgen/texgen/custom_rasterizer"
"$H3d/venv/Scripts/python.exe" -m pip install --no-build-isolation --no-deps --no-cache-dir .
if errorlevel 1 exit /b 1
"$H3d/venv/Scripts/python.exe" -c "import torch, mesh_processor, custom_rasterizer, custom_rasterizer_kernel; print('Paint native imports OK')"
exit /b %errorlevel%
"@ | Set-Content -LiteralPath $batch -Encoding ASCII
& cmd.exe /d /c $batch
if ($LASTEXITCODE -ne 0) { throw "Paint native build failed (exit $LASTEXITCODE); see build log. No compiler version bypass is applied." }
