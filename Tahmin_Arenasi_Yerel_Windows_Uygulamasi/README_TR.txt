TAHMIN ARENASI - YENI GIRIS EKRANI GUNCELLEMESI

Bu paket mevcut WPF/.NET 8 Windows projesinin kaynak kodudur. Yeni ana ekran; koyu lacivert-mavi arka plan, turkuaz vurgular, büyük karşılama alanı, özet kartları ve daha düzenli oyun kurulum paneli içerir. Kategori butonları ve mevcut oyun akışı korunmuştur.

DERLEME
1. ZIP'i tamamen ayiklayin.
2. PowerShell'i Tahmin_Arenasi_Yerel_Windows_Uygulamasi klasöründe açin.
3. Su komutu calistirin:
   dotnet publish .\TahminArenasi.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true
4. EXE dosyasi bin\Release\net8.0-windows\win-x64\publish klasörüne yazilir.

GUNCELLEME
Yeni EXE'yi eski EXE'nin yerine koyabilirsiniz. Eski oyun kayıtları ve ayarlar %AppData%\TahminArenasi klasöründe tutulur. Bu klasörü silmeyin; silerseniz kayıtlarınız sıfırlanır.

NOT
Bu paket kaynak projedir; burada Windows üzerinde derlenmiş bir EXE/kurulum sihirbazi üretilmemiştir. .NET 8 SDK ve Windows gerekir.


GÜNCELLEME NOTLARI – 22.12.2026
- Soru havuzu genişletildi ve yinelenen kayıtlar temizlendi.
- Oyun soruları kategoriler arasında dengeli dağıtılır; aynı tip soruların peş peşe gelmesi azaltılır.
- Ayarlar bölümünden 1–5. sıra puanları değiştirilebilir. Son sıra 0 puan alır.
- Son 5 saniyede ayrı uyarı sesi çalar. Cevap kilitleme sesi farklı kalır.
- Güncelleme sonrası eski kullanıcı soru havuzunun üzerine yeni paket içindeki questions.json dosyası kopyalanır.

GÜNCELLEME NOTLARI – 25.12.2026 (1.4.0)
- Tahmin Market yenilendi: HD avatar ve çerçeveler, canlı efektler, Deneme Odası, 8 koleksiyon, jokerler.
- Ürün kodları ve fiyatlar online sürümle aynı. Eski kayıtlar korunur; satıştan kalkan ürünler sahiplerinde kalır.
- Sanal para birimi 'altın' olarak gösterilir; bakiyeler değişmez.
- Kurulum ekranındaki seçim kutularında okunmayan yazılar düzeltildi.

GÜNCELLEME NOTLARI – 25.12.2026 (1.5.0)
- Girişte iki seçenek: Tekli (bilgisayar rakipler) ve Çok oyunculu (oda kur, kodla katıl, açık odalar, aynı bilgisayarda).
- Çok oyunculu odalar telefondaki oyunla aynıdır. Altın, avatar, çerçeve, efekt ve jokerler ortak hesaptadır.
- Oda ekranı Microsoft WebView2 kullanır (Windows 11'de hazır gelir).

GÜNCELLEME NOTLARI – 25.12.2026 (1.6.0)
- Yılbaşı paketi (15 Ocak'a kadar), tepki paketleri, arkadaş listesi ve unvanlar.
- Çok oyunculu odalarda resimli sorular ve maç tepkileri.
- Sorulardaki İngilizce ülke adları Türkçeleştirildi.

GÜNCELLEME NOTLARI – 26.12.2026 (1.7.0)
- Seviye sistemi: ortak hesapta 50 seviye, her seviyede 25 altın, satılmayan 5 özel çerçeve.
- Giriş ekranında günlük görevler ve giriş ödülü.
- Arkadaş karnesi: kim kaç kez önde bitirdi, tam isabetler, son 5 maç.
- 347 yeni soru: Futbol, Yemek, Sinema ve Uzay. Eski sorular ve kayıtlar korunur.

GÜNCELLEME NOTLARI – 26.12.2026 (1.8.0)
- Giriş ekranında Günün sorusu, Haftalık lig ve Etkinlikler. Telefondakiyle aynı sayfalar pencerenin içinde açılır.
- Bu sayfalardaki yenilikler sunucudan gelir; her yenilik için uygulamayı yeniden kurmak gerekmez.

GÜNCELLEME NOTLARI – 26.12.2026 (1.9.0)
- 928 yeni soru: Müzik ve Otomobil konuları, yeni hayvan, tarih, spor ve bilim soruları.
- Özel günler Etkinlikler sayfasında: süreli görevler ve ürünler. Alınan çerçeve ve efektler Tahmin Market'te kullanılır.
- Odalarda yenilenen şampiyon çarkı ve isteğe bağlı sesli sorular. Aynı bilgisayarda oynanan maçların çarkı değişmedi.

GÜNCELLEME NOTLARI – 26.12.2026 (1.10.0)
- Jokerler artık altınla satılmıyor, şampiyon çarkından kazanılıyor. Çantadaki jokerler duruyor.
- Odalarda soru açıkken uygulamadan çıkan o soruya cevap veremez.

GÜNCELLEME NOTLARI – 28.12.2026 (1.11.0)
- Hesabım bölümünde kullanıcı adı ve şifreyle giriş; telefondaki hesapla aynı ad ve şifre kullanılır. Yeni hesap da buradan açılabilir.
- Bilgisayardaki altın ve eşyalar, girilen hesaba onayınla eklenir.
- Hesaptan başka cihazdan çıkılırsa oyun yeniden giriş ister.
