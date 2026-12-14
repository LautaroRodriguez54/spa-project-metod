param([string]$PostgresBin = 'C:\Program Files\PostgreSQL\18\bin', [string]$TemporaryRoot = [IO.Path]::GetTempPath(), [switch]$Mantener, [switch]$E2E, [ValidateRange(1,65535)][int]$ApiPort = 3000, [ValidateRange(1,65535)][int]$FrontendPort = 5173)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $repo 'backend'
$testDir = Join-Path $TemporaryRoot ('sentirse-bien-aislado-' + [guid]::NewGuid().ToString('N'))
$pgCtl = Join-Path $PostgresBin 'pg_ctl.exe'
$started = $false
$apiProcess = $null
$frontendProcess = $null
$oldDatabaseUrl = $env:DATABASE_URL
$oldApiPort = $env:PORT
$oldProxy = $env:SPA_API_PROXY
$oldE2E = $env:SPA_E2E_ISOLATED

function Invoke-Checked([string]$program, [string[]]$arguments) {
  & $program @arguments
  if ($LASTEXITCODE -ne 0) { throw "$program terminó con código $LASTEXITCODE" }
}

try {
  if ($E2E -and $Mantener) { throw 'Usá -E2E o -Mantener, no ambos.' }
  if ($E2E) {
    if ($ApiPort -ne 3000 -and $ApiPort -ne 3001) { throw 'E2E utiliza exclusivamente el puerto API 3001.' }
    if ($FrontendPort -ne 5173 -and $FrontendPort -ne 5174) { throw 'E2E utiliza exclusivamente el puerto frontend 5174.' }
    $ApiPort = 3001; $FrontendPort = 5174
  }
  if ($E2E -or $Mantener) {
    if ($ApiPort -eq $FrontendPort) { throw 'Los puertos de API y frontend deben ser diferentes.' }
    foreach ($port in @($ApiPort, $FrontendPort)) {
      if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "El puerto $port ya está ocupado; la prueba no reutiliza servicios existentes." }
    }
  }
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
    if ($Mantener -or $E2E) {
      if ($ApiPort -eq $FrontendPort) { throw 'Los puertos de API y frontend deben ser diferentes.' }
      foreach ($port in @($ApiPort, $FrontendPort)) {
        if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "El puerto $port ya está ocupado; cerrá la aplicación correspondiente y volvé a intentar." }
      }
      $node = (Get-Command node.exe -ErrorAction Stop).Source
      $env:PORT = "$ApiPort"
      $env:SPA_API_PROXY = "http://127.0.0.1:$ApiPort"
      $apiProcess = Start-Process -FilePath $node -ArgumentList @('--import', 'tsx', 'src/server.ts') -WorkingDirectory $backend -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $testDir 'api.log') -RedirectStandardError (Join-Path $testDir 'api-error.log')
      $frontend = Join-Path $repo 'frontend'
      $frontendProcess = Start-Process -FilePath $node -ArgumentList @('node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', "$FrontendPort", '--strictPort') -WorkingDirectory $frontend -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $testDir 'frontend.log') -RedirectStandardError (Join-Path $testDir 'frontend-error.log')
      $ready = $false
      for ($attempt = 0; $attempt -lt 30; $attempt++) {
        if ($apiProcess.HasExited -or $frontendProcess.HasExited) { throw "No se pudieron iniciar los servicios. Revisá los archivos .log en $testDir" }
        try {
          $apiResponse = Invoke-WebRequest "http://127.0.0.1:$ApiPort/" -UseBasicParsing -TimeoutSec 1
          $frontResponse = Invoke-WebRequest "http://127.0.0.1:$FrontendPort/" -UseBasicParsing -TimeoutSec 1
          if ($apiResponse.StatusCode -eq 200 -and $frontResponse.StatusCode -eq 200) { $ready = $true; break }
        } catch { Start-Sleep -Milliseconds 500 }
      }
      if (-not $ready) { throw "Los servicios no respondieron. Revisá los archivos .log en $testDir" }
      Write-Host "Frontend de prueba: http://127.0.0.1:$FrontendPort/"
      Write-Host "API de prueba: http://127.0.0.1:$ApiPort/"
      Write-Host 'Cuentas ficticias: admin@example.test, trabajador@example.test, cliente@example.test; contraseña: SoloPrueba123!'
      Write-Host 'El acceso, catálogo, reservas y paneles se conectan a esta API aislada.'
      if ($E2E) {
        $env:SPA_E2E_ISOLATED = 'spa_aislado_55443_3001_5174'
        Push-Location $repo
        try { Invoke-Checked 'npx.cmd' @('playwright', 'test', '--config', 'testing/e2e/playwright.config.mjs') }
        finally { Pop-Location }
      } else { Read-Host 'Presioná Enter para detener el entorno aislado' | Out-Null }
    }
  } finally { Pop-Location }
} finally {
  foreach ($process in @($frontendProcess, $apiProcess)) {
    if ($null -ne $process -and -not $process.HasExited) { Stop-Process -Id $process.Id }
  }
  $env:DATABASE_URL = $oldDatabaseUrl
  $env:PORT = $oldApiPort
  $env:SPA_API_PROXY = $oldProxy
  $env:SPA_E2E_ISOLATED = $oldE2E
  if ($started) { & $pgCtl -D $testDir stop -m fast }
  Write-Host "Archivos temporales de la instancia aislada: $testDir"
}
