// Parti oyunlarının kelimeleri. Yalnızca sunucuda durur; telefona sadece görmesi gereken kelime gider.
const b = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);

/* ---------- Çiz Bil: kolay, orta, zor ---------- */
export const CIZ = [
  b(`araba, ev, ağaç, güneş, balık, kedi, köpek, çiçek, top, şemsiye, elma, muz, karpuz, dondurma, bardak, kitap, masa, sandalye, kapı, pencere, gözlük, şapka, ayakkabı, çorap, gemi, uçak, bisiklet, yıldız, bulut, yağmur, kalp, anahtar, saat, telefon, televizyon, lamba, mum, pasta, yumurta, havuç, kelebek, örümcek, yılan, kaplumbağa, tavşan, ördek, fil, zürafa, balon, uçurtma, makas, kalem, çatal, kaşık, el, ayak, göz, burun, diş, bıyık, kardan adam, dağ, ada, köprü, trafik lambası, otobüs, tren, roket, merdiven, yatak, çanta, para, taç, kılıç, bayrak, simit, çay, peynir, üzüm, çilek`),
  b(`damacana, tüp, çaydanlık, semaver, baklava, lahmacun, döner, tavla, zar, okey taşı, nazar boncuğu, bağlama, davul, zurna, kemençe, gitar, piyano, mikrofon, kulaklık, fotoğraf makinesi, robot, uzaylı, hayalet, vampir, cadı, korsan, denizkızı, ejderha, dinozor, penguen, ahtapot, köpek balığı, timsah, kirpi, sincap, baykuş, papağan, deve, kanguru, deniz feneri, değirmen, kale, çadır, kamp ateşi, salıncak, kaydırak, tahterevalli, dönme dolap, asansör, yürüyen merdiven, ambulans, itfaiye, traktör, vinç, motosiklet, kamyon, helikopter, denizaltı, yelkenli, paraşüt, olta, plaj, kumdan kale, palmiye, kaktüs, mantar, ayçiçeği, gökkuşağı, şimşek, kar tanesi, volkan, dünya, hortum, bavul, cüzdan, kravat, eldiven, düğme, iğne iplik, süpürge, buzdolabı, çamaşır makinesi, fırın, tost, patlamış mısır, hamburger, kına gecesi, gelin, damat, düğün, bayram şekeri, cezve, terlik, tesbih, takke, fes`),
  b(`trafik sıkışıklığı, hazine haritası, kayıp anahtar, rüya, korku, yalnızlık, uykusuz, geç kalmak, diyet, sıra beklemek, veresiye defteri, kira, zam, alışveriş, taşınma, komşu, dedikodu, kaynana, misafir, mangal keyfi, balık tutmak, denize atlamak, su savaşı, saklambaç, körebe, ip atlamak, halat çekme, güreş, penaltı, kaleci, hakem, kırmızı kart, şampiyonluk, sınav, kopya çekmek, zil çaldı, diploma, tırmanış, dalgıç, astronot, kuaför, berber, dişçi, tamirci, sucu, çoban, garson, kaptan, şoför, sihirbaz, palyaço, heykeltıraş, orkestra şefi, elektrik kesintisi, su baskını, fırtına, deprem çantası, gece bekçisi, dolunay, gölge, yankı, ayna, zaman makinesi, görünmez adam, lunapark, piknik, kahve falı, bilmece, atasözü, damlaya damlaya göl olur, beşik sallamak, horozlu şeker, çamur, gıdıklamak, horlamak, hapşırmak, esnemek, dans etmek, yürüyüş, kavuşmak, pazarlık, indirim, kargo, nöbet`),
];

/* ---------- Casus Kim: yer ve oradaki görevler ---------- */
export const YER = [
  ["Kahvehane", "ocakçı, tavla oynayan, gazete okuyan, garson, emekli amca, çayını bekleyen"], ["Plaj", "cankurtaran, mısırcı, güneşlenen, kumdan kale yapan, şezlongcu, yüzen"], ["Semt pazarı", "domatesçi, müşteri, peynirci, zabıta, hamal, balıkçı"], ["Hastane", "doktor, hemşire, hasta, ziyaretçi, temizlik görevlisi, danışma görevlisi"],
  ["Okul", "müdür, öğretmen, öğrenci, kantinci, hademe, nöbetçi öğrenci"], ["Düğün salonu", "gelin, damat, kaynana, halay başı, çalgıcı, takı takan akraba"], ["Uçak", "pilot, hostes, cam kenarındaki yolcu, uçaktan korkan, ağlayan bebeğin annesi, uyuyan yolcu"], ["Otobüs terminali", "kaptan, muavin, simitçi, yolcu, bilet satan, yolcu uğurlayan"],
  ["Berber", "berber, çırak, tıraş olan, sıra bekleyen, damat, çocuk müşteri"], ["Stadyum", "hakem, kaleci, amigo, teknik direktör, taraftar, top toplayıcı"], ["Lunapark", "bilet satan, dönme dolaptaki, pamuk şekerci, korku tünelindeki, çarpışan arabadaki, atış yapan"], ["Balıkçı teknesi", "kaptan, tayfa, ağ çeken, deniz tutan misafir, aşçı, olta atan"],
  ["Cami avlusu", "imam, müezzin, abdest alan, güvercin besleyen, turist, cemaatten biri"], ["Hamam", "tellak, natır, göbek taşında yatan, havlucu, turist, müşteri"], ["Kebapçı", "usta, garson, ayrancı, müşteri, kasadaki, bulaşıkçı"], ["Düğme fabrikası", "ustabaşı, işçi, bekçi, yemekhane görevlisi, forkliftçi, müdür"],
  ["Sucu dükkânı", "dükkân sahibi, damacana taşıyan, motorlu dağıtıcı, telefona bakan, müşteri, depocu"], ["Kamp alanı", "çadır kuran, ateş yakan, gitar çalan, ayıdan korkan, balık tutan, bekçi"], ["Kütüphane", "kütüphaneci, ders çalışan, uyuyan, roman okuyan, yazar, sessiz olun diyen"], ["Sinema", "biletçi, mısır yiyen, yer gösteren, filmi anlatan, uyuyan, makinist"],
  ["Polis merkezi", "komiser, polis, şikâyetçi, avukat, şüpheli, çaycı"], ["Banka", "gişe görevlisi, güvenlik, müdür, sıra bekleyen, kredi isteyen, emekli"], ["Market", "kasiyer, reyon görevlisi, müşteri, arabaya binen çocuk, kasap, güvenlik"], ["Vapur", "kaptan, martılara simit atan, çaycı, sokak müzisyeni, turist, halatçı"],
  ["Kapadokya balonu", "pilot, fotoğraf çeken, evlenme teklif eden, yükseklikten korkan, rehber, turist"], ["Kayak merkezi", "eğitmen, ilk kez kayan, teleferikçi, sıcak çikolata satan, kurtarma ekibi, kızakçı"], ["Uzay istasyonu", "astronot, bilim insanı, tamirci, komutan, uzay turisti, doktor"], ["Denizaltı", "kaptan, telsizci, aşçı, makinist, sonarcı, acemi er"],
  ["Hayvanat bahçesi", "bakıcı, veteriner, ziyaretçi, biletçi, maymunlara bakan çocuk, rehber"], ["Sirk", "palyaço, ip cambazı, sihirbaz, akrobat, seyirci, sunucu"], ["Televizyon stüdyosu", "sunucu, kameraman, konuk, makyajcı, yönetmen, alkışlayan seyirci"], ["Spor salonu", "antrenör, ağırlık kaldıran, koşan, aynaya bakan, yeni üye, boksör"],
  ["İtfaiye", "itfaiye eri, amir, şoför, telsizci, kediyi kurtaran, stajyer"], ["Müze", "rehber, güvenlik, turist, öğrenci, müdür, resim inceleyen"], ["Köy düğünü", "davulcu, zurnacı, muhtar, aşçı, halaydaki, sağdıç"], ["Çay bahçesi", "garson, okey oynayan, çift, çocuk peşinde koşan anne, tavla ustası, çiçekçi"],
].map(([a, r]) => [a, b(r)]);

/* ---------- Yasak Kelime: kelime: beş yasaklı söz ---------- */
export const YASAK = `damacana: su, sucu, mutfak, pompa, plastik
simit: susam, çay, ekmek, halka, sokak
karpuz: yaz, çekirdek, kırmızı, meyve, peynir
şemsiye: yağmur, ıslanmak, açmak, güneş, plaj
kapıcı: apartman, ekmek, çöp, bina, daire
bayram: şeker, harçlık, el öpmek, tatil, kurban
halay: düğün, davul, zurna, mendil, oyun
kaynana: gelin, damat, anne, eş, evlilik
berber: saç, sakal, tıraş, makas, erkek
tavla: zar, pul, kahve, oyun, kapı
deniz: su, mavi, yüzmek, dalga, tuzlu
asansör: kat, bina, düğme, merdiven, çıkmak
buzdolabı: soğuk, yemek, mutfak, kapı, beyaz
televizyon: kumanda, izlemek, kanal, ekran, dizi
kumanda: televizyon, pil, tuş, kanal, uzaktan
futbol: top, kale, maç, gol, takım
hakem: düdük, maç, kart, futbol, saha
penaltı: gol, kaleci, on bir, futbol, vuruş
kaleci: gol, eldiven, futbol, kale, tutmak
ambulans: hastane, siren, doktor, hasta, acil
diş fırçası: macun, ağız, temizlemek, sabah, banyo
ayna: bakmak, cam, yansıma, yüz, banyo
yastık: uyumak, baş, yatak, yumuşak, yorgan
rüya: uyku, gece, görmek, kâbus, yatak
horlamak: uyku, ses, burun, gece, yatmak
nazar boncuğu: mavi, göz, takmak, kötü, cam
Türk kahvesi: fincan, fal, cezve, köpük, içmek
lokum: şeker, tatlı, gül, ikram, fıstık
baklava: tatlı, fıstık, şerbet, Gaziantep, dilim
döner: et, ekmek, dürüm, usta, kesmek
lahmacun: kıyma, hamur, limon, fırın, ince
mangal: et, kömür, ateş, piknik, köz
piknik: mangal, orman, sepet, yemek, örtü
turşu: ekşi, salatalık, kavanoz, sirke, tuz
yoğurt: süt, beyaz, ayran, kaşık, maya
ayran: yoğurt, su, tuz, içmek, köpük
limon: ekşi, sarı, sıkmak, çorba, meyve
soğan: ağlamak, doğramak, acı, koku, yemek
bal: arı, tatlı, kovan, sarı, kahvaltı
yumurta: tavuk, kahvaltı, kırmak, sarı, haşlamak
kelebek: böcek, uçmak, kanat, tırtıl, renkli
arı: bal, sokmak, çiçek, vızıldamak, kovan
örümcek: ağ, böcek, sekiz, bacak, korku
kaplumbağa: yavaş, kabuk, ev, sürünmek, hayvan
zürafa: boyun, uzun, hayvan, Afrika, sarı
penguen: buz, kutup, kuş, soğuk, siyah
aslan: orman, kral, yele, kükremek, hayvan
maymun: muz, ağaç, hayvan, taklit, kuyruk
papağan: konuşmak, kuş, tekrar, renkli, kafes
baykuş: gece, kuş, göz, ağaç, uğursuz
köpek balığı: deniz, diş, korku, yüzgeç, ısırmak
yunus: deniz, balık, zıplamak, akıllı, gösteri
ahtapot: kol, sekiz, deniz, mürekkep, hayvan
denizkızı: kuyruk, balık, masal, deniz, kadın
Nasreddin Hoca: eşek, fıkra, göl, maya, Akşehir
Keloğlan: masal, saç, anne, kel, kahraman
Karagöz: gölge, Hacivat, perde, oyun, kukla
define: hazine, altın, kazmak, harita, gömü
korsan: gemi, deniz, hazine, bacak, bayrak
vampir: kan, diş, gece, sarımsak, tabut
hayalet: beyaz, korku, ruh, ev, görünmez
uzaylı: gezegen, yeşil, gemi, dünya, yabancı
astronot: uzay, ay, roket, dünya, başlık
ay: gece, dünya, gökyüzü, güneş, dolunay
güneş: sıcak, sarı, gökyüzü, ay, yaz
gökkuşağı: renk, yağmur, yedi, gökyüzü, güneş
kar: beyaz, kış, soğuk, yağmak, top
kardan adam: kış, havuç, kar, burun, atkı
deprem: sallanmak, yer, bina, sarsıntı, fay
fırtına: rüzgâr, yağmur, deniz, şiddetli, hava
yangın: ateş, itfaiye, su, yanmak, duman
itfaiyeci: yangın, su, kırmızı, hortum, merdiven
öğretmen: okul, ders, öğrenci, sınıf, tahta
karne: okul, not, yıl, öğrenci, tatil
kopya: sınav, bakmak, yasak, öğrenci, kâğıt
teneffüs: okul, zil, ders, bahçe, ara
doktor: hasta, hastane, ilaç, beyaz, muayene
dişçi: diş, dolgu, ağız, ağrı, koltuk
iğne: batmak, hemşire, iplik, acı, ilaç
grip: hasta, burun, ateş, kış, öksürük
gözlük: göz, cam, görmek, takmak, numara
saat: zaman, kol, dakika, akrep, geç
takvim: gün, ay, yıl, yaprak, duvar
doğum günü: pasta, mum, yaş, hediye, kutlamak
yılbaşı: ağaç, gece, tombala, ocak, hindi
nişan: yüzük, evlenmek, söz, kurdele, kesmek
gelinlik: beyaz, düğün, giymek, evlenmek, duvak
kına: gelin, el, gece, düğün, yakmak
balayı: evlenmek, tatil, çift, otel, yeni
bebek: küçük, ağlamak, doğmak, bez, anne
emzik: bebek, ağız, ağlamak, susmak, plastik
dede: büyük, torun, yaşlı, baba, nine
komşu: ev, yan, kapı, apartman, tuz
misafir: ev, gelmek, ikram, terlik, çay
dedikodu: konuşmak, komşu, arka, söylemek, laf
fatura: ödemek, elektrik, su, ay, para
zam: fiyat, para, artmak, maaş, pahalı
indirim: ucuz, fiyat, mağaza, yüzde, alışveriş
pazarlık: fiyat, indirmek, satıcı, ucuz, pazar
veresiye: borç, defter, bakkal, para, sonra
kumbara: para, biriktirmek, bozuk, çocuk, domuz
bakkal: ekmek, dükkân, mahalle, veresiye, almak
market: alışveriş, kasa, almak, raf, poşet
taksi: sarı, şoför, araba, taksimetre, yol
dolmuş: minibüs, yolcu, şoför, durak, para
trafik: araba, yol, korna, ışık, sıkışmak
korna: araba, ses, basmak, trafik, şoför
emniyet kemeri: araba, takmak, bağlamak, kaza, koltuk
park etmek: araba, yer, durmak, otopark, geri
benzin: araba, depo, doldurmak, yakıt, istasyon
bisiklet: pedal, tekerlek, iki, sürmek, zincir
uçak: uçmak, pilot, hava, kanat, bilet
pilot: uçak, uçmak, hava, kaptan, üniforma
bavul: seyahat, kıyafet, tekerlek, tatil, doldurmak
tatil: deniz, otel, yaz, gitmek, dinlenmek
otel: tatil, oda, kalmak, yıldız, resepsiyon
plaj: kum, deniz, güneş, şezlong, havlu
güneş kremi: sürmek, yanmak, plaj, cilt, yaz
çadır: kamp, uyumak, doğa, kurmak, kumaş
harita: yol, ülke, bulmak, dünya, kâğıt
pusula: yön, kuzey, iğne, kaybolmak, harita
piramit: Mısır, üçgen, firavun, çöl, mezar
Kapadokya: balon, peri, baca, Nevşehir, uçmak
Boğaz: İstanbul, köprü, deniz, vapur, iki yaka
vapur: deniz, simit, martı, iskele, gemi
martı: deniz, kuş, simit, beyaz, vapur
köprü: geçmek, nehir, Boğaz, üst, araba
metro: yer altı, tren, istasyon, şehir, ray
lunapark: dönme dolap, eğlence, çarpışan araba, bilet, çocuk
salıncak: sallanmak, park, çocuk, ip, itmek
saklambaç: ebe, saymak, bulmak, sobe, oyun
misket: cam, yuvarlak, oyun, çocuk, renkli
uçurtma: rüzgâr, ip, uçmak, kuyruk, gökyüzü
balon: şişirmek, patlamak, hava, uçmak, doğum günü
palyaço: sirk, kırmızı burun, güldürmek, makyaj, peruk
sihirbaz: tavşan, şapka, numara, değnek, kaybolmak
gitar: tel, çalmak, müzik, akor, ağaç
davul: tokmak, ramazan, düğün, zurna, çalmak
mikrofon: ses, şarkı, konuşmak, sahne, tutmak
karaoke: şarkı, söylemek, mikrofon, ekran, söz
dans: müzik, oynamak, ayak, pist, düğün
fotoğraf: çekmek, makine, poz, resim, gülümsemek
selfie: fotoğraf, kendi, çekmek, telefon, kol
şarj: telefon, pil, fiş, bitmek, kablo
şifre: gizli, giriş, unutmak, rakam, hesap
internet: bağlanmak, kablosuz, site, bilgisayar, telefon
klavye: tuş, yazmak, bilgisayar, harf, fare
robot: makine, metal, insan, yapay, pil
ütü: kırışık, sıcak, gömlek, elbise, buhar
çamaşır makinesi: yıkamak, kirli, deterjan, giysi, dönmek
süpürge: temizlik, toz, yer, elektrikli, cadı
terlik: ayak, ev, giymek, anne, fırlatmak
pijama: uyumak, gece, giymek, yatak, rahat
kravat: boyun, takım elbise, bağlamak, erkek, ofis
patron: iş, maaş, çalışmak, müdür, kovmak
maaş: para, iş, ay, almak, çalışmak
emekli: çalışmak, yaşlı, maaş, iş, bitmek
sakız: çiğnemek, balon, ağız, nane, şişirmek
çikolata: tatlı, kakao, kahverengi, yemek, sütlü
dondurma: soğuk, külah, yaz, yalamak, top
patlamış mısır: sinema, yemek, tava, tuz, patlamak
çekirdek: çitlemek, ay, kabuk, dizi, tuzlu
sarımsak: koku, diş, vampir, ağız, yemek`.split("\n").map((s) => { const i = s.indexOf(":"); return [s.slice(0, i), b(s.slice(i + 1))]; });
