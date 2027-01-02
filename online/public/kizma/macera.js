// Macera haritası: 40 bölüm, dört bölge, dört patron. Kuralları sunucu da telefon da buradan okur; yıldızı sunucu verir.
import { SEAT, newGame } from "./motor.js";

export const BOLGE = [["Mahalle", "mahalle", "#57b0d8", "#1f6a5a"], ["Kahvehane", "kahve", "#c07a3a", "#5a2e12"], ["Sahil", "sahil", "#35b6d6", "#c08a3a"], ["Saray", "kraliyet", "#6a5cf0", "#241a6a"]];
export const MAC_TL = 20, MAC_YILDIZ_TL = 5, PATRON_TL = 100;
/** Patronu ilk kez yenene verilen, markette satılmayan ev süsleri. */
export const PATRON_ODUL = { 10: "evo/altinzar", 20: "evo/semaver", 30: "evb/korsan", 40: "evo/taht" };
/* Bölüm: [ad, rakipler, ayar, hedef, yıldızlar, başlangıç]
   rakip: [ad, piyon, seviye, hak]; ayar: t piyon sayısı, k klasik, y yetenek, r kraliyet, o canlı tahta, h hazine
   hedef ve yıldız: kazan | tur n: n elde kazan | kir n: n piyon kır | saglam n: en çok n piyonun kırılsın | sandik: sandığı eve götür | kral: rakip kralı kır
   başlangıç: [senin piyonların, rakiplerin piyonları...] */
const B = (ad, tas, zor, hak = 1) => ({ ad, tas, zor, hak });
const L = [
  ["İlk zar", [B("Bakkal Hasan", "klasik", 0)], { t: 2, k: 1 }, ["kazan"], [["kir", 1], ["saglam", 1]], [[14, 0]]],
  ["Köşe başı", [B("Terzi Nuri", "simit", 0)], { t: 2, k: 1 }, ["kir", 1], [["kir", 2], ["kazan"]], [[4, 0], [6, 2]]],
  ["Sokak maçı", [B("Topçu Efe", "top", 0)], { t: 2 }, ["kazan"], [["kir", 1], ["saglam", 1]], [[10, 0]]],
  ["Kedi takibi", [B("Mırnav", "kedi", 0)], { t: 2, y: 1 }, ["kazan"], [["kir", 1], ["saglam", 1]], [[10, 0]]],
  ["Acele iş", [B("Kurye Can", "tekerlek", 0)], { t: 2 }, ["tur", 26], [["tur", 22], ["saglam", 0]], [[12, 0]]],
  ["Üç kişi bir sokak", [B("Ayşe Teyze", "fincan", 0), B("Komşu Cem", "cay", 0)], { t: 2 }, ["kazan"], [["kir", 1], ["saglam", 2]], [[14, 0]]],
  ["Kayıp sandık", [B("Meraklı Ece", "mantar", 0)], { t: 2, h: 1 }, ["sandik"], [["kir", 1], ["tur", 18]], [[4, 0], [-1, 0]]],
  ["Kimseye bulaşma", [B("Sinirli Sami", "kurt", 1)], { t: 2 }, ["saglam", 1], [["saglam", 0], ["tur", 24]], [[8, 0]]],
  ["Arka sokak", [B("Kaya", "robot", 1), B("Kaan", "roket", 0)], { t: 2, y: 1 }, ["kir", 1], [["kir", 3], ["kazan"]], [[8, 0], [4, 12], [4, 12]]],
  ["Mahallenin Kabadayısı", [B("Kabadayı", "aslan", 1, 3)], { t: 2, y: 1 }, ["kazan"], [["kir", 2], ["saglam", 1]], [[8, 0], [6, 0]]],
  ["Çay molası", [B("Çaycı Rıza", "cay", 1)], { t: 2 }, ["kazan"], [["kir", 1], ["tur", 22]], [[8, 0]]],
  ["Kaygan zemin", [B("Garson Ali", "fincan", 1, 3)], { t: 2, y: 1 }, ["kazan"], [["kir", 2], ["saglam", 1]]],
  ["Dörtlü masa", [B("Şef Osman", "kule", 0), B("Mert", "simit", 0), B("Selin", "lale", 0)], { t: 2 }, ["kazan"], [["kir", 2], ["saglam", 2]], [[10, 0]]],
  ["Gizli kral", [B("Vezir", "tac", 1)], { t: 4, r: 1 }, ["kral"], [["saglam", 2], ["kazan"]], [[8, 0, -1, -1], [6, 14, -1, -1]]],
  ["Hesap bende", [B("Cimri Cevat", "nazar", 1)], { t: 2, h: 1 }, ["sandik"], [["saglam", 1], ["tur", 16]], [[6, 0], [-1, 0]]],
  ["Gürültülü gece", [B("Davulcu", "tup", 1, 2), B("Zurnacı", "kabak", 0)], { t: 2, y: 1 }, ["kazan"], [["kir", 2], ["saglam", 2]], [[8, 0]]],
  ["Geriden gel", [B("Tavlacı Veli", "top", 1)], { t: 2 }, ["kazan"], [["kir", 1], ["tur", 24]], [[0, 0], [14, 0]]],
  ["Kırık fincanlar", [B("Bulaşıkçı", "fincan", 1), B("Komi", "cay", 1)], { t: 4 }, ["kir", 3], [["kir", 5], ["kazan"]], [[8, 0, -1, -1], [6, 12, -1, -1], [6, 12, -1, -1]]],
  ["Son masa", [B("Usta çırağı", "robot", 2)], { t: 2, y: 1 }, ["tur", 26], [["tur", 22], ["saglam", 1]], [[9, 0]]],
  ["Kahvehane Ustası", [B("Kahvehane Ustası", "baykus", 2, 4)], { t: 2, y: 1 }, ["kazan"], [["kir", 2], ["saglam", 1]], [[4, 0], [6, 0]]],
  ["İlk dalga", [B("Martı", "gemi", 1)], { t: 2, o: 1 }, ["kazan"], [["kir", 1], ["saglam", 1]]],
  ["Kumdaki sandık", [B("Dalgıç", "kaplum", 1)], { t: 2, o: 1, h: 1 }, ["sandik"], [["kir", 1], ["tur", 18]], [[6, 0], [-1, 0]]],
  ["Fırtına uyarısı", [B("Kaptan Bora", "gemi", 1), B("Miço", "penguen", 1)], { t: 2, o: 1 }, ["kazan"], [["kir", 2], ["saglam", 2]], [[10, 0]]],
  ["Penguen sürüsü", [B("Pingu", "penguen", 1, 2), B("Pongo", "penguen", 1, 2)], { t: 4, y: 1 }, ["kir", 4], [["kir", 6], ["saglam", 4]], [[8, 0, -1, -1], [6, 12, -1, -1], [6, 12, -1, -1]]],
  ["Dalgakıran", [B("Balıkçı Temel", "kaplum", 2, 2)], { t: 2, y: 1 }, ["saglam", 1], [["saglam", 0], ["tur", 24]], [[8, 0]]],
  ["Batık kral", [B("Denizci", "kule", 2)], { t: 4, r: 1, o: 1 }, ["kral"], [["kir", 3], ["kazan"]], [[8, 0, -1, -1], [6, 14, -1, -1]]],
  ["Ahtapotun kolları", [B("Ahtapot", "ahtapot", 2, 4)], { t: 2, y: 1, o: 1 }, ["kazan"], [["kir", 2], ["saglam", 1]]],
  ["Gel-git", [B("Rüzgâr", "roket", 2), B("Akıntı", "gemi", 1)], { t: 2, o: 1 }, ["tur", 28], [["tur", 22], ["saglam", 1]], [[16, 0]]],
  ["Fener nöbeti", [B("Fenerci", "fener", 2), B("Bekçi", "robot", 1)], { t: 2, y: 1, h: 1 }, ["sandik"], [["kir", 1], ["saglam", 1]], [[10, 0], [-1, 0], [-1, 0]]],
  ["Deniz Kurdu", [B("Deniz Kurdu", "gemi", 2, 3), B("Tayfa", "kaplum", 1)], { t: 2, y: 1, o: 1 }, ["kazan"], [["kir", 3], ["saglam", 2]], [[8, 0], [10, 0], [0, -1]]],
  ["Saray kapısı", [B("Nöbetçi", "kule", 2, 2)], { t: 2, y: 1 }, ["kazan"], [["kir", 2], ["saglam", 1]]],
  ["Ayna salonu", [B("Gölge", "hayalet", 2, 2)], { t: 4, y: 1 }, ["kir", 2], [["kir", 4], ["kazan"]], [[6, 0, -1, -1], [4, 14, -1, -1]]],
  ["Hazine dairesi", [B("Hazinedar", "kristal", 2), B("Muhafız", "robot", 2)], { t: 2, h: 1, y: 1 }, ["sandik"], [["kir", 1], ["tur", 20]], [[12, 0], [-1, 0], [-1, 0]]],
  ["Taht oyunu", [B("Şehzade", "tac", 2), B("Vezir", "baykus", 1)], { t: 4, r: 1 }, ["kral"], [["saglam", 3], ["kazan"]], [[8, 0, -1, -1], [4, 10, -1, -1], [4, 10, -1, -1]]],
  ["Kurt ininde", [B("Boz Kurt", "kurt", 2, 4)], { t: 2, y: 1 }, ["saglam", 1], [["saglam", 0], ["kir", 1]], [[6, 0]]],
  ["Ejderha uyandı", [B("Ejderha", "ejder", 2, 4)], { t: 2, y: 1, o: 1 }, ["kazan"], [["kir", 2], ["saglam", 1]], [[4, 0], [4, 0]]],
  ["Uzun yol", [B("Seyis", "tavsan", 2, 3)], { t: 4, y: 1 }, ["kazan"], [["kir", 4], ["saglam", 3]], [[6, 0, -1, -1]]],
  ["Buz bahçesi", [B("Buz Prensi", "kardan", 2, 4), B("Kar Beyi", "penguen", 2, 2)], { t: 4, y: 1 }, ["kir", 4], [["kir", 6], ["kazan"]], [[8, 0, -1, -1], [4, 12, -1, -1], [4, 12, -1, -1]]],
  ["Son kapı", [B("Baş Muhafız", "robot", 2, 3), B("Okçu", "baykus", 2, 2)], { t: 2, y: 1, o: 1, r: 1 }, ["kazan"], [["kir", 3], ["saglam", 2]], [[12, 0]]],
  ["Kızma Kralı", [B("Kızma Kralı", "anka", 2, 2), B("Sol kol", "aslan", 2, 2), B("Sağ kol", "ejder", 2, 2)], { t: 2, y: 1, o: 1, r: 1 }, ["kazan"], [["kir", 2], ["saglam", 2]], [[18, 4], [6, 0]]],
];
export const BOLUM_N = L.length;
export const bolum = (n) => { const x = L[n - 1]; if (!x) return null; const [ad, rakip, o, h, y, bas = []] = x; return { n, ad, rakip, hedef: h, yildiz: y, bas, patron: n % 10 === 0, bolge: Math.floor((n - 1) / 10), opts: { mode: o.k ? "klasik" : "surpriz", tas: o.t, quick: false, team: false, three6: true, yet: !!o.y, kral: !!o.r, olay: !!o.o, hazine: !!o.h } }; };
/** Bölümün başlangıç durumu. Sen hep ilk oturansın ve ilk zar senindir. */
export function bolumKur(n, yet, rand = Math.random) {
  const b = bolum(n), S = newGame(SEAT[b.rakip.length + 1].map((seat, i) => ({ seat, yet: b.opts.yet ? (i ? yet(b.rakip[i - 1].tas) : yet(null)) : null, yetn: b.opts.yet ? (i ? b.rakip[i - 1].hak : 1) : 0 })), b.opts, 0, rand);
  b.bas.forEach((p, t) => p.forEach((v, i) => (S.players[t].pcs[i] = v))); return S;
}
export const HEDEF = { kazan: () => "Maçı kazan", tur: (n) => `${n} elde kazan`, kir: (n) => `${n} piyon kır`, saglam: (n) => (n ? `En çok ${n} piyonun kırılsın` : "Hiç kırılma"), sandik: () => "Hazineyi evine götür", kral: () => "Rakibin kralını kır" };
export const hedefYaz = ([t, n], ana) => (ana && t === "saglam" ? (n ? `En çok ${n} piyonun kırılarak kazan` : "Hiç kırılmadan kazan") : HEDEF[t](n));
/* z: { kir, kiril, el, kral, teslim }, w: maçı kazandın mı. null: henüz belli değil */
export const sart = ([t, n], z, w) => (t === "kazan" ? w : t === "tur" ? (w && z.el <= n) : t === "kir" ? z.kir >= n : t === "saglam" ? z.kiril <= n : t === "sandik" ? !!z.teslim : z.kral > 0);
/** Maç sürerken bölümün gidişi: false artık olamaz, true hedef tamam (yıldızlar için sürdürülebilir), null belli değil. */
export function gidis(b, z) { const [t, n] = b.hedef; if (t === "kir" || t === "kral" || t === "sandik") return sart(b.hedef, z, false) || null; if (t === "tur" && z.el >= n) return false; if (t === "saglam" && z.kiril > n) return false; return null; }
/** Kral hedefi, bütün rakip krallar kırılmadan hedefe girince artık tamamlanamaz. */
export const kralKacti = (b, z, S) => b.hedef[0] === "kral" && !z.kral && S.players.every((p, t) => !t || !!p.tac);
/** Bölüm neden geçilemedi. */
export function neden(b, z, w) {
  const [t, n] = b.hedef; if (t === "kir") return `${n} piyon kırman gerekiyordu, ${z.kir ? `${z.kir} kırdın` : "hiç kıramadın"}.`; if (t === "sandik") return w ? "Maçı kazandın ama hazineyi evine götüremedin." : "Hazineyi evine götüremedin."; if (t === "kral") return w ? "Maçı kazandın ama rakibin kralı kırılmadı." : "Rakibin kralı kırılmadan tahtına oturdu.";
  if (t === "tur" && z.el >= n) return `${n} ellik sınır doldu.`; if (t === "saglam" && z.kiril > n) return n ? `${z.kiril} piyonun kırıldı, sınır ${n} idi.` : "Bir piyonun kırıldı."; return "Rakibin senden önce bitirdi.";
}
/** 0: olmadı, 1-3: yıldız. Kırma, kral ve sandık hedefleri maçı kaybetsen de sayılır. */
export function yildizla(b, z, w) { const [t] = b.hedef, ok = t === "saglam" ? w && sart(b.hedef, z, w) : sart(b.hedef, z, w); return ok ? 1 + b.yildiz.filter((y) => sart(y, z, w)).length : 0; }
