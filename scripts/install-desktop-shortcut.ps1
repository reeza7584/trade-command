# Creates (or refreshes) the "TRADE COMMAND" shortcut on the current user's
# Desktop. No administrator rights are required.
#
# Usage:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\install-desktop-shortcut.ps1

param(
  [string]$ShortcutName = 'TRADE COMMAND'
)

$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$launcher = Join-Path $projectRoot 'launcher\TradeCommand.vbs'
$icon = Join-Path $projectRoot 'assets\icons\trade-command.ico'
$wscript = Join-Path $env:SystemRoot 'System32\wscript.exe'
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop "$ShortcutName.lnk"

foreach ($required in @($launcher, $icon, $wscript)) {
  if (-not (Test-Path -LiteralPath $required -PathType Leaf)) {
    throw "Required file not found: $required"
  }
}

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $wscript
$shortcut.Arguments = '"' + $launcher + '"'
$shortcut.WorkingDirectory = $projectRoot
$shortcut.IconLocation = "$icon,0"
$shortcut.Description = 'TRADE COMMAND - launch the local app'
$shortcut.WindowStyle = 1
$shortcut.Save()

Write-Output "Desktop shortcut created: $shortcutPath"
