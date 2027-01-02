// Giriş ödülü, sezon yolu, koleksiyon albümü ve haftalık turnuva saati. Sunucu öder, telefon yalnızca gösterir.
import { ITEM, urun } from "./urun.js";

/** Yedi günlük giriş ödülü. Yedinci gün bir de ürün çıkar; bir gün atlanırsa baştan başlar. */
export const GIRIS_TL = [20, 25, 30, 40, 50, 60, 100], GIRIS_URUN = 100;

/* Sezon: her ay 20 basamak. Maçlarda kazanılan seviye puanı burada da sayılır. */
export const SEZ_ADIM = 60, SEZ_N = 20, SEZ_ILK = "2027-01";
export const SEZON = [["Kış masalı", "kure"], ["Sevgi ayı", "yurek"], ["Rüzgâr ayı", "ucurtma"], ["Bahar", "tavsan"], ["Kiraz mevsimi", "kiraz"], ["Yaz başı", "dondurma"], ["Deniz ayı", "fener"], ["Karpuz mevsimi", "karpuz"], ["Sonbahar", "palamut"], ["Hasat ayı", "kabak"], ["Yağmur ayı", "semsiye"], ["Yılbaşı", "cam"]];
export const AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export const sezonAy = (gun) => (gun.slice(0, 7) < SEZ_ILK ? SEZ_ILK : gun.slice(0, 7));
export const sezonBilgi = (ay) => { const i = +ay.slice(5) - 1; return { ay: AY[i], ad: SEZON[i][0], tas: SEZON[i][1] }; };
/** Basamağın ödülü (1-20): { tl } | { urun: en yüksek fiyat } | { tas } */
export const sezonOdul = (ay, i) => (i === SEZ_N ? { tas: sezonBilgi(ay).tas } : i % 5 === 0 ? { urun: 50 * (i / 5 + 1) } : { tl: 15 + 5 * Math.ceil(i / 3) });

/** Takımlar: [kod, ad, parçalar, TL] */
export const ALBUM = [
  ["kahve", "Kahvehane", ["tas/cay", "tas/fincan", "tas/simit", "tahta/kahve"], 150],
  ["semiz", "Semizkumlar", ["tas/damacana", "tas/tup", "tas/kaplum", "tahta/sahil"], 200],
  ["sans", "Şans", ["tas/nazar", "iz/yonca", "kir/yonca", "kazan/yonca"], 200],
  ["ask", "Sevda", ["tas/lale", "iz/kalp", "kir/kalp", "kazan/kalp", "tahta/sakura"], 250],
  ["deniz", "Derin deniz", ["tas/gemi", "iz/damla", "kir/su", "kazan/su", "tahta/deniz"], 250],
  ["kis", "Kış", ["tas/penguen", "tas/kardan", "iz/kar", "zar/buz", "tahta/yilbasi"], 250],
  ["orman", "Orman", ["tas/mantar", "tas/baykus", "iz/yaprak", "kir/yaprak", "tahta/orman"], 200],
  ["muzik", "Müzik", ["iz/nota", "kir/nota", "kazan/nota", "ses/davul", "ses/fanfar"], 250],
  ["neon", "Neon", ["iz/neon", "zar/neon", "kir/neon", "kazan/neon", "tahta/neon"], 500],
  ["uzay", "Uzay", ["tas/roket", "tas/ufo", "tas/gezegen", "iz/galaksi", "tahta/uzay"], 800],
  ["ates", "Ateş", ["tas/ejder", "iz/lav", "zar/lav", "kir/meteor", "tahta/lav", "ses/ejder"], 900],
  ["ev", "Hayalimdeki ev", ["evz/cini", "evo/cesme", "evk/isik", "evb/turk"], 300],
  ["anka", "Anka", ["tas/anka", "iz/anka", "kir/anka", "kazan/anka"], 1000],
];
/** Sahip olunmayan, fiyatı sınırı aşmayan rastgele ürün. */
export function hediyeUrun(own, en, rnd) { const l = Object.entries(ITEM).flatMap(([c, x]) => x.filter((u) => u[2] !== null && u[2] > 0 && u[2] <= en && !own.includes(`${c}/${u[0]}`)).map((u) => `${c}/${u[0]}`)); return l.length ? l[Math.floor(rnd() * l.length)] : null; }
export const urunAd = (id) => { const [c, k] = id.split("/"); return urun(c, k)?.[1] ?? id; };

/** Haftalık turnuva: cumartesi 21.00, Türkiye saati. Başladıktan sonraki iki saat boyunca aynı turnuva gösterilir. */
export const HAFTA_KOD = "HAFT", HAFTA_KAT = 2;
export function haftaBas(t) { const G = 864e5, d = Math.floor((t + 3 * 36e5) / G), b = (d + 6 - ((d + 4) % 7)) * G + 18 * 36e5; return t > b + 2 * 36e5 ? b + 7 * G : b; }
