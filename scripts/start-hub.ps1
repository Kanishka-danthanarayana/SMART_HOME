param(
  [switch]$MockHA,
  [switch]$RealHA
)

$ErrorActionPreference = 'Stop'
$RootDir = Resolve-Path (Join-Path $PSScriptRoot '..')
Set-Location $RootDir

if (-not (Test-Path (Join-Path $RootDir 'dist\index.html'))) {
  Write-Host '[AURA] Building unified app bundle (dist/ + dist/cad/)...' -ForegroundColor Cyan
  npm run build:pages
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

$EnvFile = Join-Path $RootDir '.env'
if (-not (Test-Path $EnvFile)) {
  $ExampleFile = Join-Path $RootDir '.env.example'
  $bytes = New-Object byte[] 24
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $randomToken = [Convert]::ToBase64String($bytes).Replace('+', '').Replace('/', '').Replace('=', '')

  if (Test-Path $ExampleFile) {
    $content = Get-Content $ExampleFile -Raw
    $content = $content.Replace('replace-with-strong-random-secret', $randomToken)
    Set-Content -Path $EnvFile -Value $content -Encoding UTF8
  } else {
    Set-Content -Path $EnvFile -Value "PORT=3000`nDATA_DIR=./data/aura-data`nHARDWARE_PROFILE=laptop_dev`nADMIN_TOKEN=$randomToken`n" -Encoding UTF8
  }
  Write-Host '[AURA] Created .env with a fresh random ADMIN_TOKEN.' -ForegroundColor Green
}

$EnvMap = @{}
foreach ($rawLine in Get-Content $EnvFile) {
  $line = $rawLine.Trim()
  if (-not $line -or $line.StartsWith('#')) { continue }
  $eq = $line.IndexOf('=')
  if ($eq -gt 0) {
    $k = $line.Substring(0, $eq).Trim()
    $v = $line.Substring($eq + 1).Trim().Trim('"').Trim("'")
    $EnvMap[$k] = $v
  }
}

$HasRealHaToken = $EnvMap['HA_TOKEN'] -and ($EnvMap['HA_TOKEN'] -ne 'replace-with-home-assistant-long-lived-token')
$UseRealHa = $RealHA -or (-not $MockHA -and $HasRealHaToken)

$LanIp = (Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias 'Wi-Fi*','Ethernet*' -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -notlike '169.254*' -and $_.IPAddress -ne '127.0.0.1' } |
  Select-Object -First 1 -ExpandProperty IPAddress)

Write-Host ''
Write-Host '=== AURA Smart Home Hub (Laptop Mode) ===' -ForegroundColor Yellow
Write-Host '  3D Customer App : http://localhost:3000/'
Write-Host '  2D CAD Studio   : http://localhost:3000/cad/'
if ($LanIp) {
  Write-Host "  Phone (Wi-Fi)   : http://$LanIp`:3000/?home=kanishka-danthanarayana&app=1" -ForegroundColor Green
}
Write-Host ''

if ($UseRealHa) {
  Write-Host '[AURA] Launching production server against configured Home Assistant (.env)...' -ForegroundColor Cyan
  node server/index.js
} else {
  Write-Host '[AURA] Launching Laptop Hub with built-in Simulator (until real HA_TOKEN is set in .env)...' -ForegroundColor Cyan
  node scripts/dev-mock-hub.mjs
}
