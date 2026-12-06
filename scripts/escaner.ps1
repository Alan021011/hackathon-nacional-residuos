# Arranca el scanner: compila la web, levanta el panel y abre el enlace publico para el celular.
# Uso (en la carpeta del proyecto):   npm run escaner
# Solo en esta compu, sin celular:    npm run escaner -- -SinTunel
param([switch]$SinTunel, [switch]$NoAbrir, [int]$Puerto = 5444)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
$procesos = @()
$archivoEnlace = Join-Path (Get-Location) '.enlace-publico'
Remove-Item $archivoEnlace -ErrorAction SilentlyContinue # un enlace viejo no debe quedar de una sesion anterior

function Falla($texto) { Write-Host "ERROR: $texto" -ForegroundColor Red; exit 1 }

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Falla 'Falta Node.js 20 o mas nuevo. Instalalo desde https://nodejs.org y vuelve a intentar.' }
if (-not (Test-Path node_modules)) { Write-Host 'Instalando dependencias (solo la primera vez)...'; npm.cmd install; if ($LASTEXITCODE) { Falla 'npm install fallo.' } }

Write-Host 'Compilando la web...'
npm.cmd run build | Out-Null
if ($LASTEXITCODE) { Falla 'La compilacion fallo. Corre "npm run build" para ver el error.' }

try {
  $env:PANEL_PORT = "$Puerto"
  $ocupado = Get-NetTCPConnection -LocalPort $Puerto -State Listen -ErrorAction SilentlyContinue
  if ($ocupado) {
    Write-Host "El puerto $Puerto ya esta en uso: se usa el panel que ya esta encendido."
  } else {
    $procesos += Start-Process node -ArgumentList '--disable-warning=ExperimentalWarning', 'server/panel.js' -WindowStyle Hidden -PassThru
    Start-Sleep 3
  }

  if (-not $SinTunel) {
    $cf = $env:CLOUDFLARED
    if (-not $cf -and (Get-Command cloudflared -ErrorAction SilentlyContinue)) { $cf = (Get-Command cloudflared).Source }
    if (-not $cf -and (Test-Path '.herramientas\cloudflared.exe')) { $cf = (Resolve-Path '.herramientas\cloudflared.exe').Path }
    if (-not $cf) { Falla 'Falta cloudflared. Instalalo con:  winget install Cloudflare.cloudflared   (luego cierra y abre la terminal)' }

    # Cloudflare a veces rechaza crear el enlace (error 429): se reintenta.
    $listo = $false
    $log = Join-Path ([IO.Path]::GetTempPath()) 'cachivache-tunel.log'
    for ($i = 1; $i -le 5 -and -not $listo; $i++) {
      Write-Host "Creando el enlace publico (intento $i)..."
      Remove-Item $log -ErrorAction SilentlyContinue
      $t = Start-Process $cf -ArgumentList 'tunnel', '--url', "http://127.0.0.1:$Puerto", '--protocol', 'http2', '--no-autoupdate' -WindowStyle Hidden -PassThru -RedirectStandardError $log
      Start-Sleep 15
      if ($t.HasExited) { Start-Sleep 20 } else { $listo = $true; $procesos += $t }
    }
    if (-not $listo) { Falla 'Cloudflare no creo el enlace. Espera un minuto y vuelve a correr el comando.' }

    # El enlace se lee del registro de cloudflared y se guarda para que el panel lo encuentre sin adivinar.
    $texto = Get-Content $log -Raw -ErrorAction SilentlyContinue
    if ($texto -match 'https://[a-z0-9-]+\.trycloudflare\.com') { Set-Content -Path $archivoEnlace -Value $Matches[0] -NoNewline }
  }

  $url = $null
  for ($i = 0; $i -lt 10 -and -not $url; $i++) {
    try { $url = (Invoke-RestMethod "http://127.0.0.1:$Puerto/api/enlace" -TimeoutSec 5).url } catch {}
    if (-not $url) { Start-Sleep 3 }
  }

  Write-Host ''
  Write-Host "PANEL (en esta compu):  http://localhost:$Puerto/#panel" -ForegroundColor Green
  if ($url) { Write-Host "ENLACE PUBLICO:         $url   (el celular lo abre escaneando el QR del panel)" -ForegroundColor Green }
  elseif (-not $SinTunel) { Write-Host 'No pude leer el enlace publico; recarga el panel en unos segundos.' -ForegroundColor Yellow }
  Write-Host 'Deja esta ventana abierta. Para apagar todo: Ctrl+C.'
  if (-not $NoAbrir) { Start-Process "http://localhost:$Puerto/#panel" }

  while ($true) { Start-Sleep 5 }
} finally {
  Remove-Item $archivoEnlace -ErrorAction SilentlyContinue
  foreach ($p in $procesos) { if ($p -and -not $p.HasExited) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } }
}
