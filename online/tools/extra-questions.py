"""Kaynaktan alınmış ek sorular. build-questions.py bu listeyi havuza katar.
Kaynaklar 25 Aralık 2026'da okundu. Her blokta kaynağın adresi yazılıdır."""
EXTRA = []
def add(cat, style, src, rows):
    for q, a in rows: EXTRA.append((cat, q, a, style, src))
W = "https://en.wikipedia.org/wiki/"

PLAKA = "Adana Adıyaman Afyonkarahisar Ağrı Amasya Ankara Antalya Artvin Aydın Balıkesir Bilecik Bingöl Bitlis Bolu Burdur Bursa Çanakkale Çankırı Çorum Denizli Diyarbakır Edirne Elazığ Erzincan Erzurum Eskişehir Gaziantep Giresun Gümüşhane Hakkâri Hatay Isparta Mersin İstanbul İzmir Kars Kastamonu Kayseri Kırklareli Kırşehir Kocaeli Konya Kütahya Malatya Manisa Kahramanmaraş Mardin Muğla Muş Nevşehir Niğde Ordu Rize Sakarya Samsun Siirt Sinop Sivas Tekirdağ Tokat Trabzon Tunceli Şanlıurfa Uşak Van Yozgat Zonguldak Aksaray Bayburt Karaman Kırıkkale Batman Şırnak Bartın Ardahan Iğdır Yalova Karabük Kilis Osmaniye Düzce".split()
assert len(PLAKA) == 81
add("Türkiye", "plaka", W + "Provinces_of_Turkey", [(f"{n} ilinin plaka kodu kaçtır?", i + 1) for i, n in enumerate(PLAKA)])
add("Türkiye", "alan", W + "Provinces_of_Turkey", [(f"{n} ili yaklaşık kaç kilometrekaredir?", a) for n, a in {
    "Adana": 14046, "Ankara": 25402, "Antalya": 20791, "Bursa": 10886, "Çanakkale": 9950, "Denizli": 11804, "Diyarbakır": 15204, "Edirne": 6098,
    "Erzurum": 25331, "Eskişehir": 13902, "Gaziantep": 6845, "Hatay": 5831, "Mersin": 15512, "İzmir": 12016, "Kars": 10139, "Kayseri": 17109,
    "Kocaeli": 3625, "Konya": 40814, "Muğla": 12949, "Rize": 3922, "Samsun": 9364, "Sivas": 28567, "Trabzon": 4664, "Şanlıurfa": 19336, "Van": 19414, "Yalova": 850}.items()])
add("Türkiye", "yukseklik", W + "List_of_mountains_in_Turkey", [
    ("Büyük Ağrı Dağı yaklaşık kaç metredir?", 5137), ("Küçük Ağrı Dağı yaklaşık kaç metredir?", 3896), ("Süphan Dağı yaklaşık kaç metredir?", 4058),
    ("Erciyes Dağı yaklaşık kaç metredir?", 3916), ("Kaçkar Dağı yaklaşık kaç metredir?", 3932), ("Uludağ yaklaşık kaç metredir?", 2543),
    ("Aladağlar'daki Büyük Demirkazık zirvesi yaklaşık kaç metredir?", 3756), ("Denizli'deki Honaz Dağı yaklaşık kaç metredir?", 2571),
    ("Antalya'daki Tahtalı Dağı yaklaşık kaç metredir?", 2366), ("Kaz Dağı yaklaşık kaç metredir?", 1770), ("Manisa'daki Spil Dağı yaklaşık kaç metredir?", 1517)])
add("Türkiye", "mesafe", W + "List_of_rivers_of_Turkey", [
    ("Kızılırmak yaklaşık kaç kilometre uzunluğundadır?", 1350), ("Sakarya Nehri yaklaşık kaç kilometre uzunluğundadır?", 824),
    ("Büyük Menderes Nehri yaklaşık kaç kilometre uzunluğundadır?", 548), ("Ceyhan Nehri yaklaşık kaç kilometre uzunluğundadır?", 509), ("Gediz Nehri yaklaşık kaç kilometre uzunluğundadır?", 401)])
add("Türkiye", "alan", W + "List_of_lakes_of_Turkey", [
    ("Van Gölü yaklaşık kaç kilometrekaredir?", 3755), ("Beyşehir Gölü yaklaşık kaç kilometrekaredir?", 656), ("Eğirdir Gölü yaklaşık kaç kilometrekaredir?", 482),
    ("İznik Gölü yaklaşık kaç kilometrekaredir?", 308), ("Sapanca Gölü yaklaşık kaç kilometrekaredir?", 47)])
add("Türkiye", "yukseklik", W + "List_of_lakes_of_Turkey", [("Van Gölü'nün en derin yeri yaklaşık kaç metredir?", 451)])
add("Türkiye", "adet", W + "Istanbul", [("İstanbul'un kaç ilçesi vardır?", 39)])
add("Türkiye", "yil", W + "Istanbul", [("İstanbul'da M1 metro hattı hangi yılda açıldı?", 1989), ("Marmaray tüneli hangi yılda açıldı?", 2013), ("İstanbul Havalimanı hangi yılda açıldı?", 2019)])
add("Türkiye", "yukseklik", W + "Istanbul", [("İstanbul'un en yüksek tepesi Aydos kaç metredir?", 537)])
add("Yapılar", "yukseklik", W + "Istanbul", [("Ayasofya'nın kubbe çapı yaklaşık kaç metredir?", 31)])
add("Yapılar", "yukseklik", W + "List_of_bridges_in_Turkey", [
    ("1915 Çanakkale Köprüsü'nün iki kulesi arasındaki açıklık kaç metredir?", 2023), ("Osmangazi Köprüsü'nün toplam uzunluğu kaç metredir?", 2682),
    ("Yavuz Sultan Selim Köprüsü'nün iki kulesi arasındaki açıklık kaç metredir?", 1408)])
add("Yapılar", "yil", W + "List_of_bridges_in_Turkey", [("1915 Çanakkale Köprüsü hangi yılda açıldı?", 2022), ("Fatih Sultan Mehmet Köprüsü hangi yılda açıldı?", 1988),
    ("Osmangazi Köprüsü hangi yılda açıldı?", 2016), ("Diyarbakır'daki Malabadi Köprüsü hangi yılda tamamlandı?", 1147)])
add("Yapılar", "yukseklik", W + "List_of_tallest_buildings_and_structures", [("New York'taki Empire State binasının çatı yüksekliği kaç metredir?", 381), ("Malezya'daki Petronas Kuleleri kaç metredir?", 452),
    ("Tayvan'daki Taipei 101 kaç metredir?", 508), ("Toronto'daki CN Kulesi yaklaşık kaç metredir?", 553), ("Tokyo Skytree kulesi kaç metredir?", 634), ("Moskova'daki Ostankino Kulesi kaç metredir?", 540), ("Chicago'daki Willis Kulesi yaklaşık kaç metredir?", 442)])
add("Yapılar", "yil", W + "List_of_tallest_buildings_and_structures", [("Empire State binası hangi yılda tamamlandı?", 1931), ("Toronto'daki CN Kulesi hangi yılda tamamlandı?", 1976)])
N = "https://nssdc.gsfc.nasa.gov/planetary/factsheet/"
add("Uzay", "mesafe", N, [(f"{n} yaklaşık kaç kilometre çapındadır?", a) for n, a in {"Merkür": 4879, "Venüs": 12104, "Mars": 6792, "Satürn": 120536, "Uranüs": 51118, "Neptün": 49528, "Plüton": 2376, "Ay": 3475}.items()]
    + [("Mars'ın Güneş'e ortalama uzaklığı kaç milyon kilometredir?", 228), ("Merkür'ün Güneş'e ortalama uzaklığı yaklaşık kaç milyon kilometredir?", 58), ("Neptün'ün Güneş'e ortalama uzaklığı kaç milyon kilometredir?", 4515), ("Dünya, Güneş çevresinde saniyede yaklaşık kaç kilometre yol alır?", 29.8)])
add("Uzay", "sure", N, [("Mars'ın Güneş çevresindeki bir turu kaç Dünya günü sürer?", 687), ("Merkür'ün Güneş çevresindeki bir turu kaç Dünya günü sürer?", 88), ("Venüs'ün Güneş çevresindeki bir turu yaklaşık kaç Dünya günü sürer?", 225), ("Jüpiter'de bir gün yaklaşık kaç saat sürer?", 9.9)])
add("Uzay", "derece", N, [("Venüs'ün ortalama sıcaklığı kaç santigrat derecedir?", 464)])
add("Uzay", "adet", N, [("Plüton'un bilinen kaç uydusu vardır?", 5)])
F = W + "FIFA_World_Cup"
add("Spor", "yil", F, [("İlk FIFA Dünya Kupası hangi yılda düzenlendi?", 1930), ("Türkiye futbolda Dünya üçüncüsü olduğunda yıl kaçtı?", 2002), ("Güney Afrika FIFA Dünya Kupası'na hangi yılda ev sahipliği yaptı?", 2010), ("Meksika FIFA Dünya Kupası'na ilk kez hangi yılda ev sahipliği yaptı?", 1970)])
add("Spor", "adet", F, [("1930'daki ilk FIFA Dünya Kupası'na kaç takım katıldı?", 13), ("2026 FIFA Dünya Kupası'nda kaç takım vardı?", 48), ("Brezilya erkek futbol takımı 2026 sonuna kadar kaç kez Dünya Kupası kazandı?", 5), ("Just Fontaine 1958 Dünya Kupası'nda kaç gol attı?", 13)])
add("Spor", "yukseklik", F, [("FIFA Dünya Kupası'nın boyu yaklaşık kaç santimetredir?", 36)])
O = W + "Summer_Olympic_Games"
add("Spor", "yil", O, [(f"{c} Yaz Olimpiyatları hangi yılda düzenlendi?", y) for c, y in {"Pekin": 2008, "Sidney": 2000, "Atlanta": 1996, "Barselona": 1992, "Seul": 1988, "Moskova": 1980, "Montreal": 1976, "Münih": 1972, "Roma": 1960, "Rio de Janeiro": 2016}.items()])
add("Spor", "adet", O, [("1896 Atina Olimpiyatları'na kaç ülke katıldı?", 14), ("1896 Atina Olimpiyatları'nda kaç yarışma yapıldı?", 43), ("2024 Paris Olimpiyatları'nda kaç yarışma yapıldı?", 329), ("Londra Yaz Olimpiyatları'na kaç kez ev sahipliği yaptı?", 3)])
S = W + "List_of_sultans_of_the_Ottoman_Empire"
add("Tarih", "yil", S, [(f"{n} hangi yılda tahta çıktı?", y) for n, y in {"I. Murad": 1362, "Yıldırım Bayezid": 1389, "Çelebi Mehmed": 1413, "Yavuz Sultan Selim": 1512, "Kanuni Sultan Süleyman": 1520, "I. Ahmed": 1603, "II. Osman (Genç Osman)": 1618, "IV. Murad": 1623, "III. Ahmed": 1703, "III. Selim": 1789, "II. Mahmud": 1808, "Sultan Abdülmecid": 1839, "II. Abdülhamid": 1876}.items()] + [("Osmanlı saltanatı hangi yılda sona erdi?", 1922)])
add("Tarih", "adet", S, [("Osmanlı tahtına toplam kaç padişah çıktı?", 36)])
add("Tarih", "sure", S, [("Kanuni Sultan Süleyman yaklaşık kaç yıl tahtta kaldı?", 46), ("II. Abdülhamid yaklaşık kaç yıl tahtta kaldı?", 33)])
A = W + "Mustafa_Kemal_Atat%C3%BCrk"
add("Tarih", "yil", A, [("Atatürk Samsun'a hangi yılda çıktı?", 1919), ("Sakarya Meydan Muharebesi hangi yılda yapıldı?", 1921), ("Büyük Taarruz hangi yılda yapıldı?", 1922), ("Halifelik hangi yılda kaldırıldı?", 1924), ("Şapka Kanunu hangi yılda çıktı?", 1925), ("Yeni Türk alfabesi hangi yılda kabul edildi?", 1928), ("Mustafa Kemal'e Atatürk soyadı hangi yılda verildi?", 1934)])
add("Tarih", "adet", A, [("Atatürk vefat ettiğinde kaç yaşındaydı?", 57)])
I = W + "Timeline_of_historic_inventions"
add("Bilim", "yil", I, [("Montgolfier kardeşlerin balonuyla ilk insanlı uçuş hangi yılda yapıldı?", 1783), ("Edward Jenner çiçek aşısını hangi yılda uyguladı?", 1796), ("Alessandro Volta ilk pili hangi yılda yaptı?", 1800), ("Richard Trevithick'in ilk buharlı lokomotifi hangi yılda çalıştı?", 1804)])
add("Doğa ve Hayvanlar", "hiz", W + "Fastest_animals", [("Gökdoğan dalışta saatte en fazla kaç kilometre hıza ulaşır?", 389), ("Güvercin saatte en fazla yaklaşık kaç kilometre hıza ulaşır?", 149), ("Fregat kuşu saatte en fazla kaç kilometre hıza ulaşır?", 153), ("Springbok antilobu saatte en fazla kaç kilometre hıza ulaşır?", 88), ("Meksika serbest kuyruklu yarasası saatte en fazla kaç kilometre hıza ulaşır?", 160)])
add("Coğrafya", "ada", W + "List_of_countries_by_number_of_islands", [(f"{n} yaklaşık kaç adaya sahiptir?", a) for n, a in {"İsveç": 267570, "Norveç": 239057, "Endonezya": 17508, "Japonya": 14125, "Filipinler": 7641, "Yunanistan": 6000}.items()])
add("Coğrafya", "mesafe", W + "List_of_river_systems_by_length", [(f"{n} Nehri yaklaşık kaç kilometre uzunluğundadır?", a) for n, a in {"Amazon": 6400, "Yangtze": 6300, "Kongo": 4700, "Lena": 4400, "Mekong": 4350, "Nijer": 4200, "Tuna": 2888}.items()])
G = W + "List_of_best-selling_video_games"
add("Teknoloji ve Oyun", "yil", G, [(f"{n} oyunu ilk kez hangi yılda çıktı?", y) for n, y in {"GTA V": 2013, "The Elder Scrolls V: Skyrim": 2011, "The Witcher 3": 2015, "Red Dead Redemption 2": 2018, "PUBG": 2017, "Pokémon Red ve Blue": 1996, "Sonic the Hedgehog": 1991, "Cyberpunk 2077": 2020, "Stardew Valley": 2016, "Wii Sports": 2006}.items()])
add("Teknoloji ve Oyun", "satis", G, [("Minecraft 2026 sonuna kadar yaklaşık kaç milyon kopya sattı?", 425), ("GTA V 2026 sonuna kadar yaklaşık kaç milyon kopya sattı?", 235)])
# Ülkeler: world-countries (mledoze/countries) açık veri kümesi. Alan km², komşu sayısı, telefon kodu.
C = "https://github.com/mledoze/countries"
for n, area, border, tel in __import__("json").loads((__import__("pathlib").Path(__file__).parent / "extra-countries.json").read_text("utf-8")):
    add("Ülkeler", "alan", C, [(f"{n} yaklaşık kaç kilometrekaredir?", area)])
    if border: add("Ülkeler", "komsu", C, [(f"{n} kaç ülkeyle kara sınırı paylaşır?", border)])
    if tel: add("Ülkeler", "telefon", C, [(f"{n} için uluslararası telefon kodu kaçtır?", tel)])
