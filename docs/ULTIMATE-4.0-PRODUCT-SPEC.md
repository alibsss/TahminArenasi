# TAHMİN ARENASI — ULTIMATE 4.0
## Birleştirilmiş Ürün ve Geliştirme Gereksinimleri

Bu belge, Tahmin Arenası için belirtilen ULTIMATE 3.0 ve ULTIMATE 4.0 isteklerinin tek ve bağlayıcı ürün şartnamesidir. Önce mevcut uygulama incelenir; çalışan mekanikler, soru havuzu, ses dosyaları, oyuncu kayıtları ve ayarlar korunarak geliştirme yapılır.

## 1. Proje sınırları ve teknik temel

- Depo: https://github.com/alibsss/TahminArenasi
- Hedef dal: `ultimate-update`
- Teknoloji: C# WPF, .NET 8, Windows x64.
- Hedef sistemler: Windows 10 ve Windows 11.
- Dağıtım: Self-contained tek dosyalı EXE ve profesyonel Windows kurulum paketi.
- Oyun yerel ve çevrimdışı çalışmalıdır. Bu sürümde çevrimiçi oda, sunucu, hesap veya internet bağlantısına bağımlı oyun sistemi eklenmeyecektir.
- Mimari, ileride ayrı bir sürümde çevrimiçi özellik eklenmesini engellemeyecek şekilde düzenlenebilir; ancak bu sürümde çevrimiçi işlev varmış gibi menü veya boş buton gösterilemez.
- Mevcut çalışan mekanikler ve kaynak dosyaları korunmalıdır. Gereksiz baştan yazım yapılmamalıdır.
- Kullanıcı verileri `%AppData%\TahminArenasi` altında korunmalı; güncelleme sırasında silinmemelidir.
- Eski JSON kayıtları geriye dönük okunabilmeli; veri şeması değişirse güvenli geçiş uygulanmalıdır.

## 2. Oyuncular ve maç kurulumu

- Tek bilgisayarda aynı maçta 2–10 oyuncu.
- Oyuncu adları; önceki isimleri hatırlama, otomatik Türkçe büyük harfe dönüştürme.
- Oyuncu profili, kişiselleştirilebilir avatar ve profil görünümü.
- Oyuncu bazında kalıcı istatistik, kariyer, başarımlar, rozetler, envanter ve oyun geçmişi.
- Maç öncesi oyuncu sayısı, tur sayısı, süre, kategori, zorluk ve puan ayarları.
- Oyuncu sırası turlar arasında dengeli biçimde değişmelidir.

## 3. Oyun modları

Aşağıdaki modların tamamı seçilebilir ve gerçek oyun kurallarıyla oynanabilir olmalıdır:

1. Klasik
2. Risk
3. Maraton
4. Zamana Karşı
5. Eleme
6. Hayatta Kalma
7. Takım
8. Son Şans
9. Bire Bir
10. Final Düellosu
11. Turnuva
12. Ani Ölüm
13. Özel Kurallar

Her modun tur akışı, oyuncu uygunluğu, puanlama ve bitiş koşulları açıkça tanımlanmalıdır. Mod adı değiştirmek tek başına yeni mod sayılmaz. Takım modunda takım puanları, eleme modunda elenen oyuncunun tur dışı kalması, bire bir modunda iki oyuncu sınırı ve ani ölümde tek kazanan belirlenmesi doğru uygulanmalıdır.

## 4. Sayısal soru bankası ve soru stüdyosu

- Hedef: en az 3.000 kaliteli, çeşitli ve kontrol edilmiş sayısal soru.
- Kategoriler: coğrafya, tarih, bilim, uzay, spor, teknoloji, doğa, hayvanlar, kültür, sanat, sinema, müzik, matematik, genel kültür ve dünya rekorları.
- Zorluk: kolay, orta, zor ve çok zor.
- Soruların sayısal cevapları, kullanılan birimleri ve gerekiyorsa yaklaşık değer oldukları açık olmalıdır.
- Belirsiz, tartışmalı, birden fazla cevabı olan veya doğrulanamayan sorular ayıklanmalıdır.
- Aynı maç içinde soru tekrarı olmamalıdır; soru havuzu biterse kullanıcıya açıkça bildirilmelidir.
- Soru favorileri ve kategori/zorluk filtreleri.
- Günlük meydan okuma, yerel cihazda günlük olarak değişen soru.
- Kullanıcının soru paketleri oluşturması, içe/dışa aktarması.
- Soru oluşturma ve düzenleme stüdyosu.
- Kullanıcı soruları biçim/doğruluk kontrollerinden geçirilmeli; özel soru paketleri ana soru bankasını bozmamalıdır.
- Her beş turda bir Patron Sorusu; ayrıca sürpriz tur, gizli görev ve özel meydan okuma desteği.
- Mevcut soru havuzu korunmalı ve genişletilmelidir. Hacim hedefi uğruna doğruluğu şüpheli soru eklenmemelidir.

## 5. Puanlama, rekabet ve özel karşılaşmalar

- Tahminin gerçek cevaba uzaklığına göre sıralama.
- Puan dağılımı kullanıcı tarafından özelleştirilebilir.
- Risk ve final çarpanları doğru ve birbiriyle tutarlı çalışmalıdır.
- Beraberlikte özel final soruları ve gerektiğinde tekrar eşitlik bozma.
- Tur, maç ve turnuva puanları ayrı izlenmelidir.
- Son beş saniye geri sayım bildirimi.
- Joker kartları, karakter yetenekleri, rekabet kartları, gizli görevler, sürpriz turlar ve risk/ödül mekanikleri.
- Özel yetenekler ve jokerler açık kurallara sahip olmalı, aynı turda tekrar kullanıma karşı korunmalı ve puan hesaplarını bozmamalıdır.

## 6. Şans çarkı, ödüller ve oyun içi ekonomi

- Animasyonlu şans/ödül çarkı.
- Örnek ödüller: +2 puan, +5 puan, -5 puan, rakipten 2 puan düşürme, rakipten 3 puan düşürme, 2 kat puan, puan transferi, ipucu, güçlü ipucu, soru değiştirme, +10 saniye.
- Rakip hedefi gerekiyorsa oyuncu seçimi açıkça yaptırılmalıdır; otomatik olarak ilk rakip seçilmemelidir.
- İptal edilen işlemde ödül envanterde kalmalıdır.
- Her ödülün gerçek etkisi ve kullanım zamanı test edilmelidir.
- Oyuncuların ödülleri kalıcı envanterde saklanmalıdır.
- Sanal para yalnızca oyun içi ilerleme ve kozmetik mağaza için kullanılabilir. Gerçek para, bahis veya kumar sistemi olmayacaktır.

## 7. Kariyer, ligler, başarımlar ve kozmetik içerik

- Deneyim puanı ve oyuncu seviyeleri.
- Bronz, Gümüş, Altın, Platin ve Elmas ligleri.
- Galibiyet serileri ve kategori ustalığı.
- Başarımlar, rozetler ve kupalar.
- Kupa odası ve şampiyonlar salonu.
- Yerel sezon sistemi.
- Sanal para.
- Avatar, kıyafet, şapka ve profil çerçevesi mağazası.
- Ödül/başarım koşulları gerçek oyun verisine dayanmalıdır; aynı maçın tekrar açılmasıyla haksız kazanım oluşmamalıdır.

## 8. Arayüz ve görsel dil

- Baştan sona tutarlı, profesyonel, renkli ve eğlenceli masaüstü oyun arayüzü.
- Mavi, mor, turkuaz, turuncu ve altın paleti; koyu/açık tema.
- Modern kartlar, oyuncu avatarları, büyük ve okunaklı skor tablosu.
- Animasyonlu ana menü, soru ekranı, zaman göstergesi, ödül çarkı, şampiyon ekranı ve konfeti.
- Ayarlar, istatistik, kariyer, kupa odası, soru stüdyosu ve mağaza ekranları.
- Pencere boyutlarına uyum; varsayılan ekranlarda önemli içerik görünür olmalı, gereksiz yatay/dikey kaydırma olmamalıdır.
- Butonlar ve menüler işlevsiz maket olarak bırakılmamalıdır.

## 9. Ses ve animasyon

- Mevcut sesler korunmalıdır.
- Cevap kilitleme, açıklama, doğru/yanlış, puan kazanma, geri sayım, çark, oyun başlangıcı/bitişi ve şampiyonluk efektleri.
- Son beş saniyede geri sayım uyarıları.
- Arka plan ve şampiyonluk müziği.
- Ses ve müzik ayrı ayrı açılıp kapatılabilmeli, seviyeleri ayarlanabilmelidir.
- Ses dosyaları lisanslı veya özgün olmalı; dosya bulunmadığında uygulama çökmemelidir.
- Animasyonlar kullanıcı etkileşimini engellememeli ve düşük donanımda oyunu kilitlememelidir.

## 10. İstatistik, liderlik ve maç geçmişi

- Günlük, haftalık ve tüm zamanlar istatistikleri.
- Oynanan/kazanılan maçlar, toplam puan, en yüksek skor, galibiyet serisi.
- En başarılı kategoriler ve kategori ustalığı.
- Oyuncu karşılaştırmaları ve yerel liderlik tablosu.
- Maç geçmişi ve eski maç sonuçlarını yeniden görüntüleme.
- İstatistikler oyuncu kimliği/adı değişikliklerinde tutarlı kalmalıdır.

## 11. Dil ve erişilebilirlik

- Türkçe ve İngilizce arayüz dili.
- Dil değişiminde bütün ekran, buton, bildirim ve hata metinleri değişmelidir.
- Okunabilir yazı boyutları, yeterli kontrast ve klavye ile kullanılabilir temel kontroller.
- Dil/tema tercihleri kalıcı saklanmalıdır.

## 12. Yerel kayıt, yedekleme ve güvenlik

- JSON veya SQLite tabanlı güvenilir yerel saklama.
- Oyuncu kayıtları, ayarlar, istatistikler, başarımlar, envanter, favoriler, soru geçmişi ve maç geçmişi kalıcı olmalıdır.
- Otomatik yerel kayıt ve güvenli otomatik yedekleme.
- Yedekten geri yükleme ve kullanıcı kontrollü dışa aktarma.
- Atomik yazma/geçici dosya yaklaşımı ve bozuk dosya kurtarma.
- Eski sürüm verileri kaybolmadan yeni şemaya taşınmalıdır.
- Uygulama kapanırken ve güncellenirken veri kaybı önlenmelidir.

## 13. Kalite ve test

- Kaynak kodu, XAML, proje yapılandırması ve mevcut iş akışı önceden incelenmelidir.
- Kod modüler, bakımı kolay ve hata yönetimi bulunan yapıda olmalıdır.
- Oyun modları ayrı ayrı test edilmelidir.
- 2–10 oyuncu aralığı ve özel mod oyuncu kısıtları test edilmelidir.
- Puanlama, beraberlik, jokerler, yetenekler, çark ödülleri ve takım puanları test edilmelidir.
- Soru tekrarı, soru veri doğrulaması ve soru stüdyosu test edilmelidir.
- Kayıt, yedekleme, geri yükleme ve eski veriden geçiş test edilmelidir.
- Ses, tema, dil, pencere boyutları ve uygulama açılış/kapanış test edilmelidir.
- Yalnızca derlemenin başarılı olması yeterli değildir; işlevsel test sonuçları açıkça raporlanmalıdır.

## 14. GitHub, sürüm ve teslimat

- Değişiklikler aynı `alibsss/TahminArenasi` deposunda ve `ultimate-update` dalında yapılmalıdır.
- Her değişiklikte mevcut dalın en güncel hali alınmalı; kullanıcı verilerini veya çalışan dosyaları silen işlem yapılmamalıdır.
- GitHub Actions ile Windows x64 derlemesi, doğrulama ve kurulum paketi üretimi çalıştırılmalıdır.
- Self-contained EXE ve Windows kurulum dosyası hazırlanmalıdır.
- Sürüm numarası ve değişiklik notları güncellenmelidir.
- Kalıcı GitHub Release yayımlanabiliyorsa kurulumu oraya ekle; yalnızca süreli Actions artifact'ını kalıcı sürüm gibi sunma.
- Her teslimde commit, workflow, test ve gerçek indirme bağlantısı doğrulanmalıdır.

## 15. Tamamlanma ölçütü

Özellik ancak ilgili ekranı, oyun kuralı, kalıcı veri davranışı ve testleri gerçekten çalışıyorsa tamamlanmış sayılır. Boş buton, göstermelik sayaç, sadece isimden ibaret oyun modu veya çalışmayan çevrimiçi özellik tamamlanmış olarak işaretlenemez.

Son raporda şu başlıklar bulunmalıdır:
- Gerçekten tamamlanan özellikler.
- Tamamlanmayan veya dış altyapı gerektiren maddeler.
- Test edilen senaryolar ve sonuçları.
- GitHub commit bağlantısı.
- Windows derleme/kurulum sonucu.
- İndirilebilir kurulum paketi ve kalıcı Release bağlantısı.

**Nihai hedef:** Tahmin Arenası'nı arkadaş ortamında aynı bilgisayarda oynanabilen, çevrimdışı, yüksek tekrar oynanabilirliğe sahip, zengin içerikli ve profesyonel bir Windows parti oyununa dönüştürmek.
