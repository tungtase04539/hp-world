param([ValidateSet('N1_Nam','N1_Nu')][string]$Character)
$ErrorActionPreference = 'Stop'
if ((Get-PSDrive C).Free -lt 38GB) { throw 'STOP: disk reserve for export' }
& 'C:/Users/Admin/hp-world-work/char/h3d/venv/Scripts/python.exe' "$PSScriptRoot/guard.py" --export $Character
exit $LASTEXITCODE
