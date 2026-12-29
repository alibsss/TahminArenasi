# Tahmin Arenası Online

Bir cihaz oda kurar, diğerleri link, karekod ya da 4 harfli kodla katılır; herkes cevabını kendi telefonundan yazar.
Windows uygulamasından ve eski `web/` sürümünden bağımsızdır, ikisine de dokunmaz.

## Yayına alma (Cloudflare, ücretsiz plan)

Windows'ta `YAYINLA.bat` dosyasına çift tıkla. Açılan Cloudflare sayfasında giriş yapıp **Allow** (İzin ver) düğmesine bas.
Site yayınlanınca adresi açılır ve `OYUN-LINKI.txt` dosyasına yazılır. Güncelleme için aynı dosyayı yeniden çalıştırmak yeterli.
`OTOMATIK-YAYIN-KUR.bat` bir kez çalıştırılırsa, `yayin-surumu.txt` değiştiğinde yayın kendiliğinden yapılır (bilgisayar açıkken). `OTOMATIK-YAYIN-KALDIR.bat` bunu kaldırır.
Node.js kurulu değilse yalnızca bu klasöre taşınabilir bir kopyası (nodejs.org) indirilir, sisteme kurulum yapılmaz.

İstersen GitHub ile otomatik yayın: Cloudflare'da yeni bir **Worker** aç, depoyu bağla; proje adı `tahmin-arenasi`,
üretim dalı `ultimate-update`, kök dizin `online`, deploy komutu `npx wrangler deploy`. Pages projesi olarak bağlanırsa odalar çalışmaz.

## Dosyalar

| Dosya | İş |
|---|---|
| `src/engine.js` | Oyun kuralları: sıra, süre, puan, modlar, eşitlik |
| `src/index.js` | Oda sunucusu (Durable Object + WebSocket) |
| `src/questions.json` | Online soru havuzu, elle düzenlenmez |
| `tools/build-questions.py` | Havuzu `web/questions.json` dosyasından üretir |
| `tools/extra-questions.py`, `extra-countries.json` | Kaynağı yazılı ek sorular |
| `src/giris.js`, `public/giris.js`, `public/girisKural.js` | Kullanıcı adı ve şifreyle giriş, şifre sıfırlama, eski hesabı bağlama |
| `src/arena.js` | Kalıcı hesaplar: altın, envanter, başarı, liderlik, açık odalar |
| `public/catalog.js`, `avatars.js`, `fx.js` | Market ürünleri, koleksiyonlar, efektler |
| `public/kozmetik/avatar`, `public/kozmetik/cerceve` | HD görseller (büyük ve `-k` küçük boy) |
| `tools/art/` | Görsellerin çizimleri ve `render.py`. Hepsi bu projeye özeldir, dış kaynak görsel yoktur |
| `public/` | Telefon ve ana ekran arayüzü |
| `test/engine.test.mjs` | Kural testleri |

Yerelde çalıştırma: `npm install`, `npm run dev`. Test: `npm test`.

## Bilinmesi gerekenler

- Doğru cevap ve diğer oyuncuların tahminleri açıklanana kadar telefonlara gönderilmez.
- 6 saat işlem yapılmayan oda silinir. Oyuncu hesapları (altın, eşyalar, istatistik) kalıcıdır ve güncellemede silinmez.
- Şifreler geri çevrilemeyen özet olarak saklanır. Telefon numarası yalnızca sıfırlama kodu göndermek içindir; tam hâlini yalnızca sahip sayfası görür.
- Sıfırlama kodunu sahip, `/s/sahip` sayfasından WhatsApp ya da SMS ile kayıtlı numaraya gönderir. Otomatik SMS servisi yoktur.
- Yeni sürümde `public/app.js` içindeki `VERSION`, `public/version.json` ve en son `yayin-surumu.txt` birlikte değiştirilir.
- `public/qrcode.mjs`: qrcode-generator (MIT, Kazuhiko Arase). `public/fonts`: Rubik ve Paytone One (SIL OFL 1.1). Karakterler ve logo bu proje için çizildi.

## Kızma Birader

`/kizma/` altında ayrı bir oyundur; Tahmin Arenası hesabıyla girilir, parası (TL), marketi ve görevleri ayrıdır.

| Dosya | Görevi |
| --- | --- |
| `public/kizma/motor.js` | Kurallar, market ve görev tanımları. Sunucu da telefon da bunu kullanır |
| `src/kizma.js` | Oda sunucusu: zarı atar, hamleyi denetler, süreyi, botları ve kopan oyuncuyu yönetir |
| `src/kizmaHesap.js` | TL, ürünler, görevler, haftalık sıralama, açık odalar |
| `src/kizTurnuva.js` | 8 ve 16 kişilik eleme turnuvası: eşleştirir, maç odalarını açar, ödülü verir |
| `public/kizma/urun.js` | Marketteki bütün ürünler, fiyatları ve efekt tarifleri |
| `public/kizma/model.js` | Yeni piyonların üç boyutlu tarifleri |
| `public/kizma/sahne.js` | Üç boyutlu tahta ve animasyonlar (three.js r128, MIT) |
| `public/kizma/oyun.js` | Ekranlar ve bağlantı |
