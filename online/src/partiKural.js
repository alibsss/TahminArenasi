// Dört parti oyununun kuralları. Hepsi sunucuda çalışır; `gor` her oyuncuya yalnızca bilmesi gerekeni verir.
import { CIZ, YASAK, YER } from "./partiKelime.js";

const HARF = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
export const sade = (s) => String(s).toLocaleLowerCase("tr-TR").replace(/[çğıöşüâîû]/g, (c) => HARF[c]).replace(/[^a-z0-9]+/g, " ").trim();
/** Yazıda kelime geçiyor mu? "bu elma mı" sayılır, "elmas" sayılmaz. Boşluksuz yazım da kabul edilir. */
export const gecer = (yazi, kelime) => { const y = sade(yazi), k = sade(kelime); return !!k && (` ${y} `.includes(` ${k} `) || y.replaceAll(" ", "") === k.replaceAll(" ", "")); };
/** Yasaklı sözün çekimlisi de yakalanır: "sucu" kelimesi "sucular" için de geçerlidir. Çok kısa sözler yalnız başına aranır. */
export function yasakGecer(yazi, soz) {
  const y = sade(yazi), tam = sade(soz), s = tam.replace(/(mak|mek)$/, "").trim(); if (!s) return false; if (s.includes(" ")) return ` ${y}`.includes(` ${s}`);
  return y.split(" ").some((w) => w === s || w === tam || (s.length > 3 && w.startsWith(s)) || (tam !== s && w.startsWith(tam)));
}
function yakin(a, b) { a = sade(a); b = sade(b); if (b.length < 4 || Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y; }
const kar = (l, c) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(c.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const gec = (G, c, faz, ms) => { G.faz = faz; G.f = (G.f ?? 0) + 1; G.son = ms ? c.now + ms : 0; G.tik = 0; };
const bitir = (G, c, b) => { gec(G, c, "son", 0); G.bitti = { kaz: [], yildiz: {}, ...b }; };
const enCok = (oy, c) => { const say = {}; for (const h of Object.values(oy)) if (h) say[h] = (say[h] ?? 0) + 1; const m = Math.max(0, ...Object.values(say)), l = Object.keys(say).filter((x) => say[x] === m).map(Number); return { m, l, say }; };
/** Bu odada son çıkanları atlayarak seçer. */
function sec(havuz, ad, c) { const e = (c.cikan[ad] ??= []), bos = havuz.map((_, i) => i).filter((i) => !e.includes(i)), i = (bos.length ? bos : havuz.map((_, i) => i))[Math.floor(c.rnd() * (bos.length || havuz.length))]; e.push(i); while (e.length > havuz.length * .7) e.shift(); return i; }

/* ==================== Çiz Bil ==================== */
const ciz = {
  ad: "Çiz Bil", en: 3, cok: 10, opts: { tur: [2, [1, 2, 3]], sure: [80, [60, 80, 110]] },
  bas(G, c) { Object.assign(G, { oy: kar(c.oy, c), puan: Object.fromEntries(c.oy.map((i) => [i, 0])), tur: 1, si: -1, no: 0, yok: {} }); this.sonraki(G, c); },
  aktif: (G, c) => G.oy.filter((i) => !G.yok[i] && c.bagli(i)),
  sonraki(G, c) {
    if (this.aktif(G, c).length < 2) return this.kapat(G, c, "Yeterli oyuncu kalmadı");
    for (let d = 0; d <= G.oy.length; d++) { if (++G.si >= G.oy.length) { G.si = 0; if (++G.tur > c.opts.tur) return this.kapat(G, c); } const k = G.oy[G.si]; if (!G.yok[k] && c.bagli(k)) break; }
    G.cizen = G.oy[G.si]; G.no++; G.kelime = null; G.bilen = []; G.kazanc = {}; G.sec = CIZ.map((l, n) => l[sec(l, "ciz" + n, c)]); gec(G, c, "sec", 15_000);
  },
  kapat(G, c, neden) {
    const l = G.oy.filter((i) => !G.yok[i]).sort((a, b) => G.puan[b] - G.puan[a]), p = [...new Set(l.map((i) => G.puan[i]))], ust = G.puan[l[0]] ?? 0;
    bitir(G, c, { baslik: neden && !ust ? neden : null, neden, kaz: ust ? l.filter((i) => G.puan[i] === ust) : [], yildiz: Object.fromEntries(l.filter((i) => G.puan[i] && p.indexOf(G.puan[i]) < 3).map((i) => [i, 3 - p.indexOf(G.puan[i])])) });
  },
  basla(G, c, i) { G.kelime = G.sec[i]; G.ip = []; const s = c.opts.sure * 1000; gec(G, c, "ciz", s); G.sure = s; G.tik = c.now + s * .45; },
  ara(G, c) { gec(G, c, "ara", 6500); },
  herkes(G, c) { return this.aktif(G, c).filter((i) => i !== G.cizen).every((i) => G.bilen.includes(i)); },
  sure(G, c) {
    if (G.tik && c.now >= G.tik && c.now < G.son) {
      G.tik = 0; if ((G.faz === "ciz" || G.faz === "sec") && !c.bagli(G.cizen)) return this.ara(G, c);
      // İpucu: sürenin yarısında ve dörtte üçünde bir harf açılır. Kısa kelimede tek harf.
      if (G.faz === "ciz") { const h = [...G.kelime].map((x, i) => (x === " " ? -1 : i)).filter((i) => i >= 0 && !G.ip.includes(i)), ust = [...G.kelime].filter((x) => x !== " ").length; if (G.ip.length < (ust < 5 ? 1 : 2)) G.ip.push(h[Math.floor(c.rnd() * h.length)]); if (G.ip.length < (ust < 5 ? 1 : 2)) G.tik = G.son - G.sure * .25; } return;
    }
    if (G.faz === "sec") return c.bagli(G.cizen) ? this.basla(G, c, 0) : this.sonraki(G, c); if (G.faz === "ciz") return this.ara(G, c); if (G.faz === "ara") return this.sonraki(G, c);
  },
  mesaj(G, c, id, m) { if (id !== G.cizen) return false; if (m.t === "sec" && G.faz === "sec" && G.sec[m.i] !== undefined) { this.basla(G, c, m.i); return true; } if (m.t === "gecildi" && G.faz === "ciz" && !G.bilen.length) { this.ara(G, c); return true; } return false; },
  yazi(G, c, id, x) {
    if (G.faz !== "ciz") return { kime: null }; if (id === G.cizen || G.bilen.includes(id)) return { kime: [G.cizen, ...G.bilen] }; if (!G.oy.includes(id)) return { kime: null };
    if (gecer(x, G.kelime)) {
      const o = Math.max(0, (G.son - c.now) / G.sure), p = 50 + Math.ceil(100 * o) + (G.bilen.length ? 0 : 25), cp = Math.ceil(100 / Math.max(1, G.oy.filter((i) => !G.yok[i]).length - 1)); G.bilen.push(id); G.puan[id] += p; G.kazanc[id] = p; G.puan[G.cizen] += cp; G.kazanc[G.cizen] = (G.kazanc[G.cizen] ?? 0) + cp;
      c.haber(`${c.ad(id)} bildi!`, "iyi"); if (this.herkes(G, c)) this.ara(G, c); return { yok: true, degisti: true };
    }
    return yakin(x, G.kelime) ? { kime: [id], cevap: "Çok yaklaştın!" } : { kime: null };
  },
  geldi(G, c, id) { delete G.yok[id]; if (!G.oy.includes(id)) { G.oy.push(id); G.puan[id] = 0; } return true; },
  koptu(G, c, id) { if (id === G.cizen && (G.faz === "ciz" || G.faz === "sec")) G.tik = Math.min(G.tik || Infinity, c.now + 10_000); },
  ayrildi(G, c, id) { G.yok[id] = 1; if (G.faz === "son") return; if (id === G.cizen && G.faz !== "ara") return this.ara(G, c); if (this.aktif(G, c).length < 2) return this.kapat(G, c, "Yeterli oyuncu kalmadı"); if (G.faz === "ciz" && this.herkes(G, c)) this.ara(G, c); },
  gor(G, id) {
    const ac = G.faz === "ara" || G.faz === "son" || (G.faz === "ciz" && (id === G.cizen || G.bilen.includes(id)));
    return { oy: G.oy.filter((i) => !G.yok[i]), puan: G.puan, tur: G.tur, no: G.no, cizen: G.cizen, bilen: G.bilen, kazanc: G.kazanc, sec: G.faz === "sec" && id === G.cizen ? G.sec : null, kelime: ac ? G.kelime : null, maske: G.faz === "ciz" ? [...G.kelime].map((x, i) => (x === " " ? " " : G.ip.includes(i) ? x : "_")) : null, sus: G.faz === "ciz" && (id === G.cizen || G.bilen.includes(id)) };
  },
};

/* ==================== Casus Kim ==================== */
const casus = {
  ad: "Casus Kim", en: 4, cok: 10, opts: { sure: [6, [4, 6, 8]] },
  bas(G, c) {
    const o = kar(c.oy, c), n = o.length >= 8 ? 2 : 1, y = sec(YER, "yer", c), rol = kar(YER[y][1], c); Object.assign(G, { oy: [...c.oy], casus: o.slice(0, n), yer: y, rol: Object.fromEntries(o.slice(n).map((i, j) => [i, rol[j % rol.length]])), sucladi: [], ilk: o[Math.floor(c.rnd() * o.length)], oylar: {}, suc: null }); gec(G, c, "konus", c.opts.sure * 60_000);
  },
  aktif: (G, c) => G.oy.filter((i) => c.bagli(i)),
  kazan(G, c, kim, neden) { const k = kim === "casus" ? G.casus : G.oy.filter((i) => !G.casus.includes(i)); bitir(G, c, { kim, neden, kaz: k, yildiz: Object.fromEntries(k.map((i) => [i, kim === "casus" ? 3 : 2])) }); },
  mahkum(G, c, id) { G.mahkum = id; if (!G.casus.includes(id)) return this.kazan(G, c, "casus", `${c.ad(id)} masumdu. Casus aranızda kaldı.`); gec(G, c, "sans", 30_000); },
  sucBak(G, c, zorla) {
    const s = G.suc, l = G.oy.filter((i) => i !== s.hedef), evet = l.filter((i) => s.oy[i] === 1).length, gerek = Math.floor(l.length / 2) + 1; if (evet >= gerek) return this.mahkum(G, c, s.hedef);
    if (zorla || l.filter((i) => c.bagli(i)).every((i) => i in s.oy)) { c.haber(`${c.ad(s.hedef)} için yeterli oy çıkmadı. Sohbet sürüyor.`); G.suc = null; gec(G, c, "konus", Math.max(15_000, G.kalan)); }
  },
  oyBak(G, c, zorla) { if (!zorla && !this.aktif(G, c).every((i) => i in G.oylar)) return; const { m, l } = enCok(G.oylar); if (!m || l.length > 1) return this.kazan(G, c, "casus", "Oylar bir kişide toplanmadı, casus kaçtı."); this.mahkum(G, c, l[0]); },
  sure(G, c) { if (G.faz === "konus") { G.oylar = {}; gec(G, c, "oylama", 45_000); } else if (G.faz === "suc") this.sucBak(G, c, true); else if (G.faz === "oylama") this.oyBak(G, c, true); else if (G.faz === "sans") this.kazan(G, c, "koy", "Casus yeri söyleyemedi."); },
  mesaj(G, c, id, m) {
    if (!G.oy.includes(id)) return false; const h = Number(m.id), k = G.casus.includes(id);
    if (m.t === "sucla" && G.faz === "konus" && !G.sucladi.includes(id) && h !== id && G.oy.includes(h)) { G.sucladi.push(id); G.kalan = G.son - c.now; G.suc = { kim: id, hedef: h, oy: { [id]: 1 } }; gec(G, c, "suc", 25_000); this.sucBak(G, c); return true; }
    if (m.t === "suc" && G.faz === "suc" && id !== G.suc.hedef) { G.suc.oy[id] = m.x ? 1 : 0; this.sucBak(G, c); return true; }
    if (m.t === "oy" && G.faz === "oylama" && h !== id && G.oy.includes(h)) { G.oylar[id] = h; this.oyBak(G, c); return true; }
    if (m.t === "yer" && k && YER[m.i] && (G.faz === "konus" || (G.faz === "sans" && id === G.mahkum))) { const d = m.i === G.yer; G.tahmin = m.i; this.kazan(G, c, d ? "casus" : "koy", d ? `Casus yeri bildi: ${YER[G.yer][0]}` : `Casus yanlış yeri söyledi: ${YER[m.i][0]}`); return true; }
    return false;
  },
  yazi: () => ({ kime: null }), geldi: () => false, koptu() {},
  ayrildi(G, c, id) {
    if (G.faz === "son" || !G.oy.includes(id)) return; const cs = G.casus.includes(id); if (cs && G.casus.length === 1) return this.kazan(G, c, "koy", "Casus oyundan kaçtı."); G.oy = G.oy.filter((i) => i !== id); G.casus = G.casus.filter((i) => i !== id); if (G.oy.length < 3) return bitir(G, c, { baslik: "Yeterli oyuncu kalmadı" });
    for (const o of [G.oylar, G.suc?.oy ?? {}]) for (const x of Object.keys(o)) if (Number(x) === id || (o === G.oylar && o[x] === id)) delete o[x];
    if (G.faz === "suc") { if (G.suc.hedef === id) { G.suc = null; gec(G, c, "konus", Math.max(15_000, G.kalan)); } else this.sucBak(G, c); } else if (G.faz === "sans" && G.mahkum === id) this.kazan(G, c, "koy", "Casus oyundan kaçtı."); else if (G.faz === "oylama") this.oyBak(G, c);
  },
  gor(G, id) {
    const son = G.faz === "son", k = G.casus.includes(id), var_ = G.oy.includes(id);
    return { oy: G.oy, yerler: YER.map((y) => y[0]), casusum: var_ ? k : null, ortak: k ? G.casus.filter((i) => i !== id) : [], yer: son || (var_ && !k) ? G.yer : null, rol: var_ && !k ? G.rol[id] ?? null : null, ilk: G.ilk, sucladim: G.sucladi.includes(id), suc: G.suc, oylar: G.oylar, mahkum: G.mahkum ?? null, casuslar: son ? G.casus : null, kac: G.casus.length };
  },
};

/* ==================== Yasak Kelime ==================== */
const PAS = 3;
const yasak = {
  ad: "Yasak Kelime", en: 4, cok: 10, takim: true, opts: { tur: [3, [2, 3, 4]], sure: [60, [60, 90]] },
  bas(G, c) {
    const T = [[], []]; for (const i of kar(c.oy, c).sort((a, b) => (c.takim(a) === null) - (c.takim(b) === null))) T[c.takim(i) ?? (T[0].length > T[1].length ? 1 : 0)].push(i); while (Math.abs(T[0].length - T[1].length) > 1) { const f = T[0].length > T[1].length ? 0 : 1; T[1 - f].push(T[f].pop()); }
    Object.assign(G, { T, skor: [0, 0], sira: [0, 0], no: -1, kn: 0, liste: [] }); this.sonraki(G, c);
  },
  tak: (G, id) => (G.T[0].includes(id) ? 0 : G.T[1].includes(id) ? 1 : -1),
  sonraki(G, c) {
    if (++G.no >= c.opts.tur * 2) return this.kapat(G, c); const t = G.no % 2, l = G.T[t]; for (let d = 0; d < l.length; d++) { G.anlatan = l[G.sira[t]++ % l.length]; if (c.bagli(G.anlatan)) break; }
    G.kart = null; G.liste = []; G.pas = PAS; gec(G, c, "hazir", 25_000);
  },
  kapat(G, c, neden) { const [a, b] = G.skor, k = a === b ? [] : G.T[a > b ? 0 : 1]; bitir(G, c, { baslik: a === b ? (neden && !a ? neden : "Berabere!") : null, neden, takim: a === b ? null : a > b ? 0 : 1, kaz: k, yildiz: Object.fromEntries(a === b ? [...G.T[0], ...G.T[1]].map((i) => [i, a ? 1 : 0]) : k.map((i) => [i, 2])) }); },
  yeni(G, c) { G.kart = sec(YASAK, "yasak", c); G.kn++; },
  not(G, c, s, kim) { G.liste.push([G.kart, s]); G.skor[G.no % 2] = Math.max(0, G.skor[G.no % 2] + s); G.olan = { s, k: YASAK[G.kart][0], kim: kim ?? null, n: G.kn }; this.yeni(G, c); },
  sure(G, c) { if (G.faz === "hazir") { if (!c.bagli(G.anlatan)) return this.sonraki(G, c); this.anlat(G, c); } else if (G.faz === "anlat") gec(G, c, "ara", 8000); else if (G.faz === "ara") this.sonraki(G, c); },
  anlat(G, c) { this.yeni(G, c); G.olan = null; gec(G, c, "anlat", c.opts.sure * 1000); },
  mesaj(G, c, id, m) {
    const t = this.tak(G, id); if (m.t === "hadi" && G.faz === "hazir" && id === G.anlatan) { this.anlat(G, c); return true; } if (G.faz !== "anlat" || m.n !== G.kn) return false;
    if (m.t === "bildi" && id === G.anlatan) { this.not(G, c, 1); return true; } if (m.t === "pas" && id === G.anlatan && G.pas > 0) { G.pas--; this.not(G, c, 0); return true; }
    if (m.t === "bip" && t === 1 - (G.no % 2)) { this.not(G, c, -1, id); return true; } return false;
  },
  yazi(G, c, id, x) {
    if (G.faz !== "anlat") return { kime: null }; const t = this.tak(G, id), s = G.no % 2; if (t < 0) return { yok: true, cevap: "Tur bitince yazabilirsin." }; if (t !== s) return { kime: G.T[t] }; const [k, y] = YASAK[G.kart];
    if (id === G.anlatan) { const b = [k, ...y].find((z) => yasakGecer(x, z)); if (b) { c.haber(`${c.ad(id)} yasaklı söz yazdı: ${b}`, "kotu"); this.not(G, c, -1); return { kime: null, degisti: true }; } return { kime: null }; }
    if (gecer(x, k)) { c.haber(`${c.ad(id)} bildi: ${k}`, "iyi"); this.not(G, c, 1, id); return { kime: null, degisti: true }; } return { kime: null };
  },
  geldi(G, c, id) { if (this.tak(G, id) < 0) G.T[G.T[0].length > G.T[1].length ? 1 : 0].push(id); return true; }, koptu() {},
  ayrildi(G, c, id) { const t = this.tak(G, id); if (G.faz === "son" || t < 0) return; G.T[t] = G.T[t].filter((i) => i !== id); if (G.T[t].length < 2) return this.kapat(G, c, "Bir takım eksik kaldı"); if (id === G.anlatan && (G.faz === "hazir" || G.faz === "anlat")) gec(G, c, "ara", 4000); },
  gor(G, id) {
    const t = this.tak(G, id), s = G.no % 2, g = G.faz === "anlat" && (id === G.anlatan || t === 1 - s), k = g ? YASAK[G.kart] : null;
    return { T: G.T, tak: t, skor: G.skor, no: G.no, sira: s, anlatan: G.anlatan, kart: k ? { k: k[0], y: k[1] } : null, n: G.kn, pas: G.pas, olan: G.faz === "anlat" ? G.olan : null, liste: G.faz === "ara" || G.faz === "son" ? G.liste.map(([i, x]) => [YASAK[i][0], x]) : null };
  },
};

/* ==================== Vampir Köylü ==================== */
const vampir = {
  ad: "Vampir Köylü", en: 6, cok: 12, opts: { sure: [90, [60, 90, 150]] },
  bas(G, c) { const o = kar(c.oy, c), n = o.length > 10 ? 3 : o.length > 6 ? 2 : 1, rol = {}; o.forEach((i, j) => (rol[i] = j < n ? "vampir" : j === n ? "doktor" : j === n + 1 ? "gozcu" : "koylu")); Object.assign(G, { oy: [...c.oy], rol, canli: [...c.oy], gun: 0, hazir: [], goz: {}, dson: null, oylar: {}, olen: null, asilan: null }); gec(G, c, "rol", 20_000); },
  gece(G, c) { G.gun++; G.v = {}; G.d = null; G.g = false; G.olen = G.asilan = null; G.oylar = {}; gec(G, c, "gece", 40_000); G.enaz = c.now + 10_000; },
  kimler: (G, r) => G.canli.filter((i) => G.rol[i] === r),
  kazandi(G, c) { const v = this.kimler(G, "vampir").length, k = !v ? "koy" : v >= G.canli.length - v ? "vampir" : null; if (!k) return false; const l = G.oy.filter((i) => (G.rol[i] === "vampir") === (k === "vampir")); bitir(G, c, { kim: k, neden: k === "koy" ? "Bütün vampirler bulundu." : "Vampirler köyü ele geçirdi.", kaz: l, yildiz: Object.fromEntries(l.map((i) => [i, k === "vampir" ? 3 : 2])) }); return true; },
  hepsi(G, c) { const b = (r) => this.kimler(G, r).filter((i) => c.bagli(i)); return b("vampir").every((i) => G.v[i]) && (!b("doktor").length || G.d) && (!b("gozcu").length || G.g); },
  geceBak(G, c) { if (G.faz === "gece" && this.hepsi(G, c)) G.tik = Math.max(c.now + 1500, G.enaz); },
  sabah(G, c) { const { l } = enCok(G.v), h = l.length ? l[Math.floor(c.rnd() * l.length)] : null; G.olen = h && h !== G.d ? h : null; G.kurtuldu = !!h && h === G.d; G.dson = G.d; if (G.olen) G.canli = G.canli.filter((i) => i !== G.olen); gec(G, c, "sabah", 8000); },
  oyBak(G, c, zorla) { if (!zorla && !G.canli.filter((i) => c.bagli(i)).every((i) => i in G.oylar)) return; const { m, l } = enCok(G.oylar); G.asilan = m && l.length === 1 ? l[0] : null; if (G.asilan) G.canli = G.canli.filter((i) => i !== G.asilan); gec(G, c, "karar", 9000); },
  oylama(G, c) { G.oylar = {}; gec(G, c, "oylama", 40_000); },
  sure(G, c) {
    if (G.tik && c.now >= G.tik && c.now < G.son) return G.faz === "gece" ? this.sabah(G, c) : void (G.tik = 0);
    if (G.faz === "rol") this.gece(G, c); else if (G.faz === "gece") this.sabah(G, c); else if (G.faz === "sabah") { if (!this.kazandi(G, c)) { G.hazir = []; gec(G, c, "gunduz", c.opts.sure * 1000); } } else if (G.faz === "gunduz") this.oylama(G, c); else if (G.faz === "oylama") this.oyBak(G, c, true); else if (G.faz === "karar" && !this.kazandi(G, c)) this.gece(G, c);
  },
  mesaj(G, c, id, m) {
    if (!G.canli.includes(id)) return false; const h = Number(m.id), r = G.rol[id];
    if (m.t === "hazir" && (G.faz === "rol" || G.faz === "gunduz") && !G.hazir.includes(id)) { G.hazir.push(id); const n = G.canli.filter((i) => c.bagli(i)); if (G.faz === "rol" ? n.every((i) => G.hazir.includes(i)) : G.hazir.length > G.canli.length / 2) G.faz === "rol" ? this.gece(G, c) : this.oylama(G, c); return true; }
    if (m.t === "hedef" && G.faz === "gece" && G.canli.includes(h)) {
      if (r === "vampir" && G.rol[h] !== "vampir") G.v[id] = h; else if (r === "doktor" && h !== G.dson) G.d = h; else if (r === "gozcu" && !G.g && h !== id) { G.g = true; G.goz[h] = G.rol[h] === "vampir"; } else return false; this.geceBak(G, c); return true;
    }
    if (m.t === "oy" && G.faz === "oylama" && (h === 0 || (h !== id && G.canli.includes(h)))) { G.oylar[id] = h; this.oyBak(G, c); return true; } return false;
  },
  yazi(G, c, id) {
    if (G.faz === "son") return { kime: null }; if (!G.canli.includes(id)) return { kime: c.uye.filter((i) => !G.canli.includes(i)), g: "Ruhlar" };
    if (G.faz === "gece" || G.faz === "rol") return G.faz === "gece" && G.rol[id] === "vampir" ? { kime: G.oy.filter((i) => G.rol[i] === "vampir" && G.canli.includes(i)), g: "Vampirler" } : { yok: true, cevap: "Gece konuşulmaz. Sabahı bekle." }; return { kime: null };
  },
  geldi: () => false, koptu(G, c) { this.geceBak(G, c); },
  ayrildi(G, c, id) { if (G.faz === "son" || !G.canli.includes(id)) return; G.canli = G.canli.filter((i) => i !== id); c.haber(`${c.ad(id)} köyden ayrıldı.`, "kotu"); G.v && delete G.v[id]; delete G.oylar[id]; for (const o of [G.v ?? {}, G.oylar]) for (const x of Object.keys(o)) if (o[x] === id) delete o[x]; if (G.d === id) G.d = null; if (this.kazandi(G, c)) return; this.geceBak(G, c); if (G.faz === "oylama") this.oyBak(G, c); },
  gor(G, id) {
    const son = G.faz === "son", r = G.rol[id], sag = G.canli.includes(id), v = r === "vampir", rol = {}; for (const i of G.oy) if (son || i === id || !G.canli.includes(i) || (r && !sag) || (v && G.rol[i] === "vampir")) rol[i] = G.rol[i];
    return { oy: G.oy, canli: G.canli, rolum: r ?? null, sag, rol, gun: G.gun, hazir: G.hazir.length, hazirim: G.hazir.includes(id), v: v && sag && G.faz === "gece" ? G.v : null, d: r === "doktor" && G.faz === "gece" ? G.d : null, dson: r === "doktor" ? G.dson : null, goz: r === "gozcu" ? G.goz : null, gozdu: r === "gozcu" && !!G.g, olen: G.olen, kurtuldu: G.faz === "sabah" && !!G.kurtuldu, asilan: G.asilan, oylar: G.faz === "oylama" || G.faz === "karar" ? G.oylar : {}, sus: !son && (!sag || G.faz === "gece" || G.faz === "rol") };
  },
};

export const OYUN = { ciz, casus, yasak, vampir };
export const varsayilan = () => Object.fromEntries(Object.entries(OYUN).map(([k, o]) => [k, Object.fromEntries(Object.entries(o.opts).map(([a, [v]]) => [a, v]))]));
