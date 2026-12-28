// Market ürünleri. Sunucu fiyat ve sahipliği, arayüz görünümü buradan okur.
import { AVATARS } from "./avatars.js";
import { ozelSatis } from "./ozel.js";

// Çerçeve görselleri /kozmetik/cerceve içinde
const F = [
  ["fr00", "Standart", 0],
  ["fr22", "Bakır", 120],
  ["fr07", "Gümüş Ay", 220],
  ["fr15", "Bahar Çiçeği", 240],
  ["fr12", "Okyanus", 360],
  ["fr23", "Kadim Ahşap", 390],
  ["fr01", "Alev Çemberi", 520],
  ["fr02", "Buz Kristali", 580],
  ["fr04", "Örümcek Ağı", 620],
  ["fr13", "Gökkuşağı", 620],
  ["fr03", "Şimşek", 650],
  ["fr10", "Neon Siber", 700],
  ["fr08", "Zümrüt", 640],
  ["fr18", "Güneş", 690],
  ["fr11", "Lav", 780],
  ["fr16", "Mekanik", 740],
  ["fr05", "Elmas", 950],
  ["fr26", "Yakut", 900],
  ["fr09", "Kozmik Galaksi", 1200],
  ["fr06", "Altın", 480],
  ["fr29", "Platin", 820],
  ["fr14", "Gölge", 880],
  ["fr30", "Kutsal Işık", 1300],
  ["fr17", "Kadim Rün", 980],
  ["fr20", "Ejderha Kralı", 1500],
  ["fr28", "Efsanevi Kraliyet", 1450],
  ["fr41", "Işıklı Çam", 700, 1],
  // Özel gün ürünleri: yalnızca kendi günlerinde satılır, alanlarda kalır.
  ["fr61", "Ramazan Kandili", 650, 2], ["fr62", "Bayram Şekeri", 550, 2], ["fr63", "Uçurtma Şenliği", 500, 2], ["fr64", "Gençlik Meşalesi", 600, 2], ["fr65", "Zafer Defnesi", 750, 2], ["fr66", "Cumhuriyet", 800, 2], ["fr67", "Yaz Güneşi", 550, 2],
];
/** Seviye ödülü çerçeveler: satılmaz, sv seviyesine ulaşınca verilir. */
const LF = [["fr51", "Bronz Yıldız", 10], ["fr52", "Gümüş Kanat", 20], ["fr53", "Altın Defne", 30], ["fr54", "Kristal Taht", 40], ["fr55", "Arena Efsanesi", 50]];
/** Yalnızca kazanılan çerçeveler. odul: nasıl kazanıldığı. */
const OF = [["fr71", "Gece Şampiyonu", "Büyük gece turnuvasını kazanan alır"], ["fr72", "Kış Yıldızı", "Kış Sezonu yolunun son basamağında kazanılır"]];
const EF = [
  ["ef00", "Efekt Yok", 0, null],
  ["ef01", "Alev", 500, { k: "rise", c: ["#ff4d1f", "#ff9a32", "#ffd34d"], n: 110, size: 9, bg: "#4a1006" }],
  ["ef02", "Buz", 500, { k: "fall", c: ["#ffffff", "#bdf1ff", "#55d9ff"], n: 34, size: 7, shape: "flake", bg: "#0f4f86" }],
  ["ef04", "Örümcek Ağı", 420, { k: "web", c: ["#e6dcff"], n: 0, bg: "#33204f" }],
  ["ef03", "Şimşek", 700, { k: "bolt", c: ["#fff27a", "#ffffff"], n: 3, bg: "#352c86" }],
  ["ef07", "Kıvılcım Yağmuru", 380, { k: "fall", c: ["#ffd98a", "#ffb03d", "#ffffff"], n: 46, size: 3, bg: "#5c3a12" }],
  ["ef08", "Buz Buharı", 450, { k: "mist", c: ["#dff7ff"], n: 14, size: 70, bg: "#1f5f7d" }],
  ["ef10", "Kor Patlaması", 760, { k: "burst", c: ["#ff5a1f", "#ffc53d", "#ffffff"], n: 40, size: 5, bg: "#6b1a0a" }],
  ["ef11", "Gökkuşağı", 950, { k: "rainbow", c: ["#ff4f5e", "#ffd83d", "#5fdc6a", "#3cc4ff", "#d36bff"], n: 24, size: 5, bg: "#4a2a8c" }],
  ["ef12", "Zehirli Sis", 720, { k: "mist", c: ["#8dff5a", "#3fbf4a"], n: 16, size: 70, bg: "#1c4a1a" }],
  ["ef13", "Gölge", 800, { k: "mist", c: ["#6a2bd8", "#0a0418"], n: 18, size: 80, bg: "#120824" }],
  ["ef14", "Ejderha Ateşi", 1400, { k: "dragon", c: ["#ff3d16", "#ff9a32", "#ffe37a"], n: 130, size: 11, bg: "#3d070d" }],
  ["ef15", "Kutsal Işık", 1300, { k: "rays", c: ["#fff3b0", "#ffffff"], n: 24, size: 4, bg: "#8a6414" }],
  ["ef05", "Elmas", 900, { k: "twinkle", c: ["#ffffff", "#8fe8ff"], n: 26, size: 11, shape: "gem", bg: "#17508c" }],
  ["ef09", "Beyaz Enerji", 850, { k: "bolt", c: ["#ffffff", "#bfe4ff"], n: 5, bg: "#2c4a78" }],
  ["ef06", "Kozmik Enerji", 1200, { k: "twinkle", c: ["#ffffff", "#ffd6ff", "#b99bff", "#ffca4b"], n: 60, size: 5, shape: "star", bg: "#2b0f63" }],
  ["ef41", "Kar Yağışı", 400, { k: "fall", c: ["#ffffff", "#e6f6ff"], n: 60, size: 5, shape: "snow", bg: "#1f4f8f" }, 1],
  ["ef42", "Havai Fişek", 900, { k: "burst", c: ["#ff4f5e", "#ffd83d", "#5fdc6a", "#3cc4ff", "#d36bff"], n: 70, size: 4, bg: "#1a1450" }, 1],
  ["ef61", "Yıldızlı Gece", 450, { k: "twinkle", c: ["#ffe08a", "#ffffff", "#b9c4ff"], n: 60, size: 6, shape: "star", bg: "#141247" }, 2],
  ["ef62", "Şeker Yağmuru", 400, { k: "fall", c: ["#ff6aa8", "#ffd83d", "#5fdc6a", "#3cc4ff", "#ff9640"], n: 60, size: 6, shape: "dot", bg: "#5b2a86" }, 2],
  ["ef63", "Balon Şenliği", 400, { k: "rainbow", c: ["#ff4f5e", "#ffd83d", "#5fdc6a", "#3cc4ff", "#ff7ac8"], n: 34, size: 8, bg: "#1f5fa8" }, 2],
  ["ef64", "Meşale", 500, { k: "rise", c: ["#e0162f", "#ff7a2a", "#fff0c0"], n: 110, size: 9, bg: "#4a0a1c" }, 2],
  ["ef65", "Zafer Kıvılcımı", 600, { k: "twinkle", c: ["#ffca4b", "#ff5a4f", "#ffffff"], n: 64, size: 7, shape: "star", bg: "#5e0c1f" }, 2],
  ["ef66", "Cumhuriyet Coşkusu", 650, { k: "burst", c: ["#ff2f3f", "#ffffff", "#ff8a8f"], n: 70, size: 4, bg: "#5a0716" }, 2],
  ["ef67", "Deniz Serinliği", 350, { k: "mist", c: ["#7df3ff", "#d8fbff"], n: 16, size: 72, bg: "#0c6f8f" }, 2],
];
export const EFFECTS = Object.fromEntries(EF.map(([id, , , e]) => [id, e]));
/** Yılbaşı paketi 15 Ocak gece yarısına kadar satılır; alanlarda kalır. */
export const NEWYEAR_END = Date.UTC(2027, 0, 15, 21);
const until = (u) => (u === 1 ? { until: NEWYEAR_END } : u === 2 ? { ozel: 1 } : {});
/** Ürün şu an satılıyor mu? Yılbaşı ve özel gün ürünleri her yıl kendi günlerinde yeniden açılır. */
export const satista = (i, t = Date.now()) => (!i.until && !i.ozel) || !!ozelSatis(i.id, t) || (!!i.until && t < i.until);

/** Maç tepkileri. t: hazır söz, big: hareketli. Görselleri /kozmetik/tepki içinde. */
export const REACTIONS = {
  begen: { n: "Beğendim" }, alkis: { n: "Alkış" }, gul: { n: "Gülmek" },
  cilgin: { n: "Çılgın", p: "tp01" }, parti: { n: "Parti", p: "tp01" }, havali: { n: "Havalı", p: "tp01" }, palyaco: { n: "Palyaço", p: "tp01" }, hayalet: { n: "Hayalet", p: "tp01" }, maymun: { n: "Görmedim", p: "tp01" },
  ates: { n: "Ateş", p: "tp02" }, bum: { n: "Bum", p: "tp02" }, ciglik: { n: "Çığlık", p: "tp02" }, beyin: { n: "Şok", p: "tp02" }, kizgin: { n: "Kızgın", p: "tp02" }, kuru: { n: "Kurukafa", p: "tp02" },
  s1: { t: "Yok artık!", p: "tp03" }, s2: { t: "Az kaldı!", p: "tp03" }, s3: { t: "Nasıl bildin?", p: "tp03" }, s4: { t: "Bu soru benim!", p: "tp03" }, s5: { t: "Kolaydı!", p: "tp03" }, s6: { t: "Helal olsun!", p: "tp03" }, s7: { t: "Hadi, hızlan!", p: "tp03" }, s8: { t: "Şans işte!", p: "tp03" },
  roket: { n: "Roket", p: "tp04", big: 1 }, tac: { n: "Taç", p: "tp04", big: 1 }, kupa: { n: "Kupa", p: "tp04", big: 1 }, ejderha: { n: "Ejderha", p: "tp04", big: 1 }, gokkusagi: { n: "Gökkuşağı", p: "tp04", big: 1 }, simsek: { n: "Şimşek", p: "tp04", big: 1 },
};
/** Kazanma dansları: maç bitince kazananın avatarı 3-4 saniye oynar. İlk ikisi herkeste ücretsizdir. */
const DN = [["dn00", "Zıplama", 0], ["dn01", "Sallanma", 0], ["dn02", "Takla", 250], ["dn03", "Robot Dansı", 300], ["dn04", "Ay Yürüyüşü", 350], ["dn05", "Kasırga", 450], ["dn06", "Disko", 550], ["dn07", "Roket", 650], ["dn08", "Şimşek Çarpması", 750], ["dn09", "Kral Selamı", 900]];
const TP = [["tp01", "Eğlence Paketi", 200], ["tp02", "Ateşli Paket", 300], ["tp03", "Hazır Sözler", 350], ["tp04", "Efsane Paketi", 600]];

/** Kalıcı unvanlar. Yalnızca en az 2 gerçek oyunculu, en az 5 soruluk oda maçlarında kazanılır. */
export const TITLES = [
  { id: "firtina", n: "FIRTINA", d: "Üst üste 3 maç kazan", c: "#5fd0ff" }, { id: "yenilmez", n: "YENİLMEZ", d: "Üst üste 5 maç kazan", c: "#ff9a4a" }, { id: "efsane", n: "EFSANE", d: "Üst üste 10 maç kazan", c: "#ffca4b" },
  { id: "kahin", n: "KÂHİN", d: "Aynı maçta 3 soruyu tam bil", c: "#c39bff" }, { id: "zihin", n: "ZİHİN OKUYUCU", d: "Aynı maçta 5 soruyu tam bil", c: "#ff8be0" }, { id: "yilbasi", n: "YILBAŞI YILDIZI", d: "Yılbaşı koleksiyonunu tamamla", c: "#8dffb0" },
  { id: "y2027", n: "2027 ŞAMPİYONU", d: "Yılbaşı Gecesi Turnuvası’nı kazan", c: "#ffd34d" }, { id: "gecesamp", n: "GECE ŞAMPİYONU", d: "Büyük gece turnuvası kazan", c: "#ff9ad0" }, { id: "geceyildiz", n: "GECE YILDIZI", d: "Büyük gece turnuvasında ikinci ya da üçüncü ol", c: "#8fe8ff" },
];

export const ITEMS = [
  ...AVATARS.map((a) => ({ id: a.id, kind: "av", name: a.n, price: a.price, ...until(a.until) })),
  ...F.map(([id, name, price, u]) => ({ id, kind: "fr", name, price, ...until(u) })),
  ...EF.map(([id, name, price, , u]) => ({ id, kind: "ef", name, price, ...until(u) })),
  ...TP.map(([id, name, price]) => ({ id, kind: "tp", name, price })),
  ...DN.map(([id, name, price]) => ({ id, kind: "dn", name, price })),
].sort((a, b) => a.price - b.price).concat(LF.map(([id, name, sv]) => ({ id, kind: "fr", name, price: 0, sv })), OF.map(([id, name, odul]) => ({ id, kind: "fr", name, price: 0, odul })));
export const FREE = { av: AVATARS.filter((a) => !a.price).map((a) => a.id) };

export const rarity = (p) => (p <= 0 ? ["Ücretsiz", 0] : p <= 250 ? ["Yaygın", 1] : p <= 450 ? ["Alışılmadık", 2] : p <= 700 ? ["Nadir", 3] : p <= 1000 ? ["Destansı", 4] : ["Efsanevi", 5]);

/** Maçta sıran gelince kullanılan tek kullanımlık jokerler. Satılmaz, çarktan kazanılır. */
export const JOKERS = [
  { k: "x2" }, { k: "guclu" }, { k: "casus" }, { k: "soru" }, { k: "ipucu" }, { k: "sure" },
];

export const SET_GOLD = 500;
export const SETS = [
  { id: "ejder", n: "Ejderha Koleksiyonu", ids: ["av11", "fr20", "ef14"] },
  { id: "kozmik", n: "Kozmik Koleksiyon", ids: ["av31", "av08", "fr09", "ef06"] },
  { id: "kutsal", n: "Kutsal Işık Koleksiyonu", ids: ["av21", "fr30", "fr18", "ef15"] },
  { id: "buz", n: "Buz Krallığı Koleksiyonu", ids: ["av24", "av32", "fr02", "ef02", "ef08"] },
  { id: "neon", n: "Neon Savaşçı Koleksiyonu", ids: ["av09", "fr10", "ef09"] },
  { id: "gokkusagi", n: "Gökkuşağı Koleksiyonu", ids: ["av35", "fr13", "ef11"] },
  { id: "anka", n: "Anka Koleksiyonu", ids: ["av36", "av22", "fr01", "ef01"] },
  { id: "golge", n: "Gölge Koleksiyonu", ids: ["av34", "av18", "fr14", "ef13"] },
  { id: "yilbasi", n: "Yılbaşı Koleksiyonu", ids: ["av41", "av42", "av43", "fr41", "ef41", "ef42"], until: NEWYEAR_END },
];
/** need: hesap bilgisi a ile kaçta kaç yapıldığı */
export const ACHIEVEMENTS = [
  { id: "ilk", n: "İlk Maç", d: "Bir maç tamamla", gold: 25, goal: 1, v: (a) => a.games },
  { id: "zafer", n: "İlk Zafer", d: "Bir maç kazan", gold: 40, goal: 1, v: (a) => a.wins },
  { id: "isabet", n: "Tam İsabet", d: "Bir cevabı tam bil", gold: 30, goal: 1, v: (a) => a.exact },
  { id: "mac10", n: "Müdavim", d: "10 maç tamamla", gold: 100, goal: 10, v: (a) => a.games },
  { id: "seri3", n: "Durdurulamaz", d: "Üst üste 3 maç kazan", gold: 120, goal: 3, v: (a) => a.best },
  { id: "isabet25", n: "Keskin Göz", d: "25 cevabı tam bil", gold: 150, goal: 25, v: (a) => a.exact },
  { id: "kat", n: "Her Telden", d: "10 farklı kategoride soru cevapla", gold: 100, goal: 10, v: (a) => a.cats.length },
  { id: "efsane", n: "Efsane Doğuyor", d: "Efsanevi bir avatar al", gold: 150, goal: 1, v: (a) => a.owned.filter((x) => ITEMS.some((i) => i.id === x && i.kind === "av" && i.price > 1000)).length },
  { id: "mac50", n: "Arena Emektarı", d: "50 maç tamamla", gold: 300, goal: 50, v: (a) => a.games },
  { id: "cerceve", n: "Koleksiyoncu", d: "Bütün çerçeveleri topla", gold: 1000, goal: F.filter((f) => !f[3]).length, v: (a) => a.owned.filter((x) => F.some((f) => f[0] === x && !f[3])).length },
  { id: "zafer100", n: "Arenanın Efendisi", d: "100 maç kazan", gold: 1000, goal: 100, v: (a) => a.wins },
  ...SETS.map((s) => ({ id: "set_" + s.id, n: s.n, d: "Koleksiyonun bütün parçalarını topla", gold: SET_GOLD, goal: s.ids.length, v: (a) => s.ids.filter((x) => a.owned.includes(x)).length })),
];
