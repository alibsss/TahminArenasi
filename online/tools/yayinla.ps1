# Tahmin Arenası'nı Cloudflare'a yayınlar. YAYINLA.bat tarafından çalıştırılır.
param([string]$NodeBase = "https://nodejs.org/dist/latest-v22.x", [string]$CheckUrl = "", [string]$ApiBase = "https://api.cloudflare.com/client/v4", [switch]$Sessiz)
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
function Say($t, $c = "Cyan") { Write-Host ""; Write-Host $t -ForegroundColor $c }

# Yarıda kapatılan bir yayından kalan, YALNIZCA bu klasördeki araca ait işlemleri kapatır (dosyaları kilitli tutuyorlar).
function StopOld {
  try {
    $nm = (Join-Path $root "node_modules") + [IO.Path]::DirectorySeparatorChar
    Get-CimInstance Win32_Process -ErrorAction Stop | Where-Object {
      ($_.ExecutablePath -and $_.ExecutablePath.StartsWith($nm, [StringComparison]::OrdinalIgnoreCase)) -or
      ($_.Name -eq "node.exe" -and $_.CommandLine -and $_.CommandLine.IndexOf($nm, [StringComparison]::OrdinalIgnoreCase) -ge 0)
    } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 700
  } catch {}
}
function GetToken($wr) {
  $ErrorActionPreference = "Continue"
  $raw = (& node $wr auth token --json 2>$null) -join "`n"
  if ($raw -match '"token"\s*:\s*"([^"]+)"') { return $Matches[1] }
  return $null
}

try {
  # 1) Node.js: kuruluysa onu kullan, değilse bu klasöre taşınabilir kopya indir
  $ok = $false
  if (Get-Command node -ErrorAction SilentlyContinue) {
    $v = (& node -p "process.versions.node.split('.')[0]")
    if ([int]$v -ge 22) { $ok = $true }
  }
  if (-not $ok) {
    $dir = Join-Path $root ".node"
    $found = Get-ChildItem $dir -Directory -Filter "node-*-win-x64" -ErrorAction SilentlyContinue | Where-Object { Test-Path (Join-Path $_.FullName "npx.cmd") } | Select-Object -First 1
    if (-not $found) {
      Say "1/3  Gerekli arac indiriliyor (yaklasik 35 MB)..."
      New-Item -ItemType Directory -Force $dir | Out-Null
      $sumFile = Join-Path $dir "sums.txt"
      Invoke-WebRequest "$NodeBase/SHASUMS256.txt" -OutFile $sumFile -UseBasicParsing
      $m = Select-String -Path $sumFile -Pattern "^([0-9a-f]{64})\s+(node-v[0-9.]+-win-x64\.zip)$" | Select-Object -First 1
      if (-not $m) { throw "Node.js dosyasi bulunamadi." }
      $sum = $m.Matches[0].Groups[1].Value; $name = $m.Matches[0].Groups[2].Value
      $zip = Join-Path $dir $name
      Invoke-WebRequest "$NodeBase/$name" -OutFile $zip -UseBasicParsing
      if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $sum) { Remove-Item $zip; throw "Indirilen dosya dogrulanamadi. Yeniden dene." }
      Expand-Archive $zip -DestinationPath $dir -Force
      Remove-Item $zip
      $found = Get-ChildItem $dir -Directory -Filter "node-*-win-x64" | Select-Object -First 1
    }
    $env:PATH = $found.FullName + [IO.Path]::PathSeparator + $env:PATH
  }

  # Yeni sürümün dosyaları tek pakette geldiyse bu klasöre aç (her paket bir kez)
  $upd = Join-Path $root "guncelleme.zip"
  if (Test-Path $upd) {
    $updMark = Join-Path $root ".guncelleme"
    $h = (Get-FileHash $upd -Algorithm SHA256).Hash
    if (-not ((Test-Path $updMark) -and ((Get-Content $updMark -TotalCount 1) -eq $h))) {
      Say "Yeni surumun dosyalari aciliyor..."
      Expand-Archive $upd -DestinationPath $root -Force
      Set-Content -Path $updMark -Value $h -Encoding ASCII
    }
  }

  # Yeni görsel paketi geldiyse public/kozmetik içine aç
  $pack = Join-Path $root "gorseller.zip"
  if (Test-Path $pack) {
    $packMark = Join-Path $root "public/kozmetik/.paket"
    $h = (Get-FileHash $pack -Algorithm SHA256).Hash
    if (-not ((Test-Path $packMark) -and ((Get-Content $packMark -TotalCount 1) -eq $h))) {
      Say "Gorseller aciliyor..."
      New-Item -ItemType Directory -Force (Join-Path $root "public/kozmetik") | Out-Null
      Expand-Archive $pack -DestinationPath (Join-Path $root "public/kozmetik") -Force
      Set-Content -Path $packMark -Value $h -Encoding ASCII
    }
  }

  # 2) Yayınlama aracı. Bir kez kurulur; .tamam dosyası kurulumun eksiksiz bittiğini gösterir.
  $mark = Join-Path $root "node_modules/.tamam"
  $lock = (Get-FileHash (Join-Path $root "package-lock.json") -Algorithm SHA256).Hash
  StopOld
  if (-not ((Test-Path $mark) -and ((Get-Content $mark -TotalCount 1) -eq $lock))) {
    Say "2/3  Yayinlama araci hazirlaniyor (bir iki dakika surebilir)..."
    $done = $false
    for ($n = 1; $n -le 3 -and -not $done; $n++) {
      & npm.cmd ci --no-audit --no-fund --loglevel=error
      if ($LASTEXITCODE -eq 0) { $done = $true } elseif ($n -lt 3) { Say "Bir dosya mesgul, tekrar deneniyor ($n/2)..." "Yellow"; StopOld; Start-Sleep -Seconds 4 }
    }
    if (-not $done) { throw "Yayinlama araci kurulamadi. Bilgisayari yeniden baslatip YAYINLA.bat dosyasini tekrar calistir." }
    Set-Content -Path $mark -Value $lock -Encoding ASCII
  }

  # 3) Giriş, site adı (yalnızca ilk sefer) ve yayın
  $wr = Join-Path $root "node_modules/wrangler/bin/wrangler.js"
  $env:WRANGLER_SEND_METRICS = "false"
  $env:WRANGLER_NO_SKILLS_UPDATE_PROMPTS = "true"
  $token = GetToken $wr
  if (-not $token) {
    if ($Sessiz) { throw "Cloudflare girisi gerekiyor. YAYINLA.bat dosyasini bir kez calistir." }
    Say "Tarayicida Cloudflare aciliyor. Giris yapip Allow dugmesine bas, sonra buraya don."
    & node $wr login
    $token = GetToken $wr
    if (-not $token) { throw "Cloudflare girisi tamamlanmadi. YAYINLA.bat dosyasini tekrar calistir." }
  }
  $head = @{ Authorization = "Bearer $token" }
  $acc = @((Invoke-RestMethod "$ApiBase/accounts" -Headers $head).result)
  if ($acc.Count -eq 1) {
    $env:CLOUDFLARE_ACCOUNT_ID = $acc[0].id
    $sub = "$ApiBase/accounts/$($acc[0].id)/workers/subdomain"
    $have = $null
    try { $have = (Invoke-RestMethod $sub -Headers $head).result.subdomain } catch {}
    if (-not $have -and $Sessiz) { throw "Site adi henuz secilmemis. YAYINLA.bat dosyasini bir kez calistir." }
    while (-not $have) {
      Say "Oyunun adresi icin bir ad sec. Adres soyle olacak: tahmin-arenasi.SECTIGIN-AD.workers.dev" "Yellow"
      Write-Host "Kucuk harf, rakam ve tire kullan; Turkce harf ve bosluk olmasin."
      $name = "$(Read-Host 'Ad yaz ve Enter tusuna bas (bos birakirsan alibas9013)')".Trim().ToLowerInvariant()
      if (-not $name) { $name = "alibas9013" }
      if ($name -cnotmatch "^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$") { Say "Bu ad uygun degil, baska bir ad yaz." "Red"; continue }
      try {
        $r = Invoke-RestMethod $sub -Method Put -Headers $head -ContentType "application/json" -Body (@{ subdomain = $name } | ConvertTo-Json)
        $have = $r.result.subdomain
      } catch {
        $msg = "$($_.ErrorDetails.Message)"
        if ($msg -match "10031") { Say "Bu ad alinmis, baska bir ad yaz." "Red" }
        else { throw "Site adi kaydedilemedi. Cloudflare cevabi: $msg $($_.Exception.Message)" }
      }
    }
  }
  # Yayından önce hesapların yedeği alınır. Yedek alınamazsa yayın durmaz.
  try { & (Join-Path $PSHOME $(if ($PSVersionTable.PSEdition -eq "Core") { "pwsh" } else { "powershell.exe" })) -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "yedek.ps1") -Zorla } catch {}
  Say "3/3  Yayinlaniyor..."
  $out = Join-Path $root ".yayin.json"
  if (Test-Path $out) { Remove-Item $out -Force }
  $env:WRANGLER_OUTPUT_FILE_PATH = $out
  # Bildirilen sorular sayfasinin gizli anahtari. Bu bilgisayarda uretilir, kaynak koda ve GitHub'a yazilmaz.
  $keyFile = Join-Path $root ".sahip-anahtari.txt"
  $key = if (Test-Path $keyFile) { "$(Get-Content $keyFile -TotalCount 1)".Trim() } else { "" }
  if ($key -cnotmatch "^[0-9a-f]{48}$") {
    $rand = New-Object byte[] 24
    $gen = [Security.Cryptography.RandomNumberGenerator]::Create(); $gen.GetBytes($rand); $gen.Dispose()
    $key = -join ($rand | ForEach-Object { $_.ToString("x2") })
    Set-Content -Path $keyFile -Value $key -Encoding ASCII
  }
  & node $wr deploy --var "SAHIP:$key"
  if ($LASTEXITCODE -ne 0) { throw "Yayinlama tamamlanamadi. Yukaridaki mesaji Claude'a gonder." }

  $url = $null
  if (Test-Path $out) {
    foreach ($line in Get-Content $out) {
      if (-not $line.Trim()) { continue }
      $j = $line | ConvertFrom-Json
      if ($j.type -eq "deploy" -and $j.targets) { $url = @($j.targets | Where-Object { $_ -match "workers\.dev" })[0] }
    }
  }
  $ver = Join-Path $root "yayin-surumu.txt"
  if (Test-Path $ver) { Copy-Item $ver (Join-Path $root ".yayinlanan.txt") -Force }
  if (-not $url) { Say "Yayinlandi. Adresi yukaridaki satirlarda, 'workers.dev' ile biten link." "Green"; exit 0 }
  if ($url -notmatch "^https?://") { $url = "https://$url" }
  Set-Content -Path (Join-Path $root "OYUN-LINKI.txt") -Value $url -Encoding ASCII
  Set-Content -Path (Join-Path $root "SORU-BILDIRIMLERI-LINKI.txt") -Value "$url/s/sahip#$key" -Encoding ASCII

  if ($Sessiz) { Say "OYUN YAYINDA: $url" "Green"; exit 0 }
  Say "Site aciliyor mu diye bakiliyor (yeni adreste birkac dakika surebilir)..."
  $probe = if ($CheckUrl) { $CheckUrl } else { "$url/api/meta" }
  $live = $false
  for ($i = 0; $i -lt 24 -and -not $live; $i++) {
    try { $r = Invoke-RestMethod $probe -TimeoutSec 8; if ($r.count -gt 0) { $live = $true } } catch { Start-Sleep -Seconds 5 }
  }
  if ($live) { Say "OYUN YAYINDA: $url" "Green" } else { Say "Yayinlandi ama adres henuz yanit vermiyor. Birkac dakika sonra ac: $url" "Yellow" }
  Write-Host "Link OYUN-LINKI.txt dosyasina da yazildi."
  try { Start-Process $url } catch {}
} catch {
  Say ("HATA: " + $_.Exception.Message) "Red"
  exit 1
}
