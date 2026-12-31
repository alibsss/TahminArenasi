// 101 Okey kuralları. Aynı dosyayı sunucu hakem olarak, telefon ise ıstakadaki perleri saymak ve taş dizmek için kullanır.
// Taş: 0-103 (iki takım, 4 renk, 1-13), 104 ve 105 sahte okey. Renk: 0 kırmızı, 1 sarı, 2 mavi, 3 siyah.
import { bitir, kar } from "./iskambil.js";
export const TRENK = ["Kırmızı", "Sarı", "Mavi", "Siyah"];
export const okeyi = (g) => { const r = ((g % 52) / 13) | 0, s = (g % 13) + 1; return { r, s: s === 13 ? 1 : s + 1 }; };
/** Taşın gerçek değeri: { r, s } ya da joker (okey). Sahte okey, okey olan taşın yerine geçer. */
export const tas = (t, ok) => { if (t > 103) return { r: ok.r, s: ok.s, sahte: true }; const r = ((t % 52) / 13) | 0, s = (t % 13) + 1; return r === ok.r && s === ok.s ? { r, s, joker: true } : { r, s }; };
/** Sıralı taşlar geçerli bir per mi: { tur: "seri"|"grup", top, bas } ya da null. */
export function per(l, ok) {
  const t = l.map((x) => tas(x, ok)), g = t.filter((x) => !x.joker), n = l.length; if (n < 3 || !g.length) return null; let y = null;
  { const i = t.findIndex((x) => !x.joker), b = t[i].s - i; if (b >= 1 && b + n - 1 <= 13 && t.every((x, j) => x.joker || (x.r === t[i].r && x.s === b + j))) y = { tur: "seri", bas: b, r: t[i].r, top: n * b + (n * (n - 1)) / 2 }; }
  if (n <= 4 && g.every((x) => x.s === g[0].s) && new Set(g.map((x) => x.r)).size === g.length) { const top = n * g[0].s; if (!y || top > y.top) y = { tur: "grup", s: g[0].s, top }; } return y;
}
export const cift = (l, ok) => { if (l.length !== 2) return false; const [a, b] = l.map((x) => tas(x, ok)); return !!(a.joker || b.joker || (a.r === b.r && a.s === b.s)); };
/** Taş bu perin neresine işlenir: "son", "bas" ya da null. */
export function islenir(p, t, ok) { if (p.t !== "per") return null; const x = per(p.l, ok); if (x.tur === "grup") return per([...p.l, t], ok)?.tur === "grup" ? "son" : null; if (per([...p.l, t], ok)?.tur === "seri") return "son"; return per([t, ...p.l], ok)?.tur === "seri" ? "bas" : null; }
/** Taş atılırsa "işlek" sayılır mı. Okey zaten ayrı cezalıdır. */
export const islek = (G, t) => !tas(t, G.ok).joker && G.yer.some((p) => islenir(p, t, G.ok));

/* ---------- en iyi diziliş ---------- */
const KAL = (() => { const l = []; for (let s = 1; s <= 13; s++) for (const c of [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3], [0, 1, 2, 3]]) l.push({ k: c.map((r) => r * 14 + s), top: s * c.length }); for (let r = 0; r < 4; r++) for (let n = 3; n <= 5; n++) for (let b = 1; b + n - 1 <= 13; b++) l.push({ k: Array.from({ length: n }, (_, i) => r * 14 + b + i), top: n * b + (n * (n - 1)) / 2 }); return l.sort((a, b) => b.top - a.top); })();
/** Eldeki taşlarla açılabilecek en yüksek toplam. Dönen: { top, l: [[taş…]…] } */
export function enIyi(el, ok, sinir = 14_000) {
  const yer = Array.from({ length: 56 }, () => []), jok = []; for (const t of el) { const x = tas(t, ok); if (x.joker) jok.push(t); else yer[x.r * 14 + x.s].push(t); } const say = yer.map((x) => x.length), J = jok.length; let kal = 0; say.forEach((n, i) => (kal += n * (i % 14)));
  const A = KAL.filter((k) => { const y = k.k.filter((i) => !say[i]).length; return y <= J && y < k.k.length; }); let en = 0, sec = [], d = 0; const yol = [];
  const ara = (i, top, j, kalan) => {
    if (top > en) { en = top; sec = yol.map((x) => ({ k: x.k, e: [...x.e] })); } if (d++ > sinir || top + kalan + j * 13 <= en) return;
    for (; i < A.length; i++) { const k = A[i]; if (top + kalan + j * 13 <= en) return; let y = 0; const e = []; for (const q of k.k) if (say[q]) e.push(q); else y++; if (y > j) continue; let c = 0; for (const q of e) { say[q]--; c += q % 14; } yol.push({ k: k.k, e }); ara(i, top + k.top, j - y, kalan - c); yol.pop(); for (const q of e) say[q]++; if (d > sinir) return; }
  }; ara(0, 0, J, kal);
  return { top: en, l: sec.map((x) => x.k.map((q) => (x.e.includes(q) ? yer[q].pop() : jok.pop()))) };
}
/** Eldeki çiftler. Okeyler tek kalan en büyük taşlarla eşleşir. */
export function ciftler(el, ok) { const m = new Map(), jok = [], l = [], tek = []; for (const t of el) { const x = tas(t, ok); if (x.joker) { jok.push(t); continue; } const k = x.r * 14 + x.s; m.set(k, [...(m.get(k) ?? []), t]); } for (const [, v] of m) { while (v.length > 1) l.push([v.pop(), v.pop()]); if (v.length) tek.push(v[0]); } tek.sort((a, b) => tas(b, ok).s - tas(a, ok).s); while (jok.length && tek.length) l.push([tek.shift(), jok.pop()]); return l; }

/* ---------- oyun ---------- */
const olay = (G, k, x = {}) => { G.olay = { no: (G.olay?.no ?? 0) + 1, k, ...x }; }, sil = (l, t) => { const i = l.indexOf(t); if (i >= 0) l.splice(i, 1); }, CEZA = 101;
export const okey = {
  ad: "101 Okey", kisi: [4], opts: { el: [3, [1, 3, 5, 9]], kat: [false, [false, true]] }, sure: 50_000, ters: true,
  bas(G, c) { Object.assign(G, { top: c.opts.el, kat: c.opts.kat, skor: [0, 0, 0, 0], gecmis: [], elno: 0, dag: Math.floor(c.rnd() * 4) }); this.dagit(G, c); },
  dagit(G, c) {
    const d = kar(Array.from({ length: 106 }, (_, i) => i), c.rnd), g = d.findIndex((t) => t < 104), gos = d.splice(g, 1)[0]; G.dag = (G.dag + 1) % 4; const b = (G.dag + 1) % 4; Object.assign(G, { elno: G.elno + 1, gos, ok: okeyi(gos), el: [0, 1, 2, 3].map((i) => d.splice(0, i === b ? 22 : 21)), yer: [], atik: [[], [], [], []], ac: Array(4).fill(null), ceza: [0, 0, 0, 0], esik: { per: 101, cift: 5 }, aldi: null, vaz: false, buel: null, faz: "at", sira: b }); G.deste = d; olay(G, "dagit");
  },
  onceki: (i) => (i + 3) % 4,
  hamle(G, c, i, m) {
    if (G.sira !== i) return false; const el = G.el[i], ok = G.ok;
    if (G.faz === "cek") {
      if (m.t === "cek") { const t = G.deste.pop(); el.push(t); G.aldi = null; G.faz = "at"; olay(G, "cek", { i }); return true; }
      if (m.t === "yan") { const a = G.atik[this.onceki(i)]; if (!a.length) return false; const t = a.pop(); el.push(t); G.aldi = t; G.faz = "at"; olay(G, "yan", { i, x: t }); return true; } return false;
    }
    if (G.faz !== "at") return false;
    // Yandan alınan taş o tur kullanılmalıdır; kullanılamıyorsa geri konur ve desteden çekilir.
    if (m.t === "geri") { if (G.aldi === null || !el.includes(G.aldi)) return false; if (!G.deste.length) { G.aldi = null; return this.ac0(G, i), true; } sil(el, G.aldi); G.atik[this.onceki(i)].push(G.aldi); G.aldi = null; G.vaz = true; G.faz = "cek"; olay(G, "geri", { i }); return true; }
    if (m.t === "ac") {
      const l = m.l; if (!Array.isArray(l) || !l.length || l.length > 11 || !l.every((p) => Array.isArray(p) && p.length > 1 && p.length < 14)) return false; const h = l.flat(); if (new Set(h).size !== h.length || !h.every((t) => el.includes(t)) || h.length >= el.length) return false; const p = l.map((x) => per(x, ok)), pr = p.every(Boolean), cf = l.every((x) => cift(x, ok)); if (!pr && !cf) return false; const a = G.ac[i]; if (a ? a !== (pr ? "per" : "cift") : false) return false;
      if (!a) { const top = pr ? p.reduce((n, x) => n + x.top, 0) : l.length, hepsi = h.length === el.length - 1; if (top < G.esik[pr ? "per" : "cift"] && !(pr && hepsi)) return false; if (G.aldi !== null && !h.includes(G.aldi)) return false; G.ac[i] = pr ? "per" : "cift"; G.buel = i; if (G.kat) G.esik[pr ? "per" : "cift"] = Math.max(G.esik[pr ? "per" : "cift"], top + 1); olay(G, "ac", { i, top, tur: G.ac[i] }); } else olay(G, "ek", { i });
      for (const x of l) { G.yer.push({ s: i, t: pr ? "per" : "cift", l: [...x] }); for (const t of x) sil(el, t); } if (h.includes(G.aldi)) G.aldi = null; return true;
    }
    if (m.t === "isle") { const p = G.yer[m.p], t = m.x; if (!p || !G.ac[i] || !el.includes(t) || el.length < 2) return false; const u = islenir(p, t, ok); if (!u) return false; sil(el, t); u === "son" ? p.l.push(t) : p.l.unshift(t); if (G.aldi === t) G.aldi = null; olay(G, "isle", { i, p: m.p, x: t }); return true; }
    if (m.t === "at") {
      const t = m.x; if (!el.includes(t) || G.aldi !== null) return false; sil(el, t); const biter = !el.length, x = tas(t, ok); let cz = 0; if (!biter && x.joker) cz = CEZA; else if (!biter && islek(G, t)) cz = CEZA; G.ceza[i] += cz; G.atik[i].push(t); olay(G, cz ? "ceza" : "at", { i, x: t, ...(cz ? { okey: !!x.joker } : {}) });
      if (biter) return this.say(G, i, !!x.joker), true; if (!G.deste.length || G.ac.every((a) => a === "cift")) return this.say(G, null), true; G.buel = null; G.vaz = false; G.sira = (i + 1) % 4; G.faz = "cek"; return true;
    }
    return false;
  },
  ac0(G, i) { olay(G, "geri", { i }); this.say(G, null); },
  /** El biter. b: bitiren (null: deste bitti; kimse eksi almaz, herkes elinde kalanı yazar), ok_: okey atarak mı. */
  say(G, b, ok_ = false) {
    const elde = (l) => l.reduce((n, t) => { const x = tas(t, G.ok); return n + (x.joker ? 101 : x.s); }, 0); let p, elden = false, k = 1;
    if (b === null) p = G.el.map((l, i) => (!G.ac[i] ? 202 : elde(l) * (G.ac[i] === "cift" ? 2 : 1))); else { const cf = G.ac[b] === "cift"; elden = G.buel === b && G.ac.every((a, i) => i === b || !a); k = (ok_ ? 2 : 1) * (cf ? 2 : 1); p = G.el.map((l, i) => (i === b ? (elden ? -202 * (ok_ ? 2 : 1) : -101 * k) : !G.ac[i] ? (elden ? 404 * (ok_ ? 2 : 1) : 202 * Math.min(2, k)) : elde(l) * k * (G.ac[i] === "cift" ? 2 : 1))); }
    p = p.map((x, i) => x + G.ceza[i]); Object.assign(G, { faz: "skor", sira: null, puan: p, not: { b, okeyle: ok_, cift: b !== null && G.ac[b] === "cift", elden, ceza: [...G.ceza] }, hazir: [] }); G.skor = G.skor.map((x, i) => x + p[i]); G.gecmis.push({ p }); olay(G, "skor");
  },
  oto(G) { return { skor: 18_000 }[G.faz] ?? 0; },
  ilerle(G, c) { G.elno >= G.top ? bitir(G, true) : this.dagit(G, c); },
  bot(G, c, i) {
    const el = G.el[i], ok = G.ok, a = G.ac[i], ac = (l) => { const h = l.flat().length; return h < el.length ? l : l.slice(0, -1); };
    if (G.faz === "cek") {
      const y = G.atik[this.onceki(i)].at(-1); if (y === undefined || G.vaz) return { t: "cek" }; const e2 = [...el, y]; if (a && G.yer.some((p) => islenir(p, y, ok))) return { t: "yan" };
      if (a !== "cift") { const b = enIyi(e2, ok, 5000); if (b.l.some((l) => l.includes(y)) && b.l.flat().length < e2.length && (a || b.top >= G.esik.per)) return { t: "yan" }; } if (a !== "per") { const f = ciftler(e2, ok); if (f.some((l) => l.includes(y)) && (a ? e2.length > 2 : f.length >= G.esik.cift + 1)) return { t: "yan" }; } return { t: "cek" };
    }
    if (!a) { const b = enIyi(el, ok), l = ac(b.l), top = l.reduce((n, x) => n + per(x, ok).top, 0); if (l.length && top >= G.esik.per && (G.aldi === null || l.flat().includes(G.aldi))) return { t: "ac", l }; const f = ciftler(el, ok); if (f.length >= G.esik.cift && (G.aldi !== null || f.length > G.esik.cift || b.top < 60)) { const q = ac(f); if (G.aldi === null || q.flat().includes(G.aldi)) return { t: "ac", l: q }; } if (G.aldi !== null) return { t: "geri" }; }
    else { const l = ac(a === "per" ? enIyi(el, ok).l : ciftler(el, ok)); if (l.length && (G.aldi === null || l.flat().includes(G.aldi) || el.length > l.flat().length + 1)) return { t: "ac", l }; if (el.length > 1) { const s = [...el].sort((x, y) => (y === G.aldi) - (x === G.aldi) || (tas(x, ok).joker ? 1 : 0) - (tas(y, ok).joker ? 1 : 0) || tas(y, ok).s - tas(x, ok).s); for (const t of s) { const p = G.yer.findIndex((q) => islenir(q, t, ok)); if (p >= 0) return { t: "isle", p, x: t }; } } if (G.aldi !== null) return { t: "geri" }; }
    const x = el.map((t) => [t, tas(t, ok)]), fayda = ([t, q]) => { if (q.joker) return 1e4; let n = 0; for (const [u, w] of x) { if (u === t) continue; if (w.joker) continue; if (w.r === q.r && w.s === q.s) n += a === "cift" || ciftler(el, ok).length > 3 ? 5 : .4; else if (w.r === q.r && Math.abs(w.s - q.s) < 3) n += Math.abs(w.s - q.s) === 1 ? 3 : 1.6; else if (w.s === q.s && w.r !== q.r) n += 2.4; } if (!a && enSet.has(t)) n += 9; return n * 10 + (a ? 13 - q.s : q.s * .35) + (el.length > 1 && islek(G, t) ? 5000 : 0); }, enSet = new Set(a ? [] : enIyi(el, ok, 4000).l.flat()); return { t: "at", x: x.reduce((p, q) => (fayda(q) < fayda(p) ? q : p))[0] };
  },
  /** Bot bir şekilde geçersiz hamle üretirse oyunu yürüten en basit hamle. */
  yedek(G, i) { return G.faz === "cek" ? { t: "cek" } : G.aldi !== null ? { t: "geri" } : { t: "at", x: [...G.el[i]].sort((a, b) => (tas(a, G.ok).joker ? 1 : 0) - (tas(b, G.ok).joker ? 1 : 0) || islek(G, a) - islek(G, b))[0] }; },
  gor(G, i) { return { el: G.el[i] ?? [], say: G.el.map((x) => x.length), top: G.top, elno: G.elno, dag: G.dag, gos: G.gos, ok: G.ok, yer: G.yer, atik: G.atik.map((x) => x.slice(-6)), deste: G.deste.length, ac: G.ac, ceza: G.ceza, esik: G.esik, kat: G.kat, aldi: G.sira === i ? G.aldi : null, acik: G.faz === "skor" ? G.el : null }; },
};
