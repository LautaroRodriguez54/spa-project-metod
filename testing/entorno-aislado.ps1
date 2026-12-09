param([string]$PostgresBin = 'C:\Program Files\PostgreSQL\18\bin', [string]$TemporaryRoot = [IO.Path]::GetTempPath(), [switch]$Mantener)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $repo 'backend'
$testDir = Join-Path $TemporaryRoot ('sentirse-bien-aislado-' + [guid]::NewGuid().ToString('N'))
$pgCtl = Join-Path $PostgresBin 'pg_ctl.exe'
$started = $false
$apiProcess = $null
$frontendProcess = $null
$oldDatabaseUrl = $env:DATABASE_URL

function Invoke-Checked([string]$program, [string[]]$arguments) {
  & $program @arguments
  if ($LASTEXITCODE -ne 0) { throw "$program terminó con código $LASTEXITCODE" }
}

try {
  if (-not (Test-Path -LiteralPath $pgCtl)) { throw 'No se encontró PostgreSQL. Indicá su carpeta bin mediante -PostgresBin.' }
  New-Item -ItemType Directory -Path $testDir | Out-Null
  Write-Host "Instancia aislada temporal: $testDir"
  Invoke-Checked (Join-Path $PostgresBin 'initdb.exe') @('-D', $testDir, '-U', 'spa_pruebas', '-A', 'trust', '--no-locale', '--encoding=UTF8')
  Invoke-Checked $pgCtl @('-D', $testDir, '-l', (Join-Path $testDir 'server.log'), '-o', '-h 127.0.0.1 -p 55443', 'start')
  $started = $true
  Invoke-Checked (Join-Path $PostgresBin 'createdb.exe') @('-h', '127.0.0.1', '-p', '55443', '-U', 'spa_pruebas', 'spa_aislado')
  $env:DATABASE_URL = 'postgresql://spa_pruebas@127.0.0.1:55443/spa_aislado'
  Push-Location $backend
  try {
    Write-Host 'Aplicando las migraciones a la base vacía aislada...'
    Invoke-Checked 'npx.cmd' @('prisma', 'db', 'migrate', '--db', $env:DATABASE_URL, '--yes')
    Invoke-Checked 'npx.cmd' @('prisma', 'db', 'verify', '--db', $env:DATABASE_URL)
    Write-Host 'Probando el flujo de la API con datos ficticios...'
    Invoke-Checked 'npx.cmd' @('tsx', 'scripts/verificar-entorno.mjs')
    if ($Mantener) {
      foreach ($port in @(3000, 5173)) {
        if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "El puerto $port ya está ocupado; cerrá la aplicación correspondiente y volvé a intentar." }
      }
      $node = (Get-Command node.exe -ErrorAction Stop).Source
      $apiProcess = Start-Process -FilePath $node -ArgumentList @('--import', 'tsx', 'src/server.ts') -WorkingDirectory $backend -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $testDir 'api.log') -RedirectStandardError (Join-Path $testDir 'api-error.log')
      $frontend = Join-Path $repo 'frontend'
      $frontendProcess = Start-Process -FilePath $node -ArgumentList @('node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--strictPort') -WorkingDirectory $frontend -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $testDir 'frontend.log') -RedirectStandardError (Join-Path $testDir 'frontend-error.log')
      $ready = $false
      for ($attempt = 0; $attempt -lt 30; $attempt++) {
        if ($apiProcess.HasExited -or $frontendProcess.HasExited) { throw "No se pudieron iniciar los servicios. Revisá los archivos .log en $testDir" }
        try {
          $apiResponse = Invoke-WebRequest 'http://127.0.0.1:3000/' -UseBasicParsing -TimeoutSec 1
          $frontResponse = Invoke-WebRequest 'http://127.0.0.1:5173/' -UseBasicParsing -TimeoutSec 1
          if ($apiResponse.StatusCode -eq 200 -and $frontResponse.StatusCode -eq 200) { $ready = $true; break }
        } catch { Start-Sleep -Milliseconds 500 }
      }
      if (-not $ready) { throw "Los servicios no respondieron. Revisá los archivos .log en $testDir" }
      Write-Host 'Frontend de prueba: http://127.0.0.1:5173/'
      Write-Host 'API de prueba: http://127.0.0.1:3000/'
      Write-Host 'Cuentas ficticias: admin@example.test, trabajador@example.test, cliente@example.test; contraseña: SoloPrueba123!'
      Write-Host 'El frontend sigue usando datos simulados y todavía no se conecta a esta API.'
      Read-Host 'Presioná Enter para detener el entorno aislado' | Out-Null
    }
  } finally { Pop-Location }
} finally {
  foreach ($process in @($frontendProcess, $apiProcess)) {
    if ($null -ne $process -and -not $process.HasExited) { Stop-Process -Id $process.Id }
  }
  $env:DATABASE_URL = $oldDatabaseUrl
  if ($started) { & $pgCtl -D $testDir stop -m fast }
  Write-Host "Archivos temporales de la instancia aislada: $testDir"
}
