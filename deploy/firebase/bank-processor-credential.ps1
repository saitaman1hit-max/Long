param(
  [ValidateSet('Create', 'Read')][string]$Action,
  [Parameter(Mandatory=$true)][string]$CredentialPath
)
$ErrorActionPreference = 'Stop'
$taskPath = [IO.Path]::GetFullPath($CredentialPath)
if ($Action -eq 'Create' -and -not [IO.File]::Exists($taskPath)) {
  [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($taskPath)) | Out-Null
  $taskBytes = New-Object byte[] 32
  $taskGenerator = [Security.Cryptography.RandomNumberGenerator]::Create()
  try { $taskGenerator.GetBytes($taskBytes) } finally { $taskGenerator.Dispose() }
  $taskToken = [Convert]::ToBase64String($taskBytes).TrimEnd('=').Replace('+','-').Replace('/','_')
  $taskProtected = ConvertTo-SecureString $taskToken -AsPlainText -Force | ConvertFrom-SecureString
  [IO.File]::WriteAllText($taskPath, $taskProtected, [Text.UTF8Encoding]::new($false))
}
if ($Action -eq 'Read') {
  $taskSecure = Get-Content -LiteralPath $taskPath -Raw | ConvertTo-SecureString
  $taskPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($taskSecure)
  try { [Console]::Write([Runtime.InteropServices.Marshal]::PtrToStringBSTR($taskPointer)) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($taskPointer) }
}
