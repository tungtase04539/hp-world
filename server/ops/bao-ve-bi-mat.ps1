# Owner opt-in only. Apply to individually named secret files, never a user directory or drive.
param([Parameter(Mandatory=$true)][string[]]$Files, [switch]$Xem, [switch]$NoPause)
. "$PSScriptRoot\chung.ps1"
$ErrorActionPreference = 'Stop'
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
try {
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
} finally {
  # Keep success/errors visible for the owner's interactive launch. Automation
  # can opt out explicitly and redirected input must never block a worker.
  if (-not $NoPause) { Wait-Dong }
}
