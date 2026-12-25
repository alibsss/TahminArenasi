#!/usr/bin/env python3
"""Ana soru havuzundan (web/questions.json) online sürümün havuzunu üretir.

Ana havuza DOKUNMAZ. Aynı bilginin farklı cümleyle sorulduğu kayıtları teke indirir,
oyunda tahmin değeri olmayan kalıpları (saat dilimi, "kaynakta kaç dil listeli" gibi) dışarıda bırakır.
Kullanım:  python3 tools/build-questions.py
"""
import json, re, pathlib, hashlib
here = pathlib.Path(__file__).resolve().parent.parent
bank = json.loads((here.parent / "web/questions.json").read_text("utf-8-sig"))

COUNTRY_CATS = {"Coğrafya", "Ülkeler", "Kültür", "Dünya"}
# Herkesin bildiği, adı Türkçe yazılmış ülkeler
KNOWN = """Afganistan;Arnavutluk;Cezayir;Arjantin;Ermenistan;Avustralya;Avusturya;Azerbaycan;Bangladeş;Belarus;Belçika;Bolivya;Bosna-Hersek;Brezilya;Bulgaristan;Kamboçya;Kamerun;Kanada;Şili;Çin;Kolombiya;Hırvatistan;Küba;Çekya;Danimarka;Ekvador;Mısır;Estonya;Etiyopya;Finlandiya;Fransa;Gürcistan;Almanya;Gana;Yunanistan;Macaristan;İzlanda;Hindistan;Endonezya;İran;Irak;İrlanda;İsrail;İtalya;Japonya;Ürdün;Kazakistan;Kenya;Kuzey Kore;Güney Kore;Kuveyt;Letonya;Lübnan;Libya;Litvanya;Lüksemburg;Malezya;Malta;Meksika;Moldova;Monako;Moğolistan;Fas;Nepal;Hollanda;Yeni Zelanda;Nijerya;Norveç;Pakistan;Paraguay;Peru;Filipinler;Polonya;Portekiz;Katar;Romanya;Rusya;Suudi Arabistan;Senegal;Sırbistan;Singapur;Slovakya;Slovenya;Somali;Güney Afrika;İspanya;Sri Lanka;Sudan;İsveç;İsviçre;Suriye;Tayland;Tunus;Türkiye;Türkmenistan;Ukrayna;Birleşik Arap Emirlikleri;Birleşik Krallık;Amerika Birleşik Devletleri;Uruguay;Özbekistan;Venezuela;Vietnam;Yemen""".split(";")
# Sayım yöntemine göre cevabı değişen (deniz aşırı toprak, yeni sınır vb.) sınır soruları
AMBIGUOUS = {("komsu", n) for n in ("Fransa", "Kanada", "Danimarka", "Çin", "Fas", "İsrail", "Sırbistan")}
# Ana havuzda cevabı yanlış olanlar
AMBIGUOUS |= {("telefon", "Kazakistan"), ("komsu", "Hindistan"), ("alan", "Fransa"), ("komsu", "Mısır"), ("komsu", "Ürdün")}
CATMAP = {
 "Dünya": "Coğrafya", "Kültür": "Kültür ve Sanat",
 "Genel kültür": "Günlük Yaşam", "Ekonomi ve Günlük Yaşam": "Günlük Yaşam", "Yemek ve Mutfak": "Günlük Yaşam",
 "Hayvanlar": "Doğa ve Hayvanlar", "Müzik": "Kültür ve Sanat", "Sanat ve Kültür": "Kültür ve Sanat",
 "Edebiyat": "Kültür ve Sanat", "Sinema": "Kültür ve Sanat", "Oyunlar": "Teknoloji ve Oyun",
 "Teknoloji": "Teknoloji ve Oyun", "Dünya ve Coğrafya": "Coğrafya", "Mimari ve Yapılar": "Yapılar",
}
# Aynı bilgiyi yeniden soran, bozuk ya da fazla kolay kayıtlar (metnin başı)
DROP = [
 "Bir kilometre kaç metredir", "Bir kilogram kaç", "Bir düzine", "Bir asır", "Bir saat kaç dakikadır", "Bir litre su",
 "Bir bayt kaç", "Bir kilobyte", "Bir saatte kaç saniye", "Bir hektar",
 "Oksijenin periyodik", "Oksijen elementinin", "Altın elementinin", "Suyun deniz seviyesinde", "Suyun donma",
 "Standart atmosfer basıncında", "Işık saniyede", "Ses havada yaklaşık", "Bir su molekülünde", "Mutlak sıfır",
 "Maraton koşusu kaç", "Bir voleybol takımında sahada aynı", "Voleybolda bir takım", "Hentbolda bir takım",
 "Bir futbol takımının sahada", "Olimpiyat Oyunları normalde", "Basketbolda serbest",
 "Ay’ın Dünya etrafındaki", "Güneş Sistemi’ndeki en büyük", "Işığın Güneş'ten", "Mars'ın doğal uydularının", "Dünya'nın doğal uydusu",
 "Türkiye Büyük Millet Meclisi hangi", "Berlin Duvarı hangi yılda yıkıldı", "Amerika Birleşik Devletleri Bağımsızlık", "İnsanlığın Ay'a",
 "Oscar ödülleri ilk", "Bir standart piyanoda", "Bir filin gebelik", "Bir mavi balinanın",
 "Yetişkin bir insanda genellikle kaç diş", "Bir yetişkin insanın iskeletinde", "İnsan vücudunda kaç akciğer", "İnsan vücudundaki en büyük organ",
 "Golden Gate Köprüsü hangi yılda açıldı", "Pac-Man ilk kez", "Bir Rubik", "Ekvatorun uzunluğu", "Bir mil yaklaşık",
 "Japonya'daki Fuji", "Bir örümceğin", "Bir haftada", "Dünyanın en yüksek dağı Everest", "Türkiye'de kaç il bulunmaktadır",
]

def style(q):
    t = q.lower().replace("i̇", "i")
    if re.search(r"hangi yıl|kaç yılında|gösterim yılı|hangi yüzyıl", t): return "yil"
    if re.search(r"km²|kilometrekare|yüz ölç|toplam alan", t): return "alan"
    if re.search(r"kara sınırı|komşu", t): return "komsu"
    if "telefon" in t or "arama kodu" in t: return "telefon"
    if "atom numarası" in t: return "atom"
    if re.search(r"oyuncu", t): return "oyuncu"
    if re.search(r"kaç (bin |milyon |trilyon )?kilometre", t): return "mesafe"
    if re.search(r"kaç metre|yüksekliği|santimetre", t): return "yukseklik"
    if re.search(r"kaç (dakika|gün|saat|saniye|hafta|ay)", t): return "sure"
    if re.search(r"derece", t): return "derece"
    if re.search(r"mililitre|gram", t): return "miktar"
    return "adet"

out, seen, facts = [], set(), set()
hits = {d: 0 for d in DROP}
def add(c, q, a, s):
    k = re.sub(r"\W", "", q.lower())
    if k in seen: return
    seen.add(k)
    # Kimlik soru metninden türetilir: havuza ekleme yapılınca eski kimlikler değişmez.
    out.append({"i": hashlib.sha1(k.encode()).hexdigest()[:8], "c": c, "q": q, "a": a, "s": s})

TEMPL = re.compile(r"kara sınırı|komşu|saat dilim|dil |yüz ölç|km²|kilometrekare|telefon|idari b|eyalet|dil sayısı")
for x in bank:
    c, q, a = x["c"], x["q"].strip(), x["a"]
    if c in COUNTRY_CATS and TEMPL.search(q):
        s = style(q)
        if s not in ("alan", "komsu", "telefon"): continue
        name = max((n for n in KNOWN if q.startswith(n + " ") or q.startswith(n + "'") or q.startswith(n + "’")), key=len, default=None)
        if not name or (s, name) in facts or (s, name) in AMBIGUOUS: continue
        if s == "komsu" and a == 0: continue
        facts.add((s, name))
        text = {"alan": f"{name} yaklaşık kaç kilometrekaredir?",
                "komsu": f"{name} kaç ülkeyle kara sınırı paylaşır?",
                "telefon": f"{name} için uluslararası telefon kodu kaçtır?"}[s]
        add("Ülkeler", text, a, s)
        continue
    d = next((d for d in DROP if q.startswith(d)), None)
    if d: hits[d] += 1; continue
    add(CATMAP.get(c, c), q, a, style(q))
import importlib.util
spec = importlib.util.spec_from_file_location("extra", here / "tools/extra-questions.py")
extra = importlib.util.module_from_spec(spec); spec.loader.exec_module(extra)
before = len(out)
for c, q, a, s, src in extra.EXTRA: add(c, q, a, s)
assert len(out) - before == len(extra.EXTRA), "ek sorularda tekrar var"
assert all(hits.values()), [d for d, n in hits.items() if not n]
assert len({x["i"] for x in out}) == len(out)
(here / "src/questions.json").write_text("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in out) + "\n]\n", "utf-8")
from collections import Counter
print(len(bank), "->", len(out)); print(Counter(x["c"] for x in out)); print(Counter(x["s"] for x in out))
print("bulunamayan:", [n for n in KNOWN if ("alan",n) not in facts])
