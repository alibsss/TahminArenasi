# Oyunu Windows'ta açar, marketi ve bir turu gerçek düğmelerle dener. Yalnızca GitHub derleme makinesinde çalışır.
param([string]$Exe, [string]$Server = "http://localhost:8799", [string]$Out = "ekran-goruntuleri")
$ErrorActionPreference = "Stop"
if (-not $env:GITHUB_ACTIONS) { throw "Bu test oyuncu dosyalarını örnek veriyle değiştirir; yalnızca GitHub Actions üzerinde çalıştırılabilir." }
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms, System.Drawing
Add-Type @"
using System;using System.Runtime.InteropServices;
public static class Win { [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint a,uint b,IntPtr c,uint d); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); }
"@
[void][Win]::SystemParametersInfo(0x1043, 0, [IntPtr]1, 3)
try { Set-DisplayResolution -Width 1920 -Height 1080 -Force } catch { Write-Host "Çözünürlük değişmedi: $_" }
New-Item -ItemType Directory -Force $Out | Out-Null
$data = Join-Path $env:APPDATA "TahminArenasi"; New-Item -ItemType Directory -Force $data | Out-Null
function Put($n, $t) { [IO.File]::WriteAllText((Join-Path $data $n), $t) }
function Get-Data($n) { Get-Content (Join-Path $data $n) -Raw -Encoding utf8 | ConvertFrom-Json }
# 1.3 biçiminde eski kayıt: satıştan kalkan ürünler, eski fiyatlar, ClaimedSets alanı yok
Put "player_names.json" '["ALİ","OKTAY"]'
Put "player_wallets.json" '{"ALİ":6000,"OKTAY":200}'
Put "player_rewards.json" '{"ALİ":["+10 SANİYE"]}'
Put "player_profiles.json" '{"ALİ":{"AvatarId":"av20","FrameId":"fr25","EffectId":"ef03","AvatarIcon":"💎","CustomAvatarPath":null,"Owned":["av00","fr00","ef00","av20","fr25","ef03"]},"OKTAY":{"AvatarId":"av00","FrameId":"fr00","EffectId":"ef00","AvatarIcon":"🙂","CustomAvatarPath":null,"Owned":["av00","fr00","ef00"]}}'

$env:TAHMIN_SUNUCU = $Server
$phone = Join-Path $PSScriptRoot "telefon.mjs"
function Phone { $o = & node $phone $Server @args; if ($LASTEXITCODE) { Shot "HATA"; throw "Telefon denemesi başarısız: $args" }; $o | Select-Object -First 1 | ConvertFrom-Json }
Put "questions.json" '[{"c":"Ülkeler","q":"Rwanda kaç ülkeyle kara sınırı paylaşır?","a":4}]'
$proc = Start-Process $Exe -PassThru
$A = [System.Windows.Automation.AutomationElement]; $T = [System.Windows.Automation.TreeScope]
function Cond($prop, $v) { New-Object System.Windows.Automation.PropertyCondition($prop, $v) }
function Wins { $A::RootElement.FindAll($T::Descendants, (New-Object System.Windows.Automation.AndCondition((Cond $A::ProcessIdProperty $proc.Id), (Cond $A::ControlTypeProperty ([System.Windows.Automation.ControlType]::Window))))) }
function Find-El($name, $sec = 20, $type = $null) {
  $end = (Get-Date).AddSeconds($sec)
  do {
    if ($proc.HasExited) { throw "Oyun kapandı (kod $($proc.ExitCode)). Aranan: $name" }
    foreach ($w in Wins) {
      $c = Cond $A::NameProperty $name; if ($type) { $c = New-Object System.Windows.Automation.AndCondition($c, (Cond $A::ControlTypeProperty $type)) }
      $e = $w.FindFirst($T::Descendants, $c); if ($e) { return $e }
    }
    Start-Sleep -Milliseconds 250
  } while ((Get-Date) -lt $end)
  Shot "HATA"; foreach ($w in $A::RootElement.FindAll($T::Children, [System.Windows.Automation.Condition]::TrueCondition)) { Write-Host "  pencere: [$($w.Current.Name)] $($w.Current.ClassName) pid $($w.Current.ProcessId)" }
  foreach ($w in Wins) { foreach ($b in $w.FindAll($T::Descendants, (Cond $A::ControlTypeProperty ([System.Windows.Automation.ControlType]::Button)))) { Write-Host "  düğme: [$($b.Current.Name)] $($b.Current.AutomationId)" } }
  throw "Bulunamadı: $name"
}
function Click($name) { (Find-El $name 20 ([System.Windows.Automation.ControlType]::Button)).GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke(); Start-Sleep -Milliseconds 900 }
function Shot($n) {
  $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height; $g = [System.Drawing.Graphics]::FromImage($i)
  $g.CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save((Join-Path (Resolve-Path $Out) "$n.png")); $g.Dispose()
  $s = New-Object System.Drawing.Bitmap $i, 1280, ([int](1280 * $i.Height / $i.Width)); $m = New-Object IO.MemoryStream; $s.Save($m, [System.Drawing.Imaging.ImageFormat]::Jpeg)
  Write-Host ("GORSEL|$n|" + [Convert]::ToBase64String($m.ToArray())); $s.Dispose(); $i.Dispose()
}
# Oda ekranı gerçekten çizilmiş mi: orta bölgede çok sayıda farklı renk olmalı
function Painted($what) {
  for ($z = 0; $z -lt 12; $z++) {
    $i = New-Object System.Drawing.Bitmap 900, 600; $g = [System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(480, 200, 0, 0, $i.Size); $set = @{}
    for ($x = 0; $x -lt 900; $x += 6) { for ($y = 0; $y -lt 600; $y += 6) { $set[$i.GetPixel($x, $y).ToArgb()] = 1 } }; $g.Dispose(); $i.Dispose()
    if ($set.Count -gt 150) { Write-Host "GEÇTİ: $what görünüyor ($($set.Count) renk)"; return }; Start-Sleep 1
  }
  Shot "HATA"; throw "HATA $what boş ($($set.Count) renk)"
}
function Same($what, $got, $want) { if ("$got" -ne "$want") { Shot "HATA"; throw "HATA $what : beklenen $want, gelen $got" }; Write-Host "GEÇTİ: $what ($got)" }

try {
  [void](Find-El "Tekli oyna" 60); Start-Sleep 3; [void][Win]::SetForegroundWindow($proc.MainWindowHandle); Shot "01-giris"
  $qs = Get-Data "questions.json"; if (@($qs | Where-Object { $_.q -match "^(Rwanda|Ivory Coast|Chad) " }).Count) { throw "İngilizce ülke adı kaldı" }; Same "eski soru dosyası Türkçeleşti, tekrar yok" @($qs | Where-Object { $_.q -like "Ruanda kaç ülkeyle*" }).Count 1
  $p = Get-Data "player_profiles.json"; Same "eski avatar korunuyor" $p.ALİ.AvatarId "av20"; Same "eski ürün sayısı korunuyor" @($p.ALİ.Owned).Count 6
  Click "Tahmin Market"; [void](Find-El "Günün vitrini"); Start-Sleep 1; Shot "02-vitrin"
  Click "Avatarlar"; [void](Find-El "Kristal, kullanılıyor"); Shot "03-avatarlar"
  Click "Çerçeveler"; [void](Find-El "Bronz Yıldız, 10. seviyede açılır"); Shot "04-cerceveler"
  Click "Efektler"; Shot "05-efektler"

  # Vazgeçince hiçbir şey değişmemeli
  Click "Ejderha Ateşi, 1.400 altın, satın al"; Shot "06-onay"; Click "Vazgeç"
  Same "vazgeçince bakiye aynı" (Get-Data "player_wallets.json").ALİ 6000
  Click "Ejderha Ateşi, 1.400 altın, satın al"; Click "Satın al"
  Same "efekt alındı, bakiye" (Get-Data "player_wallets.json").ALİ 4600; Same "efekt kuşanıldı" (Get-Data "player_profiles.json").ALİ.EffectId "ef14"

  # Deneme Odası kalıcı seçimi değiştirmez
  Click "Avatarlar"; Click "Ejderha Kralı, önizle"; [void](Find-El "Eksikleri al ve kullan: 1.500 altın"); Start-Sleep 1; Shot "07-deneme-odasi"; Click "Sonraki Çerçeve"; Click "Kapat"
  Same "deneme avatarı değiştirmedi" (Get-Data "player_profiles.json").ALİ.AvatarId "av20"
  Click "Ejderha Kralı, 1.500 altın, satın al"; Click "Satın al"
  Click "Çerçeveler"; Click "Ejderha Kralı, 1.500 altın, satın al"; Click "Satın al"; Start-Sleep 1; Shot "08-koleksiyon-odulu"; Click "Tamam"
  Same "koleksiyon ödülü bir kez" (Get-Data "player_wallets.json").ALİ 2100
  Click "Özel Koleksiyonlar"; Shot "09-koleksiyonlar"; Same "ödül tekrar verilmedi" (Get-Data "player_wallets.json").ALİ 2100
  Click "Jokerler"; [void](Find-El "Sende 1 adet"); Shot "10-jokerler"; foreach ($w in Wins) { foreach ($b in $w.FindAll($T::Descendants, (Cond $A::ControlTypeProperty ([System.Windows.Automation.ControlType]::Button)))) { if ($b.Current.Name -match "satın al") { throw "Joker hâlâ satılıyor: $($b.Current.Name)" } } }; Write-Host "GEÇTİ: jokerler satılmıyor"
  Same "joker sekmesi altını değiştirmedi" (Get-Data "player_wallets.json").ALİ 2100; Same "joker çantada" @((Get-Data "player_rewards.json").ALİ)[0] "+10 SANİYE"
  Click "Envanterim"; Shot "11-envanter"
  Click "Tepkiler"; Shot "11b-tepkiler"; Click "Eğlence Paketi, 200 altın, satın al"; Click "Vazgeç"; Same "tepki paketinden vazgeçildi" (Get-Data "player_wallets.json").ALİ 2100
  Click "Oyuncu OKTAY"; Click "Avatarlar"; Click "Ejderha Kralı, 1.500 altın, satın al"; Click "Tamam"
  Same "altını yetmeyen alamadı" (Get-Data "player_wallets.json").OKTAY 200

  Click "Oyuncu ALİ"; Click "← Geri"

  # Tekli: soruların cevabı dosyadan okunur, oyuncu kazanır
  $bank = @{}; foreach ($q in (Get-Content (Join-Path (Split-Path $Exe) "questions.json") -Raw -Encoding utf8 | ConvertFrom-Json)) { $bank[$q.q] = $q.a }
  function Answer($v) { foreach ($w in Wins) { $e = $w.FindFirst($T::Descendants, (New-Object System.Windows.Automation.AndCondition((Cond $A::ControlTypeProperty ([System.Windows.Automation.ControlType]::Edit)), (Cond $A::IsEnabledProperty $true)))); if ($e) { $e.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).SetValue($v); break } }; Click "CEVABI KİLİTLE" }
  function Texts { foreach ($w in Wins) { foreach ($x in $w.FindAll($T::Descendants, (Cond $A::ControlTypeProperty ([System.Windows.Automation.ControlType]::Text)))) { $x.Current.Name } } }
  Click "Tekli oyna"; Click "Rakip sayısı, 2"; Click "Zorluk, Kolay"; Click "Soru sayısı, 5"; Shot "12-tekli"; Click "Yarışmayı başlat"
  for ($k = 0; $k -lt 5; $k++) {
    for ($z = 0; $z -lt 40; $z++) { $b = Find-El "CEVABI KİLİTLE"; if ($b.Current.IsEnabled) { break }; Start-Sleep -Milliseconds 400 }
    $q = Texts | Where-Object { $bank.ContainsKey($_) } | Select-Object -First 1; if (-not $q) { Shot "HATA"; throw "Soru okunamadı" }
    if ($k -eq 1) { Shot "13-tekli-mac" }
    Answer ([double]$bank[$q]).ToString([Globalization.CultureInfo]::GetCultureInfo("tr-TR")); $go = if ($k -eq 4) { "ŞAMPİYONU GÖR 🏆" } else { "SONRAKİ SORU →" }; [void](Find-El $go 25); if ($k -eq 1) { Shot "14-tekli-cevap" }; Click $go
  }
  [void](Find-El "Tebrikler, 10 altın kazandın."); Shot "15-tekli-sonuc"; Same "tekli ödülü" (Get-Data "player_wallets.json").ALİ 2110
  if ((Get-Data "player_names.json") -match "ROBOT") { throw "Robotlar oyunculara karışmış" }; Click "ANA MENÜ"

  # Aynı bilgisayarda sırayla: bahis, joker, yarıda bırakınca bahis iadesi
  Click "Çok oyunculu oyna"; Start-Sleep 1; Shot "16-coklu"; Click "Bu bilgisayarda sırayla oyna"; Shot "17-kurulum"; Click "▶   YARIŞMAYI BAŞLAT"
  $c = Find-El "ONAYLA"; Click "ONAYLA"; Click "ONAYLA"; [void](Find-El "Ejderha Ateşi efekti"); Start-Sleep 1; Shot "18-sirayla"
  Click "+10 SANİYE  ·  KULLAN"; [void](Find-El "10 saniye eklendi."); Write-Host "GEÇTİ: joker maçta kullanıldı"
  Answer "100"; Click "SIRADAKİ OYUNCU →"; Answer "200"; [void](Find-El "SONRAKİ SORU →"); Shot "19-sonuc"
  Click "⏻  OYUNDAN ÇIK"; Click "Oyundan çık"; Same "yarım maçta altın değişmedi" (Get-Data "player_wallets.json").ALİ 2110

  # Oda kur: telefon katılınca aynı avatarı ve altını görmeli
  Click "Çok oyunculu oyna"; Click "Yeni oda kur"; $code = $null
  for ($z = 0; $z -lt 40 -and -not $code; $z++) { $code = Texts | Where-Object { $_ -match "^Oda kodu [A-Z]{4}$" } | Select-Object -First 1; Start-Sleep -Milliseconds 500 }
  if (-not $code) { Texts | Write-Host; Shot "HATA"; throw "Oda açılmadı" }; $code = $code.Substring(9); Start-Sleep 5; Shot "20-oda"
  $o = Phone katil $code; Same "odada iki kişi" $o.n 2; Same "avatar odada aynı" $o.av "av11"; Same "çerçeve odada aynı" $o.fr "fr20"
  $w = (Get-Data "player_wallets.json").ALİ; Same "altın sunucuda aynı" (Phone bak (Get-Data "player_profiles.json").ALİ.Token).gold $w; Shot "21-oda-telefonlu"; Painted "kurulan oda ekranı"
  Click "← Odadan çık"; Click "Çık"
  [void](Find-El "İstek gönder"); Start-Sleep 1; Shot "21b-arkadas"; Write-Host "GEÇTİ: arkadaş listesi açıldı"

  # Telefonun kurduğu odaya kodla gir
  $job = Start-Job { param($p, $s) & node $p $s kur } -ArgumentList $phone, $Server; $line = $null
  for ($z = 0; $z -lt 40 -and -not $line; $z++) { Start-Sleep -Milliseconds 500; $line = Receive-Job $job -Keep | Select-Object -First 1 }
  $rc = ($line | ConvertFrom-Json).code; (Find-El "Oda kodu" 20 ([System.Windows.Automation.ControlType]::Edit)).GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).SetValue($rc); Start-Sleep 6; Shot "22-acik-odalar"
  Click "Odaya gir"; for ($z = 0; $z -lt 60 -and @(Receive-Job $job -Keep).Count -lt 2; $z++) { Start-Sleep -Milliseconds 500 }; Start-Sleep 1; Shot "23-odada-soru"; Painted "odadaki soru ekranı"
  $r2 = @(Receive-Job $job -Keep); if ($r2.Count -lt 2) { throw "Kodla girilen odada oyun başlamadı" }; Write-Host "GEÇTİ: kodla girildi, oyun başladı ($($r2[1]))"; Stop-Job $job
  Click "← Odadan çık"; Click "Çık"; Start-Sleep 2; Click "← Geri"

  # Telefondaki hesapla birleştir
  $w = (Get-Data "player_wallets.json").ALİ; $m = Phone kod; Click "Hesabım"
  (Find-El "Taşıma kodu" 20 ([System.Windows.Automation.ControlType]::Edit)).GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).SetValue($m.code); Click "Hesabı bağla"; Start-Sleep 4; Shot "24-hesap"; Click "Kapat"
  $w2 = (Get-Data "player_wallets.json").ALİ; Same "hesaplar birleşti" $w2 ($w + $m.gold - [Math]::Min(200, $m.gold)); $pp = (Get-Data "player_profiles.json").ALİ
  if (@($pp.Owned) -notcontains "fr22" -or @($pp.Owned) -notcontains "av11" -or @($pp.Owned) -notcontains "av20") { throw "Birleşince eşya eksildi" }; Same "satın alınmış avatar korundu" $pp.AvatarId "av11"; Write-Host "GEÇTİ: iki hesabın eşyaları birlikte"
  # 1.7: telefonla gerçek maç, seviye, karne, günlük ödül
  $tok = (Get-Data "player_profiles.json").ALİ.Token; $g = Phone mac $tok; Same "karnede bir maç" $g.n 1; if ($g.puan -lt 20) { throw "Seviye puanı yazılmadı" }; Write-Host "GEÇTİ: seviye puanı $($g.puan)"
  Click "Çok oyunculu oyna"; Click "TELEFON, Karne"; [void](Find-El "Birlikte 1 maç. Galibiyet, maçı onun önünde bitirmendir."); Shot "24b-karne"; Click "Kapat"; Click "← Geri"
  Click "Oyuncu OKTAY"; Click "Oyuncu ALİ"; Start-Sleep 3; Same "maçtan sonra bakiye" (Get-Data "player_wallets.json").ALİ $g.gold; Shot "24c-gorevler"
  Click "Giriş ödülü, ödülü al"; Start-Sleep 3; Same "giriş ödülü bir kez" (Get-Data "player_wallets.json").ALİ ($g.gold + 10); [void](Find-El "Alındı"); Shot "24d-odul"; Same "sunucuda da aynı" (Phone bak $tok).gold ($g.gold + 10)
  # 1.8: telefondaki sayfalar pencerenin içinde; ortak hesapla açılır, geri dönünce puan görünür
  Click "Günün sorusu"; [void](Find-El "Günün sorusu sayfası"); Painted "günün sorusu"; Shot "24e-gunun-sorusu"; $q = Phone gunluk $tok; Same "günün sorusu bitti" $q.bitti "True"; Click "← Giriş ekranı"; Start-Sleep 4; [void](Find-El "$($q.p) / 50 puan aldın"); Shot "24f-giris"
  Same "günün sorusu altını" (Get-Data "player_wallets.json").ALİ $q.gold
  Click "Haftalık lig"; Painted "haftalık lig"; Shot "24g-lig"; Click "← Giriş ekranı"; Click "Etkinlikler"; Painted "etkinlikler"; Shot "24h-etkinlik"; Click "← Giriş ekranı"
  # 1.12: Kızma Birader aynı pencerede, ortak hesapla açılır; botla maç başlar
  Click "Kızma Birader oyna"; [void](Find-El "Kızma Birader sayfası"); [void](Find-El "Hemen oyna" 60); Start-Sleep 3; Painted "Kızma Birader"; Shot "24h2-kizma"
  Click "Ödülü al"; Click "Tamam"                          # 3.9: günün ilk girişinde ödül penceresi açılır
  Click "Oda kur"; [void](Find-El "Maçı başlat" 40); Click "Maçı başlat"; [void](Find-El "Zar at" 40); Start-Sleep 6; Painted "Kızma Birader maçı"; Shot "24h3-kizma-mac"; Click "← Giriş ekranı"; [void](Find-El "Kızma Birader oyna")
  # 1.13: Parti Oyunları aynı pencerede açılır, oda kurulur
  Click "Parti Oyunları oyna"; [void](Find-El "Parti Oyunları sayfası"); [void](Find-El "Kodla gir" 60); Start-Sleep 3; Painted "Parti Oyunları"; Shot "24h4-parti"; Click "← Giriş ekranı"; [void](Find-El "Parti Oyunları oyna")
  # 1.11: kullanıcı adı ve şifreyle giriş; bilgisayardaki altın ve eşya hesaba eklenir, başka cihazdan çıkınca yeniden giriş istenir
  function Yaz($ad, $v) { (Find-El $ad 20 ([System.Windows.Automation.ControlType]::Edit)).GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).SetValue($v) }
  $once = (Get-Data "player_wallets.json").ALİ; $u = Phone uye; Click "Hesabım"; Shot "24i-giris-yap"; Yaz "Kullanıcı adı" "telefoncu"; Yaz "Şifre" "yanlis99"; Click "Giriş yap"; [void](Find-El "Kullanıcı adı ya da şifre yanlış."); Same "yanlış şifrede kimlik değişmedi" (Get-Data "player_profiles.json").ALİ.Token $tok
  Yaz "Şifre" "arena2026"; Click "Giriş yap"; Shot "24j-ekle"; Click "Ekle ve gir"; Start-Sleep 4; Shot "24k-girildi"; Click "Kapat"; Same "telefondaki hesaba girildi" (Get-Data "player_profiles.json").ALİ.Token $u.token; Same "altınlar eklendi" (Get-Data "player_wallets.json").ALİ ($once + $u.gold - 200)
  $y = Phone kapat $u.token; if (-not $y.token) { throw "Diğer cihazlardan çıkılamadı: $($y.error)" }; Click "Oyuncu OKTAY"; Click "Oyuncu ALİ"; Start-Sleep 4; [void](Find-El "Yeniden giriş yap"); $kal = (Get-Data "player_wallets.json").ALİ; Click "Hesabım"; Shot "24l-cikis"
  Yaz "Kullanıcı adı" "TELEFONCU"; Yaz "Şifre" "arena2026"; Click "Giriş yap"; Start-Sleep 4; Click "Kapat"; Same "yeniden girildi" (Get-Data "player_profiles.json").ALİ.Token $y.token; Same "altın aynen duruyor" (Get-Data "player_wallets.json").ALİ $kal
  Click "Ayarlar"; Shot "25-ayarlar"; Click "← ANA MENÜ"; Start-Sleep 1; Shot "26-giris-son"
  $log = Join-Path $env:LOCALAPPDATA "TahminArenasi\startup-error.log"; if (Test-Path $log) { Get-Content $log; throw "Oyun hata kaydı yazdı" }
  $proc.Refresh(); Write-Host ("Bellek: {0:N0} MB" -f ($proc.WorkingSet64 / 1MB)); Write-Host "Bütün denemeler geçti."
} finally {
  $log = Join-Path $env:LOCALAPPDATA "TahminArenasi\startup-error.log"; if (Test-Path $log) { Get-Content $log }
  if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -Force }
}
