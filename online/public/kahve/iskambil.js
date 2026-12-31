// Kahvehane'nin iskambil oyunları: Batak (ihaleli, eşli, koz maça), Pişti ve King. Aynı dosyayı sunucu hakem olarak, telefon ise oynanabilir kartı göstermek için kullanır.
// Kart: 0-51. renk = kart / 13 (0 maça, 1 kupa, 2 karo, 3 sinek), sayı = kart % 13 (0 ikili … 8 onlu, 9 vale, 10 kız, 11 papaz, 12 as). Sıra sağa döner: 0, 1, 2, 3.
export const RENK = ["♠", "♥", "♦", "♣"], RENKAD = ["Maça", "Kupa", "Karo", "Sinek"], SAYI = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
export const rk = (c) => (c / 13) | 0, sy = (c) => c % 13, kart = (r, s) => r * 13 + s;
export const KUPA_K = kart(1, 11), KARO10 = kart(2, 8), SINEK2 = kart(3, 0), KARO2 = kart(2, 0), VALE = 9;
export const kar = (l, rnd) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const deste = () => Array.from({ length: 52 }, (_, i) => i), sirala = (l) => [...l].sort((a, b) => [0, 1, 3, 2].indexOf(rk(a)) - [0, 1, 3, 2].indexOf(rk(b)) || sy(b) - sy(a)), sifir = (n) => Array(n).fill(0), olay = (G, k, x = {}) => { G.olay = { no: (G.olay?.no ?? 0) + 1, k, ...x }; };
const kartSil = (l, c) => { const i = l.indexOf(c); if (i < 0) return false; l.splice(i, 1); return true; }, enB = (l, f) => l.reduce((a, b) => (f(b) > f(a) ? b : a)), enK = (l, f) => l.reduce((a, b) => (f(b) < f(a) ? b : a));

/* ---------- el alma: Batak ve King ---------- */
/** Yerdeki kartlardan eli alan. yer: [[oyuncu, kart]] */
export function kazanan(yer, koz) { let w = yer[0]; for (const x of yer.slice(1)) { const a = rk(x[1]), b = rk(w[1]); if (a === b ? x[1] > w[1] : a === koz) w = x; } return w; }
/** Batak: renge uyulur, büyütülebiliyorsa büyütülür; renk yoksa koz çakılır; koz çakılmadan koz çıkılmaz. */
function batakIzin(G, el) {
  const { yer, koz } = G; if (!yer.length) { const d = el.filter((c) => rk(c) !== koz); return G.cikti || !d.length ? el : d; }
  const r = rk(yer[0][1]), w = kazanan(yer, koz)[1], ayni = el.filter((c) => rk(c) === r); if (ayni.length) { const b = rk(w) === r ? ayni.filter((c) => c > w) : []; return b.length ? b : ayni; }
  const k = el.filter((c) => rk(c) === koz); if (!k.length) return el; const b = rk(w) === koz ? k.filter((c) => c > w) : []; return b.length ? b : k;
}
/** King'in altı cezası ve kozu: [ad, açıklama] */
export const CEZA = { rifki: ["Rıfkı", "Kupa papazını alan 320 kaybeder"], kiz: ["Kız almaz", "Alınan her kız 100 kaybettirir"], erkek: ["Erkek almaz", "Alınan her papaz ve vale 60 kaybettirir"], kupa: ["Kupa almaz", "Alınan her kupa 30 kaybettirir"], soniki: ["Son iki", "Son iki elin her biri 180 kaybettirir"], el: ["El almaz", "Alınan her el 50 kaybettirir"] };
const cezali = { rifki: (c) => c === KUPA_K, kiz: (c) => sy(c) === 10, erkek: (c) => sy(c) === 11 || sy(c) === 9, kupa: (c) => rk(c) === 1 }, cezaPuan = { rifki: 320, kiz: 100, erkek: 60, kupa: 30 }, cezaSay = { rifki: 1, kiz: 4, erkek: 8, kupa: 13 };
function kingIzin(G, el) {
  const { yer, tur } = G, z = cezali[tur]; if (!yer.length) { if ((tur === "rifki" || tur === "kupa") && !G.cikti) { const d = el.filter((c) => rk(c) !== 1); if (d.length) return d; } return el; }
  const r = rk(yer[0][1]), ayni = el.filter((c) => rk(c) === r);
  // Ceza kartı saklanmaz: üstüne aynı renkten büyük kart atılmışsa verilir, renk yoksa hemen atılır.
  if (ayni.length) { if (!z || tur === "kupa") return ayni; const m = Math.max(...yer.filter((x) => rk(x[1]) === r).map((x) => x[1])), v = ayni.filter((c) => z(c) && c < m); return v.length ? v : ayni; }
  if (tur === "koz") { const k = el.filter((c) => rk(c) === G.koz); return k.length ? k : el; } const v = z ? el.filter(z) : []; return v.length ? v : el;
}
export const izin = (G, el) => (G.oyun === "king" ? kingIzin(G, el) : G.oyun === "batak" ? batakIzin(G, el) : el);

function kartAt(G, i, c) {
  if (!izin(G, G.el[i]).includes(c)) return false; kartSil(G.el[i], c); G.yer.push([i, c]); const cak = G.koz != null && rk(c) === G.koz && rk(G.yer[0][1]) !== G.koz; if (G.oyun === "king" ? rk(c) === 1 : rk(c) === G.koz) G.cikti = true;
  if (G.yer.length === 4) { G.alan = kazanan(G.yer, G.koz)[0]; G.faz = "topla"; G.sira = null; } else G.sira = (i + 1) % 4; olay(G, cak ? "cak" : "at", { i, c }); return true;
}
/** Bir oyuncunun kozlu oyunda alabileceği el tahmini. */
function elTahmin(el, koz) { let t = 0; for (let r = 0; r < 4; r++) { const l = el.filter((c) => rk(c) === r).map(sy), n = l.length, u = l.includes(12), p = l.includes(11), k = l.includes(10); if (r === koz) { t += (u ? 1 : 0) + (p ? (n > 1 ? .9 : .4) : 0) + (k ? (n > 2 ? .75 : .3) : 0) + (l.includes(9) && n > 3 ? .4 : 0) + Math.max(0, n - 4) * .95 + (n === 4 ? .35 : 0); } else { t += (u ? (n < 7 ? .95 : .6) : 0) + (p ? (n > 1 ? (n < 6 ? .7 : .4) : .25) : 0) + (k ? (n > 2 && n < 6 ? .3 : .08) : 0); if (koz != null && el.filter((c) => rk(c) === koz).length > 2) t += n === 0 ? .9 : n === 1 ? .5 : 0; } } return t; }
const enKoz = (el) => enB([0, 1, 2, 3].map((r) => [r, elTahmin(el, r)]), (x) => x[1]);
/** El kazanmak isteyen botun kart seçimi. es: ortağının sırası (yoksa -1) */
function kozluOyna(G, i, es, rnd) {
  const el = G.el[i], l = izin(G, el), { yer, koz } = G; if (l.length === 1) return l[0]; const cik = new Set(G.gecen), kalan = (r) => 13 - el.filter((c) => rk(c) === r).length - [...cik].filter((c) => rk(c) === r).length, tepe = (c) => { for (let s = sy(c) + 1; s < 13; s++) { const x = kart(rk(c), s); if (!cik.has(x) && !el.includes(x)) return false; } return true; };
  if (!yer.length) { const k = l.filter((c) => rk(c) === koz && tepe(c)); if (k.length && kalan(koz) > 0 && (el.filter((c) => rk(c) === koz).length >= 4 || rnd() < .4)) return k[0]; const a = l.filter((c) => rk(c) !== koz && tepe(c) && kalan(rk(c)) > 2); if (a.length) return a[0]; const d = l.filter((c) => rk(c) !== koz); return enK(d.length ? d : l, (c) => sy(c) + el.filter((x) => rk(x) === rk(c)).length * .6 + (sy(c) > 9 ? 4 : 0)); }
  const w = kazanan(yer, koz), alir = l.filter((c) => kazanan([...yer, [i, c]], koz)[0] === i), son = yer.length === 3, ucuz = (x) => enK(x, (c) => sy(c) + (rk(c) === koz ? 20 : 0)); if (es >= 0 && w[0] === es && (son || tepe(w[1])) && l.some((c) => !alir.includes(c))) return ucuz(l.filter((c) => !alir.includes(c)));
  if (alir.length) { if (son) return ucuz(alir); const t = alir.filter((c) => tepe(c)); if (t.length) return enK(t, (c) => (rk(c) === koz ? 20 : 0) + sy(c)); if (alir.length === l.length) return ucuz(alir); return rk(alir[0]) === koz ? ucuz(alir) : ucuz(l.filter((c) => !alir.includes(c))); } return ucuz(l);
}
/** Elden kaçan botun kart seçimi (King cezaları). */
function kacOyna(G, i) {
  const el = G.el[i], l = izin(G, el), { yer, tur } = G, z = cezali[tur] ?? (() => false); if (l.length === 1) return l[0]; const teh = (c) => sy(c) + (z(c) ? 8 : 0) - el.filter((x) => rk(x) === rk(c) && x < c).length * 1.2;
  if (tur === "soniki" && G.no < 10) { const alir = yer.length ? l.filter((c) => kazanan([...yer, [i, c]], null)[0] === i) : l; return enB(alir.length ? alir : l, sy); }
  if (!yer.length) return enK(l, (c) => sy(c) + (z(c) ? 6 : 0) + (tur === "rifki" && rk(c) === 1 ? 3 : 0) + (el.filter((x) => rk(x) === rk(c)).length === 1 ? -1.5 : 0)); const r = rk(yer[0][1]); if (rk(l[0]) !== r) return enB(l, teh);
  const w = kazanan(yer, null)[1], alt = l.filter((c) => c < w); if (alt.length) return enB(alt, (c) => sy(c) + (z(c) ? 20 : 0)); if (yer.length === 3 && !yer.some((x) => z(x[1])) && tur !== "el" && tur !== "soniki") return enB(l, (c) => sy(c) - (z(c) ? 20 : 0)); return enK(l, (c) => sy(c) + (z(c) ? 20 : 0));
}
/** El toplanır; el bitince puan ekranına geçilir. */
const siradakiEl = (G) => { G.yer = []; G.sira = G.alan; G.faz = "oyna"; };
const skorGec = (G, puan, not = null) => { G.faz = "skor"; G.sira = null; G.puan = puan; G.not = not; G.skor = G.skor.map((x, i) => x + puan[i]); G.gecmis.push({ p: puan, ...(not ? { not } : {}) }); G.hazir = []; olay(G, "skor"); };
/** Maç sonu sıralaması. ters: az puan iyi (101). takim: karşılıklı oturanlar ortak. */
export function bitir(G, ters = false, takim = false) { const s = G.skor.map((x) => (ters ? -x : x)), m = Math.max(...s); G.faz = "bitti"; G.sira = null; G.bitti = { kaz: s.flatMap((x, i) => (x === m ? [i] : [])), sirali: s.map((_, i) => i).sort((a, b) => s[b] - s[a]), skor: [...G.skor], takim }; olay(G, "bitti"); }

/* ---------- Batak ---------- */
export const batak = {
  ad: "Batak", kisi: [4], opts: { tur: ["ihale", ["ihale", "esli", "maca"]], el: [5, [1, 3, 5, 9, 13]] }, sure: 25_000, esli: (o) => o.tur === "esli",
  bas(G, c) { Object.assign(G, { tur: c.opts.tur, top: c.opts.el, skor: sifir(4), gecmis: [], elno: 0, dag: Math.floor(c.rnd() * 4) }); this.dagit(G, c); },
  dagit(G, c) { const d = kar(deste(), c.rnd); Object.assign(G, { elno: G.elno + 1, dag: (G.dag + 1) % 4, el: [0, 1, 2, 3].map((i) => sirala(d.slice(i * 13, i * 13 + 13))), yer: [], gecen: [], al: sifir(4), koz: null, cikti: false, soz: Array(4).fill(null), alici: null, no: 0, faz: "ihale" }); if (G.tur === "maca") G.koz = 0; G.sira = (G.dag + 1) % 4; olay(G, "dagit"); },
  enAz: (G) => (G.tur === "esli" ? 8 : G.tur === "maca" ? 1 : 5),
  /** Söylenebilecek en küçük sayı ve pas denip denemeyeceği. */
  sozler(G) { if (G.tur === "maca") return { az: 1, pas: false }; const m = Math.max(0, ...G.soz.map((x) => x ?? 0)); return { az: m ? m + 1 : this.enAz(G), pas: m > 0 || G.soz.filter((x) => x === 0).length < 3 }; },
  hamle(G, c, i, m) {
    if (G.sira !== i) return false;
    if (G.faz === "ihale" && m.t === "soz") {
      const x = m.x, { az, pas } = this.sozler(G); if (!(x === 0 ? pas : Number.isInteger(x) && x >= az && x <= 13)) return false; G.soz[i] = x; olay(G, "soz", { i, x });
      if (G.tur === "maca") { if (G.soz.every((y) => y !== null)) { G.faz = "oyna"; G.sira = (G.dag + 1) % 4; } else G.sira = (i + 1) % 4; return true; }
      const ko = [1, 2, 3, 4].map((d) => (i + d) % 4).filter((j) => G.soz[j] !== 0), en = Math.max(...G.soz.map((y) => y ?? 0)), al = G.soz.findIndex((y) => y === en && y > 0); if (en === 13 || (ko.length === 1 && al >= 0)) { G.alici = al; G.soz = G.soz.map((y, j) => (j === al ? y : 0)); G.faz = "koz"; G.sira = al; } else G.sira = ko.find((j) => j !== al); return true;
    }
    if (G.faz === "koz" && m.t === "koz" && [0, 1, 2, 3].includes(m.x)) { G.koz = m.x; G.faz = "oyna"; olay(G, "koz", { i, x: m.x }); return true; }
    return G.faz === "oyna" && m.t === "at" && kartAt(G, i, m.c);
  },
  oto(G) { return { topla: 1500, skor: 12_000 }[G.faz] ?? 0; },
  ilerle(G, c) {
    if (G.faz === "skor") return G.elno >= G.top ? bitir(G, false, G.tur === "esli") : this.dagit(G, c); G.al[G.alan]++; G.no++; G.gecen.push(...G.yer.map((x) => x[1])); if (G.no < 13) return siradakiEl(G); G.yer = [];
    if (G.tur === "maca") return skorGec(G, G.al.map((a, i) => (a >= G.soz[i] ? G.soz[i] * 10 + a - G.soz[i] : -10 * G.soz[i])));
    const s = G.soz[G.alici]; if (G.tur === "esli") { const t = [G.al[0] + G.al[2], G.al[1] + G.al[3]], b = G.alici % 2, p = [0, 0]; p[b] = t[b] >= s ? t[b] : -s; p[1 - b] = t[1 - b] >= 2 ? t[1 - b] : -s; return skorGec(G, [p[0], p[1], p[0], p[1]]); }
    skorGec(G, G.al.map((a, i) => (i === G.alici ? (a >= s ? a : -s) : a ? a : -s)));
  },
  bot(G, c, i) {
    const el = G.el[i]; if (G.faz === "ihale") { if (G.tur === "maca") return { t: "soz", x: Math.max(1, Math.min(13, Math.round(elTahmin(el, 0) - .15))) }; const { az, pas } = this.sozler(G), g = enKoz(el)[1] + (G.tur === "esli" ? 3.4 : .7); return { t: "soz", x: pas && g < az ? 0 : az }; }
    if (G.faz === "koz") return { t: "koz", x: enKoz(el)[0] }; return { t: "at", c: kozluOyna(G, i, G.tur === "esli" ? (i + 2) % 4 : -1, c.rnd) };
  },
  yedek(G, i) { return G.faz === "ihale" ? { t: "soz", x: this.sozler(G).pas ? 0 : this.sozler(G).az } : G.faz === "koz" ? { t: "koz", x: 0 } : { t: "at", c: izin(G, G.el[i])[0] }; },
  gor(G, i) { return { el: G.el[i] ?? [], say: G.el.map((x) => x.length), tur: G.tur, top: G.top, elno: G.elno, dag: G.dag, yer: G.yer, alan: G.faz === "topla" ? G.alan : null, al: G.al, koz: G.koz, cikti: G.cikti, soz: G.soz, alici: G.alici, sozler: G.faz === "ihale" ? this.sozler(G) : null, izin: G.faz === "oyna" && G.sira === i ? izin(G, G.el[i]) : null }; },
};

/* ---------- King ---------- */
export const king = {
  ad: "King", kisi: [4], opts: { uz: ["tam", ["tam", "kisa"]] }, sure: 25_000,
  bas(G, c) { const t = c.opts.uz === "tam"; Object.assign(G, { top: t ? 20 : 8, enCok: t ? 2 : 1, kalan: Object.fromEntries(Object.keys(CEZA).map((k) => [k, t ? 2 : 1])), hak: Array.from({ length: 4 }, () => (t ? { ceza: 3, koz: 2 } : { ceza: 1, koz: 1 })), skor: sifir(4), gecmis: [], elno: 0, acan: null }); this.dagit(G, c); },
  dagit(G, c) { const d = kar(deste(), c.rnd), el = [0, 1, 2, 3].map((i) => sirala(d.slice(i * 13, i * 13 + 13))); G.acan = G.acan === null ? el.findIndex((l) => l.includes(KARO2)) : (G.acan + 1) % 4; Object.assign(G, { elno: G.elno + 1, el, yer: [], gecen: [], al: sifir(4), ceza: sifir(4), tur: null, koz: null, cikti: false, no: 0, faz: "sec", sira: G.acan }); olay(G, "dagit"); },
  secenek: (G, i) => ({ ceza: G.hak[i].ceza > 0 ? Object.keys(CEZA).filter((k) => G.kalan[k] > 0) : [], koz: G.hak[i].koz > 0 }),
  hamle(G, c, i, m) {
    if (G.sira !== i) return false; if (G.faz === "sec" && m.t === "sec") { const s = this.secenek(G, i); if (m.x === "koz") { if (!s.koz || ![0, 1, 2, 3].includes(m.koz)) return false; G.hak[i].koz--; G.koz = m.koz; } else { if (!s.ceza.includes(m.x)) return false; G.hak[i].ceza--; G.kalan[m.x]--; } G.tur = m.x; G.faz = "oyna"; olay(G, "sec", { i, x: m.x, koz: G.koz }); return true; }
    return G.faz === "oyna" && m.t === "at" && kartAt(G, i, m.c);
  },
  oto(G) { return { topla: 1500, skor: 12_000 }[G.faz] ?? 0; },
  ilerle(G, c) {
    if (G.faz === "skor") return G.elno >= G.top ? bitir(G) : this.dagit(G, c); const t = G.tur, w = G.alan, z = cezali[t], k = G.yer.map((x) => x[1]); G.al[w]++; G.no++; G.gecen.push(...k); if (z) G.ceza[w] += k.filter(z).length; if (t === "soniki" && G.no > 11) G.ceza[w]++;
    if (G.no < 13 && !(z && G.gecen.filter(z).length === cezaSay[t])) return siradakiEl(G); G.yer = []; skorGec(G, t === "koz" ? G.al.map((a) => a * 50) : t === "el" ? G.al.map((a) => 0 - a * 50) : G.ceza.map((a) => 0 - a * (t === "soniki" ? 180 : cezaPuan[t])), { tur: t, koz: G.koz, acan: G.acan });
  },
  bot(G, c, i) {
    const el = G.el[i]; if (G.faz !== "sec") return { t: "at", c: G.tur === "koz" ? kozluOyna(G, i, -1, c.rnd) : kacOyna(G, i) }; const s = this.secenek(G, i), [r, g] = enKoz(el); if (s.koz && (g >= 4.6 || !s.ceza.length)) return { t: "sec", x: "koz", koz: r };
    const yuk = (f) => el.filter(f).length, risk = { rifki: el.includes(KUPA_K) ? 260 - 25 * yuk((x) => rk(x) === 1) : yuk((x) => x === kart(1, 12)) * 90 + 40, kiz: el.filter((x) => sy(x) === 10).reduce((n, x) => n + 70 - 9 * yuk((y) => rk(y) === rk(x)), 0) + yuk((x) => sy(x) > 10) * 22, erkek: yuk((x) => sy(x) === 11 || sy(x) === 9) * 26 + yuk((x) => sy(x) === 12) * 24, kupa: yuk((x) => rk(x) === 1 && sy(x) > 6) * 32 + yuk((x) => sy(x) > 10) * 12, soniki: 90 + Math.max(0, 5 - yuk((x) => sy(x) < 4)) * 22, el: yuk((x) => sy(x) > 8) * 27 };
    return { t: "sec", x: enK(s.ceza, (x) => risk[x]) };
  },
  yedek(G, i) { const s = G.faz === "sec" && this.secenek(G, i); return !s ? { t: "at", c: izin(G, G.el[i])[0] } : s.koz ? { t: "sec", x: "koz", koz: 0 } : { t: "sec", x: s.ceza[0] }; },
  gor(G, i) { return { el: G.el[i] ?? [], say: G.el.map((x) => x.length), top: G.top, elno: G.elno, acan: G.acan, yer: G.yer, alan: G.faz === "topla" ? G.alan : null, al: G.al, ceza: G.ceza, tur: G.tur, koz: G.koz, cikti: G.cikti, hak: G.hak, kalan: G.kalan, secenek: G.faz === "sec" && G.sira === i ? this.secenek(G, i) : null, izin: G.faz === "oyna" && G.sira === i ? izin(G, G.el[i]) : null }; },
};

/* ---------- Pişti ---------- */
export const pisti = {
  ad: "Pişti", kisi: [2, 4], opts: { kisi: [2, [2, 4]], hedef: [101, [51, 101, 151]] }, sure: 20_000, esli: (o) => o.kisi === 4,
  bas(G, c) { const n = c.opts.kisi; Object.assign(G, { n, hedef: c.opts.hedef, skor: sifir(n), gecmis: [], elno: 0, dag: Math.floor(c.rnd() * n) }); this.dagit(G, c); },
  dagit(G, c) {
    const d = kar(deste(), c.rnd), n = G.n; if (sy(d[3]) === VALE) { const j = d.findIndex((x, i) => i > 3 && sy(x) !== VALE); [d[3], d[j]] = [d[j], d[3]]; }
    Object.assign(G, { elno: G.elno + 1, dag: (G.dag + 1) % n, yer: d.slice(0, 4), kapali: 3, deste: d.slice(4), gecen: [d[3]], top: [[], []], pis: [[], []], son: null, el: Array.from({ length: n }, () => []) }); this.ver(G); G.faz = "oyna"; G.sira = (G.dag + 1) % n; olay(G, "dagit");
  },
  ver(G) { for (let i = 0; i < G.n; i++) G.el[i] = G.deste.splice(0, 4); }, tk: (i) => i % 2,
  hamle(G, c, i, m) {
    if (G.sira !== i || G.faz !== "oyna" || m.t !== "at" || !G.el[i].includes(m.c)) return false; const x = m.c, u = G.yer.at(-1); kartSil(G.el[i], x); G.gecen.push(x); const al = u !== undefined && (sy(u) === sy(x) || sy(x) === VALE), tek = al && G.yer.length === 1 && sy(u) === sy(x); G.yer.push(x);
    if (al) { G.alan = i; G.tek = tek; G.faz = "topla"; G.sira = null; olay(G, tek ? "pisti" : "al", { i, c: x, vale: tek && sy(x) === VALE }); } else { olay(G, "at", { i, c: x }); this.sonraki(G, i); } return true;
  },
  sonraki(G, i) {
    if (G.el.every((l) => !l.length)) { if (G.deste.length) this.ver(G); else { G.faz = "sonel"; G.sira = null; return; } } G.faz = "oyna"; G.sira = (i + 1) % G.n;
  },
  oto(G) { return { topla: G.tek ? 2300 : 1300, sonel: 1600, skor: 12_000 }[G.faz] ?? 0; },
  ilerle(G, c) {
    if (G.faz === "skor") { const s = [G.skor[0], G.skor[1]]; return Math.max(...s) >= G.hedef && s[0] !== s[1] ? bitir(G, false, G.n === 4) : this.dagit(G, c); }
    if (G.faz === "topla") { const t = this.tk(G.alan); G.top[t].push(...G.yer); if (G.tek) G.pis[t].push(sy(G.yer[0]) === VALE ? 20 : 10); G.yer = []; G.kapali = 0; G.son = G.alan; return this.sonraki(G, G.alan); }
    // Yerde kalanlar son alana gider.
    if (G.son !== null) G.top[this.tk(G.son)].push(...G.yer); G.yer = []; G.kapali = 0; const d = [0, 1].map((t) => { const l = G.top[t], as = l.filter((x) => sy(x) === 12).length, v = l.filter((x) => sy(x) === VALE).length, r10 = l.includes(KARO10) ? 3 : 0, i2 = l.includes(SINEK2) ? 2 : 0, cok = l.length > G.top[1 - t].length ? 3 : 0, p = G.pis[t].reduce((a, b) => a + b, 0); return { kart: l.length, cok, as, v, r10, i2, p, ps: G.pis[t].length, top: cok + as + v + r10 + i2 + p }; });
    skorGec(G, G.skor.map((_, i) => d[this.tk(i)].top), d);
  },
  bot(G, c, i) {
    const el = G.el[i], u = G.yer.at(-1), n = G.yer.length, deg = (x) => (x === KARO10 ? 3 : x === SINEK2 ? 2 : sy(x) === 12 || sy(x) === VALE ? 1 : 0), y = G.yer.reduce((a, x) => a + deg(x), 0); if (u !== undefined) { const e = el.filter((x) => sy(x) === sy(u)); if (e.length) return { t: "at", c: enB(e, deg) }; const v = el.find((x) => sy(x) === VALE); if (v !== undefined && n > 1 && (n >= 5 || y > 1 || el.length === 1)) return { t: "at", c: v }; }
    const g = (x) => G.gecen.filter((z) => sy(z) === sy(x)).length + el.filter((z) => sy(z) === sy(x)).length; const l = el.filter((x) => sy(x) !== VALE), a = l.length ? l : el; return { t: "at", c: enB(a, (x) => g(x) * 2 - deg(x) * (n ? 1.5 : 2.5) + c.rnd() * .5) };
  },
  yedek(G, i) { return { t: "at", c: G.el[i][0] }; },
  gor(G, i) { return { el: G.el[i] ?? [], say: G.el.map((x) => x.length), n: G.n, hedef: G.hedef, elno: G.elno, dag: G.dag, yer: G.yer.map((x, j) => (j < G.kapali ? null : x)), deste: G.deste.length, topla: G.top.map((x) => x.length), pis: G.pis, alan: G.faz === "topla" ? G.alan : G.faz === "sonel" ? G.son : null, izin: G.faz === "oyna" && G.sira === i ? G.el[i] : null }; },
};
