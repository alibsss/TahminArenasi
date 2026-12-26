// Özel günler. Millî günler her yıl aynıdır; dinî günler Diyanet İşleri Başkanlığı'nın yıllık takvimine göre buraya yazılır.
// Yeni yılın takvimi eklenmeden o yılın dinî günleri açılmaz: yanlış tarih göstermektense boş kalır.
export const DINI = { 2027: { ramazan: ["02-08", "03-08"], rb: ["03-09", "03-11"], kb: ["05-16", "05-19"] } };   // Diyanet 2027 takvimi, 26 Aralık 2026'da basından doğrulandı
export const OZEL_GOREV = [{ id: "mac", n: "5 oda maçı bitir", goal: 5, gold: 60 }, { id: "tam", n: "10 soruyu tam bil", goal: 10, gold: 80 }, { id: "gun", n: "Günün sorusunu 3 gün çöz", goal: 3, gold: 60 }], OZEL_HEP = 100;
const TUR = {
  yilbasi: { ad: "Yılbaşı", ikon: "oz-yilbasi", r: ["#1f9e5a", "#0c4f7a"], ids: ["av41", "av42", "av43", "fr41", "ef41", "ef42"] },
  ramazan: { ad: "Ramazan", ikon: "oz-ramazan", r: ["#3b2fb0", "#12103f"], ids: ["fr61", "ef61"] },
  rb: { ad: "Ramazan Bayramı", ikon: "oz-bayram", r: ["#ff6aa8", "#7a35d8"], ids: ["fr62", "ef62"] },
  cocuk: { ad: "23 Nisan", ikon: "oz-cocuk", r: ["#ff8a3d", "#d6246b"], ids: ["fr63", "ef63"] },
  genclik: { ad: "19 Mayıs", ikon: "oz-genclik", r: ["#ff4d3d", "#8a1248"], ids: ["fr64", "ef64"] },
  kb: { ad: "Kurban Bayramı", ikon: "oz-bayram", r: ["#2bb58a", "#1a5fa8"], ids: ["fr62", "ef62"] },
  yaz: { ad: "Yaz şenliği", ikon: "oz-yaz", r: ["#ffb52e", "#0f9fc0"], ids: ["fr67", "ef67"] },
  zafer: { ad: "30 Ağustos", ikon: "oz-zafer", r: ["#e0283f", "#6b0f2e"], ids: ["fr65", "ef65"] },
  cumhuriyet: { ad: "29 Ekim", ikon: "oz-cumhuriyet", r: ["#f0343f", "#7a0d25"], ids: ["fr66", "ef66"] },
};
const tr = (y, md) => Date.parse(`${y}-${md}T00:00:00+03:00`), GUN = 864e5;
/** Bir yılın bütün özel günleri; bas dahil, son hariç. Bayramlarda birkaç gün önceden açılır ki hazırlanılabilsin. */
export function ozelYil(y) {
  const l = [], ek = (id, bas, son) => l.push({ id, ev: `${id}${y}`, ...TUR[id], bas, son }), d = DINI[y];
  ek("yilbasi", tr(y - 1, "12-20"), tr(y, "01-16"));
  if (d) { ek("ramazan", tr(y, d.ramazan[0]), tr(y, d.ramazan[1]) + GUN); ek("rb", tr(y, d.rb[0]) - 2 * GUN, tr(y, d.rb[1]) + 3 * GUN); ek("kb", tr(y, d.kb[0]) - 2 * GUN, tr(y, d.kb[1]) + 3 * GUN); }
  ek("cocuk", tr(y, "04-20"), tr(y, "04-27")); ek("genclik", tr(y, "05-17"), tr(y, "05-24")); ek("yaz", tr(y, "06-21"), tr(y, "09-01")); ek("zafer", tr(y, "08-27"), tr(y, "09-03")); ek("cumhuriyet", tr(y, "10-26"), tr(y, "11-02"));
  return l.sort((a, b) => a.bas - b.bas);
}
const cevre = (t) => { const y = new Date(t + 3 * 36e5).getUTCFullYear(); return [...ozelYil(y), ...ozelYil(y + 1)]; };
export const ozelAcik = (t = Date.now()) => cevre(t).filter((e) => t >= e.bas && t < e.son);
export const ozelSirada = (t = Date.now(), n = 3) => cevre(t).filter((e) => e.bas > t).sort((a, b) => a.bas - b.bas).slice(0, n);
/** Süreli ürün şu an satışta mı? Kapanış zamanını, kapalıysa null döndürür. */
export function ozelSatis(id, t = Date.now()) { const l = ozelAcik(t).filter((e) => e.ids.includes(id)); return l.length ? Math.max(...l.map((e) => e.son)) : null; }
export const ozelAdi = (id) => [...new Set(Object.values(TUR).filter((e) => e.ids.includes(id)).map((e) => e.ad))].join(" ve ");
