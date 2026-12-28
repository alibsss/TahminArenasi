// Seviye ve günlük görev kuralları. Sunucu ve arayüz aynı kuralları buradan okur.
export const MAX_LEVEL = 50, LEVEL_GOLD = 25;
export const XP = { mac: 20, birinci: 30, tam: 10, gorev: 15 };
/** l seviyesinden sonrakine geçmek için gereken puan: 100, 125, 150 … */
export const need = (l) => 100 + 25 * (l - 1);
export function level(xp) {
  let l = 1; while (l < MAX_LEVEL && xp >= need(l)) xp -= need(l++);
  return l === MAX_LEVEL ? { l, cur: 0, need: 0 } : { l, cur: xp, need: need(l) };
}

/** z: 0 kolay, 1 orta, 2 zor. k: sayılan şey. Aynı gün iki görev aynı şeyi saymaz. */
export const TASK_GOLD = [20, 35, 50], ALL_GOLD = 40, LOGIN_GOLD = [10, 15, 25, 35, 50, 70, 100];
export const TASKS = [
  { id: "mac2", z: 0, k: "mac", goal: 2, n: "2 maç bitir" }, { id: "tepki5", z: 0, k: "tepki", goal: 5, n: "Maçta 5 tepki gönder" },
  { id: "tam1", z: 0, k: "tam", goal: 1, n: "Bir soruyu tam bil" }, { id: "puan15", z: 0, k: "puan", goal: 15, n: "Maçlarda toplam 15 puan topla" },
  { id: "tam3", z: 1, k: "tam", goal: 3, n: "3 soruyu tam bil" }, { id: "dost1", z: 1, k: "dost", goal: 1, n: "Bir arkadaşınla maç yap" }, { id: "resim1", z: 1, k: "resim", goal: 1, n: "Resimli bir soruyu tam bil" },
  { id: "kazan1", z: 1, k: "kazan", goal: 1, n: "Bir maç kazan" }, { id: "mac3", z: 1, k: "mac", goal: 3, n: "3 maç bitir" },
  { id: "kazan2", z: 2, k: "kazan", goal: 2, n: "2 maç kazan" }, { id: "tam5", z: 2, k: "tam", goal: 5, n: "5 soruyu tam bil" }, { id: "mac5", z: 2, k: "mac", goal: 5, n: "5 maç bitir" },
  { id: "puan60", z: 2, k: "puan", goal: 60, n: "Maçlarda toplam 60 puan topla" }, { id: "resim2", z: 2, k: "resim", goal: 2, n: "Resimli 2 soruyu tam bil" },
];
/** Üç görev seçer: her zorluktan bir tane, dünkülerden farklı, aynı şeyi saymayan. */
export function pickTasks(old, hasFriend, rnd = Math.random) {
  const out = [];
  for (const z of [2, 1, 0]) {
    const l = TASKS.filter((t) => t.z === z && !old.includes(t.id) && !out.some((o) => o.k === t.k) && (t.k !== "dost" || hasFriend));
    out.unshift(l[Math.floor(rnd() * l.length)]);
  }
  return out.map((t) => t.id);
}
/** Türkiye saatiyle gün (YYYY-AA-GG) ve saat. */
export const trDay = (t = Date.now()) => new Date(t + 3 * 36e5).toISOString().slice(0, 10);
export const trHour = (t = Date.now()) => new Date(t + 3 * 36e5).getUTCHours();
/** Görev hatırlatması gece 23.00 ile sabah 09.00 arasında gitmez. */
export const quiet = (t = Date.now()) => trHour(t) >= 23 || trHour(t) < 9;

/* ---------- haftalık lig ve günün sorusu ---------- */
export const LIG_GOLD = [150, 100, 50], GUNLUK_GOLD = 20, GUNLUK_SERI = 5, GUNLUK_EK = 50, GUNLUK_N = 5;
/** Haftanın pazartesi günü, Türkiye saatiyle (YYYY-AA-GG). */
export function trWeek(t = Date.now()) { const d = Math.floor((t + 3 * 36e5) / 864e5); return new Date((d - ((d + 3) % 7)) * 864e5).toISOString().slice(0, 10); }
export const weekLeft = (t = Date.now()) => Date.parse(trWeek(t)) - 3 * 36e5 + 7 * 864e5 - t;
/** Günün sorusunda yakınlık puanı: tam isabet 10. Yıllar farkla, diğerleri oranla ölçülür. */
export function yakinlik(v, a, s) {
  if (v === null || v === undefined) return 0;                         // uygulamadan çıkıldı, cevap yok
  const d = Math.abs(v - a), at = (l, x) => { const i = l.findIndex((m) => x <= m); return i < 0 ? 0 : 10 - i; };
  if (/yil$/.test(s ?? "")) return at([0, 1, 3, 5, 10, 15, 25, 40, 60, 90], d);
  return at([0, 0.01, 0.03, 0.05, 0.1, 0.18, 0.28, 0.4, 0.55, 0.75], d / Math.max(Math.abs(a), 1e-9));
}

/* ---------- soru paketleri ---------- */
export const PAKET_MIN = 5, PAKET_MAX = 50, PAKET_SAYI = 20, RENKLER = ["mor", "mavi", "deniz", "yesil", "sari", "turuncu", "kirmizi", "pembe"];

/* ---------- düello, turnuva, blöf ---------- */
export const DUELLO_GOLD = 30, DUELLO_GUN = 3, DUELLO_SURE = 864e5, KUPA_GOLD = { 4: [100], 8: [200, 75] }, KUPA_BEKLE = 60_000, BLOF_BAS = 10, BLOF_KOY = [1, 2, 3];

/* ---------- hediye ve kulüp ---------- */
export const HEDIYE_SV = 3, HEDIYE_GUN = 7, HEDIYE_NOT = ["Sana çok yakışır!", "İyi ki varsın!", "Doğum günün kutlu olsun!", "Tebrikler, hak ettin!", "Bir sonraki maç benim!", "Teşekkür ederim!", "Güle güle kullan!", "Seninle oynamak çok keyifli!"];
export const KULUP_SV = 5, KULUP_FIYAT = 200, KULUP_UYE = 20, KULUP_ODUL = 50;
export const AMBLEM = { kalkan: "Kalkan", aslan: "Aslan", kartal: "Kartal", kurt: "Kurt", ejderha: "Ejderha", kaplan: "Kaplan", yildiz: "Yıldız", alev: "Alev", simsek: "Şimşek", tac: "Taç", elmas: "Elmas", roket: "Roket" };

/* ---------- şampiyon çarkı ---------- */
/** k: ödül, y: çarktaki yazı, d: açıklama, a: ağırlık (büyük sayı daha sık), t: hesaba yazılan ödül türü. t'siz olanlar çantaya giren jokerlerdir. */
export const CARK = [
  { k: "g100", y: "100 ALTIN", d: "100 altın hesabına eklendi.", a: 11, t: "altin", v: 100 }, { k: "p2", y: "+2 PUAN", a: 7 }, { k: "esya", y: "SÜRPRİZ", d: "Marketten sende olmayan bir ürün kazandın.", a: 2, t: "esya" }, { k: "ipucu", y: "İPUCU", a: 7 }, { k: "ceza", y: "-5 PUAN", a: 3 },
  { k: "g250", y: "250 ALTIN", d: "250 altın hesabına eklendi.", a: 7, t: "altin", v: 250 }, { k: "x2", y: "X2 PUAN", a: 6 }, { k: "xp", y: "SEVİYE +40", d: "40 seviye puanı kazandın.", a: 9, t: "xp", v: 40 }, { k: "r3", y: "RAKİP -3", a: 6 },
  { k: "g1000", y: "1.000 ALTIN", d: "Büyük ödül! 1.000 altın hesabına eklendi.", a: 0.6, t: "altin", v: 1000 }, { k: "soru", y: "SORU DEĞİŞTİR", a: 6 }, { k: "p5", y: "+5 PUAN", a: 6 }, { k: "cift", y: "ÇİFT ÖDÜL", d: "İki ödül birden kazandın.", a: 5, t: "cift" }, { k: "guclu", y: "GÜÇLÜ İPUCU", a: 5 },
  { k: "g500", y: "500 ALTIN", d: "500 altın hesabına eklendi.", a: 3, t: "altin", v: 500 }, { k: "al", y: "TRANSFER", a: 6 }, { k: "casus", y: "CASUS", a: 5 }, { k: "r2", y: "RAKİP -2", a: 6 },
];
/** İkinci ve üçüncünün çarkları: aynı düzen, sırayla daha küçük ödüller. */
export const CARK2 = [
  { k: "g50", y: "50 ALTIN", d: "50 altın hesabına eklendi.", a: 11, t: "altin", v: 50 }, { k: "p2", y: "+2 PUAN", a: 7 }, { k: "xp25", y: "SEVİYE +25", d: "25 seviye puanı kazandın.", a: 9, t: "xp", v: 25 }, { k: "ipucu", y: "İPUCU", a: 7 }, { k: "ceza", y: "-5 PUAN", a: 3 }, { k: "g100", y: "100 ALTIN", d: "100 altın hesabına eklendi.", a: 7, t: "altin", v: 100 }, { k: "r2", y: "RAKİP -2", a: 6 }, { k: "casus", y: "CASUS", a: 5 }, { k: "g500", y: "500 ALTIN", d: "500 altın hesabına eklendi.", a: 0.6, t: "altin", v: 500 }, { k: "soru", y: "SORU DEĞİŞTİR", a: 6 }, { k: "p5", y: "+5 PUAN", a: 5 }, { k: "cift", y: "ÇİFT ÖDÜL", d: "İki ödül birden kazandın.", a: 3, t: "cift" }, { k: "g250", y: "250 ALTIN", d: "250 altın hesabına eklendi.", a: 3, t: "altin", v: 250 }, { k: "x2", y: "X2 PUAN", a: 4 }, { k: "al", y: "TRANSFER", a: 5 },
];
export const CARK3 = [
  { k: "g25", y: "25 ALTIN", d: "25 altın hesabına eklendi.", a: 11, t: "altin", v: 25 }, { k: "p2", y: "+2 PUAN", a: 8 }, { k: "xp15", y: "SEVİYE +15", d: "15 seviye puanı kazandın.", a: 9, t: "xp", v: 15 }, { k: "ipucu", y: "İPUCU", a: 7 }, { k: "ceza", y: "-5 PUAN", a: 3 }, { k: "g50", y: "50 ALTIN", d: "50 altın hesabına eklendi.", a: 7, t: "altin", v: 50 }, { k: "r2", y: "RAKİP -2", a: 7 }, { k: "soru", y: "SORU DEĞİŞTİR", a: 6 }, { k: "g250", y: "250 ALTIN", d: "250 altın hesabına eklendi.", a: 0.6, t: "altin", v: 250 }, { k: "casus", y: "CASUS", a: 4 }, { k: "g100", y: "100 ALTIN", d: "100 altın hesabına eklendi.", a: 3, t: "altin", v: 100 }, { k: "al", y: "TRANSFER", a: 5 },
];
/** Bitiriş sırasına göre çark: CARKLAR[1] birincinin. Aynı anahtar her çarkta aynı ödüldür. */
export const CARKLAR = { 1: CARK, 2: CARK2, 3: CARK3 };
export const carkOdul = (k) => [...CARK, ...CARK2, ...CARK3].find((c) => c.k === k);

/* ---------- büyük gece turnuvası ---------- */
/** Herkes aynı anda oynar. Süreler ms: soru, sonuç ekranı ve ağ gecikmesi payı. */
export const GECE_SORU = 20_000, GECE_PAY = 1500, GECE_CEVAP = 9000, GECE_TUR = GECE_SORU + GECE_PAY + GECE_CEVAP, GECE_N = 12, GECE_GOLD = [1000, 500, 250], GECE_KATIL = 100, GECE_EN_AZ = 3;
export const YILBASI_GECE = { id: "yb2027", ad: "Yılbaşı Gecesi Turnuvası", bas: Date.parse("2026-12-31T21:00:00+03:00"), n: GECE_N };
/** t anında turnuva nerede: bekle, soru, topla (cevaplar toplanıyor), cevap, bitti. kalan: bu bölümün bitmesine kalan süre. */
export function geceAn(g, t) {
  const d = t - g.bas; if (d < 0) return { faz: "bekle", i: -1, kalan: -d };
  const i = Math.floor(d / GECE_TUR), x = d % GECE_TUR; if (i >= g.n) return { faz: "bitti", i: g.n, kalan: 0 };
  return x < GECE_SORU ? { faz: "soru", i, kalan: GECE_SORU - x } : x < GECE_SORU + GECE_PAY ? { faz: "topla", i, kalan: GECE_SORU + GECE_PAY - x } : { faz: "cevap", i, kalan: GECE_TUR - x };
}
export const geceSon = (g) => g.bas + g.n * GECE_TUR;

/* ---------- sezon yolu ---------- */
export const YOL_ADIM = 100, YOL_GUNLUK = 40, SEZON_ILK = "2027-01";
const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export const trAy = (t = Date.now()) => trDay(t).slice(0, 7);
export const sezonAdi = (ay) => (ay === "2027-01" ? "Kış Sezonu" : `${AYLAR[Number(ay.slice(5)) - 1]} Sezonu`);
/** Sezonun bitişi: ayın son gününün gece yarısı, Türkiye saatiyle. */
export const sezonSon = (ay) => { const [y, m] = ay.split("-").map(Number); return Date.UTC(y, m, 1) - 3 * 36e5; };
/** 30 basamağın ödülleri. t: altin, joker, esya ya da cerceve. Son basamak o sezona özeldir. */
export const yol = (ay) => Array.from({ length: 30 }, (_, i) => {
  const n = i + 1; if (n === 30) return ay === "2027-01" ? { t: "cerceve", v: "fr72" } : { t: "altin", v: 1000 };
  if (n % 10 === 0) return { t: "esya" }; if (n % 5 === 0) return { t: "altin", v: 100 + n * 6 };
  return n % 3 === 0 ? { t: "joker", v: ["ipucu", "x2", "guclu", "casus", "soru"][Math.floor(n / 3) % 5] } : { t: "altin", v: 20 + n * 2 };
});

/* ---------- oyuncu soruları ---------- */
export const ONERI_BEKLE = 5, ONERI_GOLD = 75;
