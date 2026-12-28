# Yeni sürümleri kendiliğinden yayınlar. OTOMATIK-YAYIN-KUR.bat ile kurulur, OTOMATIK-YAYIN-KALDIR.bat ile kaldırılır.
# Yaptığı iki iş: yayin-surumu.txt değişince yayinla.ps1'i, günde bir kez de yedek.ps1'i çalıştırmak.
param([switch]$Kur, [switch]$Kaldir, [int]$Tur = 0, [int]$Ara = 30)
$root = Split-Path -Parent $PSScriptRoot
$ver = Join-Path $root "yayin-surumu.txt"; $done = Join-Path $root ".yayinlanan.txt"; $log = Join-Path $root ".otomatik-yayin.log"
$pid1 = Join-Path $root ".otomatik-yayin.pid"
function Bitir {
  if (Test-Path $pid1) {
    $old = [int](Get-Content $pid1 -TotalCount 1)
    $p = Get-Process -Id $old -ErrorAction SilentlyContinue
    if ($p -and $p.ProcessName -match "powershell|pwsh") { Stop-Process -Id $old -Force -ErrorAction SilentlyContinue }
    Remove-Item $pid1 -Force
  }
}
if ($Kur -or $Kaldir) {
  $lnk = Join-Path ([Environment]::GetFolderPath("Startup")) "Tahmin Arenasi Otomatik Yayin.lnk"
  Bitir
  if ($Kaldir) { if (Test-Path $lnk) { Remove-Item $lnk -Force }; Write-Host "Otomatik yayin kaldirildi."; exit 0 }
  $ps = Join-Path $PSHOME "powershell.exe"
  $arg = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Minimized -File `"$PSCommandPath`""
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
  $s.TargetPath = $ps; $s.Arguments = $arg; $s.WorkingDirectory = $root; $s.WindowStyle = 7; $s.Save()
  Start-Process $ps -ArgumentList $arg -WindowStyle Minimized
  Write-Host "Otomatik yayin kuruldu ve basladi. Bilgisayar her acildiginda kendiliginden calisir." -ForegroundColor Green
  Write-Host "Kaldirmak icin OTOMATIK-YAYIN-KALDIR.bat dosyasina cift tikla."
  exit 0
}
Set-Content $pid1 $PID -Encoding ASCII
try { $Host.UI.RawUI.WindowTitle = "Tahmin Arenasi - Otomatik yayin (kapatma)" } catch {}
Write-Host "Tahmin Arenasi otomatik yayin calisiyor. Bu pencere simge durumunda kalabilir."
$last = ""; $fail = 0; $i = 0; $yedekAt = Get-Date
while ($Tur -eq 0 -or $i -lt $Tur) {
  $i++
  $v = if (Test-Path $ver) { "$(Get-Content $ver -TotalCount 1)".Trim() } else { "" }
  $d = if (Test-Path $done) { "$(Get-Content $done -TotalCount 1)".Trim() } else { "" }
  if ($v -ne $last) { $fail = 0; $last = $v }
  if ($v -and $v -ne $d -and $fail -lt 3) {
    Start-Sleep -Seconds ([Math]::Min(10, $Ara))          # dosyaların kopyalanması bitsin
    Write-Host "$(Get-Date -Format 'dd.MM HH:mm') $v yayinlaniyor..."
    & (Join-Path $PSHOME $(if ($PSVersionTable.PSEdition -eq "Core") { "pwsh" } else { "powershell.exe" })) -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "yayinla.ps1") -Sessiz
    $ok = $LASTEXITCODE -eq 0
    if (-not $ok) { $fail++ }
    Add-Content $log "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $v $(if ($ok) { 'yayinlandi' } else { "hata $fail" })" -Encoding ASCII
  }
  # Günde bir yedek. İnternet yoksa yarım saat sonra yeniden dener.
  if ((Get-Date) -ge $yedekAt) {
    & (Join-Path $PSHOME $(if ($PSVersionTable.PSEdition -eq "Core") { "pwsh" } else { "powershell.exe" })) -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "yedek.ps1")
    $yedekAt = (Get-Date).AddMinutes(30)
  }
  Start-Sleep -Seconds $Ara
}
