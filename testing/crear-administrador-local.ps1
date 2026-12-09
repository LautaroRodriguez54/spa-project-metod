$ErrorActionPreference = 'Stop'
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$backend = Join-Path (Split-Path -Parent $PSScriptRoot) 'backend'
$nombre = Read-Host 'Nombre'
$apellido = Read-Host 'Apellido'
$email = Read-Host 'Email'
$secret = Read-Host 'Contraseña (mínimo 12 caracteres; no se mostrará)' -AsSecureString
$pointer = [IntPtr]::Zero
try {
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
  $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  $inputData = @{ nombre = $nombre; apellido = $apellido; email = $email; password = $password } | ConvertTo-Json -Compress
  Push-Location $backend
  try {
    $inputData | node --import tsx scripts/crear-administrador-local.mjs
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear el administrador.' }
  } finally { Pop-Location }
} finally {
  if ($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
  $password = $null
  $inputData = $null
  $secret.Dispose()
}
