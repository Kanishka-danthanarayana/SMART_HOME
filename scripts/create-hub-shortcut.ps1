$ErrorActionPreference = 'Stop'
$RootDir = Resolve-Path (Join-Path $PSScriptRoot '..')
$StartScript = Join-Path $RootDir 'scripts\start-hub.ps1'
$IconPath = Join-Path $RootDir 'desktop\assets\icon.ico'

$DesktopPath = [Environment]::GetFolderPath('Desktop')
$ShortcutPath = Join-Path $DesktopPath 'AURA Laptop Hub.lnk'

$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = 'powershell.exe'
$Shortcut.Arguments = "-NoExit -ExecutionPolicy Bypass -File `"$StartScript`""
$Shortcut.WorkingDirectory = "$RootDir"
if (Test-Path $IconPath) {
  $Shortcut.IconLocation = "$IconPath,0"
}
$Shortcut.Description = 'Start AURA Smart Home Laptop Hub (Phone + 3D + CAD on Port 3000)'
$Shortcut.Save()

Write-Host "[SHORTCUT] Created: $ShortcutPath" -ForegroundColor Green
