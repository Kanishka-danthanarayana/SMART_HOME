$ErrorActionPreference = 'Stop'
$RootDir = Resolve-Path (Join-Path $PSScriptRoot '..')
$PortableExe = Join-Path $RootDir 'desktop\release\AURA-Smart-Home-Studio.exe'
$UnpackedExe = Join-Path $RootDir 'desktop\release\win-unpacked\AURA Smart Home Studio.exe'
$IconPath = Join-Path $RootDir 'desktop\assets\icon.ico'

$TargetExe = if (Test-Path $UnpackedExe) { $UnpackedExe } elseif (Test-Path $PortableExe) { $PortableExe } else { $null }
if (-not $TargetExe) {
  throw 'Desktop executable not found. Run npm run desktop:build first.'
}

$DesktopPath = [Environment]::GetFolderPath('Desktop')
$ShortcutPath = Join-Path $DesktopPath 'AURA Smart Home Studio.lnk'

$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $TargetExe
$Shortcut.WorkingDirectory = (Split-Path $TargetExe -Parent)
if (Test-Path $IconPath) {
  $Shortcut.IconLocation = "$IconPath,0"
}
$Shortcut.Description = 'AURA Smart Home Studio — 2D CAD, 3D Digital Twin & Intel Hub Deploy'
$Shortcut.Save()

Write-Host "[SHORTCUT] Created: $ShortcutPath -> $TargetExe" -ForegroundColor Green
