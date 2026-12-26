# Ajandayi Windows oturumu acilinca varsayilan tarayicida acar.
# Kaldirmak icin: acilista-baslat.ps1 -Kaldir
param([switch]$Kaldir)
$ErrorActionPreference = 'Stop'
$link = Join-Path ([Environment]::GetFolderPath('Startup')) 'Gunluk Ajanda.lnk'
if ($Kaldir) {
    if (Test-Path -LiteralPath $link) { Remove-Item -LiteralPath $link }
    Write-Output 'Acilistan kaldirildi.'
    return
}
$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
$shortcut.TargetPath = Join-Path $PSScriptRoot 'ekranlar\ajandam\index.html'
$shortcut.Save()
Write-Output "Acilisa eklendi: $link"
