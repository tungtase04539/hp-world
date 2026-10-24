param([ValidateSet('N1_Nam','N1_Nu')][string]$Character)
$ErrorActionPreference = 'Stop'
if ((Get-PSDrive C).Free -lt 40.1GB) { throw 'STOP: disk reserve for export' }
& 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe' --background --python "$PSScriptRoot/export.py" -- $Character
exit $LASTEXITCODE
