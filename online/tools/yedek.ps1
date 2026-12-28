# Bütün hesapların yedeğini "yedekler" klasörüne indirir. Günde bir kez yeterlidir; son 30 yedek saklanır.
# Dosyada telefon numaraları bulunur, kimseyle paylaşma. Bu klasör GitHub'a gönderilmez.
param([switch]$Zorla)
$ProgressPreference = "SilentlyContinue"
$root = Split-Path -Parent $PSScriptRoot
$link = Join-Path $root "OYUN-LINKI.txt"; $keyFile = Join-Path $root ".sahip-anahtari.txt"; $dir = Join-Path $root "yedekler"
if (-not ((Test-Path $link) -and (Test-Path $keyFile))) { exit 0 }
$file = Join-Path $dir ("yedek-" + (Get-Date -Format "yyyy-MM-dd") + ".ndjson")
if ((Test-Path $file) -and -not $Zorla) { exit 0 }
$tmp = "$file.yarim"
try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  New-Item -ItemType Directory -Force $dir | Out-Null
  $url = "$(Get-Content $link -TotalCount 1)".Trim(); $key = "$(Get-Content $keyFile -TotalCount 1)".Trim()
  Invoke-WebRequest "$url/api/sahip/yedek" -Headers @{ "x-sahip" = $key } -OutFile $tmp -UseBasicParsing -TimeoutSec 300 -ErrorAction Stop
  # Son satır yedeğin eksiksiz indiğini gösterir; yarım kalan dosya eskisinin yerine geçmez.
  if ("$(Get-Content $tmp -Tail 1)" -notmatch '"son":true') { throw "Yedek yarim kaldi." }
  Move-Item $tmp $file -Force
  Get-ChildItem $dir -Filter "yedek-*.ndjson" | Sort-Object Name -Descending | Select-Object -Skip 30 | Remove-Item -Force
  Write-Host "Yedek alindi: $file"
  exit 0
} catch {
  if (Test-Path $tmp) { Remove-Item $tmp -Force }
  Write-Host "Yedek alinamadi: $($_.Exception.Message)" -ForegroundColor Yellow
  exit 1
}
