$ErrorActionPreference = 'Stop'
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$backend = Join-Path (Split-Path -Parent $PSScriptRoot) 'backend'
$email = Read-Host 'Correo del administrador'
$first = Read-Host 'Nueva contraseña (mínimo 12 caracteres; no se mostrará)' -AsSecureString
$second = Read-Host 'Repetí la contraseña' -AsSecureString
$p1 = [IntPtr]::Zero
$p2 = [IntPtr]::Zero
try {
  $p1 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($first)
  $p2 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($second)
  $data = @{ email = $email; password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p1); confirmation = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p2) } | ConvertTo-Json -Compress
  Push-Location $backend
  try {
    $data | node --import tsx scripts/restablecer-admin-local.mjs
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo actualizar la contraseña.' }
  } finally { Pop-Location }
} finally {
  if ($p1 -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p1) }
  if ($p2 -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p2) }
  $data = $null
  $first.Dispose()
  $second.Dispose()
}
