# Oyunu Windows'ta açar, marketi ve bir turu gerçek düğmelerle dener. Yalnızca GitHub derleme makinesinde çalışır.
param([string]$Exe, [string]$Out = "ekran-goruntuleri")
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
Put "player_profiles.json" '{"ALİ":{"AvatarId":"av20","FrameId":"fr25","EffectId":"ef03","AvatarIcon":"💎","CustomAvatarPath":null,"Owned":["av00","fr00","ef00","av20","fr25","ef03"]},"OKTAY":{"AvatarId":"av00","FrameId":"fr00","EffectId":"ef00","AvatarIcon":"🙂","CustomAvatarPath":null,"Owned":["av00","fr00","ef00"]}}'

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
function Same($what, $got, $want) { if ("$got" -ne "$want") { Shot "HATA"; throw "HATA $what : beklenen $want, gelen $got" }; Write-Host "GEÇTİ: $what ($got)" }

try {
  [void](Find-El "🛍  TAHMİN MARKET" 60); Start-Sleep 2; [void][Win]::SetForegroundWindow($proc.MainWindowHandle); Shot "01-ana-ekran"
  $p = Get-Data "player_profiles.json"; Same "eski avatar korunuyor" $p.ALİ.AvatarId "av20"; Same "eski ürün sayısı korunuyor" @($p.ALİ.Owned).Count 6
  Click "🛍  TAHMİN MARKET"; [void](Find-El "Günün vitrini"); Start-Sleep 1; Shot "02-vitrin"
  Click "Avatarlar"; [void](Find-El "Kristal, kullanılıyor"); Shot "03-avatarlar"
  Click "Çerçeveler"; Shot "04-cerceveler"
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
  Click "Jokerler"; Click "Ek Süre, 40 altın, satın al"; Click "Satın al"; Shot "10-jokerler"
  Same "joker bakiyesi" (Get-Data "player_wallets.json").ALİ 2060; Same "joker çantada" @((Get-Data "player_rewards.json").ALİ)[0] "+10 SANİYE"
  Click "Envanterim"; Shot "11-envanter"
  Click "Oyuncu OKTAY"; Click "Avatarlar"; Click "Ejderha Kralı, 1.500 altın, satın al"; Click "Tamam"
  Same "altını yetmeyen alamadı" (Get-Data "player_wallets.json").OKTAY 200

  # Maç: bahisler, sıra kartı, joker, cevaplar, sonuç
  Click "← Ana menü"; Click "▶   YARIŞMAYI BAŞLAT"; Click "ONAYLA"; Click "ONAYLA"; [void](Find-El "Ejderha Ateşi efekti"); Start-Sleep 2; Shot "12-mac-ali"
  Click "+10 SANİYE  ·  KULLAN"; [void](Find-El "10 saniye eklendi."); Write-Host "GEÇTİ: joker maçta kullanıldı"
  function Answer($v) { foreach ($w in Wins) { $e = $w.FindFirst($T::Descendants, (New-Object System.Windows.Automation.AndCondition((Cond $A::ControlTypeProperty ([System.Windows.Automation.ControlType]::Edit)), (Cond $A::IsEnabledProperty $true)))); if ($e) { $e.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).SetValue($v); break } }; Click "CEVABI KİLİTLE" }
  Answer "100"; $n = $null
  foreach ($w in Wins) { foreach ($b in $w.FindAll($T::Descendants, (Cond $A::ControlTypeProperty ([System.Windows.Automation.ControlType]::Button)))) { Write-Host ("  düğme: " + $b.Current.Name); if ($b.Current.Name -match "SIRADAKİ|SONRAKİ|DİĞER") { $n = $b.Current.Name } } }
  if ($n) { Click $n; Shot "13-mac-oktay"; Answer "200"; Start-Sleep 1; Shot "14-sonuc" } else { throw "Sıradaki oyuncu düğmesi yok" }
  $log = Join-Path $env:LOCALAPPDATA "TahminArenasi\startup-error.log"; if (Test-Path $log) { Get-Content $log; throw "Oyun hata kaydı yazdı" }
  $proc.Refresh(); Write-Host ("Bellek: {0:N0} MB" -f ($proc.WorkingSet64 / 1MB)); Write-Host "Market ve maç denemesi geçti."
} finally {
  $log = Join-Path $env:LOCALAPPDATA "TahminArenasi\startup-error.log"; if (Test-Path $log) { Get-Content $log }
  if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -Force }
}
