// Market ürünleri. Sunucu fiyat ve sahipliği, arayüz görünümü buradan okur.
import { AVATARS } from "./avatars.js";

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
];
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
];
export const EFFECTS = Object.fromEntries(EF.map(([id, , , e]) => [id, e]));
export const ITEMS = [
  ...AVATARS.map((a) => ({ id: a.id, kind: "av", name: a.n, price: a.price })),
  ...F.map(([id, name, price]) => ({ id, kind: "fr", name, price })),
  ...EF.map(([id, name, price]) => ({ id, kind: "ef", name, price })),
].sort((a, b) => a.price - b.price);
export const FREE = { av: AVATARS.filter((a) => !a.price).map((a) => a.id) };

export const rarity = (p) => (p <= 0 ? ["Ücretsiz", 0] : p <= 250 ? ["Yaygın", 1] : p <= 450 ? ["Alışılmadık", 2] : p <= 700 ? ["Nadir", 3] : p <= 1000 ? ["Destansı", 4] : ["Efsanevi", 5]);

/** Maçta sıran gelince kullanılan tek kullanımlık jokerler. */
export const JOKERS = [
  { k: "sure", price: 40 }, { k: "ipucu", price: 60 }, { k: "casus", price: 90 }, { k: "guclu", price: 110 }, { k: "x2", price: 130 }, { k: "soru", price: 70 },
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
  { id: "cerceve", n: "Koleksiyoncu", d: "Bütün çerçeveleri topla", gold: 1000, goal: F.length, v: (a) => a.owned.filter((x) => x.startsWith("fr")).length },
  { id: "zafer100", n: "Arenanın Efendisi", d: "100 maç kazan", gold: 1000, goal: 100, v: (a) => a.wins },
  ...SETS.map((s) => ({ id: "set_" + s.id, n: s.n, d: "Koleksiyonun bütün parçalarını topla", gold: SET_GOLD, goal: s.ids.length, v: (a) => s.ids.filter((x) => a.owned.includes(x)).length })),
];
