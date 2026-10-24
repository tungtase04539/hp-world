# Owner opt-in only. Apply to individually named secret files, never a user directory or drive.
param([Parameter(Mandatory=$true)][string[]]$Files, [switch]$Xem)
$ErrorActionPreference = 'Stop'
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
foreach ($file in $Files) {
  $resolved = (Resolve-Path -LiteralPath $file).Path
  if (-not (Test-Path -LiteralPath $resolved -PathType Leaf)) { throw 'Only individual files allowed' }
  if ($Xem) { Write-Output ('Restrict file to ' + $identity + ': ' + $resolved); continue }
  $acl = New-Object System.Security.AccessControl.FileSecurity
  $acl.SetAccessRuleProtection($true,$false)
  $rule = New-Object System.Security.AccessControl.FileSystemAccessRule($identity,'FullControl','Allow')
  $acl.AddAccessRule($rule)
  Set-Acl -LiteralPath $resolved -AclObject $acl
}
